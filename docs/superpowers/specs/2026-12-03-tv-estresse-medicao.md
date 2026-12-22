# Sala da Empire TV — medição da travada e da recarga (fase 1d, Task 2)

Data: 03/12/2026. Só investigação: nenhum código do app foi mudado.
Spec: seção 5.2 de `docs/superpowers/specs/2026-12-03-fase-1d-empire-tv-design.md`.

## Resposta curta

No teste de estresse local, a sala da **versão anterior** (a de hoje no main) **não travou e
não caiu** em 10 minutos com 3 mensagens/s, metade GIF, e o vídeo tocando — nem no "celular"
(390 px, CPU 4× mais lenta), nem no "computador" (1300 px).

| Hipótese | Resultado | Número que decide |
|---|---|---|
| H1 — muitos vídeos de GIF tocando ao mesmo tempo | **descartada** | no máximo **3** (celular) e **4** (computador) tocando, de 75 no chat; limite 20 |
| H2 — a tela inteira re-renderizando a cada mensagem | **descartada como formulada** (`WatchView`/player quase não re-renderizam), **mas o custo do chat é real** | `WatchView` e player em **1 %** dos commits de mensagem; 0 tarefas > 200 ms. Porém **76 %** dos componentes (as 150 linhas do chat) rodam a cada mensagem; no celular 4× a thread principal fica **~40 %** ocupada (~400 ms/s contra 162 ms/s só com o vídeo), pior segundo **21 FPS**, **52** tarefas > 50 ms (5,2/min, rajada de 12 em t≈455 s) |
| H3 — `ResizeObserver` do chat em laço | **descartada** | **~200 callbacks/min** (≈ 1,1 por mensagem), estável; limite 600 |
| H4 — intervalos acumulando | **descartada** | **12** intervalos ativos do início ao fim; pedidos à API estáveis em **~4,3/min** |
| H5 — o sistema mata a aba por memória | **inconclusiva** | heap JS retido **+2 MB** em 10 min (limite +50); pico do processo **~530 MB**, estabiliza em ~6 min; o limite do iPhone (~1,5 GB) não foi atingido. Em produção não dá para provar |

Ou seja: nenhuma hipótese foi confirmada **como formulada**, mas a H2 fica **confirmada em
parte**: não é a sala inteira, é o **chat inteiro** que roda a cada mensagem, e isso é o maior
custo da página no celular. **Candidato para a Task 6: `memo` nas linhas do chat (H2 parcial)**,
medindo antes e depois com este roteiro (`PREFIXO=depois`). A travada e a recarga do dia 02/12
não foram reproduzidas; as pistas mais fortes estão em "Pistas não cobertas" — a principal é o
**player da Kick (iframe)**, que o dono usou naquela noite e que o teste não cobre.

## Como foi medido

Roteiro: `scripts/navegador/tv-estresse.mjs` (Playwright 1.63, Chromium 158 headless, Linux,
4 núcleos). App servido local (`bun run build` + `wrangler dev --local --port 8799`) a partir da
branch atual — a versão anterior é a mesma do main (a Task 1 só mexeu na casca do Beta).

- **Quem:** jogador comum, chave do Beta desligada, sala `/tv?sala=7` ("Red Carpet do VMA", ao vivo).
- **Chat (Supabase simulado):** o REST (`/rest/v1/tv_chat_messages`) devolve **150 mensagens**
  de histórico, metade GIF em vídeo (`VIDGIF::/gif-teste/N.mp4`, 30 endereços diferentes);
  o websocket do Realtime é falso (`page.routeWebSocket`, protocolo 2.0.0 do realtime-js:
  `phx_join`, `heartbeat`, `postgres_changes`) e entrega **3 mensagens/s**, metade GIF,
  **por 10 minutos** (~1.800 mensagens + 180 na sonda). Algumas são respostas (`reply_to`).
- **Vídeo:** HLS local "ao vivo" de verdade (lista deslizante de 6 segmentos de 2 s,
  1280×720 H.264 + AAC, gerada com ffmpeg, repetindo em laço) tocando no **player do app**
  (`PlayerAppHls`, hls.js). Conferido a cada amostra que o tempo do vídeo anda.
- **GIF:** `.mp4` de 3 s, 320×240, 15 fps, H.264 sem áudio (15 KB), gerado com ffmpeg.
- **Configurações:**
  - celular: 390×844, densidade 3, toque, **CPU 4× mais lenta** (`Emulation.setCPUThrottlingRate`);
  - computador: 1300×800, densidade 1, sem limite de CPU.
