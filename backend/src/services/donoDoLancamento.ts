import { normalizeComparison } from "./googleSheetsService";
import { extractBearerToken, verifySessionToken } from "./sessionService";
import { confirmarAdmin } from "./donoDaRequisicao";
import { getUserProfile } from "../controllers/userController";
import type { EditCategory } from "../controllers/editController";

// Identidade e dono de lançamento, compartilhados por /api/editar e /api/gestao/extra.
// ---------------------------------------------------------------------------
// Porta de entrada (Task 21): só o dono do artista ou um admin lê/edita lançamentos.
// Identidade = a MESMA das demais rotas protegidas: sessão Bearer (verifySessionToken) e admin por
// confirmarAdmin (ADMIN_TG_ID ou "Tipo de Perfil = Admin" na planilha). Dono = o jogador cujo perfil
// (getUserProfile: abas ARTISTAS/Jogadores, a mesma fonte do front) tem o artista. O artista de uma
// linha vem SEMPRE da planilha, nunca do `artista` do corpo (que o cliente pode forjar).
// ---------------------------------------------------------------------------
export const ERRO_SEM_SESSAO_EDITAR = "Entre na sua conta para ver ou editar lançamentos.";
export const ERRO_SO_DONO_EDITAR = "Só o dono do artista (ou um administrador) pode ver ou editar este lançamento.";

export const NOME_PADRAO_JOGADOR = normalizeComparison("Jogador");
export const ARTISTA_GENERICO = normalizeComparison("Artista Independente");

export function respostaErro(status: number, error: string): Response {
  return new Response(JSON.stringify({ success: false, error }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export type Identidade = { ok: true; id: string; ehAdmin: () => Promise<boolean> } | { ok: false; resposta: Response };

/** Quem pede. O teste de admin (pode ler a planilha) só roda quando o teste de dono falha. */
export async function identificarQuemPede(request: Request): Promise<Identidade> {
  const sessao = await verifySessionToken(extractBearerToken(request));
  if (!sessao) return { ok: false, resposta: respostaErro(401, ERRO_SEM_SESSAO_EDITAR) };
  let admin: Promise<boolean> | null = null;
  return { ok: true, id: sessao.id.trim(), ehAdmin: () => (admin ??= confirmarAdmin(request, sessao, false)) };
}

export type Vinculos = { artistas: Set<string>; nomeJogador: string };

/** Artistas (normalizados) e nome do jogador. Falha na leitura = vazio (nega). */
export async function artistasVinculados(id: string): Promise<Vinculos> {
  try {
    const perfil = await getUserProfile(id);
    const nomes = (perfil.associatedArtists || []).map((a) => normalizeComparison(a || "")).filter(Boolean);
    return { artistas: new Set(nomes.filter((n) => n !== ARTISTA_GENERICO)), nomeJogador: normalizeComparison(perfil.playerName || "") };
  } catch {
    return { artistas: new Set(), nomeJogador: "" };
  }
}

// Créditos conjuntos: "Ana & Bia", "Ana feat. Bia", "Ana ft. Bia", "Ana, Bia", "Ana x Bia", "Ana + Bia", "Ana / Bia" (com espaços).
// Separador só conta COM espaço ao redor (sem \b, que quebra em letra acentuada: "Lúx" não vira "Lú"); "AC/DC" fica inteiro.
const SEPARADORES_DE_CREDITO = /\s+(?:&|\+|\/|feat\.?|ft\.?|featuring|x)\s+|\s*[,;]\s*/i;

/** Nomes de um campo de artista: o texto inteiro e cada nome separado. Comparação sempre exata (nunca "includes"). */
function nomesDoCredito(campo: string): string[] {
  const t = (campo || "").trim();
  if (!t) return [];
  return [t, ...t.split(SEPARADORES_DE_CREDITO)].map((n) => n.trim()).filter(Boolean);
}

const prefixoDoTitulo = (t: string) => (t.match(/^(.+?)\s[-–—]\s(.+)$/)?.[1] ?? "").trim();

/** Artistas da linha (linha inteira, A em diante), lidos da planilha (mesmas colunas que o GET usa). */
export function artistasDaLinha(tipo: EditCategory, linha: string[] | undefined): string[] {
  if (!linha) return [];
  if (tipo === "musicas") return [linha[13], ...linha.slice(14, 19)].flatMap((a) => nomesDoCredito(a || ""));
  if (tipo === "albuns") return nomesDoCredito(prefixoDoTitulo(linha[6] || ""));
  return nomesDoCredito(prefixoDoTitulo(linha[1] || "")); // vídeos: "Artista - Título" na coluna B
}

/**
 * Pura: a linha (inteira, A em diante) é do jogador? Algum artista da linha está entre os vinculados a ele. Sem artista
 * reconhecível no título (álbum cujo G perdeu o "Artista - ", caso de 2026-09-21; vídeo idem), vale o criador: álbum E
 * (ID do Criador) = id ou F (Nome do criador) = nome do jogador; vídeo A (ID do usuário) = id.
 */
export function linhaEhDoJogador(tipo: EditCategory, linha: string[] | undefined, v: Vinculos, id: string): boolean {
  if (!linha) return false;
  if (artistasDaLinha(tipo, linha).some((a) => v.artistas.has(normalizeComparison(a)))) return true;
  const semArtista = tipo === "musicas" ? false : !prefixoDoTitulo(tipo === "albuns" ? linha[6] || "" : linha[1] || "");
  if (!semArtista) return false;
  const idN = normalizeComparison(id);
  if (tipo === "albuns") {
    // E (ID do Criador) manda. F (nome escolhido pelo cliente, não único, pode ser o padrão "Jogador") só vale com E vazio
    // e com nome real do jogador.
    const e = normalizeComparison(linha[4] || "");
    if (e) return !!idN && e === idN;
    const f = normalizeComparison(linha[5] || "");
    return !!f && !!v.nomeJogador && v.nomeJogador !== NOME_PADRAO_JOGADOR && f === v.nomeJogador;
  }
  return !!idN && normalizeComparison(linha[0] || "") === idN;
}

