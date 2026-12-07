# Formato do `itens.json` (skill lattes-navegador)

Um arquivo com duas partes: `config`, com o que se repete em todos os itens, e `itens`, com a lista a cadastrar. Exemplo completo, com dados fictícios, em `exemplo_itens.json`.

## `config`

| Campo | O que é | Exemplo |
|---|---|---|
| `eu.nome` | seu nome completo, como está no Lattes | `"Ana Maria Souza"` |
| `eu.citacao` | sua citação preferida, exatamente como aparece nas sugestões | `"SOUZA, A. M."` |
| `orientacao.instituicao` | nome da instituição, como aparece na busca, sem o "(UF)" | `"Instituto Federal Catarinense - Rio do Sul"` |
| `orientacao.instituicao_busca` | (opcional) termo para a busca, se o nome completo não achar | `"Rio do Sul"` |
| `orientacao.curso` | começo do nome do curso, como aparece na lista da instituição | `"Bacharel em Engenharia Mecatrônica"` |
| `orientacao.agencia` | agência padrão, usada quando o item tem `"bolsa": true` | `"(IFC) Instituto Federal Catarinense - Rio do Sul"` |
| `banca.instituicao`, `banca.curso` | iguais aos de cima, para as bancas | `"Instituto Federal Catarinense"`, `"Engenharia Mecatrônica"` |
| `projeto.instituicao` | instituição de execução dos projetos | `"Instituto Federal Catarinense - Rio do Sul"` |
| `projeto.orgao` | Órgão/Unidade (obrigatório no Lattes): começo do nome | `"NIT - Núcleo de Inovação Tecnológica"` |
| `anais.*` | o que se repete nos trabalhos de um mesmo evento: `evento`, `cidade`, `abrangencia`, `titulo_anais`, `volume`, `fasciculo` | veja o tipo `anais` abaixo |

Qualquer campo de `config.orientacao`, `config.banca`, `config.projeto` ou `config.anais` pode ser repetido dentro de um item, e aí vale o do item.

Campo opcional em qualquer item: `"cadastrar_mesmo_assim": true`, para cadastrar mesmo quando o script achou um título **parecido** (mesmo começo e mesmo ano) e parou com `parecido`. Use só depois de conferir que é outro trabalho.

Os nomes de instituição, curso, agência e órgão deste arquivo e do `exemplo_itens.json` são só **exemplos**. Para descobrir os seus, abra um registro parecido que já existe no seu Lattes e copie a instituição e o curso.

Todo item aceita o campo opcional `fonte` (de onde veio o dado: "SIGAA", "ata", "certificado"). Ele vai para a tabela de andamento.

## Tipos de item

### `orientacao`

| Campo | Obrigatório | Valores |
|---|---|---|
| `natureza` | sim | `tcc`, `ic`, `outra` (testados); `mestrado`, `doutorado`, `especializacao`, `posdoc` |
| `situacao` | não | `concluida` (padrão) ou `andamento` (testado com `ic`) |
| `titulo`, `ano`, `orientando` | sim | `ano` = ano de término (concluída) |
| `bolsa` | não | `true` (usa `config.orientacao.agencia`), o nome de outra agência, ou omitido (sem bolsa) |
| `palavras_chave` | não | lista; usa a sugestão igual, senão inclui nova |

Estágio supervisionado entra como `natureza: "outra"`, com título no padrão `"Estágio curricular obrigatório - Empresa"`.

### `banca`

| Campo | Obrigatório | Valores |
|---|---|---|
| `natureza` | não | `graduacao` (padrão, testado); `mestrado`, `doutorado`, `qualificacao_mestrado`, `qualificacao_doutorado`, `especializacao` |
| `titulo`, `ano`, `candidato` | sim | |
| `membros` | não | nomes completos dos outros membros; você entra sempre, pela `config.eu` |
| `palavras_chave` | não | |

### `projeto`

