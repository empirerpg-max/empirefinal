# Projeto: manter apenas o Beta e transformá-lo em oficial

> **Nada neste documento roda sozinho.** Ele só começa quando o dono disser, com
> estas palavras ou equivalentes:
>
> > **"quero manter apenas o beta e transformá-lo em oficial"**
>
> Escrito em 14/12, na fase 6, a pedido do dono: *"cria um projeto onde eu consiga
> dizer 'quero manter apenas o beta e transformá-lo em oficial' pra quando eu quiser
> seguir com A"*. Até lá o app tem as **duas** versões, e a anterior fica idêntica,
> byte e pixel.

Quem retomar lê, nesta ordem: `CLAUDE.md`, `docs/superpowers/proximos-passos.md`
("Onde estamos" e a seção "Fase 6"), `docs/beta-fundacoes.md` e este arquivo.

---

## 1. Por que isto é um projeto, e não uma faxina

Apagar a versão anterior **não é limpeza, é decisão de produto**. Três coisas somem no
mesmo dia:

1. **A rede de segurança do jogador.** Acaba a faixa "Versão anterior", acaba o
   "Voltar para a versão anterior" da folha do Beta, acabam os 4 modos da chave
   (`desligado`, `convidados`, `todos`, `obrigatorio` viram um só estado). Quem não
   gostar de alguma coisa no Beta não tem para onde ir.
2. **A catraca mais forte do projeto.** O `anterior-igual` compara o HTML byte a byte
   e a tela pixel a pixel contra a versão anterior. Foi ele que pegou, na fase 5, uma
   troca de cor que NENHUM valor de cor explicava (a ordem das regras no CSS
   compilado mudou com um rename — aprendizado 34). Sem versão anterior não há o que
   comparar: a prova some junto, e as fases seguintes (unslop, liquid glass, revisão
   geral) ficam sem ela.
3. **O caminho de volta.** Depois que as telas antigas saírem do código, voltar atrás
   é reverter commits, não apertar um botão.

Por isso a porta de entrada é a seção 2, e ela não se pula.

---

## 2. A porta de entrada: a prova de pleno funcionamento

Pedido do dono, nas palavras dele: *"preciso garantir que o pleno funcionamento da
nova versão vai ocorrer"*.

**Enquanto um item estiver sem resposta, a versão anterior não sai do ar.** Não é uma
conferência de olho: é uma tabela, item a item, com duas colunas de resposta.

A fonte já existe e está escrita — não precisa levantar nada do zero:

| Fonte | O que ela tem |
|---|---|
| `docs/superpowers/specs/2026-11-25-cobertura-funcionalidades.md` | 664 linhas: toda ação do app de hoje e onde ela foi parar no projeto novo |
| `docs/superpowers/specs/2026-11-25-comparativo-original-beta.md` | o que existe numa versão e não na outra |
| `docs/superpowers/specs/2026-12-05-inventario-o-que-aparece-hoje.md` | o que aparece em cada tela hoje |

Para **cada linha** da cobertura, duas respostas:

- **Existe no Beta?** sim / não / parcial — e, se parcial, o que falta.
- **Provado por qual roteiro?** o nome do arquivo em `scripts/navegador/` e o bloco
  dentro dele. "Eu abri e vi funcionando" **não conta**: a versão anterior está no ar
  para jogadores de verdade, e o que a aposenta tem de ser repetível.

Item sem roteiro é trabalho desta fase, não da anterior: ou se escreve o roteiro, ou o
item vira pendência explícita que o dono aceita por escrito antes de desligar.

Três coisas que já se sabe que vão aparecer nessa varredura, e que não são surpresa:

- **`components/EmpirePlay` (17.752 linhas, 33 arquivos) ainda não passou pelo
  redesenho.** O Catálogo antigo é usado pela versão anterior E por peças do Beta. Ele
  não cabe neste projeto: tem fase própria (ver a "Decisão do dono (13/12)" sobre o
  verde do acento em `proximos-passos.md`).
- **Peças da versão antiga vivem dentro de telas do Beta** (`CommentModal`,
  `EncarteViewer`, `ExtraMaterialEditor`, `GestaoPreSave`). Apagar "a versão anterior"
  não é apagar `src/components` inteiro: é apagar o RAMO antigo das rotas.
