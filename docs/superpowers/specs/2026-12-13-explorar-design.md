# Explorar no lugar de Redes — desenho (13/12/2026)

Retoque 3 da lista "Retoques pedidos pelo dono em 13/12"
(`docs/superpowers/proximos-passos.md`). Branch `claude/dazzling-noether-66zne0`.
Protótipo: `docs/superpowers/prototipos/2026-12-13-explorar.html` (abre sozinho).

## Intenção

Tirar o botão `Redes ▾` e o filtro por rede do Feed do Beta e pôr no lugar um
**Explorar** que abre como folha e mostra, numa grade de células de tamanhos
variados, os posts mais recentes que têm imagem.

**Por quê** (palavras do dono, 13/12): *"ao invés do botão 'Redes' e o filtro
que ela traz, poderia ser o 'Explorar', que quando a pessoa clica, vê todos os
posts mais recentes alocados aleatoriamente como um grid, igual o que o
Instagram faz"*. O filtro por rede **não é mais necessário** ("não acho
necessário"); o valor está em ver o que está acontecendo no jogo de relance, em
imagem, sem rolar o Feed inteiro.

## Objetivos

- Trocar o filtro por uma porta de descoberta, no mesmo lugar da tela.
- Grade bonita o bastante para dar vontade de tocar ("algo do tipo que fique
  bonito, pelo amor de Deus").
- **Leitura mínima**: pedido do dono, 13/12 — "o mínimo de leitura possível pra
  não impactar nas leituras diárias" (plano gratuito do D1).
- Story **nunca** entra, travado por checagem automática e não por cuidado.

## Não-objetivos

- Não substitui o Feed nem a aba "Tá na Mídia".
- Não há busca, filtro nem ordenação dentro do Explorar.
- Não mexe em gravação do Social (só leitura), nem no backend do Feed de hoje.
- A versão anterior do app não muda um pixel.

## Anti-objetivos (o que faria disto um fracasso mesmo funcionando)

- Grade com buraco, célula fora do esquadro ou tile vazio quando a imagem falha.
- Um Story aparecendo na grade, uma única vez que seja.
- Abrir o Explorar custar mais leituras por dia do que o Feed inteiro.
- O voltar do celular pular a grade e fechar o Social junto.

## Restrições

- **Regra do voltar** (CLAUDE.md): a folha empurra entrada própria no histórico
  (`useHistoryOverlay` via `Folha`), e a `TelaPost` aberta de um tile é outra
  camada por cima. Voltar fecha o post, depois a grade, depois nada.
- **Fundações do Beta** (`docs/beta-fundacoes.md`): folha = `Folha`; nada de
  misturar com a camada antiga (`use-back-close.ts`).
- **Só no Beta.** A versão anterior fica idêntica (prova: `anterior-igual.mjs`).
- **Plano gratuito**: 5 milhões de linhas lidas/dia no D1.
- Botão com texto: `min-w-0`, padding real, ícone `shrink-0` (regra permanente).

## Abordagens consideradas

**A. Filtrar na tela.** Nenhuma mudança no servidor: a grade pede
`rede=Instagram`, joga fora Story/sem-mídia no React. Mais barata de escrever.
Recusada: **2 pedidos e ~274 linhas** para 30 células (aproveitamento de 88%), e
a regra "Story não entra" vira cuidado de tela — o lugar mais fraco para travar
justamente o que o dono pediu para travar.

**B. Filtrar no servidor — escolhida.** Parâmetros novos de leitura em
`/api/social/posts`. Uma página = exatamente N células, `proximoCursor` honesto,
e a regra vira cláusula de SQL que um teste prende. Leitura só.

**C. Rota própria `/api/social/explorar` com payload enxuto e cache de KV.**
Recusada: rota nova para manter, o payload magro não serve para abrir a
`TelaPost` (pediria um 2º pedido por toque), e 75 linhas por página não
justificam cache.

### A medição que decidiu a forma do SQL (D1 de produção, 13/12)

| escrita da consulta | linhas lidas por página de 30 |
|---|---|
| `lower(tipo) IN ('instagram','tiktok')` + perfis | **798** |
| filtro na tela (2 páginas de 20) + perfis | **274** |
| `UNION ALL` por rede + perfis | 190 |
| **`UNION ALL` por rede, sem perfis** | **75** |

O `IN` **cega** o índice `idx_social_post_rede_data(lower(tipo), data_ms DESC,
linha ASC)`: o SQLite não consegue varrer na ordem e cai em varredura da tabela
inteira mais ordenação (527 linhas → 682 lidas, mais 116 de perfis). Um
`UNION ALL` com `lower(tipo) = ?` em cada ramo usa o índice nos dois e lê 75.
**10× mais barato, medido e não estimado.**

**Conferido contra o SQL que o código gera** (13/12, depois da Task 3, no D1 de
produção): o `EXPLAIN QUERY PLAN` mostra `SEARCH social_post USING INDEX
idx_social_post_rede_data` nos **dois** ramos, e a consulta de verdade lê **75**
linhas — uma a mais que as 74 deste desenho, por causa da subconsulta de
reposts. A 75 por página, o teto gratuito de 5 milhões/dia dá **~66 mil
aberturas de grade por dia**.

Composição do acervo hoje (527 posts): 338 entram (290 foto + 48 vídeo; 40 são
carrossel), 2 posts do Instagram sem mídia ficam de fora, 0 Story guardado
(mesmo assim a trava existe), 177 do Twitter de fora por decisão de desenho.

## O que foi decidido

### Quem entra

- **Instagram** (qualquer subtipo menos `Story`) e **TikTok**, sempre que
  `media_url` não está vazio — foto **ou** vídeo. Decidido com o dono em 13/12:
  vídeo entra "contanto que dê pra exibir uma imagem do vídeo pelo menos (então
  pode inserir tiktok também)".
