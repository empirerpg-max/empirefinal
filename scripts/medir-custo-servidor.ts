// Medidor de custo por rota do servidor (fase D, Task 1 Step 3 — plano
// docs/superpowers/plans/2026-12-08-fase-d-desempenho.md).
//
// POR QUE EM PROCESSO, e não por roteiro de navegador como o plano pedia:
// todo roteiro de navegador simula as respostas de `/api/*`
// (`instalarRotas` em scripts/navegador/comum.mjs responde até o que não está
// na lista: `if (pth.startsWith('/api/')) return json({})`), então nenhum
// pedido de API chega ao servidor em roteiro nenhum — e medir contra o Google
// de verdade gastaria a cota que esta fase existe para proteger. Aqui o
// backend roda DE VERDADE (`handleEmpireApiRoutes`), com a camada mais baixa
// trocada: o `fetch` para o Google e o banco do D1. Assim cada leitura do
// Google é contada de verdade, com a aba e a faixa de células que ela pediu —
// que é exatamente o que o inventário da Task 1 precisa saber.
//
// O custo por TELA sai de custo-por-rota x rotas que a tela chama (essas o
// `scripts/navegador/medir-pedidos.mjs` já lista, e aquilo não depende de
// servidor nenhum).
//
// Uso:
//   bun scripts/medir-custo-servidor.ts                    # mede e imprime
//   bun scripts/medir-custo-servidor.ts --gravar           # grava o "antes"
//   bun scripts/medir-custo-servidor.ts --conferir         # reprova piora
//   bun scripts/medir-custo-servidor.ts --rota /api/charts # só uma rota
//
// CACHE DE MÓDULO: o cache de leitura de 15 s do googleSheetsService é zerado entre
// rotas (cada rota é medida FRIA). Cache próprio de controller não é — ex.: o
// `comentariosProcessadosCache` do fórum faz a 2ª e a 3ª chamadas de
// `/api/forum/comments` saírem com 0, e isso está anotado na lista de rotas. Rota
// nova que repita outra rota já medida precisa da mesma anotação.
//
// Honestidade do número: o D1 falso devolve tabela VAZIA e as abas falsas
// trazem linhas que não casam com nada, então rota que lê mais quando ACHA
// algo pode custar mais em produção — nunca menos. O número é PISO, e a
// coluna "abas" diz quais abas foram lidas inteiras, que é o que a fase D
// persegue. `ms` aqui não é latência real (o Google falso responde na hora):
// serve só para comparar rotas entre si.
import { mock } from "bun:test";

const R = new URL("../backend/src/", import.meta.url).pathname;
const ARQUIVO = new URL("./navegador/custo-servidor.json", import.meta.url).pathname;

/**
 * `observacoes`: por rota, por que o número gravado é o que é quando ele SUBIU por
 * mudança de formato e não por piora de verdade. Sobrevive à regravação enquanto a rota
 * existir — número maior sem motivo escrito é o que faz a próxima pessoa achar que
 * alguém só afrouxou a catraca (12/12, no merge da fase 4).
 */
export function observacoesVivas(
  observacoes: Record<string, string> | undefined,
  rotas: string[],
): Record<string, string> {
  const vivas = new Set(rotas);
  return Object.fromEntries(Object.entries(observacoes ?? {}).filter(([rota]) => vivas.has(rota)));
}

// ---------------------------------------------------------------- o Google falso
/** Uma chamada ao Google que o backend fez neste pedido. */
interface ChamadaGoogle {
  planilha: string;
  aba: string;
  faixa: string;
  /** Faixa aberta (A:ZZ, A2:Z, sem linha final) = leu a aba INTEIRA. */
  inteira: boolean;
  tipo: "leitura" | "gravação" | "gviz" | "outra";
}

let chamadas: ChamadaGoogle[] = [];
const LINHAS_FALSAS = 400;

// Quantos valores DIFERENTES uma coluna tem. Importa porque existe rota que lê
// uma aba por valor de uma coluna (`/api/awards/todos` lê uma aba por prêmio
// listado em `Awards!A`): com 400 valores únicos a medição inventava 400
// leituras, o que não é o que o jogador paga. Com 8 o número fica da ordem do
// real, e a conta "1 leitura por X" fica registrada no inventário.
const VALORES_DISTINTOS = 8;

/**
 * Uma aba falsa: cabeçalho + 400 linhas de 30 colunas. Os valores se repetem a
 * cada 8 linhas, então laço por linha roda 400 vezes mas "um por valor
 * distinto" roda 8.
 */
// Abas que são ÍNDICE (uma linha por aba de dados, não uma linha por item) não
// podem ter 400 linhas: a rota leria 400 abas, o que não existe na planilha de
// verdade. `Awards` é o índice das premiações (uma linha por premiação).
const ABAS_INDICE = new Set(["Awards"]);

function abaFalsa(aba?: string): string[][] {
  const quantas = aba && ABAS_INDICE.has(aba) ? VALORES_DISTINTOS : LINHAS_FALSAS;
  const cab = Array.from({ length: 30 }, (_, i) => `col${i}`);
  const linhas = Array.from({ length: quantas }, (_, l) =>
    Array.from({ length: 30 }, (_, c) => `v${l % VALORES_DISTINTOS}_${c}`),
  );
  return [cab, ...linhas];
}

