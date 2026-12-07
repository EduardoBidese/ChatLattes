// Preenche formulários do Currículo Lattes no Chrome do próprio usuário (porta de depuração 9222),
// já logado por ele. Cada formulário do Lattes fica num iframe; as buscas (instituição, curso, agência,
// órgão, financiador) abrem outros iframes. As armadilhas estão em referencia/armadilhas.md.
require('./preparar').garantir(); // instala o playwright-core na primeira vez
const { chromium } = require('playwright-core');
const U = require('./util');

const W = ms => new Promise(r => setTimeout(r, ms));
const frame = (page, re) => page.frames().find(f => re.test(f.url()));

async function conectar({ porta = 9222, aba = 'cnpq.br' } = {}) {
  const browser = await chromium.connectOverCDP(`http://localhost:${porta}`);
  const ctx = browser.contexts()[0];
  const pages = ctx.pages().filter(p => p.url().includes(aba));
  const page = pages.find(p => /cvlattesweb/i.test(p.url())) || pages[0];
  if (!page) throw new Error(`Nenhuma aba com "${aba}". Abra o Lattes no Chrome da porta ${porta} e faça login.`);
  if (aba === 'cnpq.br' && !/cvlattesweb/i.test(page.url())) {
    await browser.close();
    throw new Error('O Lattes está aberto, mas não no editor. Faça login e entre em "Atualizar currículo" (a URL tem "cvlattesweb").');
  }
  return { browser, page };
}

// Abre uma seção pelo nome do menu (os submenus ficam escondidos: clique pelo DOM).
// O menu repete o mesmo texto em vários links, e um deles pode apontar para outra lista (o primeiro
// "Orientações e supervisões em andamento" abre pkg_arte_nova): prefira o link cujo onclick abre a lista esperada.
async function abrirSecao(page, nome, reLista) {
  await page.reload(); await W(4000);
  const ok = await page.evaluate(([n, re]) => {
    const as = [...document.querySelectorAll('a')].filter(a => a.innerText.trim() === n);
    const a = (re && as.find(a => new RegExp(re, 'i').test(a.getAttribute('onclick') || ''))) || as[0];
    if (a) a.click(); return !!a;
  }, [nome, reLista && reLista.source]);
  if (!ok) throw new Error(`menu não encontrado: ${nome}`);
  await W(4000);
}

const SECOES = {
  orientacao_concluida: ['Orientações e supervisões concluídas', /pkg_orient\.lista/i, /pkg_orient\.form/i],
  orientacao_andamento: ['Orientações e supervisões em andamento', /pkg_orient\.lista/i, /pkg_orient\.form/i],
  banca: ['Participação em bancas de trabalhos de conclusão', /pkg_banca_trab\.lista/i, /PKG_BANCA_TRAB\.form/i],
  projeto_pesquisa: ['Projetos de pesquisa', /pkg_projeto\.lista/i, /pkg_projeto\.form/i],
  projeto_desenvolvimento: ['Projeto de desenvolvimento tecnológico', /pkg_projeto\.lista/i, /pkg_projeto\.form/i],
  projeto_extensao: ['Projeto de extensão', /pkg_projeto\.lista/i, /pkg_projeto\.form/i],
  projeto_outros: ['Outros tipos de projetos', /pkg_projeto\.lista/i, /pkg_projeto\.form/i],
  // O 4º item (opcional) escolhe, entre os links repetidos do menu, o que abre esta lista.
  anais: ['Trabalhos publicados em anais de eventos', /pkg_trabalho\.lista/i, /pkg_trabalho\.form/i, /pkg_trabalho\.lista\?f_cod/i],
};

// Linhas da lista de uma seção: [{seq, texto}]
async function listar(page, secao) {
  const [menu, reLista, , reMenu] = SECOES[secao];
  await abrirSecao(page, menu, reMenu || reLista);
  const l = frame(page, reLista);
  return l.$$eval('tr[onclick]', trs => trs.map(t => ({ seq: (t.getAttribute('onclick').match(/f_seq=(\d+)/i) || [])[1], texto: t.innerText.replace(/\s+/g, ' ').trim() })));
}