- **A cada 30 s:** `Performance.getMetrics` (heap JS, nós, listeners, tempo de tarefa e de
  script), o mesmo depois de uma coleta de lixo forçada (para separar vazamento de lixo ainda
  não coletado), tarefas longas (`PerformanceObserver` `longtask`), FPS (`requestAnimationFrame`),
  `<video>` de GIF no chat (total, tocando, com `src`, decodificados), callbacks de
  `ResizeObserver`/min, intervalos ativos (`setInterval` embrulhado), commits do React/min,
  pedidos à API/min, memória (PSS) de cada processo do Chromium (`/proc/*/smaps_rollup`),
  quedas (`crash`) e recargas da página.
- **Sonda de render** (60 s no fim, fora da janela medida): o gancho do React DevTools vê, a cada
  commit, quais componentes rodaram, e se entre eles estão o `WatchView` (dono das abas),
  o `ChatPanel` (dono da lista) e o `PlayerAppHls` (dono do `<video>` do HLS). Controle: tocar
  na aba "Participantes" gera commit com `WatchView` (deu certo nas duas configurações).
- **Controles de memória** (celular, 5 min cada): só o vídeo, sem mensagens (`TAXA=0`); e
  mensagens só de texto (`GIF_FRACAO=0`).
- **Volta do segundo plano** (celular): 20 eventos `visibilitychange` a cada 3 s com mensagens chegando.

Os CSVs ficaram no rascunho da sessão (`.../scratchpad/estresse/antes-celular.csv`,
`antes-computador.csv`, `controle-so-video-celular.csv`, `controle-so-texto-celular.csv`,
`visibilidade-celular.csv`, `sonda-raizes-*.csv`, com um `.json` de resumo ao lado; a coluna `atraso_msgs`, nova, diz quantas mensagens enviadas ainda não estavam na tela). Não entram no repositório.

## Números (10 min cada, 3 msg/s)

| | Celular (390, CPU 4×) | Computador (1300) |
|---|---|---|
| Mensagens enviadas pelo roteiro | 1.987 | 1.985 |
| Quedas / recargas da página | 0 / 0 | 0 / 0 |
| Heap JS retido (pós-coleta) início → fim | 8,3 → 10,4 MB (máx 10,6) | 8,3 → 10,3 MB (máx 11,1) |
| Heap JS sem coleta forçada, máximo | 21,3 MB | 22,4 MB |
| Nós do DOM retidos (pós-coleta) | 13.893 → 13.893 (máx 14.055) | 13.911 → 13.911 (máx 14.076) |
| Nós do DOM sem coleta, máximo | 17.807 | 15.307 |
| Listeners retidos (pós-coleta) | 2.318 → 2.318 | 2.317 → 2.317 |
| Tarefas longas > 200 ms (durante o estresse) | **0** (0/min) | **0** (0/min) |
| Tarefas longas > 50 ms | 52 (5,2/min), maior 78 ms | 1, de 58 ms |
| Maior tarefa longa | 277 ms, só na abertura da sala | 58 ms |
| Tempo da thread principal ocupado | ~400 ms por segundo (40 %) | ~100 ms por segundo (10 %) |
| FPS (média / pior segundo) | 29,6 / 21 | 30 / 28 |
| `<video>` de GIF no chat / tocando / com `src` | 75 / **máx 3** / máx 3 | 75 / **máx 4** / máx 4 |
| Callbacks de `ResizeObserver`/min | média 194, máx 204 | média 194, máx 202 |
| Intervalos ativos | 12 (13 por um instante) | 12 |
| Commits do React/min | ~360 (por mensagem: 1 com o chat + 1 vazio) | ~360 |
| Pedidos à API/min | ~4,4 | ~4,3 |
| Memória total do Chromium (PSS) início → fim | 321 → 518 MB | 346 → 529 MB |
| Memória do processo da página (máx) | 373 MB | 379 MB |

Os 12 intervalos (em ms): 100, 500, 1.000, 5.000, 30.000 ×2, 60.000 ×3, 180.000, 300.000 ×2.
Não muda de tamanho durante o teste.

Sonda de render (60 s no fim de cada execução):

