// Empire Hub — Apps Script API client
// Mantém Apps Script + Google Sheets como backend.

import type { ConfigNpc } from "@/lib/social/npc/engajamento";
import type { NpcPerfil } from "@/lib/social/npc/geracao";
import {
  getStoredSessionToken,
  setStoredSessionToken,
  getStoredLogin,
  isAdminLogin,
  setStoredLogin,
  type LoginResult,
} from "@/components/LoginScreen";
import type { ConfigBeta, EstadoBeta, MotivoVolta, Versao } from "@/lib/beta/regras";
import { lerSalaAtual, type SalaAtual } from "@/lib/tv/salaFixa";
import type { TipoEnquete } from "@/lib/tv/enqueteNota";

// Anexa o token de sessão (quando existe) como Authorization: Bearer — só
// as ações admin-gated no backend (bypass do ID hardcoded) exigem que ele
// bata; o resto do app continua funcionando normalmente sem ele.
export function authHeaders(): Record<string, string> {
  const token = getStoredSessionToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export const SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbwxbkUndhZPtFvtK1uIFTkPNN-m6WeiFVMU3IDzuahsC0oQp8Ba2GLQFOAPkWv8eiA3/exec";

// Empire TV usa um Apps Script separado (planilha Agenda_TV)
export const TV_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycby7OeFYuai1QoTEXD427-Kn_2KBvh3nakD4iKSuOji9-i3x7sK8DD59BHRBRc5Ow1YB/exec";

export interface Artist {
  nome: string;
  foto: string;
  status: string;
  saldo: number;
  gravadora: string;
  fortuna_vendas: number | null;
  fortuna_turnes: number | null;
  fortuna_total: number | null;
  prestigio: number;
  fadiga: number;
  seguidores: number;
  vendas_total: number;
  telegram_id?: string;
  tour_info?: unknown;
  descricao?: string;
  genero?: string;
  pais?: string;
}

export interface RedCarpetPost {
  id: string;
  programaId: string;
  artista: string;
  artistaFoto: string;
  fotos: string[];
  legenda: string;
  telegramId: string;
  data: string;
  likes: number;
}

/** Um programa da galeria do Red Carpet (`GET /api/tv/red-carpet/galeria`). */
export interface GrupoGaleriaRedCarpet {
  programaId: string;
  titulo: string;
  /** "DD/MM/AAAA" */
  data: string;
  posts: RedCarpetPost[];
}

// Voto secreto: o payload nunca carrega média/total de votos — só o
// próprio app sabe se ESSE jogador já respondeu, nunca o resultado
// agregado (isso fica só na planilha, com o dono do jogo).
export interface EnquetePayload {
  id: string;
  programaId: string;
  pergunta: string;
  alvo: string;
  notaMin: number;
  notaMax: number;
  minhaNota: number | null;
}

/** Lembrete do sininho "Lembrar" (D1) — ver GET /api/tv/lembretes. */
export interface LembreteTV {
  programaId: string;
  antecedenciaMin: number;
}

/** Enquete do chat da Empire TV (D1) — ver GET /api/tv/enquetes. */
export interface EnqueteTV {
  id: string;
  pergunta: string;
  /** "nota" (fase 1d.2): opções = notas em texto, um voto, resultado = média. */
  tipo: TipoEnquete;
  opcoes: string[];
  secreto: boolean;
  soFim: boolean;
  aberta: boolean;
  encerraEm: number | null;
  criadaEm: number;
  encerradaEm: number | null;
  /** null enquanto aberta com "resultado só no fim". */
  contagem: number[] | null;
  pct: number[] | null;
  /** Pessoas que votaram. */
  total: number;
  vencedores: number[];
  meuVoto: number[] | null;
}

export interface NivelInfo {
  nivel: number;
  fase: string;
  nome: string;
  badge: string;
  prestigio: number;
}

export interface NivelJogador {
  prestigioAtual: number;
  nivelAtual: NivelInfo | null;
  proximoNivel: NivelInfo | null;
  progresso: number;
}

export interface RadarItem {
  timestamp: string;
  nome: string;
  acao: string;
  foto: string;
}

export interface Projeto {
  tipo: string;
  titulo: string;
  status: string;
  data?: string;
  detalhe?: string;
  [k: string]: unknown;
}

export interface AlbumFaixa {
  numero: number;
  titulo: string;
  artistas: string; // ex: "YAN feat. Matthew"
  duracao?: string; // "3:24"
  drive_url: string; // link público do Drive (mp3)
  letra?: string;
}

export interface AlbumPayload {
  id?: string;
  artista: string;
  titulo: string;
  genero: string;
  data: string; // YYYY-MM-DD
  capa_url: string; // link Drive da capa
  contracapa_url?: string;
  encarte: string[]; // links Drive (N imagens)
  faixas: AlbumFaixa[];
  descricao?: string;
  telegram_id?: string;
}

// ---- Empire TV ----
export interface ProgramaTV {
  id: string;
  titulo: string;
  subtitulo: string;
  categoria: string;
  // TIPO_EVENTO da aba Agenda_TV — usado pra Regras de prestígio/registro E
  // pra decidir se a sala mostra a aba "Red Carpet" (Eventos Oficiais,
  // Premiações, Superbowl).
  tipo_evento?: string;
  ao_vivo: boolean;
  finalizado?: boolean;
  status?: string;
  espectadores: number;
  cover: string;
  stream_url: string;
  /** Vídeo HLS da Kick (vem da checagem de "ao vivo"); usado pelo player do app. */
  kick_hls?: string;
  data?: string; // DD/MM/YYYY
  horario?: string; // HH:mm
  data_inicio?: string;
  duracao_min?: number;
  buff?: string;
  topico_url?: string;
}

function qs(params: Record<string, string | number | undefined>) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    u.set(k, String(v));
  }
  u.set("_t", String(Date.now()));
  return u.toString();
}

// --- Cache em memória SWR (stale-while-revalidate) ---
// Persiste em sessionStorage para navegação instantânea entre rotas.
const cache = new Map<string, { data: unknown; ts: number }>();
const CACHE_FRESH = 120_000; // 2 min: reduz refetch em navegação rápida
const CACHE_STALE = 10 * 60_000; // 10 min: ainda serve enquanto revalida
const inflight = new Map<string, Promise<unknown>>();
const SS_KEY = "empire_api_cache_v1";

// Hidrata cache do sessionStorage (uma vez, no boot)
(() => {
  if (typeof sessionStorage === "undefined") return;
  try {
    const raw = sessionStorage.getItem(SS_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Array<[string, { data: unknown; ts: number }]>;
    const cutoff = Date.now() - CACHE_STALE;
    for (const [k, v] of parsed) if (v && v.ts > cutoff) cache.set(k, v);
  } catch {}
})();

let persistTimer: ReturnType<typeof setTimeout> | null = null;
function persistCache() {
  if (typeof sessionStorage === "undefined") return;
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      // Só entradas pequenas (evita estourar o storage)
      const entries: Array<[string, { data: unknown; ts: number }]> = [];
      for (const [k, v] of cache) {
        const size = JSON.stringify(v.data).length;
        if (size < 100_000) entries.push([k, v]);
      }
      sessionStorage.setItem(SS_KEY, JSON.stringify(entries));
    } catch {}
  }, 500);
}

async function rawCall<T = unknown>(
  params: Record<string, unknown>,
  base: string = SCRIPT_URL,
): Promise<T> {
  const isPost = params.payload || JSON.stringify(params).length > 1000;
  const options: RequestInit = { method: isPost ? "POST" : "GET" };
  if (isPost) options.body = JSON.stringify(params);
  const url = isPost
    ? base
    : `${base}?${qs(params as Record<string, string | number | undefined>)}`;
  const res = await fetch(url, options);
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    return text as unknown as T;
  }
}

function fetchAndStore<T>(key: string, params: Record<string, unknown>, base: string): Promise<T> {
  const p = rawCall<T>(params, base)
    .then((data) => {
      // Não guarda resultado vazio/erro em cache — ver isEmptyish acima.
      // Preferível refazer a request na próxima montagem a servir "sem
      // dados" com aparência de definitivo por até 10 minutos.
      if (!isEmptyish(data)) {
        cache.set(key, { data, ts: Date.now() });
        persistCache();
      } else {
        cache.delete(key);
      }
      inflight.delete(key);
      return data;
    })
    .catch((e) => {
      inflight.delete(key);
      throw e;
    });
  inflight.set(key, p);
  return p;
}

async function call<T = unknown>(
  params: Record<string, unknown>,
  opts: { cache?: boolean; tv?: boolean } = {},
): Promise<T> {
  const base = opts.tv ? TV_SCRIPT_URL : SCRIPT_URL;
  if (!opts.cache) return rawCall<T>(params, base);
  const key = (opts.tv ? "TV::" : "HUB::") + JSON.stringify(params);
  const hit = cache.get(key);
  const age = hit ? Date.now() - hit.ts : Infinity;
  // Um resultado vazio guardado em cache (array vazio, objeto de erro) nunca
  // deve ser servido como se fosse "fresco" — sem essa checagem, uma falha
  // transitória do backend (ou uma resposta 200 vazia por instabilidade)
  // ficava até 10 minutos "grudada" em cache/sessionStorage, reaparecendo
  // vazia toda vez que a tela era remontada (voltar de outra tela), e só um
  // fechamento completo do app (sessionStorage limpo) resolvia de verdade.
  const trustworthy = hit && !isEmptyish(hit.data);
  if (trustworthy && age < CACHE_FRESH) return hit.data as T;
  if (trustworthy && age < CACHE_STALE) {
    if (!inflight.has(key)) fetchAndStore<T>(key, params, base).catch(() => {});
    return hit.data as T;
  }
  if (inflight.has(key)) return inflight.get(key)! as Promise<T>;
  return fetchAndStore<T>(key, params, base);
}

// Chaves de status/metadado que não contam como "conteúdo real" na hora de
// decidir se uma resposta é vazia — sem ignorá-las, {success:true, data:[]}
// nunca era detectado como vazio (o "true" sozinho já bastava pra passar).
const EMPTYISH_IGNORED_KEYS = new Set(["success", "ok"]);

// Detecta qualquer formato de resposta "vazia por dentro" — não só array
// vazio no topo, mas objetos cujos campos são todos vazios também (ex.:
// {grupos: [], artistas: []}, {dates: [], styles: []}). Sem isso, uma falha
// transitória do backend que devolve 200 com esses campos vazios ficava até
// 10 minutos "grudada" em cache (inclusive sobrevivendo a um F5, porque o
// cache persiste em sessionStorage) — exatamente o "sumiço dos dados mesmo
// recarregando" relatado várias vezes.
function isEmptyish(data: unknown): boolean {
  if (data == null) return true;
  if (Array.isArray(data)) return data.length === 0;
  if (typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if ("error" in obj || "erro" in obj) return true;
    if ("success" in obj && obj.success === false) return true;
    const values = Object.entries(obj)
      .filter(([k]) => !EMPTYISH_IGNORED_KEYS.has(k))
      .map(([, v]) => v);
    if (values.length === 0) return true;
    return values.every((v) => {
      if (v == null || v === "") return true;
      if (Array.isArray(v)) return v.length === 0;
      if (typeof v === "object") return isEmptyish(v);
      return false; // número, boolean (não ignorado) ou string não-vazia = conteúdo real
    });
  }
  return false;
}

export function invalidateCache() {
  cache.clear();
  if (typeof sessionStorage !== "undefined") {
    try {
      sessionStorage.removeItem(SS_KEY);
    } catch {}
  }
}

