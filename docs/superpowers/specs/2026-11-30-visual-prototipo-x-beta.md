# Levantamento visual: protótipo aprovado × Beta (2026-11-30)

Inventário das diferenças **visuais** entre o protótipo aprovado (v41,
`docs/superpowers/prototipos/2026-11-25-nova-navegacao.html`, modo
**Celular · Geist (escolhida) · Escuro (atual)**) e o Beta de hoje (branch
`claude/nice-euler-1yslj3`, commit `a80136b`). Serve de base para o plano que
vai deixar o Beta com a cara do protótipo **sem perder nenhuma função**.
Nada do app foi alterado neste levantamento.

## Como foi medido

- **Largura igual nos dois lados:** a tela interna do celular do protótipo
  mede **370 × 780 px** (celular de 390 px com 10 px de moldura). O Beta foi
  aberto numa janela de **370 × 780**, `deviceScaleFactor: 1`.
- **Protótipo:** aberto do arquivo, com a folha de boas-vindas escondida por
  estilo injetado (`#sheet,#scrim{display:none!important}`, desligado só
  para as folhas Criar/⋯/Compartilhar). Fontes do Google servidas a partir
  de cópia local (Geist carregada de verdade). Navegação por cliques dentro
  do celular (`#tabbar .tab`, `.chip`, `#openCreate`, `#openMe`,
  `[data-actions]`, `[data-share-open]`).
- **Beta:** `bun run build` + `wrangler dev --local`, mesmo mecanismo de
  `scripts/navegador/beta-casca.mjs` e `beta-charts.mjs` (login guardado,
  estado do Beta no cache do aparelho, `/api/` interceptado; Charts com
  `fixtures/charts-beta.json`; TV com 1 programa no ar + 1 depois;
  Spotlight + Pre-save de exemplo; Artistas do mês com anos/meses/artistas
  de exemplo). O que não tem fixture aparece vazio ou com erro (ver cada
  tela).
- **Números** tirados de `getComputedStyle` + `getBoundingClientRect` dos
  dois DOMs (não a olho). Posições `@x,y` são relativas ao canto da tela.
  Cores do Beta em oklch foram convertidas para hex (Tailwind v4: os
  "slate" do Beta são `slate-950 #020618`, `slate-900 #0f172b`,
  `slate-800 #1d293d`, `slate-400 #90a1b9`, `slate-200 #e2e8f0`).
- **Capturas:** `docs/superpowers/capturas/visual/<tela>-prototipo.png` e
  `<tela>-beta.png` (PNG de 256 cores, 1,3 MB no total).
- O conteúdo é de exemplo nos dois lados (nomes, números e capas não
  importam); só a estrutura e o estilo contam.

**Aviso de escopo (spec × protótipo).** A spec (5.2) diz que **Empire TV** e
**Turnês** são "as telas de hoje, inteiras", e que a vitrine de Awards fica
"sem mudar o visual"; o protótipo aprovado desenha essas abas de outro
jeito. Nas tabelas abaixo essas linhas estão marcadas **[decisão]**: copiar
o protótipo nelas é uma decisão a confirmar com o usuário antes do plano.

---

## Tokens

### Cores (modo escuro)

