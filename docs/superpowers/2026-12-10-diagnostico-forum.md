# Diagnóstico do Fórum (10/12/2026) — só leitura, sem conserto

Método: leitura de código + dois comandos descartáveis (`bun scripts/suspense-vazio.ts`; um script em
`/tmp/claude-0/s/933868245220/scratchpad/rq.ts` que reproduz o comportamento do React Query v5) + `bun test src/lib/forum/`
(71 passam). Nada de servidor, build, navegador ou `conferir-tv.sh`. Onde não há evidência está escrito "não verificado".

Limite geral da evidência: **nenhum tempo real (ms) foi medido aqui.** O campo `ms` de `scripts/navegador/custo-servidor.json`
é, nas palavras do próprio arquivo, "piso medido com Google e D1 falsos; ms não é latência real"
(`custo-servidor.json`, campo `nota`). Eu só uso `sheets`/`d1`/`inteiras` como contagem, nunca `ms` como duração.

Qual versão o dono usa (Beta ou "anterior") **não verificado**: `src/routes/empire-play.forum.tsx:35-43` escolhe pelo
`estado.versao` que vem do servidor por jogador (`/api/beta/estado`); o padrão sem escolha é "beta" quando o modo não é
"desligado" (`src/lib/beta/regras.ts:48-49`), e o estado seguro é "anterior" (`regras.ts:73-79`). Cubro as duas.

---

## Bloco A — "sem dados": o caminho exato

### A.0 O texto literal "Sem dados agora." NÃO existe no Fórum
`grep -rn -i "sem dados" src backend/src` só acha o literal em `PlaylistsInicio.tsx:93,220`, `TelaPlaylist.tsx:281`,
`VitrineClipes.tsx:233`, `charts.tsx:304,363`, `TelaPlaylistAoVivo.tsx:287` — nenhum é do Fórum. Se o dono viu exatamente
"Sem dados agora." foi nessas telas (não verificado onde). No Fórum o equivalente visual são estas telas de "vazio":

| Texto na tela | Onde | Quando aparece |
|---|---|---|
| "Nenhum tópico encontrado para esta categoria." | `ForumBeta.tsx:310-313` e `Forum.tsx:2394-2398` | lista filtrada vazia |
| "Nenhum comentário registrado ainda. Seja o primeiro a avaliar!" | `ListaComentarios.tsx:62-66`, `Forum.tsx:2022-2024` | `comentarios.length === 0` |
| "Nenhum comentário ainda. Seja o primeiro a avaliar!" | `CartaoComentarios.tsx:51` | idem |
| "Tópico não encontrado" / "Esse link aponta para um tópico que não existe mais." | `CabecalhoLancamento.tsx:121,258-259` | servidor devolveu 404 |
| contagem/último comentário/🏆/✓ simplesmente ausentes | `ForumBeta.tsx:76-89,90,69`; `useListasForum.ts:83,85` | resumo/premiações/meus-comentários falharam |

### A.1 A tela distingue "falhou", "vazio" e "dado incompleto no D1"?
**Parcialmente — e as três tabelas onde isso falha são a causa provável do "às vezes".**

**(1) Fórum anterior: falha e vazio são o MESMO estado, sem botão de tentar de novo.**
`Forum.tsx:528-548`: `.then(res => res.ok ? res.json() : null)` → `list = []`; no `.catch` faz `setItems([])`
(`Forum.tsx:543-548`); a renderização é `loading ? … : filteredItems.length === 0 ? "Nenhum tópico encontrado…"`
(`Forum.tsx:2390-2398`). Ponto onde os dois caminhos se juntam: `Forum.tsx:536-545` (resposta 5xx → `null` → `[]`,
e exceção → `[]`). Não há `retry`, nem mensagem de erro, nem botão. **Isto é a causa direta para quem está na versão anterior.**

**(2) Beta, lista: distingue, mas com 3 buracos.**
- O hook separa os casos (`useListasForum.ts:95-100`): `erro` só quando as TRÊS listas falham; falha parcial vira o aviso
  "Não deu para carregar X" com "Tentar novamente" (`ForumBeta.tsx:281-288`).
- **Buraco 1 — falha em segundo plano derruba a lista boa.** Todas as consultas têm `retry: false`
  (`useListasForum.ts:14`, `useResumoForum.ts:19`) e `staleTime` de 5 min (`consultas.ts:3-5`). Quando o jogador volta ao
  Fórum depois de 5 min (cache velho mas ainda guardado: `gcTime` = 5 min, `router.tsx:12`, não é sobrescrito em
  `opcoesConsulta`), a lista aparece do cache e o React Query refaz a busca. Se essa busca falhar, o status vira `error`
  **mesmo com os dados antigos presentes e `isSuccess` vira false**. Provado por execução
  (`/tmp/claude-0/s/933868245220/scratchpad/rq.ts`, @tanstack/query-core do repositório):
  ```
  1a carga:        success true  [1,2,3]
  refetch falhou:  { status: "error", isSuccess: false, isError: true, isPending: false, data: [1,2,3] }
  ```
  Em `useListasForum.ts:95` `algumaChegou = abas.some(q => q.isSuccess)` fica false, então `erro` (linha 100) fica true se
  as três refetches falharem, e `ForumBeta.tsx:305-309` troca a lista toda pela tela de erro, mesmo tendo a lista em cache.
  Com falha em só uma das três, `faltando` acusa "Não deu para carregar Vídeos" embora os vídeos antigos continuem na lista.
