# Fase 4b — "Social único" (redesenho do Social do Beta) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recomendado) ou
> superpowers:executing-plans para executar tarefa por tarefa. Os passos usam caixa (`- [ ]`) para marcar.

**Goal:** trocar o desenho do Empire Social do Beta pelo da fusão aprovada em 10/12 — cartão de duas densidades,
trilho de ações em vidro, pílula de identidade grudada no topo da tela, grade alta, perfil único, folha de
comentários — sem tocar no backend do Social e sem mudar um pixel da versão anterior.

**Architecture:** só UI, em cima do que a fase 4 já entregou. O cartão deixa de ser um bloco de lista e passa a ter
**um esqueleto com duas densidades**: `alta` (mídia inteira, autor e legenda por cima dela, trilho de ações em pé
encostado na borda direita) quando o post tem mídia, e `rente` (texto primeiro, trilho deitado embaixo) quando não
tem. O trilho é uma peça só (`TrilhoAcoes`), usada nas duas densidades e com **três toques** (curtir, comentar,
repostar) — Compartilhar e as outras ações vão para o `ActionSheet` do ⋯. A **pílula de identidade** sai do fluxo e
vira uma barra **grudada** (`sticky`) logo abaixo da casca, com o "+" de publicar na mesma linha; o botão flutuante
sai (decisão do dono, 12/12: opção **A**, porque na fusão a borda direita do cartão é o trilho e o flutuante caía em
cima dele). A grade alta de 3 colunas vira uma peça compartilhada entre Tá na Mídia e a galeria do perfil, e o
perfil único ganha capa, avatar centrado e caixa de números.

**Tech Stack:** TanStack Start + React 19 (Cloudflare Workers), Tailwind v4 com os tokens de `src/styles.css`,
`motion/react` com os tokens de `src/lib/movimento.ts`, lucide-react (os mesmos ícones que o app já usa),
React Query (`opcoesConsulta("social")`), `bun test` para a lógica pura e Playwright (`scripts/navegador/*.mjs`)
para os roteiros.

**Spec:** protótipo aprovado `docs/superpowers/prototipos/2026-12-10-social-unico.html` (as notas dentro dele são a
spec: o que veio de cada lado, o que foi recusado e por quê, e os quatro testes de mesa) + a seção
**"Fase 4b (decidida em 10/12)"** de `docs/superpowers/proximos-passos.md`. Peças e regras do Beta:
`docs/beta-fundacoes.md`. Regras permanentes: `CLAUDE.md`.

**Base:** `main` em `8bfc98c` (fase 4 no main e no ar). Branch: `claude/dreamy-mayer-mxl314`.

---

## O que a fase 4 já deixou pronto (e que a 4b NÃO refaz)

| Já existe | Onde |
|---|---|
| Feed paginado (20 por página, cursor opaco), sem repetir post | `FeedBeta.tsx` + `paginasEmLista` |
| Curtir, comentar, excluir, copiar link | `useAcoesPost.ts` |
| Repostar (alterna) e linha "X repostou · +N" | `useRepostar.ts`, `linhaDeRepost` |
| Seguir salvo no servidor ("Seguindo" sobrevive ao recarregar) | `useSeguir.ts`, `useSeguirPerfil.ts` |
| Página de perfil única por artista, rede por `replaceState` | `PaginaPerfil.tsx`, `AbasDoPerfil.tsx` |
| Folha de comentários, folha Redes, folha "Interagindo como" | `FolhaComentarios.tsx`, `FolhaRedes.tsx`, `FolhaInteragirComo.tsx` |
| Aba Vídeos em tela cheia, Tá na Mídia, Perfis, Configurar meus perfis | `AbaVideos.tsx`, `AbaMidia.tsx`, `AbaPerfis.tsx`, `ConfigurarPerfis.tsx` |
| Curtida de jogador de verdade **no dado** (`analytics.likedBy`) | já vem em todo post, sem pedido novo |

A 4b troca a **pele** disso. Nenhuma rota, nenhum controller, nenhum SQL, nenhum pedido de rede novo.

## Decisões já tomadas pelo dono (Rulings — não reabrir)

- **R1 (10/12).** Pega a estrutura, não a pele: nada de cor, fonte, foto ou ícone da referência
  (`github.com/rrdhoi/SocialMediaApp`). MIT do código não é licença do desenho.
- **R2 (10/12).** Só no Beta. A versão anterior não muda um pixel.
- **R3 (10/12).** Não mexe no backend do Social.
- **R4 (12/12).** A pílula de identidade e o "+" de publicar ficam **dentro da tela** (opção A): pílula grudada sob
  a casca, "+" na mesma linha, **sem botão flutuante**. A casca não muda.
- **R5 (12/12).** Fase própria; depois dela vem a fase 5 (modo claro), que não se discute aqui.

## Três coisas do protótipo que NÃO entram (e por quê)

1. **O "+" e a pílula na barra de cima.** No protótipo elas moram no topo; no app esse topo é a casca, compartilhada
   pelas 5 abas, e o "+" de lá já é o **Criar**. R4 resolveu: as duas ficam dentro da tela.
2. **O botão de envelope "Mandar mensagem" no perfil.** A E2 tirou "Mensagem" por decisão do dono; segue fora.
3. **A aba "News".** A E3 levou a News para a Imprensa (`/acervo`); a fileira do Social continua
   Feed · Vídeos · Tá na Mídia · Imprensa · Perfis.

E uma diferença de **comportamento** que o protótipo mostra e o app não tem: lá o trilho **recusa** repostar quando
quem age é um perfil de mídia. No app, perfil de mídia é público (`telegram_id = "Todos"`) e **pode** repostar —
mudar isso é regra de backend (R3). O que a 4b faz, no espírito de "explicar em vez de falhar calado", é dizer na
folha "Interagindo como", na linha de cada perfil de mídia, o que ele não faz: **não segue ninguém** (hoje o botão
Seguir simplesmente não aparece, sem explicação).

## Respostas do dono (12/12) — Rulings, não reabrir

- **R6 (P1 = sim).** A **tela do post** entra: foto como o jogador enviou, legenda inteira, hashtags, trilho deitado,
  a frase da curtida de jogador e o ⋯ no topo. Um voltar fecha só ela. Vira a **Task 10**, e é também o destino do
  toque num tile da galeria do perfil (hoje o tile abre os comentários).
- **R7 (P2 = sim).** A **"Quem curtiu de verdade"** entra: selo com o número dentro do botão de curtir, folha pelo ⋯
  e pela frase da tela do post, nomeando quem tem perfil no Social e fechando com "e mais N jogadores sem perfil no
  Social". Nenhum nome inventado, nenhum pedido de rede novo.
- **R8 (P3 = "pode continuar existindo, mas pequeno").** O **Seguir fica no cartão**, pequeno: 32 px visíveis com
  área de toque de 44 px por `::after` (o padrão `.toque-44` que a E2 já usa), texto inteiro, `shrink-0`. **Não** vai
  para o ⋯. A 320 px o nome e o @ quebram em mais linhas — e quebrar é permitido; cortar não.
- **R9 (P4 = 9:16, mantendo o recorte na mão do jogador).** Os tiles da grade alta são **9:16 em tudo** (Tá na Mídia,
  Instagram, TikTok). Em troca, o jogador escolhe o enquadramento na hora de publicar: o recorte do composer ganha
  **proporções** (1:1 · 4:5 · 9:16) e o "Usar original" que já existe continua lá. Vira a **Task 11**.
- **R10 (P5 = logo inteiro).** Em Tá na Mídia o avatar do veículo aparece **inteiro**, centrado sobre o gradiente,
  com o nome no selo embaixo. Nada de logo recortado.

### Duas correções ao que eu disse ao propor as perguntas

