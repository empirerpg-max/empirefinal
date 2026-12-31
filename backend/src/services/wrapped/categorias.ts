// Catálogo das categorias do Wrapped: o que cada uma mede, em que chart e com
// que rótulo. Vive separado da apuração porque a tela também precisa dos
// rótulos, e porque o id é contrato: uma vez gravado em `wrapped_resultado` e
// usado numa playlist, não muda mais.
import { CHART_DO_ANO, type ChartWrapped, type Medida, type Presenca, type Sexo } from "./apuracao";

/** O que a linha do resultado representa. */
export type TipoItem = "musica" | "album" | "artista";

export interface Categoria {
  /** Contrato: não renomear depois de apurado. */
  id: string;
  rotulo: string;
  chart: ChartWrapped;
  /** Na estreia e na melhor semana: os charts somados, quando é mais de um. */
  charts?: readonly ChartWrapped[];
  tipo: TipoItem;
  /** Posição no chart (o prêmio), volume absoluto (o recorde), presença, a primeira semana do single ou o maior salto. */
  medida: Medida | "presenca" | "estreia" | "semana" | "salto";
  presenca?: Presenca;
  /** Conta só as semanas de um semestre: 1 é o Lado A, 2 é o Lado B. */
  semestre?: 1 | 2;
  /** Conta só obra lançada no ano da edição (ver lancamentos.ts). */
  soLancamentos?: boolean;
  /** Conta só música com mais de um artista. */
  soParcerias?: boolean;
  /** Conta só quem nunca tinha aparecido nos charts antes do ano. */
  soEstreantes?: boolean;
  /** Conta só a semana em que a música foi nº 1 em todos os charts de música. */
  soNosCinco?: boolean;
  /** Uma das cinco que entraram depois das 49 (26 e 28/12). */
  extra?: true;
  /** Quantos colocados a categoria guarda. */
  topo: number;
  /** Uma linha sobre o que a categoria mede, para a tela e o roteiro. */
  explica: string;
}

const OBRA = 100;
const ARTISTA = 50;

/**
 * As 54 famílias, em sete grupos, cada uma medindo o que o nome dela promete.
 *
 * 1. **"do Ano"** (12): ordenadas por pontos de posição no chart. É o prêmio.
 *    A escala de volume de uma semana varia até 49 vezes ao longo do ano, e a
 *    concentração do chart, 14 — somar unidades premiaria quem estourou quando a
 *    régua era grande. A posição é a única medida comparável entre semanas, e é
 *    o critério que o dono já havia escolhido para o Hot 100. Ver
 *    `docs/wrapped/peso-da-semana.md`.
 * 2. **"Mais Ouvida/Vista/Vendida"** (5): ordenadas por volume absoluto. É o
 *    recorde, não o prêmio — e é onde o número grande deve brilhar (o
 *    *Hot Lens 70mm* e os seus 3,48 bilhões de streams; o *FOLLIA*, que a
 *    posição tira do pódio de álbuns porque vendeu muito em poucas semanas).
 *    Não existe para o Hot 100, cujo "valor" semanal varia 70 vezes.
 * 3. **Presença** (5): contagem de obras e de semanas, onde o tamanho do
 *    catálogo e o tempo de casa são o próprio mérito.
 * 4. **Estreia** (4): streams ou views do single na primeira semana dele, contada
 *    da semana em que virou single (ver singles.ts).
 * 5. **Melhor semana** (1): o maior volume que uma música fez numa semana só.
 * 6. **Por semestre** (22): dez das de cima, com a mesma conta, e a Melhor Semana, só no Lado A
 *    (janeiro a junho) ou no Lado B (julho a dezembro). As seis semanas de
 *    impulso recomeçam em cada lado, como recomeçam em cada ano. A estreia
 *    é do lado em que o single estreou: quem segue tocando não estreia de novo.
 * 7. **Extras** (5): Artista Revelação, Parceria do Ano, Maior Salto e Melhor Semana de um Álbum (pedido do
 *    dono em 26/12) e Os Cinco nº 1 (28/12). Ficam no fim da lista porque a ordem numera os vídeos.
 */
