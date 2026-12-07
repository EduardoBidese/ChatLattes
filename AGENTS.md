# ChatLattes: instruções para agentes de código (Codex e outros)

Este projeto atualiza o Currículo Lattes (CNPq) e lê dados do SIGAA controlando o **Chrome do próprio usuário**.
Converse em português, com frases curtas. Nunca invente dados: se falta título, ano, curso ou nome, pergunte ou busque
numa fonte (SIGAA, certificado, ata).

Existe uma única ferramenta: `skills/lattes-navegador/`. O `SKILL.md` dela é o roteiro passo a passo: siga-o. Antes de
mexer no código, leia `skills/lattes-navegador/referencia/armadilhas.md`.

Tudo entra pelos formulários do Lattes. O importador de XML do Lattes só grava produções (orientações e bancas não
gravam, projetos não têm módulo), por isso não é usado.

## Como o controle do navegador funciona

1. `node skills/lattes-navegador/scripts/abrir_chrome.js` abre uma **janela nova** do Chrome (perfil próprio em
   `~/.chatlattes/chrome-perfil`, depuração na **porta 9222**) no site do Lattes e espera o login.
2. **O usuário** faz o login. Você nunca digita nem pede senha ou CPF.
3. Os scripts Node (`playwright-core`) se conectam a esse Chrome por CDP: `chromium.connectOverCDP('http://localhost:9222')`.
   A função `conectar({ aba })` de `scripts/lattes.js` já faz isso e escolhe a aba pelo trecho da URL
   (`'cnpq.br'` para o Lattes, `'/sigaa/'` para o SIGAA).

Requisitos: Node.js 18+ e Google Chrome. As dependências se instalam sozinhas (`scripts/preparar.js`).

**Sandbox do Codex:** os scripts precisam acessar `localhost:9222`. Se o sandbox bloquear a rede, a conexão falha com
`ECONNREFUSED` ou timeout. Libere o acesso à rede (em `~/.codex/config.toml`: `[sandbox_workspace_write]` com
`network_access = true`) ou peça ao usuário para aprovar o comando. Se o Codex estiver no WSL, o `localhost` pode não
chegar ao Chrome do Windows: rode o `node` pelo Windows.

## Comandos (rodar a partir da pasta de trabalho do usuário; os arquivos dele ficam em `meu_lattes/`)

```
node <scripts>/abrir_chrome.js                       # janela nova + espera o login
node <scripts>/listar.js [secao] [--ano 2026]        # o que já está no Lattes -> meu_lattes/lattes_atual.json
node <scripts>/sigaa_bancas.js [saida.json]          # declarações de banca do SIGAA (título, data, membros)
node <scripts>/cadastrar.js <itens.json> --validar   # confere o arquivo, sem navegador
node <scripts>/cadastrar.js <itens.json> --preencher 0   # preenche o item 0 e PARA antes de salvar
node <scripts>/cadastrar.js <itens.json> --salvar    # salva um por um, conferindo repetição; resultado.json; andamento
node <scripts>/andamento.js <itens.json>             # atualiza meu_lattes/andamento.md
```

Tipos de item: `orientacao`, `banca`, `projeto`, `concluir_projeto`, `anais`. O formato do `itens.json` está em
`skills/lattes-navegador/referencia/campos.md` (exemplo fictício em `exemplo_itens.json`). O `resultado.json` é gravado
ao lado do `itens.json`; rodando de novo, retoma de onde parou.

Para ler outra tela do SIGAA ou do Lattes que não tenha script, use a mesma conexão:

```js
const L = require('<scripts>/lattes');
(async () => {
  const { browser, page } = await L.conectar({ aba: '/sigaa/' });
  console.log(await page.evaluate(() => document.body.innerText));
  await browser.close(); // desconecta; não fecha o Chrome do usuário
})();
```

Só leia. Não clique em nada que grave, envie ou exclua no SIGAA.

## Regras (não quebrar)

- **Primeiro item sempre com `--preencher`** (sem salvar): o usuário confere na tela. `--salvar` só com autorização
  explícita dele ("pode salvar", "vai salvando").
- **Excluir registro: sempre perguntar antes**, item por item. Os scripts não excluem nada.
- Antes de cadastrar, rode `listar.js` e compare. Repetição = mesmo título e mesmo ano na mesma seção. O mesmo aluno
  com IC, estágio e TCC são três registros diferentes e corretos.
- Quando o Lattes e o SIGAA divergirem, pergunte qual vale (na dúvida, proponha o SIGAA).
- Ao terminar, lembre o usuário de clicar em **Enviar** no topo do Lattes. Sem isso, nada vai para o currículo público.
- Nada fixo de uma instituição no código: instituição, curso, agência e órgão vêm do `config` do `itens.json`.
- Títulos passam por `limparTitulo()` (o Lattes apaga "–" e "&"). Pessoa nova: nome + Tab. Agência: `atribuir()` no
  iframe, nunca clicar no link.
- Tarefa repetitiva é feita pelos scripts, não pelo modelo. Tipo de item novo e repetitivo: faça um à mão e depois
  transforme em código (`util.js`, `lattes.js`, `cadastrar.js`, `campos.md`, teste).

## Dados do usuário e repositório público

- Os dados do usuário ficam em `meu_lattes/` (fora do git): `itens.json`, `resultado.json`, `lattes_atual.json`,
  `bancas_sigaa.json`, `andamento.md`. Crie os `itens.json` de trabalho ali, não dentro de `skills/`.
- **Nunca** coloque dado real (do usuário, de alunos ou colegas: nomes, ID Lattes, CPF, RG, e-mail) em arquivos
  versionados. Este repositório é público. Exemplos e testes usam nomes fictícios.

## Testes (rodar depois de mudar código)

```
cd skills/lattes-navegador/scripts && npm install
cd ../../.. && node testes/navegador/teste_util.js
```