| Campo | Obrigatório | Valores |
|---|---|---|
| `natureza` | sim | `pesquisa`, `desenvolvimento`, `extensao`, `ensino`, `outra` (decide em qual lista ele aparece) |
| `titulo`, `descricao`, `inicio` | sim | a descrição é cortada no último ponto se passar do limite do Lattes |
| `fim` | não | ano; `null` ou omitido = em andamento |
| `equipe` | não | nomes completos (você entra sempre) |
| `coordenador` | não | nome completo de alguém da equipe; padrão: você |
| `alunos_graduacao` | não | número |
| `financiadores` | não | lista de `{instituicao, busca, codigo, natureza}`; `natureza` = `Auxílio Financeiro`, `Bolsa`, `Remuneração`, `Cooperação` ou `Outra`; `codigo` só números |

Se o coordenador não for você, o Lattes avisa que não vai conseguir pedir validação a ele. O script aceita o aviso e salva.

### `anais` (trabalho publicado em anais de eventos)

Formulário de **Produção bibliográfica > Trabalhos em eventos**. Testado com resumo expandido em evento regional. Os outros valores usam os códigos do Lattes, mas ainda não foram testados.

| Campo | Obrigatório | Valores |
|---|---|---|
| `natureza` | sim | `resumo_expandido` (testado), `resumo`, `completo` |
| `titulo`, `ano`, `evento` | sim | `evento` = nome do evento, como nos anais |
| `autores` | sim | nomes completos, **na ordem da publicação**. Você entra pelo seu nome (igual a `config.eu.nome`), na posição certa. Cada autor é texto ou `{ "nome": "...", "citacao": "MÜLLER, I. S.", "busca": "Isabela" }` (veja abaixo) |
| `ano_evento` | não | padrão: o mesmo de `ano` |
| `cidade` | não | cidade do evento |
| `abrangencia` | não | `regional` (testado), `local`, `nacional`, `internacional` |
| `titulo_anais` | não | título dos anais (ex.: "Anais do 10º Encontro ...") |
| `volume`, `fasciculo` | não | números |
| `link` | não | endereço do trabalho (campo "home page") |
| `isbn` | não | o Lattes não tem campo de ISSN |
| `pais`, `idioma` | não | códigos do Lattes; padrão `BRA` e `PT` |

O item é marcado como "sem relevância" e "sem divulgação científica". Palavras-chave e áreas não são obrigatórias e o script não preenche.

**Autor com citação antiga.** O Lattes guarda a citação de quem já foi autor, e às vezes o cadastro antigo tem nome mais comprido ou acento que a citação nova perderia. Se a pessoa já tem citação cadastrada, passe `citacao` com o texto exato que aparece nas sugestões. Sem `citacao`, o script escolhe a sugestão de nome igual com a melhor citação, ou cria a pessoa nova.

Repetição: mesmo título e mesmo ano na lista de trabalhos em eventos. Ao terminar de preencher, o script mostra a tabela de autores lida do formulário: confira a ordem e as citações.

### `concluir_projeto`

Para projetos antigos que ficaram "em andamento".

| Campo | Obrigatório | Valores |
|---|---|---|
| `lista` | sim | `Projetos de pesquisa`, `Projeto de desenvolvimento tecnológico`, `Projeto de extensão` ou `Outros tipos de projetos` |
| `busca` | sim | trecho do título que só aparece nesse projeto |
| `fim` | sim | ano de término (não pode ser antes do início) |

## Dados do SIGAA

`sigaa_bancas.js` gera `meu_lattes/bancas_sigaa.json` com `papel` (orientador ou membro), `aluno`, `titulo`, `data`, `curso` e `membros`, onde cada membro vem como `"NOME (vínculo)"`. Para virar item de `banca`, tire o `(vínculo)` e passe o nome por `nomeProprio()` (em `util.js`).

Os TCCs que ainda não têm banca cadastrada no SIGAA não têm título lá. O título só entra quando a banca é solicitada.