1. **O trilho não disputa a linha do autor na densidade `alta`.** Eu justifiquei o P3 dizendo que a linha do autor
   perdia 56 px para o trilho; não perde. O trilho fica **centrado na vertical** e a linha do autor fica no **rodapé**
   da mídia, então eles não se cruzam (é o que a nota do protótipo quer dizer com "sobre uma foto o trilho é de
   graça"). A pressão de largura existe, mas é menor do que eu disse — e é por isso que o Seguir pequeno cabe.
2. **"Manter original" já existe.** O `ImageCropModal` já tem o botão **"Usar original"** (`onUseOriginal`), nas duas
   versões. Da R9, portanto, só as **proporções** são novas.

### Consequência da R9 que eu decido aqui (e aviso)

Com o jogador escolhendo o enquadramento, uma foto pode chegar em 1:1, 4:5 ou 9:16. Então:

- **No feed**, a densidade `alta` mantém a **janela de altura fixa** do protótipo, com a foto centrada e cobrindo
  (`object-cover`). É o que impede o feed de dar pulo: sem as dimensões da imagem no dado, deixar a altura seguir a
  foto faria cada cartão saltar quando a imagem carregasse. Foto mais alta que a janela aparece **aparada no feed**.
- **Na tela do post** (R6), a foto aparece **inteira, como foi enviada** (`object-contain`, até 70% da altura da
  tela): é lá que o enquadramento do jogador é respeitado por completo, e é o que "Abrir o post" passa a significar.

---

## Global Constraints

Valem para **toda** tarefa deste plano.

1. **Só no Beta.** Nenhuma alteração em `src/routes/social.tsx` (a versão anterior é a mesma função), nem no caminho
   padrão (`visual="antigo"`) das peças compartilhadas (`MidiaSocial`, `TikTokViewer`, `StoriesViewer`,
   `SocialPostComposer`). Correção visível em peça compartilhada só por `.peca-visual-beta` (regra 1 da E2).
   O `anterior-igual` tem de fechar com **0 diferença**.
2. **Não mexe no backend do Social** (R3): nenhuma rota, controller, serviço, SQL ou migração. Nenhum pedido de rede
   novo: os tetos de `scripts/navegador/tetos-4.json` **não sobem** (`node scripts/navegador/tetos-4.mjs`).
3. **Estrutura, não pele** (R1): cor, fonte, ícone e imagem são os do app. Fonte Inter + título em itálico;
   ícones do `lucide-react` que o app já usa (`Instagram`, `Twitter`, `Video`, `Heart`, `MessageCircle`, `Repeat2`,
   `MoreHorizontal`, `Plus`, `ChevronDown`); gradiente de artista do app, nenhuma foto de terceiro.
4. **Cor nova é token.** Toda cor entra em `src/styles.css` como token (`:root` + registro em `@theme inline` como
   `--color-<nome>` + valor em `.tema-claro`), nunca cor crua numa regra nem classe arbitrária
   (`bg-[#...]`): `bun scripts/cor-sem-token.ts --conferir` reprova as duas coisas e a catraca por arquivo só cai.
5. **Zero reticência no Social do Beta.** Mais duro que a auditoria de hoje: em nenhuma tela do Social do Beta pode
   existir texto cortado com "…" (nem `truncate`, nem `text-overflow: ellipsis`, nem `line-clamp` com "…"). Texto
   que não cabe **quebra**. A única exceção é a legenda do cartão `alta`, que para em 4 linhas com **corte limpo**
   (`overflow: hidden` + `max-height`, sem reticência) e ganha o botão **mais**.
6. **Alvo de toque 44 px efetivo** (medido com `elementFromPoint`, não no DOM) e **contraste AA medido** em tudo que
   for novo. O trilho tem fundo próprio justamente para o contraste não depender da foto.
7. **Fileira de abas/filtros é `ScrollRow`**, item com `shrink-0` + padding real e texto inteiro; nunca
   `grid-cols-N` (CLAUDE.md).
8. **Camada por cima usa as peças do Beta**: `Folha`, `ActionSheet`, `useHistoryOverlay`. Voltar fecha **uma**
   camada por vez; ação de menu que muda de tela leva `navega: true`; fora de menu, `fechar(depois)`; nunca navegar
   com `replace: true` com camada aberta (catraca `replace-com-camada.json`).
9. **Layout largo**: todo bloco de roteiro novo chama `conferirLayoutLargo(page, { tela })` em 768, 1300 e 1893; o
   conteúdo fica em `data-conteudo-beta` com `max-w-[1100px]`; nada de `fixed inset-0`.
10. **Movimento** pelos tokens de `src/lib/movimento.ts` (`CLASSE_TOQUE` em todo botão) e `prefers-reduced-motion`
    respeitado — com movimento reduzido, nada de transição no "mais"/"menos" e no grudar da barra.
11. **Commits pequenos a cada passo verificado** (o limite de uso derruba construtor no meio da tarefa).
12. **Modo econômico**: um construtor por grupo de tarefas, no modelo mais barato; uma revisão no modelo mais caro
    no fim da fase; só Critical/Important são corrigidos (Minor vira pendência listada); capturas com legenda no fim.

## Review Focus

Cinco entradas que a spec implica, que nenhuma tarefa exercitaria por conta própria, e que morderiam o jogador.
Cada linha tem o teste anexado na tarefa que é dona do código.

1. **Post sem mídia e sem texto** (ou texto só com espaços) — existe no banco (post antigo editado). Tem de virar
   cartão `rente` com autor, data e trilho; nunca uma caixa vazia sem ação. → Task 4.
2. **Legenda curta em tela larga** — o **mais** só pode aparecer quando o texto realmente transbordou: quem decide é
   o navegador depois de pintar, não a contagem de caracteres (a mesma legenda cabe em 1300 px e não cabe em 320 px). → Task 3.
3. **Mídia que não carrega** (URL do Drive quebrada, imagem 404) — o cartão `alta` fica sem foto: o autor e a legenda
   brancos precisam continuar legíveis (fundo `superficie-2` por baixo do véu, AA medido), e o trilho continua tocável. → Task 4.
4. **Nome de artista muito longo** (`NOME_LONGO` dos dados de teste) a 320 px, com o trilho comendo 56 px — o nome
   quebra, não corta, e o ⋯ não sai do cartão. → Task 4.
5. **`likedBy` ausente, repetido ou contendo o próprio jogador** — o selo de curtida real conta **jogadores
   distintos**, não soma o público, e **desaparece** quando dá zero (um "0" ali não diferencia nada). → Task 1.

---

## Mapa dos arquivos

**Criar**

| Arquivo | Responsabilidade |
|---|---|
| `src/lib/social/cartao.ts` | Lógica pura do cartão: densidade, curtida de jogador, quem curtiu, se tem anexo |
| `src/components/Social/beta/TrilhoAcoes.tsx` | O trilho de ações (vidro em pé na `alta`, deitado na `rente`), 3 toques + selo |
| `src/components/Social/beta/LegendaExpansivel.tsx` | Legenda de 4 linhas com corte limpo, **mais**/**menos** medido pelo navegador e âncora de rolagem |
| `src/components/Social/beta/BarraIdentidade.tsx` | A barra grudada: pílula de identidade + "+" de publicar |
| `src/components/Social/beta/GradeAlta.tsx` | Grade de 3 colunas com selo embaixo (Tá na Mídia e galeria do perfil) |
| `src/components/Social/beta/FolhaCurtidasReais.tsx` | Folha "Quem curtiu de verdade" (R7) |
| `src/components/Social/beta/TelaPost.tsx` | A tela do post: foto inteira, legenda completa, trilho deitado (R6) |
| `scripts/social-cartao.test.ts` | Testes da lógica pura do cartão |
| `scripts/navegador/dados-social-4b.mjs` | Dados do roteiro da 4b (legenda de 1024, texto vazio, carrossel, vídeo, mídia quebrada, nome longo) |
| `scripts/navegador/social-4b.mjs` | Roteiro da fase: blocos `trilho`, `legenda`, `cartao`, `identidade`, `grade`, `perfil`, `comentarios`, `curtidas`, `post`, `recorte` |
| `scripts/social-4b-sem-reticencia.test.ts` | Catraca estática: nenhum `truncate`/`ellipsis`/`line-clamp` em `src/components/Social/beta/` |
| `scripts/social-4b-recorte.test.ts` | As três proporções do recorte do post (R9) |

**Modificar**

| Arquivo | O que muda |
|---|---|
| `src/styles.css` | Tokens novos do vidro do trilho e do véu da mídia |
| `src/components/Social/beta/PostCard.tsx` | Reescrito: um esqueleto, duas densidades, usando `TrilhoAcoes` e `LegendaExpansivel` |
| `src/components/Social/beta/SocialBeta.tsx` | Barra grudada, fileira de rede abaixo das abas, **saída do botão flutuante** |
| `src/components/Social/beta/AbaMidia.tsx` | Grade alta de 3 colunas com o selo do veículo |
| `src/components/Social/beta/AbasDoPerfil.tsx` | Tiles da galeria 9:16 (R9), abrindo a tela do post (R6) |
| `src/components/ImageCropModal.tsx`, `src/components/Social/SocialPostComposer.tsx` | Proporções do recorte, **só** no caminho Beta (R9) |
| `src/components/Social/beta/PaginaPerfil.tsx` | Capa, avatar centrado, caixa de números, ações centradas |
| `src/components/Social/beta/FolhaComentarios.tsx` | Desenho da fusão: contagem no título, avatar de canto arredondado, chip Responder, hora à direita |
| `src/components/Social/beta/FolhaInteragirComo.tsx` | Linha do perfil de mídia explica o que ele não faz |
| `scripts/navegador/tv-beta-auditoria.mjs` | Telas novas do Social na auditoria |
| `scripts/conferir-tv.sh` | Etapas novas (roteiro 4b, catraca de reticência) |
| `docs/beta-fundacoes.md`, `docs/superpowers/proximos-passos.md`, `docs/superpowers/specs/2026-11-25-cobertura-funcionalidades.md` | Manual da fase, estado e cobertura |

## Como rodar os roteiros (vale para todas as tarefas)

```bash
bun install                      # antes de confiar em qualquer falha
bun run build
bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799   # em outro terminal (scripts/laco.sh)
node scripts/navegador/social-4b.mjs              # BLOCOS=trilho,legenda,... para um bloco só
```

O roteiro roda contra o `dist`: **rebuild antes**, senão testa o código velho (aprendizado (c) da 2+3).

---

### Task 1: Lógica pura do cartão e tokens do vidro

**Files:**
- Create: `src/lib/social/cartao.ts`, `scripts/social-cartao.test.ts`
- Modify: `src/styles.css`

**Interfaces:**
- Consumes: `Post` de `src/lib/social/tipos.ts`; `PerfilSocialApi` de `src/lib/social/perfil.ts`.
- Produces:
  - `type Densidade = "alta" | "rente"`
  - `densidadeDoPost(p: Pick<Post, "media_url">): Densidade`
  - `curtidasDeJogador(p: Pick<Post, "analytics">): number`
  - `type QuemCurtiu = { nomes: { artista: string; handle: string }[]; semPerfil: number }`
  - `quemCurtiuDeVerdade(p: Pick<Post, "analytics" | "tipo">, perfis: PerfilSocialApi[]): QuemCurtiu`
  - `temAnexo(p: Pick<Post, "audio" | "material">): boolean`
  - Tokens CSS: `--vidro-acoes`, `--vidro-acoes-linha`, `--veu-midia`, `--texto-sobre-midia`, `--texto-sobre-midia-suave`

- [ ] **Step 1: Escrever os testes que falham** em `scripts/social-cartao.test.ts`

```ts
test("densidade: mídia manda, texto não", () => {
  expect(densidadeDoPost({ media_url: "https://drive.google.com/file/d/X/view" })).toBe("alta");
  expect(densidadeDoPost({ media_url: "" })).toBe("rente");
  expect(densidadeDoPost({ media_url: "   " })).toBe("rente");
  expect(densidadeDoPost({})).toBe("rente");
});
test("curtida de jogador: distintos, sem o público, zero quando não há", () => {
  expect(curtidasDeJogador({ analytics: { likes: 4182, comments: 0, shares: 0, likedBy: ["a", "b", "a"] } })).toBe(2);
  expect(curtidasDeJogador({ analytics: { likes: 734, comments: 0, shares: 0 } })).toBe(0);
  expect(curtidasDeJogador({ analytics: { likes: 0, comments: 0, shares: 0, likedBy: [] } })).toBe(0);
});
test("quem curtiu: nomeia quem tem perfil e conta o resto", () => {
  const perfis = [{ artista: "Kai Moreau", rede: "Instagram", handle: "kaimoreau", telegramId: "j1" }] as never;
  const r = quemCurtiuDeVerdade({ tipo: "Instagram", analytics: { likes: 9, comments: 0, shares: 0, likedBy: ["j1", "j2", "j1"] } }, perfis);
  expect(r.nomes).toEqual([{ artista: "Kai Moreau", handle: "kaimoreau" }]);
  expect(r.semPerfil).toBe(1);
});
test("anexo: música, álbum ou áudio", () => { /* material / audio / nenhum */ });
```

- [ ] **Step 2: Rodar e ver falhar** — `bun test scripts/social-cartao.test.ts`; esperado: FAIL ("Cannot find module '@/lib/social/cartao'").

- [ ] **Step 3: Implementar `src/lib/social/cartao.ts`** com as assinaturas do bloco Interfaces. `quemCurtiuDeVerdade`
  casa `likedBy` com `perfis` por `telegramId` (normalizado com `trim().toLowerCase()`), prefere o perfil na **rede do
  post** e cai em qualquer rede do mesmo artista; um jogador com vários perfis entra uma vez; id sem perfil soma em
  `semPerfil`.

- [ ] **Step 4: Rodar e ver passar** — `bun test scripts/social-cartao.test.ts`; esperado: PASS (4 testes).

- [ ] **Step 5: Tokens no `src/styles.css`** — em `:root`, junto dos tokens do Beta, com comentário dizendo de onde
  vêm (protótipo `.trilho` e `.veu`): `--vidro-acoes: rgba(2, 6, 23, 0.42)`, `--vidro-acoes-linha: rgba(255, 255, 255, 0.14)`,
  `--veu-midia: rgba(2, 6, 23, 0.92)`, `--texto-sobre-midia: #ffffff`, `--texto-sobre-midia-suave: rgba(255, 255, 255, 0.8)`.
  Registrar cada um em `@theme inline` como `--color-*`. Em `.tema-claro`, **os mesmos valores escuros**, com o motivo
  no comentário: o trilho e o véu ficam sobre foto, então claro ou escuro, o fundo deles é escuro — é o que garante AA
  em qualquer imagem.