| | Celular | Computador |
|---|---|---|
| Commits | 365 (6,1/s) | 362 (6,0/s) |
| Commits que renderizaram o `ChatPanel` | 182 (≈ 1 por mensagem) | 181 |
| Commits em que **nenhum** componente rodou | ~181 | ~180 |
| …e também o `WatchView` | 1 % (2 commits — os do intervalo de 60 s) | 1 % |
| …e também o `PlayerAppHls` | 1 % | 1 % |
| Componentes na árvore | 694 | 697 |
| Componentes que rodam por commit de mensagem | **530** (76 %) | **530** (76 %) |

Os ~180 commits/min que não são do chat foram identificados numa sonda extra de 60 s
(`PREFIXO=sonda-raizes`, agrupando cada commit pelo componente mais alto que rodou): são
**commits vazios** — nenhum componente roda —, chegando 40–70 ms depois de cada commit de
mensagem (provavelmente um `setState` com o mesmo valor que o React só descarta depois de
agendar). Custo desprezível. Nos commits de mensagem, a raiz do render é sempre o
`ChatPanel` (a `div` rolável do chat). Na mesma sonda, a última mensagem enviada estava na tela
com atraso de 0 a 3 mensagens (≤ 1 s) em todas as amostras.

Controles (celular, 5 min):

| | Só vídeo (sem mensagens) | Só texto (3 msg/s) | Normal (metade GIF) |
|---|---|---|---|
| Thread principal ocupada | 162 ms/s | 301 ms/s | ~400 ms/s |
| Memória do processo da página em 5 min | 175 → 324 MB | 176 → 319 MB | 176 → 345 MB |
| Tarefas > 200 ms | 0 | 0 | 0 |

Volta do segundo plano (20×): 20 buscas do histórico, **nenhum** canal a mais (1 no fim),
nenhuma tarefa > 200 ms (maior 63 ms), 150 linhas no chat.

## Cada hipótese

### H1 — muitos GIFs/vídeos de GIF decodificando ao mesmo tempo: **descartada**

O `LazyGifVideo` (tv.tsx ~241) só dá `src` e toca o vídeo perto da tela (margem de 200 px) e
solta o `src` fora dela. Com 75 vídeos de GIF no chat, no máximo **3** (celular) e **4**
(computador) estavam tocando ou com `src` — o limite para confirmar era **20**. Os outros 71
ficam como `<video>` vazio, sem decodificar.

Observação: cada GIF novo que aparece no fim do chat é baixado de novo (903 pedidos de GIF em
10 min para 30 endereços). No teste isso pode ser efeito da interceptação do Playwright (que
desliga o cache HTTP); não pesou na memória nem na thread principal.

### H2 — a tela da sala re-renderizando inteira a cada mensagem: **descartada como formulada, mas o custo do chat é real**

A mensagem nova muda só o estado do `ChatPanel`. Nos commits de mensagem, o `WatchView` (abas,
faixa, círculo da participação) e o `PlayerAppHls` rodaram em **1 %** — e esses poucos casos
são o intervalo de 60 s (grade/presença), não a mensagem. Tarefas longas > 200 ms: **0/min**
(limite 5/min) nas duas configurações.

O que a medição mostrou, e fica registrado para quem for mexer no chat:

- **o chat inteiro re-renderiza a cada mensagem**: ~530 dos ~695 componentes (**76 %**: todas
  as 150 linhas, com o `useArrastarParaResponder` de cada uma), em 1 commit por mensagem (o
  outro commit por mensagem é vazio, ver a sonda);
- no celular com CPU 4× mais lenta, o chat é a maior parte do trabalho da página: 162 ms/s só
  com o vídeo → ~400 ms/s com 3 msg/s (**~40 %** da thread principal); pior segundo **21 FPS**;
  **52** tarefas de 50–78 ms em 10 min (5,2/min), com uma rajada de **12** na amostra de
  t≈455 s. Não travou, mas sobra pouco num aparelho mais fraco ou com mais mensagens por
  segundo;
- **candidato para a Task 6:** `memo` nas linhas do chat (as que não mudaram não rodam de novo),
  com medição antes e depois por este roteiro.

### H3 — `ResizeObserver` do chat reancorando em laço: **descartada**

~**200 callbacks/min** (todos do observador do chat), ou seja ≈ 1,1 por mensagem (180 msg/min):
um por mensagem que entra, mais os GIFs que carregam. Estável do minuto 1 ao 10. Limite para
confirmar: **600/min**. Reancorar (`scrollTop = scrollHeight`) não muda o tamanho observado,
então não realimenta o observador.

