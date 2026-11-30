# Fase V — Visual do protótipo no Beta (plano de implementação)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a versão Beta fica com a aparência do protótipo aprovado (v41) em tudo o que já foi construído (casca, Início, Charts), sem perder nenhuma função da versão de hoje.

**Architecture:** só aparência e posição, só no Beta. Mudanças em componentes que só o Beta usa (`src/components/CascaBeta/*`, `src/components/Beta/*`) ou, em telas compartilhadas, em ramos `beta ? <novo> : <igual a hoje>` / regras CSS sob `html[data-versao="beta"]`. A régua é o levantamento `docs/superpowers/specs/2026-11-30-visual-prototipo-x-beta.md` (valores medidos no DOM do protótipo) e o script de comparação lado a lado.

**Tech Stack:** React, Tailwind v4, CSS em `src/styles.css`, Playwright (`scripts/navegador/*`).

**Spec:** `docs/superpowers/specs/2026-11-30-visual-prototipo-x-beta.md` (valores) + protótipo `docs/superpowers/prototipos/2026-11-25-nova-navegacao.html` (desenho) + `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md` (funções).

## Global Constraints

- **Pedido do usuário (2026-11-30):** "igual ao protótipo aprovado, sem perder nada da versão original no que diz respeito a funções". As linhas **[decisão]** do levantamento (Empire TV, Turnês, vitrine de Awards) seguem o protótipo; cada função de hoje vai para o lugar proposto na seção "Funções que precisam de lugar" do levantamento.
- **Versão anterior intocada:** nenhuma mudança visível quando `html[data-versao]` ≠ `"beta"`. Nada de dados, rotas, API, cálculo de charts, D1 ou planilha.
- **Valores:** usar os números do levantamento (cores hex, tamanhos px, pesos, raios), nunca "parecido". Tokens novos do protótipo entram como variáveis CSS do Beta (`--p-*`), definidas uma vez em `src/styles.css` sob `html[data-versao="beta"]`.
- **Alvos de toque ≥ 40 px** mantidos (desenho menor dentro da área de 40 px).
- CLAUDE.md: botões `min-w-0`, `px-1`+, ícone `shrink-0`, `truncate`; abas em fileira rolável, nunca "…"; voltar = tela anterior; `ScrollRow`/`useHistoryOverlay`/`ActionSheet` (ver `docs/beta-fundacoes.md`). Sala da TV: ler `docs/empire-tv-sala-manual.md` antes de mexer em `tv.tsx`.
- **Pronto = par lado a lado:** cada tarefa termina rodando `node scripts/navegador/visual/comparar.mjs <telas>` e anexando os pares no relatório; a diferença restante tem que estar listada e justificada (só conteúdo de exemplo pode diferir).
- Testes: `bash scripts/rodar-testes-isolados.sh <arquivo>`; `bunx tsc --noEmit -p .` (só o erro antigo de `adminAlbunsD1Controller.ts(175)`); `bun run build`; `node scripts/navegador/beta-casca.mjs` e `beta-charts.mjs` continuam passando (ajustar seletores se o desenho mudou, nunca apagar verificação de função).
- Commits só em `claude/nice-euler-1yslj3`, trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` + `Claude-Session: https://claude.ai/code/session_01P994Cs2esopiEkgGk8KMKs`.

## Cobertura: todas as telas do protótipo (pedido do usuário, 2026-11-30)

"É esse protótipo que eu quero no Beta, exatamente igual, sem faltar nada do que a versão original tem." Toda tela do protótipo tem dono, e cada fase só fecha com o par lado a lado batendo:

| Tela do protótipo | Onde entra |
|---|---|
| Topo, barra de baixo/trilho/lateral, mini player, Criar (+ subfolhas), Meu Império, Notificações | **Fase V** (T2, T3) — subfolhas do Criar e Notificações entram na T3 |
| Início: Para você, Empire TV, Turnês, Premiações | **Fase V** (T4–T7) |
| Charts: todas as abas, ⋯, Compartilhar, Ponto (atalho "Meu Ponto") | **Fase V** (T8, T9) |
| Catálogo (Início, Buscar, Biblioteca), Fórum (lista e tópico), página de lançamento/álbum, artista, editar artista, Meus lançamentos, editar lançamento, Player cheio | **Fase 3**, já no visual do protótipo |
| Social: Feed, Vídeos, Tá na Mídia, Imprensa, Perfis, perfil social, meu perfil social | **Fase 4**, já no visual do protótipo |
| Sala da Empire TV (folha da TV, chat, enquetes) | **Fase 1d**, já no visual do protótipo |
| Tutorial, Uso do app, folhas do Beta | **Fase V** T10 (conferência) — o que faltar vira tarefa ali |
| Modo claro | **Fase 5** |