// Compara nomes ignorando acento/maiúscula — mesma lógica do
// normalizeComparison do backend. Sem isso, "Anníbal Páris" vindo da aba
// ARTISTAS (fonte de verdade do vínculo) podia não bater com a grafia
// vinda do catálogo geral (Apps Script) e sumir da lista "meus artistas"
// mesmo estando corretamente vinculado.
export function normalizeNome(v: string): string {
  return (v || "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function parseNumeroBR(v: unknown): number | null {
  if (v === undefined || v === null || v === "") return null;
  const cleaned = String(v).trim().replace(/\./g, "").replace(",", ".");
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : null;
}

function normalizeArtist(a: Record<string, unknown>): Artist {
  return {
    nome: String(a.nome || "").trim(),
    foto: String(a.foto || ""),
    status: String(a.status || "Livre"),
    saldo: Number(a.saldo || 0),
    gravadora: String(a.gravadora || "Independent").replace(/\s*#\d+$/, ""),
    fortuna_vendas: parseNumeroBR(a.fortuna_vendas),
    fortuna_turnes: parseNumeroBR(a.fortuna_turnes),
    fortuna_total: parseNumeroBR(a.fortuna_total),
    prestigio: Number(a.prestigio || 0),
    fadiga: Number(a.fadiga || 0),
    seguidores: Number(a.seguidores || 0),
    vendas_total: Number(a.vendas_total || 0),
    telegram_id: a.telegram_id ? String(a.telegram_id) : undefined,
    tour_info: a.tour_info,
    descricao: (a.descricao || "")?.toString().trim(),
    genero: (a.genero || "")?.toString().trim(),
    pais: (a.pais || "")?.toString().trim(),
  };
}

export interface CommonResponse {
  ok?: boolean;
  erro?: string;
  message?: string;
  id?: string;
}

// Busca rápida do cabeçalho (GET /api/busca — ver backend/src/controllers/buscaController.ts).
export type GrupoBusca = "musicas" | "videos" | "albuns" | "artistas";
export interface ItemResultadoBusca {
  grupo: GrupoBusca;
  id: string;
  titulo: string;
  subtitulo: string;
  capa?: string;
  link: string;
  dataIso?: string;
}
export interface GrupoResultadoBusca {
  grupo: GrupoBusca;
  total: number;
  itens: ItemResultadoBusca[];
}

// Rotas do Beta (`/api/beta/*`). O token vai aqui direto: o fetch embrulhado do
// __root é instalado num efeito do pai, depois da 1ª consulta do BetaProvider
// (ele só põe Authorization se ainda não houver, então não duplica).
/** Dica de admin para o servidor do Beta (ele confirma na planilha). Mesmo critério de useIsAdmin. */
export function dicaAdminDoLogin(login: Pick<LoginResult, "id" | "tipoPerfil"> | null): boolean {
  return !!login && isAdminLogin(login, login.id);
}

/**
 * JSON da resposta. Com `opts.lancarErro` (leituras estritas do Início do
 * Beta), HTTP de erro ou `success: false` vira exceção; sem ele, como sempre
 * (o JSON como veio).
 */
async function lerOuLancar(r: Response, opts: { lancarErro?: boolean }, erro: string): Promise<any> {
  if (opts.lancarErro && !r.ok) throw new Error(erro);
  const j = await r.json();
  if (opts.lancarErro && j?.success === false) throw new Error(erro);
  return j;
}

const betaChamar = <T>(caminho: string, corpo?: unknown) => chamarRota<T>(`/api/beta/${caminho}`, corpo);
/** Painel de NPCs (só admin; o servidor confere). GET sem corpo, POST com corpo. */
const npcChamar = <T>(caminho: string, corpo?: unknown) => chamarRota<T>(`/api/admin/npc/${caminho}`, corpo);

/** GET/POST das rotas `{ ok, erro }`: recusa vira Error com a mensagem do servidor. */
async function chamarRota<T>(url: string, corpo?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: corpo === undefined ? "GET" : "POST",
    headers: {
      ...authHeaders(),
      ...(dicaAdminDoLogin(getStoredLogin()) ? { "X-Empire-Admin": "1" } : {}),
      ...(corpo === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
    cache: "no-store",
  });
  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    // corpo vazio ou inválido
  }
  const j = (json && typeof json === "object" ? json : {}) as { ok?: boolean; erro?: string };
  if (!res.ok || j.ok === false) throw new Error(j.erro || `Falha (${res.status}).`);
  return j as T;
}

/** NPC no formulário do admin: sem `id` é um novo. */
export type NpcParaSalvar = Omit<NpcPerfil, "id"> & { id?: string };
export interface FilaNpc {
  contagem: Record<string, number>;
  itens: { id: string; tipo: string; ref: string; status: string; tentativas: number; criado_em_ms: number }[];
  chamadasHoje: number;
  chamadasDiaMax: number;
}
export interface DenunciaNpc {
  id: string;
  npcId: string;
  nome: string;
  texto: string;
  denuncias: number;
  oculto: boolean;
}

/** Pesos dos seguidores calculados do Social (só admin; o servidor confere). */
export interface PerfilParaPrevia {
  artista: string;
  rede: string;
  midia: boolean;
  posts: number;
  curtidas: number;
  comentarios: number;
  reposts: number;
  /** Base dos charts guardada no D1 e o fator social dela; null = sem linha (vale o piso). */
  base: number | null;
  fator: number | null;
}
export interface PesosSocialDados {
  pesos: { P: number; C: number; M: number; R: number };
  chartsLigado: boolean;
  perfis: PerfilParaPrevia[];
}
async function socialPesosChamar(corpo?: unknown): Promise<PesosSocialDados> {
  const res = await fetch("/api/admin/social-pesos", {
    method: corpo === undefined ? "GET" : "POST",
    headers: {
      ...authHeaders(),
      ...(corpo === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
    cache: "no-store",
  });
  let json: { success?: boolean; error?: string; data?: PesosSocialDados } | null = null;
  try {
    json = await res.json();
  } catch {
    // corpo vazio ou inválido
  }
  if (!res.ok || !json || json.success === false || !json.data) throw new Error(json?.error || `Falha (${res.status}).`);
  return json.data;
}

export const api = {
  socialPesos: () => socialPesosChamar(),
  salvarSocialPesos: (pesos: { P: number; C: number; M: number; R: number }) => socialPesosChamar(pesos),
  salvarSeguidoresCharts: (chartsLigado: boolean) => socialPesosChamar({ chartsLigado }),
  betaEstado: () => betaChamar<EstadoBeta & { ok: true }>("estado"),
  betaEscolher: (c: { versao: Versao; motivo?: MotivoVolta; texto?: string; tela?: string; rota?: string }) =>
    betaChamar<{ ok: true; versao: Versao }>("escolha", c),
  betaBoasVindas: () => betaChamar<{ ok: true }>("boas-vindas", {}),
  betaReportar: (r: { texto: string; tela: string; rota: string; versao: Versao; printUrl?: string; tecnico?: string }) =>
    betaChamar<{ ok: true; id: string | number }>("reporte", r),
  betaListarReportes: (p: { status?: string; antesDe?: string | number } = {}) => {
    const q = new URLSearchParams();
    if (p.status) q.set("status", p.status);
    if (p.antesDe !== undefined) q.set("antesDe", String(p.antesDe));
    const s = q.toString();
    return betaChamar<{ ok: true; reportes: unknown[] }>(`reportes${s ? `?${s}` : ""}`);
  },
  betaMudarStatus: (id: string | number, status: string) =>
    betaChamar<{ ok: true }>("reporte/status", { id, status }),
  betaConfig: () => betaChamar<{ ok: true; config: ConfigBeta }>("config"),
  betaSalvarConfig: (config: ConfigBeta) => betaChamar<{ ok: true; config: ConfigBeta }>("config", config),
  npcElenco: () => npcChamar<{ ok: true; npcs: NpcPerfil[] }>("elenco"),
  npcSalvar: (npc: NpcParaSalvar) => npcChamar<{ ok: true; id: string }>("elenco", { acao: "salvar", npc }),
  npcAtivar: (id: string, ativo: boolean) => npcChamar<{ ok: true }>("elenco", { acao: "ativar", id, ativo }),
  npcAtivarTodos: () => npcChamar<{ ok: true; ativados: number }>("elenco", { acao: "ativar-todos" }),
  npcGerarLote: () => npcChamar<{ ok: true; criados: number; rejeitados: number }>("elenco", { acao: "gerar" }),
  npcCarregarElenco: () => npcChamar<{ ok: true; npcs: number; relacoes: number }>("elenco", { acao: "carregar-elenco" }),
  npcMemorias: (id: string) =>
    npcChamar<{ ok: true; memorias: { artista: string; lembrancas: string[]; atualizadoEmMs: number }[] }>("elenco", { acao: "memorias", id }),
  npcApagarMemoria: (id: string, artista: string) => npcChamar<{ ok: true }>("elenco", { acao: "apagar-memoria", id, artista }),
  npcFila: () => npcChamar<{ ok: true } & FilaNpc>("fila"),
  npcReprocessar: (id: string) => npcChamar<{ ok: true }>("fila/reprocessar", { id }),
  npcDenuncias: () => npcChamar<{ ok: true; denuncias: DenunciaNpc[] }>("denuncias"),
  npcHistorico: (de?: string) => npcChamar<{ ok: true; nome: string; arquivo: string; total: number }>("historico", de ? { de } : {}),
  npcConfig: () => npcChamar<{ ok: true; config: ConfigNpc }>("config"),
  npcSalvarConfig: (mudanca: Partial<ConfigNpc>) => npcChamar<{ ok: true; config: ConfigNpc }>("config", mudanca),
  async buscar(
    q: string,
    opcoes: { grupo?: GrupoBusca; limite?: number; signal?: AbortSignal } = {},
  ): Promise<{ grupos: GrupoResultadoBusca[] }> {
    const params = new URLSearchParams({ q });
    if (opcoes.grupo) params.set("grupo", opcoes.grupo);
    if (opcoes.limite) params.set("limite", String(opcoes.limite));
    try {
      const res = await fetch(`/api/busca?${params}`, { cache: "no-store", signal: opcoes.signal });
      if (!res.ok) return { grupos: [] };
      const json = await res.json();
      return { grupos: Array.isArray(json?.grupos) ? json.grupos : [] };
    } catch (err) {
      if ((err as Error)?.name === "AbortError") throw err;
      return { grupos: [] };
    }
  },
  // chamada genérica de baixo nível (mantida para compatibilidade com chamadas diretas)
  call: <T = unknown>(params: Record<string, unknown>, opts: { cache?: boolean } = {}) =>
    call<T>(params, opts),

  // Dono do artista agora vem da aba ARTISTAS da planilha "Usuários" (nosso
  // Worker), não mais do Apps Script legado — que misturava donos errados
  // (ex: artista de outro jogador aparecendo como "meu"). O Worker resolve
  // o ID (telegram_id histórico, ou o próprio ID do login) pro nome do
  // jogador e casa contra a aba ARTISTAS; aqui só cruzamos os nomes
  // devolvidos com a lista completa de artistas (ainda vinda do Apps
  // Script) pra ter os dados econômicos de cada um.
  // `opts.lancarErro` (Para você do Beta): falha na leitura dos nomes vira erro
  // em vez de "nenhum artista"; quem chama sem a opção continua como hoje.
  async meusArtistas(
    telegramId: string,
    usuarioFallback?: string,
    opts: { lancarErro?: boolean } = {},
  ): Promise<Artist[]> {
    if (!telegramId || telegramId === "guest") return [];
    // `usuarioFallback` (login.usuario, quando disponível): o backend tenta
    // de novo por nome de usuário se o telegramId não achar nenhum artista
    // — cobre o caso real de telegramId divergente do dono cadastrado em
    // ARTISTAS (ex: sessão de impersonação/login fora do Telegram) sem
    // quebrar nada pra quem já funciona normalmente.
    const qs = new URLSearchParams({ telegramId });
    if (usuarioFallback) qs.set("usuario", usuarioFallback);
    const [nomesRes, todos] = await Promise.all([
      opts.lancarErro
        ? fetch(`/api/artistas/meus-nomes?${qs.toString()}`).then((r) => {
            if (!r.ok) throw new Error("Falha ao ler os seus artistas");
            return r.json();
          })
        : fetch(`/api/artistas/meus-nomes?${qs.toString()}`)
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
      api.listarTodos(),
    ]);
    const meusNomes: string[] = Array.isArray(nomesRes?.data) ? nomesRes.data : [];
    // A aba ARTISTAS é a fonte de verdade de posse — nunca escondemos um
    // artista por ele não ter (ou não bater o nome) no catálogo legado
    // (Apps Script). Quando não acha os dados completos lá, mostra um
    // perfil mínimo só com o nome mesmo assim.
    const porNomeNorm = new Map(todos.map((a) => [normalizeNome(a.nome), a]));
    return meusNomes.map(
      (nome) =>
        porNomeNorm.get(normalizeNome(nome)) || {
          ...normalizeArtist({}),
          nome,
        },
    );
  },
  async meuNivel(identificador: {
    telegramId?: string;
    usuario?: string;
  }): Promise<NivelJogador | null> {
    const { telegramId, usuario } = identificador;
    if (!telegramId && !usuario) return null;
    const params = new URLSearchParams();
    if (telegramId) params.set("telegramId", telegramId);
    if (usuario) params.set("usuario", usuario);
    try {
      const res = await fetch(`/api/user/nivel?${params.toString()}`);
      if (!res.ok) return null;
      const json = await res.json();
      return json.success ? (json.data as NivelJogador) : null;
    } catch {
      return null;
    }
  },
  // Biografia (e foto de origem) do artista — aba própria "INFOS ACTS" na
  // planilha registrosCharts, editada direto pelo dono do artista lá (não
  // tem tela de edição no app pra isso). Fonte real da biografia — o campo
  // "descricao" que vinha do Apps Script legado às vezes trazia lixo (até
  // uma data crua) em vez de texto de verdade.
  async getArtistInfo(
    nome: string,
  ): Promise<{ foto: string; biografia: string; capa: string; capaMobile: string } | null> {
    try {
      const res = await fetch(`/api/artistas/infos?nome=${encodeURIComponent(nome)}`);
      if (!res.ok) return null;
      const json = await res.json();
      return json.success ? json.data : null;
    } catch {
      return null;
    }
  },
  // Grava o link do novo upload de foto na coluna F da aba INFOS ACTS —
  // nunca sobrescreve a foto "oficial" (coluna C, editada à mão pelo dono).
  async setArtistFoto(nome: string, fotoUrl: string): Promise<{ success: boolean; error?: string }> {
    const res = await fetch("/api/artistas/foto", {
      method: "POST",
      // Token de sessão: o servidor confere se é o dono do artista (ou admin)
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ nome, fotoUrl }),
    });
    return res.json();
  },
  // Grava o texto novo na coluna E ("biografia") da aba INFOS ACTS — antes
  // só dava pra editar direto na planilha.
  async setArtistBiografia(
    nome: string,
    biografia: string,
  ): Promise<{ success: boolean; error?: string }> {
    const res = await fetch("/api/artistas/biografia", {
      method: "POST",
      // Token de sessão: o servidor confere se é o dono do artista (ou admin)
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ nome, biografia }),
    });
    return res.json();
  },
  // Grava o link da capa (banner) do perfil nas colunas R (desktop) e S
  // (mobile) da aba INFOS ACTS — diferente da foto do artista (coluna C/I).
  async setArtistCapa(
    nome: string,
    capaUrl?: string,
    capaMobileUrl?: string,
  ): Promise<{ success: boolean; error?: string }> {
    const res = await fetch("/api/artistas/capa", {
      method: "POST",
      // Token de sessão: o servidor confere se é o dono do artista (ou admin)
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ nome, capaUrl, capaMobileUrl }),
    });
    return res.json();
  },
  // Migrado do Apps Script legado — a aba ARTISTAS (Worker próprio) já
  // guarda saldo/seguidores/vendas_total/descricao/genero/pais como colunas
  // prontas, então uma única chamada a /api/artistas/listar-todos basta
  // (ver getAllArtistasController). Não há mais fallback pro Apps Script —
  // artista recém-criado aparece na hora, sem esperar o Apps Script.
  async listarTodos(): Promise<Artist[]> {
    try {
      const res = await fetch("/api/artistas/listar-todos", { cache: "no-store" });
      if (!res.ok) return [];
      const json = await res.json();
      const rows: Record<string, unknown>[] = Array.isArray(json?.data) ? json.data : [];
      return rows.map((r) => normalizeArtist(r));
    } catch {
      return [];
    }
  },
  async projetos(nome: string): Promise<Projeto[]> {
    try {
      const res = await fetch(`/api/projetos?artista=${encodeURIComponent(nome)}`);
      const json = await res.json().catch(() => null);
      const data = Array.isArray(json?.data) ? json.data : [];
      return data;
    } catch {
      return [];
    }
  },

  async comprarTour(p: {
    nome: string;
    tipo: string;
    titulo: string;
    dataInicio: string;
    qtd: number;
    continente: string;
  }): Promise<CommonResponse> {
    invalidateCache();
    const res = await fetch("/api/turnes/comprar-simples", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(p),
    });
    const json = await res.json().catch(() => ({}));
    return { ok: !!json.success, erro: json.error, message: json.error };
  },
  async rescisao(p: { nome: string; destino: string }): Promise<CommonResponse> {
    invalidateCache();
    const res = await fetch("/api/artistas/rescisao", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(p),
    });
    const json = await res.json().catch(() => ({}));
    return { ok: !!json.ok, erro: json.erro, message: json.erro };
  },

  // ---- Medição de uso (admin) ----
  /**
   * Admin: resumo da medição de uso entre dois dias UTC (AAAA-MM-DD, até 90
   * dias). `null` = falhou (rede, 403, erro do servidor) — distinto de vazio.
   */
  async resumoUso(de: string, ate: string): Promise<ResumoUso | null> {
    try {
      const res = await fetch(`/api/uso/resumo?de=${encodeURIComponent(de)}&ate=${encodeURIComponent(ate)}`);
      if (!res.ok) return null;
      const j = await res.json();
      if (!j?.ok) return null;
      const lista = <T,>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : []);
      return {
        jogadores: Number(j.jogadores) || 0,
        telas: lista<ResumoUso["telas"][number]>(j.telas),
        acoes: lista<ResumoUso["acoes"][number]>(j.acoes),
        caminhos: lista<ResumoUso["caminhos"][number]>(j.caminhos),
        porAparelho: lista<ResumoUso["porAparelho"][number]>(j.porAparelho),
      };
    } catch {
      return null;
    }
  },

  // ---- Empire TV ----
  // Migrado do Apps Script (TV_SCRIPT_URL) pro nosso backend — lê direto a
  // aba Programacao_RPG (planilha Agenda_TV) e já calcula "ao vivo agora"
  // numa passada só, sem a segunda chamada extra que o Apps Script exigia.
  async listarProgramasTV(): Promise<ProgramaTV[]> {
    return (await api.listarProgramasTVComKick(false)).programas;
  },
  /**
   * Grade da TV. Com `comKick`, a mesma resposta traz o "está ao vivo?" de
   * cada canal da Kick (um pedido só, em vez de grade + Kick separados).
   * `ok` = a grade respondeu (falha de rede não apaga a grade na tela).
   */
  async listarProgramasTVComKick(comKick = true): Promise<{
    ok: boolean;
    programas: ProgramaTV[];
    kick: Record<string, { live: boolean; viewers?: number; title?: string; playbackUrl?: string }>;
    /** Sala fixa (fase 1d): programa no ar ou o próximo, decidido pelo servidor. null = não veio. */
    sala: SalaAtual | null;
  }> {
    try {
      const res = await fetch(`/api/tv/programas${comKick ? "?kick=1" : ""}`);
      if (!res.ok) return { ok: false, programas: [], kick: {}, sala: null };
      const json = await res.json();
      const data = Array.isArray(json?.data) ? json.data : [];
      const kick = json?.kick && typeof json.kick === "object" ? json.kick : {};
      const programas = data.map((x: Record<string, unknown>) => ({
        id: String(x.id || ""),
        titulo: String(x.titulo || ""),
        subtitulo: String(x.subtitulo || ""),
        categoria: String(x.categoria || ""),
        tipo_evento: x.tipo_evento ? String(x.tipo_evento) : undefined,
        ao_vivo: !!x.ao_vivo,
        finalizado: !!x.finalizado,
        status: x.status ? String(x.status) : undefined,
        espectadores: Number(x.espectadores || 0),
        cover: driveImg(String(x.cover || "")) || String(x.cover || ""),
        stream_url: String(x.stream_url || ""),
        data: x.data ? String(x.data) : undefined,
        horario: x.horario ? String(x.horario) : undefined,
        data_inicio: x.data && x.horario ? `${x.data} ${x.horario}` : undefined,
        duracao_min: x.duracao_min ? Number(x.duracao_min) : undefined,
        buff: x.buff ? String(x.buff) : undefined,
        topico_url: x.topico_url ? String(x.topico_url) : undefined,
      }));
      return { ok: true, programas, kick, sala: lerSalaAtual(json?.sala) };
    } catch {
      return { ok: false, programas: [], kick: {}, sala: null };
    }
  },

  // ---- Red Carpet (Empire TV) ----
  /**
   * Galeria do Red Carpet (aba Empire TV do Beta): todos os guardados, por
   * programa, do mais novo ao mais antigo. Lança erro se falhar (a tela mostra
   * o estado de erro em vez de "vazio").
   */
  async listarGaleriaRedCarpet(): Promise<GrupoGaleriaRedCarpet[]> {
    const res = await fetch("/api/tv/red-carpet/galeria");
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success || !Array.isArray(json.grupos)) throw new Error(json?.error || `Erro ${res.status}`);
    return json.grupos as GrupoGaleriaRedCarpet[];
  },
  async listarRedCarpet(programaId: string): Promise<RedCarpetPost[]> {
    try {
      const res = await fetch(`/api/tv/red-carpet?programaId=${encodeURIComponent(programaId)}`);
      const json = await res.json().catch(() => null);
      return Array.isArray(json?.data) ? json.data : [];
    } catch {
      return [];
    }
  },
  async postarRedCarpet(payload: {
    programaId: string;
    artista: string;
    artistaFoto?: string;
    fotos: string[];
    legenda?: string;
    telegramId: string;
    programaTitulo?: string;
  }): Promise<{ success: boolean; data?: RedCarpetPost; error?: string }> {
    const res = await fetch("/api/tv/red-carpet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.json();
  },
  async curtirRedCarpet(
    postId: string,
    tgId: string,
  ): Promise<{ success: boolean; likes?: number; error?: string }> {
    const res = await fetch("/api/tv/red-carpet/curtir", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId, tgId }),
    });
    return res.json();
  },
  async deletarRedCarpet(
    postId: string,
    tgId: string,
  ): Promise<{ success: boolean; error?: string }> {
    const res = await fetch("/api/tv/red-carpet/deletar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId, tgId }),
    });
    return res.json();
  },
  async rankingRedCarpet(programaId?: string): Promise<RedCarpetPost[]> {
    try {
      const qs = programaId ? `?programaId=${encodeURIComponent(programaId)}` : "";
      const res = await fetch(`/api/tv/red-carpet/ranking${qs}`);
      const json = await res.json().catch(() => null);
      return Array.isArray(json?.data) ? json.data : [];
    } catch {
      return [];
    }
  },

  // ---- Enquete (Empire TV) — cadastrada à mão na aba ENQUETES, sem deploy ----
  async buscarEnquete(programaId: string, tgId?: string): Promise<EnquetePayload | null> {
    try {
      const qs = new URLSearchParams({ programaId, ...(tgId ? { tgId } : {}) });
      const res = await fetch(`/api/tv/enquete?${qs.toString()}`);
      const json = await res.json().catch(() => null);
      return json?.success ? json.data : null;
    } catch {
      return null;
    }
  },
  async responderEnquete(payload: {
    enqueteId: string;
    programaId: string;
    tgId: string;
    nome: string;
    nota: number;
  }): Promise<{ success: boolean; error?: string }> {
    const res = await fetch("/api/tv/enquete/responder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  // ---- Enquetes do chat da Empire TV (D1) ----
  /** Lista as enquetes da sala (abertas primeiro). null = falhou (mantém a lista atual). */
  async listarEnquetesTV(programaId: string): Promise<EnqueteTV[] | null> {
    try {
      const res = await fetch(`/api/tv/enquetes?programa_id=${encodeURIComponent(programaId)}`, {
        headers: { ...authHeaders() },
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok || !Array.isArray(json.enquetes)) return null;
      return json.enquetes as EnqueteTV[];
    } catch {
      return null;
    }
  },
  /** Lembretes da pessoa ainda por avisar. null = falhou (sem sessão, rede ou servidor). */
  async listarLembretesTV(): Promise<LembreteTV[] | null> {
    try {
      const res = await fetch("/api/tv/lembretes", { headers: { ...authHeaders() } });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok || !Array.isArray(json.lembretes)) return null;
      return json.lembretes as LembreteTV[];
    } catch {
      return null;
    }
  },
  /** Cria/troca o lembrete do programa; `antecedenciaMin = null` apaga. O servidor busca o início na grade. */
  async gravarLembreteTV(programaId: string, antecedenciaMin: number | null): Promise<{ ok: boolean; erro?: string }> {
    try {
      const res = await fetch("/api/tv/lembretes", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ programa_id: programaId, antecedencia_min: antecedenciaMin }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) return { ok: false, erro: String(json?.erro || `Erro ${res.status}`) };
      return { ok: true };
    } catch {
      return { ok: false, erro: "Sem conexão." };
    }
  },
  /** Denuncia uma mensagem do chat da TV: só registra e avisa a equipe, nada some. */
  async denunciarMensagemTV(d: {
    mensagemId: string;
    autorNome: string;
    autorId: string;
    texto: string;
    programaTitulo: string;
  }): Promise<{ ok: boolean; erro?: string }> {
    try {
      const res = await fetch("/api/tv/chat/denunciar", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(d),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) return { ok: false, erro: String(json?.erro || `Erro ${res.status}`) };
      return { ok: true };
    } catch {
      return { ok: false, erro: "Sem conexão." };
    }
  },

  /**
   * Admin cria a enquete (o servidor avisa no chat). `encerraEmMin` = 2/5/10/15 ou 0 (o servidor conta pelo relógio dele).
   * Nota: `notaMin`/`notaMax` no lugar das opções (o servidor monta as notas).
   */
  async criarEnqueteTV(e: {
    programaId: string;
    pergunta: string;
    tipo: TipoEnquete;
    opcoes: string[];
    notaMin?: number;
    notaMax?: number;
    secreto: boolean;
    soFim: boolean;
    encerraEmMin: 0 | 2 | 5 | 10 | 15;
  }): Promise<{ ok: boolean; id?: string; erro?: string }> {
    try {
      const res = await fetch("/api/tv/enquetes", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          programa_id: e.programaId,
          pergunta: e.pergunta,
          tipo: e.tipo,
          opcoes: e.opcoes,
          secreto: e.secreto,
          so_fim: e.soFim,
          ...(e.encerraEmMin > 0 ? { encerra_em_min: e.encerraEmMin } : {}),
          ...(e.tipo === "nota" ? { nota_min: e.notaMin, nota_max: e.notaMax } : {}),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) return { ok: false, erro: String(json?.erro || `Erro ${res.status}`) };
      return { ok: true, id: json.id };
    } catch {
      return { ok: false, erro: "Sem conexão." };
    }
  },
  /** Vota (troca o voto se já tinha). status: 200 ok, 401 sem sessão, 409 encerrada, 400 inválido, 0 sem conexão. */
  async votarEnqueteTV(
    programaId: string,
    enqueteId: string,
    opcoes: number[],
  ): Promise<{ ok: boolean; status: number; erro?: string }> {
    try {
      const res = await fetch("/api/tv/enquetes/votar", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ programa_id: programaId, enquete_id: enqueteId, opcoes }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) return { ok: false, status: res.status, erro: json?.erro ? String(json.erro) : undefined };
      return { ok: true, status: res.status };
    } catch {
      return { ok: false, status: 0, erro: "Sem conexão." };
    }
  },
  /**
   * Quem votou em cada opção (só enquete pública; anônima ou "resultado só no
   * fim" aberta → erro). Só sob demanda ("Ver quem votou"), nunca no refresh.
   */
  async votantesEnqueteTV(
    programaId: string,
    enqueteId: string,
  ): Promise<{ ok: true; votantes: string[][] } | { ok: false; erro: string }> {
    try {
      const qs = new URLSearchParams({ programa_id: programaId, enquete_id: enqueteId });
      const res = await fetch(`/api/tv/enquetes/votantes?${qs.toString()}`);
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok || !Array.isArray(json.votantes)) {
        return { ok: false, erro: String(json?.erro || `Erro ${res.status}`) };
      }
      return {
        ok: true,
        votantes: (json.votantes as unknown[]).map((l) => (Array.isArray(l) ? l.map((x) => String(x)) : [])),
      };
    } catch {
      return { ok: false, erro: "Sem conexão." };
    }
  },
  /** Admin encerra (o servidor avisa no chat e grava na planilha). */
  async encerrarEnqueteTV(programaId: string, enqueteId: string): Promise<{ ok: boolean; erro?: string }> {
    try {
      const res = await fetch("/api/tv/enquetes/encerrar", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ programa_id: programaId, enquete_id: enqueteId }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) return { ok: false, erro: String(json?.erro || `Erro ${res.status}`) };
      return { ok: true };
    } catch {
      return { ok: false, erro: "Sem conexão." };
    }
  },

  /**
   * Envia as idades (ms) dos minutos marcados na sala/mini player da Empire TV.
   * O jogador vem da sessão (Authorization); telegram_id é só o fallback.
   * keepalive: o envio sobrevive a fechar a aba (pagehide). true = gravado.
   */
  async enviarMinutosPresenca(
    programaId: string,
    idadesMs: number[],
    nome: string,
    opts: { timeoutMs?: number } = {},
  ): Promise<boolean> {
    // Envio comum tem prazo (requisição pendurada não trava os próximos);
    // envio de saída (pagehide) vai sem prazo, só com keepalive.
    const ctrl = opts.timeoutMs && typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), opts.timeoutMs) : null;
    try {
      const login = getStoredLogin();
      const res = await fetch("/api/tv/presenca", {
        method: "POST",
        keepalive: true,
        ...(ctrl ? { signal: ctrl.signal } : {}),
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          programa_id: programaId,
          idades_ms: idadesMs,
          nome,
          ...(login?.id ? { telegram_id: String(login.id) } : {}),
        }),
      });
      if (!res.ok) return false;
      const json = await res.json().catch(() => null);
      return json?.ok === true;
    } catch {
      return false;
    } finally {
      if (timer) clearTimeout(timer);
    }
  },
  /** Admin marca o início/término real da transmissão (crédito no próximo cron após "fim"). */
  async eventoAdminTV(
    programaId: string,
    acao: "inicio" | "fim",
  ): Promise<{ ok: boolean; acao?: string; inicioTs?: number; fimTs?: number; erro?: string }> {
    try {
      const res = await fetch("/api/tv/evento-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ programa_id: programaId, acao }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        return { ok: false, erro: String(json?.erro || `Erro ${res.status}`) };
      }
      return { ok: true, acao: json.acao, inicioTs: json.inicioTs, fimTs: json.fimTs };
    } catch {
      return { ok: false, erro: "Sem conexão." };
    }
  },
  /** Estado atual do Início/Término marcados pelo admin (pra barra depois de recarregar). */
  async estadoEventoAdminTV(programaId: string): Promise<{ inicioTs?: number; fimTs?: number } | null> {
    try {
      const res = await fetch(`/api/tv/evento-admin?programa_id=${encodeURIComponent(programaId)}`, {
        headers: { ...authHeaders() },
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) return null;
      return {
        inicioTs: typeof json.inicioTs === "number" ? json.inicioTs : undefined,
        fimTs: typeof json.fimTs === "number" ? json.fimTs : undefined,
      };
    } catch {
      return null;
    }
  },
  /** Presença da sala. Com `jogadorId`, só a linha dessa pessoa (lê 1 linha no D1, não a sala toda). */
  async listarPresencaTV(
    programa_id: string,
    jogadorId?: string,
  ): Promise<
    Array<{ telegram_id: string; nome: string; watched_seconds: number; percentual: number }>
  > {
    try {
      const so = jogadorId ? `&jogador_id=${encodeURIComponent(jogadorId)}` : "";
      const res = await fetch(`/api/tv/presenca?programa_id=${encodeURIComponent(programa_id)}${so}`);
      if (!res.ok) return [];
      const json = await res.json();
      const data = Array.isArray(json?.data) ? json.data : [];
      return data.map((x: Record<string, unknown>) => ({
        telegram_id: String(x.telegram_id || ""),
        nome: String(x.nome || "Anônimo"),
        watched_seconds: Number(x.watched_seconds || 0),
        percentual: Number(x.percentual || 0),
      }));
    } catch {
      return [];
    }
  },
  async listarArquivoTV(): Promise<
    Array<{ data: string; hora: string; sala: string; total_msgs: number }>
  > {
    const r = await call<any[]>({ acao: "listar_arquivo_tv" }, { cache: true, tv: true });
    return Array.isArray(r)
      ? r.map((x) => ({
          data: String(x.data || ""),
          hora: String(x.hora || ""),
          sala: String(x.sala || ""),
          total_msgs: Number(x.total_msgs || 0),
        }))
      : [];
  },

  // ---- Álbuns (migrado do Apps Script pro Worker — reaproveita o mesmo
  // catálogo de "álbuns antigos" já servido por /api/albuns-antigos e
  // /api/playlists/albuns) ----
  async lancarAlbum(payload: AlbumPayload): Promise<CommonResponse> {
    const res = await fetch("/api/playlists/albuns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({ ok: false }));
    return { ok: !!json.ok, id: json.id, message: json.error };
  },
  async getAlbum(id: string): Promise<AlbumPayload | null> {
    try {
      const res = await fetch(`/api/albuns-antigos/${encodeURIComponent(id)}`);
      const json = await res.json().catch(() => null);
      if (!json || json.error) return null;
      return json as AlbumPayload;
    } catch {
      return null;
    }
  },
  async listarAlbuns(nome?: string): Promise<AlbumPayload[]> {
    try {
      const res = await fetch("/api/albuns-antigos");
      const json = await res.json().catch(() => null);
      const data: AlbumPayload[] = Array.isArray(json) ? json : [];
      if (!nome) return data;
      const alvo = nome.trim().toLowerCase();
      return data.filter((a) => a.artista?.trim().toLowerCase() === alvo);
    } catch {
      return [];
    }
  },
  // Reaproveita o mesmo endpoint de edição de "álbuns antigos"
  // (/api/playlists/albuns/editar) — getAlbum/listarAlbuns/lancarAlbum já
  // usam esse catálogo (SHEET_ALBUNS), então editar precisa ir pro mesmo
  // lugar, senão a edição fica invisível pra quem lê o álbum depois.
  async editarAlbum(payload: AlbumPayload): Promise<CommonResponse> {
    const res = await fetch("/api/playlists/albuns/editar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: payload.id || "",
        tgId: payload.telegram_id || "",
        artista: payload.artista,
        titulo: payload.titulo,
        genero: payload.genero,
        data: payload.data,
        descricao: payload.descricao,
        capa_url: payload.capa_url,
        contracapa_url: payload.contracapa_url,
        faixas: payload.faixas,
      }),
    });
    const json = await res.json().catch(() => ({ ok: false }));
    return { ok: !!json.ok, message: json.error, erro: json.error };
  },

  // ---- Playlists (migrado do Apps Script pro Worker) ----
  async listarPlaylists(): Promise<PlaylistPayload[]> {
    const res = await fetch("/api/playlists");
    const data = await res.json().catch(() => null);
    return Array.isArray(data) ? data : [];
  },
  async getPlaylist(id: string): Promise<PlaylistPayload | null> {
    const res = await fetch(`/api/playlists/${encodeURIComponent(id)}`);
    const data = await res.json().catch(() => null);
    if (!data || (data as { error?: string }).error) return null;
    return data as PlaylistPayload;
  },
  async salvarPlaylist(payload: PlaylistPayload, telegramId?: string): Promise<CommonResponse> {
    const res = await fetch("/api/playlists", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({
        payload: JSON.stringify(payload),
        tgId: telegramId || payload.telegram_id || "",
      }),
    });
    return res.json();
  },
  async listarFaixasCatalogo(): Promise<any[]> {
    const res = await fetch("/api/playlists/catalogo");
    const data = await res.json().catch(() => null);
    return Array.isArray(data) ? data : [];
  },
  async excluirPlaylist(id: string, telegramId?: string): Promise<CommonResponse> {
    const res = await fetch("/api/playlists/excluir", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ id, tgId: telegramId || "" }),
    });
    return res.json();
  },

  // ---- Salvos (faixas curtidas) ----
  async listarSalvos(tgId: string): Promise<PlaylistTrack[]> {
    if (!tgId) return [];
    const res = await fetch(`/api/salvos?tgId=${encodeURIComponent(tgId)}`);
    const data = await res.json().catch(() => null);
    return Array.isArray(data) ? data : [];
  },
  async salvarFaixa(
    tgId: string,
    track: PlaylistTrack,
  ): Promise<CommonResponse & { already?: boolean }> {
    const res = await fetch("/api/salvos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tgId, track }),
    });
    return res.json();
  },
  async removerSalvo(tgId: string, driveUrl: string): Promise<CommonResponse> {
    const res = await fetch("/api/salvos/remover", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tgId, drive_url: driveUrl }),
    });
    return res.json();
  },

  async criarAlbumAntigo(payload: {
    artista: string;
    titulo: string;
    genero?: string;
    data?: string;
    descricao?: string;
    capa_url?: string;
    contracapa_url?: string;
    telegram_id?: string;
    faixas: {
      numero: number;
      titulo: string;
      artistas: string;
      duracao?: string;
      drive_url: string;
      letra?: string;
    }[];
  }): Promise<CommonResponse> {
    const res = await fetch("/api/playlists/albuns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  async listarAlbunsAntigos(): Promise<
    {
      id: string;
      artista: string;
      titulo: string;
      genero?: string;
      data?: string;
      descricao?: string;
      capa_url?: string;
      totalFaixas: number;
    }[]
  > {
    const res = await fetch("/api/albuns-antigos");
    const data = await res.json().catch(() => null);
    return Array.isArray(data) ? data : [];
  },
  async getAlbumAntigo(id: string): Promise<{
    id: string;
    artista: string;
    titulo: string;
    genero?: string;
    data?: string;
    descricao?: string;
    capa_url?: string;
    contracapa_url?: string;
    telegram_id?: string;
    faixas: {
      numero: number;
      titulo: string;
      artistas: string;
      duracao?: string;
      drive_url: string;
      letra?: string;
    }[];
  } | null> {
    const res = await fetch(`/api/albuns-antigos/${encodeURIComponent(id)}`);
    const data = await res.json().catch(() => null);
    if (!data || data.error) return null;
    return data;
  },
  // Edita/exclui um álbum legado — só o dono (telegram_id salvo na criação)
  // ou admin. Edição substitui todas as faixas (lista nova completa).
  async editarAlbumAntigo(payload: {
    id: string;
    tgId: string;
    artista: string;
    titulo: string;
    genero?: string;
    data?: string;
    descricao?: string;
    capa_url?: string;
    contracapa_url?: string;
    faixas: {
      numero: number;
      titulo: string;
      artistas: string;
      duracao?: string;
      drive_url: string;
      letra?: string;
    }[];
  }): Promise<CommonResponse> {
    const res = await fetch("/api/playlists/albuns/editar", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify(payload),
    });
    return res.json();
  },
  async deletarAlbumAntigo(id: string, tgId: string): Promise<CommonResponse> {
    const res = await fetch("/api/playlists/albuns/deletar", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ id, tgId }),
    });
    return res.json();
  },

  // ---- Premiações ----
  async listarPremiacoesAwards(): Promise<string[]> {
    const res = await fetch("/api/premiacoes/awards").then((r) => r.json());
    return res?.data || [];
  },
  async listarPremiacoesCategorias(
    award: string,
  ): Promise<{ ano: string; segmento: string; categoria: string; preenchido: boolean }[]> {
    const res = await fetch(`/api/premiacoes/categorias?award=${encodeURIComponent(award)}`).then(
      (r) => r.json(),
    );
    return res?.data || [];
  },
  async preencherPremiacao(payload: {
    award: string;
    ano: string;
    segmento: string;
    categoria: string;
    artista: string;
    titulo: string;
  }): Promise<{ success: boolean; error?: string; data?: { mode: string; linha: number } }> {
    const res = await fetch("/api/premiacoes/preencher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  // ---- Premiações > Indicar (retroativo por votação dos jogadores) ----
  // `opts.lancarErro` (Início do Beta): resposta de erro vira exceção em vez de lista vazia.
  async listarPremiacoesIndicar(opts: { lancarErro?: boolean } = {}): Promise<
    {
      id: string;
      premiacao: string;
      abertura: string;
      encerramento: string;
      inicioElegibilidade: string;
      terminoElegibilidade: string;
      tipoMaterial: string;
      capaUrl: string;
      status: "agendado" | "aberto" | "encerrado";
    }[]
  > {
    const res = await fetch("/api/premiacoes/indicar/awards").then((r) => lerOuLancar(r, opts, "Premiações indisponíveis"));
    return res?.data || [];
  },
  async listarCategoriasIndicar(awardId: string): Promise<{
    detalhes: {
      id: string;
      premiacao: string;
      capaUrl: string;
      status: "agendado" | "aberto" | "encerrado";
    };
    categorias: { categoria: string; descritivo: string; premia: string }[];
  } | null> {
    const res = await fetch(
      `/api/premiacoes/indicar/categorias?awardId=${encodeURIComponent(awardId)}`,
    ).then((r) => r.json());
    return res?.success ? res.data : null;
  },
  async listarCandidatosIndicar(
    awardId: string,
    categoria: string,
    telegramId: string,
  ): Promise<{ titulo: string; artista: string; codigoUnico: string }[]> {
    const qs = `awardId=${encodeURIComponent(awardId)}&categoria=${encodeURIComponent(categoria)}&telegramId=${encodeURIComponent(telegramId)}`;
    const res = await fetch(`/api/premiacoes/indicar/candidatos?${qs}`).then((r) => r.json());
    return res?.data || [];
  },
  async criarIndicacao(payload: {
    awardId: string;
    categoria: string;
    titulo: string;
    artista: string;
    codigoUnico: string;
    telegramId: string;
  }): Promise<{ success: boolean; error?: string }> {
    const res = await fetch("/api/premiacoes/indicar/criar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.json();
  },
  async listarMinhasIndicacoes(
    awardId: string,
    telegramId: string,
  ): Promise<{ linha: number; categoria: string; titulo: string; artista: string }[]> {
    const res = await fetch(
      `/api/premiacoes/indicar/minhas?awardId=${encodeURIComponent(awardId)}&telegramId=${encodeURIComponent(telegramId)}`,
    ).then((r) => r.json());
    return res?.data || [];
  },
  // ---- Perfil > Festivais > Inscrição ----
  // `opts.lancarErro` (Início do Beta): resposta de erro vira exceção em vez de `null`.
  async getFestivalInscricao(telegramId: string, opts: { lancarErro?: boolean } = {}): Promise<{
    status: "agendado" | "aberto" | "encerrado";
    /** Nome do festival (FESTIVAL_NOME no servidor). */
    nome?: string;
    deadlineLabel: string;
    artistas: string[];
    generos: readonly string[];
    inscricoes: { artista: string; genero: string; data: string }[];
  } | null> {
    const res = await fetch(
      `/api/festivais/inscricao?telegramId=${encodeURIComponent(telegramId)}`,
    ).then((r) => lerOuLancar(r, opts, "Festival indisponível"));
    return res?.success ? res.data : null;
  },
  async enviarFestivalInscricao(payload: {
    telegramId: string;
    artista: string;
    genero: string;
  }): Promise<{ success: boolean; error?: string; data?: { editado: boolean } }> {
    const res = await fetch("/api/festivais/inscricao", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.json();
  },
  async checarPopupFestival(telegramId: string): Promise<{
    shouldShow: boolean;
    festival?: { id: string; premiacao: string; capaUrl: string; encerramento: string };
  }> {
    const res = await fetch(
      `/api/festivais/popup-status?telegramId=${encodeURIComponent(telegramId)}`,
    ).then((r) => r.json());
    return res?.success ? res.data : { shouldShow: false };
  },
  async dispensarPopupFestival(telegramId: string): Promise<{ success: boolean }> {
    const res = await fetch("/api/festivais/popup-dismiss", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ telegramId }),
    });
    return res.json();
  },
  async checarPopupVma(telegramId: string): Promise<{
    shouldShow: boolean;
    award?: { id: string; premiacao: string; capaUrl: string; encerramento: string };
  }> {
    const res = await fetch(
      `/api/premiacoes/indicar/popup-status?telegramId=${encodeURIComponent(telegramId)}`,
    ).then((r) => r.json());
    return res?.success ? res.data : { shouldShow: false };
  },
  async dispensarPopupVma(telegramId: string): Promise<{ success: boolean }> {
    const res = await fetch("/api/premiacoes/indicar/popup-dismiss", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ telegramId }),
    });
    return res.json();
  },
  async removerIndicacao(
    awardId: string,
    linha: number,
    telegramId: string,
  ): Promise<{ success: boolean; error?: string }> {
    const res = await fetch("/api/premiacoes/indicar/remover", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ awardId, linha, telegramId }),
    });
    return res.json();
  },

  // ---- Premiações > Votação (nota ou múltipla escolha, por categoria) ----
  async checarPopupVotacao(telegramId: string): Promise<{
    shouldShow: boolean;
    award?: { id: string; premiacao: string; capaUrl: string; encerramento: string };
  }> {
    const res = await fetch(
      `/api/premiacoes/votacao/popup-status?telegramId=${encodeURIComponent(telegramId)}`,
    ).then((r) => r.json());
    return res?.success ? res.data : { shouldShow: false };
  },
  async dispensarPopupVotacao(telegramId: string): Promise<{ success: boolean }> {
    const res = await fetch("/api/premiacoes/votacao/popup-dismiss", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ telegramId }),
    });
    return res.json();
  },
  // `opts.lancarErro` (Início do Beta): resposta de erro vira exceção em vez de lista vazia.
  async listarPremiacoesVotacao(opts: { lancarErro?: boolean } = {}): Promise<
    {
      id: string;
      premiacao: string;
      abertura: string;
      encerramento: string;
      capaUrl: string;
      status: "agendado" | "aberto" | "encerrado";
    }[]
  > {
    const res = await fetch("/api/premiacoes/votacao/awards").then((r) => lerOuLancar(r, opts, "Votação indisponível"));
    return res?.data || [];
  },
  async listarCategoriasVotacao(awardId: string): Promise<{
    detalhes: {
      id: string;
      premiacao: string;
      capaUrl: string;
      status: "agendado" | "aberto" | "encerrado";
    };
    categorias: { categoria: string; descritivo: string; tipo: "nota" | "voto" }[];
  } | null> {
    const res = await fetch(
      `/api/premiacoes/votacao/categorias?awardId=${encodeURIComponent(awardId)}`,
    ).then((r) => r.json());
    return res?.success ? res.data : null;
  },
  async listarIndicadosVotacao(
    awardId: string,
    categoria: string,
    telegramId: string,
  ): Promise<{
    tipo: "nota" | "voto";
    indicados: {
      titulo: string;
      artista: string;
      codigoUnico: string;
      meuValor: string;
      imagem: string;
      imagemFallback?: string;
      topicId: string;
      tab: string;
    }[];
  }> {
    const qs = `awardId=${encodeURIComponent(awardId)}&categoria=${encodeURIComponent(categoria)}&telegramId=${encodeURIComponent(telegramId)}`;
    const res = await fetch(`/api/premiacoes/votacao/indicados?${qs}`).then((r) => r.json());
    if (!res?.success) throw new Error(res?.error || "Falha ao carregar indicados.");
    return res.data;
  },
  async registrarNotaVotacao(payload: {
    awardId: string;
    categoria: string;
    titulo: string;
    nota: string;
    telegramId: string;
  }): Promise<{ success: boolean; error?: string }> {
    const res = await fetch("/api/premiacoes/votacao/nota", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.json();
  },
  async registrarVotoVotacao(payload: {
    awardId: string;
    categoria: string;
    selecoes: string[];
    telegramId: string;
  }): Promise<{ success: boolean; error?: string }> {
    const res = await fetch("/api/premiacoes/votacao/voto", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  // ---- Premiações > Performance Award ----
  async statusPerformance(
    awardId: string,
    telegramId: string,
  ): Promise<{
    statusFase: "agendado" | "aberto" | "encerrado";
    termoTexto: string;
    artistas: string[];
    respondido: boolean;
    resposta: "sim" | "nao" | null;
  } | null> {
    const res = await fetch(
      `/api/premiacoes/performance/status?awardId=${encodeURIComponent(awardId)}&telegramId=${encodeURIComponent(telegramId)}`,
    ).then((r) => r.json());
    return res?.success ? res.data : null;
  },
  async responderPerformance(payload: {
    awardId: string;
    telegramId: string;
    resposta: "sim" | "nao";
    artistas?: string[];
  }): Promise<{ success: boolean; error?: string }> {
    const res = await fetch("/api/premiacoes/performance/responder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.json();
  },
  async listarPendenciasPerformance(
    telegramId: string,
  ): Promise<{ awardId: string; premiacao: string; linha: number; artista: string }[]> {
    const res = await fetch(
      `/api/premiacoes/performance/pendentes?telegramId=${encodeURIComponent(telegramId)}`,
    ).then((r) => r.json());
    return res?.data || [];
  },
  async enviarPerformance(payload: {
    awardId: string;
    artista: string;
    telegramId: string;
    link: string;
  }): Promise<{ success: boolean; error?: string }> {
    const res = await fetch("/api/premiacoes/performance/enviar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  // ---- Premiações > Votação > termo de integridade do voto (obrigatório) ----
  async statusTermoVoto(
    awardId: string,
    telegramId: string,
  ): Promise<{ aceito: boolean; texto: string } | null> {
    const res = await fetch(
      `/api/premiacoes/votacao/termo-status?awardId=${encodeURIComponent(awardId)}&telegramId=${encodeURIComponent(telegramId)}`,
    ).then((r) => r.json());
    return res?.success ? res.data : null;
  },
  async aceitarTermoVoto(
    awardId: string,
    telegramId: string,
  ): Promise<{ success: boolean; error?: string }> {
    const res = await fetch("/api/premiacoes/votacao/termo-aceitar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ awardId, telegramId }),
    });
    return res.json();
  },

  // ---- Awards ----
  // `opts.lancarErro` (Início › Premiações do Beta): resposta de erro vira exceção em vez de lista vazia.
  async listarAwards(opts: { lancarErro?: boolean } = {}): Promise<{ nome: string; foto: string }[]> {
    const res = await fetch("/api/awards").then((r) => lerOuLancar(r, opts, "Awards indisponíveis"));
    return res?.data || [];
  },
  async getAwardDetalhe(nome: string): Promise<{
    success: boolean;
    error?: string;
    data?: {
      nome: string;
      foto?: string;
      edicoes: {
        ano: string;
        categorias: {
          ano: string;
          segmento?: string;
          categoria: string;
          status: "vencedor" | "indicado";
          titulo?: string;
          artista?: string;
          capa?: string;
        }[];
      }[];
    };
  }> {
    try {
      const res = await fetch(`/api/awards/detalhe?nome=${encodeURIComponent(nome)}`, {
        signal: AbortSignal.timeout(15000),
      }).then((r) => r.json());
      return res;
    } catch {
      return { success: false, error: "Tempo esgotado ao carregar. Tente novamente." };
    }
  },

  async getArtistAwards(nome: string): Promise<{
    success: boolean;
    error?: string;
    data?: {
      totalIndicacoes: number;
      totalVencedor: number;
      porAward: { award: string; indicacoes: number; vencedor: number }[];
      detalhes: {
        award: string;
        ano: string;
        categoria: string;
        status: "vencedor" | "indicado";
        titulo?: string;
        artista: string;
      }[];
    };
  }> {
    const res = await fetch(`/api/awards/artista?nome=${encodeURIComponent(nome)}`).then((r) =>
      r.json(),
    );
    return res;
  },
  async listarAwardsTodos(): Promise<
    {
      award: string;
      ano: string;
      categoria: string;
      status: "vencedor" | "indicado";
      titulo?: string;
      artista: string;
    }[]
  > {
    const res = await fetch("/api/awards/todos").then((r) => r.json());
    return res?.data || [];
  },

  // ---- Empire Market (prestígio + ECoin) ----
  async listarMarketProdutos(telegramId: string): Promise<{
    itens: {
      id: string;
      nome: string;
      descricao: string;
      moeda: "prestigio" | "ecoin";
      preco: number;
      icone: string;
      pedeDetalhe: boolean;
      detalhePlaceholder: string;
      categoria: string;
      exclusivoGrupo: string;
      tipoEspecial: string;
      plataforma: string;
      destino: string;
      disponivel: boolean;
    }[];
    saldoPrestigio: number;
    artistas: { nome: string; saldoEcoin: number }[];
  }> {
    const res = await fetch(
      `/api/market/produtos?telegramId=${encodeURIComponent(telegramId)}`,
    ).then((r) => r.json());
    return res?.data || { itens: [], saldoPrestigio: 0, artistas: [] };
  },
  async listarMarketRegras(): Promise<{
    niveis: { nivel: number; fase: string; nome: string; badge: string; prestigio: number }[];
    regras: { chave: string; acao: string; valor: number; ativo: boolean }[];
  }> {
    const res = await fetch("/api/market/regras").then((r) => r.json());
    return res?.data || { niveis: [], regras: [] };
  },
  async comprarMarketProduto(payload: {
    itemId: string;
    telegramId: string;
    usuario?: string;
    artista?: string;
    detalhe?: string;
    plataforma?: "SPOTIFY" | "APPLE MUSIC" | "YOUTUBE" | "";
  }): Promise<{ success: boolean; error?: string; data?: { saldoPrestigio?: number } }> {
    const res = await fetch("/api/market/comprar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  // ---- Spotlight Banner (Market) ----
  // `opts.lancarErro` (Para você do Beta): resposta de erro vira exceção em vez de lista vazia.
  async listarBannersAtivos(opts: { lancarErro?: boolean } = {}): Promise<
    {
      id: string;
      artista: string;
      titulo: string;
      imagemUrl: string;
      topicoId: string;
      tab: string;
    }[]
  > {
    const res = await fetch("/api/market/banners/ativos").then((r) => {
      if (opts.lancarErro && !r.ok) throw new Error("Banners indisponíveis");
      return r.json();
    });
    return res?.data || [];
  },
  async listarBannerOpcoes(
    telegramId: string,
    artista: string,
  ): Promise<{ titulo: string; topicoId: string; capa: string | null; tipo: string }[]> {
    const res = await fetch(
      `/api/market/banners/opcoes?telegramId=${encodeURIComponent(telegramId)}&artista=${encodeURIComponent(artista)}`,
    ).then((r) => r.json());
    return res?.data || [];
  },
  async comprarBanner(payload: {
    telegramId: string;
    usuario?: string;
    artista: string;
    plataforma: "SPOTIFY" | "APPLE MUSIC" | "YOUTUBE";
    musicaOuAlbum: string;
    topicoId: string;
    imagemUrl: string;
    tab: "musicas" | "albuns";
  }): Promise<{ success: boolean; error?: string; data?: { id: string; dataExpira: string } }> {
    const res = await fetch("/api/market/banners/comprar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.json();
  },
  async listarMusicasEmChart(): Promise<{ label: string; artist: string; title: string }[]> {
    const res = await fetch("/api/gestao/musicas-em-chart").then((r) => r.json());
    return res?.data || [];
  },
  async listarAlbunsEmChart(): Promise<{ label: string; artist: string; title: string }[]> {
    const res = await fetch("/api/gestao/albuns-em-chart").then((r) => r.json());
    return res?.data || [];
  },
  async getLeilaoAtual(telegramId: string): Promise<{
    nome: string;
    imagem: string | null;
    encerrado: boolean;
    vencedor: string;
    liderValor: number;
    lances: { artista: string; valor: number; ts: string }[];
    artistas: { nome: string; saldoEcoin: number }[];
  } | null> {
    const res = await fetch(`/api/market/leilao?telegramId=${encodeURIComponent(telegramId)}`).then(
      (r) => r.json(),
    );
    return res?.data ?? null;
  },
  async enviarLanceLeilao(payload: {
    telegramId: string;
    artista: string;
    valor: number;
  }): Promise<{ success: boolean; error?: string }> {
    const res = await fetch("/api/market/leilao/lance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.json();
  },
  async registrarCliqueBanner(payload: {
    telegramId: string;
    bannerId: string;
  }): Promise<{ success: boolean }> {
    const res = await fetch("/api/market/banners/clique", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.json();
  },
  async listarMeusBanners(telegramId: string): Promise<
    {
      id: string;
      artista: string;
      titulo: string;
      plataforma: string;
      imagemUrl: string;
      dataExpira: string;
      ativo: boolean;
    }[]
  > {
    const res = await fetch(
      `/api/market/banners/meus?telegramId=${encodeURIComponent(telegramId)}`,
    ).then((r) => r.json());
    return res?.data || [];
  },
  async deletarBanner(payload: {
    telegramId: string;
    bannerId: string;
  }): Promise<{ success: boolean; error?: string }> {
    const res = await fetch("/api/market/banners/deletar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  // ---- Ponto ----
  async listarPontos(telegramId: string): Promise<{
    artistas: string[];
    grupos: {
      artista: string;
      musicas: {
        linha: number;
        artista: string;
        musica: string;
        weeks: string;
        pontosDisponiveis: string;
        pontosUtilizados: string;
        categorias: Record<string, string>;
        dataLancamento: string;
      }[];
    }[];
  }> {
    const res = await fetch(`/api/ponto?telegramId=${encodeURIComponent(telegramId)}`);
    const data = await res.json().catch(() => null);
    return data && Array.isArray(data.grupos) ? data : { artistas: [], grupos: [] };
  },
  async salvarPontoCelula(
    telegramId: string,
    linha: number,
    coluna: string,
    valor: string,
  ): Promise<CommonResponse> {
    const res = await fetch("/api/ponto/salvar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ telegramId, linha, coluna, valor }),
    });
    return res.json();
  },
  async distribuirPontosAleatorioNovo(
    telegramId: string,
  ): Promise<CommonResponse & { distribuidas?: number }> {
    const res = await fetch("/api/ponto/distribuir-aleatorio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ telegramId }),
    });
    return res.json();
  },
  async limparPontoCelula(telegramId: string, linha: number): Promise<CommonResponse> {
    const res = await fetch("/api/ponto/limpar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ telegramId, linha }),
    });
    return res.json();
  },
  async listarValoresPonto(): Promise<{
    valores: { tipo: string; descricao: string; valor: string; categoria: string }[];
  }> {
    const res = await fetch("/api/ponto/valores");
    const data = await res.json().catch(() => null);
    return data && Array.isArray(data.valores) ? data : { valores: [] };
  },

  // ---- PONTO Playlists (ECOIN + INVESTIMENTO) ----
  async listarInvestimentos(telegramId: string): Promise<{
    artistas: string[];
    grupos: Array<{
      artista: string;
      saldo: number;
      linhas: Array<{
        linha: number;
        musica: string;
        bankAccount: string;
        spotify: string;
        spotifyValor: string;
        apple: string;
        appleValor: string;
        youtube: string;
        youtubeValor: string;
        total: string;
      }>;
    }>;
  }> {
    const res = await fetch(`/api/ponto/playlists?telegramId=${encodeURIComponent(telegramId)}`);
    const data = await res.json().catch(() => null);
    return data && Array.isArray(data.grupos) ? data : { artistas: [], grupos: [] };
  },
  async iniciarInvestimento(p: {
    telegramId: string;
    artista: string;
    musica: string;
  }): Promise<CommonResponse & { linha?: number }> {
    const res = await fetch("/api/ponto/playlists/iniciar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(p),
    });
    return res.json();
  },
  async investirPlaylist(p: {
    telegramId: string;
    linha: number;
    plataforma: string;
    playlist: string;
  }): Promise<CommonResponse> {
    const res = await fetch("/api/ponto/playlists/investir", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(p),
    });
    return res.json();
  },
  async limparInvestimento(telegramId: string, linha: number): Promise<CommonResponse> {
    const res = await fetch("/api/ponto/playlists/limpar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ telegramId, linha }),
    });
    return res.json();
  },

  // ---- Bet ----
  async listTours(artista?: string): Promise<any[]> {
    try {
      const qs = artista ? `?artista=${encodeURIComponent(artista)}` : "";
      const res = await fetch(`/api/turnes${qs}`);
      const json = await res.json().catch(() => null);
      return Array.isArray(json?.data) ? json.data : [];
    } catch {
      return [];
    }
  },
  // Artistas livres (sem dono) vêm direto da aba ARTISTAS (Worker próprio) —
  // não mais do Apps Script legado, que ficava desconectado da fonte que
  // "Meus Artistas" lê e fazia vínculos "sumirem" pro jogador.
  async getArtistasSemId(): Promise<Artist[]> {
    try {
      const res = await fetch("/api/artistas/disponiveis");
      if (!res.ok) return [];
      const json = await res.json();
      const data = Array.isArray(json?.data) ? json.data : [];
      return data.map((a: Record<string, unknown>) => normalizeArtist(a));
    } catch {
      return [];
    }
  },
  async vincularArtista(nome: string, telegramId: string): Promise<CommonResponse> {
    try {
      const res = await fetch("/api/artistas/vincular", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome, telegramId }),
      });
      const json = await res.json();
      return { ok: !!json.ok, erro: json.erro };
    } catch {
      return { ok: false, erro: "Erro na conexão." };
    }
  },
  // Upload direto pro Drive (pasta dedicada "artistPhotos") — usado na
  // criação de artista, pra autonomia total do jogador (sem precisar
  // colar link manual nem pedir ajuste pra um admin).
  async uploadArtistPhoto(file: File): Promise<string> {
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("fileName", file.name);
      formData.append("folderType", "artistPhotos");
      const res = await fetch("/api/gestao/upload", { method: "POST", body: formData });
      const data = await res.json().catch(() => null);
      return res.ok && data?.success && data?.data?.fileUrl ? data.data.fileUrl : "";
    } catch {
      return "";
    }
  },
  async criarArtista(payload: {
    nome: string;
    foto: string;
    gravadora: string;
    telegram_id: string;
  }): Promise<CommonResponse> {
    try {
      const res = await fetch("/api/artistas/criar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: payload.nome,
          foto: payload.foto,
          gravadora: payload.gravadora,
          telegramId: payload.telegram_id,
        }),
      });
      const json = await res.json();
      return { ok: !!json.ok, erro: json.erro };
    } catch {
      return { ok: false, erro: "Erro na conexão." };
    }
  },
  // `lancarErro` (Para você do Beta): falha do servidor vira erro em vez de `{}`,
  // para a seção mostrar o erro e não "sem dados".
  async topCharts(opts: { lancarErro?: boolean } = {}): Promise<Record<string, ChartData>> {
    // Reaproveita /api/charts?action=getBannerN1s (já migrado) — mesmo #1
    // por plataforma que o /charts usa, só remapeado pro shape que a home
    // (billboard_hot_100/spotify/apple_music/youtube/billboard_200/digital_sales) espera.
    const KEY_MAP: Record<string, string> = {
      hot100: "billboard_hot_100",
      spotify: "spotify",
      apple: "apple_music",
      youtube: "youtube",
      sales: "digital_sales",
      bb200: "billboard_200",
    };
    try {
      const res = await fetch("/api/charts?action=getBannerN1s");
      if (opts.lancarErro && !res.ok) throw new Error("Charts indisponíveis");
      const json = await res.json().catch(() => null);
      if (!json || typeof json !== "object") {
        if (opts.lancarErro) throw new Error("Charts indisponíveis");
        return {};
      }
      const out: Record<string, ChartData> = {};
      for (const [key, mapped] of Object.entries(KEY_MAP)) {
        const item = json[key] as { tit?: string; art?: string; capa?: string; st?: string } | undefined;
        if (!item) continue;
        out[mapped] = {
          musica: item.tit || "",
          artista: item.art || "",
          foto: item.capa || "",
          data: "",
          url: "",
          // Variação do #1 (só vem do D1; o Para você do Beta mostra, a versão anterior ignora).
          ...(item.st ? { variacao: item.st } : {}),
        };
      }
      return out;
    } catch (e) {
      if (opts.lancarErro) throw e;
      return {};
    }
  },

  // ---- Social (migrado do Apps Script pro Worker — muito mais rápido) ----
  // Sem opções: o array de sempre (nenhum chamador antigo muda). Com `limite`, `cursor`,
  // `ordem`, `autor` ou `rede`: `{ itens, proximoCursor }` (o cursor é opaco; `null` = acabou).
  async listarPostsSocial(opts?: {
    limite?: number;
    cursor?: string | null;
    ordem?: "atividade" | "data";
    autor?: string;
    rede?: string;
    subtipo?: string;
    id?: string;
    desde?: number;
    /** Explorar: várias redes de uma vez (vira `redes=A,B`). */
    redes?: string[];
    semSubtipo?: string;
    comMidia?: boolean;
    semPerfis?: boolean;
  }): Promise<any[] | { itens: any[]; proximoCursor: string | null }> {
    const q = new URLSearchParams();
    if (opts?.limite) q.set("limite", String(opts.limite));
    if (opts?.cursor) q.set("cursor", opts.cursor);
    if (opts?.ordem) q.set("ordem", opts.ordem);
    if (opts?.autor) q.set("autor", opts.autor);
    if (opts?.rede) q.set("rede", opts.rede);
    if (opts?.subtipo) q.set("subtipo", opts.subtipo);
    if (opts?.id) q.set("id", opts.id);
    if (opts?.desde) q.set("desde", String(opts.desde));
    if (opts?.redes?.length) q.set("redes", opts.redes.join(","));
    if (opts?.semSubtipo) q.set("semSubtipo", opts.semSubtipo);
    if (opts?.comMidia) q.set("comMidia", "1");
    if (opts?.semPerfis) q.set("semPerfis", "1");
    const pagina = q.toString() !== "";
    const res = await fetch(pagina ? `/api/social/posts?${q}` : "/api/social/posts");
    const data = await res.json().catch(() => null);
    // Se o corpo não for um array (ex: {error:...} de uma falha no backend),
    // não pode virar [] em silêncio — isso faria a home mostrar "nenhuma
    // publicação ainda" quando na verdade a request falhou. Deixa o erro
    // propagar pro chamador tratar como falha de verdade.
    if (!res.ok) throw new Error(`listarPostsSocial: ${res.status}`);
    // Servidor ainda sem a paginação devolve o array puro: vale como "a lista inteira, sem próxima".
    if (pagina && Array.isArray(data)) return { itens: data, proximoCursor: null };
    if (pagina && Array.isArray(data?.itens)) return data;
    if (!pagina && Array.isArray(data)) return data;
    throw new Error("listarPostsSocial: resposta inválida");
  },
  async salvarPostSocial(payload: any, tgId: string): Promise<CommonResponse> {
    const res = await fetch("/api/social/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payload: JSON.stringify(payload), tgId }),
    });
    return res.json();
  },
  // "revogado" = conta apagada da planilha ou acesso removido pelo admin —
  // quem chama deve deslogar na hora (ver AuthGate em __root.tsx).
  async authHeartbeat(telegramId: string, usuario: string): Promise<LoginResult | null | "revogado"> {
    try {
      const res = await fetch("/api/auth/heartbeat", {
        method: "POST",
        // O Bearer da sessão salva é a prova de quem é; sem ele o servidor não renova nada.
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ telegramId, usuario }),
      });
      const json = await res.json().catch(() => null);
      if (json?.acessoRevogado) return "revogado";
      if (json?.token) setStoredSessionToken(json.token);
      // Refresca a sessão salva (nome/foto/tipo/prestígio) com o que está
      // AGORA na planilha — antes disso só acontecia no login, então uma
      // edição manual na aba Usuários (ex: trocar a foto de perfil) nunca
      // aparecia no app sem sair e entrar de novo.
      if (json?.data) {
        const atual = getStoredLogin();
        const atualizado: LoginResult = { ...(atual || ({} as LoginResult)), ...json.data };
        setStoredLogin(atualizado);
        return atualizado;
      }
      return null;
    } catch {
      // Silencioso — não é crítico pro app abrir mesmo se isso falhar.
      return null;
    }
  },
  async editarPostSocial(
    postId: string,
    texto: string,
    mediaUrl: string,
    tgId: string,
    autor?: string,
    mediaTipo?: string,
  ): Promise<CommonResponse> {
    const res = await fetch("/api/social/posts/editar", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({
        postId,
        texto,
        media_url: mediaUrl,
        tgId,
        autor,
        media_tipo: mediaTipo,
      }),
    });
    return res.json();
  },
  // Exclui um post social — só o dono, até 24h depois de publicado (admin
  // ignora as duas checagens, mesma regra do backend).
  async deletarPostSocial(postId: string, tgId: string): Promise<CommonResponse> {
    const res = await fetch("/api/social/posts/deletar", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ postId, tgId }),
    });
    return res.json();
  },
  async listarRevistasAcervo(): Promise<any[]> {
    const res = await fetch("/api/acervo/revistas");
    const data = await res.json().catch(() => null);
    return Array.isArray(data) ? data : [];
  },
  // Ranking do Metacritic (Acervo) — retrato semanal pronto, nunca lê a
  // planilha em tempo real (ver metacriticController.ts no backend).
  async listarMetacriticAcervo(): Promise<{
    semanaId: string | null;
    geradoEm: string | null;
    itens: {
      id: string;
      tipo: "musicas" | "albuns";
      titulo: string;
      artista: string;
      artistaPrincipal: string;
      artistaFotoUrl: string | null;
      capaUrl: string | null;
      nota: number;
      genero: string | null;
      releaseDateIso: string | null;
    }[];
  }> {
    const res = await fetch("/api/acervo/metacritic");
    const data = await res.json().catch(() => null);
    if (data?.success && data?.data) return data.data;
    return { semanaId: null, geradoEm: null, itens: [] };
  },
  // Edição do "Pitchfork"/Empirefork (Acervo) — só lê o que o Apps Script
  // já deixou pronto na aba "Pitchfork" (ver pitchforkController.ts).
  async listarPitchfork(jogadorId?: string): Promise<{
    edicoes: {
      tipo: "BEST_NEW_TRACK" | "TOP_ARTIST";
      periodoId: string;
      titulo: string;
      artista: string;
      capaUrl: string | null;
      nota: number | null;
      texto: string;
      linkTipo: string | null;
      linkId: string | null;
      geradoEm: string | null;
      curtidas: number;
      curtidoPorMim: boolean;
      comentarios: number;
    }[];
  }> {
    const qs = jogadorId ? `?jogadorId=${encodeURIComponent(jogadorId)}` : "";
    const res = await fetch(`/api/acervo/pitchfork${qs}`);
    const data = await res.json().catch(() => null);
    if (data?.success && data?.data) return data.data;
    return { edicoes: [] };
  },
  async pitchforkMeses(): Promise<{ meses: string[] }> {
    const res = await fetch("/api/acervo/pitchfork/meses");
    const data = await res.json().catch(() => null);
    if (data?.success && data?.data) return data.data;
    return { meses: [] };
  },
  async pitchforkArquivo(
    mes: string,
    jogadorId?: string,
  ): Promise<{
    edicoes: {
      tipo: "BEST_NEW_TRACK" | "TOP_ARTIST";
      periodoId: string;
      titulo: string;
      artista: string;
      capaUrl: string | null;
      nota: number | null;
      texto: string;
      linkTipo: string | null;
      linkId: string | null;
      geradoEm: string | null;
      curtidas: number;
      curtidoPorMim: boolean;
      comentarios: number;
    }[];
  }> {
    const qs = jogadorId ? `&jogadorId=${encodeURIComponent(jogadorId)}` : "";
    const res = await fetch(`/api/acervo/pitchfork/arquivo?mes=${encodeURIComponent(mes)}${qs}`);
    const data = await res.json().catch(() => null);
    if (data?.success && data?.data) return data.data;
    return { edicoes: [] };
  },
  async pitchforkComentarios(
    tipo: "BEST_NEW_TRACK" | "TOP_ARTIST",
    periodoId: string,
  ): Promise<{
    comentarios: {
      id: string;
      jogadorId: string;
      nome: string;
      fotoPerfil: string | null;
      comentario: string;
      data: string;
    }[];
  }> {
    const res = await fetch(
      `/api/acervo/pitchfork/comentarios?tipo=${encodeURIComponent(tipo)}&periodoId=${encodeURIComponent(periodoId)}`,
    );
    const data = await res.json().catch(() => null);
    if (data?.success && data?.data) return data.data;
    return { comentarios: [] };
  },
  async pitchforkComentar(
    tipo: "BEST_NEW_TRACK" | "TOP_ARTIST",
    periodoId: string,
    jogadorId: string,
    nomeJogador: string,
    comentario: string,
    fotoPerfil?: string,
  ): Promise<{ success: boolean; error?: string }> {
    const res = await fetch("/api/acervo/pitchfork/comentarios", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tipo, periodoId, jogadorId, nomeJogador, comentario, fotoPerfil }),
    });
    return res.json().catch(() => ({ success: false }));
  },
  async pitchforkCurtir(
    tipo: "BEST_NEW_TRACK" | "TOP_ARTIST",
    periodoId: string,
    jogadorId: string,
  ): Promise<{ success: boolean; curtidas?: number; curtidoPorMim?: boolean }> {
    const res = await fetch("/api/acervo/pitchfork/curtir", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tipo, periodoId, jogadorId }),
    });
    const data = await res.json().catch(() => null);
    if (data?.success)
      return {
        success: true,
        curtidas: data.data.curtidas,
        curtidoPorMim: data.data.curtidoPorMim,
      };
    return { success: false };
  },
  // Letra sincronizada (formato LRC) — só o dono do artista da faixa
  // consegue gravar; o backend confere isso de novo antes de escrever.
  async salvarLetraSincronizada(
    topicId: string | null | undefined,
    telegramId: string,
    lrc: string,
    // Sem tópico: a linha + de que música ela é (o servidor confere antes de gravar).
    faixa?: { musicaRowIndex: number; titulo: string; codigoUnico?: string },
  ): Promise<{ success: boolean; error?: string }> {
    const res = await fetch("/api/gestao/faixa-letra-sincronizada", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topicId,
        telegramId,
        lrc,
        ...(faixa ? { musicaRowIndex: faixa.musicaRowIndex, titulo: faixa.titulo, codigoUnico: faixa.codigoUnico } : {}),
      }),
    });
    return res.json();
  },
  async criarRevistaAcervo(
    payload: any,
    tgId: string,
  ): Promise<{ ok: boolean; id?: string; error?: string }> {
    const res = await fetch("/api/acervo/revistas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, tgId }),
    });
    return res.json();
  },
  async editarRevistaAcervo(
    payload: { id: string; titulo: string; capa?: string; paginas: string[] },
    tgId: string,
  ): Promise<{ ok: boolean; error?: string }> {
    const res = await fetch("/api/acervo/revistas", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, tgId }),
    });
    return res.json();
  },
  async listarEntrevistasAcervo(): Promise<any[]> {
    const res = await fetch("/api/acervo/entrevistas");
    const data = await res.json().catch(() => null);
    return Array.isArray(data) ? data : [];
  },
  async criarEntrevistaAcervo(
    payload: any,
    tgId: string,
  ): Promise<{ ok: boolean; id?: string; error?: string }> {
    const res = await fetch("/api/acervo/entrevistas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, tgId }),
    });
    return res.json();
  },
  async listarPerfisSocial(): Promise<any[]> {
    const res = await fetch("/api/social/perfis");
    const data = await res.json().catch(() => null);
    return Array.isArray(data) ? data : [];
  },
  async salvarPerfilSocial(payload: any, tgId: string): Promise<CommonResponse> {
    const res = await fetch("/api/social/perfis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payload: JSON.stringify(payload), tgId }),
    });
    return res.json();
  },
  async curtirPostSocial(postId: string, tgId: string, autor?: string): Promise<any> {
    const res = await fetch("/api/social/curtir", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // autor = nome/handle de quem curtiu, só pra notificação do dono do post.
      body: JSON.stringify({ postId, tgId, autor }),
    });
    return res.json();
  },
  async repostarPostSocial(a: { postId: string; artista: string; rede: string; tgId: string }): Promise<{ ok: boolean; reposts?: number; repostou?: boolean; error?: string }> {
    const res = await fetch("/api/social/repostar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(a),
    });
    return res.json();
  },
  async seguindoSocial(artista: string): Promise<{ ok: boolean; seguindo?: { rede: string; seguido: string }[] }> {
    const res = await fetch(`/api/social/seguindo?artista=${encodeURIComponent(artista)}`);
    return res.json();
  },
  /** Página de perfil (Task 13): o perfil de um artista numa rede, as contagens do cabeçalho e se `como` já o segue. */
  async perfilSocial(a: { artista: string; rede: string; como?: string }): Promise<{
    ok: boolean;
    perfil?: any;
    seguindoDigitado?: number;
    contagens?: { posts: number; seguidores: number; seguindo: number };
    segue?: boolean;
  }> {
    const q = new URLSearchParams({ artista: a.artista, rede: a.rede });
    if (a.como) q.set("como", a.como);
    const res = await fetch(`/api/social/perfil?${q}`);
    return res.json().catch(() => ({ ok: false }));
  },
  /** Abas do perfil que dependem do servidor: curtidas do artista na rede e as respostas dele no Twitter. */
  async atividadePerfilSocial(a: { artista: string; rede: string; aba: "Curtidas" | "Curtidos" | "Respostas" }): Promise<{
    ok: boolean;
    posts?: any[];
    respostas?: { postId: string; postAutor: string; texto: string; data: string }[];
  }> {
    const q = new URLSearchParams({ artista: a.artista, rede: a.rede, aba: a.aba });
    const res = await fetch(`/api/social/perfil/atividade?${q}`);
    return res.json().catch(() => ({ ok: false }));
  },
  async seguirSocial(a: { artista: string; rede: string; artistaSeguido: string; tgId: string; seguir?: boolean }): Promise<{ ok: boolean; seguindo?: boolean; error?: string }> {
    const res = await fetch("/api/social/seguir", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(a),
    });
    return res.json();
  },
  async comentarPostSocial(payload: any, tgId: string): Promise<any> {
    const res = await fetch("/api/social/comentar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payload: JSON.stringify(payload), tgId }),
    });
    return res.json();
  },
  // `comNpc`: só o Beta pede os comentários de NPC (perfis inventados).
  async listarComentariosSocial(postId: string, comNpc = false): Promise<any[]> {
    const res = await fetch(`/api/social/comentarios?postId=${encodeURIComponent(postId)}${comNpc ? "&npc=1" : ""}`);
    const data = await res.json().catch(() => null);
    return Array.isArray(data) ? data : [];
  },
  async ocultarComentarioNpc(comentarioId: string, tgId: string): Promise<CommonResponse> {
    const res = await fetch("/api/social/npc/ocultar", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ comentarioId, tgId }),
    });
    return res.json();
  },
  async denunciarComentarioNpc(comentarioId: string, tgId: string): Promise<CommonResponse> {
    const res = await fetch("/api/social/npc/denunciar", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ comentarioId, tgId }),
    });
    return res.json();
  },
  async curtirComentarioNpc(comentarioId: string, curtir: boolean, tgId: string): Promise<CommonResponse> {
    const res = await fetch("/api/social/npc/curtir", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ comentarioId, curtir, tgId }),
    });
    return res.json();
  },
  async editarComentarioSocial(
    rowIndex: number,
    texto: string,
    tgId: string,
  ): Promise<CommonResponse> {
    const res = await fetch("/api/social/comentario/editar", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ rowIndex, texto, tgId }),
    });
    return res.json();
  },
  async salvarNewsSocial(payload: any, tgId: string): Promise<any> {
    const res = await fetch("/api/social/news", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payload: JSON.stringify(payload), tgId }),
    });
    return res.json();
  },
  async listarNewsSocial(): Promise<any[]> {
    const res = await fetch("/api/social/news");
    const data = await res.json().catch(() => null);
    return Array.isArray(data) ? data : [];
  },
  async editarNewsSocial(
    id: string,
    titulo: string,
    conteudo: string,
    imagem: string,
    tgId: string,
  ): Promise<CommonResponse> {
    const res = await fetch("/api/social/news/editar", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ id, titulo, conteudo, imagem, tgId }),
    });
    return res.json();
  },
  async excluirNewsSocial(id: string, tgId: string): Promise<CommonResponse> {
    const res = await fetch("/api/social/news/deletar", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ id, tgId }),
    });
    return res.json();
  },
};