async function novoItem(page, secao) {
  const [menu, reLista, reForm, reMenu] = SECOES[secao];
  await abrirSecao(page, menu, reMenu || reLista);
  // Lista vazia: o Lattes já abre o formulário de item novo por cima, e ele cobre o link "Incluir novo item".
  if (!frame(page, reForm)) { await frame(page, reLista).getByText('Incluir novo item').first().click(); await W(4500); }
  const f = frame(page, reForm);
  if (!f) throw new Error('formulário não abriu');
  return f;
}

async function abrirItem(page, secao, busca) {
  const [menu, reLista, reForm, reMenu] = SECOES[secao];
  await abrirSecao(page, menu, reMenu || reLista);
  const n = await frame(page, reLista).evaluate(b => {
    const rs = [...document.querySelectorAll('tr[onclick]')].filter(r => r.innerText.includes(b));
    if (rs.length === 1) rs[0].click(); return rs.length;
  }, busca);
  if (n !== 1) throw new Error(`"${busca}": ${n} linhas encontradas (precisa ser 1)`);
  await W(4500);
  return frame(page, reForm);
}

// Salva o formulário e devolve a mensagem de erro do Lattes, se houver (vem em .caixaMsg, não em alert).
async function salvar(page, f, { viaCheck = false } = {}) {
  if (viaCheck) await f.evaluate(() => check());
  else {
    let ok = false;
    for (const x of page.frames()) { const b = x.getByText('Salvar', { exact: true }).filter({ visible: true }); if (await b.count().catch(() => 0)) { await b.first().click(); ok = true; break; } }
    if (!ok) throw new Error('botão Salvar não encontrado');
  }
  await W(6000);
  return page.evaluate(() => [...document.querySelectorAll('.caixaMsg')].filter(d => d.offsetParent && /Não foi possível/.test(d.innerText)).map(d => d.innerText.trim()).join(' | '));
}

// ---------- buscas (instituição, curso, agência) usadas por orientação e banca ----------

async function escolherInstituicao(page, f, nome, busca) {
  await f.locator('input[name=f_inst] ~ a').first().click(); await W(3000);
  const fi = frame(page, /prc_inst_form/i);
  await fi.fill('input[name=f_nome]', busca || nome); await fi.press('input[name=f_nome]', 'Enter'); await W(4000);
  for (const x of page.frames()) {
    const ok = await x.evaluate(n => { const a = [...document.querySelectorAll('a')].find(a => a.innerText.trim().startsWith(n + ' (')); if (a) a.click(); return !!a; }, nome).catch(() => false);
    if (ok) { await W(2500); return; }
  }
  throw new Error(`instituição não encontrada na busca: ${nome}`);
}

async function escolherCurso(page, f, curso) {
  await f.evaluate(() => curso()); await W(3500);
  const fc = frame(page, /prc_curso_form/i);
  const ok = await fc.evaluate(c => {
    const n = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const s = document.querySelector('select[name=f_curso]');
    const i = [...s.options].findIndex(o => n(o.text).startsWith(n(c)));
    if (i < 0) return [...s.options].map(o => o.text).filter(t => t.trim() && !t.includes('___'));
    s.selectedIndex = i; selecionar(); return true;
  }, curso);
  if (ok !== true) throw new Error(`curso "${curso}" não existe nessa instituição. Opções: ${ok.join('; ')}`);
  await W(2500);
}

// Clicar no link da lista de agências esconde o formulário atrás da lista (testado).
// Por isso chamamos atribuir(código, nome) direto no iframe.
async function escolherAgencia(page, f, agencia) {
  await f.check('input[name=F_BOLSA][value="S"]'); await W(800);
  await f.locator('a[title^="Clique aqui para selecionar / cadastrar uma agência"]').click(); await W(3500);
  const fa = frame(page, /prc_agencia/i);
  const chamadas = await fa.$$eval('a[onclick*="atribuir"]', as => as.map(a => a.getAttribute('onclick')));
  const alvo = chamadas.map(U.argsDaChamada).find(([, nome]) => nome === agencia || U.norm(nome).includes(U.norm(agencia)));
  if (!alvo) throw new Error(`agência não encontrada: ${agencia}`);
  await fa.evaluate(([c, n]) => atribuir(c, n), alvo); await W(3000);
}