Regra para as fases 3, 4 e 1d: o plano de cada uma começa pelo levantamento lado a lado daquelas telas (mesmo método e `comparar.mjs`) e usa os tokens/utilitários `--p-*`/`.p-*`.

## Review Focus

1. **Versão anterior** mudando por regra CSS global ou componente compartilhado sem ramo Beta → `beta-casca.mjs` captura a versão anterior antes/depois (T1 cria essa verificação).
2. **Função sumindo** porque o protótipo não a mostra (contador do sino, próxima faixa do mini player, total/unidade nos charts, "Todos os países", Grade/Arquivo/canais da TV, notícias/missões das Turnês) → cada tarefa lista as funções do levantamento que toca e o script verifica que o controle existe e funciona.
3. **Telas `fixed`** (Charts, sala da TV) que dependem de `--casca-topo`/`--casca-baixo` quebrando quando a casca muda de altura → T2 recalcula e verifica.
4. **Texto cortado** em 360 px com os tamanhos novos (chips 13 px, títulos 30 px) → verificação de `scrollWidth ≤ clientWidth` nas fileiras e títulos.
5. **Modo claro** do protótipo não entra nesta fase (fase 5); nada pode depender de `--p-*` fora do escuro.

---

### Task 1: Comparador lado a lado e tokens do protótipo

**Files:**
- Move/Modify: `scripts/navegador/visual/{proto.mjs,beta.mjs,beta-mini.mjs,medir.cjs}` (vieram da pasta temporária; caminhos fixos para `/tmp/...` viram relativos ao repo), Create: `scripts/navegador/visual/comparar.mjs`, `scripts/navegador/visual/fontes/` (Geist e Fjalla woff2 + `fonts.css`, ~1 MB, para o protótipo carregar offline)
- Modify: `src/styles.css`, `scripts/navegador/beta-casca.mjs`

**Interfaces:**
- Produces: `node scripts/navegador/visual/comparar.mjs [tela...]` — gera `docs/superpowers/capturas/visual/<tela>-prototipo.png` e `<tela>-beta.png` a 370×780 (mesmo método do levantamento) e um `comparar-<data>.html` lado a lado na pasta temporária; sem argumento, todas as telas do levantamento.
- Produces (CSS, sob `html[data-versao="beta"]`): `--p-bg #020617`, `--p-surface #0f172a`, `--p-surface2 #1e293b`, `--p-fg #f8fafc`, `--p-muted #94a3b8`, `--p-line rgba(255,255,255,.08)`, `--p-bar rgba(2,6,23,.82)`, `--p-accent #957AF8`, `--p-accent-fg #0b0620`, `--p-pill #f8fafc`, `--p-pill-fg #020617`, `--p-play #10b981`, `--p-play-fg #03140d`, `--p-live #ef4444`, `--p-up #34d399`, `--p-down #f87171`, `--p-gold #f5c542`, `--p-radius 18px`; corpo 14 px / `-0.005em` / 1.45; regra das fontes Fjalla/Poppins no Beta passa a Geist 700, sem caixa alta, `-0.02em`; utilitários `.p-h2` (18/800/-0.02em), `.p-link` (13/700 roxo), `.p-chip` (13/700, 37 alto, 8×14, raio 999, `--p-surface`; ativo `--p-pill`), `.p-btn` (40 alto, 13,5/800, raio 999), `.p-badge` (10,5/800, +0.04em, caixa alta, 3×8), `.p-group` (`--p-surface`, raio 18, linhas 12×14 com divisória `--p-line`), `.p-row` (10×16, gap 12, sem fundo).
- `beta-casca.mjs` ganha verificação: captura `/`, `/charts`, `/social` na versão anterior e compara pixels com uma captura-base gerada no começo da T1 (tolerância 0,5 %); falha se mudar.

- [ ] **Step 1:** gerar a captura-base da versão anterior (antes de mexer no CSS) e escrever a verificação em `beta-casca.mjs`.
- [ ] **Step 2:** ajustar caminhos dos scripts, criar `comparar.mjs`, rodar e conferir que reproduz os pares do levantamento.
- [ ] **Step 3:** tokens e utilitários no `src/styles.css`; rodar `comparar.mjs` (mudança visível só em corpo/fontes) e `beta-casca.mjs` (versão anterior igual).
- [ ] **Step 4:** tsc, build; commit `feat(beta): tokens do protótipo e comparador lado a lado`.

### Task 2: Casca — topo, barra de baixo e mini player (levantamento §1, §2)