- **Buraco 2 — aba com falha + categoria escolhida = mensagem de vazio.** Quem está em "Vídeos" e os vídeos falharam vê o
  aviso E "Nenhum tópico encontrado para esta categoria." (`ForumBeta.tsx:281-288` + `310-313`): a segunda frase mente.
- **Buraco 3 — "meus comentários" falho vira "você ainda não comentou" em todos.** O backend engole o erro:
  `forumController.ts:1280-1282` (`.catch(() => [])` nas 3 abas) e responde `success:true, data:[]` (`:1297-1300`). No cliente
  `comentados = new Set([])` (não `null`, `useListasForum.ts:75`), então `LinhaTopico` mostra "você ainda não comentou" em
  toda linha (`ForumBeta.tsx:90`) e some o ✓. Sem aviso (o aviso `avisoMeusComentarios` só cobre falha HTTP, `useListasForum.ts:103`).
- Resumo e premiações falhando são silenciosos por desenho (`useResumoForum.ts:1-3`, `useListasForum.ts:83,85`): a linha
  perde contagem/último comentário/🏆 sem nenhum aviso. Isso é "sem dados" parcial por linha.

**(3) Página do tópico (Beta): o cliente é correto; o SERVIDOR é quem transforma falha em vazio.**
O cliente separa 404 de falha, tenta de novo uma vez (700 ms) e mostra "Não deu para carregar… Tentar de novo"
(`topico.ts:107-133,180-181`, `CabecalhoLancamento.tsx:262-266`). Mas o servidor devolve vazio/404 sem que tenha havido ausência:
- `empirePlayController.ts:2372-2378`: `lerMusicVideosComoObjetos().catch(() => [])`, `lerAlbunsComoObjetos().catch(() => [])`
  e, para música, `sheetsService.readSheetObjects(...).catch(() => [])`. Falha de leitura → `mediaRecords = []` →
  `targetMediaIndex === -1` → **404 "Tópico não encontrado."** (`:2477-2482`) → o cliente trata 404 como definitivo e
  mostra "Esse link aponta para um tópico que não existe mais." (`topico.ts:115`, `CabecalhoLancamento.tsx:258-259`).
- `/api/forum/comments` (a "reserva" que o cliente chama quando a rota principal veio sem comentários, `topico.ts:155-177`):
  `forumController.ts:1168-1170` engole erro das 3 abas com `.catch(() => [])` e o resultado vazio é **guardado em cache
  15 s como se fosse bom** (`:1204-1209`, `COMENTARIOS_CACHE_TTL_MS = 15_000` em `:40`). Resposta: `success:true, data:[]`
  (`:1241-1246`) → "Nenhum comentário registrado ainda".
- As premiações: `awardsController.ts:171-173` engole falha por prêmio (`.catch(() => [])`) e `lerOuMontar` grava o resultado
  PARCIAL no KV por 30 min (`cacheKv.ts:87-96`, `TTL_CACHE_COMPARTILHADO_S = 30*60`): uma cota estourada durante a montagem
  deixa os 🏆 faltando para todos por até 30 min.

**Origem da intermitência ("às vezes"):** o próprio código documenta o mecanismo. `googleSheetsService.ts:488-503`:
"um pico passageiro … derrubava a leitura na hora, e a maioria dos controllers engole esse erro (`.catch(() => [])`),
fazendo a tela parecer 'sem dados' pro jogador". A leitura agora lança erro depois de 3 tentativas + GViz
(`googleSheetsService.ts:556-566`), mas 19 chamadas em `empirePlayController.ts`, 14 em `forumController.ts` e 4 em
`awardsController.ts` ainda convertem esse erro em `[]` (`grep -c "catch(() => \[\])"`). Que a cota do Sheets de fato
estoura nas horas em que o dono viu "sem dados": **não verificado** (precisaria dos logs do Worker / `registrarLogSistema`).

### A.2 `forumD1Incompleto.ts` (lido inteiro)
Não é a causa de "sem dados" tal como está. Ele só **evita** esconder comentário: quando o espelho de UM comentário falha,
marca no KV (`forum:d1-incompleto:<tipo>:<id>`, 30 dias, `forumD1Incompleto.ts:19-30`) e o caminho rápido do tópico
(`empirePlayController.ts:2163-2169` para música; `:2268-2272` para álbum) passa a ler da planilha. Consequências:
- É **a razão de o tópico marcado ficar lento por até 30 dias** (cai no caminho Sheets, Bloco B), não de ficar vazio.
- Falha silenciosa: `topicoD1Incompleto` devolve `false` se o KV falhar (`:41-43`) e `marcarTopicoD1Incompleto` não lança
  (`:33-38`); se a marcação em si falhar, o tópico fica sem o comentário até a sincronização — o próprio arquivo admite
  (`:5-9`). Não consegui provar quantos tópicos estão marcados hoje (precisa de `kv list` da chave `forum:d1-incompleto:`):
  **não verificado**.
- O atalho de música só vale com `linhasD1.length > 0` (`empirePlayController.ts:2184`): tópico com 0 comentário no D1
  NUNCA usa o D1 para comentários (comentário do código `:2139-2146`: "0 linhas no D1 não prova 'sem comentário'").