// ---------- listas com sugestão (pessoas, palavras-chave) ----------

const wrapper = (f, i) => f.locator('.suggest-wrapper').nth(i);

// Pessoa (autor, participante de banca, membro de equipe). Usa a sugestão com a melhor citação;
// se não houver, "Incluir novo": preencher o nome e dar Tab, que o Lattes gera a citação.
// Escrever a citação antes do Tab duplica o texto (testado).
// opcoes.citacao: força a sugestão com essa citação exata (ex.: "MÜLLER, I. S."); se ela não existir, dá erro em vez de criar outra.
// opcoes.busca: o que digitar na busca (padrão: os dois primeiros nomes; use só o primeiro nome se o cadastro antigo tiver nome mais comprido).
async function addPessoa(f, nome, log = [], idx = 0, opcoes = {}) {
  const inp = wrapper(f, idx).locator('input').first();
  await inp.scrollIntoViewIfNeeded(); await inp.click(); await inp.fill('');
  await inp.pressSequentially(opcoes.busca || nome.split(' ').slice(0, 2).join(' '), { delay: 40 }); await W(3000);
  const sug = await f.evaluate(i => [...document.querySelectorAll('.suggest-content')[i].querySelectorAll('a')].map(a => a.innerText.trim()), idx);
  const pref = U.escolherSugestao(sug, nome, opcoes.citacao);
  if (opcoes.citacao && !pref) throw new Error(`autor ${nome}: não achei a sugestão com a citação "${opcoes.citacao}". Sugestões: ${sug.join('; ') || '(nenhuma)'}`);
  if (pref) {
    await f.evaluate(([i, t]) => [...document.querySelectorAll('.suggest-content')[i].querySelectorAll('a')].find(a => a.innerText.trim() === t).click(), [idx, pref]);
    log.push(`${nome}: sugestão ${pref}`);
  } else {
    await wrapper(f, idx).locator('a', { hasText: 'Incluir novo' }).click(); await W(2000);
    const n = f.locator('input[name=nomeAutor], #nomeAutor').filter({ visible: true }).first();
    await n.click(); await n.fill(nome); await n.press('Tab'); await W(900);
    const cit = await f.locator('input[name=nomeAutorComoCitado], #nomeAutorComoCitado').filter({ visible: true }).first().inputValue();
    await f.getByText('confirmar', { exact: true }).filter({ visible: true }).first().click();
    log.push(`${nome}: novo, citação ${cit}`);
  }
  await W(1800);
}

// O próprio usuário, pela citação configurada (ex.: "SOUZA, A. M.").
async function addEu(f, eu, idx = 0) {
  const inp = wrapper(f, idx).locator('input').first();
  await inp.scrollIntoViewIfNeeded(); await inp.click(); await inp.fill('');
  await inp.pressSequentially(eu.nome.split(' ').slice(0, 2).join(' '), { delay: 40 }); await W(3000);
  const ok = await f.evaluate(([i, c]) => { const a = [...document.querySelectorAll('.suggest-content')[i].querySelectorAll('a')].find(a => a.innerText.includes('(' + c + ')')); if (a) a.click(); return !!a; }, [idx, eu.citacao]);
  if (!ok) throw new Error(`sua citação "${eu.citacao}" não apareceu nas sugestões`);
  await W(1800);
}

async function addPalavraChave(f, kw, idx) {
  const inp = wrapper(f, idx).locator('input').first();
  await inp.scrollIntoViewIfNeeded(); await inp.click(); await inp.fill(''); await inp.pressSequentially(kw, { delay: 50 }); await W(2800);
  const achou = await f.evaluate(([i, k]) => {
    const n = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const a = [...document.querySelectorAll('.suggest-content')[i].querySelectorAll('a')].find(a => n(a.innerText) === n(k)); if (a) a.click(); return !!a;
  }, [idx, kw]);
  if (!achou) {
    await wrapper(f, idx).locator('a', { hasText: /Incluir nov/ }).first().click(); await W(1200);
    await f.getByText('confirmar', { exact: true }).filter({ visible: true }).first().click();
  }
  await W(1800);
}

