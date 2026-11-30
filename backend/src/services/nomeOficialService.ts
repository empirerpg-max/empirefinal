import {
  dedupeHeaders,
  googleSheetsService,
  normalizeComparison,
  normalizeHeader,
  normalizeText,
} from "./googleSheetsService";
import { registrarLogSistema } from "./logSistemaService";

// Nome "oficial" do jogador (coluna Nome da aba Usuários), achado pelo ID.
//
// BUG REAL (Vicky, 28/11/2026): a leitura da aba Usuários travou ~45 min.
// Sem ela, o comentário caía no nome que o aparelho mandou — o LOGIN
// ("vicccky") — e REGISTRO ficou com o mesmo jogador sob dois nomes (a soma
// por nome deu 120.000 em vez de 300.000). Agora toda leitura boa guarda o
// mapa ID → nome (memória do isolate + KV FLAGS); se a leitura falhar, usa
// esse mapa. Só quando nem ele existe é que o chamador decide o que fazer
// (o comentário recusa e pede para tentar de novo — ver forumController).

const USUARIOS_SHEET = "Usuários";
const KV_CHAVE = "nomes-oficiais:v1";
// Compara com o KV no máximo uma vez a cada 10 min por isolate — o KV só é
// regravado quando o mapa mudou de verdade (cota de escrita do plano grátis).
const INTERVALO_SYNC_KV_MS = 10 * 60 * 1000;

type KvLike = {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
};
const kv = () => (globalThis as Record<string, unknown>).__FLAGS_KV__ as KvLike | undefined;

let mapaMemoria: Record<string, string> = {};
let ultimoSyncKv = 0;

export type ResultadoNomeOficial =
  | { status: "ok"; nome: string; fonte: "planilha" | "guardado" }
  // Planilha lida, mas o jogador não está lá (nem por ID nem por login).
  | { status: "nao_encontrado" }
  // Planilha não respondeu e não há nome guardado para esse ID.
  | { status: "indisponivel"; erro: string };

/** Só para teste. */
export function __limparNomesOficiaisParaTeste(): void {
  mapaMemoria = {};
  ultimoSyncKv = 0;
}

function montarMapa(rows: string[][]): {
  porId: Record<string, string>;
  acharPorLogin: (login: string) => string;
} {
  const headers = dedupeHeaders(
    USUARIOS_SHEET,
    (rows[0] || []).map((h, i) => normalizeHeader(h) || `coluna_${i + 1}`),
  );
  const nomeCol = headers.indexOf("nome");
  const idCol = headers.indexOf("id");
  const usuarioCol = headers.indexOf("usuario");
  const porId: Record<string, string> = {};
  if (nomeCol === -1) return { porId, acharPorLogin: () => "" };
  for (const r of rows.slice(1)) {
    const id = idCol === -1 ? "" : normalizeComparison(r[idCol]);
    const nome = normalizeText(r[nomeCol]);
    if (id && nome) porId[id] = nome;
  }
  const acharPorLogin = (login: string) => {
    const alvo = normalizeComparison(login);
    if (!alvo || usuarioCol === -1) return "";
    const r = rows.slice(1).find((row) => normalizeComparison(row[usuarioCol]) === alvo);
    return r ? normalizeText(r[nomeCol]) : "";
  };
  return { porId, acharPorLogin };
}

async function sincronizarKv(porId: Record<string, string>): Promise<void> {
  const agora = Date.now();
  if (agora - ultimoSyncKv < INTERVALO_SYNC_KV_MS) return;
  const store = kv();
  if (!store) return;
  ultimoSyncKv = agora;
  try {
    const novo = JSON.stringify(porId);
    if ((await store.get(KV_CHAVE)) !== novo) await store.put(KV_CHAVE, novo);
  } catch (err) {
    console.warn("[nomeOficial] Falha ao guardar nomes no KV:", err);
  }
}

async function nomeGuardado(id: string): Promise<string> {
  if (mapaMemoria[id]) return mapaMemoria[id];
  const store = kv();
  if (!store) return "";
  try {
    const bruto = await store.get(KV_CHAVE);
    if (!bruto) return "";
    const mapa = JSON.parse(bruto) as Record<string, string>;
    if (mapa && typeof mapa === "object") mapaMemoria = { ...mapa, ...mapaMemoria };
    return mapaMemoria[id] || "";
  } catch {
    return "";
  }
}

/**
 * Acha o nome oficial pelo ID (ou, sem ID, pelo login). Nunca devolve o
 * login como se fosse o nome: quem chama decide o que fazer com
 * "nao_encontrado"/"indisponivel".
 */
export async function buscarNomeOficial(
  jogadorId: string,
  login = "",
): Promise<ResultadoNomeOficial> {
  const id = normalizeComparison(jogadorId);
  let rows: string[][];
  try {
    rows = await googleSheetsService.usuarios.readValues(USUARIOS_SHEET);
    if (!rows || rows.length < 2) throw new Error("aba Usuários veio vazia");
  } catch (err) {
    const erro = err instanceof Error ? err.message : String(err);
    const guardado = id ? await nomeGuardado(id) : "";
    if (guardado) return { status: "ok", nome: guardado, fonte: "guardado" };
    return { status: "indisponivel", erro };
  }

  const { porId, acharPorLogin } = montarMapa(rows);
  mapaMemoria = { ...mapaMemoria, ...porId };
  sincronizarKv(porId).catch(() => {});

  const nome = (id && porId[id]) || acharPorLogin(login);
  return nome ? { status: "ok", nome, fonte: "planilha" } : { status: "nao_encontrado" };
}

/**
 * Versão tolerante (mesmo contrato antigo de resolveNomeOficial): devolve o
 * nome oficial, o guardado se a planilha falhar, e só em último caso o
 * `fallback`. Quando cai no fallback com a planilha fora do ar, registra em
 * LOGS — antes isso ficava só num console.warn.
 */
export async function resolveNomeOficial(jogadorId: string, fallback: string): Promise<string> {
  const r = await buscarNomeOficial(jogadorId, fallback);
  if (r.status === "ok") return r.nome;
  if (r.status === "indisponivel" && fallback && jogadorId) {
    registrarLogSistema({
      categoria: "Erro do app",
      oQueAconteceu: `Não consegui achar o nome oficial do jogador ${jogadorId} (aba Usuários fora do ar e sem nome guardado) — usei "${fallback}".`,
      onde: "nomeOficialService.resolveNomeOficial",
      detalheTecnico: r.erro,
    }).catch(() => {});
  }
  return fallback;
}