/** Resumo da medição de uso (espelha o ResumoUso do backend). */
export type ResumoUso = {
  jogadores: number;
  telas: { alvo: string; n: number; jogadores: number }[];
  acoes: { alvo: string; n: number }[];
  caminhos: { alvo: string; n: number }[];
  porAparelho: { aparelho: string; n: number }[];
};

export interface ChartData {
  musica: string;
  artista: string;
  foto: string;
  data: string;
  url: string;
  erro?: string;
  /** Variação do #1 no chart ("↑", "↓", "=", "NEW"); só o D1 manda. */
  variacao?: string;
}

export interface PlaylistTrack {
  album_id: string;
  faixa_numero: number;
  titulo: string;
  artistas: string;
  drive_url: string;
  capa_url?: string;
  duracao?: string;
  letra?: string;
}

export interface PlaylistPayload {
  id?: string;
  titulo: string;
  descricao?: string;
  capa_url?: string;
  owner: string;
  telegram_id?: string;
  tracks: PlaylistTrack[];
  data?: string;
}

export function fmtEC(n: number) {
  return `E$C ${(n || 0).toLocaleString("pt-BR")}`;
}

export function fmtMoney(n: number) {
  return `$${(n || 0).toLocaleString("pt-BR")}`;
}

// Padrão de data exibida pro jogador em TODO o app: DD/MM/AAAA (fuso
// Brasília). Converte um "YYYY-MM-DD" (formato que o backend guarda/manda
// pra datas simples, ex: dataLancamento do pre-save) pro formato certo —
// por split de string, nunca via Date+timeZone (evita qualquer artefato de
// fuso na conversão: "YYYY-MM-DD" já é um dia-calendário puro, sem hora).
// Reaproveita o mesmo padrão já usado em vários lugares do backend
// (`const [ano, mes, dia] = data.split("-")`), só centralizado aqui pro
// front nunca mais mostrar "2026-10-22" cru pro jogador.
export function formatarDataBR(yyyyMmDd: string | undefined | null): string {
  if (!yyyyMmDd) return "";
  const m = yyyyMmDd.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return yyyyMmDd;
  const [, ano, mes, dia] = m;
  return `${dia}/${mes}/${ano}`;
}

