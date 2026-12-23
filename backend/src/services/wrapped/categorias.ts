// Catálogo das categorias do Wrapped: o que cada uma mede, em que chart e com
// que rótulo. Vive separado da apuração porque a tela também precisa dos
// rótulos, e porque o id é contrato: uma vez gravado em `wrapped_resultado` e
// usado numa playlist, não muda mais.
import { CHART_DO_ANO, type ChartWrapped, type Presenca, type Sexo } from "./apuracao";

/** O que a linha do resultado representa. */
export type TipoItem = "musica" | "album" | "artista";

export interface Categoria {
  /** Contrato: não renomear depois de apurado. */
  id: string;
  rotulo: string;
  chart: ChartWrapped;
  tipo: TipoItem;
  /** Volume do chart, curva do Hot 100, ou contagem de presença. */
  medida: "valor" | "presenca";
  presenca?: Presenca;
  /** Quantos colocados a categoria guarda. */
  topo: number;
  /** Uma linha sobre o que a categoria mede, para a tela e o roteiro. */
  explica: string;
}

const OBRA = 100;
const ARTISTA = 50;

/** Famílias de obra e de artista, uma por chart. */
export const CATEGORIAS: readonly Categoria[] = [
  {
    id: "musica-do-ano",
    rotulo: "Música do Ano",
    chart: CHART_DO_ANO,
    tipo: "musica",
    medida: "valor",
    topo: OBRA,
    explica:
      "Soma da corrida da música no Hot 100: cada semana vale pela posição, com impulso nas primeiras seis aparições.",
  },
  {
    id: "artista-do-ano",
    rotulo: "Artista do Ano",
    chart: CHART_DO_ANO,
    tipo: "artista",
    medida: "valor",
    topo: ARTISTA,
    explica: "As cinco melhores músicas do artista no Hot 100, para o catálogo grande não atropelar o hit.",
  },
  {
    id: "spotify-musica",
    rotulo: "Música Mais Ouvida do Spotify",
    chart: "SPOTIFY",
    tipo: "musica",
    medida: "valor",
    topo: OBRA,
    explica: "Streams somados no Spotify durante o ano.",
  },
  {
    id: "spotify-artista",
    rotulo: "Artista Mais Ouvido do Spotify",
    chart: "SPOTIFY",
    tipo: "artista",
    medida: "valor",
    topo: ARTISTA,
    explica: "Streams somados de tudo que o artista colocou no Spotify.",
  },
  {
    id: "apple-musica",
    rotulo: "Música Mais Ouvida do Apple Music",
    chart: "APPLE MUSIC",
    tipo: "musica",
    medida: "valor",
    topo: OBRA,
    explica: "Streams somados no Apple Music durante o ano.",
  },
  {
    id: "apple-artista",
    rotulo: "Artista Mais Ouvido do Apple Music",
    chart: "APPLE MUSIC",
    tipo: "artista",
    medida: "valor",
    topo: ARTISTA,
    explica: "Streams somados de tudo que o artista colocou no Apple Music.",
  },
  {
    id: "youtube-video",
    rotulo: "Vídeo Mais Visto do YouTube",
    chart: "YOUTUBE",
    tipo: "musica",
    medida: "valor",
    topo: OBRA,
    explica: "Views somadas no YouTube durante o ano.",
  },
  {
    id: "youtube-artista",
    rotulo: "Artista Mais Visto do YouTube",
    chart: "YOUTUBE",
    tipo: "artista",
    medida: "valor",
    topo: ARTISTA,
    explica: "Views somadas de todos os clipes do artista.",
  },
  {
    id: "digital-musica",
    rotulo: "Música Mais Vendida em Digital Sales",
    chart: "DIGITAL SALES",
    tipo: "musica",
    medida: "valor",
    topo: OBRA,
    explica: "Unidades vendidas no ano em Digital Sales.",
  },
  {
    id: "digital-artista",
    rotulo: "Artista Que Mais Vendeu em Digital Sales",
    chart: "DIGITAL SALES",
    tipo: "artista",
    medida: "valor",
    topo: ARTISTA,
    explica: "Unidades vendidas somadas de tudo que o artista lançou.",
  },
  {
    id: "album-do-ano",
    rotulo: "Álbum do Ano",
    chart: "BILLBOARD 200",
    tipo: "album",
    medida: "valor",
    topo: OBRA,
    explica: "Unidades equivalentes de álbum somadas no Billboard 200.",
  },
  {
    id: "album-artista",
    rotulo: "Artista Que Mais Vendeu Álbuns",
    chart: "BILLBOARD 200",
    tipo: "artista",
    medida: "valor",
    topo: ARTISTA,
    explica: "Unidades de álbum somadas de toda a discografia do artista no ano.",
  },
  // Presença: aqui o tamanho do catálogo e o tempo de casa são o mérito.
  {
    id: "albuns-distintos",
    rotulo: "Rainha do Billboard 200",
    chart: "BILLBOARD 200",
    tipo: "artista",
    medida: "presenca",
    presenca: "obras",
    topo: ARTISTA,
    explica: "Quantos álbuns diferentes o artista colocou no Billboard 200 ao longo do ano.",
  },
  {
    id: "albuns-permanencia",
    rotulo: "Maior Permanência em Álbuns",
    chart: "BILLBOARD 200",
    tipo: "artista",
    medida: "presenca",
    presenca: "semanas",
    topo: ARTISTA,
    explica: "Semanas somadas de todos os álbuns do artista no Billboard 200.",
  },
  {
    id: "hot-obras",
    rotulo: "Maior Catálogo do Hot 100",
    chart: CHART_DO_ANO,
    tipo: "artista",
    medida: "presenca",
    presenca: "obras",
    topo: ARTISTA,
    explica: "Quantas músicas diferentes o artista emplacou no Hot 100.",
  },
  {
    id: "hot-permanencia",
    rotulo: "Maior Permanência no Hot 100",
    chart: CHART_DO_ANO,
    tipo: "artista",
    medida: "presenca",
    presenca: "semanas",
    topo: ARTISTA,
    explica: "Semanas somadas de todas as músicas do artista no Hot 100.",
  },
];

