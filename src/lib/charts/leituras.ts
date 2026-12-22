// Leituras e regras de tela dos charts semanais no Beta. As chamadas à API são as MESMAS de `src/routes/charts.tsx`
// (`getChartFilters`, `getChartData`, `getMonthly*` de `@/lib/charts`: mesmas URLs e parâmetros, mesmo cache de
// sessão); aqui ficam só a configuração por aba e o jeito de ler cada linha (mesmas cadeias de campos de hoje).
import type { ChartRow } from "@/lib/charts";
import type { CategoriaChart } from "./abas";

export interface CategoriaBeta {
  id: CategoriaChart;
  /** Nome completo do chart no título (CH-ge-2). */
  nome: string;
  /** Aba da planilha/API. */
  tab: string;
  hasStyle?: boolean;
  countryTab?: string;
  monthlyPlatform?: string;
  /** Paradas oficiais: direto na lista por parada, em ordem da planilha. */
  paradas?: boolean;
  /** Prefixo da unidade do valor da semana: "PTS SEMANA" etc. (CH-gl-9). */
  unidade: "PTS" | "VIEWS" | "UNIDADES" | "";
}

export const CATEGORIAS_BETA: Record<CategoriaChart, CategoriaBeta> = {
  hot100: { id: "hot100", nome: "Global 100", tab: "BILLBOARD HOT 100", hasStyle: true, unidade: "PTS" },
  paradas: { id: "paradas", nome: "Paradas Oficiais", tab: "PARADAS OFICIAIS", paradas: true, unidade: "" },
  spotify: { id: "spotify", nome: "Spotify Global", tab: "SPOTIFY", countryTab: "SPOTIFY COUNTRIES", monthlyPlatform: "SPOTIFY", unidade: "" },
  apple: { id: "apple", nome: "Apple Music", tab: "APPLE MUSIC", countryTab: "APPLE MUSIC COUNTRIES", monthlyPlatform: "APPLE MUSIC", unidade: "" },
  youtube: { id: "youtube", nome: "YouTube", tab: "YOUTUBE", countryTab: "YOUTUBE COUNTRIES", monthlyPlatform: "YOUTUBE", unidade: "VIEWS" },
  albums: { id: "albums", nome: "Álbuns", tab: "DADOS ÁLBUNS", hasStyle: true, unidade: "UNIDADES" },
  sales: { id: "sales", nome: "Sales", tab: "DIGITAL SALES", unidade: "" },
};

export const rotuloUnidade = (c: CategoriaBeta): string => (c.unidade ? `${c.unidade} SEMANA` : "SEMANA");

export interface LinhaChart {
  pos: string;
  tit: string;
  art: string;
  capa: string;
  val: string;
  valTotal: string;
  st: string;
  estilo: string;
}

/** Linha da visão Global, com as mesmas cadeias de campos de `ChartsGlobalView`. */
export function linhaDoChart(r: ChartRow, categoria: CategoriaChart): LinhaChart {
  return {
    pos: String(r.posicao || r.pos || r.p || "-"),
    tit: String(r.musica || r.titulo || r.album || r.tit || r.t || "—"),
    art: String(r.artista || r.art || r.a || ""),
    capa: String(r.capa || r.c || ""),
    val: String(r.semana || r.streams || r.pontos || r.vendas || r.val || r.s || "0"),
    // Global 100: só existe o total da semana (pontos), não um acumulado.
    valTotal: categoria === "hot100" ? "" : String(r.valTotal || r.total || r.geral || ""),
    st: String(r.status || r.st || "="),
    estilo: String(r.estilo || r.style || ""),
  };
}

/** Linha das visões por país e Paradas (`ChartsCountryView`): sem movimento nem total; leva o país/parada. */
export function linhaDoPais(r: ChartRow): LinhaChart & { pais: string } {
  return {
    pos: String(r.pos || "-"),
    tit: String(r.tit || "—"),
    art: String(r.art || ""),
    capa: String(r.capa || ""),
    val: String(r.val || "0"),
    valTotal: "",
    st: "",
    estilo: "",
    pais: String(r.pais || ""),
  };
}

/** Estilos: os da API; senão (só Global 100 e Álbuns) os tirados das linhas, em ordem alfabética. */
export function estilosDe(styles: string[], rows: ChartRow[] | null | undefined, hasStyle: boolean): string[] {
  if (styles.length) return styles;
  if (!hasStyle || !rows) return [];
  const set = new Set<string>();
  for (const r of rows) {
    const s = r.estilo || r.style;
    if (s) set.add(s);
  }
  return Array.from(set).sort();
}

/** Filtra por estilo ("ALL" = todos) e busca (título e artista), na ordem que a API devolveu. */
export function filtrarGlobal(rows: ChartRow[], o: { hasStyle?: boolean; estilo: string; busca: string }): ChartRow[] {
  let list = rows;
  if (o.hasStyle && o.estilo !== "ALL") list = list.filter((r) => (r.estilo || r.style) === o.estilo);
  const q = o.busca.trim().toLowerCase();
  if (q) {
    list = list.filter((r) => {
      const title = String(r.musica || r.titulo || r.album || r.tit || r.t || "").toLowerCase();
      const artist = String(r.artista || r.art || r.a || "").toLowerCase();
      return title.includes(q) || artist.includes(q);
    });
  }
  return list;
}

/** Países (ou paradas): alfabética; nas paradas, pela coluna `ordem` da planilha (desempate alfabético). */
export function paisesDe(rows: ChartRow[], ordenarPorOrdem: boolean): string[] {
  const names = Array.from(new Set(rows.map((r) => r.pais).filter(Boolean))) as string[];
  if (!ordenarPorOrdem) return names.sort();
  const ord = new Map<string, number>();
  for (const r of rows) {
    const n = Number(r.ordem);
    if (r.pais && !ord.has(r.pais)) ord.set(r.pais, Number.isFinite(n) ? n : 9999);
  }
  return names.sort((a, b) => ord.get(a)! - ord.get(b)! || a.localeCompare(b));
}

/** Filtra por país/parada ("" = todos) e busca (título, artista e país). */
export function filtrarPais(rows: ChartRow[], pais: string, busca: string): ChartRow[] {
  let list = rows;
  if (pais) list = list.filter((r) => r.pais === pais);
  const q = busca.trim().toLowerCase();
  if (q) {
    list = list.filter(
      (r) => (r.tit || "").toLowerCase().includes(q) || (r.art || "").toLowerCase().includes(q) || (r.pais || "").toLowerCase().includes(q),
    );
  }
  return list;
}