- **Story nunca**, nem que o banco volte a guardar Story (hoje tem 0).
- **Post sem mídia nunca.**
- **Twitter fica de fora** — *minha decisão, não dele*: é a rede de texto, e as
  62 imagens dela são quase todas print de notícia, que suja uma grade de fotos.
  Trocar é uma linha (uma rede a mais na lista do `UNION ALL`).

### A imagem de cada tile — e por que ela não custa nada

O quadro vem do **mesmo CDN das fotos**
(`lh3.googleusercontent.com/d/<id>=w<N>-h<N>-p`), que o Google gera **também
para vídeo**. Não é aposta: é o que o app já faz em produção na votação
(`extrairFrameClipe`, `backend/src/controllers/votacaoController.ts:92`), e
`driveImg` em `src/lib/api.ts` já monta essa URL a partir de qualquer link do
Drive.

**O que NÃO fazer, e é o que o resto do app faz:** desenhar o tile de vídeo com
`<video src={driveVideo(...)} preload="metadata">` (como `PostCard`, `GradeAlta`
e `TelaPost`). Esse caminho passa por `/api/media/video`, que é **o nosso
Worker**: 30 tiles seriam 30 pedidos nossos mais 30 leituras do Drive a cada
abertura da grade. Com o quadro do CDN são **zero**.

- `loading="lazy"`: a primeira tela baixa ~9–12 imagens, não 30.
- Carrossel mostra a primeira foto, com a marca de fotos empilhadas.
- Vídeo ganha a marquinha de play.
- **Quadro que não carrega** cai no gradiente do artista (`gradienteDoArtista`)
  com o nome dele, como a `GradeAlta` já faz com `textoReserva` — parece
  intencional, não buraco.

### A grade

