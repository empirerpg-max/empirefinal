# Sala da Empire TV — manual de manutenção

Atualizado em 2026-12-04 (fase 1d: sala fixa, sala do Beta, reações, denúncias, lembretes e Notificações; o PR #956 é a base). Este documento explica **como a
sala funciona hoje, onde fica cada coisa e o que fazer quando algo dá errado**.
Lembrete: o app roda no **Cloudflare Workers** (não no Telegram).

Documentos de apoio:
- Plano e decisões da construção: `docs/superpowers/plans/2026-11-26-sala-empire-tv.md`
  e `…-registro.md`.
- Orçamento do plano gratuito: `docs/superpowers/specs/2026-11-27-orcamento-d1-e-requisicoes.md`.
- Design do Beta (seções 6.19.x): `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md`.
- Fase 1d (sala fixa, sala do Beta, lembretes, Notificações): `docs/superpowers/specs/2026-12-03-fase-1d-empire-tv-design.md` e, no manual do Beta, `docs/beta-fundacoes.md` seção "Fase 1d".

---

## 1. Mapa rápido (onde fica cada coisa)

| Parte | Arquivos |
|---|---|
| Tela da sala (layout, chat, abas, controles do vídeo) | `src/routes/tv.tsx` |
| Player do app (vídeo HLS da Kick, som, tela cheia, volta para a Kick) | `src/components/EmpireTV/PlayerAppHls.tsx` |
| Escolha de player salva no aparelho | `src/lib/tvPlayerModo.ts` (chave `tvPlayerModo` no localStorage) |
| Mini player | `src/components/EmpireTV/TvMiniPlayer.tsx`, `TvPlayerContext.tsx` |
| Contagem de presença (cliente) | `src/components/EmpireTV/PresencaTVTracker.tsx`, `src/lib/tvPresencaCliente.ts` |
| Presença (servidor + D1) | `backend/src/services/tvPresenca.ts`, `backend/src/controllers/tvController.ts` |
| Enquetes (cliente) | `src/components/EmpireTV/EnquetesPanel.tsx`, `EnqueteFaixa.tsx`, `NovaEnqueteSheet.tsx`, `useEnquetesTV.ts`; Nota: `src/lib/tv/enqueteNota.ts` (também no servidor) |
| Enquetes (servidor + D1) | `backend/src/services/tvEnquetes.ts`, `tvController.ts` |
| Grade da TV + "está ao vivo?" da Kick | `getProgramasTVController` em `tvController.ts`, `backend/src/services/kickStatus.ts` |
| Rotas da API | `backend/src/routes/api.ts` (`/api/tv/...`) |
| Tabelas do D1 | `d1/schema.sql` (`tv_presenca`, `tv_enquete`, `tv_enquete_voto`) |
| Não recarregar durante a transmissão | `src/lib/salaAtiva.ts`, `src/lib/staleChunk.ts`, `src/lib/pwa.ts` |
| Rolagem e gestos do chat | `src/lib/tvChatRolagem.ts`, `src/hooks/useArrastarParaResponder.ts` |
| Limpeza diária da presença (> 30 dias) | `src/server.ts` (`limparPresencaTVDiaria`) |
| Páginas de diagnóstico (só admin) | `/tv-teste-som` e `/tv-teste-hls` (`src/routes/tv-teste-*.tsx`) |
| Link de teste automático | `.github/workflows/preview-sala-tv.yml` |
| Testes | `scripts/tv-*.test.ts` (alguns rodam por `bash scripts/rodar-testes-isolados.sh`) |

## 2. Como cada parte funciona

### 2.1 Vídeo e som (player do app)
- A grade (`GET /api/tv/programas?kick=1`) traz, junto, o status de cada canal
  da Kick, inclusive o `playback_url` (o vídeo HLS). O app toca esse vídeo num
  `<video>` próprio (hls.js; no iPhone, o player nativo como reserva).
- O botão "Ativar som" é do app, então **um toque liga o som** (no player da
  Kick o navegador exigia o toque dentro do player dela).
- **Volta automática para a Kick** (aviso "O player do app falhou — voltando
  para o player da Kick") quando:
  - o vídeo não começa em 20 s;
  - dá erro sem conserto (antes tenta 3 recomeços de rede e 1 recuperação de mídia);
  - para por 25 s duas vezes (na 1ª recarrega com o link mais novo).
- Botão ⇄ troca entre player do app e da Kick; a escolha fica salva no aparelho.
- **Controles limpos:** no player do app, os ícones somem 3,5 s depois do
  último toque e voltam ao tocar no vídeo; o "Ativar som" fica enquanto mudo.
  No player da Kick ficam sempre à vista (o toque não chega ao app).
- Risco conhecido: o `playback_url` não é API oficial da Kick. Se ela
  bloquear, todo mundo cai sozinho no player da Kick (como era antes). Plano B
  documentado: cópia própria da transmissão no R2 (ver design 6.19.2).

### 2.2 Participação (porcentagem)
- O aparelho marca um minuto a cada 30 s enquanto a **sala ou o mini player**
  está aberto, e envia a cada 5 min (`POST /api/tv/presenca`).
- O D1 guarda **uma linha por pessoa por transmissão** (`tv_presenca`).
- Porcentagem = minutos presentes ÷ minutos entre **Início e Término** (vindos
  do `transmissao.py` do repo `empiretv` ou dos botões de admin na sala).
  Buracos de até 2 min contam como presença.
- O cron (a cada 10 min) processa as transmissões encerradas e grava na
  REGISTRO / Presenca_TV como antes (faixas da aba "Regras", prestígio
  `assistir_tv` ≥ 90%).
- O círculo "Sua participação" lê **só a linha da pessoa** (`?jogador_id=`);
  a aba Participantes lê a sala inteira (a cada 60 s, só com a aba aberta).

#### Duas causas que quebraram a conta (29/12/2026) — não repetir

A porcentagem saiu errada por **meses** e ninguém viu, porque as duas causas
se somavam e nenhum teste pegava:

1. **A chave do evento era uma só, e havia duas.** O `transmissao.py` grava
   Início/Término em `mapa[Topico_ID]` (ex.: `wrapped_202612`); os botões de
   admin da sala gravam em `mapa[chave do grupo]` (ex.:
   `29/12/2026|Wrapped 2026`). A leitura só olhava a chave do grupo, então o
   horário real mandado pelo robô era simplesmente ignorado. Agora
   `eventoRealDoGrupo` (`backend/src/services/tvGrade.ts`) junta as duas (e
   os `salaIds`): Início mais cedo, Término mais tarde, venha de onde vier.
   **Regra: nunca ler o evento real por uma chave só** — use
   `chavesDoGrupo()`.
2. **A Agenda_TV não tem coluna de duração.** O código tinha um palpite de
   duração; sem ele, uma transmissão de uma linha virava uma live de 5 min e
   o cron fechava a conta 10 min depois do horário agendado, com quase todo
   mundo "ausente". Agora, sem duração, o fim estimado é **o começo do
   próximo programa da grade**, com piso de 10 min e teto de 3 h. **Regra: o
   cabeçalho real da Agenda_TV é `Programa, Tipo, Material, Buff, Data,
   Horario, Capa_URL, Status, Topico_ID, Topico_URL, TIPO_EVENTO`** — não
   existe `Duracao_Seg`, e fixture de teste que inventa coluna é mentira que
   esconde bug.

Prova do estrago (Wrapped de 29/12): `TV_Participacao_Processada` registrou o
evento às 00:40Z, enquanto o `tv_presenca` mostra 14 pessoas com minutos entre
01:19Z e 02:28Z — 70 minutos de transmissão real, 12 pessoas com 63 a 73
minutos dentro (90 a 100%), todas contadas como quase ausentes. Também
`09/12/2026|Empire Hits` consta processado em 05/12, **antes do evento
acontecer**.

**Catracas que impedem a volta:** `bun test scripts/tv-evento-real-chave.test.ts`
(trava o fallback de duração e a leitura por Topico_ID) e
`scripts/tv-agenda-fixture-honesta.test.ts` (reprova qualquer fixture da
Agenda_TV com coluna inventada). Além disso, a sala não reprocessa uma
transmissão que ainda está no ar nem dentro do buffer de fim.

### 2.3 Enquetes do chat
- Só admin cria (📊). Escolha única ou múltipla; voto **anônimo ou público**;
  "resultado só no fim"; encerrar sozinho em 2/5/10/15 min (relógio do servidor).
- **Nota** (fase 1d.2, 3º tipo, só na folha "Nova enquete" do Beta): "De [7] a
  [10]" (qualquer faixa de 0 a 10; padrão 7 a 10, como a Nota da planilha). O
  servidor grava as notas como opções (`tipo = 'nota'`), cada pessoa dá **uma**
  nota e o resultado é a **média** (1 casa). Funções em `src/lib/tv/enqueteNota.ts`
  (servidor e app). A enquete aparece nas **duas versões** (a sala é uma só):
  o cartão (`EnqueteCartao`) mostra as notas em fileira (rola se não couber) e,
  depois de votar ou no fim, "Média 8,5" e as barras por nota. Aviso ao
  encerrar: "🏁 Enquete encerrada: média 8,5 · Ver resultado". Na planilha e no
  CSV entra uma linha a mais, Opção "Média", com a média na coluna Votos.
- **Tabela:** a `tv_enquete` de produção nasceu com `CHECK (tipo IN
  ('unica','multipla'))`. O `garantirTabelasEnquete` confere o esquema uma vez
  por isolate e, se não tiver `'nota'`, reconstrói a tabela numa transação só
  (cria `tv_enquete_nova`, copia todas as colunas, apaga a antiga e renomeia).
  Roda sozinho no primeiro pedido de enquete depois de publicar; não precisa de
  SQL à mão. `tv_enquete_voto` não muda.
- Publicar uma enquete nova encerra a anterior.
- No chat entra só um aviso de uma linha (`ENQ::id` / `ENQRES::id`, enviados
  pelo usuário `empire-tv` no Supabase) e uma faixa no topo que expande.
- O placar atualiza a cada 10 s **só com enquete aberta** e a aba/faixa na tela.
- Ao encerrar, o resultado vai para a aba **`Enquetes_TV`** da planilha
  Agenda_TV (`Data | Programa | Pergunta | Tipo | Opção | Votos | %`). **A aba
  precisa existir** (a conta de serviço não cria abas); se faltar, a enquete
  encerra normalmente e só a cópia na planilha não é gravada (fica um aviso no
  log do Worker).
- A enquete antiga da planilha (aba ENQUETES, `EnqueteBanner`) foi
  **desligada** em 2026-11-27 por decisão do usuário.

### 2.4 Chat
- Supabase em tempo real (`tv_chat_messages`). Não puxa para baixo quem está
  lendo ("↓ N novas"), carrega as antigas ao rolar ou em "↑ Ver mensagens
  anteriores", guarda no máximo ~150 mensagens na tela.
- Arrastar a mensagem responde; segurar abre "Responder" e "Copiar texto".
- Layout: celular em pé (vídeo fixo no topo), deitado (chat ao lado),
  computador ≥ 760 px (chat na coluna da direita).
- **Beta (Task 12):** a forma da sala vem de `layoutSala` (`src/lib/tv/chatBeta.ts`,
  via `useLayoutSala` em `src/hooks/useViewport.ts`): coluna com altura ≥ 500 px e (largura ≥ 1024 px, ou ≥ 760 px e mais larga que alta); tablet em pé (768×1024) é retrato, como no celular
  (sem o teclado), deitado com a janela mais larga que alta, retrato no resto.
  Deitado: vídeo em tela inteira, chat semitransparente à direita (38%), sem
  entrada no histórico, recuo do entalhe (`--recuo-esq`/`--recuo-dir`). Coluna:
  fileira embaixo do vídeo que troca o conteúdo da coluna da direita, sem
  folhas ("‹ Chat" ou o item ativo voltam ao chat). Roteiro: `node scripts/navegador/tv-beta-formas.mjs`.
  Em pé com o teclado aberto no chat: só vídeo + mensagens + caixa colada no teclado (iPhone incluído, onde a
  janela não encolhe); ver `docs/beta-fundacoes.md`, "Teclado do celular na sala", e o roteiro
  `scripts/navegador/tv-beta-teclado-ios.mjs`.
- **Beta (fase 1d):** o chat compacto é `src/components/EmpireTV/beta/ChatBeta.tsx`
  (linhas em `LinhaChatBeta.tsx`, memoizadas; dados em `useChatSala.ts`; regras
  puras em `src/lib/tv/chatBeta.ts`). Anteriores em páginas de 50 (`range`),
  separador de horário a cada 15 min, papéis (equipe/fã/sistema; sem artista: no chat da TV todos comentam como
  jogador, decisão do dono). A caixa
  de mensagem (`ComposerChat`) e o vídeo-GIF (`LazyGifVideo`) ficam em
  `src/components/EmpireTV/ChatPecas.tsx`, usados pelas duas versões. Roteiro:
  `node scripts/navegador/tv-beta-chat.mjs`; medição de render:
  `VERSAO=beta node scripts/navegador/tv-estresse.mjs --checar`.
- **Beta (fase 1d, Task 13): aba Início › Empire TV** — `src/components/EmpireTV/beta/AbaEmpireTV.tsx`
  (cartão da sala, "Entrar na sala" empurra a entrada como antes), `CalendarioTV.tsx` (regras puras em
  `src/lib/tv/calendario.ts`, só visualização) e a galeria do Red Carpet
  (`GET /api/tv/red-carpet/galeria`, `max-age=300` + 60 s de memória do isolate; folha com o
  `RedCarpetCarousel`, agora em `src/components/EmpireTV/RedCarpetCarousel.tsx`). Roteiro:
  `node scripts/navegador/tv-beta-aba.mjs`.
- A sala fica no endereço (`/tv?sala=ID`); se a página recarregar, volta para
  a mesma sala. Com a sala aberta o app não recarrega sozinho para atualizar:
  mostra a pílula "Atualizar".

## 3. Custos (plano gratuito) — o que vigiar

| Recurso | Limite/dia | Uso medido/estimado |
|---|---|---|
| D1 linhas lidas | 5 M | ~1 M/dia medido em 27/11 (~20%) |
| D1 linhas gravadas | 100 mil | ~2% medido; presença ≈ 1 linha a cada 5 min por espectador |
| Requisições do Worker | 100 mil | ~2 pedidos/min por pessoa dentro da sala |

Onde olhar: Cloudflare › D1 › `empire-hub-catalogo` › Métricas e Workers &
Pages › `tanstack-start-app` › Métricas › **Solicitações** (o gráfico de
"assets" não conta no limite).

**Regras para quem mexer depois:** nada que rode a cada poucos segundos por
pessoa pode ler a sala inteira no D1; prefira busca pela chave
(`programa_id`, `jogador_id`); todo intervalo novo deve pausar com a página
escondida.

## 4. Problemas comuns e o que fazer

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| Vídeo sem som e "Ativar som" não aparece | a pessoa está no player da Kick | tocar em ⇄ para voltar ao player do app |
| Todos caindo no player da Kick | a Kick bloqueou/mudou o `playback_url` | abrir `/tv-teste-hls` (admin) com o canal ao vivo e ver a linha "Lista do vídeo"; se bloqueado, seguir o plano B (R2) |
| Enquete não grava na planilha | aba `Enquetes_TV` não existe ou mudou de nome | criar/renomear a aba com o cabeçalho certo |
| Porcentagem estranha | Início/Término errados ou faltando | conferir os botões de admin na sala; o `transmissao.py` também avisa início e fim |
| Sala "pesada" ou recarregando | memória (GIFs) ou versão nova do app | GIFs fora da tela já liberam memória; a recarga fica adiada enquanto a sala está aberta |
| Painel do D1 subindo muito | algum intervalo novo lendo tabela inteira | ver o "top consultas" no painel e aplicar a regra da seção 3 |

## 4.1 Memória e fluidez da sala (medir, não supor)

A sala tem um medidor próprio: `scripts/navegador/tv-estresse.mjs` (precisa do
`bun run build` feito e do servidor local de pé, `scripts/laco.sh`). Ele abre a
sala de verdade, com transmissão HLS tocando e chat a 3 mensagens por segundo,
e registra memória, quadros por segundo, nós, listeners e tarefas longas.

```
MINUTOS=8 CONFIGS=celular node scripts/navegador/tv-estresse.mjs --checar
```

O `--checar` reprova por quatro coisas (as três últimas entraram em 30/12/2026):

| Catraca | Limite padrão | Variável |
|---|---|---|
| Componentes que renderizam por mensagem | 20 % | `LIMITE_RENDER_PCT` |
| Memória do renderer (perfil celular) | 400 MB | `LIMITE_PSS_RENDER_MB` |
| Quadros por segundo em média (celular) | 25 | `FPS_MINIMO` |
| Memória ainda subindo no fim da corrida | 15 MB/min | `CRESCIMENTO_FIM_MB_MIN` |

Os três últimos são limites de **regressão**, não a meta: ficam logo acima do
que o código de hoje mede (renderer 381 MB, 29,8 FPS na sala completa). A meta
da spec — estabilizar abaixo de 350 MB e 50 quadros por segundo — **ainda não
foi alcançada**; ver "o que o buffer não resolve", abaixo.

A última só vale com `MINUTOS >= 6` (abaixo disso não dá tempo de estabilizar;
a catraca imprime `PULA`).

**Por que isto existe.** Em 30/12/2026 o dono relatou: *"do nada tudo fica
cinza ou até mesmo preto, o app atualiza e a pessoa fica sem poder mexer por
alguns segundos enquanto tudo recarrega"*. A medição mostrou que **não há
vazamento** (heap, nós e listeners ficam parados por 12 minutos) — a sala
estacionava perto de **507 MB** de memória de processo no perfil celular, faixa
em que o sistema mata a aba. Aba morta é exatamente tela cinza, recarga e
alguns segundos sem resposta. No computador os mesmos 507 MB não incomodam
ninguém, e é por isso que lá a sala sempre funcionou melhor.

O controle que separou as causas: rodar com `TAXA=0 HISTORICO=0 GIF_FRACAO=0`
(chat desligado, só o vídeo). A memória subiu igual → o vídeo é o teto, o chat
não. E com o chat ligado o FPS caía de 60 para 30 → o chat cobra quadros, não
memória. **Antes de culpar servidor, chat ou Cloudflare, rode o controle.**

**O que o buffer não resolve (medido em 30/12).** A primeira tentativa foi
apertar o buffer do hls.js no celular. Aprendizados:

1. `maxBufferLength` é só um **piso**. Quem manda é
   `max(8 × maxBufferSize ÷ bitrate, maxBufferLength)`, limitado por
   `maxMaxBufferLength` (ver `getMaxBufferLength` em
   `node_modules/hls.js/src/controller/base-stream-controller.ts`). Com os 60 MB
   padrão de `maxBufferSize` e uma transmissão de 2,9 Mbps, o hls.js guarda
   **165 segundos** de vídeo, não os 20 que o `maxBufferLength` sugere. Por isso
   `maxBufferSize` passou a 12 MB no celular (≈ 33 s).
2. **`backBufferLength: 0` PIORA.** Medido: o renderer foi de 336 MB para 414 MB
   e subindo, porque remover do `SourceBuffer` a cada fragmento fragmenta a
   memória do pipeline de mídia. Ficou em 10 s. Não repetir.
3. **O buffer não é o que segura os ~330 MB.** Com o buffer apertado, o número
   não mudou (385 MB contra 384 MB no mesmo instante). A corrida começa em
   ~300 MB, antes de qualquer buffer: a maior parte é o próprio navegador mais
   o pipeline de decodificação. A alavanca que sobra é **resolução** — menos
   bytes decodificados — e é por isso que existe o teto de 720p no celular.
4. **O medidor não consegue provar o teto de 720p**: a transmissão de teste do
   ffmpeg é de uma variante só e não declara bitrate, então nem o
   `maxBufferSize` nem o `autoLevelCapping` têm o que fazer nela. Na Kick, que
   serve várias qualidades, é onde esse teto deve pesar — e isso só se confere
   numa transmissão de verdade.

**O que o teto de mensagens não resolve (medido em 30/12).** Baixar o teto de
linhas vivas para 60 no celular cortou os nós da tela pela metade (5.956 contra
13.898) e a memória estabilizou (renderer 369 MB, crescimento final negativo),
mas o **quadro por segundo ficou igual: 29,9**. Ou seja: o custo de fluidez do
chat é o trabalho POR MENSAGEM QUE CHEGA (render, medida de âncora de leitura,
`ResizeObserver`, poda), não o número de linhas vivas. Quem for atrás dos 50
FPS deve olhar `ChatBeta.tsx` — `aoRolar` sem freio, `ancoraDaLeitura`
(`querySelectorAll` + `getBoundingClientRect` por quadro) e `podar()` chamado
dentro do gesto de rolagem — e não o teto de mensagens.

Plano e provas: `docs/superpowers/specs/2026-12-30-sala-tv-som-e-travada-design.md`.

## 5. Como testar uma mudança sem publicar

1. Envie a mudança para a branch de trabalho (hoje `claude/nice-euler-1yslj3`).
2. O GitHub Actions roda `preview-sala-tv.yml` e sobe uma **versão de prévia**:
   https://sala-tv-tanstack-start-app.empirerpg-forum.workers.dev
   (o link do log de cada execução também aparece no resumo do Actions).
3. A prévia usa os **mesmos dados de produção** (D1, planilhas, chat): teste
   numa sala de teste, fora do horário de eventos.
4. Publicar de verdade = merge na `main` (o `deploy.yml` publica).
5. **Enquete Nota na prévia** (fase 1d.2): a primeira enquete aberta na prévia já
   reconstrói a `tv_enquete` de produção para aceitar `'nota'` (é o mesmo D1;
   uma vez só, sem perder nada). No Beta, admin: 📊 → **Nota** → "De 7 a 10" →
   Publicar; votar na faixa mostra "Média". Na versão anterior a mesma enquete
   aparece com as notas e o voto conta, mas a folha "Nova enquete" não tem o
   chip Nota. Encerrar manda "🏁 Enquete encerrada: média … · Ver resultado".
   Localmente: `node scripts/navegador/tv-enquete-nota.mjs` (as duas versões) e
   `scripts/rodar-testes-isolados.sh scripts/tv-enquetes-rotas.test.ts` (inclui a
   reconstrução da tabela com enquetes e votos antigos).

## 6. Reações do chat (tabela no Supabase)

As reações do chat (❤️ 🔥 😂 😱 👏 🖤) ficam na tabela `tv_chat_reacoes` do Supabase.
Pôr a reação é direto do app no Supabase; tirar passa pelo servidor
(`POST /api/tv/reacoes/tirar`), que usa o usuário da sessão. Para criar a tabela
(uma vez só):

1. Abrir o painel do Supabase do projeto.
2. Ir em SQL Editor › New query.
3. Colar o conteúdo de `supabase/migrations/20261203_tv_chat_reacoes.sql` e clicar em Run.
   Esperado: "Success. No rows returned".
4. Ir em Database › Publications › `supabase_realtime` e conferir que `tv_chat_reacoes` está marcada.

Já aplicado no projeto do app (Lovable Cloud, `huscomkrgnxbykqijetb`) pelo dono em 04/12: tabela, realtime
e as 2 políticas conferidos. Os passos acima servem para outro ambiente. Rodar de novo não estraga nada. Sem a tabela o app funciona: as reações só não aparecem
(o hook trata erro 42P01/PGRST205 como "sem reações").

Limite conhecido (reações): a política de inserção é aberta, então quem souber chamar o
Supabase direto consegue pôr reação com o `user_id` de outra pessoa. Tirar é protegido (o servidor usa a sessão).

### 6.1 Mensagens do chat só pelo servidor (fase 1d.2, Task 5)

O app não grava mais direto em `tv_chat_messages`: o envio é `POST /api/tv/chat/enviar`
(`backend/src/controllers/tvChatController.ts`; cliente em `src/lib/tv/enviarChat.ts`, usado pelas duas
versões do chat). O servidor exige a sessão (401 sem), grava com a
chave de serviço e **`user_id` = id da sessão** (o `user_id` do corpo é ignorado), então o selo "equipe"
não é imitável. Texto ≤ 500 e nome ≤ 60 (400); não existe mais `tipo` (qualquer `tipo` → 400);
mensagem comum não pode começar com `RC_ARRIVAL::`, `ENQ::` nem `ENQRES::`.

**Todo insert em `tv_chat_messages` passa por `backend/src/services/chatTvInsert.ts`**, que confere as chaves
contra as colunas da tabela (`user_name` obrigatório; coluna inexistente lança). `scripts/chat-tv-colunas.test.ts`
compara a lista com `types.ts` e reprova POST solto no servidor ou `.insert` no app (o `conferir-tv.sh` também).

**Aviso de chegada ao Red Carpet:** é gravado pelo **servidor** em `createRedCarpetPostController`
(`RC_ARRIVAL::id::artista::programa`, `user_id` nulo, depois de salvar o look; qualquer jogador publica).
Falha ao gravar o aviso só é registrada, o look fica salvo. O app não envia mais esse aviso.

**Heartbeat (`POST /api/auth/heartbeat`):** só renova o token (e dá o prestígio do dia e devolve o perfil) com
um Bearer de assinatura válida do MESMO jogador; token vencido há até 60 dias ainda renova
(`verifySessionTokenParaRenovar`; `verifySessionToken` segue estrito). Sem prova: 200 sem token e sem data.
Quem tem login salvo mas nunca recebeu token precisa entrar de novo uma vez.

**Ordem (publicar o app → rodar o SQL no Lovable Cloud → conferir com a consulta de checagem):**

1. Publicar o app com a Task 5 (o app novo já envia pelo servidor, e o envio direto ainda funciona até o SQL).
2. Abrir o Lovable Cloud do projeto › Cloud › Database › SQL (ou o SQL Editor do Supabase).
3. Colar o conteúdo de `supabase/migrations/20261204_tv_chat_insercao_servidor.sql` e rodar.
   Esperado: "Success. No rows returned". Pode rodar de novo sem estragar nada.
4. Conferir com as duas consultas do fim do arquivo (estão em comentário): `pg_policies` sem nenhuma
   linha `INSERT` para `tv_chat_messages`, e `anon_insere = false`, `anon_le = true`.
5. Testar no app: mandar uma mensagem na sala (tem de aparecer) e, na leitura, o chat continua em tempo real.

Rodar o SQL **antes** de publicar derruba o envio de mensagens de quem ainda está com o app antigo aberto.
Desfazer: bloco "DESFAZER" no fim do arquivo SQL.

## 7. Mapa novo da sala (fase 1d)

A sala tem **uma só chave de chat** e o app mostra a sala do Beta só para quem está na versão Beta;
a versão anterior segue com a sala de antes (mesmo código de `tv.tsx`), mas já usa a chave fixa.

### 7.1 Chave fixa (`sala-empire-tv`)
- O chat do Supabase (`tv_chat_messages.programa_id`) usa sempre `sala-empire-tv`
  (`CHAVE_CHAT_SALA` em `src/lib/tv/salaFixa.ts` e `backend/src/services/tvSalaFixa.ts`).
  Mensagem, GIF, enquete (`ENQ::`) e aviso de resultado vivem nessa sala única.
- **Presença, enquetes e Red Carpet continuam presos ao id do programa no ar**, que o **servidor** decide
  (`escolherSalaAtual`, em `tvSalaFixa.ts`; vem em `sala` na resposta da grade, `GET /api/tv/programas`:
  `programaId`, `grupoChave`, `aoVivo`, `proximo`). O cliente não escolhe. "No ar" = grupo da grade com Início real
  (KV `tv-eventos-reais`) e sem Término; com vários, o de Início mais recente. Sem nenhum, vale o status
  "Transmitindo" da planilha só para grupo sem Término que começa entre 12 h atrás e 1 h adiante.
  Nada no ar: `aoVivo: false` e a presença não é contada (a participação só conta o programa que está no ar).
- Endereço: `/tv?sala=ao-vivo`. Links antigos com `?sala=ID` levam para a sala fixa.

### 7.2 Limpeza de 7 dias
- Cron diário (03:00–03:09 de Brasília, `src/server.ts` → `backend/src/services/tvLimpezaChat.ts`) apaga de
  `tv_chat_messages` o que tem mais de 7 dias. Nunca lança; o log do Worker diz `Chat da TV antigo apagado (HTTP …)`.
- As reações (`tv_chat_reacoes`) saem junto: a tabela tem `ON DELETE CASCADE` na mensagem.

### 7.3 Sala do Beta (arquivos)
| Parte | Arquivos |
|---|---|
| Sala (vídeo, faixa, fileira, coluna) | `src/components/EmpireTV/beta/SalaBeta.tsx`, `VideoTopoBeta.tsx`, `FaixaPrograma.tsx`, `FolhasSala.tsx` |
| Chat compacto, linhas, menu da mensagem | `ChatBeta.tsx`, `LinhaChatBeta.tsx`, `MenuMensagem.tsx`, `CaixaMensagemBeta.tsx`, `FaixaEnqueteBeta.tsx`; dados em `useChatSala.ts`; regras puras em `src/lib/tv/*` |
| Aba Início › Empire TV, calendário, Red Carpet guardado | `AbaEmpireTV.tsx`, `CalendarioTV.tsx` (`src/lib/tv/calendario.ts`), `RedCarpetCarouselBeta.tsx` |
| Lembrar | `SinoLembrar.tsx`, `FolhaLembrar.tsx`, `useLembretesTV` |
| Notificações | `src/components/Notificacoes/*` (tela `/notificacoes`) e `NotificationBell.tsx` |
| Servidor da sala | `backend/src/controllers/tvSalaController.ts` (reações, denúncia, lembretes), `backend/src/services/tvLembretes.ts`, `tvSalaFixa.ts`, `tvLimpezaChat.ts` |

### 7.4 Reações
- Tabela `tv_chat_reacoes` (Supabase; ver seção 6, "Reações do chat": migração manual
  `supabase/migrations/20261203_tv_chat_reacoes.sql`). Pôr = direto do app no Supabase; tirar =
  `POST /api/tv/reacoes/tirar`. Segurar a mensagem abre o menu com os 6 emojis; tocar no chip tira/põe a sua.
- Custo: mensagem nova ao vivo **não** lê reações; reação de outra pessoa chega pelo tempo real (um canal,
  sem leitura nova). Só a 1ª carga e a volta do segundo plano leem em lote (1 pedido). Teste de carga:
  `VERSAO=beta node scripts/navegador/tv-estresse.mjs --checar` (0 leituras de reações na rajada).
- Medição de uso: tirar reação (`POST /api/tv/reacoes/tirar`) e os lembretes (`POST /api/tv/lembretes`) são ação
  da pessoa e por isso **não** estão em `IGNORADOS` (`src/lib/uso/coletor.ts` explica); pôr reação é direto no
  Supabase (não passa pelo coletor).

### 7.5 Denúncias
- Segurar a mensagem de OUTRA pessoa › **Denunciar** › confirmação › `POST /api/tv/chat/denunciar`
  (`{ mensagemId, … }`; a pessoa vem da sessão, autor/nome/texto vêm do Supabase, nunca do cliente).
- Grava uma linha na aba **`Denuncias_TV`** da planilha principal (criada sozinha se faltar; colunas:
  id, quando, mensagemId, autor, autorId, texto, programa, denunciante, denuncianteId) e avisa o admin
  com a notificação `denuncia_tv` (sino e tela Notificações). Denunciar a mesma mensagem duas vezes não
  duplica; a própria mensagem não pode ser denunciada. Quem modera apaga/age fora do app.

### 7.6 Lembretes e cron
Detalhe na seção 8, "Sininho Lembrar". Resumo do que importa na manutenção:
- Cron `*/10`: **nenhum lembrete some sem aviso.** O **sino** de todos os vencidos vai numa chamada só à
  planilha (até **200** por execução, lidos pelo índice; acima disso, o resto vai na rodada seguinte, sem
  descartar nenhum). O **push** sai de uma fila própria, **8 por execução** (cada push gasta ~3 a 5 chamadas),
  até 1 h depois do início do programa; depois disso o push é descartado (o sino já chegou).
- **Conciliação horária** dos pendentes dos próximos 2 dias; a cada vencimento o cron confere a grade
  (leitura **estrita** `readProgramasEstrito`: planilha fora do ar ou grade vazia = não apaga nem avisa nada).
- **Grade estrita:** programa que sumiu da grade lida de verdade = lembrete apagado sem avisar; horário
  mudado = `aviso_em` recalculado.
- Turnê não tem sino (decisão do dono, 04/12); só programas da TV.

### 7.7 Notificações (tela do Beta)
- Sino do Beta abre `/notificacoes` (entrada nova no histórico); a versão anterior abre o painel de sempre.
- **Tocar numa notificação marca só ela como lida** (`POST /api/notificacoes/marcar-lida { tgId, id }`);
  "Marcar todas como lidas" usa `/api/notificacoes/marcar-lidas` (o painel antigo continua assim).
- Tipos com ícone próprio: comentário no Fórum, curtida e comentário no Social, reporte do Beta,
  denúncia da TV, lembrete da TV. Turnês e Imprensa não aparecem (sem fonte no servidor).
- Pendência de segurança: toda a família `/api/notificacoes/*` confia no `tgId` do corpo (pré-existente);
  endurecer pela sessão (`verifySessionToken`) é tarefa à parte.

### 7.8 Como testar
Com app em `:8799` (`bun run build && bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799`):
1. **Tudo de uma vez:** `scripts/conferir-tv.sh 2>/dev/null | grep -v "^        "` → uma linha por etapa e `TUDO OK`.
   Precisa também da base da fase em `:8796` (`BASE_ANTERIOR`; `BASE_SALA` aponta para a mesma base desde a fase D,
   porque a sala fixa já existe no merge-base `0e56c0a7`),
   para o `anterior-igual` (versão anterior idêntica). `PULAR=navegador` roda só tsc e testes.
2. **Roteiros** (`scripts/navegador/`, cada um com 0 erro de console):
   `casca-1d.mjs` (toda entrada nova nas duas versões), `tv-beta-aba`, `tv-beta-lembrar`, `tv-beta-voltar`,
   `tv-beta-chat`, `tv-beta-menu`, `tv-beta-formas`, `tv-beta-notificacoes`, `tv-enquete-nota` (Nota nas duas versões), `tv-beta-auditoria` (toque ≥ 44 px, contraste AA, rolagem lateral e "…" em 320/390/1300 e deitado; pendências aceitas = exceções nomeadas no roteiro),
   `tv-estresse.mjs --checar`.
3. **Capturas protótipo | app** com legenda: `CENAS=tv-menu,tv-sala,… LEGENDAS=arquivo.json node scripts/navegador/lado-a-lado.mjs`.
4. **Testes de unidade:** `bun test src` e `scripts/rodar-testes-isolados.sh` (os que usam `mock.module`);
   dois testes de espelho pedem um CSV local e falham igual na base.
5. **Sem publicar:** link de prévia (seção 5).

## 8. Sininho "Lembrar" (fase 1d, Task 14)

- Tabela D1 `tv_lembrete` (criada sob demanda, `backend/src/services/tvLembretes.ts`): uma linha por pessoa e programa; índice `(enviado_em, aviso_em)`.
- `GET/POST /api/tv/lembretes` (`tvSalaController.ts`): a pessoa vem da sessão; início e título vêm da grade (o mais cedo entre segmentos com o mesmo id), nunca do cliente. `antecedencia_min: null` apaga.
- Cron `*/10` (`src/server.ts`): `enviarLembretesVencidos` faz duas coisas por execução, sem que nenhum lembrete suma sem aviso:
  - **Sino:** lê pelo índice até **200** vencidos (`LIMITE_SINO`), confere com a grade, marca `enviado_em` (instrução condicional com `RETURNING`, agrupada por programa e horário: duas rodadas nunca pegam o mesmo) e grava o sino de **todos numa chamada só** à planilha (`registrarNotificacoesEmLote`, append em lote na aba `Notificacoes`). Se a planilha falhar, a marca volta inteira: nada fica como enviado sem o sino gravado, e tudo sai na rodada seguinte. Acima de 200 vencidos, o resto vai 10 min depois (300 no mesmo horário = 200 + 100 em duas rodadas). Sino atrasado (por exemplo, depois de a planilha ficar fora do ar) chega mesmo assim, com o texto "começou".
  - **Push:** os marcados entram numa fila (`push_pendente = 1`, coluna criada sozinha com `ALTER` idempotente; índice `(push_pendente, aviso_em)`). Saem **8 por execução** (`LIMITE_PUSH`; cada push gasta ~3 a 5 chamadas: KV + 1 fetch por aparelho, e a execução divide o limite com os outros jobs — `src/cronJobs.ts`), os mais antigos primeiro, numa instrução só (`UPDATE … RETURNING`, nunca o mesmo duas vezes). Push de programa que começou há mais de 1 h é descartado (o sino já chegou); com muita gente no mesmo horário, o push dos últimos pode não chegar (8 por rodada ≈ 56 até 1 h depois do início em "Quando começar"), o sino sempre chega.
  - Por isso a folha diz "por volta da hora escolhida". Trocar a antecedência zera `enviado_em` e a fila do push. Apaga enviados há mais de 2 dias. O aviso é a notificação `lembrete_tv`.
- Acompanha a grade (spec 6.16): quando há lembrete vencido o cron lê a grade UMA vez (cache do Sheets, `gradeParaLembretes`) e confere os lembretes (uma instrução por programa e horário, não por pessoa): programa que saiu da grade = apagado sem avisar; início mudou = `aviso_em` recalculado (adiado não avisa na hora antiga; o texto usa a hora atual da grade); grade fora do ar ou vazia (a leitura é ESTRITA: `readProgramasEstrito`, que lança em vez de devolver lista vazia) = nada é apagado nem avisado, fica para a rodada seguinte. Uma vez por hora (ciclo da hora) `conciliarPendentes` recalcula os pendentes dos próximos 2 dias (pega programa adiantado ou cancelado). Lê os 50 de aviso mais próximo; acima de 50 pendentes, os mais distantes são conferidos nas passadas seguintes.
- Vários segmentos com o mesmo id valem como um programa que começa no mais cedo (servidor `inicioDosProgramas`, cliente `linhaDoLembrete`, mesma regra). POST de programa que já começou = 400.
- Cliente: `useLembretesTV` (sem `refetchInterval`), `SinoLembrar` e `FolhaLembrar` em `src/components/EmpireTV/beta/`. Só no Beta; sino no cartão "Próximo:" e nos programas da TV de Próximos eventos.

## 9. Histórico desta entrega (PR #956)

- Participação pelo tempo (D1), botões de admin Início/Término.
- Chat novo (layout por aparelho, rolagem, gestos, sala no endereço).
- Enquetes no chat (anônima/pública, só no fim, encerramento automático, CSV).
- Player do app com som em um toque, troca para a Kick, volta automática.
- Economia: grade + Kick num pedido; 60 s dentro da sala; círculo lê só a
  linha da pessoa; enquetes só atualizam com enquete aberta (a cada 10 s);
  enquete antiga da planilha desligada.
- Controles do vídeo minimalistas (somem sozinhos).
- Social: legenda opcional em Story/Feed/TikTok com mídia (correção no
  servidor; não é da sala, mas foi junto).