const FAIXA_INTEIRA = /^[A-Z]+\d*(:[A-Z]+)?$/; // A:ZZ, A2:Z, B:B — sem linha final

function registrar(url: string, metodo: string): void {
  const m = /spreadsheets\/([^/]+)\/values(?:\/([^?:]+))?/.exec(url);
  const gviz = url.includes("/gviz/tq");
  if (gviz) {
    const aba = decodeURIComponent(new URL(url).searchParams.get("sheet") ?? "?");
    chamadas.push({ planilha: new URL(url).pathname.split("/")[3] ?? "?", aba, faixa: "A:ZZ", inteira: true, tipo: "gviz" });
    return;
  }
  if (!m) {
    chamadas.push({ planilha: "?", aba: "?", faixa: "", inteira: false, tipo: "outra" });
    return;
  }
  const alvo = decodeURIComponent(m[2] ?? "");
  const [aba, faixa = ""] = alvo.includes("!") ? alvo.split("!") : [alvo, ""];
  chamadas.push({
    planilha: m[1].slice(0, 8),
    aba: aba.replace(/^'|'$/g, ""),
    faixa,
    inteira: metodo === "GET" && (faixa === "" || FAIXA_INTEIRA.test(faixa)),
    tipo: metodo === "GET" ? "leitura" : "gravação",
  });
}

/** Nome da aba pedida na URL (`.../values/Aba!A:B` ou `?sheet=Aba`). */
function abaDaUrl(url: string): string | undefined {
  const m = /spreadsheets\/[^/]+\/values\/([^?:]+)/.exec(url);
  if (m) return decodeURIComponent(m[1]).split("!")[0].replace(/^'|'$/g, "");
  try {
    return new URL(url).searchParams.get("sheet") ?? undefined;
  } catch {
    return undefined;
  }
}

function instalarGoogleFalso(): void {
  const json = (corpo: unknown) =>
    new Response(JSON.stringify(corpo), { status: 200, headers: { "Content-Type": "application/json" } });
  (globalThis as Record<string, unknown>).fetch = async (entrada: unknown, init?: RequestInit) => {
    const url = typeof entrada === "string" ? entrada : String((entrada as Request)?.url ?? entrada);
    const metodo = (init?.method ?? (entrada as Request)?.method ?? "GET").toUpperCase();
    if (!/googleapis\.com|docs\.google\.com/.test(url)) return json({});
    registrar(url, metodo);
    const aba = abaDaUrl(url);
    if (url.includes("/gviz/tq")) {
      const linhas = abaFalsa(aba)
        .map((r) => r.map((c) => `"${c}"`).join(","))
        .join("\n");
      return new Response(linhas, { status: 200, headers: { "Content-Type": "text/csv" } });
    }
    if (url.includes(":batchGet")) return json({ valueRanges: [{ values: abaFalsa(aba) }] });
    if (metodo === "GET") return json({ values: abaFalsa(aba) });
    return json({ updates: { updatedRows: 1 }, replies: [] });
  };
}

// ------------------------------------------------------------------- o D1 falso
/** D1 vazio: toda consulta responde sem linha nenhuma, mas CONTA como viagem. */
function d1Falso() {
  const stmt = (): unknown => ({
    bind: () => stmt(),
    run: async () => ({ results: [], success: true, meta: { changes: 0 } }),
    all: async () => ({ results: [], success: true, meta: { rows_read: 0 } }),
    first: async () => null,
    raw: async () => [],
  });
  return {
    prepare: () => stmt(),
    batch: async (sts: unknown[]) => sts.map(() => ({ results: [], success: true })),
    exec: async () => ({ count: 0, duration: 0 }),
  };
}

// --------------------------------------------------------------------- mocks
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok-falso",
  getDriveOAuthAccessToken: async () => "tok-falso",
  readRuntimeEnv: () => "",
}));
// Sessão de um JOGADOR COMUM (não admin): é o caminho que a fase D mede.
const JOGADOR = { id: "jogador-teste", usuario: "Jogador Teste" };
mock.module(R + "services/sessionService.ts", () => ({
  verifySessionToken: async () => JOGADOR,
  extractBearerToken: (r: Request) => r.headers.get("authorization")?.replace(/^Bearer /, "") ?? null,
  requestProvesAdmin: async () => false,
  requestProvesAdminOuFalha: async () => false,
  verifySessionTokenParaRenovar: async () => JOGADOR,
  issueSessionToken: async () => "tok-jogador",
  TOKEN_TTL_MS: 30 * 24 * 60 * 60 * 1000,
  TOKEN_RENOVAVEL_ATE_MS: 60 * 24 * 60 * 60 * 1000,
  ADMIN_TG_ID: "810141686",
}));

instalarGoogleFalso();
(globalThis as Record<string, unknown>).__CATALOGO_DB__ = d1Falso();
// KV falso POR CHAVE (não um valor só para toda chave): desde a D-II há cache de
// valor pronto no KV (`cacheKv.ts`), e um KV que devolve o mesmo JSON para
// qualquer chave faria uma rota parecer servida do cache sem estar.
export const kvFalso = new Map<string, string>([
  ["home-config", JSON.stringify({ medicaoCusto: { enabled: true } })],
]);
(globalThis as Record<string, unknown>).__FLAGS_KV__ = {
  get: async (chave: string) => kvFalso.get(chave) ?? null,
  put: async (chave: string, valor: string) => {
    kvFalso.set(chave, valor);
  },
  delete: async (chave: string) => {
    kvFalso.delete(chave);
  },
};