// Índice do .suggest-wrapper de palavras-chave: o primeiro cujo placeholder fala em palavra-chave.
const idxPalavraChave = f => f.evaluate(() => [...document.querySelectorAll('.suggest-wrapper input')].findIndex(i => /palavra-chave/i.test(i.value)));

// ---------- tipos ----------

async function cadastrarOrientacao(page, d, cfg, { salvarNoFim = true } = {}) {
  const c = { ...cfg.orientacao, ...d };
  const secao = d.situacao === 'andamento' ? 'orientacao_andamento' : 'orientacao_concluida';
  const f = await novoItem(page, secao);
  const cod = (d.situacao === 'andamento' ? 'A' : '') + U.NATUREZA_ORIENTACAO[d.natureza];
  await f.check(`input[name=F_COD_PROD][value="${cod}"]`); await W(1000);
  // "Tipo" da orientação de outra natureza fica vazio, como nos registros recentes do Lattes.
  await f.fill('input[name=f_titulo]', U.limparTitulo(d.titulo));
  await f.fill('input[name=f_ano]', String(d.ano));
  if (await f.locator('input[name=F_RELEV][value="N"]').count()) await f.check('input[name=F_RELEV][value="N"]');
  await f.fill('input[name=f_nme_orient]', d.orientando);
  await escolherInstituicao(page, f, c.instituicao, c.instituicao_busca);
  await escolherCurso(page, f, c.curso);
  if (d.bolsa) await escolherAgencia(page, f, d.bolsa === true ? c.agencia : d.bolsa);
  else if (await f.locator('input[name=F_BOLSA][value="N"]').count()) await f.check('input[name=F_BOLSA][value="N"]');
  const ik = await idxPalavraChave(f);
  for (const kw of d.palavras_chave || []) await addPalavraChave(f, kw, ik);
  if (!salvarNoFim) return { preenchido: true };
  const erro = await salvar(page, f);
  return { erro };
}

async function cadastrarBanca(page, d, cfg, { salvarNoFim = true } = {}) {
  const c = { ...cfg.banca, ...d };
  const f = await novoItem(page, 'banca');
  await f.check(`input[name=F_COD_PROD][value="${U.NATUREZA_BANCA[d.natureza || 'graduacao']}"]`); await W(1000);
  await f.fill('input[name=f_titulo]', U.limparTitulo(d.titulo));
  await f.fill('input[name=f_ano]', String(d.ano));
  await f.fill('input[name=f_nme_orient]', d.candidato);
  await escolherInstituicao(page, f, c.instituicao, c.instituicao_busca);
  await escolherCurso(page, f, c.curso);
  const log = [];
  await addEu(f, cfg.eu, 0);
  for (const m of d.membros || []) if (U.norm(m) !== U.norm(cfg.eu.nome)) await addPessoa(f, m, log, 0);
  const ik = await idxPalavraChave(f);
  for (const kw of d.palavras_chave || []) await addPalavraChave(f, kw, ik);
  if (!salvarNoFim) return { preenchido: true, log };
  const erro = await salvar(page, f);
  return { erro, log };
}

async function marcarCoordenador(f, nome) {
  const idx = await f.evaluate(a => {
    const n = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
    let e = document.querySelectorAll('.suggest-wrapper')[0]; for (let k = 0; k < 6; k++) e = e.parentElement;
    return [...e.querySelector('table').rows].findIndex(r => { const m = r.innerText.match(/\(([^)]+)\)\s*(sim|não)?\s*$/); return m && n(m[1]) === n(a); });
  }, nome);
  if (idx < 0) throw new Error(`coordenador não está na equipe: ${nome}`);
  // A célula "não" vira um select ao ser clicada.
  await f.evaluate(i => { let e = document.querySelectorAll('.suggest-wrapper')[0]; for (let k = 0; k < 6; k++) e = e.parentElement; e.querySelector('table').rows[i].cells[2].click(); }, idx);
  await W(800);
  await f.locator('td select').filter({ has: f.locator('option[value=s]') }).first().selectOption('s'); await W(400);
  await f.locator('[name=f_titulo]').click(); await W(800);
}