// `size` é sempre em pixels CSS — mas a tela pode ter densidade 2x/3x
// (praticamente todo celular moderno), então pedir exatamente o tamanho da
// caixa fazia a imagem sair borrada nesses aparelhos. Multiplica pela
// densidade real da tela (com teto de 3x — acima disso o ganho visual não
// compensa o peso extra) antes de montar a URL do thumbnail.
function tamanhoEfetivo(size: number): number {
  const dpr =
    typeof window !== "undefined" && window.devicePixelRatio ? window.devicePixelRatio : 1;
  return Math.round(size * Math.min(dpr, 3));
}

export function driveImg(url: string | undefined | null, size: number = 800): string | undefined {
  if (!url) return undefined;
  const alvo = tamanhoEfetivo(size);
  if (url.includes("lh3.googleusercontent.com")) {
    // Antes, uma URL que já viesse com "=wN-hN-p" (de uma chamada anterior
    // com outro tamanho) era devolvida sem alteração, ignorando o `size`
    // pedido agora — por isso pedir uma resolução maior não tinha efeito
    // nenhum em alguns casos. Sempre reconstrói com o tamanho atual.
    const base = url.split("=")[0];
    return `${base}=w${alvo}-h${alvo}-p`;
  }
  const m = String(url).match(/[-\w]{25,}/);
  if (!m) return url;
  return `https://lh3.googleusercontent.com/d/${m[0]}=w${alvo}-h${alvo}-p`;
}