const M = await import(R + "services/medidorCusto.ts");
const S = await import(R + "services/googleSheetsService.ts");
const SC = await import(R + "services/shortCache.ts");
const { handleEmpireApiRoutes } = await import(R + "routes/api.ts");
await M.atualizarMedicaoCusto();
if (!M.medicaoCustoLigada()) throw new Error("medição não ligou: o x-custo não sairia em resposta nenhuma");

// ------------------------------------------------------- rotas de caminho de jogador
/** Rota medida: `tela` é para o resumo; a casca vale para TODA tela. */
interface Rota {
  rota: string;
  tela: string;
  metodo: string;
  /** Corpo do POST (JSON em texto); sem isso vai `{}`. */
  corpo?: string;
}
/** `"POST /api/x"` mede um POST; sem prefixo, GET. */
const T = (tela: string, ...rotas: string[]): Rota[] =>
  rotas.map((bruta) => {
    const [, metodo = "GET", rota] = /^(?:(GET|POST|PUT) )?(.*)$/.exec(bruta)!;
    return { rota, tela, metodo };
  });

export const ROTAS: Rota[] = [
  // A casca do app: vai em toda tela, então todo custo aqui é pago N vezes por sessão.
  // (`/api/flags` e `/api/nivel` ficam fora: são atendidas no `src/server.ts`, depois do
  // `handleEmpireApiRoutes`, e por isso não passam pelo medidor.)
  ...T("casca", "/api/beta/estado", "/api/notificacoes", "/api/user/me", "POST /api/auth/heartbeat"),
  ...T("/", "/api/empire-play/lancamentos-recentes", "/api/presave/banners-ativos", "/api/turnes/proximas-globais", "/api/tv/programas"),
  ...T("/social", "/api/social/posts", "/api/social/perfis", "/api/social/news", "/api/social/banners"),
  ...T("/empire-play", "/api/empire-play/musicas", "/api/empire-play/videos", "/api/empire-play/albuns", "/api/empire-play/playlists"),
  ...T("/empire-play/forum", "/api/forum/resumo", "/api/forum/meus-comentarios?tgId=jogador-teste", "/api/awards/todos"),
  // O achado A2 do plano: `getCommentsController` (forumController.ts:1214). Responde 200
  // ache ou não ache o tópico, porque lê as abas INTEIRAS e só depois filtra em memória —
  // é por isso que serve de "antes" justo para a Task 3.
  // A 2ª e a 3ª chamadas saem de graça por causa do cache de 15 s do ISOLATE
  // (`COMENTARIOS_CACHE_TTL_MS`, forumController.ts:38) — e é justamente esse cache que a
  // Task 3 Step 6 tem de decidir se fica. Medido assim para o número dos dois casos ficar
  // registrado: o frio (o que o jogador paga quando cai num isolate novo, que é quase
  // sempre) e o repetido.
  ...T("tópico do Fórum", "/api/forum/comments?topicId=abc&tipoMedia=musica", "/api/forum/comments?topicId=abc&tipoMedia=video", "/api/forum/comments?topicId=abc&tipoMedia=album"),
  // A página do lançamento (mídia + comentários). Mede como PISO: sem a linha da mídia nas
  // abas falsas ela devolve 404 e para antes do resto (ver `status` na linha de cada rota).
  ...T("página do lançamento", "/api/empire-play/forum/musicas/abc", "/api/empire-play/forum/videos/abc", "/api/empire-play/forum/albuns/abc"),
  ...T("/empire-play/biblioteca", "/api/biblioteca", "/api/salvos"),
  ...T("/charts", "/api/charts", "/api/charts?action=getFilters", "/api/musica-foco?codigo=EMP001"),
  ...T("/artistas", "/api/artistas/listar-todos", "/api/artistas/meus-nomes", "/api/artistas/generos"),
  ...T("/artistas/<nome>", "/api/artistas/perfil?nome=Artista%20Teste"),
  ...T("/acervo", "/api/acervo/revistas", "/api/acervo/entrevistas", "/api/acervo/metacritic", "/api/acervo/pitchfork"),
  ...T("/tv", "/api/tv/presenca", "/api/tv/enquetes?programa_id=p1", "/api/tv/lembretes"),
  // `/premiacoes` chama `/api/awards/todos`, já medida na linha do Fórum: rota repetida na
  // lista sairia com 0 (cache de módulo do awardsController) e envenenaria o "antes".
  ...T("/ponto", "/api/turnes", "/api/turnes/missoes"),
  ...T("/meus-lancamentos", "/api/editar?tipo=musicas&artista=Artista%20Teste", "/api/gestao/faixas-pendentes?artista=Artista%20Teste", "/api/presave/minhas-campanhas"),
  ...T("/perfil", "/api/notificacoes/preferencias", "/api/busca?q=teste"),
  ...T("/playlists", "/api/playlists", "/api/albuns-antigos"),
];