| Token do protótipo | Valor | Equivalente no Beta hoje | Valor no Beta | Situação |
|---|---|---|---|---|
| `--p-bg` (fundo) | `#020617` | `--background` (`.dark`) | `#020618` (slate-950) | igual |
| `--p-surface` (cartão, grupo, chip, folha) | `#0f172a` opaco | `--card` / `--superficie-1` | `#0f172b` existe, mas as telas usam `bg-white/5` (`--superficie-1` = branco 5 %) e `bg-white/[0.03]` | **diferente na prática**: Beta usa vidro translúcido, protótipo usa cinza-azulado opaco |
| `--p-surface2` (botão secundário, ícone de linha, mini player, crT) | `#1e293b` | `--muted` / `--secondary` / `--superficie-2` | `#1d293d` (bg-muted); `--superficie-2` = branco 10 % | igual quando usa `bg-muted`; diferente quando usa `white/10` |
| `--p-fg` | `#f8fafc` | `--foreground` | `#f8fafc` | igual |
| `--p-muted` | `#94a3b8` | `--muted-foreground` / `--texto-secundario` | `#90a1b9` | quase igual (Tailwind v4) |
| `--p-line` | `rgba(255,255,255,.08)` | `--border`, `--linha` | branco 10 % (topo e fileira: 6 %; cartões: 10 %) | diferente (.08 × .10/.06) |
| `--p-bar` (topo, barra de baixo, cabeçalho de página) | `rgba(2,6,23,.82)` + `blur(20px) saturate(1.7)` | topo: degradê `background/85 → /70 → /40`; fileira: `background/85`; navegação: `white/4` | `blur(28px) saturate(1.8)` | **diferente** |
| `--p-accent` (roxo do logo) | `#957AF8` | `--destaque` | `#957af8` | **definido mas quase não usado**: o Beta pinta ações com `bg-primary` = `#e2e8f0` (cinza-claro), não com o roxo |
| `--p-accent-fg` | `#0b0620` | — | — | falta no Beta |
| `--p-pill` / `--p-pill-fg` (pílula/aba ativa) | `#f8fafc` / `#020617` | `--primary` / `--primary-foreground` | `#e2e8f0` / `#0f172b` | parecido (Beta um tom mais escuro) |
| `--p-play` (Tocar) | `#10b981`, texto `#03140d` | `bg-emerald-500` | `#00bc7d`, texto `#000` | parecido (Tailwind v4 mais saturado) |
| `--p-live` / selo Ao vivo | `#ef4444` (ponto); selo `.live` `#dc2626` | `--ao-vivo`, `red-500` | `#dc2626`; `red-500` = `#fb2c36` | igual no token; telas usam `red-500/red-400` |
| `--p-up` (sobe) | `#34d399` | `text-emerald-400` / `--alta` | `#00d492` / `#10b981` | diferente |
| `--p-down` (cai) | `#f87171` | `text-red-400` / `--queda` | `#ff6467` / `#f87171` | diferente nas telas, igual no token |
| Ouro (coroa do #1) | `#f5c542` (+ brilho `drop-shadow(0 0 6px rgba(245,197,66,.55))`) | `--ouro` | `#fbbf24` | coroa não existe no Beta |
| Selo NOVO | `#f59e0b` / texto `#1a1200` | — | — | só no protótipo (é marcação do protótipo, não vai para o app) |
| Scrim das folhas | `rgba(0,0,0,.45)` sem blur | `bg-black/70 backdrop-blur-sm` | preto 70 % + blur | **diferente** |

### Tipografia

| Item | Protótipo | Beta hoje | Arquivo |
|---|---|---|---|
| Família | Geist 400–700 (`"Geist","Inter",system-ui`) | Geist Variable (só no Beta) | `src/styles.css` |
| Corpo | **14 px**, `letter-spacing -0.005em` (-0,07 px), `line-height 1.45` | **16 px**, `letter-spacing normal`, `line-height 1.5` | `src/styles.css` (body) |
| Título de tela (`.ttl`) | 30 px / 600 (no Charts, `.fj` força 700), `-0.02em`, sem itálico, sem caixa alta | não há título de tela (Charts não tem) | — |
| Título de seção (`.h2 h3`) | **18 px / 800**, `-0.02em`, caixa normal ("Pra fazer hoje") | **12 px / 900→700, CAIXA ALTA, `tracking 0.2em`** ("LANÇAMENTOS RECENTES") | `src/routes/index.tsx`, `MeuImperioAtalhos.tsx`, `tours.index.tsx`, `awards.index.tsx` |
| Link de seção ("Ver todos", "Gerenciar") | 13 px / 700, `#957AF8` | 11–12 px caixa alta, cor `primary`/`foreground` | idem |
| Texto de linha (título / subtítulo) | 14 / 700 e 12,5 / 400 `#94a3b8` | 14 / 600–700 e 12 / 400 | vários |
| Botão (`.btn`) | 13,5 px / 800, altura 40, raio 999 | 14 px / 600–700, altura 40–44 | vários |
| Chip / aba | 13 px / 700, altura 37, padding 8×14 | fileira 14 / 700 (40 alto); Charts 12 / 700 (36); PilulaBeta 12 / 600 (32) | `FileiraInicio.tsx`, `charts.tsx`, `ChartsListaBeta.tsx` |
| Rótulo da barra de baixo | `clamp(10px, 2.9cqi, 11.5px)` = **10,73 px / 700** | 10 px / 700 | `NavegacaoBeta.tsx` |
| Selo (`.badge`) | 10,5 px / 800, `+0.04em`, caixa alta, padding 3×8 | 8–11 px variados | vários |
| Números (`.num`, posição do chart) | 17 px, Geist 600–700, `-0.03em`, `tabular-nums` | 16 px / 700 | `LinhaChartBeta.tsx` |
| Fjalla One / Poppins no Beta | `.fj`/`.pop` viram Geist **700, sem caixa alta, `-0.02em`** | viram Geist (`font-family: inherit`) mas **continuam peso 400 e CAIXA ALTA** ("TOP 50 ESPANHA", "TOP 100 SPOTIFY GLOBAL") | `src/styles.css` (regra `html[data-versao="beta"] [class*="font-['Fjalla_One']"]`) |

### Raios, espaços, alturas e sombras

| Item | Protótipo | Beta hoje |
|---|---|---|
| Raio base | `--p-radius` **18 px**; cartão `.card` 22; hero 24; folha 24 (topo); chip/botão 999; grupo de linhas 18; `crT` 16; `crL`/`seg`/`semana`/`liveMini`/busca 12; capa de linha 8; mini player 14 | `--radius: .875rem` (14). No Tailwind v4 do app: `rounded-md` 12, `rounded-lg` 14, **`rounded-xl` 18, `rounded-2xl` 22, `rounded-3xl` 26**; folhas `rounded-t-[1.75rem]` 28 |
| Margem lateral | 16 px | 16 px (`px-4`) |
| Linha de lista (`.row`) | padding 10×16, gap 12, sem fundo, sem borda (altura 68 com capa 48) | cartão por linha: padding 10/4/10/10, gap 8, `rounded-2xl` 22, borda, `bg-card/40`, `shadow-sm` (altura 76) |
| Linha de grupo (`.group .row`, `.todo`) | padding 12×14, divisória 1 px `--p-line`, grupo `#0f172a` raio 18 | `MeuImperioAtalhos`: padding 8×16, divisória `white/5`, grupo `white/3` + borda `white/10`, raio 22 |
| Espaço entre seções | `.h2` margem 22 em cima / 14 embaixo | `mb-10` (40) entre seções; título `mb-4` |
| Topo | **58 px** (8 de folga em cima + 50), padding `8 8 0 10`, gap 6 | **56 px** + 1 de borda, padding `0 12`, gap 4 |
| Barra de baixo | **barra encostada**, 74 px (padding 6/6/16), largura total, borda de cima | **pílula flutuante**, 58 px, 8 px de cada lado, 12 px do chão (`--casca-baixo` 72) |
| Mini player | 54 px, 8 px dos lados, 80 px do chão, raio 14 | 74 px, 12 px dos lados, 80 px do chão, raio 22 |
| Cabeçalho de página empilhada (`.stackHead`) | 58 px, "‹ Voltar" roxo 14/700 + título 15/800 | não existe (Meu Império é rota com o topo normal) |
| Sombras | mini player `0 8px 24px -8px rgba(0,0,0,.45)`; seta da fileira `0 2px 8px rgba(0,0,0,.3)`; segmento ativo `0 1px 3px rgba(0,0,0,.18)`; aba ativa: ícone com `drop-shadow(0 0 8px rgba(149,122,248,.55))`; cartão de compartilhar `0 14px 40px rgba(0,0,0,.45)` | navegação `0 20px 60px -15px rgba(0,0,0,.7)`; aba ativa do Charts com brilho `0 4px 18px -4px var(--primary)` + `scale(1.04)`; linhas `shadow-sm` |
| Fundo decorativo | nenhum (fundo liso `#020617`) | Charts com bolhas coloridas desfocadas (`ChartsBubbleBackdrop`) |

---

## 1. Casca: topo

![topo protótipo](../capturas/visual/casca-topo-prototipo.png) ![topo Beta](../capturas/visual/casca-topo-beta.png)

| # | O que | Protótipo | Beta hoje | Arquivo | Risco de perder função? |
|---|---|---|---|---|---|
| 1 | Fundo do topo | `rgba(2,6,23,.82)` liso + `blur(20px) saturate(1.7)`, borda de baixo `white/8` | degradê `background/85→/40` + `blur(28px) saturate(1.8)`, borda `white/6` | `src/components/CascaBeta/TopoBeta.tsx` | não |
| 2 | Botões de ícone (lupa, sino) | 36×36, **sem fundo e sem borda**, ícone 20 px | 40×40 com `bg-white/4` + borda `white/10`, ícone 18 px | `TopoBeta.tsx` (`BOTAO_REDONDO` e a regra `max-sm:[&>button]:size-10`), `BuscaRapida.tsx`, `NotificationBell.tsx` | **sim, acessibilidade**: o alvo de 40 px é regra do Beta (teste `beta-casca.mjs` "alvos do topo ≥ 40 px"). Manter a área de toque de 40 px e só tirar fundo/borda (desenho de 36 dentro de alvo de 40) |
| 3 | Botão Criar (+) | 36×36, só borda `white/8`, ícone 18 px branco | 40×40, fundo + borda, ícone 20 px na cor `primary` (#e2e8f0) | `TopoBeta.tsx` | não |
| 4 | Foto (Meu Império) | 32×32, iniciais "RV" 12/800 em `#1e293b` com borda `white/8` | 40×40, ícone de pessoa (ou foto) com fundo/borda | `TopoBeta.tsx` (`FotoPerfil`) | não (manter alvo 40 e a foto real quando houver) |
| 5 | Logo | 22×32 (`object-fit: contain`), x=10 | 36×36 `rounded-xl`, x=12 | `TopoBeta.tsx` | não |
| 6 | Selo BETA | 49×28, **raio 6** (retângulo), borda `white/8`, 10 px / 800, `+0.08em`, caixa alta, cor `#94a3b8`, 6 px depois do logo | pílula 52×22 `rounded-full`, borda `white/15`, 11 px / 600, `+0.05em`, dentro de alvo de 40×40 | `src/components/Beta/SeloBeta.tsx` | não (manter o alvo de 40 px) |
| 7 | Ponto de notificação | bolinha 8 px `#ef4444` com anel 2 px da cor do fundo, no canto do sino | contador do `NotificationBell` (não apareceu sem notificações) | `NotificationBell.tsx` | não (o número de não lidas é função: manter, no formato bolinha/contador) |
| 8 | Espaços | padding `8 8 0 10`, gap 6 entre ícones | padding `0 12`, gap 4 | `TopoBeta.tsx` | não |

## 2. Casca: barra de baixo e mini player

![barra protótipo](../capturas/visual/casca-nav-prototipo.png) ![barra Beta](../capturas/visual/casca-nav-beta.png)
![mini player Beta tocando](../capturas/visual/casca-mini-player-beta.png)

| # | O que | Protótipo | Beta hoje | Arquivo | Risco de perder função? |
|---|---|---|---|---|---|
| 1 | Forma da barra | **barra encostada embaixo**, largura total, 74 px, fundo `rgba(2,6,23,.82)` + blur 20, borda de cima `white/8`, padding 6/6/16 | **pílula flutuante** 354×58, `rounded-full`, `bg-white/4`, borda `white/10`, sombra grande, 12 px acima do chão | `src/components/CascaBeta/NavegacaoBeta.tsx`; `--casca-baixo` em `src/lib/beta/casca-telas.ts` (`variaveisDaCasca`) e o `paddingBottom` do `#app-scroll` | não |
| 2 | Aba ativa | **sem fundo**: texto e ícone `#f8fafc`, ícone com brilho roxo `drop-shadow(0 0 8px rgba(149,122,248,.55))` e **pontinho roxo 4 px** `#957AF8` embaixo do rótulo | **pílula preenchida** `#e2e8f0` com texto escuro `#0f172b` e sombra | `NavegacaoBeta.tsx` | não |
| 3 | Ícones | 22 px; Início casa, Catálogo **disco**, Fórum balão com linhas, Charts **eixo + linha**, Social **quadrado arredondado tipo Instagram** | 18 px; `house`, `circle-play`, `messages-square`, `trending-up`, `share-2` (lucide) | `NavegacaoBeta.tsx` (`ICONES`) | não |
| 4 | Rótulos | 10,73 px / 700; inativo `#94a3b8`; gap ícone–texto 3 | 10 px / 700, `leading-none`; gap 2 | `NavegacaoBeta.tsx` | não |
| 5 | Mini player: tamanho e cor | 354×54, raio 14, fundo `#1e293b`, sombra `0 8px 24px -8px rgba(0,0,0,.45)`, **barra de progresso 2 px** embaixo (`white/8` com preenchimento `#f8fafc`) | 346×74, raio 22, `neutral-900/90` (#171717) + borda, sem barra de progresso | `src/components/EmpirePlay/MusicPlayer.tsx` | não |
| 6 | Mini player: conteúdo | capa 38 raio 8; título 13/700 com **equalizador animado verde**; artista 11,5 `#94a3b8`; botões **⏸ (36, sem fundo)** e **⋯ (opções da faixa)**; tocar no mini abre o player | capa 48 raio 18; título 12/700; artista 11/500; **▶ verde 40 px**, **próxima**, **expandir**, **fechar (×)** | `MusicPlayer.tsx` | **sim**: próxima, expandir e fechar existem hoje e não aparecem no protótipo. Lugar proposto: expandir = tocar no mini (como no protótipo); próxima e fechar = itens no ⋯ do mini (ou manter "próxima" como 3º ícone) |
| 7 | Distância mini × barra | mini termina 6 px acima da barra | 10 px | `MusicPlayer.tsx` (`bottom-20`) | não |

## 3. Folha Criar (casca)

![Criar protótipo](../capturas/visual/criar-prototipo.png) ![Criar Beta](../capturas/visual/criar-beta.png)
![Criar › Mais opções protótipo](../capturas/visual/criar-mais-prototipo.png) ![Criar › Mais opções Beta](../capturas/visual/criar-mais-beta.png)

| # | O que | Protótipo | Beta hoje | Arquivo | Risco de perder função? |
|---|---|---|---|---|---|
| 1 | Atalhos principais (6) | cartões 107×**87**, `#1e293b`, raio **16**, padding 14×6, **ícone roxo 24 px** em cima + rótulo 12,5 / 700 | cartões 107×**56**, `bg-muted`, raio 22, **sem ícone**, rótulo 12 / 600 | `src/components/CascaBeta/FolhaCriar.tsx` (+ ícones por item em `ITENS_CRIAR`, `src/lib/beta/casca.ts`) | não |
| 2 | Rótulos | "Post **no** Social", "Faixa **de** álbum", "Notícia **(News)**" | "Post Social", "Faixa álbum", "Notícia" | `src/lib/beta/casca.ts` (`ITENS_CRIAR`) | não (a regra de "texto inteiro" continua valendo: os rótulos do protótipo quebram em 2 linhas dentro do cartão, sem "…") |
| 3 | Fundo e cantos da folha | `#0f172a` (surface), raio 24 em cima, padding 10/16/28, **alça** 38×5 `white/8` | `#020618` (fundo do app), raio 28, borda em cima, padding 12/16/16, **sem alça** | `src/components/Beta/Folha.tsx` | não |
| 4 | Fundo escurecido | preto 45 %, sem blur | preto 70 % + `backdrop-blur-sm` | `Folha.tsx` | não |
| 5 | Título e ✕ | "Criar" **18 / 700**; ✕ 40×40 `#1e293b`, glifo 15 / 700 | "Criar" 16 / 700; ✕ 40×40 `bg-muted`, ícone `X` 20 | `Folha.tsx` | não |
| 6 | "Editar meus lançamentos" | cartão 338×**62**, `#1e293b`, raio 16, **ícone lápis roxo 20**, título 14/700 + **subtítulo** "Capa, letra, tracklist, encarte, pre-saves" 12 `#94a3b8`, chevron | linha 338×40, `bg-muted/60`, raio 18, lápis 16 branco, texto 14 / 400, sem subtítulo | `FolhaCriar.tsx` | não |
| 7 | "Mais opções (10)" | **sem caixa**: texto 13,5 / 800 + "(10)" em `#94a3b8`, chevron à direita que gira 90°; vira "Menos opções" quando aberto | caixa com borda, raio 18, 14 / 600, chevron para baixo que gira 180°; rótulo não muda | `FolhaCriar.tsx`, `rotuloMaisOpcoes` em `casca-telas.ts` | não |
| 8 | Itens de "Mais opções" | 2 colunas, 166×44, **`#0f172a`**, raio **12**, **ícone 18 `#94a3b8`** + texto 13 / 700 | 2 colunas, 165×44, `bg-muted/60`, raio 18, sem ícone, 14 / 400 | `FolhaCriar.tsx` | não |
| 9 | Itens só de admin | separados sob o subtítulo **"SÓ ADMIN"** (11 / 800, caixa alta, `+0.06em`), 3 itens: Banners, Grade da TV, **Painel do catálogo** | misturados no fim da lista (12 itens), sem subtítulo; **sem "Painel do catálogo"** | `FolhaCriar.tsx`, `ITENS_CRIAR.mais` | não (Painel do catálogo é item a mais do protótipo; ver se o destino existe antes de criar) |
| 10 | Novo álbum / Pre-save | abrem **sub-folha** dentro do Criar (Registrar novo · Substituir nos Charts · Retroativo; Nova campanha · Minhas campanhas) com "‹ Criar" | vão direto para a tela de gestão | `FolhaCriar.tsx` | não (a sub-folha só escolhe o destino; as telas são as mesmas) |

## 4. Meu Império (página + atalhos)

![Meu Império protótipo](../capturas/visual/meu-imperio-prototipo.png) ![Meu Império Beta](../capturas/visual/meu-imperio-beta.png)
![atalhos protótipo](../capturas/visual/meu-imperio-atalhos-prototipo.png) ![atalhos Beta](../capturas/visual/meu-imperio-atalhos-beta.png)

| # | O que | Protótipo | Beta hoje | Arquivo | Risco de perder função? |
|---|---|---|---|---|---|
| 1 | Como abre | **página empilhada por cima de tudo** (cobre topo e barra de baixo), cabeçalho 58 px com "‹ Início" roxo `#957AF8` 14 / 700 e título "Meu Império" 15 / 800 | rota `/perfil` com o topo e a barra normais; **nenhuma aba marcada** na barra | `src/routes/perfil.tsx`, `CascaBeta.tsx` | não (voltar = tela anterior continua valendo; usar `useHistoryOverlay` se virar camada) |
| 2 | Cabeçalho do jogador | **linha**: avatar 64 (degradê roxo→ciano, anel roxo) + nome 19 / 700 + "@revisor · Jogador" 12,5 muted + botão **"Editar"** 32 alto `#1e293b` à direita | **centrado**: foto 96 + nome 20 / 900→700 CAIXA ALTA + selo "JOGADOR" + botão "EDITAR PERFIL" 11 px caixa alta | `src/routes/perfil.tsx` | não |
| 3 | Cartão de nível | cartão `#0f172a` raio 22: "Nível 7 · Estrela em ascensão" 12,5 / 700, "1.240 / 2.000", barra 6 px roxo→ciano, dica | não aparece no topo do Meu Império (o nível está no Início, no cabeçalho "Olá") | `perfil.tsx` | não (o dado já existe) |
| 4 | Meus artistas | prateleira com círculos 96 px + nome 13 / 700 + "$ 42 mil eCoin" + **"Adicionar"**; link "Gerenciar" roxo | (fica mais abaixo em `/perfil`, formato de hoje) | `perfil.tsx` | não |
| 5 | Grupos de atalhos: estilo | título **18 / 800** em caixa normal; grupo `#0f172a` raio 18; linha 62 alta com **ícone colorido 30×30 raio 8** (cor por item), título 14 / 700 + **subtítulo** 12,5 muted, chevron 18 | título 12 px CAIXA ALTA `tracking .2em`; grupo `white/3` + borda `white/10` raio 22; linha 40 alta só com texto 14 / 700 + chevron 16 | `src/components/CascaBeta/MeuImperioAtalhos.tsx`, `gruposMeuImperio` em `src/lib/beta/casca-telas.ts` (falta ícone, cor e subtítulo por item) | não |
| 6 | Ordem dos grupos | Meus artistas · **Economia** · **Estúdio** · Biblioteca · Premiações e festivais · Aparência · Admin · App | **Estúdio** · **Economia** · Premiações e festivais · Biblioteca · Admin · App | `casca-telas.ts` | não |
| 7 | Itens que só o Beta tem | — | Biblioteca › **Artistas** e **Discografia**; App › **Guia de Sobrevivência** e **Onde ficou cada coisa**; Admin › **Beta test (reportes e chave)** | `casca-telas.ts` | **sim**: manter os 5 (ver lista final) |
| 8 | Itens que só o protótipo tem | Economia › "Como ganhar prestígio"; Estúdio › "Performance Award"; Biblioteca › "Salvos"; App › "Notificações", "Como usar (tutorial)", "Beta test"; Aparência (Escuro/Claro/Sistema); Admin › "Entrar como usuário", "Banners do Catálogo", "Painel do catálogo", "Metacritic: atualizar agora" | — | `casca-telas.ts` | não (itens novos; cada um precisa de destino real antes de entrar) |

## 5. Início › Para você (+ fileira do Início, faixa Ao vivo, cronômetro, banners)

![Para você protótipo](../capturas/visual/inicio-para-voce-prototipo.png) ![Para você Beta](../capturas/visual/inicio-para-voce-beta.png)
![Para você (rolado) protótipo](../capturas/visual/inicio-para-voce-2-prototipo.png) ![Para você (rolado) Beta](../capturas/visual/inicio-para-voce-2-beta.png)

| # | O que | Protótipo | Beta hoje | Arquivo | Risco de perder função? |
|---|---|---|---|---|---|
| 1 | Títulos de seção | 18 / 800, caixa normal, `-0.02em`, link roxo à direita ("Ver tudo", "Gerenciar", "Charts", "Abrir") 13 / 700 | 12 px CAIXA ALTA `tracking .2em` ("LANÇAMENTOS RECENTES"), link "VER TUDO" 11 px branco | `src/routes/index.tsx` | não |
| 2 | Banners (Spotlight + Pre-save) | **uma prateleira horizontal**: cartões 300×120 raio 18, **texto embaixo da imagem** (título 13 / 700 "Vidro Quebrado · Nova Valente", linha 12 muted "Patrocinado · toque para ver o tópico" / "Pre-save · faltam 4 dias · 2.380 fãs"), gap 12 | **dois carrosséis empilhados**, cartões 338×116 raio 22 com texto **sobre a imagem** (degradê preto) e etiqueta "PATROCINADO"/"PRE-SAVE" 8 px | `src/components/SpotlightBannerCarousel.tsx`, `src/components/PreSaveBannerCarousel.tsx`, `index.tsx` | **verificar**: cada carrossel hoje passa sozinho entre vários banners; numa prateleira única os dois tipos ficam lado a lado — manter todos os banners ativos e o toque que abre o tópico/pre-save |
| 3 | Ordem dos blocos | fileira · **"Olá, Revisor"** · banners · Ao vivo · cronômetro · Pra fazer hoje · Meus artistas · Lançamentos recentes · Global 100 #1 · Top por plataforma · Próximos eventos · ticker · No Social agora · Da Imprensa | fileira · banners · Ao vivo · cronômetro · **cabeçalho "Olá" (avatar + nível)** · ticker · Lançamentos recentes · Próximos eventos · Últimas publicações · Revistas & Entrevistas · Global 100 #1 · Top por plataforma | `index.tsx` (ordem configurável por `homeFlags`) | não |
| 4 | Fileira "Para você · Empire TV · Turnês · Premiações" | **rola junto com a tela** (y=76); chips 37 alto, 13 / 700, padding 8×14, fundo `#0f172a` **sem borda**, texto inativo **branco** `#f8fafc`, ativo `#f8fafc` com texto `#020617`; gap 8 | **fixa** abaixo do topo (faixa de 48 px com fundo `background/85` + borda); pílulas 40 alto, 14 / 700, padding 0×16, fundo `white/3` + **borda `white/10`**, texto inativo **cinza** `#90a1b9`, ativo `#e2e8f0` | `src/components/CascaBeta/FileiraInicio.tsx`, `CascaBeta.tsx` (faixa fixa), `ALTURA_FILEIRA_INICIO` e `variaveisDaCasca` em `casca-telas.ts` | **verificar**: as telas `fixed` (sala da TV, Charts) contam com a fileira fixa (`--casca-topo`); se ela passar a rolar, a TV precisa recalcular o topo |
| 5 | Seta da fileira | faixa 56 px com degradê do fundo; círculo 32 `#1e293b` com sombra `0 2px 8px rgba(0,0,0,.3)` | faixa 56 px; círculo 32 `black/60` + borda `white/10` + blur | `src/components/ScrollRow.tsx` | não |
| 6 | Cabeçalho "Olá" | só o texto "Olá, Revisor" 15 / 800, **acima** dos banners | avatar 48 + "Olá, Revisor" 16 / 700 + "EMPIRE HUB" 11 px caixa alta + **selo de nível** (Nv N + nome) | `index.tsx` | **sim**: o selo de nível/prestígio é função de hoje. Lugar proposto: cartão de nível do Meu Império (já desenhado no protótipo) e, se quiser, ao lado do "Olá" em texto pequeno |
| 7 | Faixa Ao vivo | cartão `#0f172a` raio **12**, 48 alto, padding 8/8/8/12; ponto 8 `#ef4444` pulsando; "**Ao vivo:** Red Carpet do VMA · 1,2 mil" 13 px (rótulo 700, contagem muted); **botão "Entrar"** pílula roxa `#957AF8` 32 alto, texto `#0b0620` 12 / 800 | cartão **vermelho** (`red-500/10` + borda `red-500/30`), raio 22, 44 alto; selo "AO VIVO" 10 px vermelho; título 14 / 700; "· 1.200 assistindo" 12 muted; "Entrar" só texto 12 / 900 cinza-claro | `src/components/Beta/FaixaAoVivo.tsx` | não (o link inteiro leva a /tv; manter a linha toda clicável além do botão) |
| 8 | Cronômetro da semana | **cartão** `#0f172a` raio 12, 34 alto, padding 8×12; ícone de relógio 16 `#94a3b8`; "Semana 25/11 – 01/12" 12,5 / 600 muted à esquerda; "**fecha em 2d 04h 35min**" 12,5 / 900 branco à direita (vermelho `--p-down` nas últimas 24 h) | **texto solto** 12 px muted "⏱ Semana … · fecha em …" (emoji), sem cartão; só o tempo fica vermelho quando urgente | `src/components/Beta/CronometroSemana.tsx` | não |
| 9 | Blocos que só o protótipo tem | "Pra fazer hoje" (grupo com anel colorido 34 px + título/subtítulo + chevron), "Meus artistas" (círculos 96), "No Social agora", "Da Imprensa", sininho "Lembrar" em Próximos eventos | — | `index.tsx` | não (são itens novos da spec 5.2; dependem de dados próprios) |
| 10 | Blocos que só o Beta tem | — | "Últimas publicações" (vazio sem dados), "Revistas & Entrevistas" (o protótipo chama "Da Imprensa") | `index.tsx` | não (mesma função, outro nome/estilo) |
| 11 | Próximos eventos | grupo `#0f172a` raio 18; ícone 30 `#1e293b`; título 14 / 700 + "Empire TV · hoje 20:00"; **sininho 36** com borda | cartões soltos `white/5` raio 18 com borda, título 11 px CAIXA ALTA, data e hora 10 px à direita | `index.tsx` | não |
| 12 | Ticker de atividade | uma linha `#0f172a` raio 10, 12,5 muted, "🔔 Bia Kalli comentou…", perto do fim | `ActivityTicker` logo abaixo do cabeçalho | `src/components/ActivityTicker.tsx`, `index.tsx` | não |

## 6. Início › Empire TV **[decisão]**

![Empire TV protótipo](../capturas/visual/inicio-empire-tv-prototipo.png) ![Empire TV Beta](../capturas/visual/inicio-empire-tv-beta.png)

| # | O que | Protótipo | Beta hoje | Arquivo | Risco de perder função? |
|---|---|---|---|---|---|
| 1 | Estrutura | rolagem única: **cartão grande do programa** + "Grade de hoje" + "Arquivo" | tela de hoje: **trilho lateral de 56 px** (☰, Início, Grade, Arquivo, canais ao vivo) + conteúdo da seção escolhida | `src/routes/tv.tsx` | **sim**: as seções Grade/Arquivo e os canais ao vivo do trilho precisam continuar. Lugar proposto: Grade de hoje e Arquivo como blocos da mesma rolagem; canais ao vivo como prateleira "No ar agora" |
| 2 | Cartão do programa | 338×200, raio 24, degradê `#f43f5e → #4c1d95 → #0b1024`; selo "AO VIVO · EMPIRE TV" `#dc2626` 10,5 / 800; setas ‹ › 30 px `black/35`; título 22 / 900 (render 700); "1,2 mil assistindo · chat aberto" 12,5; botões **"Entrar na sala"** roxo (40, 13,5 / 800) e **"Grade de hoje"** `white/18` | fundo de tela inteira com degradê; selo "AO VIVO" `red-500/20`; **título 36 px** / 700; data/hora 12 muted; botão **"Assistir agora"** `#e2e8f0` raio 12, 44 alto | `tv.tsx` | não |
| 3 | Grade de hoje | grupo `#0f172a` raio 18; hora 13 / 900 à esquerda (44 px); título 14 / 700 + "Em 1h 10min"; selo "AO VIVO" ou **sininho 36** | seção "Grade" separada (trilho), formato de hoje | `tv.tsx` | não (sininho "Lembrar" é novo — spec 6.16) |
| 4 | Fileiras "No ar agora / Em breve / Já passou" | só "Arquivo" (prateleira 230×130) | três fileiras de cartões 256×144 | `tv.tsx` | **sim**: "Em breve" e "Já passou" não têm lugar no protótipo. Lugar proposto: "Em breve" = a própria Grade de hoje; "Já passou" = Arquivo |

## 7. Início › Turnês **[decisão]**

![Turnês protótipo](../capturas/visual/inicio-turnes-prototipo.png) ![Turnês Beta](../capturas/visual/inicio-turnes-beta.png)

(Beta sem fixture de turnês: aparece o estado de erro da lista; a estrutura vale.)

| # | O que | Protótipo | Beta hoje | Arquivo | Risco de perder função? |
|---|---|---|---|---|---|
| 1 | Estrutura | rolagem única: **Minha turnê** (cartão) · Em andamento · Finalizadas · botão "Nova turnê" · Mais rentáveis | cabeçalho "Empire Tours" (ícone 40 + título 24 / 700) + **segmento** Central / Finalizados / Mais rentáveis (46 alto, raio 22) + Central de notícias + Turnês em andamento | `src/routes/tours.index.tsx` | **sim**: "Central de notícias" e "Suas próximas missões" não aparecem no protótipo. Lugar proposto: missões dentro do cartão "Minha turnê" (já tem "Fazer a ação do dia"); notícias como bloco "Notícias das turnês" depois de Em andamento |
| 2 | Cabeçalho da tela | nenhum (a fileira já diz "Turnês") | ícone + "Empire Tours" + subtítulo | `tours.index.tsx` | não |
| 3 | Cartão "Minha turnê" | `#0f172a` raio 22, padding 14; nome 16 / 700; selo "EM ANDAMENTO" `#047857`; barra 6 px roxo→ciano; "Arrecadado $ 4,8 mi"; botão roxo "Fazer a ação do dia" | não existe nesse formato | `tours.index.tsx` | não |
| 4 | Linhas de turnê | capa 48 raio 8, título 14 / 700, "Kai Moreau · 8 de 18 shows", chevron | cartões do formato de hoje | `tours.index.tsx` | não |
| 5 | Títulos de seção | 18 / 800 | 11 px CAIXA ALTA `neutral-400` | `tours.index.tsx` | não |

## 8. Início › Premiações

![Premiações protótipo](../capturas/visual/inicio-premiacoes-prototipo.png) ![Premiações Beta](../capturas/visual/inicio-premiacoes-beta.png)

(Beta sem fixture de awards: a vitrine aparece vazia.)

| # | O que | Protótipo | Beta hoje | Arquivo | Risco de perder função? |
|---|---|---|---|---|---|
| 1 | "Abertas agora" | título 18 / 800 **fora** da caixa; grupo `#0f172a` raio 18; linhas 62 alto com **anel colorido 34** (ouro/rosa), título com o nome do evento ("Indicar ao VMA 2026") 14 / 700 + **subtítulo com prazo** 11,7 muted + chevron | caixa `white/3` + borda raio 22 com título 12 px CAIXA ALTA **dentro**; 3 botões 44 alto `white/4` + borda raio 18, ícone 16 + texto genérico ("Indicar", "Votação") 14 / 600 | `src/routes/awards.index.tsx` | não (prazo e nome do evento vêm das mesmas checagens dos popups) |
| 2 | Ordem | Abertas agora · **Awards (vitrine)** · Seus prêmios | Abertas agora · **Seus prêmios** · vitrine | `awards.index.tsx` | não |
| 3 | Cabeçalho | nenhum (a fileira já diz "Premiações"); "Awards" é título de seção 18 / 800 com "Ver todos" roxo e descrição 12,5 muted | botão **voltar ‹** 32×36 + "AWARDS" 18 px CAIXA ALTA com troféu + descrição 11 px | `awards.index.tsx` | **verificar**: o ‹ volta para a tela anterior; dentro do Início não é necessário (voltar do celular cobre) |
| 4 | Vitrine | grade 2 colunas, pôster 163×204 (4:5), raio 24, borda `white/10`, nome 14 / 900 caixa alta sobre a foto | grade 2 colunas de hoje (spec: "sem mudar o visual") | `awards.index.tsx` | não **[decisão]** |
| 5 | Seus prêmios | grupo com ícone 30 cinza + "Registrar prêmios já ganhos" + "Retroativo" | caixa com 1 link "Prêmios já ganhos" | `awards.index.tsx` | não |

## 9. Charts › topo da tela e Ao vivo

![Ao vivo protótipo](../capturas/visual/charts-ao-vivo-prototipo.png) ![Ao vivo Beta](../capturas/visual/charts-ao-vivo-beta.png)

| # | O que | Protótipo | Beta hoje | Arquivo | Risco de perder função? |
|---|---|---|---|---|---|
| 1 | Topo do Charts | **título "Charts" 30 / 700** + botão **"Meu Ponto"** (34 alto, `#1e293b`, ícone alvo) + cronômetro em cartão + fileira de abas — **tudo rola junto** | **barra de abas fixa** de 49 px (fundo `background/80` + blur + linha de brilho roxa embaixo); sem título; sem "Meu Ponto"; cronômetro em texto solto | `src/routes/charts.tsx` (`ChartsTabBar`, layout `fixed`), `CronometroSemana.tsx` | não ("Meu Ponto" é atalho a mais; Ponto já existe em Meu Império) |
| 2 | Abas | chips 37 alto, 13 / 700, padding 8×14, **sem ícone**, fundo `#0f172a` sem borda, ativo `#f8fafc`/`#020617` | pílulas 36 alto, 12 / 700, **com ícone colorido** (rádio vermelho, chama, globo…), vidro `white/4` + borda, **ativo com degradê `primary → fuchsia`, brilho e `scale(1.04)`** | `charts.tsx` (`chartsPillClass`, `ChartsPillActiveBg`) | não |
| 3 | Rótulos das abas | "Paradas", "Spotify" | "Paradas Oficiais", "Spotify Global" | `charts.tsx` (`CATEGORIES`) | não (o nome longo continua no cabeçalho do chart) |
| 4 | Fundo | liso `#020617` | bolhas coloridas desfocadas (`ChartsBubbleBackdrop`) | `charts.tsx` | não |
| 5 | Títulos em Fjalla/Poppins | Geist **700, caixa normal, `-0.02em`** ("Top 100 Spotify ao vivo", "Charts globais ao vivo" 20 px) | Geist **400 CAIXA ALTA** ("TOP 50 ESPANHA" 31 px, "TOP 100 SPOTIFY GLOBAL" 17 px) | `src/styles.css` (regra Beta de Fjalla/Poppins: falta `text-transform:none; font-weight:700; letter-spacing:-.02em`), `src/components/EmpirePlay/PlaylistsInicio.tsx` | não |
| 6 | Linha de apoio | "Atualiza a cada 30 s · …" 13 muted antes do destaque | "ao vivo" 11 px à direita do título da seção | `PlaylistsInicio.tsx` / `AoVivoBeta.tsx` | não |
| 7 | Destaque "Mais quente agora" | 338×**200**, raio 24, degradê roxo/ciano; **selo vermelho preenchido** "MAIS QUENTE AGORA" 10,5 / 800; título 24 / 700; texto 12,5; o cartão todo é o botão | 338×**252**, raio 26, fundo escuro com capa; selo = ponto vermelho + texto 10 px `+0.14em`; título 31 px; texto 13 / 600; **botão branco "OUVIR PLAYLIST"** | `PlaylistsInicio.tsx` | **sim**: "Ouvir playlist" toca direto. Lugar proposto: manter como botão ▶ redondo dentro do cartão (o protótipo usa `.cv .play` 34 px em capas) |
| 8 | Cartões das playlists | capa 140×140 raio 18 com degradê e título dentro (17 / 700); **título 13 / 700 embaixo** + selo "ao vivo" 9 px | capa 136×136 raio 22 escura com borda, título caixa alta 17 / 400 dentro, selo "AO VIVO" `black/60`; embaixo só "Ao vivo · atualiza a cada 30 s" 11 muted | `PlaylistsInicio.tsx` | não |
| 9 | Top 50 por país | segmento Spotify/Apple Music/YouTube (`.seg`: fundo `#0f172a` raio 12, ativo `#1e293b` raio 9 com sombra) | pílulas | `PlaylistsInicio.tsx` | não |

## 10. Charts › Global 100

![Global 100 protótipo](../capturas/visual/charts-global-100-prototipo.png) ![Global 100 Beta](../capturas/visual/charts-global-100-beta.png)

| # | O que | Protótipo | Beta hoje | Arquivo | Risco de perder função? |
|---|---|---|---|---|---|
| 1 | Linhas do chart | **sem cartão**: linha 370×68 (padding 10×16, gap 12), sem fundo/borda | **cartão por linha** 338×76, `bg-card/40`, borda, raio 22, `shadow-sm`, espaço 6 entre cartões | `src/components/Beta/Charts/LinhaChartBeta.tsx`, `ChartsListaBeta.tsx` (`space-y-1.5`) | não |
| 2 | Posição e movimento | posição 17 / 700 (coluna 26); **#1 = coroa ♛ dourada** `#f5c542` com brilho; **movimento ao lado** em coluna de 34: "▲2" `#34d399`, "▼1" `#f87171`, "=" muted, "NEW" roxo, 11 / 800 **com o número** | posição 16 / 700 (coluna 32); movimento **embaixo** da posição, 9 / 700, **só a seta** (▲/▼/=/NEW), sem quantas posições | `LinhaChartBeta.tsx`, `src/lib/beta/charts.ts` (`camposDaLinha` precisa do delta numérico) | não |
| 3 | Valor | **no subtítulo**: "Nova Valente · 9,8 mi" (12,5 muted) | **coluna à direita** 12 / 900 ("222.483.293") + total 10 px roxo; rótulo "PTS SEMANA · TOTAL" 9 px em cima da lista | `LinhaChartBeta.tsx`, `ChartsListaBeta.tsx` | **sim**: o **total acumulado** e o rótulo da unidade (PTS/VIEWS/UNIDADES) não aparecem no protótipo. Lugar proposto: "artista · 222,5 mi · total 598 mi" no subtítulo, ou no ⋯ / ao tocar segurando |
| 4 | Capa | 48×48 raio 8 | 44×44 raio 18 | `LinhaChartBeta.tsx` | não |
| 5 | Título da faixa | 14 / 700, **1 linha com "…"**; equalizador verde quando toca | 14 / 600, até 2 linhas; verde quando toca | `LinhaChartBeta.tsx` | não (regra "palavra não parte" continua) |
| 6 | Botão ⋯ | 24×30, ícone `#94a3b8` | 40×40 | `LinhaChartBeta.tsx` | **sim, acessibilidade**: manter alvo ≥ 40 px (desenho menor dentro) |
| 7 | Cabeçalho do chart | capa **104** raio 18; sobretítulo **"CHART"** 11,5 / 800 `+0.06em` muted; nome 26 / 700; "Atualiza toda quinta" 12,5 | capa **96** raio 12 com sombra 2xl; sem sobretítulo; nome 24 / 700; "Atualiza toda quinta" 12 | `src/components/Beta/Charts/CabecalhoChart.tsx` | não |
| 8 | Tocar / Aleatório | grade **2 colunas iguais** (165 cada), 40 alto, 13,5 / 800; Tocar `#10b981` texto `#03140d`; Aleatório `#1e293b` | botões do tamanho do texto (100 e 127), 14 / 700; Tocar `emerald-500` texto preto; Aleatório `white/5` + borda | `CabecalhoChart.tsx` | não |
| 9 | Semana e estilo | **dois botões-menu** "🌐 Semana 47 ▾" e "♪ Estilo ▾" (40 alto, `#1e293b`) + **busca na mesma linha** (fundo `#0f172a`, raio 12, sem borda) | **duas fileiras de pílulas** (datas 32 alto; estilos 32 alto, "Todos os estilos") + **busca em linha própria** (raio total, borda, `bg-muted/60`) | `ChartsListaBeta.tsx` (`PilulaBeta`, `BuscaBeta`) | não (mesmos filtros; só viram menu) |

## 11. Charts › Paradas

![Paradas protótipo](../capturas/visual/charts-paradas-prototipo.png) ![Paradas Beta](../capturas/visual/charts-paradas-beta.png)

| # | O que | Protótipo | Beta hoje | Arquivo | Risco de perder função? |
|---|---|---|---|---|---|
| 1 | Escolha do país | **fileira de chips de país** (Brasil, Estados Unidos, Reino Unido…) logo abaixo de Tocar/Aleatório | fileira de pílulas "PARADA" **depois** da busca, com rótulo 10 px e descrição da parada | `src/components/Beta/Charts/ChartsPaisBeta.tsx` | não (manter a descrição da parada embaixo da fileira) |
| 2 | Semana | botão-menu "Semana 47 ▾" ao lado da busca | fileira de pílulas de data | `ChartsPaisBeta.tsx` | não |
| 3 | Linhas, cabeçalho, botões | iguais ao Global 100 (itens 10.1–10.8) | iguais ao Global 100 do Beta | `LinhaChartBeta.tsx`, `CabecalhoChart.tsx` | ver 10.3 e 10.6 |
| 4 | Nome | "Paradas" | "Paradas Oficiais" | `charts.tsx` | não |

## 12. Charts › Spotify (Global, Por país, Artistas do mês)

![Spotify protótipo](../capturas/visual/charts-spotify-global-prototipo.png) ![Spotify Beta](../capturas/visual/charts-spotify-global-beta.png)
![Por país protótipo](../capturas/visual/charts-spotify-pais-prototipo.png) ![Por país Beta](../capturas/visual/charts-spotify-pais-beta.png)
![Artistas do mês protótipo](../capturas/visual/charts-spotify-mes-prototipo.png) ![Artistas do mês Beta](../capturas/visual/charts-spotify-mes-beta.png)

| # | O que | Protótipo | Beta hoje | Arquivo | Risco de perder função? |
|---|---|---|---|---|---|
| 1 | Lugar de Global / Por país / Artistas do mês | **depois** do cabeçalho e de Tocar/Aleatório | **antes** do cabeçalho (logo abaixo do cronômetro) | `src/routes/charts.tsx` (`ChartsCategoryView`, ramo Beta) | não |
| 2 | Estilo desses chips | `.chip` 37 alto, 13 / 700, `#0f172a`, ativo branco | `PilulaBeta` 32 alto, 12 / 600, `bg-muted`, ativo `#e2e8f0` | `ChartsListaBeta.tsx` (`PilulaBeta`) | não |
| 3 | Artistas do mês | botões-menu "2026 ▾" e "Novembro ▾"; **cartão "Artista do mês"** (degradê, selo, nome 22, texto); **lista numerada** de artistas (círculo 48, nome 14 / 700, "42 mi · Spotify", chevron) que abre os números do artista | tela de hoje: pílulas de ano e mês (com o degradê/brilho antigo), **select "Selecionar artista"** e depois os números | `charts.tsx` (`ChartsMonthlyView`, ainda sem versão Beta) | **sim**: o editorial do mês e os números por artista existem hoje; no protótipo viram cartão + lista. Garantir que tocar num artista da lista mostre os mesmos números do select |
| 4 | Por país | chips de país (como Paradas) | busca "País, artista ou música…" + **select "Todos os países"** (opção "todos" mistura países) | `ChartsPaisBeta.tsx` | **sim**: "Todos os países" (ver todos juntos) não tem chip no protótipo. Lugar proposto: chip "Todos" no começo da fileira |
| 5 | Linhas | ver Global 100 | ver Global 100; em Por país o subtítulo leva "artista · país" | `LinhaChartBeta.tsx` | não |

## 13. Charts › Álbuns

![Álbuns protótipo](../capturas/visual/charts-albuns-prototipo.png) ![Álbuns Beta](../capturas/visual/charts-albuns-beta.png)

| # | O que | Protótipo | Beta hoje | Arquivo | Risco de perder função? |
|---|---|---|---|---|---|
| 1 | Tocar / Aleatório | **aparecem** (iguais aos outros charts) | **não aparecem** (`semBotoes` em Álbuns) | `CabecalhoChart.tsx`, `ChartsListaBeta.tsx` | não (o Beta tirou de propósito porque álbum não toca na lista; decidir se o protótipo vale aqui) |
| 2 | Toque na linha | abre a página do álbum | abre o álbum no Fórum (mesmo efeito) | `ChartsListaBeta.tsx` | não |
| 3 | Semana / Estilo / busca, linhas | iguais ao Global 100 | iguais ao Global 100 do Beta | — | ver 10.3 |

## 14. Charts › menu ⋯ da linha

![⋯ protótipo](../capturas/visual/charts-menu-prototipo.png) ![⋯ Beta](../capturas/visual/charts-menu-beta.png)

| # | O que | Protótipo | Beta hoje | Arquivo | Risco de perder função? |
|---|---|---|---|---|---|
| 1 | Folha | fundo `#0f172a`, raio 24, padding 10/16/28, alça 38×5 `white/8`; scrim preto 45 % | fundo `#020618`, raio 28, borda em cima, alça 40×4 `#90a1b9` a 40 %; scrim preto 70 % + blur | `src/components/ActionSheet.tsx` | não |
| 2 | Grupo de itens | **mesma cor da folha** (`#0f172a`), raio 18, sem borda, divisórias `white/8` | `bg-muted/40` + borda, raio 22 | `ActionSheet.tsx` | não |
| 3 | Item | 54 alto, padding 12×14; ícone em **quadrado 30×30 raio 8** `#1e293b`, glifo 17; texto 14 / 700 | 53 alto, padding 8×12; ícone em **36×36 raio 18** `bg-muted`, glifo 18; texto 14 / 700 | `ActionSheet.tsx` | não |
| 4 | Itens | Adicionar à playlist · **Salvar nos Salvos** · Abrir discussão no Fórum · Compartilhar · **Reportar conteúdo errado** | Adicionar à playlist · Abrir no Fórum · Compartilhar | `src/components/Beta/Charts/MenuLinhaChart.tsx` | não (2 itens novos do protótipo) |
| 5 | Cancelar | botão 40 alto, `#1e293b`, raio 999, 13,5 / 800 | 44 alto, `bg-muted`, raio 22, 14 / 700 | `ActionSheet.tsx` | não |

## 15. Charts › Compartilhar (Feed e Stories)

![Compartilhar protótipo](../capturas/visual/charts-compartilhar-prototipo.png) ![Compartilhar Beta](../capturas/visual/charts-compartilhar-beta.png)
![Stories protótipo](../capturas/visual/charts-compartilhar-stories-prototipo.png) ![Stories Beta](../capturas/visual/charts-compartilhar-stories-beta.png)

| # | O que | Protótipo | Beta hoje | Arquivo | Risco de perder função? |
|---|---|---|---|---|---|
| 1 | Desenho do cartão | arte **grande em cima** (280×216, raio 12) com nome do álbum; no topo **"♛ EMPIRE CHARTS"** em pílula `black/45` e **nome do chart em pílula roxa** `#957AF8`; **selo de movimento** ("Nº 1" ouro, "Estreia" verde, "Subiu N" azul, contorno 1,5 px); "MÚSICA" / "ARTISTA" 9 px + nomes 17 / 900 caixa alta; **número da posição 64 px com degradê** `#c4b5fd → #957AF8 → #7c3aed` à direita; rodapé "Semana de 27/11/2026 · empirehub" com divisória | capa **pequena centrada**; "EMPIRE CHARTS" + nome do chart em texto pequeno no topo; "Nº 1" grande à esquerda; nome e artista caixa alta; data no rodapé | `src/lib/beta/cartaoChart.ts` (desenho no canvas, 1080×1350 e 1080×1920) | não (mesmos dados; só o desenho) |
| 2 | Escolha Feed / Stories | **segmento** de 2 metades (`.seg`: fundo `#0f172a` raio 12, ativo `#1e293b` raio 9 com sombra), 13 / 700 | duas `PilulaBeta` 32 alto | `src/components/Beta/Charts/FolhaCompartilhar.tsx` | não |
| 3 | Texto de ajuda | "Capa, chart, posição e título vêm do próprio chart desta semana. Você escolhe o perfil…" 12,5 muted | não tem | `FolhaCompartilhar.tsx` | não |
| 4 | Botões | **"Postar no Feed" roxo** `#957AF8` + "Baixar imagem" lado a lado (40 alto); **"Copiar link" largura total** embaixo | **"Postar no Feed" largura total** `#e2e8f0` (44 alto); "Baixar imagem" + "Copiar link" lado a lado | `FolhaCompartilhar.tsx` | não |
| 5 | Prévia | cartão desenhado em HTML (300×375 no Feed; 240×427 no Stories) com sombra `0 14px 40px rgba(0,0,0,.45)` | imagem gerada 256×320, raio 22, fundo `bg-muted` | `FolhaCompartilhar.tsx` | não (a imagem gerada é a que vai pro post: manter a prévia vinda do canvas) |
| 6 | Folha | ver menu ⋯ (fundo, raio, alça, scrim); título 18 / 700 | `Folha.tsx` (16 / 700, sem alça) | `src/components/Beta/Folha.tsx` | não |

---

## As 10 diferenças de maior impacto

1. **Roxo da marca quase não aparece no Beta**: o protótipo usa `#957AF8` em toda ação principal (Entrar, Postar, links de seção, ícones do Criar, pontinho da aba); o Beta usa `primary` = cinza-claro `#e2e8f0`.
2. **Barra de baixo**: barra encostada de 74 px com aba ativa marcada por cor + brilho + pontinho, contra pílula flutuante com aba preenchida.
3. **Títulos de seção**: 18 px / 800 em caixa normal, contra 12 px CAIXA ALTA espaçada.
4. **Superfícies**: cartões e grupos opacos `#0f172a` sem borda, contra vidro `white/3–5` com borda `white/10`.
5. **Linhas dos charts**: lista corrida sem cartão, coroa no #1, movimento com número ao lado, valor no subtítulo; contra cartão por linha, seta embaixo da posição e coluna de valor.
6. **Topo do Charts**: título "Charts" + Meu Ponto + cronômetro em cartão + chips simples que rolam juntos; contra barra fixa de pílulas com ícone e degradê com brilho, sobre fundo de bolhas.
7. **Folhas (Criar, ⋯, Compartilhar)**: fundo `#0f172a`, raio 24, alça, scrim 45 %; contra fundo da página, raio 28, sem alça, scrim 70 % com blur. No Criar, cartões com ícone roxo e 87 px de altura.
8. **Fileira do Início**: chips que rolam com a tela (sem borda, texto branco) contra faixa fixa de 48 px com pílulas de borda e texto cinza.
9. **Fjalla/Poppins no Beta**: continuam em caixa alta e peso 400 (só trocaram de família); no protótipo viram Geist 700 em caixa normal.
10. **Faixa Ao vivo e cronômetro**: cartão neutro com botão roxo "Entrar" e cronômetro em cartão com relógio; contra faixa vermelha e texto solto com emoji.

## Funções que precisam de lugar no visual do protótipo

- **Alvos de toque de 40 px** no topo (lupa, Criar, sino, foto, selo BETA) e no ⋯ das linhas: manter a área de 40 px com o desenho menor do protótipo dentro.
- **Mini player: próxima faixa, expandir e fechar** (`MusicPlayer.tsx`): expandir = tocar no mini; próxima e fechar no ⋯ do mini (ou "próxima" como ícone ao lado do ⏸).
- **Contador de notificações não lidas** (`NotificationBell`): bolinha do protótipo com o número quando houver.
- **Selo de nível/prestígio do "Olá"** (Início): cartão de nível do Meu Império (já desenhado) e texto pequeno ao lado do "Olá".
- **Banners: todos os Spotlight e Pre-save ativos** e o toque que abre o tópico/campanha, na prateleira única do protótipo.
- **Meu Império: Artistas, Discografia, Guia de Sobrevivência, Onde ficou cada coisa e Beta test (reportes e chave, admin)**: entram nos grupos do protótipo (Biblioteca, App, Admin) com ícone e subtítulo.
- **Charts: total acumulado e unidade do valor** (PTS/VIEWS/UNIDADES): no subtítulo da linha ("artista · semana · total").
- **Charts › Por país: "Todos os países"**: chip "Todos" no começo da fileira de países.
- **Charts › Paradas: descrição da parada** embaixo da fileira de países.
- **Charts › Artistas do mês: números por artista** (hoje no select): a lista do protótipo abre os mesmos números.
- **Ao vivo: "Ouvir playlist"** do destaque: botão ▶ redondo no cartão.
- **Compartilhar: prévia gerada no canvas** (é a imagem que vai para o post): o novo desenho vai para `cartaoChart.ts`, não para HTML.
- **Empire TV [decisão]: seções Grade, Arquivo, Em breve, Já passou e canais ao vivo do trilho** viram blocos da rolagem única (Grade de hoje, Arquivo, No ar agora).
- **Turnês [decisão]: Central de notícias, Suas próximas missões, Finalizados e Mais rentáveis** viram blocos da rolagem única (missões no cartão "Minha turnê", notícias como bloco próprio).
- **Telas `fixed` que dependem da fileira fixa** (sala da TV, Charts, `--casca-topo`): se a fileira do Início passar a rolar com a tela, recalcular o topo dessas telas.
