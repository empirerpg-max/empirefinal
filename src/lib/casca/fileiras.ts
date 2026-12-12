// Itens das fileiras de seção do Beta (Início e Social › Imprensa).
import type { FileiraId } from "./abas";
import { abaDaUrl } from "../social/abas";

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
  { id: "Videos", rotulo: "Vídeos", para: "/social", busca: { aba: "Videos" } },
  { id: "Midia", rotulo: "Tá na Mídia", para: "/social", busca: { aba: "Midia" } },
  { id: "imprensa", rotulo: "Imprensa", para: "/acervo" },
  { id: "Perfis", rotulo: "Perfis", para: "/social", busca: { aba: "Perfis" } },
];

export function itensDaFileira(f: FileiraId): readonly ItemFileira[] {
  return f === "inicio" ? ITENS_INICIO : ITENS_SOCIAL;
}

/**
 * Id do item selecionado na fileira, dado o caminho e a search atuais.
 * Premiações: a aba `/?aba=premiacoes` e a vitrine `/awards` (que fica nela).
 */
export function itemSelecionado(f: FileiraId, pathname: string, search: Record<string, unknown>): string {
  // Imprensa: `/acervo` (qualquer aba) e o link antigo `/social?aba=News`, que o Beta leva para lá.
  if (f === "social") return pathname === "/social" && search.aba !== "News" ? abaDaUrl(search) : "imprensa";
  if (pathname === "/tv") return "tv";
  if (pathname === "/tours") return "turnes";
  if (pathname === "/awards" || (pathname === "/" && search.aba === "premiacoes")) return "premiacoes";
  return "inicio";
}

/** Aba vizinha do Início ao deslizar (U11): 1 = a da direita, -1 = a da esquerda; nas pontas, null (sem volta circular). */
export function proximaAbaInicio(atual: string, direcao: 1 | -1): ItemFileira | null {
  const i = ITENS_INICIO.findIndex((it) => it.id === atual);
  if (i < 0) return null;
  return ITENS_INICIO[i + direcao] ?? null;
}

/** Gesto que conta como deslizar para o lado: pelo menos 60 px na horizontal e mais que o dobro do vertical. */
export function ehDeslizeLateral(dx: number, dy: number): boolean {
  return Math.abs(dx) >= 60 && Math.abs(dx) > 2 * Math.abs(dy);
}
