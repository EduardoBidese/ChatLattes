# ChatLattes

Plugin público do Claude Code para atualizar o Currículo Lattes (CNPq) **só pelo navegador** (formulários do Lattes
no Chrome do usuário). Node.js + playwright-core via CDP, porta 9222. Texto para o usuário em português do Brasil,
frases curtas (o público são professores, não programadores).

Instalação do usuário: `/plugin marketplace add EduardoBidese/ChatLattes` e `/plugin install chatlattes@chatlattes`.
Este arquivo é para quem mexe no código; ele não vai como contexto para o usuário do plugin (quem guia o Claude é o `SKILL.md`).

## Estrutura

```
.claude-plugin/plugin.json, marketplace.json   manifestos (nome em minúsculas: chatlattes)
skills/lattes-navegador/
  SKILL.md                        roteiro da skill: subagentes -> Chrome/login -> dados -> listar -> itens.json -> preencher 1 -> salvar -> andamento
  scripts/preparar.js             npm install automático na primeira vez (lattes.js e abrir_chrome.js chamam)
  scripts/abrir_chrome.js         janela nova do Chrome (perfil ~/.chatlattes/chrome-perfil, porta 9222) + espera o login
  scripts/util.js                 funções puras (normalização, códigos, validação), testadas sem navegador
  scripts/lattes.js               preenchimento dos formulários (iframes, buscas, pessoas, coordenador, anais...)
  scripts/cadastrar.js            CLI: --validar | --preencher N | --salvar; confere repetição; resultado.json; andamento
  scripts/andamento.js            tabela meu_lattes/andamento.md (feito / falta / pendente de dado)
  scripts/listar.js, sigaa_bancas.js
  referencia/campos.md (formato do itens.json), armadilhas.md (LER antes de mexer em lattes.js),
             exemplo_itens.json (fictício), subagentes.md (modelo de briefing)
testes/navegador/teste_util.js    casos reais das armadilhas, sem navegador
ANDAMENTO.md                      o que funciona, o que falta, como contribuir
```

## Rodar os testes

```bash
cd skills/lattes-navegador/scripts && npm install
cd ../../.. && node testes/navegador/teste_util.js
claude plugin validate .
```

## Regras (não quebrar)

- Nunca digitar senha nem CPF; o usuário faz o login na janela que `abrir_chrome.js` abre.
- Nada fixo de uma instituição no código: instituição, curso, agência e órgão vêm do `config` e são escolhidos pelo nome. Nomes do IFC só como EXEMPLO na documentação.
- Títulos passam por `limparTitulo()` (o Lattes apaga "–" e "&").
- Pessoa nova: nome + Tab, nunca escrever a citação antes. Autor com cadastro antigo: `{ nome, citacao }`. Agência: `atribuir()` no iframe, nunca clicar no link.
- Primeiro item sempre com `--preencher` (sem salvar); `--salvar` só com autorização do usuário.
- Excluir registro: sempre perguntar antes. Os scripts não excluem nada.
- Dados do usuário ficam em `meu_lattes/` da pasta de trabalho dele (ignorado pelo git). Nunca gravar dentro do plugin (o plugin instalado é uma cópia em cache que muda a cada atualização).
- **Repositório público: nenhum dado real versionado** (ID Lattes, CPF, RG, e-mail, nomes de alunos e colegas, caminhos de usuário). Exemplos e testes usam nomes fictícios.
- Tarefa repetitiva é feita por script, não por tokens. Item novo e repetitivo: um à mão, depois vira código.

## Tipo novo

Natureza e validação em `util.js`, preenchimento em `lattes.js`, ligação em `cadastrar.js` (`secaoDo`, mapa de funções),
seção em `SECOES` de `lattes.js` (para conferir repetição), formato em `campos.md`, exemplo fictício em
`exemplo_itens.json`, caso em `teste_util.js`. Marcar "não testado" no README e no `ANDAMENTO.md` até um cadastro real
aparecer na lista do Lattes.