/**
 * Rota que uma tela chama mas que já está medida na linha de OUTRA tela (repetir na lista envenenaria o número, ver
 * abaixo). Entra só no RESUMO da tela, com o custo medido da rota original, e o `--conferir` compara o resumo.
 * Fase 4: a entrada do /acervo no Beta é a aba News, que pede /api/social/news.
 */
export const ROTAS_EMPRESTADAS: { tela: string; rota: string; motivo: string }[] = [
  { tela: "/acervo", rota: "/api/social/news", motivo: "no Beta a aba de entrada da Imprensa (News) pede as notícias do Social" },
];

// Rota repetida na lista mede 0 na segunda vez (cache de módulo do controller) e grava um
// "antes" falso que depois acusa piora onde não houve. Erro na cara, não no silêncio.
{
  const vistas = new Set<string>();
  const repetidas = ROTAS.map((r) => r.rota).filter((r) => (vistas.has(r) ? true : (vistas.add(r), false)));
  if (repetidas.length) {
    throw new Error(
      `rota repetida na lista ROTAS: ${[...new Set(repetidas)].join(", ")}. ` +
        `Deixe uma só; tela que reaproveita rota de outra tela entra como comentário, não como medida.`,
    );
  }
}

// ------------------------------------------------------------------- medição
export interface Medida {
  rota: string;
  tela: string;
  sheets: number;
  d1: number;
  ms: number;
  status: number | null;
  /** Abas lidas INTEIRAS (o que a fase D persegue), com quantas vezes cada. */
  inteiras: string[];
  /** Todas as abas tocadas, com a faixa pedida. */
  abas: string[];
}

async function medirRota({ rota, tela, metodo, corpo }: Rota, aquecer?: () => Promise<void>): Promise<Medida> {
  // Cache de leitura de 15 s zerado: cada rota é medida FRIA, como o jogador
  // que cai num isolate novo (o do Worker é trocado o tempo todo).
  S.__zerarCacheDeLeituraParaTeste();
  // E o cache curto por isolate: senão uma rota medida antes deixa o catálogo
  // (ou o mapa de fotos) pronto para a seguinte, e a seguinte parece barata.
  // Os cenários, que medem de propósito o isolate "morno", reaquecem no
  // `preparar`, que roda DEPOIS disto.
  SC.__zerarCacheCurtoParaTeste();
  // O `aquecer` do cenário roda DEPOIS das limpezas: é ele que define o estado
  // morno que o cenário quer medir (KV pronto, mapa de fotos montado, espelho
  // povoado).
  if (aquecer) await aquecer();
  chamadas = [];
  const req = new Request(`https://w.exemplo${rota}`, {
    method: metodo,
    headers: { authorization: "Bearer tok-jogador", "Content-Type": "application/json" },
    body: metodo === "GET" ? undefined : (corpo ?? "{}"),
  });
  let resposta: Response | null = null;
  try {
    resposta = await handleEmpireApiRoutes(req);
  } catch (err) {
    console.error(`[medir] ${rota} explodiu: ${err instanceof Error ? err.message : err}`);
  }
  const custo = resposta?.headers.get("x-custo") ?? "";
  // `-1` marca rota que não devolveu `x-custo` (404 do roteador ou erro): não é 0.
  const n = (chave: string) => {
    const m = new RegExp(`${chave}=(\\d+)`).exec(custo);
    return m ? Number(m[1]) : -1;
  };
  const conta = (lista: string[]) => {
    const m = new Map<string, number>();
    for (const x of lista) m.set(x, (m.get(x) ?? 0) + 1);
    return [...m].map(([k, v]) => (v > 1 ? `${k} x${v}` : k)).sort();
  };
  return {
    rota: metodo === "GET" ? rota : `${metodo} ${rota}`,
    tela,
    sheets: n("sheets"),
    d1: n("d1"),
    ms: n("ms"),
    status: resposta?.status ?? null,
    inteiras: conta(chamadas.filter((c) => c.inteira).map((c) => c.aba)),
    abas: conta(chamadas.map((c) => `${c.aba}!${c.faixa || "A:ZZ"}${c.tipo === "gravação" ? " (grava)" : ""}`)),
  };
}

export async function medirTudo(filtro?: string): Promise<Medida[]> {
  const fora: Medida[] = [];
  for (const r of ROTAS) {
    if (filtro && !r.rota.startsWith(filtro)) continue;
    fora.push(await medirRota(r));
  }
  return fora;
}

// ------------------------------------------------------------- cenários
// Correção que só vale depois de uma virada de estado (a do sino, Task 2, não
// acontece com o deploy: o admin roda a migração e liga) não aparece na
// varredura acima — lá o D1 está vazio e o estado desligado, que é o "antes".
// Cada cenário aqui monta o "depois" e mede a MESMA rota, para o par de números
// do plano (Global Constraint 1) existir sem depender de produção.

export interface Cenario {
  nome: string;
  rota: string;
  preparar: () => Promise<void>;
  /** Padrão GET. */
  metodo?: string;
  corpo?: string;
}

