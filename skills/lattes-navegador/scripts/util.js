// Funções puras (sem navegador): normalização, códigos dos formulários do Lattes e validação dos itens.
// Testadas em testes/navegador/teste_util.js.

const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

// O Lattes apaga "–", "—" e "&" dos títulos ao salvar (testado). Trocar antes.
const limparTitulo = s => String(s || '').replace(/\s*[–—]\s*/g, ' - ').replace(/\s*&\s*/g, ' e ').replace(/\s+/g, ' ').trim();

const MINUSC = new Set(['da', 'de', 'do', 'das', 'dos', 'e']);
// "BRUNA DA ROCHA" -> "Bruna da Rocha"; "JOSE DELLA J. JUNIOR" -> "Jose Della J. Junior"
const nomeProprio = s => String(s || '').toLowerCase().split(/\s+/).filter(Boolean)
  .map((w, i) => (i && MINUSC.has(w)) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

// Natureza da orientação -> valor do rádio F_COD_PROD (concluídas). Em andamento o valor ganha o prefixo "A".
const NATUREZA_ORIENTACAO = {
  mestrado: '41', doutorado: '42', especializacao: '43', tcc: '44', ic: '45', posdoc: '46', outra: '49',
};
const TESTADO_ORIENTACAO = new Set(['tcc', 'ic', 'outra']); // concluídas; em andamento, só "ic" testado

// Natureza da banca de trabalho de conclusão -> F_COD_PROD
const NATUREZA_BANCA = {
  mestrado: 'A11', doutorado: 'A12', qualificacao_doutorado: 'A13', especializacao: 'A14', graduacao: 'A15', qualificacao_mestrado: 'A16',
};

// Natureza do projeto -> F_TPO_NATUREZA. A natureza decide em qual lista ele aparece.
const NATUREZA_PROJETO = { desenvolvimento: 'D', extensao: 'E', pesquisa: 'P', ensino: 'N', outra: 'O' };

// Trabalho publicado em anais de eventos -> F_COD_PROD (formulário pkg_trabalho). Testado: resumo_expandido.
const NATUREZA_ANAIS = { completo: '121', resumo: '122', resumo_expandido: '123' };
// Abrangência do evento -> f_tipo_evento. Testado: só "regional" (R); os outros códigos são os do Lattes, ainda sem teste.
const ABRANGENCIA_EVENTO = { local: 'L', regional: 'R', nacional: 'N', internacional: 'I' };

// Natureza do financiamento de projeto (rótulo do select)
const NATUREZA_FINANCIAMENTO = ['Auxílio Financeiro', 'Bolsa', 'Remuneração', 'Cooperação', 'Outra'];

// Citação "boa": sobrenome em maiúsculas + iniciais, ex. "PRADO, M." ou "RAMOS JUNIOR, O. L.".
// Serve para escolher entre sugestões repetidas (o Lattes guarda citações quebradas de cadastros antigos).
const citacaoBoa = sugestao => /\(([A-ZÀ-Ý' -]+), ([A-ZÀ-Ý]\. ?)+\)$/.test(sugestao);

// Escolhe, entre as sugestões "Nome Completo (CITAÇÃO)", a do nome pedido, com a melhor citação.
// Com `citacao` (ex.: "MÜLLER, I. S."), escolhe a sugestão que termina exatamente com essa citação e cujo
// primeiro nome é o mesmo. Serve quando o cadastro antigo da pessoa tem nome mais comprido ou acento que o
// Lattes tira da citação nova.
function escolherSugestao(sugestoes, nome, citacao) {
  if (citacao) {
    const primeiro = norm(nome).split(' ')[0];
    return sugestoes.find(s => s.endsWith(`(${String(citacao).trim()})`) && norm(s.split(' (')[0]).split(' ')[0] === primeiro) || null;
  }
  const alvo = norm(nome);
  const mesmas = sugestoes.filter(s => norm(s.split(' (')[0]) === alvo);
  return mesmas.find(citacaoBoa)
    || mesmas.find(s => !/[a-zà-ÿ]/.test((s.match(/\(([^)]*)\)$/) || ['', ''])[1]))
    || null;
}

// "atribuir('000200000993','(IFC) Instituto ...')" -> ['000200000993', '(IFC) Instituto ...']
function argsDaChamada(js) {
  const m = String(js || '').match(/\((.*)\)/); // guloso: o nome pode ter "(IFC)" dentro
  if (!m) return [];
  return [...m[1].matchAll(/'([^']*)'|(\d+)/g)].map(x => x[1] !== undefined ? x[1] : Number(x[2]));
}

// Mesmo trabalho = mesmo título (normalizado) e mesmo ano.
const mesmoItem = (a, b) => norm(a.titulo) === norm(b.titulo) && String(a.ano || '') === String(b.ano || '');

// Linha da lista do Lattes que corresponde ao item: título e ano e, se o item tem orientando, o sobrenome dele.
// Dois alunos no mesmo projeto (bolsista e voluntário) têm o mesmo título e ano, e não são repetição.
// Na lista de bancas a linha NÃO traz o nome do candidato (testado): só título e ano valem.
// O título inteiro tem que estar na linha. Com { prefixo: N }, basta o começo (N caracteres): serve só para
// AVISAR de um parecido ("só o começo bate"), nunca para pular o item.
function naLinha(texto, it, { prefixo } = {}) {
  const t = norm(texto); const ano = String(it.ano || it.inicio || '');
  const aluno = norm(it.orientando).split(' ').filter(Boolean).pop();
  const tit = norm(limparTitulo(it.titulo));
  return t.includes(prefixo ? tit.slice(0, prefixo) : tit) && (!ano || t.includes(ano)) && (!aluno || t.includes(aluno));
}

function validar(item) {
  const e = [];
  const req = (c, msg) => { if (!c) e.push(msg); };
  const ano = v => /^\d{4}$/.test(String(v || ''));
  switch (item.tipo) {
    case 'orientacao':
      req(NATUREZA_ORIENTACAO[item.natureza], `natureza inválida: ${item.natureza} (use ${Object.keys(NATUREZA_ORIENTACAO).join(', ')})`);
      req(item.titulo, 'falta titulo'); req(ano(item.ano), 'ano deve ter 4 dígitos'); req(item.orientando, 'falta orientando');
      req(['concluida', 'andamento', undefined].includes(item.situacao), 'situacao: concluida ou andamento');
      break;
    case 'banca':
      req(NATUREZA_BANCA[item.natureza || 'graduacao'], `natureza inválida: ${item.natureza}`);
      req(item.titulo, 'falta titulo'); req(ano(item.ano), 'ano deve ter 4 dígitos'); req(item.candidato, 'falta candidato');
      break;
    case 'projeto':
      req(NATUREZA_PROJETO[item.natureza], `natureza inválida: ${item.natureza} (use ${Object.keys(NATUREZA_PROJETO).join(', ')})`);
      req(item.titulo, 'falta titulo'); req(item.descricao, 'falta descricao'); req(ano(item.inicio), 'inicio deve ter 4 dígitos');
      req(item.fim == null || ano(item.fim), 'fim deve ter 4 dígitos ou null (em andamento)');
      req(item.fim == null || Number(item.fim) >= Number(item.inicio), 'fim antes do início (o Lattes recusa)');
      for (const f of item.financiadores || []) req(NATUREZA_FINANCIAMENTO.includes(f.natureza), `financiamento: natureza inválida ${f.natureza}`);
      break;
    case 'concluir_projeto':
      req(item.lista, 'falta lista (ex.: "Projetos de pesquisa")'); req(item.busca, 'falta busca (trecho do título)'); req(ano(item.fim), 'fim deve ter 4 dígitos');
      break;
    case 'anais':
      req(NATUREZA_ANAIS[item.natureza], `natureza inválida: ${item.natureza} (use ${Object.keys(NATUREZA_ANAIS).join(', ')})`);
      req(item.titulo, 'falta titulo'); req(ano(item.ano), 'ano deve ter 4 dígitos'); req(item.evento, 'falta evento (nome do evento)');
      req(item.ano_evento == null || ano(item.ano_evento), 'ano_evento deve ter 4 dígitos');
      req(item.abrangencia == null || ABRANGENCIA_EVENTO[item.abrangencia], `abrangencia inválida: ${item.abrangencia} (use ${Object.keys(ABRANGENCIA_EVENTO).join(', ')})`);
      req(Array.isArray(item.autores) && item.autores.length > 0, 'autores deve ser uma lista com pelo menos um nome, na ordem da publicação');
      for (const a of item.autores || []) req(typeof a === 'string' ? a.trim() : (a && a.nome), 'autor sem nome');
      break;
    default:
      e.push(`tipo desconhecido: ${item.tipo} (use orientacao, banca, projeto, concluir_projeto, anais)`);
  }
  return e;
}

module.exports = {
  norm, limparTitulo, nomeProprio, NATUREZA_ORIENTACAO, TESTADO_ORIENTACAO, NATUREZA_BANCA, NATUREZA_PROJETO,
  NATUREZA_ANAIS, ABRANGENCIA_EVENTO, NATUREZA_FINANCIAMENTO, citacaoBoa, escolherSugestao, argsDaChamada, mesmoItem, naLinha, validar,
};