// Mesmo proxy do driveImg, mas SEM o "-h{size}-p" (que força recorte
// quadrado) — só limita a largura (ajustada por DPR, igual driveImg),
// preservando a proporção original da imagem. Usado onde a imagem NÃO é uma
// capa/thumbnail quadrada por natureza (ex.: blocos de imagem do "Visual"
// nos tópicos — banners, pôsteres, prints —, que ficavam cortados/
// distorcidos com o recorte quadrado do driveImg).
export function driveImgWide(
  url: string | undefined | null,
  width: number = 1600,
): string | undefined {
  if (!url) return undefined;
  const alvo = tamanhoEfetivo(width);
  if (url.includes("lh3.googleusercontent.com")) {
    const base = url.split("=")[0];
    return `${base}=w${alvo}`;
  }
  const m = String(url).match(/[-\w]{25,}/);
  if (!m) return url;
  return `https://lh3.googleusercontent.com/d/${m[0]}=w${alvo}`;
}

// Badges de nível são SVG com fundo transparente — o proxy de thumbnail
// lh3.googleusercontent.com (usado em driveImg) rasteriza pra PNG e acaba
// preenchendo a transparência com branco, e o link público direto do Drive
// (uc?export=view) não é hotlinkável (o Drive devolve uma página de
// confirmação em vez do arquivo). Por isso usamos o mesmo proxy autenticado
// já usado pra áudio/vídeo (/api/media/*) — bytes crus do arquivo, com o
// content-type original (preserva SVG/transparência de verdade).
export function driveRawImg(url: string | undefined | null): string | undefined {
  if (!url) return undefined;
  const m = String(url).match(/[-\w]{25,}/);
  if (!m) return undefined;
  return `/api/media/image?id=${m[0]}`;
}

