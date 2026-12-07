#!/usr/bin/env node
// Cadastra no Lattes, pelo Chrome do usuário, os itens de um arquivo JSON (formato em referencia/campos.md).
//
//   node cadastrar.js itens.json --validar          só confere o arquivo, sem abrir o navegador
//   node cadastrar.js itens.json --preencher 0      preenche o item 0 e PARA antes de salvar (o usuário confere na tela)
//   node cadastrar.js itens.json --salvar           cadastra todos, salvando e conferindo cada um na lista
//   opções: --de N --ate M (faixa de itens), --porta 9222, --andamento CAMINHO (padrão: meu_lattes/andamento.md)
//
// Antes de cada item, confere se o mesmo título e ano já estão na lista do Lattes (pula se estiverem).
// Resultado em resultado.json, ao lado do itens.json. Itens com status "ok" são pulados numa nova rodada.
// Depois de cada --salvar, atualiza o arquivo de andamento (o que está feito e o que falta).
const fs = require('fs');
const path = require('path');
const U = require('./util');

const args = process.argv.slice(2);
const arq = args.find(a => !a.startsWith('--') && a.endsWith('.json'));
const opt = n => { const i = args.indexOf('--' + n); return i < 0 ? undefined : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
if (!arq) { console.error('uso: node cadastrar.js itens.json [--validar | --preencher N | --salvar]'); process.exit(2); }

const dados = JSON.parse(fs.readFileSync(arq, 'utf-8'));
const cfg = dados.config || {};
// Para trabalhos em anais, config.anais traz o que se repete (evento, cidade, titulo_anais, volume, link...); o item vale mais.
const itens = (dados.itens || []).map(it => (it.tipo === 'anais' ? { ...cfg.anais, ...it } : it));

// validação
let problemas = 0;
itens.forEach((it, i) => { const e = U.validar(it); if (e.length) { problemas++; console.log(`item ${i} (${it.titulo || it.busca || '?'}): ${e.join('; ')}`); } });
for (const k of ['eu']) if (!cfg[k] || !cfg[k].nome || !cfg[k].citacao) { problemas++; console.log('config.eu precisa de nome e citacao (ex.: "SOUZA, A. M.")'); }
if (itens.some(i => i.tipo === 'orientacao') && !(cfg.orientacao && cfg.orientacao.instituicao && cfg.orientacao.curso)) { problemas++; console.log('config.orientacao precisa de instituicao e curso'); }
if (itens.some(i => i.tipo === 'banca') && !(cfg.banca && cfg.banca.instituicao && cfg.banca.curso)) { problemas++; console.log('config.banca precisa de instituicao e curso'); }
if (itens.some(i => i.tipo === 'projeto') && !(cfg.projeto && cfg.projeto.instituicao && cfg.projeto.orgao)) { problemas++; console.log('config.projeto precisa de instituicao e orgao'); }
for (const [i, it] of itens.entries()) {
  if (it.tipo === 'anais' && cfg.eu && cfg.eu.nome && !(it.autores || []).some(a => U.norm(typeof a === 'string' ? a : a.nome) === U.norm(cfg.eu.nome))) {
    console.log(`aviso: item ${i} (${it.titulo}): você (${cfg.eu.nome}) não está nos autores. Está certo?`);
  }
}
if (problemas) { console.log(`\n${problemas} problema(s). Corrija antes de continuar.`); process.exit(1); }
console.log(`${itens.length} itens válidos.`);
if (opt('validar')) process.exit(0);

const L = require('./lattes');
const saida = path.join(path.dirname(path.resolve(arq)), 'resultado.json');
const resultado = fs.existsSync(saida) ? JSON.parse(fs.readFileSync(saida, 'utf-8')) : {};
const chave = (it, i) => `${i}|${it.tipo}|${it.titulo || it.busca}`;

function secaoDo(it) {
  if (it.tipo === 'orientacao') return it.situacao === 'andamento' ? 'orientacao_andamento' : 'orientacao_concluida';
  if (it.tipo === 'banca') return 'banca';
  if (it.tipo === 'projeto') return L.LISTA_PROJETO[it.natureza];
  if (it.tipo === 'anais') return 'anais';
  return null;
}
const naLista = (linhas, it) => linhas.filter(l => U.naLinha(l.texto, it));
// Parecidos: mesmo começo de título e mesmo ano, mas não o título inteiro. Só avisa; quem decide é o usuário.
const parecidos = (linhas, it) => linhas.filter(l => !U.naLinha(l.texto, it) && U.naLinha(l.texto, it, { prefixo: 40 }));

(async () => {
  const { browser, page } = await L.conectar({ porta: Number(opt('porta') || 9222) });
  page.on('dialog', async d => { console.log('  aviso do Lattes:', d.message().replace(/\s+/g, ' ')); await d.accept(); });
  try {
    const preencher = opt('preencher');
    const idxs = preencher !== undefined ? [Number(preencher)]
      : itens.map((_, i) => i).filter(i => i >= Number(opt('de') || 0) && i <= Number(opt('ate') ?? itens.length - 1));
    if (preencher === undefined && !opt('salvar')) { console.log('Use --preencher N (para antes de salvar) ou --salvar.'); return; }
    for (const i of idxs) {
      const it = itens[i]; const k = chave(it, i);
      if (resultado[k] && resultado[k].status === 'ok' && preencher === undefined) { console.log(`[${i}] já feito, pulando`); continue; }
      const secao = secaoDo(it);
      if (secao) {
        const linhas = await L.listar(page, secao);
        const antes = naLista(linhas, it);
        const quase = antes.length || it.cadastrar_mesmo_assim ? [] : parecidos(linhas, it);
        if (quase.length) { resultado[k] = { status: 'parecido', linha: quase[0].texto }; console.log(`[${i}] PARECIDO, NÃO CADASTREI (mesmo começo de título e mesmo ano): ${quase[0].texto}
      Se for outro trabalho, ponha "cadastrar_mesmo_assim": true no item e rode de novo.`); continue; }
        if (antes.length) { resultado[k] = { status: 'ja_existia', linha: antes[0].texto }; console.log(`[${i}] JÁ EXISTE: ${antes[0].texto}`); continue; }
      }
      console.log(`[${i}] ${it.tipo}: ${it.titulo || it.busca}`);
      const fn = { orientacao: L.cadastrarOrientacao, banca: L.cadastrarBanca, projeto: L.cadastrarProjeto, anais: L.cadastrarAnais, concluir_projeto: L.concluirProjeto }[it.tipo];
      try {
        const r = await fn(page, it, cfg, { salvarNoFim: preencher === undefined });
        (r.log || []).forEach(l => console.log('   ', l));
        if (preencher !== undefined) { console.log('Preenchido. Confira na tela e salve (ou peça para salvar).'); return; }
        if (r.erro) { resultado[k] = { status: 'erro', erro: r.erro }; console.log('   ERRO do Lattes:', r.erro); break; }
        const depois = secao ? naLista(await L.listar(page, secao), it) : [];
        resultado[k] = { status: secao && !depois.length ? 'nao_apareceu' : 'ok', linha: depois[0] && depois[0].texto };
        console.log('   ', resultado[k].status === 'ok' ? 'OK' : 'SALVOU MAS NÃO APARECEU NA LISTA', depois[0] ? depois[0].texto : '');
        if (resultado[k].status !== 'ok') break;
      } catch (e) {
        resultado[k] = { status: 'erro', erro: e.message.split('\n')[0] }; console.log('   ERRO:', resultado[k].erro); break;
      } finally { fs.writeFileSync(saida, JSON.stringify(resultado, null, 1)); }
    }
  } finally {
    fs.writeFileSync(saida, JSON.stringify(resultado, null, 1));
    if (opt('salvar')) {
      try { console.log('Andamento:', require('./andamento').registrarLote(opt('andamento') || require('./andamento').ARQUIVO_PADRAO(), itens, resultado, chave)); }
      catch (e) { console.log('Não consegui atualizar o andamento:', e.message); }
    }
    await browser.close(); // só desconecta; o Chrome continua aberto
  }
})();
