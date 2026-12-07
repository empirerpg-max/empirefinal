import { googleSheetsService, normalizeComparison, normalizeText } from "../services/googleSheetsService";
import { registrarLogSistema } from "../services/logSistemaService";
import { ERRO_SO_DONO_EDITAR, artistasVinculados, identificarQuemPede, linhaEhDoJogador } from "../services/donoDoLancamento";

// Material extra dos tópicos de Música/Álbum — botões "Shop", "Info" e
// "Visual" que o jogador pode ativar na criação (Gestão) ou depois, editando
// o lançamento. Vive em duas abas próprias na planilha principal, já criadas
// pelo usuário: Extra_Musicas e Extra_Albuns — mesmo layout nas duas:
//
// A Código único | B Shop (JSON) | C Info (texto livre) | D Arte (JSON)
//
// Código único é a mesma chave usada em EDIÇÃO CHARTS/EDIÇÃO CHARTS ÁLBUMS
// (ver registroLogController.ts) — Musicas!Z e Albuns!L. Uma linha por
// música/álbum; criada só quando o jogador ativa alguma das 3 seções pela
// primeira vez.
const SHEETS = {
  musica: "Extra_Musicas",
  album: "Extra_Albuns",
} as const;

export type ExtraMaterialTipo = keyof typeof SHEETS;

export interface ShopItem {
  foto: string;
  titulo: string;
}

export type VisualBloco =
  | { tipo: "imagem"; url: string }
  | { tipo: "texto"; conteudo: string }
  | { tipo: "html"; conteudo: string };

export interface ExtraMaterial {
  codigoUnico: string;
  shop: ShopItem[];
  info: string;
  arte: VisualBloco[];
}

function sheetNameFor(tipo: string): string | null {
  const key = (tipo || "").trim().toLowerCase();
  if (key === "musica" || key === "musicas" || key === "song") return SHEETS.musica;
  if (key === "album" || key === "albuns" || key === "álbum") return SHEETS.album;
  return null;
}