// Mesmo proxy autenticado de bytes crus (streamDriveFileController serve
// /api/media/image, /api/media/video e /api/media/audio de forma idêntica,
// só o path muda) — usado aqui pra vídeos de post social, que precisam de
// Range request pra dar seek, já suportado no proxy.
export function driveVideo(url: string | undefined | null): string | undefined {
  if (!url) return undefined;
  const m = String(url).match(/[-\w]{25,}/);
  if (!m) return undefined;
  return `/api/media/video?id=${m[0]}`;
}

// Resolve qualquer campo de imagem vindo da planilha: link do Drive (via
// proxy autenticado, funciona independente de permissão pública do
// arquivo) ou link direto de imagem que o usuário colou em vez de subir um
// arquivo (.png/.jpg/.jpeg/.webp/.gif) — nesse caso usa a URL como está.
export function resolveImg(url: string | undefined | null): string | undefined {
  if (!url) return undefined;
  const trimmed = String(url).trim();
  if (!trimmed) return undefined;
  // Já é uma URL direta e carregável como está (thumbnail do Google, ou o
  // próprio proxy /api/media/image) — NUNCA reproxiar: driveRawImg extrai
  // qualquer token de 25+ caracteres da string e monta /api/media/image?id=
  // em cima dele, o que destrói uma URL de thumbnail pronta (ex: o frame de
  // clipe extraído em votacaoController.ts, lh3.googleusercontent.com/d/
  // <id>=w1000 — o token batia na regex e virava um pedido pro arquivo cru
  // do Drive, não pro thumbnail).
  if (trimmed.includes("lh3.googleusercontent.com") || trimmed.startsWith("/api/media/")) {
    return trimmed;
  }
  const isDriveLink = trimmed.includes("drive.google.com") || trimmed.includes("docs.google.com");
  if (!isDriveLink && /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(trimmed)) {
    return trimmed;
  }
  return driveRawImg(trimmed) || trimmed;
}