async function addFinanciador(page, f, fin) {
  await f.locator('#grid2 img.botaoAdicionar').click(); await W(3500);
  const z = frame(page, /pp_lista_inst\?f_pgm=INSTFINANC/i);
  await z.fill('input[name=f_nome]', fin.busca || fin.instituicao); await z.press('input[name=f_nome]', 'Enter'); await W(4000);
  const ok = await frame(page, /PP_LISTA_INST$/i).evaluate(n => { const a = [...document.querySelectorAll('a')].find(a => a.innerText.trim().startsWith(n + ' (')); if (a) a.click(); return !!a; }, fin.instituicao);
  if (!ok) throw new Error(`financiador não encontrado: ${fin.instituicao}`);
  await W(3500);
  const e = frame(page, /EDITAR_FINANCIAMENTO/i);
  if (fin.codigo) await e.fill('input[name=f_cod_proj]', String(fin.codigo).replace(/\D/g, ''));
  await e.selectOption('select[name=f_natureza]', { label: fin.natureza });
  await e.evaluate(() => check()); await W(3000);
}

async function cadastrarProjeto(page, d, cfg, { salvarNoFim = true } = {}) {
  const c = { ...cfg.projeto, ...d };
  const f = await novoItem(page, 'projeto_pesquisa'); // o mesmo formulário serve para todas as naturezas
  await f.fill('[name=f_titulo]', U.limparTitulo(d.titulo));
  const max = await f.$eval('[name=f_ref]', e => e.maxLength);
  let desc = d.descricao;
  if (max > 0 && desc.length > max) { desc = desc.slice(0, max); desc = desc.slice(0, desc.lastIndexOf('.') + 1); }
  await f.fill('[name=f_ref]', desc);
  await f.selectOption('[name=F_TPO_NATUREZA]', U.NATUREZA_PROJETO[d.natureza]);
  await f.selectOption('[name=F_TPO_SITUACAO]', d.fim ? 'C' : 'A');
  await f.fill('[name=F_ANO_INIC]', String(d.inicio));
  if (d.fim) await f.fill('[name=F_ANO_FIM]', String(d.fim));
  await f.check('input[name=f_tpo_pesq_emp][value=N]');
  await f.check('input[name=f_sta_inovacao][value=N]');
  // instituição de execução
  await f.evaluate(() => sele_inst()); await W(3500);
  const li = frame(page, /pp_lista_inst\?f_pgm=INSTVINCULO/i);
  const inp = li.locator('input[type=text]').first(); await inp.fill(c.instituicao_busca || c.instituicao); await inp.press('Enter'); await W(4000);
  const okI = await frame(page, /PP_LISTA_INST$/i).evaluate(n => { const a = [...document.querySelectorAll('a')].find(a => a.innerText.trim().startsWith(n + ' (')); if (a) a.click(); return !!a; }, c.instituicao);
  if (!okI) throw new Error(`instituição de execução não encontrada: ${c.instituicao}`);
  await W(3000);
  // Órgão/Unidade é obrigatório
  await f.evaluate(() => orgao()); await W(3500);
  const okO = await frame(page, /pp_orgao_cargo/i).evaluate(n => { const a = [...document.querySelectorAll('a[onclick*="atribuir"]')].find(a => a.innerText.trim().startsWith(n)); if (a) a.click(); return a ? true : [...document.querySelectorAll('a[onclick*="atribuir"]')].map(a => a.innerText.trim()); }, c.orgao);
  if (okO !== true) throw new Error(`órgão "${c.orgao}" não encontrado. Opções: ${okO.join('; ')}`);
  await W(2500);
  const log = [];
  await addEu(f, cfg.eu, 0);
  for (const m of d.equipe || []) if (U.norm(m) !== U.norm(cfg.eu.nome)) await addPessoa(f, m, log, 0);
  await marcarCoordenador(f, d.coordenador || cfg.eu.nome);
  if (d.alunos_graduacao) await f.fill('[name=F_NRO_GRADUACAO]', String(d.alunos_graduacao));
  for (const fin of d.financiadores || []) await addFinanciador(page, f, fin);
  if (!salvarNoFim) return { preenchido: true, log };
  const erro = await salvar(page, f, { viaCheck: true });
  return { erro, log };
}