export const CENARIOS: Cenario[] = [
  {
    nome: "sino com as notificações já no D1 (Task 2, depois)",
    rota: "/api/notificacoes",
    preparar: async () => {
      // D1 de verdade (bun:sqlite) no lugar do falso vazio: a consulta do sino
      // precisa rodar SQL para o número valer algo.
      const { instalarFakeD1 } = await import("./helpers/fakeD1.ts");
      instalarFakeD1();
      const DB = await import(R + "services/notificacoesDbService.ts");
      await DB.garantirTabelaNotificacao();
      const aba: string[][] = [["ID", "Dono", "Autor", "Nome", "Tipo", "Título", "Tópico", "Trecho", "Data", "Lida", "Evento"]];
      // 2000 notificações, de 40 jogadores: tamanho de aba de verdade, para o
      // número não sair bonito só porque a tabela é pequena.
      for (let i = 0; i < 2000; i++) {
        const dia = String((i % 28) + 1).padStart(2, "0");
        aba.push([`N${i}`, `jogador-${i % 40}`, "9", "Bia", "musica", "Faixa", `T${i}`, "oi", `${dia}/11/2026 10:00`, i % 3 ? "TRUE" : "FALSE", "comentario_forum"]);
      }
      aba.push([`Nmeu`, "jogador-teste", "9", "Bia", "musica", "Faixa", "Tmeu", "oi", "01/12/2026 10:00", "FALSE", "comentario_forum"]);
      await DB.migrarDaAba(aba);
      await DB.definirLeituraNoD1(true);
    },
  },
  {
    // Task 3: o ganho do mapa de fotos só aparece do SEGUNDO tópico aberto em
    // diante (o primeiro monta o mapa). No isolate de verdade o mapa vale 10
    // min e um isolate atende muitos pedidos, então é esse o custo comum.
    nome: "tópico do Fórum com o mapa de fotos já montado (Task 3, depois)",
    rota: "/api/forum/comments?topicId=abc&tipoMedia=musica",
    preparar: async () => {
      const F = await import(R + "controllers/forumController.ts");
      const { fotosPorJogadorId } = await import(R + "services/fotoPerfilPorId.ts");
      await fotosPorJogadorId(); // o primeiro tópico aberto monta o mapa
      F.invalidarCacheComentariosForum(); // mas os comentários são lidos de novo
    },
  },
  {
    // D-II grupo 1: a lista de premiações fica pronta no KV (10 min, vale para
    // TODOS os isolates). O "antes" é o isolate novo pagando 1 leitura da aba
    // índice + 1 por premiação; o "depois" é um `get` do KV e zero leitura.
    nome: "premiações com a lista já no KV (D-II, depois)",
    rota: "/api/awards/todos",
    preparar: async () => {
      const A = await import(R + "controllers/awardsController.ts");
      const { invalidateCache } = await import(R + "services/shortCache.ts");
      await A.getAwardsFlatController(); // o primeiro pedido monta e grava no KV
      invalidateCache(A.CHAVE_CACHE_AWARDS); // isolate NOVO; o KV sobrevive
    },
  },
  {
    // D-II grupo 2: as 3 abas LEGADAS da página do lançamento (`Comentarios`,
    // `Comentarios_EmpirePlay`, `Topicos_EmpirePlay`) passaram do cache de 60 s
    // por isolate para o KV (10 min, todos os isolates). Elas NÃO são puladas.
    nome: "página do lançamento com as abas legadas já no KV (D-II, depois)",
    rota: "/api/empire-play/forum/musicas/abc",
    preparar: async () => {
      const { invalidateCache } = await import(R + "services/shortCache.ts");
      const { lerOuMontar } = await import(R + "services/cacheKv.ts");
      const SS = await import(R + "services/sheetsService.ts");
      for (const [chave, aba] of [
        ["forum:comentarios-legado", "Comentarios"],
        ["forum:comentarios-empireplay-legado", "Comentarios_EmpirePlay"],
        ["forum:topicos-empireplay-legado", "Topicos_EmpirePlay"],
      ] as const) {
        await lerOuMontar(chave, 600, () => SS.sheetsService.readSheetObjects(aba));
        invalidateCache(chave); // isolate NOVO; o KV sobrevive
      }
      // Mapa de fotos (aba `Usuários` inteira) e semanas no chart (duas faixas
      // de 5.000 linhas na EDIÇÃO CHARTS): os dois também moraram no cache por
      // isolate e agora estão no KV, então o isolate NOVO não deve pagar nenhum
      // dos dois. Aquece no KV e esquece a cópia do isolate, como acima.
      const { fotosPorJogadorId, CHAVE_CACHE_FOTOS } = await import(R + "services/fotoPerfilPorId.ts");
      await fotosPorJogadorId();
      invalidateCache(CHAVE_CACHE_FOTOS);
      const { getSemanasPorCodigoUnicoEdicaoCharts, CHAVE_CACHE_SEMANAS_EDICAO_CHARTS } = await import(
        R + "controllers/empirePlayController.ts"
      );
      await getSemanasPorCodigoUnicoEdicaoCharts("emp001");
      invalidateCache(CHAVE_CACHE_SEMANAS_EDICAO_CHARTS);
    },
  },
  {
    // D-II grupo 3: `/albuns`, `/playlists` e `/musicas` liam a aba `Musicas`
    // INTEIRA mesmo com o espelho pronto no D1. Com o espelho POVOADO a leitura
    // desaparece; com ele vazio (o caso do D1 falso padrão) cai na planilha de
    // propósito — tabela vazia não prova "não tem música".
    nome: "álbuns com o espelho `musicas` povoado no D1 (D-II, depois)",
    rota: "/api/empire-play/albuns",
    preparar: povoarMusicasNoD1,
  },
  {
    // Mesma troca, na tela de Início. O custo FRIO desta rota subiu de 3 para 4
    // de propósito: antes, com o espelho vazio, ela não lia a planilha e
    // devolvia a tela SEM música (o `??` aceitava lista vazia do D1). Agora cai
    // na planilha — mais caro e correto. Com o espelho de MÚSICAS povoado, 3
    // (sobram as duas faixas de EDIÇÃO CHARTS e a aba `Albuns`, que sai também
    // quando a leitura de álbuns pelo D1 está ligada).
    nome: "lançamentos recentes com o espelho `musicas` povoado (D-II, depois)",
    rota: "/api/empire-play/lancamentos-recentes",
    preparar: povoarMusicasNoD1,
  },
  {
    // D-II grupo 4: as listas do Acervo (revistas, entrevistas) e a aba da
    // edição do Empirefork, todas lidas INTEIRAS a cada abertura e sem cache
    // nenhum, passaram para o KV. As INTERAÇÕES (curtida, comentário) seguem ao
    // vivo de propósito — mudam por ação de jogador.
    nome: "Empirefork com a edição já no KV (D-II, depois)",
    rota: "/api/acervo/pitchfork",
    preparar: () => aquecerKv([["acervo:pitchfork:Pitchfork", "Pitchfork", "chartsTop50"]]),
  },
  {
    nome: "Acervo (revistas) com a lista já no KV (D-II, depois)",
    rota: "/api/acervo/revistas",
    preparar: () => aquecerKv([["acervo:ACERVO_REVISTAS", "ACERVO_REVISTAS", "usuarios"]]),
  },
  // Fase 4, Task 5: as escritas do Social. O "antes" é a planilha (estado `off`): a curtida lê
  // SOCIAL_POSTS INTEIRA para reescrever uma célula, e o comentário lê de novo para somar. O "depois"
  // é o D1 ligado: nenhuma leitura de aba da curtida/comentário em si (o que sobra é o prestígio e o
  // aviso ao dono, que são outra aba e não mudam nesta fase).
  {
    nome: "curtida pela planilha, estado off (Task 5, antes)",
    rota: "/api/social/curtir",
    metodo: "POST",
    corpo: JSON.stringify({ postId: "v0_0", tgId: "jogador-teste", autor: "Autor" }),
    preparar: () => prepararSocial(false),
  },
  {
    nome: "curtida com o Social no D1 (Task 5, depois)",
    rota: "/api/social/curtir",
    metodo: "POST",
    corpo: JSON.stringify({ postId: "v0_0", tgId: "jogador-teste", autor: "Autor" }),
    preparar: () => prepararSocial(true),
  },
  {
    nome: "comentário pela planilha, estado off (Task 5, antes)",
    rota: "/api/social/comentar",
    metodo: "POST",
    corpo: JSON.stringify({ tgId: "jogador-teste", payload: JSON.stringify({ postId: "v0_0", autor: "Autor", texto: "oi" }) }),
    preparar: () => prepararSocial(false),
  },
  {
    nome: "comentário com o Social no D1 (Task 5, depois)",
    rota: "/api/social/comentar",
    metodo: "POST",
    corpo: JSON.stringify({ tgId: "jogador-teste", payload: JSON.stringify({ postId: "v0_0", autor: "Autor", texto: "oi" }) }),
    preparar: () => prepararSocial(true),
  },
  // Fase 4, Task 7: as LEITURAS do Social. A chamada da tela é a paginada (`limite`/`ordem`), então o "antes"
  // medido aqui é a mesma chamada com a planilha (estado `off`) e o "depois" é o D1 ligado: 0 leituras do Google.
  // (Banners: Task 7b, mais abaixo.)
  {
    nome: "posts da tela (1ª página) pela planilha, estado off (Task 7, antes)",
    rota: "/api/social/posts?limite=20&ordem=data",
    preparar: () => prepararSocial(false),
  },
  {
    nome: "posts da tela (1ª página) com o Social no D1 (Task 7, depois)",
    rota: "/api/social/posts?limite=20&ordem=data",
    preparar: () => prepararSocial(true),
  },
  {
    nome: "posts de um artista (perfil) com o Social no D1 (Task 7, depois)",
    rota: "/api/social/posts?autor=Autor&limite=20",
    preparar: () => prepararSocial(true),
  },
  {
    nome: "perfis pela planilha, estado off (Task 7, antes)",
    rota: "/api/social/perfis",
    preparar: () => prepararSocial(false),
  },
  {
    nome: "perfis com o Social no D1 (Task 7, depois)",
    rota: "/api/social/perfis",
    preparar: () => prepararSocial(true),
  },
  {
    nome: "news pela planilha, estado off (Task 7, antes)",
    rota: "/api/social/news",
    preparar: () => prepararSocial(false),
  },
  {
    nome: "news com o Social no D1 (Task 7, depois)",
    rota: "/api/social/news",
    preparar: () => prepararSocial(true),
  },
  // Fase 4, Task 13: a página de perfil e as abas Curtidas/Respostas. Rotas novas: não têm "antes" na planilha; o que se
  // mede é que o D1 responde sem tocar o Google (0 leituras) e quanto custa em consultas.
  {
    nome: "perfil de um artista com o Social no D1 (Task 13)",
    rota: "/api/social/perfil?artista=Autor&rede=Instagram&como=Outro",
    preparar: () => prepararSocial(true),
  },
  {
    nome: "curtidas do perfil com o Social no D1 (Task 13)",
    rota: "/api/social/perfil/atividade?artista=Autor&rede=Instagram&aba=Curtidas",
    preparar: () => prepararSocial(true),
  },
  {
    nome: "respostas do perfil com o Social no D1 (Task 13)",
    rota: "/api/social/perfil/atividade?artista=Autor&rede=Instagram&aba=Respostas",
    preparar: () => prepararSocial(true),
  },
  {
    nome: "banners pela planilha, estado off (Task 7b, antes)",
    rota: "/api/social/banners",
    preparar: () => prepararSocial(false),
  },
  {
    nome: "banners com o Social no D1 (Task 7b, depois)",
    rota: "/api/social/banners",
    preparar: () => prepararSocial(true),
  },
];

