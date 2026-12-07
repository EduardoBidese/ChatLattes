#!/usr/bin/env node
// Lista o que já está no Lattes, para comparar antes de cadastrar.
//   node listar.js                 todas as seções
//   node listar.js banca           só uma (orientacao_concluida, orientacao_andamento, banca, projeto_pesquisa,
//                                  projeto_desenvolvimento, projeto_extensao, projeto_outros, anais)
//   node listar.js anais --ano 2026   mostra só as linhas com esse ano (o arquivo guarda todas)
// Grava meu_lattes/lattes_atual.json na pasta atual.
const fs = require('fs');
const path = require('path');
const L = require('./lattes');

(async () => {
  const args = process.argv.slice(2);
  const iAno = args.indexOf('--ano'); const ano = iAno >= 0 ? args[iAno + 1] : null;
  const pedido = args.find((a, i) => !a.startsWith('--') && i !== (iAno >= 0 ? iAno + 1 : -1));
  const secoes = pedido ? [pedido] : Object.keys(L.SECOES);
  const { browser, page } = await L.conectar();
  const out = {};
  try {
    for (const s of secoes) {
      out[s] = await L.listar(page, s);
      const mostrar = ano ? out[s].filter(l => l.texto.includes(ano)) : out[s];
      console.log(`\n== ${s} (${mostrar.length}${ano ? ` de ${out[s].length}, ano ${ano}` : ''})`);
      mostrar.forEach(l => console.log('  ' + l.texto.slice(0, 200)));
    }
  } finally {
    fs.mkdirSync('meu_lattes', { recursive: true });
    fs.writeFileSync(path.join('meu_lattes', 'lattes_atual.json'), JSON.stringify(out, null, 1));
    await page.reload().catch(() => {});
    await browser.close();
  }
})();
