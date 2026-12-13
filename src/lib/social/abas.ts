// Lógica pura das abas do Social no Beta (fase 4, Task 9). O filtro de rede saiu com o Explorar (13/12).
// Imprensa NÃO é aba: é link para /acervo (R11). Config saiu (5.6).

export const ABAS_SOCIAL_BETA = ["Feed", "Videos", "Midia", "Perfis"] as const;
export type AbaSocialBeta = (typeof ABAS_SOCIAL_BETA)[number];

export const ROTULOS_ABA_SOCIAL: Record<AbaSocialBeta, string> = {
  Feed: "Feed",
  Videos: "Vídeos",
  Midia: "Tá na Mídia",
  Perfis: "Perfis",
};

/** Aba da URL (`?aba=`): valor conhecido vale, o link antigo `Industry` (Perfis) também; o resto cai em Feed. */
export function abaDaUrl(s: Record<string, unknown>): AbaSocialBeta {
  const v = s?.aba;
  if (v === "Industry") return "Perfis";
  return (ABAS_SOCIAL_BETA as readonly unknown[]).includes(v) ? (v as AbaSocialBeta) : "Feed";
}