/** D1 de verdade (bun:sqlite) com UM post (`v0_0`, o mesmo id da primeira linha da aba falsa); `ligado` vira a leitura/escrita para o D1. */
async function prepararSocial(ligado: boolean): Promise<void> {
  const { instalarFakeD1 } = await import("./helpers/fakeD1.ts");
  instalarFakeD1();
  const SD = await import(R + "services/socialDbService.ts");
  SD._zerarCacheSocialParaTeste();
  if (!ligado) return; // sem migrar nem ligar: estado `off`, tudo pela planilha
  const post = ["v0_0", "Instagram", "Feed", "Autor", "texto", "", JSON.stringify({ likes: 3, comments: 0, shares: 0 }), "2026-12-01T10:00:00.000Z", "v0_8", "", "", "", ""];
  const r = await SD.migrarSocialDasAbas({
    posts: [Array(13).fill("c"), post],
    comentarios: [["postId"]],
    // Um perfil e uma matéria: com a tabela vazia a leitura volta para a planilha (de propósito), e aí não mediria o D1.
    perfis: [["artista"], ["Autor", "Instagram", "@autor", "bio", "", "v0_8", "0", "5"]],
    news: [["id"], ["n-1", "Título", "texto", "", "Autor", "2026-12-01T10:00:00.000Z", "v0_8", "", "", ""]],
    banners: [["id"], ["B-1", "b.jpg", "", "1", "1", "2026-12-01T10:00:00.000Z", "v0_8", ""]],
  });
  if (!r.conferido) throw new Error("cenário do Social: a carga não conferiu");
  await SD.definirLeituraSocialNoD1(true);
}

