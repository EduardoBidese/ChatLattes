---
name: lattes-navegador
description: Atualiza o Currículo Lattes (CNPq) pelo navegador, com o login do próprio professor. Cadastra orientações (TCC, iniciação científica, estágio), participações em bancas, projetos (pesquisa, desenvolvimento, extensão) e trabalhos publicados em anais de eventos, e conclui projetos antigos. Lê no SIGAA as declarações de banca. Confere repetição antes de cada cadastro, salva um por um e mantém um arquivo de andamento (o que já foi feito e o que falta). Use quando o usuário disser "atualiza meu Lattes", quiser cadastrar orientações, bancas, projetos ou trabalhos em anais, passar dados do SIGAA para o Lattes ou ver o que falta no currículo.
---

# lattes-navegador: atualizar o Lattes pelo navegador

Você preenche os formulários do Lattes numa janela do Chrome, com o login que **o usuário** faz. Converse em português, com frases curtas: o usuário é professor, não programador.

## Regras que valem sempre

1. **Nunca invente dados.** Se falta título, ano, curso ou nome, pergunte ou busque numa fonte (SIGAA, ata, certificado).
2. **Nunca digite nem peça senha ou CPF.** O usuário faz o login sozinho na janela que o script abre.
3. **Nada de dado real em arquivos do plugin.** Os dados do usuário ficam na pasta `meu_lattes/` da pasta de trabalho dele.
4. **Excluir** algo do Lattes: sempre pergunte antes, item por item. Os scripts não excluem nada.
5. **Primeiro item sempre só preenchido**, sem salvar, para o usuário conferir na tela. Salvar em lote só com a autorização dele ("pode salvar", "vai salvando").

## Princípio: o repetitivo é feito por código, não por tokens

Cadastrar 20 itens, listar o que existe e conferir repetição são tarefas **repetitivas**: quem faz são os scripts. O modelo só:
- reúne as fontes e monta o `itens.json`;
- decide os casos de dúvida (qual fonte vale, o que é repetição);
- confere o resultado e conta ao usuário.

Não preencha formulário campo a campo na conversa se um script já cobre o tipo de item.

**Tipo de item que os scripts ainda não cobrem?** Faça assim:
1. Faça **um** item à mão (com `--preencher` ou lendo a tela), sem salvar em lote.
2. Anote os campos, os códigos e as armadilhas em `referencia/armadilhas.md`.
3. Transforme em código: validação em `scripts/util.js`, preenchimento em `scripts/lattes.js`, ligação em `scripts/cadastrar.js`, formato em `referencia/campos.md`, teste em `testes/navegador/teste_util.js` (no repositório do plugin).
4. Rode o resto pelo script.

Tipos cobertos hoje: `orientacao`, `banca`, `projeto`, `concluir_projeto` e `anais` (trabalho em anais de eventos).

## Onde estão os scripts

Neste plugin, os scripts ficam em `${CLAUDE_PLUGIN_ROOT}/skills/lattes-navegador/scripts/`. Rode todos a partir da pasta de trabalho do usuário (é nela que fica `meu_lattes/`), nunca de dentro da pasta do plugin. (Se `${CLAUDE_PLUGIN_ROOT}` aparecer sem valor, a skill foi copiada à mão: use a pasta `scripts/` ao lado deste arquivo.)

Rode os comandos a partir da **pasta de trabalho do usuário**, não de dentro do plugin. Os arquivos do usuário ficam em `meu_lattes/` dentro dela:

```
meu_lattes/itens.json          o que vai ser cadastrado
meu_lattes/resultado.json      o que o script já fez (para retomar)
meu_lattes/lattes_atual.json   o que já está no Lattes
meu_lattes/andamento.md        o que foi feito e o que falta
meu_lattes/bancas_sigaa.json   bancas lidas do SIGAA
```

Na primeira vez, os scripts instalam sozinhos o que precisam (`npm install`). Precisa de Node.js 18 ou mais novo e do Google Chrome.

## Passo 0. Perguntar sobre subagentes

No início, antes de qualquer coisa, pergunte ao usuário, com estas palavras:

> Posso usar subagentes? Eles fazem o trabalho repetitivo com um modelo mais barato e economizam seus tokens.

Guarde a resposta para a conversa toda. Detalhes na seção "Subagentes", mais abaixo.

## Passo 1. Abrir o Chrome e esperar o login

```
node "${CLAUDE_PLUGIN_ROOT}/skills/lattes-navegador/scripts/abrir_chrome.js"
```

O script abre uma **janela nova** do Chrome, com perfil próprio (separado do Chrome de todo dia) e porta de depuração 9222, já no site do Lattes, e tenta clicar em "Atualizar currículo". Depois **espera** o usuário fazer o login e só termina quando vê que ele entrou (até 10 minutos).

Diga ao usuário: "Abri uma janela do Chrome. Faça o login no Lattes nela. Eu não vejo a sua senha."

- Se já houver Chrome na porta 9222, o script só abre uma janela nova nele.
- Se o tempo acabar, peça ao usuário para entrar em "Atualizar currículo" e rode de novo.
- Se o Chrome não for achado, rode com `--chrome "caminho do chrome"`.
- Para o SIGAA: o usuário faz login nessa mesma janela, numa aba nova.

## Passo 2. Reunir os dados

Fontes, em ordem de preferência:
- **SIGAA**, se a instituição usa: com a lista "Bancas com participação do docente" aberta, rode `node "${CLAUDE_PLUGIN_ROOT}/skills/lattes-navegador/scripts/sigaa_bancas.js"`. Você recebe título, data e membros de cada banca.
- Documentos do usuário: atas, certificados, relatórios, anais em PDF, lista de projetos.
- O que o usuário disser na conversa.