function parseJsonArray<T>(raw: string): T[] {
  try {
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

async function findRow(sheetName: string, codigoUnico: string): Promise<{ rowIndex: number; row: string[] } | null> {
  const rows = await googleSheetsService.principal.readValues(sheetName, "A:D");
  const alvo = normalizeComparison(codigoUnico);
  for (let i = 1; i < rows.length; i++) {
    if (normalizeComparison(rows[i]?.[0]) === alvo) {
      return { rowIndex: i + 1, row: rows[i] };
    }
  }
  return null;
}

// GET /api/gestao/extra?codigoUnico=EMP001&tipo=musica|album
export async function getExtraMaterialController(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const codigoUnico = normalizeText(url.searchParams.get("codigoUnico") || "");
  const sheetName = sheetNameFor(url.searchParams.get("tipo") || "");

  if (!codigoUnico || !sheetName) {
    return jsonResponse({ ok: false, error: "codigoUnico e tipo (musica|album) são obrigatórios." }, 400);
  }

  const found = await findRow(sheetName, codigoUnico);
  const material: ExtraMaterial = {
    codigoUnico,
    shop: found ? parseJsonArray<ShopItem>(found.row[1]) : [],
    info: found ? normalizeText(found.row[2]) : "",
    arte: found ? parseJsonArray<VisualBloco>(found.row[3]) : [],
  };
  return jsonResponse({ ok: true, data: material });
}

type CorpoExtra = {
  codigoUnico?: string;
  tipo?: string;
  shop?: ShopItem[];
  info?: string;
  arte?: VisualBloco[];
};

/**
 * Quem é o dono do código, lido DOS DADOS (nunca do corpo): Musicas!Z (música) ou Albuns!L (álbum), mesma regra de
 * /api/editar (`linhaEhDoJogador`). Todas as linhas com esse código têm de ser do jogador (a opção "música já
 * existente" copia o código de outra faixa para uma linha nova; uma só linha dele não pode abrir a da outra).
 * Código que não está em nenhuma linha (ex. Z vazio, código só da EDIÇÃO CHARTS) não tem dono determinável: nega.
 */
async function donoDoCodigo(tipo: "musica" | "album", codigo: string, id: string): Promise<{ dono: boolean; falhou: boolean; canonico: string }> {
  try {
    const vinculos = await artistasVinculados(id);
    const aba = tipo === "musica" ? "Musicas" : "Albuns";
    const coluna = tipo === "musica" ? 25 : 11;
    const rows = await googleSheetsService.principal.readValues(aba);
    const alvo = normalizeComparison(codigo);
    const linhas = rows.slice(1).filter((r) => normalizeComparison(r?.[coluna] || "") === alvo && alvo);
    const dono = linhas.length > 0 && linhas.every((r) => linhaEhDoJogador(tipo === "musica" ? "musicas" : "albuns", r, vinculos, id));
    return { dono, falhou: false, canonico: dono ? normalizeText(linhas[0][coluna] || "") : "" };
  } catch {
    return { dono: false, falhou: true, canonico: "" };
  }
}

// POST /api/gestao/extra — { codigoUnico, tipo, shop?, info?, arte? }
// Só o dono do lançamento (ou admin) grava; ver donoDoCodigo. A leitura (GET) segue aberta: o Fórum mostra os botões.
export async function saveExtraMaterialController(request: Request): Promise<Response> {
  const quem = await identificarQuemPede(request);
  if (!quem.ok) return quem.resposta;
  const body = (await request.json().catch(() => ({}))) as CorpoExtra;
  const codigoPedido = normalizeText(body.codigoUnico || "");
  const sheetName = sheetNameFor(body.tipo || "");
  if (!codigoPedido || !sheetName) {
    return jsonResponse({ ok: false, error: "codigoUnico e tipo (musica|album) são obrigatórios." }, 400);
  }
  const r = await donoDoCodigo(sheetName === SHEETS.musica ? "musica" : "album", codigoPedido, quem.id);
  let codigo = codigoPedido;
  if (r.dono) codigo = r.canonico || codigoPedido; // vale o código da linha, não o texto do corpo
  else if (!(await quem.ehAdmin())) {
    if (r.falhou) return jsonResponse({ ok: false, error: "Não foi possível confirmar o dono do lançamento agora. Tente de novo em instantes." }, 503);
    return jsonResponse({ ok: false, error: ERRO_SO_DONO_EDITAR }, 403);
  }
  return gravarMaterialExtra({ ...body, codigoUnico: codigo });
}

/** Grava sem checar dono: SÓ para quem já conferiu (a rota acima) ou código interno do servidor (lançamento do pre-save). */
export async function gravarMaterialExtra(body: CorpoExtra): Promise<Response> {
  const codigoUnico = normalizeText(body.codigoUnico || "");
  const sheetName = sheetNameFor(body.tipo || "");
  if (!codigoUnico || !sheetName) {
    return jsonResponse({ ok: false, error: "codigoUnico e tipo (musica|album) são obrigatórios." }, 400);
  }

  const found = await findRow(sheetName, codigoUnico);

  const shopFinal = body.shop !== undefined ? body.shop : found ? parseJsonArray<ShopItem>(found.row[1]) : [];
  const infoFinal = body.info !== undefined ? body.info : found ? normalizeText(found.row[2]) : "";
  const arteFinal = body.arte !== undefined ? body.arte : found ? parseJsonArray<VisualBloco>(found.row[3]) : [];

  if (found) {
    await googleSheetsService.principal.updateValues(sheetName, `B${found.rowIndex}:D${found.rowIndex}`, [
      [JSON.stringify(shopFinal), infoFinal, JSON.stringify(arteFinal)],
    ]);
  } else {
    // Range explícito (A:D) — um range aberto pode fazer a API do Sheets
    // deslocar a linha inteira pra direita (mesma classe de bug já corrigida
    // em vários outros pontos do app nesta sessão).
    await googleSheetsService.principal.appendRow(
      sheetName,
      [codigoUnico, JSON.stringify(shopFinal), infoFinal, JSON.stringify(arteFinal)],
      "A:D",
    );
  }

  // Rastro de auditoria (reportado em produção: Shop do álbum DERBY/Cowboy
  // Fresh com imagens do Follia/Max Gorghan — causa exata não confirmada,
  // essa escrita nunca tinha NENHUM log). Nunca existia um jeito de saber
  // DEPOIS quais URLs de Shop foram gravadas pra qual Código único e
  // quando — só as URLs do Drive em si, que não te dizem nem o artista.
  // Best-effort: nunca bloqueia a gravação real por causa do log.
  registrarLogSistema({
    categoria: "Ação concluída",
    oQueAconteceu: `Material extra (Shop/Info/Visual) salvo pra ${body.tipo}=${codigoUnico}: ${shopFinal.length} item(ns) de Shop, Info ${infoFinal ? "preenchida" : "vazia"}, ${arteFinal.length} bloco(s) de Visual.`,
    onde: "saveExtraMaterialController",
    detalheTecnico: JSON.stringify({ codigoUnico, tipo: body.tipo, shopUrls: shopFinal.map((s) => s.foto) }),
  }).catch(() => {});

  return jsonResponse({ ok: true });
}