// Valida se um link colado é aceitável como imagem direta (sem upload):
// precisa terminar em .png/.jpg/.jpeg/.webp e não pode ser um link do Drive
// (esses continuam exigindo upload, pra passar pelo proxy autenticado).
export function isDirectImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.includes("drive.google.com") || trimmed.includes("docs.google.com")) return false;
  return /^https?:\/\/.+\.(png|jpe?g|webp)(\?.*)?$/i.test(trimmed);
}

export function driveAudioSrc(url: string | undefined | null): string | undefined {
  if (!url) return undefined;
  const m = String(url).match(/[-\w]{25,}/);
  if (!m) return undefined;
  return `https://drive.google.com/file/d/${m[0]}/preview`;
}

export function isYoutubeUrl(url: string | undefined | null): boolean {
  return /(?:youtube\.com|youtu\.be)/i.test(String(url || ""));
}

export function youtubeEmbedSrc(url: string | undefined | null): string | undefined {
  if (!url) return undefined;
  const m = String(url).match(/(?:v=|youtu\.be\/|embed\/)([-\w]{11})/);
  if (!m) return undefined;
  return `https://www.youtube.com/embed/${m[1]}?autoplay=1`;
}

export function driveDirectAudio(url: string | undefined | null): string | undefined {
  if (!url) return undefined;
  const m = String(url).match(/[-\w]{25,}/);
  if (!m) return undefined;
  return `https://drive.google.com/uc?export=download&id=${m[0]}`;
}

