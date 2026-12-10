// Lógica pura das abas do Social no Beta e do filtro de rede (fase 4, Task 9).
// Imprensa NÃO é aba: é link para /acervo (R11). Config saiu (5.6).

export const ABAS_SOCIAL_BETA = ["Feed", "Videos", "Midia", "Perfis"] as const;
export type AbaSocialBeta = (typeof ABAS_SOCIAL_BETA)[number];

export const ROTULOS_ABA_SOCIAL: Record<AbaSocialBeta, string> = {
  Feed: "Feed",
  Videos: "Vídeos",
  Midia: "Tá na Mídia",
  Perfis: "Perfis",
};

export const REDES = ["Todas", "Instagram", "Twitter", "TikTok"] as const;
export type RedeFiltro = (typeof REDES)[number];

/** Aba da URL (`?aba=`): valor conhecido vale, o link antigo `Industry` (Perfis) também; o resto cai em Feed. */
export function abaDaUrl(s: Record<string, unknown>): AbaSocialBeta {
  const v = s?.aba;
  if (v === "Industry") return "Perfis";
  return (ABAS_SOCIAL_BETA as readonly unknown[]).includes(v) ? (v as AbaSocialBeta) : "Feed";
}

export const CHAVE_REDE = "empire_social_rede";

function armazenamento(): Pick<Storage, "getItem" | "setItem"> | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** Rede do filtro "Redes ▾" salva no aparelho; valor torto, ausente ou storage indisponível = Todas. */
export function redeSalvaDoAparelho(): RedeFiltro {
  try {
    const v = armazenamento()?.getItem(CHAVE_REDE);
    return (REDES as readonly unknown[]).includes(v) ? (v as RedeFiltro) : "Todas";
  } catch {
    return "Todas";
  }
}

export function salvarRede(r: RedeFiltro): void {
  try {
    armazenamento()?.setItem(CHAVE_REDE, r);
  } catch {
    /* modo privado etc.: não trava a tela */
  }
}

/** Filtro de rede pedido ao servidor (`rede=`): Todas = sem filtro. */
export function redeParaServidor(r: RedeFiltro): string | undefined {
  return r === "Todas" ? undefined : r;
}