Blocos de **6 posts preenchendo 3×3 células**: uma grande de 2×2 e cinco de
1×1, a grande alternando de lado a cada bloco (pos. 0 nos blocos pares, pos. 1
nos ímpares). CSS puro: `grid-cols-3` + `grid-auto-flow: row dense` + `span 2`,
sem posição absoluta. Medido no protótipo: 30 células, 5 grandes, **0 fora do
esquadro e 0 buraco**.

Ordem: **mais recente primeiro por data** (`ordem=data`), não por última
atividade como o Feed — "posts mais recentes" é data.

Sem rótulo nos tiles (o Explorar do Instagram não tem). Página de 30; a próxima
é pedida perto do fim da rolagem, com o mesmo cursor opaco do Feed.

### A folha e o toque

- O botão `Explorar` ocupa o lugar exato do `Redes ▾` (só na aba Feed), com
  ícone de bússola, `min-w-0`, padding real e alvo de 44 px.
- Abre `Folha` (`movimento="beta"`, `origem` no botão) → entrada própria no
  histórico.
- Tocar num tile abre a `TelaPost` da 4b, que já é camada: voltar fecha o post e
  devolve a grade.

### De onde vêm `handle` e `avatar` (a economia das 116 linhas)

A resposta do Explorar **não traz** `handle`/`avatar`: o cliente já tem a lista
de perfis em memória (`profiles`, de `useContextoSocial`). Uma função pura
preenche os dois a partir de `autor` + `tipo`, com a **mesma regra do servidor**
(primeiro perfil que casa, comparação normalizada).

Risco real: a normalização do servidor (`normalizeComparison`) tira acento
(NFD), remove caracteres invisíveis e colapsa espaço — um `trim().toLowerCase()`
ingênuo perderia "Oruã" e "Íris Sol". Por isso vira teste: o normalizador do
cliente e o do servidor têm de concordar numa lista de nomes difíceis.

### O que sai do código

`FolhaRedes.tsx` inteiro, e de `src/lib/social/abas.ts`: `REDES`, `RedeFiltro`,
`CHAVE_REDE`, `redeSalvaDoAparelho`, `salvarRede`, `redeParaServidor` — com os
testes deles em `scripts/social-abas.test.ts`. `FeedBeta` perde a prop `rede`.
Conferido: nada mais no app usa essas peças (o `?rede=` da página de perfil é
outra coisa).

## As travas automáticas

1. **Unidade, regra pura** (`ehPostDoExplorar`): Story fora, sem mídia fora,
   Twitter fora, Instagram/TikTok com mídia dentro, `media_tipo` vazio das
   linhas antigas dentro.
2. **Unidade, os dois normalizadores concordam**: cliente × servidor numa lista
   com acento, caractere invisível e espaço duplo.
3. **Controlador com D1 falso**: com Story + sem-mídia + Twitter na tabela, a
   resposta do Explorar vem só com os que podem entrar. Trocar a cláusula
   reprova.
4. **Catraca de custo**: a consulta do Explorar tem de ser `UNION ALL` por rede;
   um teste reprova a volta do `IN (...)`, que custaria 10×.
5. **Roteiro de navegador** (`social-explorar.mjs`): grade sem buraco e células
   no esquadro medidas de verdade (a sonda deste desenho, já escrita, descontando
   o respiro); `Redes ▾` sumido; voltar fechando só a folha; tile de vídeo **sem**
   `<video>` no DOM; alvo de 44 px; zero "…".
6. Os cinco entram na lista do `conferir-tv.sh`, que reprova roteiro ausente.

## O que fica a critério de quem constrói

- Nome dos parâmetros novos da rota e a forma exata do `UNION ALL`.
- Tamanho da página (30 é o ponto de partida) e a distância do fim da rolagem.
- Se a peça da grade nasce como componente novo ou como modo da `GradeAlta`
  (ela hoje é 3 colunas de 9:16 com selo, então provavelmente peça nova).
- Texto do estado vazio e do estado de erro, no tom dos que já existem.