- **Admin no backend não está unificado** (ver "Limites conhecidos" em
  `beta-fundacoes.md`): `playlistsController.ts` e `acervoController.ts` ainda só
  aceitam o id antigo. Enquanto isso valer, alguns botões de dono/admin dependem do
  `empire_tg_id`, que o app não grava.

---

## 3. A ordem de desligar (só depois da seção 2 fechada)

A chave vem antes do código. Desligar por código primeiro tira a volta atrás.

1. **Chave do Beta em `obrigatorio`** (Perfil › Beta test › Chave do Beta). Nesse modo
   todo mundo entra no Beta e **não há volta** — sem faixa, sem "Voltar".
2. **Esperar.** A mudança leva **até ~2 min** para valer no Worker (cache de 60 s por
   isolate + até ~60 s de propagação do KV) e **até ~5 min** para chegar ao app do
   jogador (cache do estado, sem refetch ao focar), ou ao reabrir o app.
3. **Deixar rodando assim por um tempo que o dono escolhe** — dias, não minutos. É a
   única janela em que dá para voltar atrás trocando uma chave.
4. **Só então mexer em código**, na ordem da seção 4.

---

## 4. O que sai do código, e nesta ordem

Cada passo é commit próprio, com a esteira verde entre um e outro. Enquanto a
`anterior-igual` ainda existir (passos 1 a 3), ela continua sendo a prova; o passo 5 é
o que a aposenta.

1. **O ramo antigo de cada rota.** As telas antigas não são arquivos separados: moram
   dentro das rotas, num `if (beta)`. Medido em 14/12: `social.tsx` 3.041 linhas,
   `tv.tsx` 3.005, `acervo.tsx` 2.157, `charts.tsx` 980, `index.tsx` 740, mais
   `perfil.tsx`, `notificacoes.tsx`, `empire-play.forum.tsx`, `album.$id.tsx`,
   `awards.*`, `ponto.index.tsx`, `tutorial.tsx` e `empire-play.*`. São 26.022 linhas
   em `src/routes/` ao todo, das quais o ramo antigo é a maior parte.
2. **`ChartsRealTime`**, que hoje fica porque o `charts.tsx` antigo o usa (o
   `AoVivoBeta.tsx` do Beta também o usa — conferir qual dos dois caminhos fica antes
   de apagar).
3. **As rotas legadas viram redirecionamento**, não somem: link velho em notificação,
   em print e no histórico do jogador tem de continuar levando a algum lugar.
4. **As 4 exceções do `anterior-igual`**, que só existem por causa da comparação:
   `tokens-de-cor`, `script-tema`, `seguidores-formula` (com o atributo
   `data-seguidores` que o app marca só para ela) e `ganchos-r24` (com
   `data-peca-social` e a classe `toque-44`).
5. **A maquinaria da comparação:** `scripts/navegador/anterior-igual.mjs`,
   `anterior-igual-prova.mjs`, `scripts/laco.sh`, as worktrees de base, as etapas
   `anterior-igual` do `conferir-tv.sh` e a catraca `scripts/original-intocado.test.ts`
   (que existe para provar que o ORIGINAL não muda).
6. **A escolha de versão:** os 4 modos viram um, `beta_jogador.versao` perde o sentido,
   e as peças `FaixaVersaoAnterior`, `FolhaVoltarVersao` e `SeloBeta` saem ou mudam de
   papel. Decidir com o dono o que acontece com os reportes (`beta_reporte`): viram
   "reportar um problema" do app, ou somem?
7. **O seletor de tema sai de dentro do Beta.** Decisão do dono em 14/12: o seletor
   ORIGINAL/CLARO mora dentro do Beta test *"é só pro beta mesmo"*. Quando o Beta
   virar o app, essa linha (Aparência) precisa de casa nova — e aí a pergunta
   "ORIGINAL é um nome que ainda faz sentido?" volta para o dono.

---

## 5. O que só fica barato aqui (adiado de propósito na fase 6)

Os dois itens que o doc marcava como "fase 6" e que o dono adiou em 14/12, porque
fazê-los com a versão anterior de pé custaria mudar a versão anterior:

