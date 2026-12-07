#!/usr/bin/env node
// Instala as dependências (playwright-core) na primeira vez que a skill roda.
// Outros scripts chamam garantir() no começo; você também pode rodar: node preparar.js
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const DIR = __dirname;
const instalado = () => fs.existsSync(path.join(DIR, 'node_modules', 'playwright-core', 'package.json'));

function garantir() {
  const major = Number(process.versions.node.split('.')[0]);
  if (major < 18) {
    console.error(`O Node.js desta máquina é o ${process.version}. A skill precisa do Node.js 18 ou mais novo (https://nodejs.org).`);
    process.exit(1);
  }
  if (instalado()) return;
  console.log('Primeira vez: instalando o que a skill precisa (playwright-core). Leva menos de um minuto.');
  const r = spawnSync('npm install --no-audit --no-fund --loglevel=error', { cwd: DIR, stdio: 'inherit', shell: true });
  if (r.status !== 0 || !instalado()) {
    console.error('Não consegui instalar. Confira a internet e se o npm funciona (npm -v). Depois rode de novo: node preparar.js');
    process.exit(1);
  }
  console.log('Pronto.');
}

module.exports = { garantir, instalado };
if (require.main === module) { garantir(); console.log('Tudo instalado.'); }
