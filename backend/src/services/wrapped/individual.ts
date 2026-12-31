// O Wrapped de cada artista: o ano dele nas mesmas categorias da premiação.
//
// Sai da mesma apuração e das mesmas obras. Se o individual tivesse conta
// própria, um dia o artista leria "3º lugar" aqui e veria outro na premiação.
import { semAcentoMaiusculo } from "../chartsD1/artistas";
import {
  CHART_DO_ANO,
  CHARTS_VOLUME,
  ladosDoAno,
  membrosDaDupla,
  obrasDoChart,
  rankingDeEstreias,
  rankingDeSemanas,
  type ChartWrapped,
  type LinhaAno,
  type Obra,
  unificarGrafia,
} from "./apuracao";
import { CATEGORIAS, SEXOS, type Categoria } from "./categorias";
import { contadorDeHistorias, type Historia, type LinhaAnterior } from "./historia";
import { pontosDaCorrida } from "./criterio";
import type { LinhaGravada } from "./edicao";
import { estreiasDoAno } from "./singles";

export interface ObraDoAno {
  titulo: string;
  valor: number;
  /** Lugar geral na categoria; null quando ficou fora do top guardado. */
  pos: number | null;
  semanas: number;
  /** Melhor posição que alcançou no chart. */
  melhor: number;
  capa: string;
  /** Na estreia e na melhor semana: a semana de que se fala, dd/mm. */
  quando?: string;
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

export interface AnoDoArtista extends Historia {
  chave: string;
  rotulo: string;
  /** As cinco maiores no Hot 100. */
  top: ObraDoAno[];
  /** Os cinco álbuns mais vendidos. */
  albuns: ObraDoAno[];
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
  anteriores: readonly LinhaAnterior[] = [],
): AnoDoArtista[] {
  const lugar = new Map(resultado.map((r) => [`${r.categoria}|${r.recorte}|${r.chave}`, r]));
  const dosArtistas = (obras: Iterable<Obra>): Map<string, { rotulo: string; obras: Obra[] }> => {
    const m = new Map<string, { rotulo: string; obras: Obra[] }>();
    for (const o of obras) {
      for (const nome of creditos(o, cadastrados)) {
        const chave = semAcentoMaiusculo(nome);
        const a = m.get(chave) ?? { rotulo: nome, obras: [] };
        a.obras.push(o);
        m.set(chave, a);
      }
    }
    return m;
  };
  const CHARTS = [CHART_DO_ANO, ...CHARTS_VOLUME] as ChartWrapped[];
  const agrupar = (l: readonly LinhaAno[]) => new Map(CHARTS.map((c) => [c, dosArtistas(obrasDoChart(l, c, cadastrados).values())]));
  const doAnoTodo = agrupar(linhas);
  const lados = ladosDoAno(linhas);
  const porLado = { 1: agrupar(lados[1]), 2: agrupar(lados[2]) };
  const deCadaUm = new Map<string, string>();
  for (const c of CHARTS) for (const [chave, { rotulo }] of doAnoTodo.get(c)!) if (!deCadaUm.has(chave)) deCadaUm.set(chave, rotulo);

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

  // As extras de obra ficam de fora: o "minha maior" de cada tela já conta a mesma história.
  const deObra = CATEGORIAS.filter((c) => c.tipo !== "artista" && !c.extra);
  const deArtista = CATEGORIAS.filter((c) => c.tipo === "artista");
  const doAno = CATEGORIAS.find((c) => c.id === "musica-do-ano")!;
  const vendas = CATEGORIAS.find((c) => c.id === "album-volume")!;
  const historiaDe = contadorDeHistorias({
    musicas: CHARTS.filter((c) => c !== "BILLBOARD 200").flatMap((c) => [...obrasDoChart(linhas, c, cadastrados).values()]),
    resultado,
    cadastrados,
    capaDe: (titulo) => capaDe("musica", titulo),
    anteriores,
  });

  /** Estreia e melhor semana: a primeira obra de cada artista no mesmo ranking da premiação, sem o corte do top 100. */
  const primeiras = new Map<string, Map<string, ObraDoAno>>();
  for (const cat of deObra.filter((c) => c.medida === "estreia" || c.medida === "semana")) {
    const charts = cat.charts ?? [cat.chart];
    const dela = cat.semestre && cat.medida === "semana" ? lados[cat.semestre] : linhas;
    const ranking =
      cat.medida === "semana"
        ? rankingDeSemanas(dela, charts, cadastrados, new Map(), {}, Infinity)
        : rankingDeEstreias(dela, charts, cadastrados, new Map(), estreiasDoAno(linhas[0]?.data.slice(-4) ?? ""), {}, cat.semestre, Infinity);
    const m = new Map<string, ObraDoAno>();
    for (const c of ranking) {
      const o = charts.map((ch) => obrasDoChart(dela, ch, cadastrados).get(c.chave)).find((x) => x)!;
      for (const nome of creditos(o, cadastrados)) {
        const chave = semAcentoMaiusculo(nome);
        // A nota da conta termina sempre na semana: "…, semana de 11/02".
        if (!m.has(chave) && c.valor > 0) m.set(chave, { ...descrever(o, cat), titulo: c.rotulo, valor: c.valor, quando: c.detalhe!.slice(-5) });
      }
    }
    primeiras.set(cat.id, m);
  }

  return [...deCadaUm].map(([chave, rotulo]) => {
    const obras = (cat: Pick<Categoria, "chart" | "semestre">) =>
      (cat.semestre ? porLado[cat.semestre] : doAnoTodo).get(cat.chart)!.get(chave)?.obras ?? [];
    const hot = obras({ chart: CHART_DO_ANO });
    const posicoes = hot.flatMap((o) => o.corrida.map((c) => c.pos));
    return {
      chave,
      rotulo,
      ...historiaDe(chave, hot, obras({ chart: "SPOTIFY" })),
      top: ordenadas(hot, doAno).slice(0, 5),
      albuns: ordenadas(obras(vendas), vendas).slice(0, 5),
      maiores: deObra.flatMap((cat) => {
        const primeira = primeiras.get(cat.id)?.get(chave) ?? (primeiras.has(cat.id) ? undefined : ordenadas(obras(cat), cat)[0]);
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
          const soma = obras({ chart: c }).reduce((s, o) => s + o.soma, 0);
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