- **O anel de foco cortado nas pílulas.** O `overflow-x` da `ScrollRow` corta o anel
  em cima e embaixo. A `ScrollRow` também desenha telas da versão anterior, então
  consertar hoje mudaria o HTML dela e exigiria uma exceção NOVA no `anterior-igual`.
  Sem versão anterior, é um conserto de uma linha.
- **Os 159 pontos de acessibilidade do app original** (unslop, fase 7, decisão do dono
  em 15/12: caminho 1, *"coloca no projeto pra quando o Beta for definitivo"*). São
  **108 campos sem rótulo nenhum** (43 arquivos) e **51 botões só-ícone que agem sem
  nome acessível** (25 arquivos). Hoje, quem usa leitor de tela ouve "editar texto" e
  "botão", e mais nada. Entre eles estão coisas de uso diário: o **Voltar** de
  `/artistas/$nome` e de cinco telas de Premiações, o **Anterior/Próxima** do player, e
  quatro botões de **Enviar**.

  Por que não foi feito na fase 7: `aria-label` muda o HTML, e o `anterior-igual`
  compara HTML byte a byte em `/social`, `/charts`, `/empire-play/*`, `/artistas` e
  `/tv`. Consertar hoje reprovaria a catraca em várias rotas de uma vez e exigiria
  exceções NOVAS — mexer justamente na proteção que o dono mandou manter de pé. Sem
  versão anterior, é só escrever os nomes.

  **Correção de 15/12, no mesmo dia:** o "Beta está em ZERO nos dois eixos" que eu havia
  escrito aqui vale para os arquivos com `beta` no NOME, não para o que o jogador vê no
  Beta. **45% destes achados (49 campos e 23 botões) estão em telas antigas que o Beta
  alcança hoje** — a Gestão do botão "Criar" à frente. Essa parte NÃO pertence a este
  projeto: ela é a fase 8, `telas-antigas-no-beta.md`, e sai quando as telas forem
  redesenhadas. O que fica aqui é só o que a versão anterior mostra. Nada do que está
  nesta lista nasceu no redesenho, e as catracas impedem que cresça.

  A lista exata não precisa ser refeita à mão nem envelhece: está por arquivo em
  `scripts/navegador/unslop-erro-vira-vazio.json` (chaves `placeholderSemRotulo` e
  `botaoSemNome`) e `bun scripts/unslop-detector.ts` a imprime a qualquer momento. Os
  maiores: campos em `EmpirePlay/Gestao.tsx` (16), `PlaylistEditor.tsx` (9),
  `EmpirePlay/EditModal.tsx` (7); botões em `premiacoes_.votacao.tsx` (5),
  `EmpirePlay/MusicPlayer.tsx` (4), `social.tsx` (4).

  Dois vizinhos que **não** são este item e precisam de decisão à parte: **7 "botões"
  do Social sem `onClick` nenhum** (as abas decorativas da imitação do Instagram —
  nome nenhum conserta um botão que não faz nada) e os **29 `catch` que só escrevem no
  console** (parte é efeito secundário, onde engolir é a escolha certa).

- **A lógica duplicada de player/presença e chat.** A cópia antiga está em `tv.tsx` e
  `ChatPecas.tsx`; a nova em `ChatBeta.tsx` + `useChatSala.ts` + `src/lib/tv/*`.
  Extrair hoje é editar o código da versão anterior — que é exatamente o que a catraca
  `original-intocado` existe para barrar. Quando o ramo antigo sair (passo 1 da seção
  4), a duplicação acaba sozinha: não há o que extrair.

---

## 6. O que NÃO entra neste projeto

- **O redesenho do Catálogo/EmpirePlay** — fase própria, já combinada.
- **A passada de acessibilidade do app escuro** (as 9 falhas de contraste
  pré-existentes, decisão do dono em 13/12: *"depois"*).
- **Unslop, liquid glass, vídeo de lançamento e a revisão geral** — ficam "depois de
  tudo no main". **Uma ressalva desde 15/12:** a parte do unslop que mexe em tela do
  app original DEPENDE deste projeto, e está na seção 5 (os 159 pontos de
  acessibilidade). O resto do unslop não depende: os 3 Críticos de 01/12 já foram
  consertados na fase 7 sem tocar no que a versão anterior mostra.
