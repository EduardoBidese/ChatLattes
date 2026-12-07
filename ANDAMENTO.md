# Andamento do projeto ChatLattes

Situação em 7 de dezembro de 2026.

## O que já funciona (testado no Lattes real)

- Abrir o Chrome com perfil próprio e porta 9222 no Windows (`abrir_chrome.js`, testado em porta de teste; a espera pelo login no Lattes real ainda não foi vista).
- Listar o que já está no Lattes (`listar.js`): orientações, bancas, projetos.
- Cadastrar **orientações concluídas** (TCC, IC, estágio e outra natureza) e **orientação em andamento de IC**.
- Cadastrar **banca de graduação**.
- Cadastrar **projetos** (pesquisa, desenvolvimento, extensão, outros), com equipe, coordenador, financiadores e órgão.
- **Concluir projeto antigo**.
- Ler as **declarações de banca do SIGAA** (`sigaa_bancas.js`).
- Conferir repetição por título e ano antes de cada item, e retomar de onde parou (`resultado.json`).
- Tabela de andamento (`andamento.js`), testada sem navegador.
- Testes sem navegador: `node testes/navegador/teste_util.js`.

## O que falta para terminar

- [ ] **Testar o tipo `anais` pelo script no Lattes real.** O formulário foi preenchido à mão (resumo expandido, evento regional); o `cadastrarAnais` de `lattes.js` foi escrito a partir dessas anotações e não rodou ainda.
- [ ] Testar os outros valores de anais: `completo`, `resumo` e as abrangências `local`, `nacional` e `internacional` (os códigos são os do Lattes, sem confirmação).
- [ ] Testar **outras bancas**: mestrado, doutorado, qualificação, especialização.
- [ ] Testar **outras orientações em andamento** (TCC, mestrado, doutorado) e orientações de pós-graduação.
- [ ] Testar a abertura da janela e a busca do Chrome no **macOS** e no **Linux**.
- [x] Detecção do login (`estaLogado`) confirmada no Lattes real em 07/12/2026.
- [ ] Confirmar no Lattes real o clique em "Atualizar currículo" (corrigido em 07/12/2026 para clicar só no link visível; ainda não rodado).
- [ ] Testar a instalação como plugin em outra máquina (`/plugin marketplace add` e `/plugin install`), inclusive o `npm install` automático.
- [ ] Testar o fluxo com **subagentes** (Haiku para listar, Sonnet para cadastrar).
- [ ] Outros tipos que ainda são feitos à mão: apresentação de trabalho, artigo em periódico, curso ministrado, produção técnica. Seguir o princípio do `SKILL.md`: fazer um à mão, depois virar código.
- [ ] Exemplo de contexto de outra instituição (os exemplos usam nomes do IFC só como modelo).

## Como contribuir

1. Faça um fork e rode `node testes/navegador/teste_util.js` antes e depois de mexer.
2. Antes de mudar `lattes.js`, leia `skills/lattes-navegador/referencia/armadilhas.md`.
3. Tipo novo: validação em `util.js`, preenchimento em `lattes.js`, ligação em `cadastrar.js`, formato em `campos.md`, exemplo FICTÍCIO em `exemplo_itens.json` e teste em `teste_util.js`. Só marque como "testado" depois que um item real aparecer na lista do Lattes.
4. Achou uma armadilha nova? Anote em `armadilhas.md`, com o sintoma e a solução.
5. **Nunca** coloque dado real (seu, de alunos, de colegas, ID Lattes, CPF, e-mail) em código, testes, issues ou exemplos.
6. Escreva em português do Brasil, com frases curtas.
