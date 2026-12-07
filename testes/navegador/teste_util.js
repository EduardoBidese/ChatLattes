// Teste sem navegador da skill lattes-navegador. Rode: node testes/navegador/teste_util.js
// Os casos vêm de problemas reais encontrados ao cadastrar no Lattes (ver referencia/armadilhas.md).
const assert = require('assert');
const path = require('path');
const { execFileSync } = require('child_process');
const SK = path.resolve(__dirname, '../../skills/lattes-navegador');
const U = require(path.join(SK, 'scripts/util.js'));

// O Lattes apaga "–" e "&"
assert.strictEqual(U.limparTitulo('AGRO 4.0 – Sistema'), 'AGRO 4.0 - Sistema');
assert.strictEqual(U.limparTitulo('P&D em Automação'), 'P e D em Automação');
assert.strictEqual(U.limparTitulo('Sistema de Visão — Pesquisa'), 'Sistema de Visão - Pesquisa');

// Nomes do SIGAA vêm em maiúsculas
assert.strictEqual(U.nomeProprio('LAURA HELENA CORRÊA EXEMPLO'), 'Laura Helena Corrêa Exemplo');
assert.strictEqual(U.nomeProprio('BEATRIZ DA ROCHA'), 'Beatriz da Rocha');
assert.strictEqual(U.nomeProprio('JOÃO LUIZ BORBA E CASTRO'), 'João Luiz Borba e Castro');

// Entre sugestões repetidas, a citação boa ganha da quebrada
const sug = ['Marcos Prado (PRADOarcos PradoM, M.)', 'Marcos Prado (PRADO, M.)'];
assert.strictEqual(U.escolherSugestao(sug, 'Marcos Prado'), 'Marcos Prado (PRADO, M.)');
assert.strictEqual(U.escolherSugestao(['Paula Regina Mota Exemplo (EXEMPLO, P. R. MPaula Regina Mota Exemplo.)', 'Paula Regina Mota Exemplo (EXEMPLO, P. R. M.)'], 'Paula Regina Mota Exemplo'),
  'Paula Regina Mota Exemplo (EXEMPLO, P. R. M.)');
assert.strictEqual(U.escolherSugestao(['Otávio Luiz Ramos Junior (RAMOS JUNIOR, O. L.)'], 'Otávio Luiz Ramos Junior'), 'Otávio Luiz Ramos Junior (RAMOS JUNIOR, O. L.)');
assert.strictEqual(U.escolherSugestao(['Marcos Prado Neto (NETO, M. P.)'], 'Marcos Prado'), null); // homônimo parcial não serve

// Citação pedida: acha o cadastro antigo (nome mais comprido, com trema) que a busca pelo nome sozinho não acharia
const antigas = ['Isabela Müller da Silva (MÜLLER, I. S.)', 'Isabela Muller (MULLER, I.)', 'Isabela Torres (TORRES, I.)'];
assert.strictEqual(U.escolherSugestao(antigas, 'Isabela Müller', 'MÜLLER, I. S.'), 'Isabela Müller da Silva (MÜLLER, I. S.)');
assert.strictEqual(U.escolherSugestao(antigas, 'Isabela Müller', 'MÜLLER, X.'), null);
assert.strictEqual(U.escolherSugestao(antigas, 'Carla Müller', 'MÜLLER, I. S.'), null); // primeiro nome diferente não serve

// Argumentos do onclick da agência
assert.deepStrictEqual(U.argsDaChamada("atribuir('000200000993','(IFC) Instituto Federal Catarinense - Rio do Sul'); return false;"),
  ['000200000993', '(IFC) Instituto Federal Catarinense - Rio do Sul']);
assert.deepStrictEqual(U.argsDaChamada("atribuir('000204000998','NIT - Núcleo de Inovação Tecnológica',1);"), ['000204000998', 'NIT - Núcleo de Inovação Tecnológica', 1]);