### A.3 `retry`, `staleTime`, `gcTime`, `opcoesConsulta` (resumo)
| | Valor | Onde |
|---|---|---|
| `retry` das 7 consultas da lista | `false` | `useListasForum.ts:14`, `useResumoForum.ts:19` (padrão do app é `retry: 1`, `router.tsx:13`, sobrescrito) |
| `staleTime` | 300 000 ms (5 min) | `consultas.ts:3-5` |
| `gcTime` | 5 min (padrão do app; não sobrescrito) | `router.tsx:12` |
| `refetchOnWindowFocus` | false para "catalogo" | `consultas.ts:14` |
| Timeout do `fetch` das listas | **nenhum** | `useListasForum.ts:17-24` (contraste: tópico tem 35 s, `topico.ts:78,81-85`). Um pedido pendurado deixa o esqueleto para sempre; se a plataforma corta antes: não verificado |

O que acontece ao voltar depois do cache: dentro de 5 min da busca → mostra sem pedir; entre 5 e 10 min → mostra do cache e
refaz (Buraco 1 acima se falhar); depois de ~10 min fora → `gcTime` já descartou, esqueleto e 7 pedidos do zero.
Página do tópico: **não usa React Query** (`useTopicoBeta.ts:24-66` é `useState`+`useEffect`): sem cache nenhum, sempre do zero (Bloco C).

---

## Bloco B — lentidão: onde o tempo vai

### B.1 Pedidos por abertura (contagem do código)
**Lista do Fórum no Beta** (monta em `ForumBeta.tsx:203` → `useListasForum.ts:60-73`): **7 pedidos HTTP em paralelo**, nenhum
depende de outro (`enabled` de "meus comentários" só espera o login do `localStorage`, `useJogador.ts:20-26`):

| Rota | sheets | d1 | abas lidas inteiras | Observação |
|---|---|---|---|---|
| `/api/empire-play/musicas` | 1 | 1 | `Musicas` | dados de `custo-servidor.json`; com D1 de verdade a leitura é o D1 (`SELECT * FROM musicas`, ~1.000 linhas, cache de 60 s por isolate, `empirePlayController.ts:108-120`) — o 1 de Sheets é o fallback com D1 falso |
| `/api/empire-play/videos` | 1 | 1 | `Music Videos` | idem |
| `/api/empire-play/albuns` | 2 | 1 | `Albuns`, `Musicas` | |
| `/api/forum/resumo` | 0 | 4 | — | reconstrói a partir de 3 abas de comentários quando vencido (`forumResumo.ts:123-138`) |
| `/api/forum/meus-comentarios` | **3** | 1 | `Comentarios_Albuns/MV/Musicas` (A:H) | **sem KV nem cache próprio**, 3 leituras por jogador a cada abertura (`forumController.ts:1280-1282`) |
| `/api/awards/todos` | **9** (piso) | 0 | `Awards` + 1 aba por prêmio | cache KV 30 min (`awardsController.ts:160-162`); 1 leitura por prêmio listado |
| `/api/presave/banners-ativos` | 2 | 0 | — (`PreSave_Album!A2:U20000 x2`) | |

Soma do piso medido: **18 leituras de Sheets e 7 de D1** por abertura fria — com o ressalva de que Musicas/Videos/Albuns
só leem Sheets quando o D1 devolve 0 linha (D1 falso), então em produção o número de Sheets é menor (não medido).
Todas as respostas são o catálogo INTEIRO (campos `lyrics`, `syncedLyrics`, `description` em cada item:
`empirePlayController.ts:640-660`, interface `EmpirePlayCleanItem`), embora a lista só use título/capa/artista/ids.
Tamanho em bytes: **não medido**. Mais o JS: rota → chunk `ForumBeta` (`empire-play.forum.tsx:8,48-50`, `lazy`) → só então as consultas começam.

**Lista do Fórum anterior** (`Forum.tsx`): 1 lista da aba (`:512-557`) + meus comentários (`:560-571`) + premiações (`:578-583`),
sem resumo nem pre-save, todos por `useEffect`+`fetch` (nada de cache): **trocar de aba (Músicas/Vídeos/Álbuns) refaz o pedido do
zero** (`:512-557`, `setLoading(true)` → caixa "Carregando tópicos da comunidade…" `:2390-2393`).

**Abrir um tópico (Beta)**, em ordem e com dependência:
1. (1ª vez na sessão) baixar o chunk de `PaginaLancamento` (`ForumBeta.tsx:37`, sem pré-carga);
2. `GET /api/empire-play/forum/<aba>/<id>` (`topico.ts:111-117`), timeout 35 s; falha ≠404 → espera 700 ms e repete (`:126-129`);
3. **se vier sem comentários** (todo tópico novo): `GET /api/forum/comments?…` — pedido SEQUENCIAL que relê as 3 abas de
   comentários (`topico.ts:155-177`; `forumController.ts:1167-1170`);
4. `fetchExtraMaterial(codigoUnico)` só começa **depois** que o passo 2 devolve `codigoUnico` (`PaginaLancamento.tsx:126,134`;
   `ExtraMaterial.tsx:76-95` — `useState`+`useEffect`, sem cache);
5. em paralelo ao 2: premiações (cache da lista), "salvos", "meus artistas", `useListaForumCrua("videos"/"albuns")` (reaproveitam o cache da lista).

### B.2 A cascata mais custosa
**Tópico sem comentário no D1**: `topico.ts:112-177` (rota principal → reserva `/api/forum/comments`) + `PaginaLancamento.tsx:134`
(material extra). Até 3 idas ao servidor em fila, mais 700 ms de espera se a 1ª falhar. A rota principal desse caso é a lenta:

`getEmpirePlayForumTopicController` (`empirePlayController.ts:2054+`), música com 0 comentários no D1:
- o atalho do D1 não vale (`:2164,2184`) → cai no caminho Sheets (`:2368+`);
- lê **`readMusicasFromD1()` direto — a tabela `musicas` inteira**, sem passar pelo cache de 60 s do catálogo (`:2372-2374`);
- lê `Comentarios_Musicas` (A:H) **sem cache** (`:2397-2406`, `readSheetObjectsWithRowIndex`) + 3 abas "legado" via KV (`:2407-2420`) + mapa de fotos;
- cruza com `EDIÇÃO CHARTS` (F e BD) para as semanas (`:2506`, em cache de 60 s por isolate);
- `custo-servidor.json` (rota `/api/empire-play/forum/musicas/abc`, resposta 404 com dados falsos): **4 abas inteiras**
  (`Comentarios`, `Comentarios_EmpirePlay`, `Comentarios_Musicas`, `Topicos_EmpirePlay`) e 2 D1. Para vídeo: 2 abas; para álbum: 2 abas + 1 D1.
  Esses números são PISO e de rota que dá 404 (não percorre o cruzamento com `EDIÇÃO CHARTS` nem o resto): o custo real do
  caminho feliz é ≥ esse (`medir-custo-servidor.ts`, comentário "número é PISO … nunca menos").
- **Tópico com ≥1 comentário no D1 (música)** usa o atalho: 2 consultas indexadas (`idx_musicas_id_topico`,
  `musicasDbService.ts:82`; `idx_comentarios_musicas_topico`, `comentariosMusicasDbService.ts:36`) + semanas — barato.
  Ou seja: **o tópico mais comentado abre rápido e o tópico novo (0 comentário) abre devagar.** Isso é exatamente o inverso
  do que o dono espera numa primeira visita.
- Álbum: atalho do D1 só se `albuns:leitura-d1` estiver DESLIGADO (`:2270`); com ela ligada vai pelo caminho normal que lê "do
  espelho completo no D1" (`:2257-2262`). Vídeo: atalho só com a chave KV `videos:forum-rapido` ligada (`:2235`).
  Estado dessas chaves em produção: **não verificado**.

### B.3 Rota que lê planilha quando poderia ler D1
- `/api/forum/meus-comentarios`: 3 abas inteiras do Sheets (A:H) por jogador, sem cache; já existem espelhos
  `comentarios_musicas`/`comentarios_albuns` no D1 (`comentariosMusicasDbService.ts`), mas o espelho de vídeo/álbum e a
  cobertura completa **não verificados**; a spec §8.6 nomeia a pendência: "`Comentarios_Musicas` na rota do tópico … precisa
  de espelho no D1, do tamanho da migração de álbuns" (`docs/superpowers/specs/2026-11-27-orcamento-d1-e-requisicoes.md`, §8.6).
- `/api/forum/comments` (reserva): 3 abas A:G inteiras, cache de 15 s por isolate (`forumController.ts:40,1167-1208`).
- `/api/forum/resumo` ao reconstruir: as mesmas 3 abas (`forumResumo.ts:123-138`); **quem pega a reconstrução espera por elas**
  (os outros recebem o guardado, `:117-121`). Intervalo mínimo 10 min (`INTERVALO_MS`, `forumResumo.ts:14`).
- Medido: `/api/awards/todos` 9 leituras — só quando o KV de 30 min expira.

### B.4 O que NÃO é lentidão do servidor
`ms` de `custo-servidor.json` ficou entre 1 e 24 para as rotas do Fórum — não significa nada (Google/D1 falsos). O tempo real
de cada rota **não foi medido**; sem isso não dá para dizer quanto da espera é servidor, rede ou renderização. Ver hipótese 5.

---

## Bloco C — fluidez: por que não é "clica > carrega tudo"

### C.1 Sequência real entre o clique e o conteúdo (Beta)
1. Clique na linha → `abrir(t)` guarda a rolagem e chama `abrirOutro({ tipo, id, origem })` (`ForumBeta.tsx:427-430`):
   **só `tipo` e `id` passam para a página.** Título, capa, artista, ano — que a linha já tem — são jogados fora
   (`TopicoLista` os possui: `ForumBeta.tsx:44-49`).
2. A lista é escondida na hora (`ForumBeta.tsx:452`, `className="hidden"` com `pilha.length`).
3. A página é `lazy` com **`<Suspense fallback={null}>`** (`ForumBeta.tsx:37,467`) e o chunk não é pré-carregado
   (única importação: `ForumBeta.tsx:37` e `empire-play.album.$id.tsx:8`; nenhuma chamada a `import()` antecipada, `grep`).
   Na 1ª abertura da sessão: lista some e a tela fica **sem conteúdo nenhum** até o chunk chegar. A catraca
   `bun scripts/suspense-vazio.ts` → `total: 0` **não pega isso**: ela exclui de propósito `fallback={null}`
   (`scripts/suspense-vazio.ts:11-15,26-29`).
4. Página monta: cabeçalho com título vazio (`PaginaLancamento.tsx:296` `titulo = dados?.titulo ?? ""`) + esqueleto do
   cabeçalho (capa 210×210, `CabecalhoLancamento.tsx:126-134`) + "Carregando comentários..." em duas caixas
   (`CartaoComentarios.tsx:41`, `ListaComentarios.tsx:45-50`).
5. **Só agora** o `useEffect` de `useTopicoBeta` dispara o pedido (`useTopicoBeta.ts:59-66`): dado buscado DEPOIS do clique
   e DEPOIS da montagem; sem prefetch.
