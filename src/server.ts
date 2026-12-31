import "./lib/error-capture";
import { comRota, vigiarD1 } from "../backend/src/services/sentinelaD1";

import { handleEmpireApiRoutes } from "../backend/src";
import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

// ─────────────────────────────────────────────────────────────────────────────
// Tabelas suportadas por /api/catalogo?action=<action>
// ─────────────────────────────────────────────────────────────────────────────
const ACTION_TABLE: Record<string, string> = {
  albuns: "Albuns",
  musicas: "Musicas",
  videos: "Videos",
  music_videos: "Music Videos",
};

// ─────────────────────────────────────────────────────────────────────────────
// Proxy de vídeos grandes do Telegram (serviço separado em telegram-media/,
// que fala MTProto). O token de admin do serviço nunca chega ao navegador —
// só este Worker o conhece, via secret.
// ─────────────────────────────────────────────────────────────────────────────
async function handleTelegramVideoProxy(
  request: Request,
  env: { TELEGRAM_MEDIA_SERVICE_URL?: string; TELEGRAM_MEDIA_ADMIN_TOKEN?: string },
  messageId: string,
): Promise<Response> {
  if (!env.TELEGRAM_MEDIA_SERVICE_URL || !env.TELEGRAM_MEDIA_ADMIN_TOKEN) {
    return new Response("Serviço de vídeo do Telegram não configurado.", { status: 503 });
  }
  const upstreamUrl = `${env.TELEGRAM_MEDIA_SERVICE_URL.replace(/\/$/, "")}/video/${encodeURIComponent(messageId)}`;
  const headers = new Headers({ "x-admin-token": env.TELEGRAM_MEDIA_ADMIN_TOKEN });
  const range = request.headers.get("range");
  if (range) headers.set("range", range);

  // O serviço no Render (plano gratuito) às vezes trava — "acordando" de um
  // sono prolongado, sobrecarregado por outro download simultâneo, ou preso
  // numa mensagem gigante do Telegram. Sem prazo aqui, a requisição fica
  // pendurada pro sempre e o player só mostra uma tela de carregando infinita.
  // Um teto curto transforma isso num erro rápido e claro, que o player já
  // sabe mostrar com um botão de link direto — melhor do que travar.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl, { headers, signal: controller.signal });
  } catch (error: any) {
    const timedOut = error?.name === "AbortError";
    return new Response(
      timedOut
        ? "O serviço de vídeo do Telegram demorou demais para responder (pode estar acordando ou sobrecarregado). Tente novamente em instantes."
        : "Falha ao conectar com o serviço de vídeo do Telegram.",
      { status: timedOut ? 504 : 502 },
    );
  } finally {
    clearTimeout(timeout);
  }
  const responseHeaders = new Headers(upstream.headers);
  responseHeaders.delete("x-admin-token");
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const RUNTIME_ENV_KEYS = [
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "GOOGLE_SERVICE_ACCOUNT_JSON",
  "GOOGLE_SHEETS_CREDENTIALS",
  "GOOGLE_SERVICE_ACCOUNT_CLIENT_EMAIL",
  "GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY",
  "GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY_ID",
  "GOOGLE_SERVICE_ACCOUNT_PROJECT_ID",
  "GOOGLE_SERVICE_ACCOUNT_TOKEN_URI",
  "GH_DISPATCH_TOKEN",
  "DRIVE_OAUTH_CLIENT_ID",
  "DRIVE_OAUTH_CLIENT_SECRET",
  "DRIVE_OAUTH_REFRESH_TOKEN",
  "RESEND_API_KEY",
  "SESSION_TOKEN_SECRET",
  "TV_WEBHOOK_SECRET",
  "CHARTS_INGEST_TOKEN",
  "VAPID_PUBLIC_KEY",
  "VAPID_PRIVATE_KEY",
  "VAPID_SUBJECT",
  "GEMINI_API_KEY",
] as const;

