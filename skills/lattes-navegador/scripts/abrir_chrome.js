#!/usr/bin/env node
// Abre uma JANELA NOVA do Chrome, com perfil próprio e porta de depuração 9222, na página do Lattes,
// e espera você fazer o login. Funciona no Windows, macOS e Linux. Nunca digita senha nem CPF.
//
//   node abrir_chrome.js                  abre, vai para "Atualizar currículo" e espera o login (até 10 minutos)
//   opções: --porta 9222   --espera 10 (minutos)   --perfil CAMINHO   --url ENDERECO   --sem-espera
//           --chrome CAMINHO (se o Chrome estiver num lugar incomum; ou use a variável CHROME_PATH)
//
// Se já houver um Chrome com a porta 9222 aberta, o script só abre uma janela nova nele.
// Códigos de saída: 0 = logado (ou --sem-espera), 1 = o tempo acabou sem login, 2 = Chrome não encontrado ou não abriu.
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const W = ms => new Promise(r => setTimeout(r, ms));
const URL_LATTES = 'https://lattes.cnpq.br/';

// Onde o Chrome costuma estar, por sistema. Devolve o primeiro caminho que existe, ou null.
function acharChrome(env = process.env, plataforma = process.platform, existe = fs.existsSync) {
  if (env.CHROME_PATH && existe(env.CHROME_PATH)) return env.CHROME_PATH;
  const candidatos = [];
  if (plataforma === 'win32') {
    for (const base of [env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA]) {
      if (base) candidatos.push(path.join(base, 'Google', 'Chrome', 'Application', 'chrome.exe'));
    }
  } else if (plataforma === 'darwin') {
    candidatos.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
    if (env.HOME) candidatos.push(path.posix.join(env.HOME, 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'));
  } else {
    for (const dir of (env.PATH || '').split(':')) {
      for (const nome of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
        if (dir) candidatos.push(path.posix.join(dir, nome));
      }
    }
    candidatos.push('/opt/google/chrome/chrome', '/usr/bin/google-chrome', '/snap/bin/chromium');
  }
  return candidatos.find(c => existe(c)) || null;
}

// Já está no editor do Lattes (depois do login)? Recebe as URLs de todas as abas e janelas internas.
// O editor mora em ".../cvlattesweb/PKG_MENU.menu"; a página de login não tem "pkg_menu".
const estaLogado = urls => urls.some(u => /cvlattesweb\/pkg_menu/i.test(u) || /cvlattesweb\/pkg_(orient|banca_trab|projeto|trabalho)/i.test(u));

function pegarJson(porta, caminho) {
  return new Promise(resolve => {
    const req = http.get({ host: '127.0.0.1', port: porta, path: caminho, timeout: 2000 }, res => {
      let s = ''; res.on('data', d => { s += d; });
      res.on('end', () => { try { resolve(JSON.parse(s)); } catch { resolve(null); } });
    });
    req.on('error', () => resolve(null)); req.on('timeout', () => { req.destroy(); resolve(null); });
  });
}

const portaAberta = async porta => !!(await pegarJson(porta, '/json/version'));

function lerOpcoes(argv) {
  const opt = n => { const i = argv.indexOf('--' + n); return i < 0 ? undefined : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true); };
  return {
    porta: Number(opt('porta') || 9222),
    espera: Number(opt('espera') || 10),
    perfil: opt('perfil') || path.join(os.homedir(), '.chatlattes', 'chrome-perfil'),
    url: opt('url') || URL_LATTES,
    chrome: opt('chrome') || undefined,
    semEspera: !!opt('sem-espera'),
  };
}

function iniciarChrome(chrome, o) {
  fs.mkdirSync(o.perfil, { recursive: true });
  const filho = spawn(chrome, [
    `--remote-debugging-port=${o.porta}`, `--user-data-dir=${o.perfil}`,
    '--no-first-run', '--no-default-browser-check', '--new-window', o.url,
  ], { detached: true, stdio: 'ignore' });
  filho.on('error', () => {}); filho.unref();
}

// Abre uma janela nova (não só uma aba) no Chrome que já está na porta. Devolve true se abriu.
async function janelaNova(browser, url) {
  try {
    const s = await browser.newBrowserCDPSession();
    await s.send('Target.createTarget', { url, newWindow: true });
    return true;
  } catch { return false; }
}

async function main() {
  const o = lerOpcoes(process.argv.slice(2));
  require('./preparar').garantir();
  const { chromium } = require('playwright-core');

  const jaAberto = await portaAberta(o.porta);
  if (jaAberto) {
    console.log(`Já existe um Chrome na porta ${o.porta}. Vou abrir uma janela nova nele.`);
  } else {
    const chrome = o.chrome || acharChrome();
    if (!chrome) {
      console.error('Não encontrei o Google Chrome. Instale em https://www.google.com/chrome ou rode de novo com --chrome "CAMINHO DO CHROME".');
      process.exit(2);
    }
    console.log('Abrindo uma janela nova do Chrome (perfil próprio, separado do seu Chrome de todo dia)...');
    iniciarChrome(chrome, o);
    for (let i = 0; i < 40 && !(await portaAberta(o.porta)); i++) await W(500);
    if (!(await portaAberta(o.porta))) {
      console.error(`O Chrome abriu, mas a porta ${o.porta} não respondeu. Feche todas as janelas do Chrome criadas por este script e tente de novo.`);
      process.exit(2);
    }
  }

  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${o.porta}`);
  try {
    if (jaAberto && !(await janelaNova(browser, o.url))) {
      await pegarJson(o.porta, '/json/new?' + encodeURIComponent(o.url)); // plano B: aba nova
    }
    await W(1500);
    // Tenta clicar em "Atualizar currículo" na página do Lattes que acabou de abrir.
    await clicarAtualizar(browser, o.url);

    if (o.semEspera) { console.log('Janela aberta. Faça o login no Lattes.'); return; }
    console.log('\nFaça o login no Lattes na janela que abriu (CPF, senha e o código, se pedir).');
    console.log('Eu não vejo nem digito sua senha. Quando você entrar em "Atualizar currículo", eu sigo sozinho.');
    console.log(`Espero até ${o.espera} minuto(s).\n`);
    const fim = Date.now() + o.espera * 60 * 1000;
    while (Date.now() < fim) {
      const urls = browser.contexts().flatMap(c => c.pages().flatMap(p => [p.url(), ...p.frames().map(f => f.url())]));
      if (estaLogado(urls)) { console.log('Login detectado. Pode continuar.'); return; }
      await W(2000);
    }
    console.error(`Passaram ${o.espera} minutos e não vi o login. Entre no Lattes (botão "Atualizar currículo", depois CPF e senha) e rode este comando de novo.`);
    process.exitCode = 1;
  } finally {
    await browser.close().catch(() => {}); // só desconecta; o Chrome continua aberto
  }
}

// Procura o link "Atualizar currículo" na janela do Lattes e clica. Se não achar, a pessoa clica.
async function clicarAtualizar(browser, url) {
  const host = (() => { try { return new URL(url).host; } catch { return 'lattes.cnpq.br'; } })();
  for (let i = 0; i < 10; i++) {
    const pagina = browser.contexts().flatMap(c => c.pages()).find(p => p.url().includes(host));
    if (pagina) {
      const link = pagina.getByRole('link', { name: /atualizar curr[ií]culo/i }).filter({ visible: true }).first();
      if (await link.count().catch(() => 0)) {
        await link.click({ timeout: 5000 }).catch(() => {});
        return true;
      }
    }
    await W(1000);
  }
  console.log('Não achei o botão "Atualizar currículo" sozinho. Na janela aberta, clique nele.');
  return false;
}

module.exports = { acharChrome, estaLogado };
if (require.main === module) main().catch(e => { console.error('Erro:', e.message); process.exit(2); });
