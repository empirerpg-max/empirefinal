// Abas do Charts no Beta (protótipo `charts()`): rótulos curtos; o nome completo do chart vai no título da lista.
export type CategoriaChart = "hot100" | "paradas" | "spotify" | "apple" | "youtube" | "albums" | "sales";
export type TabId = "live" | CategoriaChart;

export const ABAS_CHARTS_BETA: { id: TabId; rotulo: string }[] = [
  { id: "live", rotulo: "Ao vivo" },
  { id: "hot100", rotulo: "Global 100" },
  { id: "paradas", rotulo: "Paradas" },
  { id: "spotify", rotulo: "Spotify" },
  { id: "apple", rotulo: "Apple Music" },
  { id: "youtube", rotulo: "YouTube" },
  { id: "albums", rotulo: "Álbuns" },
  { id: "sales", rotulo: "Sales" },
];

/** `?tab=` válido (o mesmo conjunto de hoje); outro valor ou ausente = Ao vivo. */
export function abaDaUrl(tab: unknown): TabId {
  return ABAS_CHARTS_BETA.some((a) => a.id === tab) ? (tab as TabId) : "live";
}