/**
 * Deixa chaves do `cacheKv` quentes no KV e esfria o cache de isolate: é o
 * estado comum de um isolate NOVO num app que já atendeu alguém nos últimos
 * 10 min.
 */
/** Espelho `musicas` povoado com 400 linhas (tamanho da aba falsa). */
async function povoarMusicasNoD1(): Promise<void> {
  const { instalarFakeD1 } = await import("./helpers/fakeD1.ts");
  const sqlite = instalarFakeD1();
  const { MUSICAS_CREATE_STATEMENTS, buildMusicaUpsertStatement } = await import(
    R + "services/musicasDbService.ts"
  );
  for (const sql of MUSICAS_CREATE_STATEMENTS) sqlite.exec(sql);
  const db = (globalThis as Record<string, unknown>).__CATALOGO_DB__ as any;
  const linhas = Array.from({ length: 400 }, (_, i) => ({
    codigoUnico: `EMP${String(i).padStart(3, "0")}`,
    idTopico: `t${i}`,
    titulo: `Faixa ${i}`,
    artista: `v${i % VALORES_DISTINTOS}_0`,
    album: `v${i % VALORES_DISTINTOS}_0`,
  }));
  await db.batch(linhas.map((m: any) => buildMusicaUpsertStatement(db, m)));
}

async function aquecerKv(chaves: [string, string, "usuarios" | "principal" | "chartsTop50"][]): Promise<void> {
  const { invalidateCache } = await import(R + "services/shortCache.ts");
  const { lerOuMontar } = await import(R + "services/cacheKv.ts");
  const G = await import(R + "services/googleSheetsService.ts");
  for (const [chave, aba, planilha] of chaves) {
    await lerOuMontar(chave, 600, async () => {
      const linhas = await G.googleSheetsService[planilha].readValues(aba);
      // As listas do Acervo guardam a aba já sem cabeçalho (ver readRows).
      return chave.startsWith("acervo:ACERVO_") ? linhas.slice(1) : linhas;
    });
    invalidateCache(chave);
  }
}

async function medirCenarios(): Promise<Medida[]> {
  const fora: Medida[] = [];
  for (const c of CENARIOS) {
    const m = await medirRota({ rota: c.rota, tela: c.nome, metodo: c.metodo ?? "GET", corpo: c.corpo }, c.preparar);
    fora.push({ ...m, rota: `${m.rota} [${c.nome}]` });
  }
  return fora;
}