6. Chega o tópico → cabeçalho real; se 0 comentários → 2º pedido; chega `codigoUnico` → 3º pedido (material extra: Shop/Info/Visual).

### C.2 Checklist específico
| Pergunta | Ocorre no Fórum? | Evidência |
|---|---|---|
| Dado só buscado depois do clique, sem prefetch | **Sim** | rota sem `loader` (`empire-play.forum.tsx:10-17`); `defaultPreload: "intent"` (`router.tsx:24`) pré-carrega só o código da rota; pedidos do tópico só em `useTopicoBeta.ts:59-66`. Nenhum `prefetchQuery`/`ensureQueryData` no app (`grep`: 0 resultados em `src`) |
| Lista tem os dados do item e não os repassa | **Sim** | `ForumBeta.tsx:427-430` |
| Chunk da página não pré-carregado + fallback vazio | **Sim** | `ForumBeta.tsx:37,467`; `suspense-vazio.ts` → `total: 0` por exclusão de `null` |
| Esqueleto com altura diferente do conteúdo (pula layout) | **Provável, não medido** | 3 desenhos em sequência: `EsqueletoTela` linhas `h-16` sem cabeçalho (`EsqueletoTela.tsx:53-58`, usado em `empire-play.forum.tsx:33,43`) → esqueleto do `ForumBeta` com linhas ≈92 px e título/abas já presentes (`ForumBeta.tsx:291-304`) → linhas reais de altura variável (título 1–2 linhas + selos + caixa do último comentário + contagem + "você ainda não comentou" + "Acessar", `ForumBeta.tsx:57-98`). Alturas inferidas pelas classes, **sem medir CLS**. Além disso a linha cresce quando chegam, em momentos diferentes, `resumo` (`:76-89`), `meus-comentarios` (`:90,100`), `premios` (`:69`) e `presave` (`:74`) |
| Cada aba busca do zero | **Beta: não** (as 3 listas vêm de uma vez e a aba é filtro local, `ForumBeta.tsx:209-219`); **versão anterior: sim** (`Forum.tsx:512-557`) |
| Tópico reaberto busca do zero | **Sim** | `useTopicoBeta` é `useState`+`useEffect`, sem cache (`:24-66`); o material extra idem (`ExtraMaterial.tsx:74-95`). Reabrir o mesmo tópico repete pedido e esqueleto |
| Rolagem perdida ao voltar | **Beta: tratada** (`ForumBeta.tsx:424-446`, com `scrollTo` duas vezes); **mas** é `useEffect`, não `useLayoutEffect` — um quadro pode pintar no topo antes do salto (inferido, não medido). **Anterior: perdida** — a lista é desmontada ao abrir o tópico (`Forum.tsx:1233,2253`) e não há código de restauração (`grep scrollTo` só acha letra sincronizada, `:240`) |
| `<Suspense>` com caixa vazia | **Catraca diz 0** (`bun scripts/suspense-vazio.ts` → `total: 0`), **mas há `fallback={null}` não contado** em `ForumBeta.tsx:467` (efeito: ver C.1.3) |
| Trocar de aba remonta a árvore | **Não no Beta** (estado `f` local, mesma árvore); **no anterior** o `useEffect([activeSubmenu])` zera tópico, tag e filtro e recarrega (`Forum.tsx:512-521`) |
| Segundo clique necessário | **Não verificado** (nenhum indício no código lido) |
| Lista sem janela de renderização | **Sim** | `visiveis.map(...)` renderiza todas as linhas (`ForumBeta.tsx:326-328`), nenhuma `slice`/virtualização/paginação (`grep` só acha `.slice` de data em `lista.ts:65`); `LinhaTopico` não é memoizada (`:44`) e `filtrarLista` roda a cada tecla (`:207-212`). Quantidade de linhas em produção: **não verificado** (a spec cita ~1.000 músicas, `…orcamento-d1…md` §1, fora vídeos e álbuns) |

### C.3 Diferença para "um site que clica e carrega tudo"
Nesse tipo de site o clique já tem o dado em mãos (ou o pré-buscou ao passar o dedo) e a nova tela nasce preenchida com o que
a lista já sabia. Aqui a página nasce vazia, busca em série (tópico → reserva de comentários → material extra) e cada
etapa chega separada, com o conteúdo "montando por pedaços". É escolha de implementação (C.1.1, C.1.5), não limite do plano.

---

## Bloco D — o que é limite real e o que é escolha

### D.i Imposto pelo plano gratuito (spec `2026-11-27-orcamento-d1-e-requisicoes.md`)
- D1: 5 M linhas lidas/dia e 100 mil gravadas (§ "Limites"); Workers: **100 mil requisições/dia** (cada pedido de API conta; arquivo
  estático não). Cada prefetch é uma requisição a mais — prefetch em toda linha visível é a forma de estourar o teto.
- KV: 1.000 gravações/dia ⇒ TTL do cache compartilhado ≥ 30 min (§8.2; "TTL mais curto … precisa recalcular esta tabela").
  É por isso que premiações/legado ficam 30 min "parados".
- Sem cache compartilhado do D1 entre pedidos e sem cache da Cloudflare em `workers.dev` (§5): cache por isolate (60 s) é o que
  sobra e **não amortiza entre isolates**.