Alcance: só o estado estável com a pessoa **no fim do chat**, GIFs de tamanho fixo (320×240) e
sem rolar para cima, minimizar, tela cheia, girar o celular ou trocar de player. Esses caminhos
não foram medidos.

### H4 — algum intervalo acumulando: **descartada**

**12 intervalos** ativos no começo e no fim das duas execuções (um 13º aparece por um instante e
some). Os pedidos à API ficaram em ~4,3/min do início ao fim (grade a cada 60 s, presença a cada
60 s, notificações). As 20 voltas do segundo plano recriaram o canal do Realtime sem deixar canal
sobrando (1 no fim) e sem abrir websocket novo.

Alcance: o mesmo da H3 (estado estável no fim do chat; sem rolar para cima, minimizar, tela
cheia ou trocar de player).

Atenção ao orçamento do D1 (não é H4, mas apareceu aqui): as 20 voltas do segundo plano em 60 s
geraram **20 buscas do histórico** no Supabase e **21 chamadas a `/api/tv/enquetes`** — uma de
cada por volta. Num celular que bloqueia e desbloqueia a tela muitas vezes durante o evento,
isso soma pedidos por pessoa.

### H5 — recarga no celular = o sistema matando a página por memória: **inconclusiva**

- O heap JS retido subiu só **+2 MB** em 10 min (limite para confirmar: +50 MB) e os nós do
  DOM retidos ficaram parados em ~13.900. **Não há vazamento** no JS nem no DOM.
- Os nós sem coleta passaram de 15.000 em algumas amostras (máx 17.807 no celular): é lixo
  esperando a coleta, que volta a ~13.900 em seguida. O limite de 15.000 do brief não foi
  passado pelo que fica retido.
- A memória do processo da página (fora do heap JS) **subiu ~30 MB/min nos primeiros ~6 min
  e parou** em ~375 MB (total do Chromium ~520–530 MB). O mesmo crescimento aparece **sem
  nenhuma mensagem** (controle só vídeo: 175 → 324 MB em 5 min) — vem do vídeo/HLS ou do
  próprio ambiente de teste, **não do chat nem dos GIFs**.
- A origem desse crescimento **não foi isolada** (MSE/hls.js, caches do Chromium ou a
  interceptação do Playwright); só se sabe que não é o chat.
- Pico medido: **~530 MB no total do navegador**, abaixo do limite conhecido de uma aba no iOS
  (**~1,5 GB** no total do processo).

Por que inconclusiva: o teste é Chromium no Linux com desenho por software, não o WebKit do
iPhone; a memória de vídeo e de GPU de um aparelho real é contada de outro jeito, e o vídeo da
Kick real (até 1080p, ou o iframe da Kick) e GIFs reais (maiores que o de 15 KB do teste) não
estão aqui. **Em produção não dá para provar** que a recarga foi o sistema matando a página:
o iOS/Android não avisa a página antes. O que dá para dizer é que, neste cenário, a sala não
chega perto do limite. O teste de volta do segundo plano (evento `visibilitychange` sintético,
com a página sempre visível) **não é evidência para a H5**: não houve segundo plano de verdade
nem pressão de memória do sistema.

## Pistas não cobertas (em ordem de suspeita)

Nenhuma destas foi medida aqui; são pistas, não conclusões:

1. **Player da Kick (iframe) — principal suspeito da recarga.** Na noite de 02/12 o dono trocou
   para o player da Kick. O teste não cobre o iframe da Kick (usa só o player do app; hosts de
   fora ficam bloqueados). No iPhone/Android o iframe carrega a página inteira da Kick com o
   player dela, o que pesa memória — e o WebKit/Chrome matando a aba por memória aparece para a
   pessoa como "a página recarregou sozinha".
2. **Recargas do próprio app:** já são adiadas com a sala em tela cheia (`salaAtiva.ts`,
   `staleChunk.ts`, `pwa.ts`), mas **não com o mini player** (nem fora da sala). Uma publicação
   nova durante a transmissão recarrega quem está com o mini player.
3. **WebKit (iPhone)** e aparelhos Android reais: memória de vídeo, decodificador por hardware e
   limites de aba diferentes. Dá para medir pelo link de prévia (manual, seção 5) com o
   Inspetor Web do Safari (linha do tempo de memória) durante um evento.