const PRINCIPAIS: ReadonlyArray<{
  chart: ChartWrapped;
  obra: { id: string; rotulo: string; tipo: TipoItem; explica: string };
  artista: { id: string; rotulo: string; explica: string };
}> = [
  {
    chart: CHART_DO_ANO,
    obra: {
      id: "musica-do-ano",
      rotulo: "Música do Ano",
      tipo: "musica",
      explica:
        "A corrida da música no Hot 100: cada semana vale pela posição, com impulso nas primeiras seis aparições.",
    },
    artista: {
      id: "artista-do-ano",
      rotulo: "Artista do Ano",
      explica: "As cinco melhores músicas do artista no Hot 100, para o catálogo grande não atropelar o hit.",
    },
  },
  {
    chart: "SPOTIFY",
    obra: {
      id: "spotify-musica",
      rotulo: "Música do Spotify no Ano",
      tipo: "musica",
      explica: "A corrida da música no chart do Spotify, semana a semana, pela posição que ela ocupou.",
    },
    artista: {
      id: "spotify-artista",
      rotulo: "Artista do Spotify no Ano",
      explica: "As cinco melhores corridas do artista no chart do Spotify.",
    },
  },
  {
    chart: "APPLE MUSIC",
    obra: {
      id: "apple-musica",
      rotulo: "Música do Apple Music no Ano",
      tipo: "musica",
      explica: "A corrida da música no chart do Apple Music, semana a semana, pela posição que ela ocupou.",
    },
    artista: {
      id: "apple-artista",
      rotulo: "Artista do Apple Music no Ano",
      explica: "As cinco melhores corridas do artista no chart do Apple Music.",
    },
  },
  {
    chart: "YOUTUBE",
    obra: {
      id: "youtube-video",
      rotulo: "Vídeo do Ano",
      tipo: "musica",
      explica: "A corrida do clipe no chart do YouTube, semana a semana, pela posição que ele ocupou.",
    },
    artista: {
      id: "youtube-artista",
      rotulo: "Artista do YouTube no Ano",
      explica: "As cinco melhores corridas do artista no chart do YouTube.",
    },
  },
  {
    chart: "DIGITAL SALES",
    obra: {
      id: "digital-musica",
      rotulo: "Música de Digital Sales no Ano",
      tipo: "musica",
      explica: "A corrida da música no chart de Digital Sales, semana a semana, pela posição que ela ocupou.",
    },
    artista: {
      id: "digital-artista",
      rotulo: "Artista de Digital Sales no Ano",
      explica: "As cinco melhores corridas do artista no chart de Digital Sales.",
    },
  },
  {
    chart: "BILLBOARD 200",
    obra: {
      id: "album-do-ano",
      rotulo: "Álbum do Ano",
      tipo: "album",
      explica: "A corrida do álbum no Billboard 200, semana a semana, pela posição que ele ocupou.",
    },
    artista: {
      id: "album-artista",
      rotulo: "Artista de Álbuns do Ano",
      explica: "As cinco melhores corridas de álbum do artista no Billboard 200.",
    },
  },
];

/** Volume absoluto: o recorde do ano, onde o número grande aparece. */
const VOLUME: ReadonlyArray<{
  id: string;
  rotulo: string;
  chart: ChartWrapped;
  tipo: TipoItem;
  explica: string;
}> = [
  {
    id: "spotify-volume",
    rotulo: "Música Mais Ouvida do Spotify",
    chart: "SPOTIFY",
    tipo: "musica",
    explica: "Streams somados no Spotify ao longo do ano, em número absoluto.",
  },
  {
    id: "apple-volume",
    rotulo: "Música Mais Ouvida do Apple Music",
    chart: "APPLE MUSIC",
    tipo: "musica",
    explica: "Streams somados no Apple Music ao longo do ano, em número absoluto.",
  },
  {
    id: "youtube-volume",
    rotulo: "Vídeo Mais Visto do YouTube",
    chart: "YOUTUBE",
    tipo: "musica",
    explica: "Views somadas no YouTube ao longo do ano, em número absoluto.",
  },
  {
    id: "digital-volume",
    rotulo: "Música Mais Vendida em Digital Sales",
    chart: "DIGITAL SALES",
    tipo: "musica",
    explica: "Unidades vendidas em Digital Sales ao longo do ano, em número absoluto.",
  },
  {
    id: "album-volume",
    rotulo: "Álbum Mais Vendido",
    chart: "BILLBOARD 200",
    tipo: "album",
    // Com o ano escrito: álbum lançado antes tem total de vendas maior que este (pedido do dono, 25/12). Trocar em 2027.
    explica: "Unidades equivalentes de álbum somadas no Billboard 200 ao longo de 2026.",
  },
];

