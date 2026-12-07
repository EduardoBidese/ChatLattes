#!/usr/bin/env node
// Lê no SIGAA as declarações de participação em banca (título, data, curso e membros de cada uma).
// Antes: no Chrome da porta 9222, faça login no SIGAA e abra
//   Portal do Docente > Declarações > Declaração de participação em banca (a lista de "Bancas com participação do docente").
//   node sigaa_bancas.js [saida.json]      (padrão: meu_lattes/bancas_sigaa.json)
// Retoma de onde parou se for rodado de novo. NÃO grava CPF (a declaração traz, o script descarta).
const fs = require('fs');
const L = require('./lattes');
const W = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const saida = process.argv[2] || 'meu_lattes/bancas_sigaa.json';
  fs.mkdirSync(require('path').dirname(require('path').resolve(saida)), { recursive: true });
  const { browser, page } = await L.conectar({ aba: '/sigaa/' });
  const out = fs.existsSync(saida) ? JSON.parse(fs.readFileSync(saida, 'utf-8')) : [];
  const naLista = () => page.evaluate(() => document.body.innerText.includes('Data da banca'));
  const linhas = () => page.evaluate(() => [...document.querySelectorAll('tr')].filter(r => r.cells.length >= 4 && /\d{6,} - /.test(r.cells[1] ? r.cells[1].innerText : '')).length);
  try {
    if (!(await naLista())) throw new Error('Abra no SIGAA a lista "Bancas com participação do docente" (a URL é a mesma da declaração; procure a coluna "Data da banca").');
    for (let i = out.length; i < 500; i++) {
      await page.waitForLoadState('load').catch(() => {}); await W(1500);
      if (!(await naLista())) { await page.getByText('Voltar', { exact: true }).first().click(); await W(4000); }
      if (i >= await linhas()) break;
      const linha = await page.evaluate(i => {
        const r = [...document.querySelectorAll('tr')].filter(r => r.cells.length >= 4 && /\d{6,} - /.test(r.cells[1] ? r.cells[1].innerText : ''))[i];
        const t = r.innerText.replace(/\s+/g, ' ').trim(); r.querySelector('a').click(); return t;
      }, i);
      await W(4000);
      const t = await page.evaluate(() => document.body.innerText);
      const m = t.match(/graduando\(a\) (.+?), intitulad[ao]:\s+([\s\S]+?)\s+no (CURSO DE .+?) do (.+?) da .+? no dia (\d{1,2}) de (\w+) de (\d{4})\.\s+Membros da Banca\s+([\s\S]+?)\n\s*\n\s*\n/);
      const MES = { janeiro: 1, fevereiro: 2, 'março': 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
      out.push(m ? {
        papel: linha.split(' ')[0] === 'Orientador' ? 'orientador' : 'membro', aluno: m[1], titulo: m[2].replace(/\s+/g, ' ').trim(), curso: m[3],
        data: `${m[7]}-${String(MES[m[6].toLowerCase()] || 0).padStart(2, '0')}-${m[5].padStart(2, '0')}`,
        membros: m[8].split('\n').map(s => s.trim()).filter(Boolean),
      } : { linha, erro: 'não consegui ler a declaração' });
      console.log(i, m ? `${m[1]} | ${m[7]} | ${m[2].replace(/\s+/g, ' ').slice(0, 70)}` : 'FALHOU: ' + linha);
      fs.writeFileSync(saida, JSON.stringify(out, null, 1));
      await page.getByText('Voltar', { exact: true }).first().click(); await W(4000);
    }
    console.log(`\n${out.length} bancas em ${saida}`);
  } finally { await browser.close(); }
})();