// Linhas da tabela de autores/equipe do formulário (o primeiro .suggest-wrapper), como "Nome (CITAÇÃO)".
const lerPessoas = f => f.evaluate(() => {
  let e = document.querySelectorAll('.suggest-wrapper')[0]; for (let k = 0; k < 6 && e.parentElement; k++) e = e.parentElement;
  return [...e.querySelector('table').rows].map(r => r.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean);
});

// Trabalho publicado em anais de eventos (formulário pkg_trabalho, o mesmo para completo, resumo e resumo expandido).
// d.autores: nomes na ordem da publicação; cada um é texto ou { nome, citacao, busca }. Você (cfg.eu) entra pela sua citação.
async function cadastrarAnais(page, d, cfg, { salvarNoFim = true } = {}) {
  const f = await novoItem(page, 'anais');
  await f.check(`input[name=F_COD_PROD][value="${U.NATUREZA_ANAIS[d.natureza]}"]`); await W(600);
  await f.fill('input[name=f_titulo]', U.limparTitulo(d.titulo));
  await f.fill('input[name=f_ano]', String(d.ano));
  await f.selectOption('select[name=f_pais]', d.pais || 'BRA');
  await f.selectOption('select[name=F_IDIOMA]', d.idioma || 'PT');
  if (d.link) await f.fill('input[name=f_homepage]', d.link);
  await f.check('input[name=F_RELEV][value="N"]');
  await f.check('input[name=F_STA_DIVULGACAO_CIENTIFICA][value="N"]');
  if (d.abrangencia) await f.check(`input[name=f_tipo_evento][value="${U.ABRANGENCIA_EVENTO[d.abrangencia]}"]`);
  await f.fill('input[name=f_evento]', d.evento);
  if (d.cidade) await f.fill('input[name=f_cidade_evento]', d.cidade);
  await f.fill('input[name=f_ano_evento]', String(d.ano_evento || d.ano));
  if (d.titulo_anais) await f.fill('input[name=f_titulo_pub]', d.titulo_anais);
  if (d.volume) await f.fill('input[name=f_volume]', String(d.volume));
  if (d.fasciculo) await f.fill('input[name=f_fasciculo]', String(d.fasciculo));
  if (d.isbn) await f.fill('input[name=f_isbn]', String(d.isbn)); // não existe campo de ISSN
  const log = [];
  for (const a of d.autores) {
    const au = typeof a === 'string' ? { nome: a } : a;
    if (U.norm(au.nome) === U.norm(cfg.eu.nome)) await addEu(f, cfg.eu, 0);
    else await addPessoa(f, au.nome, log, 0, { citacao: au.citacao, busca: au.busca });
  }
  log.push('AUTORES NO FORMULÁRIO (confira a ordem e as citações): ' + (await lerPessoas(f)).join(' | '));
  if (!salvarNoFim) return { preenchido: true, log };
  const erro = await salvar(page, f);
  return { erro, log };
}

const LISTA_PROJETO = { pesquisa: 'projeto_pesquisa', desenvolvimento: 'projeto_desenvolvimento', extensao: 'projeto_extensao', ensino: 'projeto_outros', outra: 'projeto_outros' };

async function concluirProjeto(page, d) {
  const secao = Object.keys(SECOES).find(k => SECOES[k][0] === d.lista);
  if (!secao) throw new Error(`lista desconhecida: ${d.lista}`);
  const f = await abrirItem(page, secao, d.busca);
  await f.selectOption('[name=F_TPO_SITUACAO]', 'C');
  await f.fill('[name=F_ANO_FIM]', String(d.fim));
  const titulo = await f.$eval('[name=f_titulo]', e => e.value);
  const limpo = U.limparTitulo(titulo);
  if (limpo !== titulo) await f.fill('[name=f_titulo]', limpo); // senão o "&" some ao salvar
  const erro = await salvar(page, f, { viaCheck: true });
  return { erro };
}

module.exports = {
  conectar, abrirSecao, listar, novoItem, abrirItem, salvar, SECOES, LISTA_PROJETO,
  cadastrarOrientacao, cadastrarBanca, cadastrarProjeto, cadastrarAnais, concluirProjeto, addPessoa, addEu, addPalavraChave, lerPessoas,
};
