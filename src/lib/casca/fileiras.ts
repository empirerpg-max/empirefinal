// Itens das fileiras de seção do Beta (Início e Social › Imprensa).
import type { FileiraId } from "./abas";

export type ItemFileira = {
  id: string;
  rotulo: string;
  para: string;
  /** Query do link (abas do Social e Premiações). */
  busca?: Record<string, string>;
};

export const ITENS_INICIO: readonly ItemFileira[] = [
  { id: "inicio", rotulo: "Para você", para: "/" },
  { id: "tv", rotulo: "Empire TV", para: "/tv" },
  { id: "turnes", rotulo: "Turnês", para: "/tours" },
  { id: "premiacoes", rotulo: "Premiações", para: "/", busca: { aba: "premiacoes" } },
];

export const ITENS_SOCIAL: readonly ItemFileira[] = [
  { id: "Feed", rotulo: "Feed", para: "/social", busca: { aba: "Feed" } },
  { id: "Midia", rotulo: "Tá na Mídia", para: "/social", busca: { aba: "Midia" } },
  { id: "Industry", rotulo: "Perfis", para: "/social", busca: { aba: "Industry" } },
  { id: "News", rotulo: "News", para: "/social", busca: { aba: "News" } },
  { id: "Settings", rotulo: "Config", para: "/social", busca: { aba: "Settings" } },
  { id: "imprensa", rotulo: "Imprensa", para: "/acervo" },
];

export function itensDaFileira(f: FileiraId): readonly ItemFileira[] {
  return f === "inicio" ? ITENS_INICIO : ITENS_SOCIAL;
}

/**
 * Id do item selecionado na fileira, dado o caminho e a search atuais.
 * Premiações: a aba `/?aba=premiacoes` e a vitrine `/awards` (que fica nela).
 */
export function itemSelecionado(f: FileiraId, pathname: string, search: Record<string, unknown>): string {
  if (f === "social") return "imprensa";
  if (pathname === "/tv") return "tv";
  if (pathname === "/tours") return "turnes";
  if (pathname === "/awards" || (pathname === "/" && search.aba === "premiacoes")) return "premiacoes";
  return "inicio";
}
