# Armadilhas dos formulários do Lattes (testadas em setembro de 2026)

Tudo aqui foi descoberto cadastrando cerca de 60 registros reais num currículo. Antes de mudar `lattes.js`, leia.

## Estrutura

- A página principal é `PKG_MENU.menu`. Cada lista e cada formulário ficam num **iframe**: `pkg_orient.lista` e `pkg_orient.form` (orientações), `pkg_banca_trab.lista` e `PKG_BANCA_TRAB.form` (bancas), `pkg_projeto.lista` e `PKG_PROJETO.form` (projetos), `pkg_trabalho.form` (trabalhos em anais).
- Cada busca abre **outro** iframe: `prc_inst_form` (instituição), `prc_curso_form` (curso), `prc_agencia` (agência de bolsa), `PP_LISTA_INST` (instituição de projeto e financiador), `pp_orgao_cargo` (órgão), `EDITAR_FINANCIAMENTO`.
- O Lattes muda maiúsculas e minúsculas na URL (`PRC_INST_FORM`, `PKG_BANCA_TRAB.FORM`). Compare sem diferenciar.
- Vários itens de menu ficam escondidos em submenus. Clique pelo DOM, procurando o link pelo texto.
- O menu repete o mesmo texto em vários links, e nem todos apontam para a mesma lista: o primeiro "Orientações e supervisões em andamento" abre `pkg_arte_nova.lista`. Escolha o link pelo `onclick`.
- **Lista vazia:** o Lattes abre sozinho o formulário de item novo por cima da lista, e ele cobre o link "Incluir novo item". Use o formulário que já está aberto.
- Os erros de validação aparecem numa caixa `.caixaMsg` da página principal, **não** num `alert`. Depois de salvar, procure "Não foi possível".
- Os `confirm` do Lattes são diálogos de verdade, e o script precisa aceitá-los: excluir um item, coordenador que não é você.

## Campos

- **Agência da bolsa:** clicar no link da lista de agências **esconde o formulário atrás da lista** (os dados continuam lá, mas o usuário não vê nada). A saída é chamar `atribuir(código, nome)` dentro do iframe `prc_agencia`, com os argumentos lidos do `onclick` do link.
- **Curso:** a lista é um `<select>`. É preciso escolher a opção e chamar `selecionar()`, porque só mudar o valor não basta.
- **Pessoa nova** (autor, membro de banca ou de equipe): em "Incluir novo", preencha o nome e **dê Tab**, e o Lattes gera a citação sozinho. Escrever a citação antes disso **duplica o texto**. Foi assim que surgiram citações como `PRADOarcos PradoM, M.`.
- **Sugestões de pessoas:** o Lattes guarda todas as citações já usadas, inclusive as quebradas. Escolha a que tem o sobrenome em maiúsculas e as iniciais (`SOBRENOME, X. Y.`).
- **Palavra-chave nova:** depois de "Incluir nova", clique em "confirmar".
- **Títulos:** o Lattes **apaga** o travessão `–`/`—` e o `&` ao salvar. `P&D em Automação` virou `PD em Automação`. Troque por ` - ` e por `e` antes (`limparTitulo()`).
- **"Tipo" da orientação de outra natureza:** pode ficar vazio. A lista traz só os tipos que você já criou.

## Trabalhos em anais de eventos

- O formulário `pkg_trabalho.form` abre por "Incluir novo item" na lista `pkg_trabalho.lista`. A natureza é o rádio `F_COD_PROD`: 121 Completo, 122 Resumo, 123 Resumo expandido. Evento regional: `f_tipo_evento` = R.
- Campos: `f_titulo`, `f_ano`, `f_homepage` (link do trabalho), `f_evento`, `f_cidade_evento`, `f_ano_evento`, `f_titulo_pub` (título dos anais), `f_volume`, `f_fasciculo`. Não existe campo de ISSN (só `f_isbn`). Palavras-chave e áreas não são obrigatórias.
- Autores: o primeiro `.suggest-wrapper` do formulário, igual ao das bancas. É o `cadastrarAnais` de `lattes.js`, que usa `addEu` para você e `addPessoa` para os outros, na ordem da publicação, e no fim lê de volta a tabela de autores para você conferir.
- A lista de anais mistura todos os anos. A conferência de repetição usa título e ano.
- O Lattes tira o trema da citação gerada: "Isabela Müller" virou `MULLER, I.`, enquanto o cadastro antigo da mesma pessoa tem `MÜLLER, I. S.` (nome com "da Silva"). A sugestão antiga tem nome mais comprido, e `escolherSugestao` pelo nome não a acha. Solução no `itens.json`: passe o autor como `{ "nome": "Isabela Müller", "citacao": "MÜLLER, I. S." }` (e, se preciso, `"busca": "Isabela"`). O script escolhe a sugestão com essa citação exata e, se ela não existir, para com erro em vez de criar uma citação nova.
- Corrigir autor num trabalho recém-criado: ícone de lixeira na linha (img `alt` "clique para excluir o autor"), incluir de novo pela sugestão e subir com a seta `up-arrow` da linha até a posição certa.
- Na lista de bancas o texto da linha **não traz o nome do candidato**. Antes, a conferência exigia o sobrenome dele e dava falso "SALVOU MAS NÃO APARECEU NA LISTA". Corrigido: para banca, só título e ano contam (`naLinha` em `util.js`). Se aparecer o falso alarme em dados antigos de `resultado.json`, rode `cadastrar.js` de novo: ele acha o item na lista e marca como já existente.
- A conexão CDP às vezes dá `Timeout 30000ms` ou o iframe da lista não aparece: basta rodar de novo.

## Projetos

- **Órgão/Unidade é obrigatório.** Sem ele, a mensagem de erro aparece só depois de salvar.
- **Coordenador:** a coluna "Coordenador" da equipe mostra "não". Clicar na célula a transforma num `<select>` sim/não. A equipe precisa ter exatamente um coordenador.
- Se o coordenador não for você, aparece um `confirm` avisando que o projeto não poderá ser validado por ele. É preciso aceitar para salvar.
- A **natureza** decide a lista: `pesquisa` vai para Projetos de pesquisa, `desenvolvimento` para Projeto de desenvolvimento tecnológico, `extensao` para Projeto de extensão, e `ensino` ou `outra` para Outros tipos de projetos. O formulário é o mesmo.
- **Ano de fim antes do início** é recusado.
- Para projeto "em andamento", o ano de fim tem que ficar vazio.

## Orientações

- Não existe "mudar de em andamento para concluída". É preciso cadastrar a concluída e **excluir** a em andamento, e o botão Excluir abre um `confirm`.
- Se o mesmo aluno aparece mais de uma vez (IC, estágio, TCC), para conferir se já existe, compare **título e ano**, não só o nome.

## SIGAA (sistema acadêmico usado por várias instituições federais)

- Abre normalmente no mesmo Chrome da porta 9222, depois que o usuário faz login.
- A lista de bancas e a declaração de cada uma têm a **mesma URL**. Para saber em qual das duas telas você está, procure o texto "Data da banca".
- A declaração traz o CPF do docente. O script descarta.
- Os menus são JSF. Para clicar, procure o elemento pelo texto (XPath `normalize-space(text())`) e clique no `<a>` mais próximo.
- TCC sem banca cadastrada não tem título no SIGAA.

## Por que não XML

Orientações e bancas aparecem em verde na confirmação da importação de XML, mas **não gravam**, e projetos nem têm módulo de importação. Por isso tudo é feito pelos formulários (resumo no README do projeto).