Quando o Lattes e o SIGAA divergirem, pergunte qual vale. Na dúvida, proponha o SIGAA, que é o registro oficial.

## Passo 3. Ver o que já existe

```
node "${CLAUDE_PLUGIN_ROOT}/skills/lattes-navegador/scripts/listar.js"                    # todas as seções
node "${CLAUDE_PLUGIN_ROOT}/skills/lattes-navegador/scripts/listar.js" anais --ano 2026   # só uma seção, só um ano
```

Compare com o que você vai cadastrar. Repetição é **o mesmo título e o mesmo ano** na mesma seção. O mesmo aluno com IC, estágio e TCC são três registros diferentes e corretos. O mesmo trabalho em eventos diferentes não é repetição.

Mostre ao usuário: o que falta, o que já existe e o que está diferente (título, ano, membros).

## Passo 4. Montar o `itens.json`

Siga `referencia/campos.md` (exemplo fictício em `referencia/exemplo_itens.json`). Pegue instituição, curso, agência e órgão de um registro parecido que já existe no Lattes do usuário, para manter o padrão dele. Salve em `meu_lattes/itens.json` e valide:

```
node "${CLAUDE_PLUGIN_ROOT}/skills/lattes-navegador/scripts/cadastrar.js" meu_lattes/itens.json --validar
```

O que não puder ser cadastrado por falta de dado vai para o andamento como "pendente de dado":

```
node "${CLAUDE_PLUGIN_ROOT}/skills/lattes-navegador/scripts/andamento.js" --adicionar "Título do trabalho" --tipo anais --situacao "pendente de dado" --fonte "falta o ano"
```

## Passo 5. Primeiro item: preencher e parar

```
node "${CLAUDE_PLUGIN_ROOT}/skills/lattes-navegador/scripts/cadastrar.js" meu_lattes/itens.json --preencher 0
```

O formulário fica aberto na tela, **sem salvar**. Peça ao usuário para conferir cada campo e salvar. Se algo estiver errado, corrija o `itens.json` e rode de novo. Nos trabalhos em anais, o script também imprime a lista de autores lida do formulário: confira a ordem e as citações.

## Passo 6. O resto: salvar um por um

Só com a autorização do usuário:

```
node "${CLAUDE_PLUGIN_ROOT}/skills/lattes-navegador/scripts/cadastrar.js" meu_lattes/itens.json --salvar
```

Para cada item o script confere se já existe (mesmo título inteiro e mesmo ano: pula). Se só o começo do título bate com outro do mesmo ano, ele marca `parecido`, não cadastra e mostra a linha: pergunte ao usuário e, se for outro trabalho, ponha `"cadastrar_mesmo_assim": true` no item e rode de novo. Depois preenche, salva e confere se apareceu na lista. Ele para no primeiro erro e registra tudo em `resultado.json`. Rodando de novo, retoma de onde parou. Se um seletor quebrar, leia `referencia/armadilhas.md` antes de mexer em `scripts/lattes.js`.

## Passo 7. Andamento: o que foi feito e o que falta

Depois de **cada lote**, o `cadastrar.js` atualiza sozinho o arquivo `meu_lattes/andamento.md`. Você também pode rodar `node "${CLAUDE_PLUGIN_ROOT}/skills/lattes-navegador/scripts/andamento.js" meu_lattes/itens.json`.

O arquivo tem uma tabela: **Item, Tipo, Situação** (feito, falta, pendente de dado), **Data** e **Fonte**.

No fim de cada lote:
1. Mostre ao usuário o resumo (quantos feitos, quantos faltam, quantos pendentes de dado).
2. Liste o que falta e o que depende de um dado que só ele tem.
3. Lembre: **clique em "Enviar" no topo do Lattes.** Sem isso, nada vai para o currículo público.

Quando o `resultado.json` marcar `nao_apareceu`, não repita o cadastro: rode `listar.js` na seção e veja se o item está lá. Se estiver, rode o `cadastrar.js` de novo: ele acha o item na lista e o marca como já existente.

## Subagentes

Só use se o usuário respondeu **sim** no passo 0. Se respondeu **não**, faça tudo na conversa principal.

**Divisão do trabalho**
- **Você (modelo principal):** planeja, reúne e confere os dados, monta o `itens.json`, decide as dúvidas e conversa com o usuário.
- **Subagente com Haiku:** listar o que já existe (`listar.js`), conferir `resultado.json` e `andamento.md`, checar se o Chrome está logado. São tarefas de olhar e relatar.
- **Subagente com Sonnet:** rodar `cadastrar.js --salvar`, ajustar um seletor quebrado em `lattes.js`, ler dados do SIGAA.

**Regras**
- O subagente **não vê a conversa**. O briefing precisa ser completo: modelo em `referencia/subagentes.md`.
- **Nunca** coloque senha, CPF ou RG no briefing. O login é do usuário.
- Peça um **relatório curto**: o que rodou, o que deu certo, o que falhou, mensagens de erro literais.
- Um subagente de cada vez: dois scripts na mesma janela do Lattes se atrapalham.
- Você confere o relatório (e o `resultado.json`) antes de contar ao usuário.

## Cuidados

- Quando um item muda algo já cadastrado (título, ano, membros), mostre o antes e o depois.
- Orientação "em andamento" que virou concluída: cadastre a concluída e só depois pergunte se pode excluir a antiga.
- Não salve dados pessoais (CPF, RG) em arquivos. `sigaa_bancas.js` já descarta o CPF das declarações.
- Se o Lattes mudar e um seletor falhar, use `--preencher`, olhe a tela e leia `referencia/armadilhas.md`.