// ─────────────────────────────────────────────────────────────────────────────
// Handler de /api/catalogo — consulta Supabase REST diretamente
// ─────────────────────────────────────────────────────────────────────────────
async function handleCatalogoApi(request: Request): Promise<Response> {
  const url = new URL(request.url);

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const action = url.searchParams.get("action") ?? "";
  const table = ACTION_TABLE[action];

  if (!table) {
    return new Response(
      JSON.stringify({
        error: `Ação desconhecida: "${action}". Use: ${Object.keys(ACTION_TABLE).join(", ")}.`,
      }),
      { status: 400, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
    );
  }

  // Lê credenciais do ambiente (Cloudflare Workers env ou Node process.env)
  // Em Cloudflare Workers as variáveis chegam pelo objeto `env`; como
  // o handler foi desenhado para receber apenas `request`, lemos de
  // process.env que o bundler injeta via define() no vite.config.
  const supabaseUrl =
    (typeof process !== "undefined" && process.env?.SUPABASE_URL) ||
    (globalThis as any).__SUPABASE_URL__ ||
    "";
  const serviceKey =
    (typeof process !== "undefined" && process.env?.SUPABASE_SERVICE_ROLE_KEY) ||
    (globalThis as any).__SUPABASE_SERVICE_ROLE_KEY__ ||
    "";

  if (!supabaseUrl || !serviceKey) {
    console.error(
      "[api/catalogo] Variáveis SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY não configuradas.",
    );
    return new Response(
      JSON.stringify({ error: "Configuração do servidor incompleta. Contate o administrador." }),
      { status: 503, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
    );
  }

  // Monta a URL da REST API do Supabase
  // Tabelas com espaço precisam ser codificadas: "Music Videos" → "Music%20Videos"
  const encodedTable = encodeURIComponent(table);
  const restUrl = `${supabaseUrl}/rest/v1/${encodedTable}?select=*`;

  try {
    console.log(`[api/catalogo] Buscando tabela "${table}" em:`, restUrl);

    const res = await fetch(restUrl, {
      method: "GET",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
    });

    const body = await res.text();

    if (!res.ok) {
      console.error(`[api/catalogo] Supabase retornou HTTP ${res.status}:`, body);
      return new Response(
        JSON.stringify({ error: `Erro ao consultar tabela "${table}".`, detail: body }),
        { status: res.status, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }

    console.log(`[api/catalogo] Tabela "${table}" OK — ${body.length} bytes`);
    return new Response(body, {
      status: 200,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (err) {
    console.error("[api/catalogo] Exceção ao consultar Supabase:", err);
    return new Response(
      JSON.stringify({ error: "Erro interno ao buscar dados. Tente novamente." }),
      { status: 500, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SSR handler (TanStack Start)
// ─────────────────────────────────────────────────────────────────────────────
type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m as { default?: ServerEntry }).default ?? (m as unknown as ServerEntry),
    );
  }
  return serverEntryPromise;
}

function brandedErrorResponse(): Response {
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isCatastrophicSsrErrorBody(body: string, responseStatus: number): boolean {
  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return false;
  }
  if (!payload || Array.isArray(payload) || typeof payload !== "object") return false;
  const fields = payload as Record<string, unknown>;
  const expectedKeys = new Set(["message", "status", "unhandled"]);
  if (!Object.keys(fields).every((key) => expectedKeys.has(key))) return false;
  return (
    fields.unhandled === true &&
    fields.message === "HTTPError" &&
    (fields.status === undefined || fields.status === responseStatus)
  );
}

async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;
  const body = await response.clone().text();
  if (!isCatastrophicSsrErrorBody(body, response.status)) return response;
  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return brandedErrorResponse();
}

function injectRuntimeEnv(env: unknown): void {
  if (!env || typeof env !== "object") {
    return;
  }

  const runtimeEnv = env as Record<string, unknown>;

  for (const key of RUNTIME_ENV_KEYS) {
    const value = runtimeEnv[key];
    if (typeof value === "string" && value) {
      (globalThis as Record<string, unknown>)[`__${key}__`] = value;
    }
  }

  // FLAGS é o binding de KV do Worker (não uma string) — exposto à parte,
  // no mesmo padrão, pra handlers que hoje só recebem `request` (sem `env`)
  // conseguirem gravar/ler nele, ex: o webhook de evento de transmissão da
  // Empire TV (ver registrarEventoTransmissaoController).
  if (runtimeEnv.FLAGS && typeof runtimeEnv.FLAGS === "object") {
    (globalThis as Record<string, unknown>).__FLAGS_KV__ = runtimeEnv.FLAGS;
  }

  // CATALOGO_DB é o binding D1 (Fase 0/1 da migração Empire Catálogo —
  // Google Sheets continua sendo a fonte de verdade; isso só expõe o banco
  // pros controllers que já começaram a gravar em paralelo, mesmo padrão
  // de exposição via globalThis já usado pro FLAGS acima).
  if (runtimeEnv.CATALOGO_DB && typeof runtimeEnv.CATALOGO_DB === "object") {
    // Envolvido UMA vez aqui, com a sentinela de linhas lidas (sentinelaD1.ts): o app inteiro usa o mesmo
    // objeto, então os caches chaveados no banco (WeakMap de tabelas prontas) continuam valendo.
    (globalThis as Record<string, unknown>).__CATALOGO_DB__ = vigiarD1(runtimeEnv.CATALOGO_DB as object);
  }

  // AI é o binding do Workers AI, a reserva do Gemini nos comentários de NPC
  // (backend/src/services/iaTexto.ts).
  if (runtimeEnv.AI && typeof runtimeEnv.AI === "object") {
    (globalThis as Record<string, unknown>).__AI__ = runtimeEnv.AI;
  }
}

const DEFAULT_HOME_CONFIG = {
  order: ["meusArtistas", "billboard", "topPlataformas"] as string[],
  sections: {
    meusArtistas: { enabled: true },
    billboard: {
      enabled: true,
      fallbackUrl: "https://empirerpg-max.github.io/central/charts.html?tab=BILLBOARD%20HOT%20100",
    },
    topPlataformas: {
      enabled: true,
      links: {
        spotify: "https://empirerpg-max.github.io/central/charts.html?tab=SPOTIFY",
        apple_music: "https://empirerpg-max.github.io/central/charts.html?tab=APPLE%20MUSIC",
        youtube: "https://empirerpg-max.github.io/central/charts.html?tab=YOUTUBE",
        billboard_200:
          "https://empirerpg-max.github.io/central/charts.html?tab=DADOS%20%C3%81LBUNS",
        digital_sales: "https://empirerpg-max.github.io/central/charts.html?tab=DIGITAL%20SALES",
      } as Record<string, string>,
    },
  },
};

type FlagsKv = {
  get: (key: string) => Promise<string | null>;
  put: (key: string, value: string) => Promise<void>;
};

function deepMerge<T>(base: T, override: unknown): T {
  if (!override || typeof override !== "object") return base;
  const result: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [key, value] of Object.entries(override as Record<string, unknown>)) {
    const current = result[key];
    result[key] =
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      current &&
      typeof current === "object"
        ? deepMerge(current, value)
        : value;
  }
  return result as T;
}

async function handleHomeConfigApi(env: { FLAGS?: FlagsKv }): Promise<Response> {
  if (!env.FLAGS) {
    return Response.json(DEFAULT_HOME_CONFIG, {
      headers: { "Cache-Control": "public, max-age=15" },
    });
  }
  const raw = await env.FLAGS.get("home-config");
  const config = raw ? deepMerge(DEFAULT_HOME_CONFIG, JSON.parse(raw)) : DEFAULT_HOME_CONFIG;
  return Response.json(config, { headers: { "Cache-Control": "public, max-age=15" } });
}

const MAX_ERROR_LOG_ENTRIES = 50;

async function handleLogErrorApi(request: Request, env: { FLAGS?: FlagsKv }): Promise<Response> {
  if (!env.FLAGS) return new Response(null, { status: 204 });
  let body: { message?: string; stack?: string; path?: string };
  try {
    body = await request.json();
  } catch {
    return new Response(null, { status: 204 });
  }
  const entry = {
    ts: Date.now(),
    source: "client",
    message: String(body.message || "Erro desconhecido").slice(0, 500),
    stack: body.stack ? String(body.stack).slice(0, 2000) : undefined,
    path: body.path ? String(body.path).slice(0, 200) : undefined,
  };
  const raw = await env.FLAGS.get("error-log");
  const list = raw ? JSON.parse(raw) : [];
  list.unshift(entry);
  await env.FLAGS.put("error-log", JSON.stringify(list.slice(0, MAX_ERROR_LOG_ENTRIES)));
  return new Response(null, { status: 204 });
}

async function logServerError(env: { FLAGS?: FlagsKv }, error: unknown, path?: string) {
  if (!env.FLAGS) return;
  try {
    const entry = {
      ts: Date.now(),
      source: "server",
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack?.slice(0, 2000) : undefined,
      path,
    };
    const raw = await env.FLAGS.get("error-log");
    const list = raw ? JSON.parse(raw) : [];
    list.unshift(entry);
    await env.FLAGS.put("error-log", JSON.stringify(list.slice(0, MAX_ERROR_LOG_ENTRIES)));
  } catch {
    // Nunca deixar o log de erro derrubar a resposta original.
  }
}

const worker = {
  // Roda a cada 10 min (ver wrangler.jsonc, "triggers.crons") — processa
  // transmissões da Empire TV recém-encerradas e grava a participação dos
  // jogadores (presença + chat) em REGISTRO.
  async scheduled(event: { cron?: string } | undefined, env: unknown, ctxReal: { waitUntil: (p: Promise<unknown>) => void }) {
    // Rodada do cron com nome para a sentinela de leitura do D1 (sentinelaD1.ts): os jobs entram no
    // `waitUntil`, então a rodada só fecha quando todos terminam.
    const pendentes: Promise<unknown>[] = [];
    const ctx = { waitUntil: (p: Promise<unknown>) => void pendentes.push(p) };
    await comRota(`cron ${event?.cron ?? "?"}`, async () => {
      await worker.rodarCron(event, env, ctx);
      await Promise.allSettled(pendentes);
    }, (p) => ctxReal.waitUntil(p)).catch((err) => console.error("[scheduled] Erro na rodada:", err));
  },

  async rodarCron(event: { cron?: string } | undefined, env: unknown, ctx: { waitUntil: (p: Promise<unknown>) => void }) {
    injectRuntimeEnv(env);
    // Cron próprio do pre-save (ver src/cronJobs.ts): roda SÓ o lançamento
    // em passos, com o limite de chamadas da execução inteiro para ele.
    const { ehCronPresave, ehCicloDaHora, ehCicloDiario } = await import("./cronJobs");
    if (ehCronPresave(event?.cron)) {
      ctx.waitUntil(
        (async () => {
          const { processarLancamentosPreSaveScheduled } = await import("../backend/src/controllers/preSaveController");
          return processarLancamentosPreSaveScheduled();
        })()
          .then((r) => {
            if (r.lancados > 0 || r.falhas > 0) {
              console.log(`[scheduled] Pre-save: ${r.lancados} álbum(ns) lançado(s), ${r.falhas} falha(s).`);
            }
          })
          .catch((err) => console.error("[scheduled] Erro ao processar lançamentos de pre-save:", err)),
      );
      return;
    }
    // Comentários de NPC do Social (D1 ia_fila): fila vazia custa 1 consulta por índice. Nunca lança.
    ctx.waitUntil(
      (async () => {
        const { processarFilaNpc } = await import("../backend/src/services/socialNpcJob");
        const r = await processarFilaNpc(Date.now());
        if (r.feitos || r.falhas || r.expirados) {
          console.log(`[scheduled] Comentários de NPC: ${r.feitos} post(s), ${r.falhas} falha(s), ${r.expirados} expirado(s).`);
        }
      })().catch((err) => console.error("[scheduled] Erro na fila de comentários de NPC:", err)),
    );
    // Seguidores pelos charts: passo semanal, só quando há semana nova (chave desligada = só o KV). Nunca lança.
    ctx.waitUntil(
      (async () => {
        const { rodarPassoSeguidoresCharts } =
          await import("../backend/src/services/seguidoresChartsJob");
        const r = await rodarPassoSeguidoresCharts(Date.now());
        if (r.feito === "aplicado")
          console.log(`[scheduled] Seguidores dos charts: semana ${r.data} aplicada.`);
      })().catch((err) => console.error("[scheduled] Erro no passo dos seguidores:", err)),
    );
    const { processarParticipacaoTV, limparPresencaTVDiaria } = await import("../backend/src/controllers/tvController");
    const { limparUsoDiaria } = await import("../backend/src/controllers/usoController");
    const {
      limparStoriesExpiradosScheduled,
      limparLinhasOrfasSocialPosts,
      corrigirDesalinhamentoSocialPosts,
    } = await import("../backend/src/controllers/socialController");
    const { preencherLikesVideosSemMediaScheduled } = await import("../backend/src/controllers/videoLikesController");
    const { atualizarSnapshotMetacriticSemanalScheduled } = await import(
      "../backend/src/controllers/metacriticController"
    );
    // Religado em 2026-09-11 depois da causa raiz de verdade ser encontrada
    // e corrigida (ver tvController.ts processarParticipacaoTV): a marca de
    // "processado" era gravada por ÚLTIMO, depois de já creditar todo mundo,
    // sem nunca conferir se a escrita (appendRow, que devolve null em falha
    // em vez de lançar exceção) realmente aconteceu — se falhasse, o
    // crédito já tinha sido dado mas a marca nunca ficava, e a mesma
    // transmissão era recreditada a cada ciclo, pra sempre. Corrigido
    // gravando a marca ANTES de creditar qualquer coisa e conferindo o
    // retorno. Ficou pausado temporariamente enquanto essa causa era
    // investigada.
    ctx.waitUntil(
      processarParticipacaoTV((env as { FLAGS?: FlagsKv }).FLAGS)
        .then((r) =>
          console.log(
            `[scheduled] Participação TV: ${r.transmissoesProcessadas} transmissões, ${r.registrosGravados} registros.`,
          ),
        )
        .catch((err) => console.error("[scheduled] Erro ao processar participação TV:", err)),
    );
    // Foto do catálogo de músicas no KV (fotoCatalogoKv.ts), etapa 2 do
    // orçamento de D1. Uma gravação por rodada (144/dia contra um teto de
    // 1.000) que substitui os milhares de pedidos de usuário lendo ~1.000
    // linhas cada um do D1, cujo teto é o apertado (5 M de linhas/dia).
    // Só o cron grava a foto: se um pedido de usuário gravasse, 50 isolates
    // acordando juntos depois de uma edição virariam 50 gravações de uma vez.
    ctx.waitUntil(
      (async () => {
        const { gerarFotoCatalogoMusicas } = await import("../backend/src/services/fotoCatalogoKv");
        const r = await gerarFotoCatalogoMusicas();
        if (!r.gravou && r.motivo) console.warn(`[scheduled] Foto do catálogo não gravada: ${r.motivo}`);
      })().catch((err) => console.error("[scheduled] Erro ao gerar a foto do catálogo:", err)),
    );
    // Aviso de leitura alta do D1 (sentinelaD1.ts). Toda rodada: uma consulta
    // numa tabela de poucas dezenas de linhas. Em 30/12/2026 o teto estourou às
    // 17h30 e o dono só soube pelo e-mail da Cloudflare, com o app já sem
    // catálogo até as 21h — avisar enquanto dá para agir é o ponto.
    ctx.waitUntil(
      (async () => {
        const { avisarSeLeituraAlta } = await import("../backend/src/services/sentinelaD1");
        await avisarSeLeituraAlta();
      })().catch((err) => console.error("[scheduled] Erro no aviso de leitura do D1:", err)),
    );
    // Fila semanal da linha extra de álbum em REGISTRO (sexta 12h de
    // Brasília, ver registroAlbumFaixas.ts). Só no ciclo da hora; sem nada
    // vencido não lê nada. Nunca lança.
    if (ehCicloDaHora(new Date()))
      ctx.waitUntil(
        (async () => {
          const { liberarFilaSemanal } = await import("../backend/src/services/registroAlbumFaixas");
          const n = await liberarFilaSemanal();
          if (n) console.log(`[scheduled] Fila semanal de álbuns: ${n} linha(s) em REGISTRO.`);
        })().catch((err) => console.error("[scheduled] Erro na fila semanal de álbuns:", err)),
      );
    // Conferência de integridade dos álbuns, 1x por dia (06h de Brasília):
    // álbum que diz ter N faixas e tem menos, faixa sem Código único, faixa
    // fora de EDIÇÃO CHARTS. Nasceu do caso "Clara Kant - pré-flourish",
    // que ficou 3 semanas assim sem nada reclamar. Só grava em LOGS quando
    // acha problema. Nunca lança.
    if (ehCicloDiario(new Date()))
      ctx.waitUntil(
        (async () => {
          const { conferirAlbuns, alertarProblemasDeAlbum } = await import(
            "../backend/src/controllers/adminConferirAlbunsController"
          );
          const { problemasGraves } = await import(
            "../backend/src/controllers/faixasDoAlbumIntegridade"
          );
          const conferencia = await conferirAlbuns();
          const graves = problemasGraves(conferencia.problemas);
          if (graves.length || conferencia.avulsasSemCodigo.length) {
            await alertarProblemasDeAlbum(conferencia);
            console.log(
              `[scheduled] Conferência de álbuns: ${graves.length} álbum(ns) com faixa quebrada, ${conferencia.avulsasSemCodigo.length} música(s) avulsa(s) sem código.`,
            );
          }
        })().catch((err) => console.error("[scheduled] Erro na conferência de álbuns:", err)),
      );
    // Conferência dos clipes sem artista, 1x por dia, junto da de álbuns: "Music Videos"
    // não tem coluna de artista (o nome mora no prefixo do título), então título gravado
    // sem o "Artista - " faz o catálogo mostrar "Artista Independente". Nasceu do clipe
    // "thorns" (Clara Kant), que ficou assim sem nada reclamar. Só grava em LOGS quando
    // acha problema; nunca repara sozinha (reparo é rota de admin). Nunca lança.
    if (ehCicloDiario(new Date()))
      ctx.waitUntil(
        (async () => {
          const { conferirVideosArtista, alertarClipesSemArtista } = await import(
            "../backend/src/controllers/adminConferirVideosArtistaController"
          );
          const clipes = await conferirVideosArtista();
          if (clipes.length) {
            await alertarClipesSemArtista(clipes);
            console.log(
              `[scheduled] Conferência de clipes: ${clipes.length} sem artista no título (${clipes.filter((c) => c.tituloReparado).length} reparáveis pela música vinculada).`,
            );
          }
        })().catch((err) => console.error("[scheduled] Erro na conferência de clipes:", err)),
      );
    // Semana 1 do clipe no chart de vídeo (EDIÇÃO CHARTS!G, "WEEKS VIDEO"), 1x por dia, junto
    // das outras: até 29/12/2026 nenhum caminho do app escrevia essa coluna, então clipe
    // publicado ficava fora do chart até alguém digitar o 1 à mão — foi o caso "Clara Kant -
    // thorns", "TED - speakers" e "Ashley Spring - Clean". A gravação ao publicar já está
    // corrigida (marcarSemanaUmDoVideo); isto é a rede de segurança para quem ficou para trás
    // e para linha digitada direto na planilha. Só grava em LOGS; reparo é rota de admin
    // (nunca grava semana sozinha, para não inventar chart). Nunca lança.
    if (ehCicloDiario(new Date()))
      ctx.waitUntil(
        (async () => {
          const { conferirSemanaVideo, alertarClipesSemSemana } = await import(
            "../backend/src/controllers/adminConferirSemanaVideoController"
          );
          const clipes = await conferirSemanaVideo();
          if (clipes.length) {
            await alertarClipesSemSemana(clipes);
            console.log(
              `[scheduled] Semana 1 dos clipes: ${clipes.length} sem semana no chart de vídeo (${clipes.filter((c) => c.linhaChart !== null).length} reparáveis).`,
            );
          }
        })().catch((err) => console.error("[scheduled] Erro na conferência da semana dos clipes:", err)),
      );
    // Música gravada por cima de outra (caso "Troublemaker"), 1x por dia: conserta o que tem prova nas duas abas
    // (antes que mais uma semana de chart entre com o nome errado) e avisa em LOGS o que não tem. Nunca lança.
    if (ehCicloDiario(new Date()))
      ctx.waitUntil(
        (async () => {
          const { conferirMusicasTrocadas, alertarMusicasTrocadas, repararMusicasTrocadas } = await import(
            "../backend/src/controllers/adminConferirMusicasTrocadasController"
          );
          const casos = await conferirMusicasTrocadas();
          if (!casos.length) return;
          await alertarMusicasTrocadas(casos);
          const reparos = await repararMusicasTrocadas(casos);
          console.log(
            `[scheduled] Músicas trocadas: ${casos.length} caso(s), ${reparos.filter((r) => r.ok).length} consertado(s).`,
          );
        })().catch((err) => console.error("[scheduled] Erro na conferência de músicas trocadas:", err)),
      );
    // Cópia dos investimentos e comentários para a planilha dos charts (caso "thorns", 30/12): de hora
    // em hora, fora do ciclo das 6h, que já concentra as conferências diárias. Em dia = 4 leituras
    // pequenas no Google Sheets, zero D1/KV. Nunca lança.
    if (ehCicloDaHora(new Date()) && !ehCicloDiario(new Date()))
      ctx.waitUntil(
        (async () => {
          const { conferirCopiaInvestimentos, avisarCopiaInvestimentos } = await import(
            "../backend/src/services/copiaInvestimentos"
          );
          await avisarCopiaInvestimentos(await conferirCopiaInvestimentos({ reparar: true }));
        })().catch((err) => console.error("[scheduled] Erro na conferência dos investimentos:", err)),
      );
    // Chat da sala (Supabase): apaga o que tem mais de 7 dias, 1x por dia
    // (03:00–03:09 de Brasília). Nunca lança.
    ctx.waitUntil(
      (async () => {
        const { deveLimparAgora, limparChatAntigo } = await import("../backend/src/services/tvLimpezaChat");
        const agora = Date.now();
        if (!deveLimparAgora(event?.cron, agora)) return;
        const r = await limparChatAntigo(agora);
        console.log(`[scheduled] Chat da TV antigo apagado (HTTP ${r.status}, ok=${r.ok}).`);
      })().catch((err) => console.error("[scheduled] Erro ao limpar chat da TV:", err)),
    );
    // Lembretes do sininho "Lembrar" da Empire TV (D1 tv_lembrete), lidos só pelo
    // índice: o sino de até 200 vencidos vai numa chamada só à planilha (o resto, na
    // rodada seguinte; nenhum é descartado) e o push sai de uma fila própria, 8 por
    // execução, até 1 h depois do início (ver tvLembretes.ts). Nunca lança.
    ctx.waitUntil(
      (async () => {
        const { getCatalogoDb } = await import("../backend/src/services/catalogoDbService");
        const db = getCatalogoDb();
        if (!db) return;
        const { enviarLembretesVencidos, conciliarPendentes } = await import("../backend/src/services/tvLembretes");
        const { avisosLembreteTV, gradeParaLembretes } = await import("../backend/src/controllers/tvSalaController");
        const agora = Date.now();
        // A grade só é lida se houver lembrete vencido (ou, 1x por hora, para pegar programa adiantado/cancelado).
        const r = await enviarLembretesVencidos(db, agora, avisosLembreteTV(agora), gradeParaLembretes);
        if (r.sino || r.push) console.log(`[scheduled] Lembretes da TV: ${r.sino} no sino, ${r.push} push.`);
        if (ehCicloDaHora(new Date(agora))) {
          const m = await conciliarPendentes(db, agora, gradeParaLembretes);
          if (m) console.log(`[scheduled] Lembretes da TV ajustados à grade: ${m}.`);
        }
      })().catch((err) => console.error("[scheduled] Erro ao enviar lembretes da TV:", err)),
    );
    // Presença por minuto da TV (D1 tv_presenca): apaga o que tem mais de 30
    // dias, no máximo 1x por dia UTC (marca no KV FLAGS). Nunca lança.
    ctx.waitUntil(
      limparPresencaTVDiaria((env as { FLAGS?: FlagsKv }).FLAGS)
        .then((n) => {
          if (n) console.log(`[scheduled] Presença TV antiga apagada do D1: ${n} linha(s).`);
        })
        .catch(() => {}),
    );
    // Medição de uso (D1 uso_*): apaga o que tem mais de 90 dias, 1x por dia UTC.
    ctx.waitUntil(
      limparUsoDiaria((env as { FLAGS?: FlagsKv }).FLAGS)
        .then((n) => {
          if (n) console.log(`[scheduled] Uso antigo apagado do D1: ${n} linha(s).`);
        })
        .catch(() => {}),
    );
    ctx.waitUntil(
      limparStoriesExpiradosScheduled()
        .then((r) => console.log(`[scheduled] Stories expirados apagados: ${r.apagados}`))
        .catch((err) => console.error("[scheduled] Erro ao limpar stories expirados:", err)),
    );
    // Auto-limpeza definitiva do desalinhamento de SOCIAL_POSTS (causa raiz:
    // linha órfã com dado sobrando dentro de A:M confunde a detecção de
    // tabela do append do Sheets e joga o próximo post pra fora da coluna
    // A). Antes só existia como endpoint manual (precisava alguém abrir a
    // URL) — rodando aqui a cada ciclo do cron (10 min), nenhuma linha órfã
    // sobrevive tempo suficiente pra atrapalhar o próximo post, sem
    // depender de ninguém rodar nada na mão.
    ctx.waitUntil(
      limparLinhasOrfasSocialPosts(true)
        .then((r) => {
          if (r.itens.length > 0) {
            console.log(`[scheduled] SOCIAL_POSTS: ${r.itens.length} linha(s) órfã(s) limpas automaticamente.`);
          }
        })
        .catch((err) => console.error("[scheduled] Erro ao limpar linhas órfãs de SOCIAL_POSTS:", err)),
    );
    // GAP CONFIRMADO em 2026-09-24 (desalinhamento voltou pela 4ª vez, mesmo
    // com o cron acima ligado): limparLinhasOrfasSocialPosts só limpa
    // linhas SEM nenhum "POST-..." sobrando (célula isolada tipo só G ou só
    // K/M) — ela NUNCA corrige uma linha que já tem um post de verdade
    // deslocado pra colunas erradas (o sintoma real que o usuário via: post
    // sumido do app). Essa correção (corrigirDesalinhamentoSocialPosts)
    // sempre existiu, mas só rodava se alguém abrisse manualmente o
    // endpoint admin — nunca era chamada automaticamente. Era exatamente
    // por isso que o usuário precisava sempre corrigir na mão de novo.
    // Agora roda no mesmo ciclo do cron (10 min), com confirmar=true.
    ctx.waitUntil(
      corrigirDesalinhamentoSocialPosts(true)
        .then((r) => {
          if (r.itens.length > 0) {
            console.log(`[scheduled] SOCIAL_POSTS: ${r.itens.length} post(s) desalinhado(s) realinhados automaticamente.`);
          }
        })
        .catch((err) => console.error("[scheduled] Erro ao realinhar SOCIAL_POSTS:", err)),
    );
    const likesVideos = preencherLikesVideosSemMediaScheduled((env as { FLAGS?: FlagsKv }).FLAGS)
      .then((r) => console.log(`[scheduled] Média Likes de vídeo recalculada: ${r.atualizados} vídeos.`))
      .catch((err) => console.error("[scheduled] Erro ao recalcular likes de vídeo:", err));
    ctx.waitUntil(likesVideos);
    // Rede de segurança do espelho D1 de vídeos (ver videosD1Sync.ts):
    // compara "Music Videos"/"Comentarios_MV" com o D1 célula a célula e
    // ressincroniza se algo escapou do espelho em tempo real. Roda DEPOIS do
    // recálculo de likes acima (que escreve em Music Videos), pra não
    // comparar no meio dessas escritas. 1x/hora (não a cada 10 min): cada
    // conferência lê ~2,3 mil linhas do D1, e o plano gratuito tem limite
    // diário (spec 2026-11-26-d1-rows-read-reducao). O espelho em tempo real
    // continua valendo; isto é só a rede de segurança.
    if (ehCicloDaHora(new Date())) {
      ctx.waitUntil(
        likesVideos
          .then(async () => {
            const { reconciliarVideosD1 } = await import("../backend/src/services/videosD1Sync");
            const r = await reconciliarVideosD1();
            if (!r.videosOk || !r.comentariosOk) {
              console.log("[scheduled] Reconciliação D1 de vídeos corrigiu divergência:", JSON.stringify(r).slice(0, 2000));
            }
          })
          .catch((err) => console.error("[scheduled] Erro na reconciliação D1 de vídeos:", err)),
      );
    }
    // Catálogo "D1 primeiro" (2026-11-18): copia para a planilha real (backup)
    // as gravações feitas no D1 pelas abas ligadas. Depois do recálculo de
    // likes acima, que também grava em Music Videos.
    ctx.waitUntil(
      likesVideos
        .then(async () => {
          const { despacharFila } = await import("../backend/src/services/despachanteFilaBackup");
          const r = await despacharFila();
          if (r.gravados || r.pendentes || r.erros.length) {
            console.log("[scheduled] Fila de backup da planilha:", JSON.stringify(r).slice(0, 2000));
          }
        })
        .catch((err) => console.error("[scheduled] Erro no despachante da fila de backup:", err)),
    );
    // Conferência diária do backup (planilha) x D1 das abas "D1 primeiro":
    // só registra diferenças no log, nunca altera o D1. 1x/dia, 06:00 UTC.
    {
      const agora = new Date();
      if (agora.getUTCHours() === 6 && agora.getUTCMinutes() < 10) {
        ctx.waitUntil(
          (async () => {
            const { verificarIntegridade } = await import("../backend/src/controllers/adminD1PrimeiroController");
            const r = await verificarIntegridade();
            if (r.some((x) => !x.ok)) console.log("[scheduled] Backup da planilha difere do D1:", JSON.stringify(r).slice(0, 2000));
          })().catch((err) => console.error("[scheduled] Erro na conferência do backup:", err)),
        );
      }
    }
    // Mesma rede de segurança pro espelho D1 das abas espelhadas (espelhoAbasD1.ts): álbuns e, desde 09/12, as abas
    // de comentário de música e vídeo — é o espelho delas que tira o Google do caminho de abrir um tópico.
    //
    // 1x POR HORA, não a cada 10 min: a rodada lê cada aba inteira do Google. A escrita pelo app já ressincroniza a
    // aba na hora (aposEscritaEmAbaEspelhada); isto aqui é só rede de segurança pra mudança feita direto na planilha.
    if (ehCicloDaHora(new Date())) {
      ctx.waitUntil(
        (async () => {
          const { reconciliarAbasEspelho } = await import("../backend/src/services/espelhoAbasD1");
          const r = await reconciliarAbasEspelho();
          if (r.some((x) => !x.ok)) console.log("[scheduled] Reconciliação D1 das abas espelhadas corrigiu divergência:", JSON.stringify(r));
          // "Dá pra confiar só no D1 pros comentários desta aba?" — a contagem (coluna A da aba x count no D1) é
          // feita AQUI, nunca no caminho de abrir um tópico: uma leitura do Google sem prazo lá dentro foi o que
          // deixou um lançamento do dia sem áudio, sem letra e sem comentário (dono, 09/12 19:31).
          const { conferirEspelhoDeComentarios } = await import("../backend/src/services/espelhoComentariosCompleto");
          for (const tipo of ["musica", "video", "album"] as const) {
            await conferirEspelhoDeComentarios(tipo).catch((err) =>
              console.warn("[scheduled] Não deu pra anotar o espelho de comentários de", tipo, err),
            );
          }
        })().catch((err) => console.error("[scheduled] Erro na reconciliação D1 das abas espelhadas:", err)),
      );
    }
    // Mesma rede de segurança pra aba Musicas (musicasReconciliacaoD1.ts): o app lê `musicas`
    // do D1 primeiro, e mudança feita direto na planilha (ou perdida num pico do Google) não
    // chegava sozinha ao espelho. Falha só é logada; exclusão em massa é bloqueada lá dentro.
    //
    // 1x POR HORA, não a cada 10 min: a rodada lê a aba inteira do Google e as ~900 linhas do
    // D1. Uma hora de atraso é folgada pra uma rede de segurança (a gravação pelo app já
    // atualiza o espelho na hora) e divide por 6 o custo do que é só conferência.
    if (ehCicloDaHora(new Date())) {
      ctx.waitUntil(
      (async () => {
        const { getCatalogoDb } = await import("../backend/src/services/catalogoDbService");
        const db = getCatalogoDb();
        if (!db) return;
        const { reconciliarMusicasD1 } = await import("../backend/src/services/musicasReconciliacaoD1");
        const r = await reconciliarMusicasD1(db, { confirmar: true });
        // Rodada silenciosa (o normal) não loga: só quando houve gravação, exclusão ou erro.
        if (r.gravadas || r.apagar.length || r.bloqueado || r.erro) {
          console.log("[scheduled] Reconciliação D1 de músicas:", JSON.stringify({ ...r, apagar: r.apagar.slice(0, 20) }));
        }
        // Tripwire de custo: rodada automática que grava muito é sintoma de comparação
        // quebrada (foi o que estourou o limite diário do D1 em 09/12). Vai pro LOGS do
        // admin pra aparecer sem ninguém precisar olhar o painel da Cloudflare.
        if (r.alerta) {
          const { registrarLogSistema } = await import("../backend/src/services/logSistemaService");
          await registrarLogSistema({
            categoria: "Falha de escrita",
            oQueAconteceu: r.alerta,
            onde: "musicasReconciliacaoD1 (cron)",
            detalheTecnico: JSON.stringify({ ...r, apagar: r.apagar.slice(0, 20) }).slice(0, 45000),
          }).catch(() => {});
        }
      })().catch((err) => console.error("[scheduled] Erro na reconciliação D1 de músicas:", err)),
      );
    }
    // Espelho D1 da aba ARTISTAS: sem a marca, roda a importação única (com a
    // cópia das células completadas para a planilha); depois dela, a
    // reconciliação planilha -> D1 no máximo 1x/hora. Falha só é logada.
    ctx.waitUntil(
      (async () => {
        const { getCatalogoDb } = await import("../backend/src/services/catalogoDbService");
        const db = getCatalogoDb();
        if (!db) return;
        const { rodarCronArtistas } = await import("../backend/src/controllers/artistasPerfilController");
        const r = await rodarCronArtistas(db);
        if (r.acao !== "nada") console.log("[scheduled] Espelho D1 de artistas:", JSON.stringify(r));
      })().catch((err) => console.error("[scheduled] Erro no espelho D1 de artistas:", err)),
    );
    // A reconciliação de backlog de comentários (reconciliarPontosComentariosScheduled)
    // foi REMOVIDA daqui — era uma correção pontual de um bug antigo, não
    // deveria ter ficado rodando pra sempre. Ela reinseria automaticamente
    // qualquer comentário "sem linha em REGISTRO" que encontrasse — inclusive
    // toda vez que alguém limpava REGISTRO manualmente pra manter só
    // registro recente, ela via isso como "sumiu" e recolocava tudo de
    // volta sozinha, brigando com a limpeza manual. Ver
    // reconciliacaoRegistroController.ts (função ainda existe, só não é
    // mais chamada automaticamente).
    // Ranking do Metacritic (Acervo) — checa a cada 10 min, mas só REGRAVA
    // o snapshot uma vez por semana (corte quarta 00:00, ver
    // metacriticController.ts). O resto do tempo essa chamada é barata: só
    // compara o id da semana salvo e não faz nada.
    ctx.waitUntil(
      atualizarSnapshotMetacriticSemanalScheduled((env as { FLAGS?: FlagsKv }).FLAGS)
        .then((r) =>
          r.atualizou ? console.log(`[scheduled] Snapshot Metacritic semanal atualizado (semana ${r.semanaId}).`) : null,
        )
        .catch((err) => console.error("[scheduled] Erro ao atualizar snapshot Metacritic:", err)),
    );
  },

  async fetch(request: Request, env: unknown, ctx: { waitUntil: (promise: Promise<unknown>) => void }) {
    const url = new URL(request.url);

    injectRuntimeEnv(env);

    // Sem esse try/catch, qualquer controller de backend que deixasse uma
    // exceção escapar (leitura de planilha falhando, etc) virava um erro cru
    // do Worker em vez de uma resposta JSON — o frontend não tinha como
    // distinguir isso de "deu tudo certo, só não tem dado", e a tela
    // mostrava vazio em vez de um erro real pra tentar de novo.
    let empirePlayResponse: Response | null;
    try {
      // `ctx` repassado até createCommentController (forumController.ts)
      // pra permitir ctx.waitUntil em trabalho de fundo do comentário (nota/
      // média, Audit Log, prestígio) sem travar a resposta nem arriscar
      // perder a escrita quando a isolate é encerrada logo depois dela sair.
      empirePlayResponse = await handleEmpireApiRoutes(request, ctx);
    } catch (error) {
      console.error("[handleEmpireApiRoutes] Erro não tratado:", error);
      empirePlayResponse = url.pathname.startsWith("/api/")
        ? new Response(JSON.stringify({ success: false, error: "Erro interno no servidor." }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          })
        : null;
    }
    if (empirePlayResponse) {
      return empirePlayResponse;
    }

    // Intercepta /api/catalogo antes do SSR
    if (url.pathname.startsWith("/api/catalogo")) {
      return handleCatalogoApi(request);
    }

    // Config da Home (seções, ordem, textos/links), gerida pelo Empire Admin (mesmo KV).
    if (url.pathname === "/api/flags" && request.method === "GET") {
      return handleHomeConfigApi(env as { FLAGS?: FlagsKv });
    }

    // Log de erros do cliente (blank screens, exceptions), lido pelo Empire Admin.
    if (url.pathname === "/api/log-error" && request.method === "POST") {
      return handleLogErrorApi(request, env as { FLAGS?: FlagsKv });
    }
    // Leitura direta do error-log (mesmo dado que o Empire Admin lê) — só
    // consulta, nunca escreve nada além do que /api/log-error já grava.
    if (url.pathname === "/api/debug/error-log" && request.method === "GET") {
      const flags = env as { FLAGS?: FlagsKv };
      const raw = flags.FLAGS ? await flags.FLAGS.get("error-log") : null;
      return Response.json({ raw: raw ? JSON.parse(raw) : [] });
    }

    // Proxy de vídeos grandes do Telegram (Music Videos).
    if (url.pathname.startsWith("/api/telegram-video/") && request.method === "GET") {
      const messageId = url.pathname.slice("/api/telegram-video/".length);
      return handleTelegramVideoProxy(
        request,
        env as { TELEGRAM_MEDIA_SERVICE_URL?: string; TELEGRAM_MEDIA_ADMIN_TOKEN?: string },
        messageId,
      );
    }

    // Rota normal: SSR do TanStack Start
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      await logServerError(env as { FLAGS?: FlagsKv }, error, url.pathname);
      return brandedErrorResponse();
    }
  },
};

export default worker;
