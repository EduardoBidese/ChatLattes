#!/usr/bin/env node
// Mantém o arquivo de andamento do usuário: o que já foi feito no Lattes e o que falta.
// Fica na pasta de trabalho atual: meu_lattes/andamento.md (fora do repositório; use --arquivo para mudar).
//
//   node andamento.js itens.json                 atualiza a tabela com o resultado.json que está ao lado do itens.json
//   node andamento.js --adicionar "Título" --tipo orientacao --situacao "pendente de dado" --fonte "SIGAA"
//   node andamento.js --mostrar                  imprime o resumo (quantos feitos, quantos faltam)
//
// O cadastrar.js chama isto sozinho depois de cada lote. Situações: feito, falta, pendente de dado.
const fs = require('fs');
const path = require('path');
const U = require('./util');

const CABECALHO = ['Item', 'Tipo', 'Situação', 'Data', 'Fonte'];
const celula = s => String(s == null ? '' : s).replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
const chaveLinha = l => `${U.norm(l[1])}|${U.norm(l[0])}`;

function descricao(it) {
  const base = it.titulo || it.busca || '(sem título)';
  const pessoa = it.orientando || it.candidato;
  return pessoa ? `${base} (${pessoa})` : base;
}

function situacaoDe(res) {
  if (!res) return 'falta';
  if (res.status === 'ok') return 'feito';
  if (res.status === 'ja_existia') return 'feito (já estava no Lattes)';
  if (res.status === 'nao_apareceu') return 'falta (salvou, mas não achei na lista: conferir)';
  if (res.status === 'erro') return `falta (erro: ${celula(res.erro).slice(0, 80)})`;
  return 'falta';
}

// Lê a tabela de um andamento.md existente.
function lerTabela(texto) {
  return String(texto || '').split('\n').filter(l => l.trim().startsWith('|'))
    .map(l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()))
    .filter(c => c.length >= 5 && c[0] !== 'Item' && !/^-+$/.test(c[0]));
}

// Junta as linhas existentes com o resultado de um lote. `chave(it, i)` é a mesma do cadastrar.js.
function atualizar(linhas, itens, resultado, chave, hoje) {
  const out = linhas.map(l => l.slice());
  itens.forEach((it, i) => {
    const nova = [celula(descricao(it)), celula(it.tipo), situacaoDe(resultado[chave(it, i)]), hoje, celula(it.fonte)];
    const k = chaveLinha(nova); const j = out.findIndex(l => chaveLinha(l) === k);
    if (j < 0) out.push(nova);
    else out[j] = [nova[0], nova[1], nova[2], resultado[chave(it, i)] ? hoje : out[j][3], nova[4] || out[j][4]];
  });
  return out;
}

function adicionar(linhas, { item, tipo, situacao, fonte }, hoje) {
  const nova = [celula(item), celula(tipo), celula(situacao || 'pendente de dado'), hoje, celula(fonte)];
  const j = linhas.findIndex(l => chaveLinha(l) === chaveLinha(nova));
  const out = linhas.slice(); if (j < 0) out.push(nova); else out[j] = nova;
  return out;
}

const conta = (linhas, prefixo) => linhas.filter(l => U.norm(l[2]).startsWith(prefixo)).length;

function resumo(linhas) {
  return `${conta(linhas, 'feito')} feito(s), ${conta(linhas, 'falta')} falta(m), ${conta(linhas, 'pendente')} pendente(s) de dado. Total: ${linhas.length}.`;
}

function renderizar(linhas, hoje) {
  const t = linhas.map(l => `| ${l.join(' | ')} |`);
  return [
    '# Andamento do meu Lattes', '',
    `Atualizado em ${hoje}. ${resumo(linhas)}`, '',
    `| ${CABECALHO.join(' | ')} |`, `|${CABECALHO.map(() => '---').join('|')}|`, ...t, '',
    'Lembrete: nada vai para o currículo público até você clicar em **Enviar** no topo do Lattes.', '',
  ].join('\n');
}

const hojeISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function gravar(caminho, linhas, hoje = hojeISO()) {
  fs.mkdirSync(path.dirname(path.resolve(caminho)), { recursive: true });
  fs.writeFileSync(caminho, renderizar(linhas, hoje));
}
const ler = caminho => (fs.existsSync(caminho) ? lerTabela(fs.readFileSync(caminho, 'utf-8')) : []);

// Chamado pelo cadastrar.js depois de cada lote.
function registrarLote(caminho, itens, resultado, chave) {
  const hoje = hojeISO();
  const linhas = atualizar(ler(caminho), itens, resultado, chave, hoje);
  gravar(caminho, linhas, hoje);
  return resumo(linhas);
}

const ARQUIVO_PADRAO = () => path.join(process.cwd(), 'meu_lattes', 'andamento.md');

module.exports = { descricao, situacaoDe, lerTabela, atualizar, adicionar, resumo, renderizar, registrarLote, ARQUIVO_PADRAO };

if (require.main === module) {
  const args = process.argv.slice(2);
  const opt = n => { const i = args.indexOf('--' + n); return i < 0 ? undefined : args[i + 1]; };
  const arquivo = opt('arquivo') || ARQUIVO_PADRAO();
  const hoje = hojeISO();
  if (opt('adicionar')) {
    gravar(arquivo, adicionar(ler(arquivo), { item: opt('adicionar'), tipo: opt('tipo'), situacao: opt('situacao'), fonte: opt('fonte') }, hoje), hoje);
  } else if (!args.includes('--mostrar')) {
    const arq = args.find(a => a.endsWith('.json'));
    if (!arq) { console.error('uso: node andamento.js itens.json | --adicionar "Título" --tipo T --situacao S --fonte F | --mostrar'); process.exit(2); }
    const itens = JSON.parse(fs.readFileSync(arq, 'utf-8')).itens || [];
    const resArq = path.join(path.dirname(path.resolve(arq)), 'resultado.json');
    const resultado = fs.existsSync(resArq) ? JSON.parse(fs.readFileSync(resArq, 'utf-8')) : {};
    registrarLote(arquivo, itens, resultado, (it, i) => `${i}|${it.tipo}|${it.titulo || it.busca}`);
  }
  const linhas = ler(arquivo);
  console.log(`${arquivo}\n${resumo(linhas)}`);
  linhas.filter(l => !U.norm(l[2]).startsWith('feito')).forEach(l => console.log(`  - ${l[2]}: ${l[0]} [${l[1]}]`));
}
