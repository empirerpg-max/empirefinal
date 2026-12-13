// Regras puras do Explorar (grade em folha no Feed do Beta). Sem rede nem React.
import type { Post } from "./tipos";

/** Redes que entram na grade. Twitter fica de fora por decisão de desenho (rede de texto). */
export const REDES_EXPLORAR = ["Instagram", "TikTok"] as const;

export const POR_PAGINA_EXPLORAR = 30;

const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();

/** Quem pode aparecer na grade: Instagram/TikTok, nunca Story, nunca sem mídia. */
export function ehPostDoExplorar(p: Pick<Post, "tipo" | "subtipo" | "media_url">): boolean {
  const redeCerta = REDES_EXPLORAR.some((r) => norm(r) === norm(p.tipo));
  const ehStory = norm(p.subtipo) === "story";
  const temMidia = (p.media_url ?? "").trim() !== "";
  return redeCerta && !ehStory && temMidia;
}

/**
 * Qual célula é a grande (2x2). Blocos de 6 posts preenchem 3x3; a grande alterna de lado
 * a cada bloco (posição 0 nos blocos pares, 1 nos ímpares). Bloco incompleto não ganha grande.
 */
export function ehCelulaGrande(i: number, total: number): boolean {
  const bloco = Math.floor(i / 6);
  if (total - bloco * 6 < 6) return false;
  return i % 6 === (bloco % 2 === 0 ? 0 : 1);
}

/** A ÚNICA forma de pedir a grade ao servidor (consulta barata: 74 linhas por página). */
export const PEDIDO_EXPLORAR = {
  redes: [...REDES_EXPLORAR] as string[],
  semSubtipo: "Story",
  comMidia: true as const,
  semPerfis: true as const,
  ordem: "data" as const,
  limite: POR_PAGINA_EXPLORAR,
};