// Repetição = mesmo título e ano
assert.ok(U.mesmoItem({ titulo: 'Sistema de Visão', ano: 2023 }, { titulo: 'SISTEMA DE VISÃO', ano: '2023' }));
assert.ok(!U.mesmoItem({ titulo: 'Sistema de Visão', ano: 2023 }, { titulo: 'Sistema de Visão', ano: 2024 }));

// Na lista do Lattes, bolsista e voluntário do mesmo projeto têm o mesmo título e ano: o sobrenome separa
const linha = 'Carlos Pereira Lima. AGRO 4.0 - Sistema de irrigação. 2022. Iniciação Científica - Instituto Federal Catarinense';
assert.ok(U.naLinha(linha, { titulo: 'AGRO 4.0 – Sistema de irrigação', ano: 2022, orientando: 'Carlos Pereira Lima' }));
assert.ok(!U.naLinha(linha, { titulo: 'AGRO 4.0 – Sistema de irrigação', ano: 2022, orientando: 'Beatriz Almeida Costa' }));
assert.ok(U.naLinha(linha, { titulo: 'AGRO 4.0 - Sistema de irrigação', inicio: 2022 })); // projeto: sem aluno
// Lista de bancas: a linha não traz o candidato, então o candidato não pode barrar a conferência (falso "não apareceu")
const linhaBanca = '3 Sistema de visão para triagem de peças. Graduação 2026';
assert.ok(U.naLinha(linhaBanca, { tipo: 'banca', titulo: 'Sistema de visão para triagem de peças', ano: 2026, candidato: 'Daniel Rocha' }));
assert.ok(!U.naLinha(linhaBanca, { tipo: 'banca', titulo: 'Sistema de visão para triagem de peças', ano: 2025, candidato: 'Daniel Rocha' }));
// Anais: título e ano
const linhaAnais = '12 Sistema de visão para classificação de frutas: primeiros resultados 10º Encontro Exemplo 2026';
assert.ok(U.naLinha(linhaAnais, { tipo: 'anais', titulo: 'Sistema de visão para classificação de frutas: primeiros resultados', ano: 2026 }));
assert.ok(!U.naLinha(linhaAnais, { tipo: 'anais', titulo: 'Sistema de visão para classificação de frutas: primeiros resultados', ano: 2025 }));
// título mais longo que o cadastrado: não é o mesmo (antes bastavam os 60 primeiros caracteres)
assert.ok(!U.naLinha(linhaAnais, { tipo: 'anais', titulo: 'Sistema de visão para classificação de frutas: primeiros resultados com redes neurais', ano: 2026 }));
assert.ok(U.naLinha(linhaAnais, { tipo: 'anais', titulo: 'Sistema de visão para classificação de frutas: primeiros resultados com redes neurais', ano: 2026 }, { prefixo: 40 }));

// Validação
assert.deepStrictEqual(U.validar({ tipo: 'projeto', natureza: 'pesquisa', titulo: 'x', descricao: 'y', inicio: 2019, fim: 2017 }), ['fim antes do início (o Lattes recusa)']);
assert.ok(U.validar({ tipo: 'orientacao', natureza: 'estagio', titulo: 'x', ano: 2020, orientando: 'y' })[0].startsWith('natureza inválida'));
assert.deepStrictEqual(U.validar({ tipo: 'banca', titulo: 'x', ano: 2024, candidato: 'y' }), []);

// Anais de eventos
const anais = { tipo: 'anais', natureza: 'resumo_expandido', titulo: 'x', ano: 2026, evento: 'Evento Exemplo', autores: ['Ana Souza', { nome: 'Isabela Torres', citacao: 'TORRES, I. S.' }] };
assert.deepStrictEqual(U.validar(anais), []);
assert.ok(U.validar({ ...anais, natureza: 'poster' })[0].startsWith('natureza inválida'));
assert.ok(U.validar({ ...anais, autores: [] }).some(m => m.startsWith('autores')));
assert.ok(U.validar({ ...anais, evento: '' }).includes('falta evento (nome do evento)'));
assert.ok(U.validar({ ...anais, ano_evento: 26 }).includes('ano_evento deve ter 4 dígitos'));
assert.ok(U.validar({ ...anais, abrangencia: 'mundial' })[0].startsWith('abrangencia inválida'));
assert.deepStrictEqual(U.validar({ ...anais, abrangencia: 'regional' }), []);
assert.strictEqual(U.NATUREZA_ANAIS.resumo_expandido, '123');
assert.strictEqual(U.ABRANGENCIA_EVENTO.regional, 'R');

