# ChatLattes

Atualize o **Currículo Lattes (CNPq)** com a ajuda do Claude. Você faz o login. O Claude preenche os formulários, confere o que já existe e mostra o que falta.

É um plugin do **Claude Code**, feito para professores e pesquisadores. Funciona com o seu próprio Chrome. A sua senha nunca passa pelo plugin.

## O que ele faz

- Cadastra **orientações** (TCC, iniciação científica, estágio e outras), **bancas**, **projetos** (pesquisa, desenvolvimento, extensão) e **trabalhos publicados em anais de eventos**.
- Conclui projetos antigos que ficaram "em andamento".
- Lê no **SIGAA** as declarações de banca (título, data e membros).
- **Confere repetição** antes de cada cadastro: o mesmo título no mesmo ano não entra duas vezes.
- Guarda um **andamento**: o que já foi feito, o que falta e o que depende de um dado que só você tem.

## O que entra por onde

Tudo entra pelos formulários do Lattes, no navegador.

| Tipo | Situação |
|---|---|
| Orientação concluída (TCC, IC, estágio, outra natureza) | testado |
| Orientação em andamento | testado só para iniciação científica |
| Banca de graduação | testado |
| Outras bancas (mestrado, doutorado, qualificação) | ainda não testado |
| Projetos (pesquisa, desenvolvimento, extensão, outros) | testado |
| Concluir projeto antigo | testado |
| Trabalho em anais de eventos | resumo expandido em evento regional testado à mão; o cadastro pelo script ainda não foi testado no Lattes real |
| Declarações de banca do SIGAA | testado (só leitura) |

## Por que não XML

O Lattes tem um menu "Importar XML", mas o CNPq não documenta o formato. Depois de muitos testes num currículo real (setembro de 2026), a conclusão foi:

- o importador **só grava produções** (anais, apresentações, produção técnica);
- **orientações e bancas** aparecem na tela de confirmação, mas **não são gravadas**;
- **projetos** não têm módulo de importação.

Por isso este plugin faz tudo pelos formulários, como uma pessoa faria.

## O que você precisa