- Cota do Google Sheets por minuto: externa; vem do plano da Google, não do Cloudflare (`googleSheetsService.ts:488-503`).
- Conta atual da spec §8.4: nenhum teto é ultrapassado no cenário de 500 jogadores/dia. **O Fórum não aparece como consumidor
  dominante nessa conta; a conta do Fórum em separado não existe** (número de pedidos/dia do Fórum: não verificado).

### D.ii Escolha de implementação, mudável dentro do orçamento (nenhum número abaixo foi medido)
1. Passar `titulo/capa/artista` da linha para a página (zero pedido novo) — C.1.1.
2. Pré-carregar o chunk de `PaginaLancamento` (arquivo estático; não conta como requisição, spec "Arquivos estáticos não contam") e trocar `fallback={null}`.
3. Guardar o tópico/comentários no React Query (reabrir deixa de pedir; 0 requisição nova, menos pedidos).
4. Só chamar `/api/forum/comments` quando a rota principal FALHOU, ou quando o legado importar (hoje roda sempre que 0 comentários — remove 1 pedido e 3 leituras de aba por tópico novo; **risco não avaliado**: a reserva existe para comentário que só está nas abas legado — decisão do dono).
5. Backend responder erro (5xx) em vez de `[]`/404 quando a leitura da planilha falha, e não guardar vazio-por-falha no cache (A.1 itens 3).
6. Lista Beta: tratar "refetch falhou com dado em cache" como sucesso-com-aviso; timeout nas listas; aviso para "meus comentários".
7. Janela de renderização (ex.: só as N primeiras linhas) e `memo` nas linhas.
8. `meus-comentarios` e `awards/todos` não precisam ser pedidos antes de a lista pintar (podem chegar depois sem bloquear; já não bloqueiam — são independentes), mas hoje têm custo de Sheets por jogador.
9. Altura do esqueleto = altura mínima da linha real (fonte única).

### D.iii Exigiria mudar arquitetura
- Comentário de música sem espelho completo no D1 (tópico novo = caminho Sheets): "precisa de espelho no D1, do tamanho da migração de álbuns" (spec §8.6).
- Rotas de lista que devolvem catálogo inteiro com letra e descrição; uma rota enxuta/paginada do Fórum (ou um "pacote" lista+resumo)
  é rota nova e mexe no contrato (`CLAUDE.md`: "versão anterior idêntica").
- Pré-busca por intenção (hover/toque) com orçamento de requisições: exige decidir um teto por jogador e medir (D.i).
- Um único pedido "tópico completo" (tópico + comentários + material extra) em vez de 3 em cascata: rota nova + migração.
- Versão anterior e Beta convivendo: qualquer mudança de comportamento no Beta tem que deixar a anterior idêntica
  (`CLAUDE.md`, "versão anterior idêntica"; `scripts/navegador/anterior-igual*.mjs`).

---

## Hipóteses ordenadas

### H1 — O tópico abre vazio e só então busca (sem dado da lista, sem prefetch, sem cache), em cascata de até 3 pedidos
(a) **Causa:** `abrir` passa só `{tipo,id,origem}`; a página nasce sem título/capa; o pedido só sai em `useEffect` depois da montagem; reaberto, tudo repete; 2º e 3º pedidos dependem do 1º.
(b) **Evidência:** `ForumBeta.tsx:427-430`; `PaginaLancamento.tsx:296`; `CabecalhoLancamento.tsx:126-134`; `useTopicoBeta.ts:24-66`; `topico.ts:155-177`; `PaginaLancamento.tsx:126,134`; rota sem loader `empire-play.forum.tsx:10-17`; `grep prefetchQuery|ensureQueryData` = 0.
(c) **Como provar:** com o navegador livre, roteiro Playwright que atrasa `/api/empire-play/forum/*` em 1500 ms e captura, em 300 ms após o clique, o texto do `<h1>`/título e o `data-estado="carregando"` (hipótese confirmada se o título está vazio embora a linha tivesse título); contar a ordem dos pedidos com `scripts/navegador/medir-pedidos.mjs` abrindo um tópico de 0 comentários (esperado: tópico → comments → extra em fila) e reabrindo o mesmo (esperado: repete tudo).
(d) **Sintoma:** 3 (fluidez) e parte do 1.

### H2 — Quadro em branco / pulos de layout entre o clique e o conteúdo (Suspense `null`, chunk sem pré-carga, 3 esqueletos diferentes)
(a) **Causa:** a lista some na hora, a página é `lazy` com `fallback={null}` e o chunk só começa a baixar no clique; antes disso a entrada usa `EsqueletoTela` (linhas 64 px) → esqueleto próprio (≈92 px) → linhas reais de altura variável que ainda crescem quando chegam resumo/✓/🏆/🚀.
(b) **Evidência:** `ForumBeta.tsx:37,452,467`; `bun scripts/suspense-vazio.ts` → `total: 0` (ignora `null`, `scripts/suspense-vazio.ts:11-15`); `EsqueletoTela.tsx:53-58`; `ForumBeta.tsx:291-304,57-98`.
(c) **Como provar:** roteiro com o chunk de `PaginaLancamento` atrasado 1500 ms: screenshot a 300 ms (confirmado se a área da tela está sem nada); medir CLS da abertura da lista com `PerformanceObserver({type:"layout-shift"})` com os 7 pedidos atrasados em escalonado (confirmado se CLS > 0,1).
(d) **Sintoma:** 3.