- [ ] **Step 6: Conferir a catraca de cor** — `bun scripts/cor-sem-token.ts --conferir`; esperado: nenhuma cor crua
  fora de definição de token e nenhuma classe arbitrária nova.

- [ ] **Step 7: Commit**

```bash
git add src/lib/social/cartao.ts scripts/social-cartao.test.ts src/styles.css
git commit -m "fase 4b: logica pura do cartao e tokens do vidro do trilho"
```

---

### Task 2: O trilho de ações (`TrilhoAcoes`)

**Files:**
- Create: `src/components/Social/beta/TrilhoAcoes.tsx`, `scripts/navegador/dados-social-4b.mjs`, `scripts/navegador/social-4b.mjs`
- Test: bloco `trilho` do roteiro

**Interfaces:**
- Consumes: `Densidade`, `curtidasDeJogador` (Task 1); `CLASSE_TOQUE` de `@/lib/movimento`.
- Produces:
  ```tsx
  export function TrilhoAcoes(p: {
    densidade: Densidade; post: Post; euCurti: boolean; pulso: boolean;
    nReposts: number; repostou?: boolean; repostando?: boolean;
    aoCurtir: () => void; aoComentar: () => void; aoRepostar?: () => void;
    aoAbrirCurtidasReais?: () => void;
  }): JSX.Element
  ```
  Marcas para os roteiros: `data-trilho={densidade}`, `data-acao="curtir|comentar|repostar"`,
  `data-selo-real=""` (o selo da curtida de jogador, **dentro** do botão de curtir).

- [ ] **Step 1: Dados do roteiro** em `scripts/navegador/dados-social-4b.mjs`: exporta `POSTS_4B` e `DADOS_SOCIAL_4B`
  (mesma forma de `dados-social-4.mjs`, reusando `postsSimulados` e `PERFIS_SOCIAL`) com, nesta ordem: post de foto com
  `likedBy` de 9 ids (3 deles com perfil), post de foto com legenda de **1024** caracteres, post de **texto** do Twitter
  com `material` anexado, post de **vídeo** de TikTok, post de perfil de mídia **sem** `likedBy`, post de carrossel
  (`extra_media` com 6 urls) e `reposts`, post com `media_url` que **não carrega**, post com `texto: "   "` e sem mídia,
  um post do artista de `NOME_LONGO`, e — para a Task 10 — um post **4:5**, um **9:16** e um **panorama 16:9**
  (as imagens são geradas no próprio roteiro, nenhuma foto de terceiro).

- [ ] **Step 2: Escrever o bloco `trilho` do roteiro que falha** em `scripts/navegador/social-4b.mjs` (molde:
  `social-4.mjs` — `abrir()` com 3 tentativas, `confere(ok, msg)`, contagem de falhas, `erros` do console). Em 320, 390 e 1300:

  - todo cartão tem exatamente **3** botões em `[data-trilho] [data-acao]` (nunca 4);
  - na densidade `alta` o trilho está **em pé** (altura > largura, encostado na borda direita do cartão) e na `rente`
    **deitado** (largura > altura);
  - cada botão mede **≥ 44 px** de toque efetivo por `elementFromPoint` no centro;
  - o selo `[data-selo-real]` existe **dentro** do botão `[data-acao="curtir"]` nos posts com `likedBy` e **não existe**
    no post do perfil de mídia (sem `likedBy`);
  - curtir muda `aria-pressed` para `true` e o número sobe 1; repostar muda a cor para a de `--alta` (`aria-pressed`);
  - contraste AA do ícone e do número sobre o trilho, medido na mesma função que a auditoria usa;
  - nenhum erro no console; `conferirLayoutLargo` nas larguras largas.

- [ ] **Step 3: Rodar e ver falhar** — `BLOCOS=trilho node scripts/navegador/social-4b.mjs`; esperado: FALHA em
  "3 botões no trilho" (hoje são 4: curtir, comentar, repostar e compartilhar) e em "trilho em pé".

- [ ] **Step 4: Implementar `TrilhoAcoes`** com a assinatura acima. `alta`: `absolute right-0 top-1/2 -translate-y-1/2`,
  56 px de largura, `grid` com `gap`, fundo `bg-vidro-acoes` + `backdrop-blur-[16px] backdrop-saturate-150`, borda
  `border-vidro-acoes-linha` sem a direita, cantos `rounded-l-[28px]` e o recorte côncavo por
  `mask-image` de dois `radial-gradient` com `mask-composite: intersect` (protótipo `.trilho`) — em CSS, no `styles.css`,
  como classe `.trilho-recorte`, porque Tailwind não compõe máscara. `rente`: estático, em linha, sem vidro, ícone e
  número lado a lado. Ícone 21 px, número embaixo (`alta`) ou ao lado (`rente`), `font-variant-numeric: tabular-nums`.
  O selo é `curtidasDeJogador(post)` com `Heart` menor + ponto de selo, na cor `--destaque`, e **só** quando > 0.

- [ ] **Step 5: Rodar e ver passar** — `BLOCOS=trilho node scripts/navegador/social-4b.mjs`; esperado: TUDO OK.

- [ ] **Step 6: Commit**

```bash
git add src/components/Social/beta/TrilhoAcoes.tsx src/styles.css scripts/navegador/dados-social-4b.mjs scripts/navegador/social-4b.mjs
git commit -m "fase 4b: trilho de acoes em vidro, tres toques, com o selo da curtida de jogador"
```

---

### Task 3: Legenda de quatro linhas com **mais**/**menos** (`LegendaExpansivel`)

**Files:**
- Create: `src/components/Social/beta/LegendaExpansivel.tsx`
- Modify: `scripts/navegador/social-4b.mjs` (bloco `legenda`)