// ---------------------------------------------------------------------------
// Perfil do artista no espelho D1 (tabela `artistas`, fonte única = aba
// ARTISTAS). Gravação só pelo dono ou admin (Authorization de authHeaders()).
// ---------------------------------------------------------------------------

export interface ArtistaPerfil {
  idUnico: string;
  nome: string;
  idUsuario: string | null;
  gravadora: string | null;
  fotoUrl: string | null;
  capaPerfilUrl: string | null;
  capaPerfilMobileUrl: string | null;
  biografia: string | null;
  generoPrincipal: string | null;
  pais: string | null;
  paisDefinidoEm: string | null;
}

export type CamposPerfilArtista = {
  fotoUrl?: string;
  capaPerfilUrl?: string;
  capaPerfilMobileUrl?: string;
  biografia?: string;
  generoPrincipal?: string;
  pais?: string;
};

async function respostaJson<T>(res: Response, padrao: string): Promise<T> {
  const data = (await res.json().catch(() => null)) as { success?: boolean; data?: T; error?: string } | null;
  if (!res.ok || !data?.success) throw new Error(data?.error || padrao);
  return data.data as T;
}

/** Perfil do artista no espelho; null quando ainda não existe lá (404). */
export async function lerPerfilArtista(nome: string): Promise<ArtistaPerfil | null> {
  const res = await fetch(`/api/artistas/perfil?nome=${encodeURIComponent(nome)}`);
  if (res.status === 404) return null;
  return respostaJson<ArtistaPerfil>(res, "Não foi possível carregar o perfil do artista.");
}

/** Grava só os campos enviados (não mande `pais` se ele já estiver salvo e você não for admin). */
export async function salvarPerfilArtista(nome: string, campos: CamposPerfilArtista): Promise<ArtistaPerfil> {
  const res = await fetch("/api/artistas/perfil", {
    method: "POST",
    headers: { ...authHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify({ nome, ...campos }),
  });
  return respostaJson<ArtistaPerfil>(res, "Não foi possível salvar o perfil do artista.");
}

let generosArtistasCache: Promise<string[]> | null = null;

/** Estilos principais aceitos (gêneros já usados na ARTISTAS + catálogo). */
export function listarGenerosArtistas(): Promise<string[]> {
  if (!generosArtistasCache) {
    generosArtistasCache = fetch("/api/artistas/generos")
      .then((res) => respostaJson<string[]>(res, "Lista de estilos indisponível."))
      .then((lista) => (Array.isArray(lista) ? lista.filter((g): g is string => typeof g === "string") : []))
      .catch((err) => {
        generosArtistasCache = null;
        throw err;
      });
  }
  return generosArtistasCache;
}

/** Admin: sobrescreve o espelho com a aba ARTISTAS (um artista, ou todos sem `idUnico`). */
export async function atualizarArtistasDaPlanilha(idUnico?: string): Promise<{ id: string; campos: string[] }[]> {
  const res = await fetch("/api/admin/artistas/atualizar-da-planilha", {
    method: "POST",
    headers: { ...authHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(idUnico ? { idUnico } : {}),
  });
  const data = await respostaJson<{ id: string; campos: string[] }[]>(res, "Não foi possível atualizar a partir da planilha.");
  return Array.isArray(data) ? data : [];
}