### H3 — Falha vira "vazio" em vários pontos (cliente e servidor), e é intermitente porque depende da cota do Sheets
(a) **Causa:** versão anterior transforma 5xx/exceção em lista vazia; Beta troca lista em cache por tela de erro após refetch falho (`retry:false`); servidor engole erro de planilha em `[]` e devolve `success:true`/404, com vazio guardado em cache (15 s comentários, 30 min premiações).
(b) **Evidência:** `Forum.tsx:536-548,2394-2398`; `useListasForum.ts:14,95-100` + execução `rq.ts` (refetch falho → `status:"error", isSuccess:false, data presente`); `forumController.ts:1168-1170,1204-1209,1280-1282,1297-1300`; `empirePlayController.ts:2372-2378,2477-2482`; `awardsController.ts:171-173`+`cacheKv.ts:87-96`; `googleSheetsService.ts:488-503`.
(c) **Como provar:** (i) teste de unidade do backend: `readValues` rejeitando em `getCommentsController` e em `getMeusComentariosController` → hoje retorna `success:true,data:[]` (esperado para confirmar); (ii) teste de hook com `fetch` que falha na 2ª chamada depois de `staleTime` → `erro:true` com lista em cache (confirma Buraco 1; prova de contrato já feita em `rq.ts`); (iii) cruzar horários de "sem dados" relatados com `registrarLogSistema` "Não consegui ler a aba…" (`googleSheetsService.ts:530-545`) — se coincidirem, a causa de campo está provada.
(d) **Sintoma:** 2 ("às vezes sem dados").

### H4 — Tópico novo (0 comentário no D1) cai no caminho Sheets e ainda dispara uma 2ª leitura de 3 abas pelo cliente
(a) **Causa:** o atalho do D1 só vale com `linhasD1.length > 0`; sem ele a rota lê `musicas` inteira do D1 sem cache, `Comentarios_Musicas` inteira sem cache e 3 abas de legado, e depois o cliente chama `/api/forum/comments` (3 abas A:G).
(b) **Evidência:** `empirePlayController.ts:2164,2184,2372-2374,2399-2420`; `topico.ts:155-177`; `forumController.ts:1167-1170`; `custo-servidor.json` (rotas `forum/musicas|videos|albuns/abc` e `forum/comments`: 4/2/2 abas inteiras); spec §8.6 ("pendência nomeada").
(c) **Como provar:** `bun scripts/medir-custo-servidor.ts --rota /api/empire-play/forum/musicas/<id>` com um D1 falso que tenha a música e 0 comentário → esperado `sheets ≥ 4` e `inteiras` com `Comentarios_Musicas`; e em produção, comparar o tempo (log do Worker) de um tópico com comentário no D1 × um tópico recém-criado sem comentário. **Não rodei por precisar do D1 falso configurado e por regra de não gravar `custo-servidor.json`.**
(d) **Sintoma:** 1 (lento).

### H5 — A lista carrega e renderiza o catálogo inteiro (7 pedidos paralelos, respostas gordas, todas as linhas no DOM)
(a) **Causa:** a lista pede o catálogo completo (com letra/descrição) de músicas, vídeos e álbuns e renderiza todas as linhas sem janela nem `memo`; filtro/busca re-renderiza tudo a cada tecla.
(b) **Evidência:** `useListasForum.ts:60-73`; `empirePlayController.ts:640-660`; `ForumBeta.tsx:207-212,326-328`; spec §1 (~1.000 músicas).
(c) **Como provar:** no app real, `fetch('/api/empire-play/musicas').then(r=>r.blob()).then(b=>b.size)` e `document.querySelectorAll('[data-inv="FO-10"]').length`; React Profiler (ou `performance.measure`) no clique de "Tudo → Músicas" e a cada tecla da busca: confirmado se o commit passa de ~50 ms em celular de entrada/CPU 4× throttle. **Nenhum desses números foi medido.**
(d) **Sintoma:** 1 (lento) e a sensação de trava ao filtrar (parte do 3).

---

## Pontos sem evidência (resumo)
- Versão (Beta/anterior) que o dono usa; onde exatamente viu "sem dados".
- Tempos reais (ms) de qualquer rota e do clique ao conteúdo; bytes das respostas; número de linhas da lista em produção; CLS.
- Estado das chaves KV `albuns:leitura-d1`, `videos:forum-rapido` e quantos tópicos têm `forum:d1-incompleto:*`.
- Se a cota do Sheets estoura nos horários do relato; pedidos/dia do Fórum.
- Cobertura completa dos espelhos `comentarios_*` no D1; caminho de comentários de vídeo/álbum no caminho Sheets (`comentariosDeVideoParaTopico`, `comentariosDeAlbumParaTopico`) quanto a engolir erro.
- Se o salto de rolagem ao voltar pinta um quadro no topo (só inferido do `useEffect`).

---

## Achado 6 (10/12) — "Sem áudio no catálogo" no tópico: a tela AFIRMA o que ela não sabe

O dono corrigiu o sintoma 2: não era "sem dados", era **"sem áudio"**, dentro do tópico do fórum.
Palavras dele: "Isso não pode ocorrer."

**Texto exato e único lugar onde nasce:** `src/components/Lancamento/beta/CabecalhoLancamento.tsx:71`

```tsx
<span className="min-w-0 truncate">{botoes.podeTocar ? botoes.rotuloTocar : "Sem áudio no catálogo"}</span>
```

**O defeito é de lógica de estado, não de áudio.** `podeTocar`
(`PaginaLancamento.tsx:196`) é falso sempre que o link do áudio não chegou — e o
botão então afirma, como fato sobre o catálogo, algo que é só "não chegou". As três
causas caem no MESMO texto:

1. a música realmente não tem áudio (coluna C, "ID do arquivo", vazia) — afirmação legítima;
2. o espelho no D1 tem a linha com `audio_url` vazio enquanto a planilha tem áudio (deriva de
   migração/backfill — a existência de `adminFixBackfillMusicaD1Controller.ts` mostra que essa
   deriva já aconteceu antes);
3. o dado do tópico chegou parcial por outro caminho.

**Agravante do portão de carregamento:** o esqueleto só aparece com
`carregando && !dados` (`CabecalhoLancamento.tsx:126`). Com dado em cache, uma releitura
renderiza os botões — então uma releitura parcial pode virar um "Tocar" que funcionava em
"Sem áudio no catálogo" na mesma sessão.

**A fiação está correta** (conferido estaticamente, não é a causa):
`adminMigrarMusicasD1Controller.ts:139` lê a coluna **C** para `audioUrl`;
`empirePlayController.ts:75` (`musicaD1RowToSheetRecord`) grava em `id_do_arquivo`;
`empirePlayController.ts:1015-1016` lê `id_do_arquivo` como primeira opção de `audioUrl`.
Logo, o problema NÃO é mapeamento de coluna.

**Também viola regra permanente de UI** (CLAUDE.md, "Botões/pills/tabs com texto"): a frase
longa fica DENTRO do botão de ação, num `span` com `truncate` dentro de flex — em tela
estreita ela corta com "…". Botão de ação deve continuar "Tocar" (desabilitado), com o motivo
FORA do botão.

**Correção esperada (não aplicada ainda):** só afirmar ausência quando o item carregou com
sucesso **e** o campo de áudio está genuinamente vazio; enquanto não se sabe (carregando, erro,
dado parcial), mostrar "Tocar" desabilitado com "não deu para carregar · tentar de novo".
Distinguir os três casos exige um estado a mais, não um texto a mais.

**Como provar qual dos três casos o dono viu:** precisa do tópico/música onde ele viu. Com o
título: conferir a coluna C na planilha × `audio_url` no D1 (há rotas de diagnóstico de admin:
`adminDiagCompararMusicaD1Controller.ts`, `adminDiagMusicaD1PorCodigoController.ts`). Previsão
falsificável: se for o caso 2, os tópicos MAIS comentados é que mostram o aviso (são os que usam
o atalho do D1), e um tópico recém-criado toca normalmente — o inverso da intuição.

## Achado 7 (10/12) — PROVA: a rota do tópico devolve 503; não é música sem áudio

O dono mandou o DevTools da tela "One Road" (Marco, lançada 09/12):

```
GET /api/empire-play/forum/musicas/musicas_musica_1796823093330_qyx0nq
Status: 503 Service Unavailable
```

Na mesma aba, outras entradas vermelhas: `musicas`, `albuns`, `musicas`, `albuns`, `albuns`.
A página: **99 pedidos, 4,7 MB transferidos, 7,5 MB de recursos.**

**Isso fecha o Achado 6 com prova.** A rota do tópico FALHOU. O botão não estava relatando um
fato sobre o catálogo — estava traduzindo um erro de servidor em "Sem áudio no catálogo".
Na mesma tela, os comentários dizem a verdade ("Não deu pra carregar os comentários agora"),
o que mostra que o app SABE relatar a falha; só o caminho do áudio não relata.

**Causa provável do 503, documentada no próprio código** (`forumController.ts:32-37`):

> "Confirmado ao vivo em 2026-10-07: 'Worker exceeded resource limits' (erro 1102) batendo em
> vários jogadores ao abrir pra comentar — esse reprocessamento cresce junto com o histórico de
> comentários e, sob uso concorrente, estourava o limite de CPU do Worker."

O erro 1102 da Cloudflare chega ao navegador como 503. O remédio aplicado na época foi um cache
de **15 s por isolate** (`COMENTARIOS_CACHE_TTL_MS`) — paliativo: isolate é reciclado o tempo
todo, e o custo CRESCE com o histórico de comentários. Ou seja, o problema volta e piora sozinho,
o que explica "não aconteceu só com ele".

**Cadeia completa, com evidência:**
1. abrir tópico → leitura de abas INTEIRAS + remontagem de ~2000+ objetos (Achado 1 + hipótese 4);
2. sob uso concorrente / histórico maior → Worker estoura CPU → **503** (1102);
3. a tela converte a falha em "Sem áudio no catálogo" (**mentira**) e em "não deu pra carregar
   os comentários" (**verdade**);
4. intermitente porque depende de carga e de qual isolate atende.

**Como confirmar o 1102:** logs do Worker na janela do relato (procurar "exceeded resource
limits"/1102) e `registrarLogSistema`. Não verificado por mim: não tenho acesso aos logs daqui.

**Duas camadas de correção, independentes:**
- **Honestidade da tela (barata, imediata):** falha nunca vira afirmação sobre o catálogo.
  "Tocar" desabilitado + "não deu para carregar · tentar de novo". Não conserta o 503, mas
  acaba com a informação falsa — e tira a frase longa de dentro do botão (regra de UI).
- **Causa real:** tirar a leitura de abas inteiras e a remontagem do caminho do tópico — usar o
  espelho dos comentários no D1 **filtrando por tópico no SQL** (é o Achado 1 de 08/12, levantado
  pela fase D e ainda em aberto). Sem isso, o 503 volta e piora com o tempo.