// O exemplo passa na validação da linha de comando
const out = execFileSync(process.execPath, [path.join(SK, 'scripts/cadastrar.js'), path.join(SK, 'referencia/exemplo_itens.json'), '--validar'], { encoding: 'utf-8' });
assert.ok(/7 itens válidos/.test(out), out);

// Andamento: tabela do que foi feito e do que falta
const A = require(path.join(SK, 'scripts/andamento.js'));
const itensA = [{ tipo: 'orientacao', titulo: 'Título A', orientando: 'Ana', fonte: 'SIGAA' }, { tipo: 'banca', titulo: 'Título B | com barra' }, { tipo: 'anais', titulo: 'Título C' }];
const chaveA = (it, i) => `${i}|${it.tipo}|${it.titulo}`;
const resA = { [chaveA(itensA[0], 0)]: { status: 'ok' }, [chaveA(itensA[1], 1)]: { status: 'erro', erro: 'Não foi possível salvar' } };
let tabela = A.atualizar([], itensA, resA, chaveA, '2026-12-07');
assert.strictEqual(tabela.length, 3);
assert.deepStrictEqual(tabela[0], ['Título A (Ana)', 'orientacao', 'feito', '2026-12-07', 'SIGAA']);
assert.ok(tabela[1][2].startsWith('falta (erro:')); assert.ok(!tabela[1][0].includes('|'));
assert.strictEqual(tabela[2][2], 'falta');
tabela = A.adicionar(tabela, { item: 'Título D', tipo: 'orientacao', fonte: 'SIGAA' }, '2026-12-07');
assert.strictEqual(tabela[3][2], 'pendente de dado');
// nova rodada: o item que falhava agora está feito, sem duplicar a linha
resA[chaveA(itensA[1], 1)] = { status: 'ja_existia' };
const lida = A.lerTabela(A.renderizar(tabela, '2026-12-07'));
assert.strictEqual(lida.length, 4);
const tabela2 = A.atualizar(lida, itensA, resA, chaveA, '2026-12-08');
assert.strictEqual(tabela2.length, 4); assert.strictEqual(tabela2[1][2], 'feito (já estava no Lattes)');
assert.strictEqual(A.resumo(tabela2), '2 feito(s), 1 falta(m), 1 pendente(s) de dado. Total: 4.');

// Chrome: onde achar e como saber que o login terminou
const AC = require(path.join(SK, 'scripts/abrir_chrome.js'));
assert.strictEqual(AC.acharChrome({ PROGRAMFILES: 'C:\\PF' }, 'win32', p => p.replace(/\\/g, '/').endsWith('PF/Google/Chrome/Application/chrome.exe')), path.join('C:\\PF', 'Google', 'Chrome', 'Application', 'chrome.exe'));
assert.strictEqual(AC.acharChrome({}, 'darwin', p => p.startsWith('/Applications/Google Chrome.app')), '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
assert.strictEqual(AC.acharChrome({ PATH: '/usr/local/bin:/usr/bin' }, 'linux', p => p === '/usr/bin/chromium'), '/usr/bin/chromium');
assert.strictEqual(AC.acharChrome({}, 'linux', () => false), null);
assert.ok(!AC.estaLogado(['https://lattes.cnpq.br/', 'https://wwws.cnpq.br/cvlattesweb/pkg_logon.entrar']));
assert.ok(AC.estaLogado(['https://lattes.cnpq.br/', 'https://wwws.cnpq.br/cvlattesweb/PKG_MENU.menu?f_cod=ABC']));

console.log('OK: todos os testes passaram');