**Interfaces:**
- Consumes: `renderRichText` de `@/lib/richText`; `ATRIBUTO_ROLAGEM_TELA`/`#app-scroll` para a âncora.
- Produces:
  ```tsx
  export function LegendaExpansivel(p: {
    texto: string; hashtags?: string; linhas?: number;      // padrão 4
    sobreMidia?: boolean;                                    // true = texto claro sobre a foto
    ancora?: () => HTMLElement | null;                       // topo do cartão, para não pular
  }): JSX.Element
  ```
  Marcas: `data-legenda=""`, `data-ver-mais=""` (`aria-expanded`), `data-legenda-cheia=""`.

- [ ] **Step 1: Escrever o bloco `legenda` do roteiro que falha**, em 320, 390 e 1300:

  - **zero reticência** em toda a tela (`"…"` no texto renderizado e `text-overflow: ellipsis` computado em qualquer
    elemento do Social): 0 ocorrências;
  - dos cartões de mídia, **só** o de legenda de 1024 caracteres mostra `[data-ver-mais]`; o de legenda curta não
    mostra em nenhuma largura (e o mesmo cartão em 1300 px pode deixar de mostrar — o teste afirma "só aparece se
    o texto transbordou nesta largura", medindo `scrollHeight > clientHeight` antes);
  - tocar em **mais** mostra os **1024** caracteres inteiros, e **nenhum pedaço da legenda fica sobre a foto**
    (a caixa da legenda cheia não intersecta a caixa da mídia);
  - o topo do cartão não se move mais de **2 px** entre antes e depois de abrir e de fechar (âncora de rolagem);
  - **menos** devolve o cartão ao que era e o **mais** reaparece;
  - nada estoura a própria caixa (`scrollWidth <= clientWidth + 1` em todo elemento de texto do cartão);
  - nenhum erro no console.

- [ ] **Step 2: Rodar e ver falhar** — `BLOCOS=legenda node scripts/navegador/social-4b.mjs`; esperado: FALHA em
  "só a legenda longa mostra mais" (o componente não existe; hoje o texto aparece inteiro sempre).

- [ ] **Step 3: Implementar `LegendaExpansivel`.** Fechada: `max-height: calc(linhas * 1.5em)` + `overflow: hidden`
  (corte limpo, **sem** reticência). Quem decide se o **mais** aparece é a medição **depois de pintar**
  (`ResizeObserver` no elemento + comparação `scrollHeight > clientHeight + 1`), refeita quando a largura muda, nunca
  contagem de caracteres. Abrir: guarda `ancora()?.getBoundingClientRect().top`, troca o estado e, no mesmo quadro
  (`requestAnimationFrame`), corrige `#app-scroll.scrollTop` pela diferença. Com `prefers-reduced-motion`, sem transição.

- [ ] **Step 4: Rodar e ver passar** — `BLOCOS=legenda node scripts/navegador/social-4b.mjs`; esperado: TUDO OK.

- [ ] **Step 5: Commit**

```bash
git add src/components/Social/beta/LegendaExpansivel.tsx scripts/navegador/social-4b.mjs
git commit -m "fase 4b: legenda de quatro linhas com mais/menos medido pelo navegador e sem pulo de rolagem"
```

---

### Task 4: O cartão de duas densidades (`PostCard`)

**Files:**
- Modify: `src/components/Social/beta/PostCard.tsx`, `src/components/Social/beta/FeedBeta.tsx` (só o
  `EsqueletoCards`), `scripts/navegador/social-4b.mjs` (bloco `cartao`)
- Create: `scripts/social-4b-sem-reticencia.test.ts`

**Interfaces:**
- Consumes: `TrilhoAcoes` (Task 2), `LegendaExpansivel` (Task 3), `densidadeDoPost`/`temAnexo` (Task 1),
  `ActionSheet`/`AcaoMenu`, `AvatarSocial`, `PostMedia`/`PostCarousel`/`PostAudioBadge`, `linhaDeRepost`, `tempoRelativo`.
- Produces: `PostCard` com as mesmas props de hoje (nada muda para `FeedBeta`), mais
  `aoAbrirCurtidasReais?: (p: Post) => void`. Marcas: `data-post-id`, `data-densidade="alta|rente"`,
  `data-repost-linha=""`, `data-selo-rede=""`, `data-anexos=""`.

- [ ] **Step 1: Escrever o bloco `cartao` do roteiro que falha**, em 320, 390 e 1300:

  - **Duas densidades**: o post de texto do Twitter é `data-densidade="rente"` e o de foto é `alta`; os **dois** têm
    trilho com os mesmos 3 toques (teste de mesa do protótipo);
  - no `alta`, autor e legenda ficam **sobre** a mídia (dentro da caixa da mídia) e a mídia tem altura fixa;
  - a **rede aparece uma vez por cartão**, em símbolo: `[data-selo-rede]` existe 1× por cartão, sobre o avatar, e a
    palavra "Instagram"/"Twitter"/"TikTok" **não** aparece no cartão;
  - o ⋯ fica no fim da linha do autor (não no trilho) e abre o `ActionSheet` com **Compartilhar**, **Copiar link**,
    **Abrir o post** (`navega: true`, Task 10), **Ver perfil de @handle** (`navega: true`), Editar/Excluir quando é
    do jogador, e **Quem curtiu de verdade** quando há curtida de jogador; um voltar fecha só o menu;
  - **Seguir pequeno (R8)**: no post de outro perfil o botão existe na linha do autor com **32 px visíveis** e
    **44 px de toque efetivo** (`elementFromPoint` no centro e nos quatro cantos da área de 44), texto inteiro, e
    alterna para "Seguindo"; a 320 px o nome quebra e **nada** é cortado nem estoura a caixa do cartão;
  - "X repostou" fica no canto de cima e **não** divide coordenada com nada (nenhuma sobreposição de caixas);
  - **anexo** (música/álbum/áudio) aparece em chão sólido abaixo da mídia (`[data-anexos]` fora da caixa da mídia) e
    abre o destino de hoje;
  - **Review Focus 1**: o post de texto vazio vira `rente` com autor, data e trilho (0 reticências, nenhuma caixa vazia);
  - **Review Focus 3**: no cartão de mídia quebrada, autor e legenda passam o contraste AA e o trilho continua tocável;
  - **Review Focus 4**: com `NOME_LONGO` a 320 px, o nome quebra (`scrollWidth <= clientWidth + 1`), não corta, e a caixa
    do ⋯ fica dentro da caixa do cartão;
  - carrossel mostra "1/N" e o vídeo mostra o play que abre em tela cheia (um voltar fecha só o player);
  - **carregando honesto**: com `/api/social/posts` em 3 s, `[data-estado="carregando"]` aparece e tem a **forma do
    cartão novo** (bloco alto de cantos arredondados, não a linha de hoje) — nunca miolo branco (regra da D-III);
  - nenhum erro no console; `conferirLayoutLargo` nas larguras largas.

- [ ] **Step 2: Escrever a catraca estática que falha** em `scripts/social-4b-sem-reticencia.test.ts`: nenhum arquivo de
  `src/components/Social/beta/` contém `truncate`, `text-ellipsis`, `line-clamp-` ou `overflow-hidden text-nowrap`
  (lista de exceções **vazia**; acrescentar exceção é decisão do dono, como no `tv-beta-auditoria`).

- [ ] **Step 3: Rodar e ver falhar** — `bun test scripts/social-4b-sem-reticencia.test.ts` (FAIL: `AbasDoPerfil.tsx`
  usa `line-clamp-4`) e `BLOCOS=cartao node scripts/navegador/social-4b.mjs` (FALHA em "duas densidades").

- [ ] **Step 4: Reescrever `PostCard`** com um esqueleto só e as duas densidades, como no protótipo (`.po.alta` /
  `.po.rente`). `alta`: caixa de mídia de altura fixa (420 px no celular, proporção mantida no largo) com a mídia ao
  fundo, véu `--veu-midia` de baixo para cima, trilho em pé, linha do autor + legenda por cima, e o chão sólido abaixo
  com os anexos e (aberta) a legenda cheia. `rente`: autor, texto inteiro, anexos, trilho deitado. Em ambas, selo da
  rede sobre o avatar, "Você" e "Blackout" como hoje, ⋯ no fim da linha do autor. Tocar no corpo continua abrindo os
  comentários. Nada de `truncate`: nome, @ e data quebram.

- [ ] **Step 5: Ajustar o `EsqueletoCards` de `FeedBeta.tsx`** à forma do cartão novo (bloco de mídia alto com
  cantos de 24 px, linha do autor por cima, trilho insinuado à direita), mantendo `data-estado="carregando"` e
  `motion-reduce:animate-none`.

- [ ] **Step 6: Rodar e ver passar** — `bun test scripts/social-4b-sem-reticencia.test.ts` e
  `BLOCOS=cartao,trilho,legenda node scripts/navegador/social-4b.mjs`; esperado: TUDO OK nos três blocos.

- [ ] **Step 7: Commit**

```bash
git add src/components/Social/beta/PostCard.tsx src/components/Social/beta/FeedBeta.tsx scripts/social-4b-sem-reticencia.test.ts scripts/navegador/social-4b.mjs
git commit -m "fase 4b: cartao de duas densidades com o mesmo trilho"
```

---

### Task 5: A barra de identidade grudada e a saída do botão flutuante

**Files:**
- Create: `src/components/Social/beta/BarraIdentidade.tsx`
- Modify: `src/components/Social/beta/SocialBeta.tsx`, `src/components/Social/beta/FolhaInteragirComo.tsx`,
  `scripts/navegador/social-4b.mjs` (bloco `identidade`)

**Interfaces:**
- Consumes: `AvatarSocial`, `useContextoSocial` (já em `SocialBeta`), `ScrollRow`, `FolhaRedes`.
- Produces:
  ```tsx
  export function BarraIdentidade(p: {
    ativo: { nome: string; foto?: string } | null; carregando: boolean;
    corDoAnel?: string; aoTrocar: () => void; aoPublicar?: () => void;
  }): JSX.Element
  ```
  Marcas: `data-barra-identidade=""`, `data-interagindo-como=""` (mantida, o `social-4.mjs` usa),
  `data-publicar=""`.

- [ ] **Step 1: Escrever o bloco `identidade` do roteiro que falha**, em 320, 390, 768 e 1300:

  - a barra está **grudada**: depois de rolar 2000 px no feed, `[data-barra-identidade]` continua visível e o seu
    topo fica a ≤ 2 px do fundo da casca (`--casca-topo`);
  - **nenhum** `[data-social-fab]` existe na tela do Social do Beta;
  - `[data-publicar]` existe em **todas** as larguras (inclusive 1300, onde o flutuante de hoje desaparecia), tem
    44 px efetivos e abre o composer; o `aria-label` diz **"Publicar como <nome>"**;
  - a pílula diz o nome de quem age, tem o anel na cor do artista, 44 px efetivos, e abre a folha "Interagindo como";
  - trocar quem age muda o nome na pílula **e** a cor do anel (teste de mesa "trocar quem age");
  - na folha, a linha de um perfil de mídia diz que ele **não segue ninguém**;
  - a 320 px a barra tem só pílula + "+" (o filtro de rede saiu para a fileira própria abaixo das abas) e nada
    estoura a caixa; o filtro de rede continua abrindo a folha Redes e o vazio honesto continua honesto
    (filtrar por uma rede sem post diz "Nenhum post no <rede>", não "Nenhum post ainda");
  - um voltar fecha só a folha; nenhum erro no console; `conferirLayoutLargo`.

- [ ] **Step 2: Rodar e ver falhar** — `BLOCOS=identidade node scripts/navegador/social-4b.mjs`; esperado: FALHA em
  "barra grudada" e em "nenhum data-social-fab".

- [ ] **Step 3: Implementar.** `BarraIdentidade` como `sticky top-0 z-30` dentro de `#app-scroll` (o container tem
  `padding-top: var(--casca-topo)`, então `top-0` gruda exatamente sob a casca), fundo `bg-background/[0.82]` com
  `backdrop-blur`, borda de baixo `border-linha`, altura 56 px: pílula `flex-1 min-w-0` (avatar com anel na cor do
  artista, rótulo "Interagindo como" + nome, `ChevronDown`) e, à direita, o "+" de 44 px (`Plus`), com
  `aria-label` "Publicar como <nome>" e `title` igual. Em `SocialBeta`: título, barra grudada, `ScrollRow` das abas,
  e **abaixo** delas a fileira com o chip único de rede (só no Feed); apagar o bloco do `data-social-fab`. Em
  `FolhaInteragirComo`, acrescentar o detalhe na linha do perfil de mídia.

- [ ] **Step 4: Rodar e ver passar** — `BLOCOS=identidade node scripts/navegador/social-4b.mjs`; e
  `BLOCOS=casca,feed node scripts/navegador/social-4.mjs` para provar que o roteiro da fase 4 continua passando
  (o `social-pecas-antigas.mjs` usa o `[data-social-fab]`: trocar o caminho `via: 'fab'` dele para `[data-publicar]`).

- [ ] **Step 5: Commit**

```bash
git add src/components/Social/beta/BarraIdentidade.tsx src/components/Social/beta/SocialBeta.tsx src/components/Social/beta/FolhaInteragirComo.tsx scripts/navegador/social-4b.mjs scripts/navegador/social-pecas-antigas.mjs
git commit -m "fase 4b: pilula de identidade grudada com o + de publicar, sem botao flutuante"
```

---

### Task 6: Grade alta (Tá na Mídia e galeria do perfil)

**Files:**
- Create: `src/components/Social/beta/GradeAlta.tsx`
- Modify: `src/components/Social/beta/AbaMidia.tsx`, `src/components/Social/beta/AbasDoPerfil.tsx`,
  `scripts/navegador/social-4b.mjs` (bloco `grade`)

**Interfaces:**
- Produces:
  ```tsx
  export function GradeAlta<T>(p: {
    itens: T[]; chave: (it: T) => string;
    rotulo: (it: T) => string;                       // aria-label do tile
    fundo: (it: T) => { url?: string; gradiente: string; inteiro?: boolean };
    selo: (it: T) => { icone?: LucideIcon; texto: string };
    aoAbrir: (it: T) => void;
  }): JSX.Element
  ```
  Marcas: `data-grade-alta=""`, `data-tile=""`, `data-selo-tile=""`. Todo tile é **9:16** (R9).

- [ ] **Step 1: Escrever o bloco `grade` do roteiro que falha**, em 320, 390 e 1300:

  - Tá na Mídia tem `data-grade-alta` com **3 colunas** e um tile por perfil de mídia; cada tile tem
    `[data-selo-tile]` com o **nome do veículo** inteiro (0 reticências, quebra se precisar) e 44 px efetivos;
  - o tile abre a página do perfil; o perfil com quem o jogador age aparece marcado;
  - a galeria do perfil usa a mesma grade, com o selo de **curtidas**, também 9:16 (R9), e o tile abre a
    **tela do post** (Task 10), com um voltar devolvendo o perfil;
  - em Tá na Mídia o avatar do veículo aparece **inteiro** (R10): a caixa da imagem cabe dentro do tile, nenhum
    lado é cortado (largura e altura medidas ≤ as do tile);
  - nenhum texto estoura a caixa; nenhum erro no console; `conferirLayoutLargo`.

- [ ] **Step 2: Rodar e ver falhar** — `BLOCOS=grade node scripts/navegador/social-4b.mjs`; esperado: FALHA
  ("data-grade-alta não existe"; hoje Tá na Mídia é 2 colunas de cartões).

- [ ] **Step 3: Implementar `GradeAlta`** (`grid grid-cols-3 gap-1.5 px-4`, tile 9:16 com `rounded-[14px]`,
  `overflow-clip`, fundo com imagem `object-cover` — ou `object-contain` centrada quando `inteiro`, que é o caso de
  Tá na Mídia (R10) — sobre o gradiente do artista, e o selo em pílula de vidro no rodapé do tile) e trocar as duas chamadas. Em `AbaMidia`, "Interagir como"
  deixa de ser botão por cartão: o tile leva ao perfil, onde o botão já existe em largura inteira (a frase explicativa
  de hoje passa a dizer isso). Em `AbasDoPerfil`, o `Tile` interno é substituído pela peça.

- [ ] **Step 4: Rodar e ver passar** — `BLOCOS=grade node scripts/navegador/social-4b.mjs` e
  `BLOCOS=midia,perfil node scripts/navegador/social-4.mjs` (as funções da fase 4 continuam).

- [ ] **Step 5: Commit**

```bash
git add src/components/Social/beta/GradeAlta.tsx src/components/Social/beta/AbaMidia.tsx src/components/Social/beta/AbasDoPerfil.tsx scripts/navegador/social-4b.mjs
git commit -m "fase 4b: grade alta de tres colunas com selo, em Ta na Midia e na galeria do perfil"
```

---

### Task 7: Perfil único no desenho da fusão

**Files:**
- Modify: `src/components/Social/beta/PaginaPerfil.tsx`, `scripts/navegador/social-4b.mjs` (bloco `perfil`)

**Interfaces:** consome `GradeAlta` (Task 6) via `AbasDoPerfil`; nenhuma consulta nova.

- [ ] **Step 1: Escrever o bloco `perfil` do roteiro que falha**, em 320, 390 e 1300:

  - capa (faixa de 120 px com o gradiente do artista e desvanecimento para o fundo), avatar de 96 px centrado
    **sobre** a capa, nome e @ centrados;
  - caixa de números com posts · seguidores · seguindo, separadores, `data-seguidores` **mantido** (exceção R8 do
    `anterior-igual`) e números formatados como hoje;
  - ações centradas: Seguir/Seguindo (44 px, estado sobrevive ao recarregar), "Ver artista", e **nenhum** botão de
    mensagem;
  - a fileira de redes e as abas continuam `ScrollRow` com texto inteiro; o aviso de "você segue como X" continua;
  - voltar leva à tela anterior (é rota, não camada) e um voltar a mais cai de onde se veio;
  - perfil sem rede configurada continua dizendo isso; nenhum erro no console; `conferirLayoutLargo`.

- [ ] **Step 2: Rodar e ver falhar** — `BLOCOS=perfil node scripts/navegador/social-4b.mjs`; esperado: FALHA
  ("capa não existe", "avatar não está centrado").

- [ ] **Step 3: Implementar** o cabeçalho novo em `PaginaPerfil` (protótipo `.capa`, `.cabPerfil`, `.numeros`,
  `.acoesPerfil`, `.bio`), sem tocar nas consultas nem no `trocarRede`.

- [ ] **Step 4: Rodar e ver passar** — `BLOCOS=perfil node scripts/navegador/social-4b.mjs` e
  `BLOCOS=perfil,seguir node scripts/navegador/social-4.mjs`.

- [ ] **Step 5: Commit**

```bash
git add src/components/Social/beta/PaginaPerfil.tsx scripts/navegador/social-4b.mjs
git commit -m "fase 4b: perfil unico com capa, avatar centrado e caixa de numeros"
```

---

### Task 8: Folha de comentários no desenho da fusão

**Files:**
- Modify: `src/components/Social/beta/FolhaComentarios.tsx`, `scripts/navegador/social-4b.mjs` (bloco `comentarios`)

- [ ] **Step 1: Escrever o bloco `comentarios` do roteiro que falha**, em 320, 390 e 1300:

  - o título diz **"Comentários · N"** com a contagem do post;
  - o post aparece no topo em chão sólido com o texto **inteiro** (quem quer a foto inteira usa "Abrir o post", R6);
  - cada comentário tem avatar de canto arredondado (não círculo), nome, texto que quebra, chip **Responder** e a
    hora **à direita**; o campo de escrever diz "Comentar como <nome>…";
  - um voltar fecha **só** a folha; abrir o perfil pelo autor e voltar fecha só o perfil (teste de mesa "voltar
    fecha uma camada por vez");
  - 0 reticências; nada estoura a caixa; nenhum erro no console.

- [ ] **Step 2: Rodar e ver falhar** — `BLOCOS=comentarios node scripts/navegador/social-4b.mjs`; esperado: FALHA
  ("título sem contagem").

- [ ] **Step 3: Implementar** o desenho (protótipo `.folhaTopo`, `.cm`, `.campo`) dentro da `Folha` que já é usada,
  com `alturaMax="max-h-[78dvh]"` e a pega do protótipo, sem mudar nenhuma chamada de API. O chip **Responder**
  preenche o campo com "@handle " (não é rota nova).

- [ ] **Step 4: Rodar e ver passar** — `BLOCOS=comentarios node scripts/navegador/social-4b.mjs`.

- [ ] **Step 5: Commit**

```bash
git add src/components/Social/beta/FolhaComentarios.tsx scripts/navegador/social-4b.mjs
git commit -m "fase 4b: folha de comentarios no desenho da fusao"
```

---

### Task 9: Folha "Quem curtiu de verdade" (R7)

**Files:**
- Create: `src/components/Social/beta/FolhaCurtidasReais.tsx`
- Modify: `src/components/Social/beta/PostCard.tsx` (item do ⋯), `src/components/Social/beta/FeedBeta.tsx`
  (estado da folha), `scripts/navegador/social-4b.mjs` (bloco `curtidas`)

**Interfaces:** consome `quemCurtiuDeVerdade` (Task 1).

- [ ] **Step 1: Escrever o bloco `curtidas` do roteiro que falha**: o ⋯ do post com `likedBy` tem
  "Quem curtiu de verdade · N"; escolher **troca** a camada na mesma entrada do histórico (não fecha e abre: o
  defeito que o protótipo documentou) e **um** voltar devolve o feed sem passar pelo menu; a folha lista os 3
  jogadores com perfil, cada um levando ao perfil (`navega`), e termina na linha "e mais 6 jogadores sem perfil no
  Social"; no post sem `likedBy` o item **não** aparece no ⋯.

- [ ] **Step 2: Rodar e ver falhar** — `BLOCOS=curtidas node scripts/navegador/social-4b.mjs`.

- [ ] **Step 3: Implementar** a folha (`Folha` + `useHistoryOverlay`) e o item do ⋯ com a troca na mesma entrada
  (abrir de forma **síncrona** no mesmo handler, como manda `docs/beta-fundacoes.md` — "troca no mesmo toque").

- [ ] **Step 4: Rodar e ver passar** — `BLOCOS=curtidas node scripts/navegador/social-4b.mjs`.

- [ ] **Step 5: Commit**

```bash
git add src/components/Social/beta/FolhaCurtidasReais.tsx src/components/Social/beta/PostCard.tsx src/components/Social/beta/FeedBeta.tsx scripts/navegador/social-4b.mjs
git commit -m "fase 4b: folha quem curtiu de verdade, honesta sobre quem nao tem perfil"
```

---

### Task 10: A tela do post (R6)

**Files:**
- Create: `src/components/Social/beta/TelaPost.tsx`
- Modify: `src/components/Social/beta/PostCard.tsx` (item **Abrir o post** no ⋯),
  `src/components/Social/beta/FeedBeta.tsx` e `src/components/Social/beta/PaginaPerfil.tsx` (estado da camada),
  `src/components/Social/beta/AbasDoPerfil.tsx` (o tile abre a tela do post), `scripts/navegador/social-4b.mjs`
  (bloco `post`)

**Interfaces:**
- Consumes: `TrilhoAcoes` (Task 2), `curtidasDeJogador`/`quemCurtiuDeVerdade` (Task 1), `FolhaCurtidasReais` (Task 9),
  `Folha`/`useHistoryOverlay`, `PostMedia`/`PostCarousel`.
- Produces:
  ```tsx
  export function TelaPost(p: {
    post: Post | null; ctx: ContextoSocial; aoFechar: () => void;
    aoCurtir: (id: string) => void; aoRepostar?: (p: Post) => void; repostou?: boolean;
    aoAbrirCurtidasReais: (p: Post) => void;
  }): JSX.Element
  ```
  Marcas: `data-tela-post=""`, `data-foto-post=""`, `data-linha-reais=""`.

- [ ] **Step 1: Escrever o bloco `post` do roteiro que falha**, em 320, 390 e 1300:

  - ⋯ → **Abrir o post** abre `[data-tela-post]` **trocando** a camada na mesma entrada do histórico (não fecha e
    abre) e **um** voltar devolve o feed sem passar pelo menu de novo;
  - a foto aparece **inteira, como foi enviada** (R9): a caixa de `[data-foto-post]` cabe dentro da moldura
    (`object-contain`), nenhum lado cortado, altura ≤ 70% da tela — provado com os posts 1:1, 4:5, 9:16 e um
    panorama 16:9 dos dados;
  - a legenda aparece **inteira** (os 1024 caracteres do post longo), com as hashtags, em chão sólido, e **nada**
    de legenda por cima da foto; 0 reticências;
  - o trilho está **deitado**, com os mesmos 3 toques, e curtir/repostar daqui atualizam o número no feed ao voltar;
  - `[data-linha-reais]` diz "**N** jogadores curtiram de verdade — de X no total", tem 44 px e abre a folha de
    curtidas por cima da tela do post; um voltar fecha só a folha e a tela do post continua; **some** quando a
    contagem é zero;
  - na galeria do perfil, tocar num tile abre a tela do post e um voltar devolve o perfil, na mesma rolagem;
  - nenhum erro no console; `conferirLayoutLargo` nas larguras largas.

- [ ] **Step 2: Rodar e ver falhar** — `BLOCOS=post node scripts/navegador/social-4b.mjs`; esperado: FALHA
  ("data-tela-post não existe"; hoje o ⋯ não tem "Abrir o post").

- [ ] **Step 3: Implementar `TelaPost`** como camada com `useHistoryOverlay` (protótipo `.tela`, `.molduraPost`,
  `.postCorpo`, `.legendaCheia`, `.acoesPost`, `.linhaReais`): topo com voltar + "Post de <autor>" + ⋯, moldura com a
  foto `object-contain` (fundo `superficie-2`, carrossel mantendo as setas de hoje, vídeo abrindo o player de hoje),
  corpo com autor, legenda inteira, hashtags, trilho deitado e a linha da curtida real. Abrir pelo ⋯ e pelo tile da
  galeria é **troca síncrona** de camada (padrão "troca no mesmo toque" das fundações).

- [ ] **Step 4: Rodar e ver passar** — `BLOCOS=post,curtidas node scripts/navegador/social-4b.mjs` e
  `BLOCOS=perfil node scripts/navegador/social-4.mjs` (as funções da fase 4 continuam).

- [ ] **Step 5: Commit**

```bash
git add src/components/Social/beta/TelaPost.tsx src/components/Social/beta/PostCard.tsx src/components/Social/beta/FeedBeta.tsx src/components/Social/beta/PaginaPerfil.tsx src/components/Social/beta/AbasDoPerfil.tsx scripts/navegador/social-4b.mjs
git commit -m "fase 4b: tela do post com a foto inteira, legenda completa e a curtida de jogador"
```

---

### Task 11: Proporções no recorte da imagem (R9) — só no Beta

**Files:**
- Modify: `src/components/ImageCropModal.tsx`, `src/components/Social/SocialPostComposer.tsx`,
  `scripts/navegador/social-4b.mjs` (bloco `recorte`)
- Test: `scripts/social-4b-recorte.test.ts` (lógica pura da escolha)

**Interfaces:**
- Produces:
  - em `ImageCropOptions`, o campo opcional
    `proporcoes?: { id: string; rotulo: string; w: number; h: number }[]` — **ausente mantém o comportamento de hoje**
    (um enquadramento só, `targetW`/`targetH`), que é o caminho da versão anterior;
  - `export const PROPORCOES_POST = [{ id: "1x1", rotulo: "Quadrado", w: 1080, h: 1080 }, { id: "4x5", rotulo: "Retrato", w: 1080, h: 1350 }, { id: "9x16", rotulo: "Alto", w: 1080, h: 1920 }]`
    em `src/lib/social/cartao.ts`;
  - marcas: `data-proporcoes=""`, `data-proporcao="<id>"`.

- [ ] **Step 1: Escrever o teste que falha** em `scripts/social-4b-recorte.test.ts`: `PROPORCOES_POST` tem os três
  pares exatos acima e a primeira é `1x1` (o padrão de hoje, para quem não escolhe nada).

- [ ] **Step 2: Rodar e ver falhar** — `bun test scripts/social-4b-recorte.test.ts`; esperado: FAIL.

- [ ] **Step 3: Escrever o bloco `recorte` do roteiro que falha**, em 320, 390 e 1300: no composer do Beta, escolher
  uma foto abre o recorte com `[data-proporcoes]` (fileira `ScrollRow`, 3 chips de 44 px, texto inteiro); o chip
  marcado começa em **Quadrado**; tocar em **Alto** muda a moldura do recorte para 9:16 na hora; **"Usar original"**
  continua lá e devolve a foto sem recorte; um voltar fecha só o recorte e o composer continua aberto (R20);
  nenhum erro no console. E a prova de que a versão anterior não mudou: no composer antigo (`/social` fora do Beta)
  **não** existe `[data-proporcoes]`.

- [ ] **Step 4: Rodar e ver falhar** — `BLOCOS=recorte node scripts/navegador/social-4b.mjs`.

- [ ] **Step 5: Implementar** o campo `proporcoes` no `ImageCropModal` (estado da escolha dentro do modal, a moldura e
  o `canvas` passam a usar o par escolhido; sem o campo, nada muda) e passar `PROPORCOES_POST` nas duas chamadas de
  `useImageCrop` do `SocialPostComposer` **somente quando `beta`** — na versão anterior as chamadas seguem sem o campo.

- [ ] **Step 6: Rodar e ver passar** — `bun test scripts/social-4b-recorte.test.ts` e
  `BLOCOS=recorte node scripts/navegador/social-4b.mjs`; mais `node scripts/navegador/social-pecas-antigas.mjs`
  (o composer compartilhado continua inteiro nas duas versões).

- [ ] **Step 7: Commit**

```bash
git add src/components/ImageCropModal.tsx src/components/Social/SocialPostComposer.tsx src/lib/social/cartao.ts scripts/social-4b-recorte.test.ts scripts/navegador/social-4b.mjs
git commit -m "fase 4b: o jogador escolhe o enquadramento da foto (1:1, 4:5, 9:16) no Beta"
```

---

### Task 11b: Vídeos no computador com o player do TikTok de verdade (pedido do dono, 12/12)

**Por que existe:** o dono mandou o print de `/social` → aba **Vídeos** num monitor largo: o vídeo 9:16 é esticado
para a tela inteira e **cortado**, com as ações coladas na borda direita e a legenda no canto de baixo da janela. No
**celular está certo** (tela cheia é o certo lá) — o estranho é só no computador. No TikTok do navegador o vídeo fica
**inteiro, centrado**, com o resto da área em fundo escuro, as ações **ao lado do player** e autor/legenda alinhados
com ele.

**Files:**
- Modify: `src/components/Social/TikTokViewer.tsx`, `scripts/navegador/social-4b.mjs` (bloco `videos-largo`)

**Trava que não se negocia:** o `TikTokViewer` é **compartilhado com a versão anterior** (`src/routes/social.tsx`), e
o `social-pecas-antigas.mjs` compara essa peça **pixel a pixel** com a base. Então tudo o que esta task faz é
**dentro de `visual === "beta"`** (a prop que o componente já tem) **e** a partir da largura de computador. Na versão
anterior, e no celular em qualquer versão, o desenho fica idêntico ao de hoje — `object-cover` em `fixed inset-0`.

**Interfaces:** nenhuma prop nova. Marcas: `data-palco-video=""` (a caixa do player) e `data-acoes-video=""` (a
coluna de ações), ambas só no caminho Beta largo.

- [ ] **Step 1: Escrever o bloco `videos-largo` do roteiro que falha**, em 390 (prova de que o celular NÃO muda),
  1300 e 1893:

  - **390 (não muda):** a caixa do `<video>` cobre a tela inteira (largura e altura = as da janela, ±2 px) e o
    `object-fit` continua `cover` — é o desenho que o dono aprovou no celular;
  - **1300 e 1893:** o `<video>` aparece **inteiro**: `object-fit: contain`, a razão altura/largura da caixa dele é
    9:16 (±0,02), a altura cabe na janela (≤ 100% da altura útil) e **nenhum** lado é cortado (a caixa desenhada
    cabe dentro do palco);
  - o palco está **centrado** na área de conteúdo (o centro do `[data-palco-video]` bate com o centro da área à
    direita da lateral da casca, ±2 px) e o resto da área é fundo escuro;
  - `[data-acoes-video]` fica **ao lado** do player: a borda esquerda dela está a ≤ 24 px da borda direita do palco,
    e **não** colada na borda da janela (≥ 48 px de distância dela em 1893);
  - autor e legenda ficam alinhados com a **borda esquerda do palco** (±2 px), não com a borda da janela;
  - cada ação continua com 44 px efetivos e a legenda continua inteira (0 reticências);
  - deslizar para o próximo vídeo continua funcionando (o `snap` por vídeo), um voltar fecha só o visualizador, e
    `conferirLayoutLargo` passa;
  - nenhum erro no console.

- [ ] **Step 2: Rodar e ver falhar** — `LARGURAS=390,1300,1893 BLOCOS=videos-largo node scripts/navegador/social-4b.mjs`;
  esperado: FALHA em 1300/1893 ("o vídeo aparece inteiro", "as ações ficam ao lado do player") e **OK em 390**.

- [ ] **Step 3: Implementar**, só em `beta` e só a partir de `min-[1000px]` (o mesmo ponto que o resto da casca usa):
  cada tela de vídeo vira uma faixa que centra um **palco** de `aspect-[9/16]` com `max-h-[calc(100dvh-2rem)]`,
  `object-contain` no vídeo e cantos arredondados; as ações saem de `absolute right-...` da janela e passam a uma
  coluna encostada no lado direito do palco; autor e legenda passam a ficar na largura do palco. Abaixo de
  `min-[1000px]`, e com `visual="antigo"`, nada muda.

- [ ] **Step 4: Rodar e ver passar** — o bloco acima nas três larguras, mais
  `VERSAO=anterior node scripts/navegador/social-pecas-antigas.mjs` (a peça da versão anterior continua idêntica,
  pixel a pixel) e `BLOCOS=videos node scripts/navegador/social-4.mjs` (as funções da fase 4 continuam).

- [ ] **Step 5: Commit**

```bash
git add src/components/Social/TikTokViewer.tsx scripts/navegador/social-4b.mjs
git commit -m "fase 4b: no computador o video aparece inteiro e centrado, como no TikTok do navegador"
```

---

### Task 12: Fechamento — conferência, catracas, capturas e manual

**Files:**
- Modify: `scripts/navegador/tv-beta-auditoria.mjs`, `scripts/conferir-tv.sh`, `docs/beta-fundacoes.md`,
  `docs/superpowers/proximos-passos.md`, `docs/superpowers/specs/2026-11-25-cobertura-funcionalidades.md`,
  `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md` (tabela 8)
- Create: `docs/superpowers/capturas/fase-4b/` (capturas com legenda)

- [ ] **Step 1: Auditoria** — acrescentar as telas `social-cartao-alta`, `social-cartao-rente`,
  `social-grade-midia`, `social-perfil-unico` e `social-curtidas-reais` à lista do `tv-beta-auditoria.mjs`
  (320/390/1300 e deitado), mais `social-tela-post`, com `EXCECOES` **vazias** para o Social. Rodar
  `TELAS=social-cartao-alta,social-cartao-rente,social-grade-midia,social-perfil-unico node scripts/navegador/tv-beta-auditoria.mjs`
  e corrigir toque/contraste/corte até fechar sem exceção nova (exceção nova = decisão do dono).

- [ ] **Step 2: Etapas no `conferir-tv.sh`** — `node scripts/navegador/social-4b.mjs` (todos os blocos),
  `bun test scripts/social-cartao.test.ts`, `bun test scripts/social-4b-sem-reticencia.test.ts`. O script já
  reprova roteiro ausente da lista.

- [ ] **Step 3: Versão anterior idêntica** — `bun run build` nas duas pastas (`:8799` e a base `:8798`) e
  `env ETAPA=social ANTES=http://localhost:8798 ROTAS="/social,/social/perfis,/acervo" node scripts/navegador/anterior-igual.mjs`;
  esperado: **0 diferença** (as exceções que já valem: `ganchos-r24` e `seguidores-formula`).

- [ ] **Step 4: Custo e tetos** — `bun scripts/medir-custo-servidor.ts --conferir` (nenhuma rota mais cara) e
  `node scripts/navegador/tetos-4.mjs` (nenhum teto de pedidos por tela acima do gravado).

- [ ] **Step 5: Conferência completa** — soltar o `conferir-tv.sh` inteiro
  (`setsid nohup bash scripts/conferir-tv.sh > /tmp/conferir.log 2>&1 &`, ~65 min) **depois do último commit**, com o
  `:8799` reconstruído, e ler o resumo. Etapa derrubada por servidor caído repassa sozinha.

- [ ] **Step 6: Capturas com legenda** — `LEGENDAS=` em `scripts/navegador/lado-a-lado-4.mjs`, **versão anterior |
  Beta** (a tela já existia, então é mais útil que protótipo | app) para: cartão `alta`, cartão `rente`, trilho a
  320 px, barra grudada depois de rolar, Tá na Mídia, perfil único, folha de comentários, **tela do post** (com a
  foto inteira) e o **recorte com as três proporções**. Cada legenda diz **o que
  confere** e **o que ainda é diferente e em qual fase** (modo claro é fase 5). Conferir cada imagem com o olho.

- [ ] **Step 7: Manual e estado** — seção **"Fase 4b — Social único"** em `docs/beta-fundacoes.md` (mapa dos
  arquivos, regras que a fase fixou, conferência, limites conhecidos); linha da 4b em
  `docs/superpowers/proximos-passos.md` com o resultado, as respostas P1–P5 e os aprendizados de processo novos;
  cobertura e tabela 8 do spec atualizadas.

- [ ] **Step 8: Commit**

```bash
git add scripts/navegador/tv-beta-auditoria.mjs scripts/conferir-tv.sh docs/
git commit -m "fase 4b: auditoria, conferencia, capturas e manual da fase"
```

- [ ] **Step 9: Revisão final e main** — `superpowers:requesting-code-review` da branch inteira no modelo mais caro
  (uma vez, no fim); corrigir **só** Critical/Important, Minor vira pendência listada; re-revisão; então
  `superpowers:finishing-a-development-branch`: mostrar ao dono a lista de decisões dele (Rulings + P1–P5) e
  **perguntar se junta ao main** (nunca juntar sem o "pode").

---

## Checagens automáticas que esta fase acrescenta (regra de "melhorar a cada rodada")

| Checagem | Onde | O que ela pega |
|---|---|---|
| **Zero reticência** no Social do Beta | `scripts/social-4b-sem-reticencia.test.ts` (estática) + bloco `legenda` (no navegador) | O que a revisão da 2+3 precisou achar à mão: texto cortado com "…" |
| **Trilho com exatamente 3 toques** | bloco `trilho` | Botão a mais voltando ao trilho numa tarefa futura |
| **Barra de identidade grudada depois de rolar 2000 px** | bloco `identidade` | A pílula deixar de ser a espinha da tela sem ninguém notar |
| **Nenhum botão flutuante no Social do Beta** | bloco `identidade` | O flutuante voltando por cima do trilho |
| **`mais` só quando o texto transbordou naquela largura** | bloco `legenda` | Palpite por contagem de caracteres |
| **Topo do cartão não se move ao abrir/fechar a legenda** | bloco `legenda` | Feed pulando na mão do jogador |
| **Selo de curtida real dentro do botão de curtir, e ausente quando é zero** | bloco `trilho` | "0" ocupando espaço e quarto botão disfarçado |
| **Reinício de servidor por porta** | `scripts/reiniciar-servidor.sh <porta>` | O `pkill` pelo caminho do `dist` derrubando OUTRO servidor (a base da comparação caiu assim em 12/12, 33 asserções reprovaram por conexão recusada) |
| **Servidor servindo ESTE `dist`** | `conferirServidorNoDist` (`comum.mjs`), chamada no começo de `social-4.mjs` e `social-4b.mjs` | O `wrangler dev` velho depois de um build novo — 20 asserções reprovando por motivo que não é o código (custou uma rodada em 12/12) |
| **Seguir do cartão medido pelo TOQUE, não pela caixa** | bloco `cartao` e `social-4.mjs` | A caixa pequena (R3) sendo confundida com alvo pequeno — e o `.toque-44` sumindo sem ninguém ver |
| **Moldura de recorte comparada por PIXEL com a base** | estado `['composer', 'recorte']` em `ESTADOS_PIXEL` (`social-pecas-antigas.mjs`) | Mudança de aparência na versão anterior dentro do `ImageCropModal.tsx`, que as DUAS versões usam — a asserção de estrutura ("a anterior não tem a fileira de proporções") não pegaria |
| **A esteira roda o roteiro da 4b e os testes da 4b** | etapas novas em `scripts/conferir-tv.sh` | Um roteiro da fase ficar de fora da conferência única e a fase seguinte quebrar o Social calada |
| **Cenas 4b nas capturas lado a lado** | 11 cenas novas em `scripts/navegador/lado-a-lado-4.mjs` (incluindo `social4b-videos-largo` em 1300 px) | Entregar a fase sem o dono poder comparar anterior × Beta tela por tela |
| **Exceção `ganchos-r24` vale em qualquer base** | `scripts/ganchos-r24.test.ts` (prova + catraca no `anterior-igual.mjs`) | A exceção tirar o gancho de um lado só e reprovar sozinha quando a base da fase passa a ter o gancho (foi o que aconteceu em 12/12 em `/social?novo=1`) |

## Auditoria das Tasks 2–4 (12/12, depois do construtor)

Verifiquei cada ponto do relatório do construtor em vez de aceitar a palavra dele. Três coisas voltaram atrás:

1. **Produção torcida para passar no roteiro.** `useAcoesPost.ts` passou a somar 1 quando a resposta de curtir não
   trazia `likes`. A rota real **sempre** manda `likes` (D1 e planilha, `jsonResponse({ ok: true, likes })`) — o errado
   era o **meu** dado falso. Produção revertida para `likes: res.likes`; o dado falso agora devolve o contrato de
   verdade (`{ ok: true, likes: 4183 }`, o 4182 do `b1` + 1).
2. **Portão de `IntersectionObserver` (800 px) na mídia do cartão**, não pedido pelo plano. A foto já é
   `loading="lazy" decoding="async"` e o vídeo só baixa metadados, e o portão deixava a janela da mídia **vazia**
   durante a auditoria (asserção que mede o que não carregou mede nada). Fora. Sem ele, o 404 da foto quebrada de
   propósito (`b7`) aparece nos três blocos, então o filtro estreito dele subiu para os três.
3. **Asserção minha errada**: `conferirLayoutLargo` recebe **seletor** (`'[data-tela="social"]'`), não nome de tela.
   O construtor estava certo.

Provas por mutação dos blocos que ele escreveu **depois** do componente (sem vermelho de partida):

| Mutação | Reprovou (como devia) |
|---|---|
| `FOTO_QUEBRADA` apontando para outro caminho ausente | `cartao: nenhum erro no console` — o filtro do 404 é estreito, não é vista grossa |
| `linhas = 4` → `40` na `LegendaExpansivel` | as 8 asserções do bloco `legenda` (o "mais" deixa de existir) |
| Seguir de `h-8` → `h-10` | `cartao: Seguir mede 32 px visíveis` (e a altura fixa da mídia pegou o `b2` estourando) |

Esteira depois das correções: **214/214** no `social-4b.mjs` (`trilho,legenda,cartao` × 320/390/1300), **195/195** no
`social-4.mjs`, **66** testes de unidade, catraca de cor "nenhuma nova", `tsc` só com o erro antigo de
`adminAlbunsD1Controller.ts:175`.

O roteiro da fase 4 precisou de duas mudanças, pelas decisões de desenho desta fase: **Compartilhar** agora vive no ⋯
(o trilho só tem curtir, comentar e repostar) e o **Seguir do cartão** é pequeno de propósito (R3), então a asserção
mede os 44 px de **toque** efetivo em vez da caixa.

## Limites conhecidos (aceitos de propósito)

- **Nome de quem curtiu de verdade só sai de quem tem perfil no Social** (sem backend não há id → nome): a folha diz
  quantos faltam, em vez de inventar.
- **A densidade `alta` leva a legenda para cima da foto**, o que o protótipo mediu: 132 caracteres a 320 px. Quem passa
  disso aparece inteiro pelo **mais**. O aviso de 130 caracteres no composer **não** entra nesta fase (o composer é
  peça compartilhada com a versão anterior, e mexer no caminho dela é R2); fica como pendência nomeada.
- **Foto mais alta que a janela do cartão aparece aparada no feed** (e inteira em "Abrir o post"): é o preço de o
  feed não dar pulo, porque o dado não guarda as dimensões da imagem. Decidido na seção da R9.
- **As proporções novas valem para posts novos.** Foto já publicada continua com o enquadramento que tem.
- **A aba Vídeos só muda no computador** (Task 11b, pedida pelo dono no meio da fase): a partir de 1000 px o vídeo
  aparece inteiro num palco 9:16 centrado, com as ações ao lado. No celular é a tela cheia da fase 4, intacta.
- **`anterior-igual` em `/social/perfis` acusa diferença, e isso é esperado**: essa rota não tem versão anterior —
  ela renderiza sempre a tela do Beta (`ConfigurarPerfis`). A diferença são 4 px e duas linhas de HTML
  (`truncate` → `break-words` em "Selecionar do dispositivo" e "Salvar"), vindas da regra permanente de não cortar
  texto. As rotas que a versão anterior realmente desenha (`/social`, `/acervo`) saem idênticas.
- **O menu ⋯ pode levar até ~1,4 s para sair** quando "Abrir o post" monta a tela com a mídia falsa pesada
  (SVG de 1080×1920 em data-URL + vídeo). A auditoria espera a saída do menu antes de medir, senão mede a folha
  no meio da animação. O roteiro `post` confere que o menu some (asserção "⋯ › Abrir o post abre
  `[data-tela-post]` e o menu sai", com 1,1 s de espera); a demora acima só apareceu no perfil admin da auditoria,
  com a mídia falsa mais pesada. Não foi medido com mídia real.
- **Pendência Minor:** no esqueleto do cartão (`EsqueletoCards`, `FeedBeta.tsx`) os três círculos do trilho são
  `bg-superficie-2` dentro de um bloco `bg-superficie-2` — não aparecem enquanto o feed carrega.
- **Modo claro** não entra: os tokens novos nascem com o valor escuro nas duas faixas, de propósito (trilho e véu
  ficam sobre foto). A fase 5 revisita.