4. **GIFs reais** (resolução e tamanho maiores, `.gif` em `<img>` além dos `.mp4`), fotos de
   perfil e mais de 3 mensagens/s.
5. **Rede real**: websocket do Supabase caindo e voltando, vídeo travando (o `PlayerAppHls`
   recarrega depois de 25 s parado).

## Como repetir

```bash
bun run build && bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
node scripts/navegador/tv-estresse.mjs                       # celular e computador, 10 min cada (~25 min)
CONFIGS=celular MINUTOS=5 TAXA=0 PREFIXO=controle-so-video node scripts/navegador/tv-estresse.mjs
CONFIGS=celular MINUTOS=5 GIF_FRACAO=0 PREFIXO=controle-so-texto node scripts/navegador/tv-estresse.mjs
CONFIGS=celular MINUTOS=2 CICLOS_VISIBILIDADE=20 PREFIXO=visibilidade node scripts/navegador/tv-estresse.mjs
CONFIGS=celular,computador MINUTOS=1 SONDA_S=60 PREFIXO=sonda-raizes node scripts/navegador/tv-estresse.mjs  # raiz de cada commit
```

Precisa de ffmpeg (gera o HLS e o GIF em `<SAIDA>/midia`). Saída em `$SCRATCH/estresse/` (ou
`SAIDA=`): `<PREFIXO>-<config>.csv`, `.json` (resumo, tarefas longas, sonda) e `.png`. Para
comparar depois de uma correção, rodar de novo com `PREFIXO=depois`.

Limites do ambiente: FPS no Chromium sem tela fica em ~30 (às vezes 60), então vale mais o
"pior segundo" do que a média; a CPU 4× mais lenta só atinge a thread principal da página; a
coleta de lixo forçada a cada amostra é descontada das tarefas longas e do tempo de tarefa.

## Antes/depois da correção H2 parcial (Task 6, 03/12/2026)

Correção: as linhas do chat viraram `MensagemChat` com `memo` (chave = id da mensagem) e
recebem um objeto de ações estável; a mensagem nova não roda as linhas que já existem. O teto
de 150 mensagens vivas (`MAX_LIVE_MESSAGES`) ficou como estava. H1, H3 e H4 continuam
descartadas e não foram mexidas; H5 segue inconclusiva.

Celular (390 px, densidade 3, CPU 4×), 10 min, 3 msg/s, metade GIF, mesmo roteiro e mesma
máquina, uma execução logo depois da outra (`PREFIXO=t6-antes` com o build sem a correção,
`PREFIXO=t6-depois` com ela):

| Celular, 10 min | Antes | Depois |
|---|---|---|
| Thread principal ocupada (média) | 370 ms/s (37 %) | **308 ms/s** (31 %) |
| Tarefas > 50 ms | 37 (3,7/min); maior 287 ms | **8 (0,8/min)**; maior 76 ms |
| Tarefas > 200 ms | 1 (287 ms, t≈303 s) | **0** |
| FPS, pior segundo | 18 | **22** |
| Componentes que rodam por commit de mensagem | 530 de 694 (**76,4 %**) | **9,7 de 844 (1,2 %)** |
| Heap JS retido início → fim | 8,6 → 10,6 MB | 8,0 → 10,0 MB |
| Quedas / recargas | 0 / 0 | 0 / 0 |

- Referência: só o vídeo, sem mensagens, ocupa ~162 ms/s (controle acima). O custo do chat
  em si caiu de ~210 para ~145 ms/s; o que sobra é o React montar a linha nova, o layout e o
  `ResizeObserver` reancorando, não as linhas antigas.
- O total de componentes subiu de 694 para 844 porque cada linha tem agora um nó a mais do
  `memo` (150 linhas); eles não rodam a cada mensagem.
- Tarefa longa da abertura da sala (fora da janela medida): 363 ms antes, 215 ms depois.
- Variação entre execuções: a medição da Task 2 deu ~400 ms/s, 52 tarefas > 50 ms e pior
  segundo 21 FPS no mesmo "antes" (aqui: 370 ms/s, 37 e 18 FPS).

Teste que trava a regressão: `node scripts/navegador/tv-estresse.mjs --checar` (celular,
30 s de estresse + 30 s de sonda) sai com código 1 se mais de 20 % dos componentes montados
rodarem por commit de mensagem (`LIMITE_RENDER_PCT=`). Antes da correção: **76,5 % → FALHA**;
depois: **1,2 % → OK**.