**Files:** `src/components/CascaBeta/TopoBeta.tsx`, `NavegacaoBeta.tsx`, `CascaBeta.tsx` (variáveis `--casca-*`), mini player só no Beta (`src/components/EmpirePlay/MusicPlayer.tsx` com ramo Beta ou componente Beta novo), `src/styles.css`.

- Topo 58 px, padding `8 8 0 10`, gap 6, fundo `--p-bar` + `blur(20px) saturate(1.7)`, ícones no tamanho do protótipo dentro de áreas de 40 px; sino com bolinha do protótipo **e o número de não lidas** quando houver.
- Barra de baixo encostada, 74 px (padding 6/6/16), largura total, borda de cima `--p-line`, rótulo 10,73 px/700; aba ativa = ícone roxo com `drop-shadow(0 0 8px rgba(149,122,248,.55))` + pontinho; trilho/barra lateral (tablet/computador) com o mesmo vocabulário.
- Mini player 54 px, 8 px dos lados, 80 px do chão, raio 14, sombra do protótipo; mantém expandir (toque), pausar, próxima e fechar (próxima e fechar no ⋯ do mini, como o levantamento propõe).
- Recalcular `--casca-topo`, `--casca-topo-barra`, `--casca-baixo`; Charts e sala da TV (telas `fixed`) continuam encaixadas (verificar no script).

- [ ] **Step 1:** implementar; **Step 2:** `comparar.mjs topo barra mini-player` + `beta-casca.mjs`; **Step 3:** commit `feat(beta): casca no visual do protótipo`.

### Task 3: Folhas, Criar e Meu Império (levantamento §3, §4, diferença 7)

**Files:** `src/components/Beta/Folha*.tsx` / base de folha do Beta, `src/components/ActionSheet.tsx` (só o visual quando Beta), `src/components/CascaBeta/FolhaCriar.tsx`, `MeuImperioAtalhos.tsx`, página Meu Império do Beta.

- Folha: fundo `--p-surface`, raio 24 em cima, alça, scrim `rgba(0,0,0,.45)` sem blur.
- Criar: cartões de 87 px com ícone, como o protótipo.
- Meu Império: grupos `.p-group` do protótipo (cartão de nível, Biblioteca, App, Admin) com ícone + subtítulo; entram Artistas, Discografia, Guia de Sobrevivência, Onde ficou cada coisa e Beta test (admin), nenhum item de hoje some.

- [ ] **Step 1:** implementar; **Step 2:** `comparar.mjs criar meu-imperio menu`; scripts de navegador; **Step 3:** commit `feat(beta): folhas, Criar e Meu Império no visual do protótipo`.

### Task 4: Início › Para você (levantamento §5, diferenças 8 e 10)

**Files:** `src/routes/index.tsx` (ramo Beta), `src/components/CascaBeta/FileiraInicio.tsx`, `src/components/Beta/FaixaAoVivo.tsx`, `CronometroSemana.tsx`, banners do Beta.

- Fileira do Início rola com a tela (chips `.p-chip`, sem borda, texto branco); recalcular telas que dependiam da fileira fixa.
- "Olá" + selo de nível; prateleira única de banners com **todos** os Spotlight e Pre-save ativos e o toque que abre tópico/campanha; faixa Ao vivo em cartão neutro com botão roxo "Entrar"; cronômetro em cartão com ícone de relógio (sem emoji); títulos de seção `.p-h2`; prateleiras e cartões nos tamanhos do levantamento.

- [ ] **Step 1:** implementar; **Step 2:** `comparar.mjs inicio-para-voce`; scripts; **Step 3:** commit `feat(beta): Para você no visual do protótipo`.

### Task 5: Início › Premiações (levantamento §8)

**Files:** `src/routes/awards.index.tsx` (ramo Beta) e componentes Beta de Premiações.

- Layout e tamanhos do protótipo; "Abertas agora", "Seus prêmios" e a vitrine mantêm todas as ações de hoje.

- [ ] **Step 1–3:** implementar, `comparar.mjs inicio-premiacoes`, commit `feat(beta): Premiações no visual do protótipo`.

### Task 6: Início › Turnês (levantamento §7)

**Files:** `src/routes/tours.index.tsx` → ramo Beta com componente novo `src/components/Beta/Turnes/TurnesBeta.tsx` (a tela de hoje fica para a versão anterior).

- Rolagem única: Minha turnê (cartão com barra roxo→ciano, "Arrecadado", botão "Fazer a ação do dia" e **as próximas missões** dentro), Em andamento, **Notícias das turnês** (a Central de notícias de hoje), Finalizadas, botão "Nova turnê", Mais rentáveis. Mesmos dados e ações de hoje (ler `tours.index.tsx` inteiro antes).
- Fixture de turnês para o comparador e para um teste de navegador que abre cada bloco.

