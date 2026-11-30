// Regras puras da casca do Beta: abas, fileira superior, tamanho e "vendo como".
import type { Versao } from "../beta/regras";

export type AbaId = "inicio" | "catalogo" | "forum" | "charts" | "social";

export const ABAS_CASCA: readonly { id: AbaId; rotulo: string; para: string }[] = [
  { id: "inicio", rotulo: "Início", para: "/" },
  { id: "catalogo", rotulo: "Catálogo", para: "/empire-play" },
  { id: "forum", rotulo: "Fórum", para: "/empire-play/forum" },
  { id: "charts", rotulo: "Charts", para: "/charts" },
  { id: "social", rotulo: "Social", para: "/social" },
];

// Do mais específico ao mais geral (o Fórum vem antes do Catálogo).
const PREFIXOS: readonly [string, AbaId][] = [
  ["/empire-play/forum", "forum"],
  ["/empire-play", "catalogo"],
  ["/artistas", "catalogo"],
  ["/albuns", "catalogo"],
  ["/album", "catalogo"],
  ["/tv", "inicio"],
  ["/tours", "inicio"],
  ["/awards", "inicio"],
  ["/social", "social"],
  ["/acervo", "social"],
  ["/charts", "charts"],
];

// Casa só em limite de segmento: "/tv" casa "/tv" e "/tv/x", não "/tv-teste-som".
function casaPrefixo(pathname: string, prefixo: string): boolean {
  return pathname === prefixo || pathname.startsWith(prefixo + "/");
}

// /empire-play/gestao e /empire-play/gestao-presave são telas de criação (fora das abas).
function ehGestao(pathname: string): boolean {
  return casaPrefixo(pathname, "/empire-play/gestao") || casaPrefixo(pathname, "/empire-play/gestao-presave");
}

export function abaDaRota(pathname: string): AbaId | null {
  if (pathname === "/") return "inicio";
  if (ehGestao(pathname)) return null;
  for (const [prefixo, aba] of PREFIXOS) if (casaPrefixo(pathname, prefixo)) return aba;
  return null;
}

export type FileiraId = "inicio" | "social";

export function fileiraDaRota(pathname: string, search: Record<string, unknown>): FileiraId | null {
  if (pathname === "/") return "inicio";
  if (pathname === "/tv") return search.sala ? null : "inicio"; // sala aberta: tela cheia
  if (pathname === "/tours") return "inicio"; // detalhe não tem fileira
  if (pathname === "/acervo") return "social"; // o /social já tem a fileira dele
  return null;
}

export type TamanhoCasca = "celular" | "tablet" | "computador";

export function tamanhoCasca(largura: number): TamanhoCasca {
  if (largura < 700) return "celular";
  if (largura < 1000) return "tablet";
  return "computador";
}

export function mostrarVendoComo(i: { versao: Versao; impersonando: boolean }): boolean {
  return i.versao === "beta" && i.impersonando;
}
