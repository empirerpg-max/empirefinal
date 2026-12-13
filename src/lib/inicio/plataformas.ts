import { BarChart3, Disc, Music, Music2, PlayCircle } from "lucide-react";

// chartsTab = aba correspondente em /charts (CategoryId) — os cards da home
// abrem a parada específica dentro do app, em vez de sair pro site externo.
// `color` é a classe de texto do Início de hoje; `fundo`, a mesma cor em hex
// para o ícone quadrado do Para você do Beta (protótipo `.gicon`).
export const PLATFORM_META: Record<
  string,
  {
    label: string;
    icon: typeof Music2;
    color: string;
    fundo: string;
    chartsTab: "spotify" | "apple" | "youtube" | "albums" | "sales";
  }
> = {
  spotify: { label: "Spotify", icon: Music2, color: "text-[#1DB954]", fundo: "#1db954", chartsTab: "spotify" },
  apple_music: { label: "Apple Music", icon: Music, color: "text-[#FC3C44]", fundo: "#fc3c44", chartsTab: "apple" },
  youtube: { label: "YouTube", icon: PlayCircle, color: "text-[#FF0000]", fundo: "#ff0000", chartsTab: "youtube" },
  billboard_200: { label: "Billboard 200", icon: Disc, color: "text-primary", fundo: "#957af8", chartsTab: "albums" },
  digital_sales: {
    label: "Digital Sales",
    icon: BarChart3,
    color: "text-texto-azul-500",
    fundo: "#3b82f6",
    chartsTab: "sales",
  },
};