/** As onze de cada semestre. Lado A e Lado B são do dono (25/12); quem explica a conta é a frase. */
const POR_SEMESTRE: ReadonlyArray<Pick<Categoria, "id" | "rotulo" | "chart" | "charts" | "tipo" | "medida" | "topo"> & { explica: (quando: string) => string }> = [
  { id: "musica", rotulo: "Hino", chart: CHART_DO_ANO, tipo: "musica", medida: "posicao", topo: OBRA, explica: (q) => `A música do semestre no Hot 100: pontos pela posição em cada semana, de ${q}.` },
  { id: "artista", rotulo: "Icon", chart: CHART_DO_ANO, tipo: "artista", medida: "posicao", topo: ARTISTA, explica: (q) => `O artista do semestre: as cinco melhores músicas dele no Hot 100, de ${q}.` },
  { id: "album", rotulo: "No Repeat", chart: "BILLBOARD 200", tipo: "album", medida: "posicao", topo: OBRA, explica: (q) => `O álbum do semestre no Billboard 200: pontos pela posição em cada semana, de ${q}.` },
  { id: "video", rotulo: "Parou Tudo", chart: "YOUTUBE", tipo: "musica", medida: "posicao", topo: OBRA, explica: (q) => `O clipe do semestre no YouTube: pontos pela posição em cada semana, de ${q}.` },
  { id: "spotify", rotulo: "Chiclete", chart: "SPOTIFY", tipo: "musica", medida: "volume", topo: OBRA, explica: (q) => `A mais ouvida do semestre: streams somados no Spotify, de ${q}.` },
  { id: "apple", rotulo: "Crush", chart: "APPLE MUSIC", tipo: "musica", medida: "posicao", topo: OBRA, explica: (q) => `A música do semestre no Apple Music: pontos pela posição em cada semana, de ${q}.` },
  { id: "spotify-estreia", rotulo: "Estouro no Spotify", chart: "SPOTIFY", tipo: "musica", medida: "estreia", topo: OBRA, explica: (q) => `A melhor primeira semana de um single no Spotify, entre os que estrearam de ${q}.` },
  { id: "apple-estreia", rotulo: "Estouro no Apple Music", chart: "APPLE MUSIC", tipo: "musica", medida: "estreia", topo: OBRA, explica: (q) => `A melhor primeira semana de um single no Apple Music, entre os que estrearam de ${q}.` },
  { id: "youtube-estreia", rotulo: "Estouro no YouTube", chart: "YOUTUBE", tipo: "musica", medida: "estreia", topo: OBRA, explica: (q) => `A melhor primeira semana de um clipe de single no YouTube, entre os que estrearam de ${q}.` },
  { id: "streaming-estreia", rotulo: "Estouro Geral", chart: "SPOTIFY", charts: ["SPOTIFY", "APPLE MUSIC"], tipo: "musica", medida: "estreia", topo: OBRA, explica: (q) => `A melhor primeira semana de um single, com Spotify e Apple Music somados, de ${q}.` },
  { id: "melhor-semana", rotulo: "Melhor Semana", chart: "SPOTIFY", charts: ["SPOTIFY", "APPLE MUSIC"], tipo: "musica", medida: "semana", topo: OBRA, explica: (q) => `A maior semana de streams de uma música, com Spotify e Apple Music somados, de ${q}.` },
];