// ------------------------------------------------------------------- saída
function resumoPorTela(medidas: Medida[]) {
  const m = new Map<string, { sheets: number; d1: number; rotas: number }>();
  const emprestadas = ROTAS_EMPRESTADAS.flatMap((e) => {
    const original = medidas.find((x) => x.rota === e.rota);
    if (!original) throw new Error(`rota emprestada sem medida: ${e.rota} (tela ${e.tela})`);
    return [{ ...original, tela: e.tela }];
  });
  for (const x of [...medidas, ...emprestadas]) {
    const a = m.get(x.tela) ?? { sheets: 0, d1: 0, rotas: 0 };
    a.sheets += Math.max(0, x.sheets);
    a.d1 += Math.max(0, x.d1);
    a.rotas++;
    m.set(x.tela, a);
  }
  return [...m].map(([tela, v]) => ({ tela, ...v })).sort((a, b) => b.sheets - a.sheets);
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const rotaFiltro = args.includes("--rota") ? args[args.indexOf("--rota") + 1] : undefined;
  const medidas = await medirTudo(rotaFiltro);
  for (const m of medidas) console.log(JSON.stringify(m));
  const resumo = resumoPorTela(medidas);
  console.log("\n--- por tela (leituras do Google + viagens ao D1) ---");
  for (const r of resumo) console.log(`${String(r.sheets).padStart(3)} sheets  ${String(r.d1).padStart(3)} d1   ${r.tela} (${r.rotas} rotas)`);
  const cresce = medidas.filter((m) => m.sheets > VALORES_DISTINTOS);
  if (cresce.length) {
    console.log(`\n--- rotas cujo custo CRESCE com os dados (mais de ${VALORES_DISTINTOS} leituras com ${VALORES_DISTINTOS} valores distintos na aba falsa) ---`);
    for (const m of cresce) console.log(`${String(m.sheets).padStart(3)} sheets  ${m.rota}`);
  }
  const piores = medidas.filter((m) => m.inteiras.length).sort((a, b) => b.sheets - a.sheets);
  console.log(`\n--- rotas que leem aba INTEIRA: ${piores.length} de ${medidas.length} ---`);
  for (const m of piores) console.log(`${String(m.sheets).padStart(2)} sheets  ${m.rota}  ->  ${m.inteiras.join(", ")}`);

  const cenarios = rotaFiltro ? [] : await medirCenarios();
  if (cenarios.length) {
    console.log("\n--- cenários (o \"depois\" de correção que depende de virada de estado) ---");
    for (const c of cenarios) console.log(`${String(c.sheets).padStart(2)} sheets  ${String(c.d1).padStart(2)} d1   ${c.rota}${c.rota.includes("/social/") ? `  ->  ${c.abas.join(", ")}` : ""}`);
  }

  if (args.includes("--gravar")) {
    const velho = (await Bun.file(ARQUIVO).json().catch(() => ({}))) as { observacoes?: Record<string, string> };
    const obs = observacoesVivas(velho.observacoes, [...medidas, ...cenarios].map((m) => m.rota));
    const corpo = {
      medidoEm: new Date().toISOString().slice(0, 10),
      nota: "Piso medido com Google e D1 falsos; ms não é latência real. Ver scripts/medir-custo-servidor.ts.",
      ...(Object.keys(obs).length ? { observacoes: obs } : {}),
      medidas,
      cenarios,
      resumo,
    };
    await Bun.write(ARQUIVO, JSON.stringify(corpo, null, 2) + "\n");
    console.log(`\ngravado em ${ARQUIVO}`);
  }
  if (args.includes("--conferir")) {
    const antes = (await Bun.file(ARQUIVO).json()) as {
      medidas: Medida[];
      cenarios?: Medida[];
      observacoes?: Record<string, string>;
    };
    const obsGravadas = Object.entries(antes.observacoes ?? {});
    if (obsGravadas.length) {
      console.log(`observações do piso (${obsGravadas.length}):`);
      for (const [rota, motivo] of obsGravadas) console.log(`  ${rota}: ${motivo}`);
    }
    const porRota = new Map([...antes.medidas, ...(antes.cenarios ?? [])].map((m) => [m.rota, m]));
    const pioras: string[] = [];
    for (const m of [...medidas, ...cenarios]) {
      const a = porRota.get(m.rota);
      if (!a) { pioras.push(`${m.rota}: rota nova, sem "antes" gravado (rode --gravar)`); continue; }
      if (m.sheets > a.sheets) pioras.push(`${m.rota}: sheets ${a.sheets} -> ${m.sheets}`);
      if (m.d1 > a.d1 + Math.max(2, Math.ceil(a.d1 * 0.5))) pioras.push(`${m.rota}: d1 ${a.d1} -> ${m.d1}`);
    }
    const resumoAntes = new Map(((antes as { resumo?: { tela: string; sheets: number; d1: number }[] }).resumo ?? []).map((r) => [r.tela, r]));
    for (const r of resumo) {
      const a = resumoAntes.get(r.tela);
      if (!a) continue;
      if (r.sheets > a.sheets) pioras.push(`tela ${r.tela}: sheets ${a.sheets} -> ${r.sheets}`);
    }
    if (pioras.length) {
      console.error(`\nPIOROU em ${pioras.length} rota(s):`);
      for (const p of pioras) console.error(`  ${p}`);
      process.exit(1);
    }
    console.log(`\nOK: nenhuma das ${medidas.length + cenarios.length} rotas/cenários ficou mais cara que o gravado.`);
  }
}
