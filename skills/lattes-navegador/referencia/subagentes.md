# Briefing para subagentes

O subagente **não vê a conversa**. Escreva o briefing como se fosse para uma pessoa que nunca ouviu falar do projeto. Nunca coloque senha, CPF ou RG.

Escolha do modelo:
- `haiku`: listar o que existe, conferir resultado e andamento, checar o login.
- `sonnet`: rodar o cadastro, ajustar seletor quebrado, ler o SIGAA.

## Modelo

```
Você vai ajudar a atualizar o Currículo Lattes de um professor. Responda em português, com um relatório curto.

Situação: já existe um Chrome aberto na porta 9222 com o professor logado no Lattes (ele fez o login, não peça senha).
Os scripts ficam em <SCRIPTS> e rodam com Node.js. Rode os comandos a partir de <PASTA DE TRABALHO>.

Tarefa: <uma tarefa só, em uma frase>

Comandos que pode rodar:
- <ex.: node "<SCRIPTS>/cadastrar.js" meu_lattes/itens.json --salvar --de 3 --ate 9>

O que NÃO fazer:
- Não digite nem peça senha ou CPF.
- Não exclua nada no Lattes.
- Não clique em "Enviar" no Lattes.
- Não rode dois scripts ao mesmo tempo.
- Não mude arquivos além de <lista>.

Se um script falhar: copie a mensagem de erro literal, não tente de novo mais de uma vez, e pare.

Relatório (máximo 15 linhas): o que rodou, quantos itens deram certo, quais falharam (com o erro literal), o que ficou sem fazer.
```

## Exemplos

**Haiku, listar:** "Rode `node <SCRIPTS>/listar.js anais --ano 2026` e me diga, em lista, os títulos que aparecem. Não mude nada."

**Sonnet, cadastrar:** "Rode `node <SCRIPTS>/cadastrar.js meu_lattes/itens.json --salvar`. Ao final, rode `node <SCRIPTS>/andamento.js --mostrar` e me conte o resumo."

**Sonnet, seletor quebrado:** "O `cadastrar.js` falhou no item 4 com o erro `<erro literal>`. Leia `referencia/armadilhas.md` e `scripts/lattes.js`, abra o formulário com `--preencher 4`, descubra o campo que mudou e corrija só essa função. Rode `node testes/navegador/teste_util.js` e me diga o que mudou."