export const CATEGORIAS: readonly Categoria[] = [
  ...PRINCIPAIS.flatMap((p): Categoria[] => [
    { ...p.obra, chart: p.chart, medida: "posicao", topo: OBRA },
    { ...p.artista, chart: p.chart, tipo: "artista", medida: "posicao", topo: ARTISTA },
  ]),
  ...VOLUME.map((v): Categoria => ({ ...v, medida: "volume", topo: OBRA })),
  // Presença: aqui o tamanho do catálogo e o tempo de casa são o mérito.
  {
    id: "albuns-distintos",
    rotulo: "Maior Catálogo do Billboard 200",
    chart: "BILLBOARD 200",
    tipo: "artista",
    medida: "presenca",
    presenca: "obras",
    topo: ARTISTA,
    explica: "Quantos álbuns diferentes, novos e antigos, o artista colocou no Billboard 200 ao longo do ano.",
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
  // No fim da lista: a ordem numera os vídeos da cerimônia.
  {
    id: "albuns-lancados",
    rotulo: "Rainha do Billboard 200",
    chart: "BILLBOARD 200",
    tipo: "artista",
    medida: "presenca",
    presenca: "obras",
    soLancamentos: true,
    topo: ARTISTA,
    explica: "Quantos álbuns lançados em 2026 o artista colocou no Billboard 200.",
  },
  {
    id: "spotify-estreia",
    rotulo: "Melhor Estreia no Spotify",
    chart: "SPOTIFY",
    tipo: "musica",
    medida: "estreia",
    topo: OBRA,
    explica: "Streams do single na primeira semana dele no Spotify, contada de quando a música virou single.",
  },
  {
    id: "apple-estreia",
    rotulo: "Melhor Estreia no Apple Music",
    chart: "APPLE MUSIC",
    tipo: "musica",
    medida: "estreia",
    topo: OBRA,
    explica: "Streams do single na primeira semana dele no Apple Music, contada de quando a música virou single.",
  },
  {
    id: "youtube-estreia",
    rotulo: "Melhor Estreia no YouTube",
    chart: "YOUTUBE",
    tipo: "musica",
    medida: "estreia",
    topo: OBRA,
    explica: "Views do clipe do single na primeira semana dele no chart do YouTube.",
  },
  {
    id: "streaming-estreia",
    rotulo: "Melhor Estreia em Streaming",
    chart: "SPOTIFY",
    charts: ["SPOTIFY", "APPLE MUSIC"],
    tipo: "musica",
    medida: "estreia",
    topo: OBRA,
    explica: "Streams do single na primeira semana dele, com Spotify e Apple Music somados.",
  },
  {
    id: "semana-do-ano",
    rotulo: "Melhor Semana do Ano",
    chart: "SPOTIFY",
    charts: ["SPOTIFY", "APPLE MUSIC"],
    tipo: "musica",
    medida: "semana",
    topo: OBRA,
    explica: "A maior semana de streams de uma música em 2026, com Spotify e Apple Music somados.",
  },
  ...([1, 2] as const).flatMap((semestre) =>
    POR_SEMESTRE.map((c): Categoria => ({
      ...c,
      id: `lado-${semestre === 1 ? "a" : "b"}-${c.id}`,
      rotulo: `${c.rotulo} do Lado ${semestre === 1 ? "A" : "B"}`,
      semestre,
      explica: c.explica(semestre === 1 ? "janeiro a junho" : "julho a dezembro"),
    })),
  ),
  {
    id: "artista-revelacao",
    rotulo: "Artista Revelação",
    chart: CHART_DO_ANO,
    tipo: "artista",
    medida: "posicao",
    soEstreantes: true,
    extra: true,
    topo: ARTISTA,
    explica: "As cinco melhores músicas no Hot 100 de quem nunca tinha aparecido nos charts antes de 2026.",
  },
  {
    id: "parceria-do-ano",
    rotulo: "Parceria do Ano",
    chart: CHART_DO_ANO,
    tipo: "musica",
    medida: "posicao",
    soParcerias: true,
    extra: true,
    topo: OBRA,
    explica: "A corrida no Hot 100 das músicas com mais de um artista: pontos pela posição em cada semana.",
  },
  {
    id: "maior-salto",
    rotulo: "Maior Salto",
    chart: CHART_DO_ANO,
    tipo: "musica",
    medida: "salto",
    extra: true,
    topo: OBRA,
    explica: "Quantas posições a música subiu no Hot 100 de uma semana para a outra.",
  },
  {
    id: "album-semana",
    rotulo: "Melhor Semana de um Álbum",
    chart: "BILLBOARD 200",
    tipo: "album",
    medida: "semana",
    extra: true,
    topo: OBRA,
    explica: "A maior semana de vendas de um álbum no Billboard 200 em 2026.",
  },
  {
    id: "cinco-numero-1",
    rotulo: "Os Cinco nº 1",
    chart: "SPOTIFY",
    charts: ["SPOTIFY", "APPLE MUSIC"],
    tipo: "musica",
    medida: "semana",
    soNosCinco: true,
    extra: true,
    topo: OBRA,
    explica: "Nº 1 no Hot 100, Spotify, Apple Music, YouTube e Digital Sales na mesma semana. Vence a de mais streams.",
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
  // Os Cinco nº 1 é um clube de poucas músicas: por gênero sobraria uma em cada.
  if (cat.medida === "presenca" || cat.soNosCinco) return ["geral"];
  // Parceria tem mais de um artista, e o recorte olharia só o primeiro nome.
  const r = ["geral", ...(cat.soParcerias ? [] : SEXOS.map((s) => s.recorte))];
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