- **Claude Code** com conta paga.
- **Node.js 18 ou mais novo** (https://nodejs.org).
- **Google Chrome**.
- Windows, macOS ou Linux. Foi testado no Windows. No macOS e no Linux a busca do Chrome e a abertura da janela ainda não foram testadas.

## Como instalar

No Claude Code, digite os dois comandos:

```
/plugin marketplace add EduardoBidese/ChatLattes
/plugin install chatlattes@chatlattes
```

Na primeira vez que usar, o plugin instala sozinho o que precisa (leva menos de um minuto).

## Primeiro uso, passo a passo

1. Abra o Claude Code numa pasta sua, por exemplo `Documentos\Lattes`. Os seus arquivos de trabalho ficam na subpasta `meu_lattes`.
2. Peça: **"atualiza meu Lattes"**.
3. O Claude pergunta se pode usar subagentes (modelos mais baratos para o trabalho repetitivo). Responda sim ou não.
4. Uma **janela nova do Chrome** abre no site do Lattes. **Faça o login nela.** O Claude espera e segue sozinho quando você entrar.
5. Diga o que quer cadastrar e mostre as fontes: lista do SIGAA, atas, certificados, PDF dos anais.
6. O Claude mostra o que já existe e o que falta. Depois **preenche o primeiro item sem salvar**. Confira na tela e salve.
7. Se estiver tudo certo, autorize ("pode salvar") e ele cadastra o resto, um por um.
8. No fim ele mostra o andamento. **Clique em "Enviar" no topo do Lattes.** Sem isso, nada vai para o currículo público.

## Privacidade

- Os seus dados ficam **no seu computador**. O plugin não envia nada para ninguém, além do que o Claude Code já envia ao Claude na conversa.
- O **login é seu**. O plugin nunca pede nem digita senha ou CPF.
- A janela do Chrome usa um **perfil separado** (`.chatlattes/chrome-perfil` na sua pasta de usuário). Ela não toca nas suas senhas nem nas suas abas.
- Enquanto a janela está aberta, a porta 9222 aceita controle local. **Feche a janela quando terminar.**
- O leitor do SIGAA descarta o CPF que a declaração traz.
- Os arquivos de trabalho (`meu_lattes/`) têm dados reais. Não os publique.

## Direto no terminal (sem o Claude)

Os scripts funcionam sozinhos. Rode-os **da sua pasta de trabalho** (é nela que fica `meu_lattes/`, com os seus dados), apontando para a pasta `skills/lattes-navegador/scripts` do plugin. Exemplo, com `S` sendo essa pasta: `node S/listar.js`. Não rode de dentro da pasta do plugin: ela é substituída a cada atualização e os seus dados se perderiam.

```
node abrir_chrome.js                           # abre a janela e espera o login
node listar.js [secao] [--ano 2026]            # o que já está no Lattes
node cadastrar.js itens.json --validar         # confere o arquivo, sem navegador
node cadastrar.js itens.json --preencher 0     # preenche o item 0 e para antes de salvar
node cadastrar.js itens.json --salvar          # salva um por um, conferindo repetição
node andamento.js itens.json                   # atualiza a tabela do que foi feito e do que falta
node sigaa_bancas.js                           # declarações de banca do SIGAA
```

O formato do `itens.json` está em [`campos.md`](skills/lattes-navegador/referencia/campos.md), com exemplo fictício em [`exemplo_itens.json`](skills/lattes-navegador/referencia/exemplo_itens.json).

## Regras que o plugin segue

- **Nunca inventa dados.** Se falta um campo, pergunta ou busca numa fonte.
- **Usa o título exato e a ordem de autores da versão publicada.** Se a fonte divergir, pergunta.
- **Repetição** é o mesmo título e o mesmo ano. O mesmo trabalho em eventos diferentes não é repetição. O mesmo aluno com IC, estágio e TCC são três registros diferentes.
- **Excluir** algo do currículo: só com a sua confirmação, item por item. Os scripts não excluem nada.
- **Tarefa repetitiva é feita por script**, não pelo modelo: o Claude monta os dados e confere. Isso economiza o seu uso.

## Estrutura do projeto

```
.claude-plugin/        manifestos do plugin e do marketplace
skills/lattes-navegador/
  SKILL.md             o roteiro que o Claude segue
  scripts/             abrir_chrome, listar, cadastrar, andamento, sigaa_bancas (Node.js)
  referencia/          campos.md (formato dos dados), armadilhas.md (o que o Lattes tem de estranho), exemplo_itens.json
testes/navegador/      teste das funções puras, sem abrir o navegador
ANDAMENTO.md           o que já funciona, o que falta e como ajudar
```

## Testes

```
cd skills/lattes-navegador/scripts && npm install
cd ../../.. && node testes/navegador/teste_util.js
```

O teste cobre as armadilhas dos formulários (títulos com "–" e "&", citações quebradas, conferência de repetição, validação dos tipos, tabela de andamento e busca do Chrome). Ele não abre o Lattes.

## Limitações

- Os formulários do Lattes foram descobertos por tentativa. Se o CNPq mudar o site, um seletor pode quebrar. Abra uma *issue* com a mensagem de erro.
- Veja em [`ANDAMENTO.md`](ANDAMENTO.md) o que ainda não foi testado.

## Contribuir

Veja [`ANDAMENTO.md`](ANDAMENTO.md). Nunca coloque dado real (seu, de alunos ou de colegas) em issues, commits ou testes. Use nomes fictícios.

## Aviso

Projeto independente, sem vínculo com o CNPq. Confira sempre o resultado no seu currículo antes de clicar em **Enviar**.

## Licença

[MIT](LICENSE). Copyright 2026 Eduardo Bidese Puhl.