- [ ] **Step 1–3:** implementar, `comparar.mjs inicio-turnes`, commit `feat(beta): Turnês no visual do protótipo`.

### Task 7: Início › Empire TV (levantamento §6)

**Files:** ler `docs/empire-tv-sala-manual.md` primeiro. Aba Empire TV do Início no Beta com componente novo `src/components/Beta/EmpireTvInicio.tsx`; `src/routes/tv.tsx` só ganha o ramo Beta (a sala em si é a fase 1d e **não** muda aqui).

- **Sininho "Lembrar" (spec 6.16, função nova):** tabela D1 `lembrete (jogador, tipo_evento, id_evento, avisar_em, enviado)`, rotas de criar/apagar, envio pelo agendamento de 10 min que já existe (sino do app + push existente), folha "Me avise antes de começar". Usado na Grade de hoje e em Próximos eventos do Para você.
- Rolagem única: cartão grande do programa (338×200, raio 24, degradê, selo "AO VIVO · EMPIRE TV", "Entrar na sala" roxo, "Grade de hoje"), Grade de hoje (com "Em breve"), No ar agora (canais ao vivo do trilho), Arquivo ("Já passou"). Mesmos dados e mesmo orçamento de leituras do manual (nenhum fetch novo por pessoa a cada poucos segundos).

- [ ] **Step 1–3:** implementar, `comparar.mjs inicio-empire-tv`, commit `feat(beta): Empire TV do Início no visual do protótipo`.

### Task 8: Charts — topo, abas, listas e linhas (levantamento §9–§13, diferenças 5 e 6)

**Files:** `src/routes/charts.tsx` (ramo Beta: sem `ChartsBubbleBackdrop`, sem a barra fixa de pílulas), `src/components/Beta/Charts/*`.

- Topo que rola junto: título "Charts" 30 px, botão "Meu Ponto" (leva a `/ponto`), cronômetro em cartão, chips `.p-chip` (Ao vivo · Global 100 · Paradas · Spotify · Apple Music · YouTube · Álbuns · Sales) em `ScrollRow`.
- Ordem do protótipo: cabeçalho do chart (selo "CHART", capa, nome, "Atualiza toda quinta"), Tocar/Aleatório, Global | Por país | Artistas do mês, "Semana N ▾" + Buscar lado a lado (o seletor de semana abre as mesmas datas de hoje).
- Linhas `.p-row`: coroa dourada no nº 1, movimento com número ("▲2", calculado com `posicaoAnterior` da semana anterior; sem o número quando não achar), valor no subtítulo ("artista · valor semana · total" com a unidade PTS/VIEWS/UNIDADES); linha sem áudio apagada como hoje.
- Por país: chip "Todos" no começo; Paradas: descrição da parada embaixo dos chips; Artistas do mês: lista do protótipo abrindo os mesmos números; Álbuns: como o protótipo, abrindo o álbum no Fórum.
- Ao vivo (painel do Catálogo dentro dos Charts): cartões no visual do protótipo, "Ouvir playlist" como ▶ redondo no destaque; o painel do Catálogo fora do Beta não muda.

- [ ] **Step 1–3:** implementar, `comparar.mjs charts-*`, `beta-charts.mjs` (todas as verificações de função continuam), commit `feat(beta): Charts no visual do protótipo`.

### Task 9: Charts — menu ⋯ e Compartilhar (levantamento §14, §15)

**Files:** `src/components/Beta/Charts/MenuLinhaChart.tsx`, `FolhaCompartilhar.tsx`, `src/lib/beta/cartaoChart.ts` (desenho do cartão no canvas igual ao do protótipo, mantendo a área segura do Feed e os testes).

- [ ] **Step 1–3:** implementar (atualizar testes de `layoutCartao` com os valores novos), `comparar.mjs charts-menu charts-compartilhar`, commit `feat(beta): menu e Compartilhar dos charts no visual do protótipo`.

### Task 10: Conferência final, docs e prévia

- [ ] **Step 1:** `comparar.mjs` (todas as telas) em 370 px; gerar também 360 px e 1280 px de cada tela do Beta para conferir texto cortado e tablet/computador.
- [ ] **Step 2:** atualizar `docs/superpowers/specs/2026-11-30-visual-prototipo-x-beta.md` com uma coluna "depois" (feito/diferença restante e por quê), `docs/beta-fundacoes.md` (tokens `--p-*` e utilitários `.p-*` como regra para as próximas fases), spec §8 (fase V ✅).
- [ ] **Step 3:** commit `docs(beta): fase V visual do protótipo`; o controlador envia e manda os pares ao usuário.