export const categoriaPorId = (id: string): Categoria | undefined =>
  CATEGORIAS.find((c) => c.id === id);

/** Os seis gêneros musicais do cadastro, na ordem em que a cerimônia os chama. */
export const GENEROS = [
  "POP",
  "LATIN",
  "R&B",
  "DANCE/ELECTRONIC",
  "ALTERNATIVE/ROCK",
  "RAP/HIP-HOP",
] as const;

export const SEXOS: ReadonlyArray<{ recorte: string; rotulo: string; sexo: Sexo }> = [
  { recorte: "feminino", rotulo: "Feminino", sexo: "MULHER" },
  { recorte: "masculino", rotulo: "Masculino", sexo: "HOMEM" },
  { recorte: "banda", rotulo: "Banda", sexo: "BANDA" },
];

/**
 * Recortes que uma categoria recebe. Presença só sai no geral: "a artista com
 * mais álbuns entre as mulheres" é uma categoria que o dono não pediu, e cada
 * recorte a mais é um lote de escrita no D1.
 */
export function recortesDe(cat: Categoria): string[] {
  if (cat.medida === "presenca") return ["geral"];
  const r = ["geral", ...SEXOS.map((s) => s.recorte)];
  // Gênero musical só nas famílias de obra: o cadastro guarda um gênero por
  // artista, então "artista de POP do ano" sairia do cadastro, não do ano.
  if (cat.tipo !== "artista") r.push(...GENEROS.map((g) => `genero:${g}`));
  return r;
}

/** Rótulo de tela do recorte ("genero:R&B" → "R&B"). */
export function rotuloDoRecorte(recorte: string): string {
  if (recorte === "geral") return "Geral";
  const s = SEXOS.find((x) => x.recorte === recorte);
  if (s) return s.rotulo;
  return recorte.startsWith("genero:") ? recorte.slice(7) : recorte;
}
