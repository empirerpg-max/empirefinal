// O Wrapped de cada artista: o ano dele nas mesmas categorias da premiação.
//
// Sai da mesma apuração e das mesmas obras. Se o individual tivesse conta
// própria, um dia o artista leria "3º lugar" aqui e veria outro na premiação.
import { semAcentoMaiusculo } from "../chartsD1/artistas";
import {
  CHART_DO_ANO,
  CHARTS_VOLUME,
  membrosDaDupla,
  obrasDoChart,
  type ChartWrapped,
  type LinhaAno,
  type Obra,
  unificarGrafia,
} from "./apuracao";
import { CATEGORIAS, SEXOS, type Categoria } from "./categorias";
import { pontosDaCorrida } from "./criterio";
import type { LinhaGravada } from "./edicao";

export interface ObraDoAno {
  titulo: string;
  valor: number;
  /** Lugar geral na categoria; null quando ficou fora do top guardado. */
  pos: number | null;
  semanas: number;
  /** Melhor posição que alcançou no chart. */
  melhor: number;
  capa: string;
}

export interface MaiorObra extends ObraDoAno {
  categoria: string;
  medida: Categoria["medida"];
}

export interface Colocacao {
  categoria: string;
  rotulo: string;
  medida: Categoria["medida"];
  /** Lugar geral; null para quem só aparece no recorte. */
  pos: number | null;
  valor: number;
  /** O lugar entre os seus: Feminino, Masculino ou Banda. */
  recorte: { rotulo: string; pos: number } | null;
}

export interface AnoDoArtista {
  chave: string;
  rotulo: string;
  /** As cinco maiores no Hot 100. */
  top: ObraDoAno[];
  /** A melhor obra dele em cada categoria de música, clipe e álbum. */
  maiores: MaiorObra[];
  /** Onde ele ficou nas categorias de artista. */
  colocacoes: Colocacao[];
  /** Streams, vendas e views do ano, por chart. */
  totais: Partial<Record<ChartWrapped, number>>;
  hot: { musicas: number; semanas: number; top10: number; numero1: number; melhor: number } | null;
}

/** Os créditos da obra: quem assina e, se for dupla cadastrada, os membros. */
function creditos(o: Obra, cadastrados: ReadonlySet<string>): string[] {
  return [...new Set(o.donos.flatMap((d) => [d, ...membrosDaDupla(d, cadastrados)]))];
}

const melhorDe = (o: Obra) => Math.min(...o.corrida.map((c) => c.pos));

export function anosDosArtistas(
  linhas: readonly LinhaAno[],
  resultado: readonly LinhaGravada[],
  cadastrados: ReadonlySet<string>,
  capaDe: (tipo: "musica" | "album", titulo: string) => string,
): AnoDoArtista[] {
  const lugar = new Map(resultado.map((r) => [`${r.categoria}|${r.recorte}|${r.chave}`, r]));
  const deCadaUm = new Map<string, { rotulo: string; charts: Map<ChartWrapped, Obra[]> }>();
  for (const chart of [CHART_DO_ANO, ...CHARTS_VOLUME] as ChartWrapped[]) {
    for (const o of obrasDoChart(linhas, chart, cadastrados).values()) {
      for (const nome of creditos(o, cadastrados)) {
        const chave = semAcentoMaiusculo(nome);
        const a = deCadaUm.get(chave) ?? { rotulo: nome, charts: new Map<ChartWrapped, Obra[]>() };
        deCadaUm.set(chave, a);
        a.charts.set(chart, [...(a.charts.get(chart) ?? []), o]);
      }
    }
  }

  const descrever = (o: Obra, cat: Categoria): ObraDoAno => ({
    titulo: o.titulo,
    valor: cat.medida === "volume" ? o.soma : pontosDaCorrida(o.corrida.map((c) => c.pos)).pontos,
    pos: lugar.get(`${cat.id}|geral|${o.chave}`)?.pos ?? null,
    semanas: o.corrida.length,
    melhor: melhorDe(o),
    capa: capaDe(cat.tipo === "album" ? "album" : "musica", o.titulo),
  });
  /** Da maior para a menor; no empate vale o lugar que a premiação deu. */
  const ordenadas = (obras: readonly Obra[], cat: Categoria): ObraDoAno[] =>
    obras
      .map((o) => descrever(o, cat))
      .filter((o) => o.valor > 0)
      .sort((a, b) => b.valor - a.valor || (a.pos ?? Infinity) - (b.pos ?? Infinity) || a.melhor - b.melhor);

  // Aqui entra o ano inteiro de cada obra: nem uma semana só, nem o semestre.
  const doAnoTodo = CATEGORIAS.filter((c) => c.medida !== "estreia" && c.medida !== "semana" && !c.semestre);
  const deObra = doAnoTodo.filter((c) => c.tipo !== "artista");
  const deArtista = doAnoTodo.filter((c) => c.tipo === "artista");
  const doAno = CATEGORIAS.find((c) => c.id === "musica-do-ano")!;

  return [...deCadaUm].map(([chave, { rotulo, charts }]) => {
    const hot = charts.get(CHART_DO_ANO) ?? [];
    const posicoes = hot.flatMap((o) => o.corrida.map((c) => c.pos));
    return {
      chave,
      rotulo,
      top: ordenadas(hot, doAno).slice(0, 5),
      maiores: deObra.flatMap((cat) => {
        const [primeira] = ordenadas(charts.get(cat.chart) ?? [], cat);
        return primeira ? [{ categoria: cat.id, medida: cat.medida, ...primeira }] : [];
      }),
      colocacoes: deArtista.flatMap((cat) => {
        const geral = lugar.get(`${cat.id}|geral|${chave}`);
        const sexo = SEXOS.map((s) => ({ s, r: lugar.get(`${cat.id}|${s.recorte}|${chave}`) })).find((x) => x.r);
        const base = geral ?? sexo?.r;
        if (!base) return [];
        return [
          {
            categoria: cat.id,
            rotulo: cat.rotulo,
            medida: cat.medida,
            pos: geral?.pos ?? null,
            valor: base.valor,
            recorte: sexo?.r ? { rotulo: sexo.s.rotulo, pos: sexo.r.pos } : null,
          },
        ];
      }),
      totais: Object.fromEntries(
        CHARTS_VOLUME.flatMap((c) => {
          const soma = (charts.get(c) ?? []).reduce((s, o) => s + o.soma, 0);
          return soma > 0 ? [[c, soma]] : [];
        }),
      ),
      hot: hot.length
        ? {
            musicas: hot.length,
            semanas: posicoes.length,
            top10: posicoes.filter((p) => p <= 10).length,
            numero1: posicoes.filter((p) => p === 1).length,
            melhor: Math.min(...posicoes),
          }
        : null,
    };
  });
}

/** O nome do cadastro na chave da apuração, que junta as grafias antigas. */
export const chaveDoArtista = (nome: string): string => semAcentoMaiusculo(unificarGrafia(nome));

/** Antes da liberação, só a administração; depois, cada jogador vê os seus. */
export function podeVerArtista(p: {
  admin: boolean;
  liberada: boolean;
  meus: readonly string[];
  chave: string;
}): boolean {
  return p.admin || (p.liberada && p.meus.some((m) => chaveDoArtista(m) === p.chave));
}
