// O que o "Ver como" conta além das categorias: a primeira música do ano, os
// álbuns, o maior mês, as parcerias, o vizinho de chart e os outros anos.
//
// Vem das 33 telas de referência do dono (docs/wrapped/wrapped-referencia-motion.md).
// Nada aqui é prêmio: é a história do artista, tirada das mesmas obras.
import { chaveMusica, creditosDoTitulo, semAcentoMaiusculo } from "../chartsD1/artistas";
import { consultar } from "../chartsD1/repo";
import type { D1DatabaseLike } from "../catalogoDbService";
import { BANIDOS, CHART_DO_ANO, ehLinhaDeTeste, membrosDaDupla, nomeDaObra, principais, unificarGrafia, type LinhaAno, type Obra } from "./apuracao";
import type { LinhaGravada } from "./edicao";

/** Uma música num chart de um ano que já passou, com o ano dela somado. */
export interface LinhaAnterior {
  ano: string;
  chart: string;
  titulo: string;
  melhor: number;
  soma: number;
}

export interface Historia {
  primeira: { titulo: string; capa: string; quando: string; posicao: number } | null;
  mes: { mes: number; valor: number; titulo: string } | null;
  parcerias: Array<{ nome: string; musicas: number; titulo: string; capa: string; foto?: string | null }>;
  /** Músicas com mais alguém, cada uma contada uma vez (somar `parcerias` contaria duas vezes a de três artistas). */
  divididas: number;
  vizinho: { rotulo: string; pos: number; valor: number; meu: number; foto?: string | null } | null;
  /** Do mais novo para o mais antigo; vazio para quem estreou nos charts neste ano. */
  anos: Array<{ ano: string; titulo: string; capa: string; valor: number; melhor: number | null }>;
  /** O primeiro ano nos charts, mesmo quando ele não cabe em `anos`. */
  desde: string | null;
}

type CapaDe = (titulo: string) => string;

/** Quem está na música: quem assina, dupla aberta nos membros, e os convidados. */
export function elenco(titulo: string, cadastrados: ReadonlySet<string>): string[] {
  const nomes = principais(titulo, cadastrados).flatMap((d) => {
    const membros = membrosDaDupla(d, cadastrados);
    return membros.length ? membros : [d];
  });
  const vistos = new Map<string, string>();
  // "(with Louise)" é participação como "(feat. Louise)"; "feat. Helenna (Remix)" é só a Helenna.
  const comFeat = titulo.replace(/\((?:[^()]*\s)?with\s+([^()]+)\)/i, "(feat. $1)");
  const participacoes = creditosDoTitulo(comFeat).participacoes.map((n) => unificarGrafia(n.replace(/\s*[([].*$/, "")));
  for (const n of [...nomes, ...participacoes]) {
    const chave = semAcentoMaiusculo(n);
    if (chave && !BANIDOS.has(chave) && !vistos.has(chave)) vistos.set(chave, n);
  }
  return [...vistos.values()];
}

const memoParcerias = new WeakMap<object, LinhaAno[]>();

/** Só as linhas de música com mais de um artista. Sempre a mesma lista: a memória das obras é por lista. */
export function soParcerias(linhas: readonly LinhaAno[], cadastrados: ReadonlySet<string>): LinhaAno[] {
  let saida = memoParcerias.get(linhas);
  if (!saida) {
    const lidos = new Map<string, boolean>();
    saida = linhas.filter((l) => {
      let r = lidos.get(l.titulo);
      if (r === undefined) lidos.set(l.titulo, (r = elenco(nomeDaObra(l.titulo), cadastrados).length > 1));
      return r;
    });
    memoParcerias.set(linhas, saida);
  }
  return saida;
}

/** Quem já tinha aparecido nos charts antes do ano da edição, assinando ou como membro de dupla. */
export const veteranos = (anteriores: readonly LinhaAnterior[], cadastrados: ReadonlySet<string>): Set<string> =>
  new Set(outrosAnos(anteriores, cadastrados, () => "").keys());

const doMesmoAto = (a: string, b: string): boolean => {
  const partes = (n: string) => new Set(n.split(/\s+(?:&|X)\s+/));
  const [x, y] = [partes(a), partes(b)];
  return [...x].some((n) => y.has(n));
};

/** O artista de lugar vizinho com a menor diferença de pontos no Artista do Ano. */
function vizinhos(resultado: readonly LinhaGravada[]): Map<string, Historia["vizinho"]> {
  const lista = resultado.filter((r) => r.categoria === "artista-do-ano" && r.recorte === "geral").sort((a, b) => a.pos - b.pos);
  return new Map(
    lista.map((eu, i) => {
      const [perto] = [lista[i - 1], lista[i + 1]]
        .filter((v): v is LinhaGravada => !!v && !doMesmoAto(eu.chave, v.chave))
        .sort((a, b) => Math.abs(a.valor - eu.valor) - Math.abs(b.valor - eu.valor));
      return [eu.chave, perto ? { rotulo: perto.rotulo, pos: perto.pos, valor: perto.valor, meu: eu.valor } : null];
    }),
  );
}

/** A música mais ouvida de cada artista em cada ano anterior. */
function outrosAnos(anteriores: readonly LinhaAnterior[], cadastrados: ReadonlySet<string>, capaDe: CapaDe): Map<string, Historia["anos"]> {
  const obras = new Map<string, { ano: string; titulo: string; valor: number; melhor: number | null }>();
  for (const l of anteriores) {
    if (ehLinhaDeTeste(l.titulo)) continue;
    const id = `${l.ano}|${chaveMusica(l.titulo)}`;
    const o = obras.get(id) ?? { ano: l.ano, titulo: l.titulo, valor: 0, melhor: null };
    if (l.chart === CHART_DO_ANO) o.melhor = Math.min(o.melhor ?? Infinity, l.melhor);
    else o.valor += l.soma;
    obras.set(id, o);
  }
  const porArtista = new Map<string, Map<string, { ano: string; titulo: string; valor: number; melhor: number | null }>>();
  for (const o of obras.values()) {
    for (const nome of principais(o.titulo, cadastrados).flatMap((d) => [d, ...membrosDaDupla(d, cadastrados)])) {
      const chave = semAcentoMaiusculo(nome);
      const anos = porArtista.get(chave) ?? new Map();
      porArtista.set(chave, anos);
      const atual = anos.get(o.ano);
      if (!atual || o.valor > atual.valor || (o.valor === atual.valor && (o.melhor ?? 999) < (atual.melhor ?? 999))) anos.set(o.ano, o);
    }
  }
  return new Map(
    [...porArtista].map(([chave, anos]) => [
      chave,
      [...anos.values()].sort((a, b) => b.ano.localeCompare(a.ano)).map((o) => ({ ...o, capa: capaDe(o.titulo) })),
    ]),
  );
}

export function contadorDeHistorias(p: {
  /** As obras de cada chart de música, sem álbum. */
  musicas: readonly Obra[];
  resultado: readonly LinhaGravada[];
  cadastrados: ReadonlySet<string>;
  capaDe: CapaDe;
  anteriores: readonly LinhaAnterior[];
}): (chave: string, noHot: readonly Obra[], noSpotify: readonly Obra[]) => Historia {
  const vizinho = vizinhos(p.resultado);
  const anos = outrosAnos(p.anteriores, p.cadastrados, p.capaDe);
  // A mesma música está em até cinco charts: conta uma vez, com a maior soma dela.
  const unicas = new Map<string, Obra>();
  for (const o of p.musicas) if (o.soma >= (unicas.get(o.chave)?.soma ?? -1)) unicas.set(o.chave, o);
  const juntos = new Map<string, Map<string, { nome: string; obras: Obra[] }>>();
  for (const o of unicas.values()) {
    const nomes = elenco(o.titulo, p.cadastrados);
    for (const eu of nomes) {
      const meus = juntos.get(semAcentoMaiusculo(eu)) ?? new Map<string, { nome: string; obras: Obra[] }>();
      juntos.set(semAcentoMaiusculo(eu), meus);
      for (const outro of nomes) {
        if (outro === eu) continue;
        const c = meus.get(semAcentoMaiusculo(outro)) ?? { nome: outro, obras: [] };
        c.obras.push(o);
        meus.set(semAcentoMaiusculo(outro), c);
      }
    }
  }
  return (chave, noHot, noSpotify) => {
    const meus = [...(juntos.get(chave)?.values() ?? [])];
    const antes = anos.get(chave) ?? [];
    const [primeira] = noHot
      .map((o) => ({ titulo: o.titulo, ordem: o.corrida[0]!.ordem, posicao: o.corrida[0]!.pos }))
      .sort((a, b) => a.ordem.localeCompare(b.ordem) || a.posicao - b.posicao);
    const meses = new Map<number, { valor: number; obras: Map<string, number> }>();
    for (const o of noSpotify)
      for (const c of o.corrida) {
        const m = Number(c.ordem.slice(5, 7));
        const x = meses.get(m) ?? { valor: 0, obras: new Map<string, number>() };
        x.valor += c.valor;
        x.obras.set(o.titulo, (x.obras.get(o.titulo) ?? 0) + c.valor);
        meses.set(m, x);
      }
    const [mes] = [...meses].sort((a, b) => b[1].valor - a[1].valor);
    return {
      primeira: primeira
        ? { titulo: primeira.titulo, capa: p.capaDe(primeira.titulo), quando: `${primeira.ordem.slice(8)}/${primeira.ordem.slice(5, 7)}`, posicao: primeira.posicao }
        : null,
      mes: mes && mes[1].valor > 0 ? { mes: mes[0], valor: mes[1].valor, titulo: [...mes[1].obras].sort((a, b) => b[1] - a[1])[0]![0] } : null,
      divididas: new Set(meus.flatMap((c) => c.obras.map((o) => o.chave))).size,
      parcerias: meus
        .map((c) => ({ nome: c.nome, musicas: c.obras.length, maior: [...c.obras].sort((a, b) => b.soma - a.soma)[0]! }))
        .sort((a, b) => b.musicas - a.musicas || b.maior.soma - a.maior.soma)
        .slice(0, 5)
        .map(({ nome, musicas, maior }) => ({ nome, musicas, titulo: maior.titulo, capa: p.capaDe(maior.titulo) })),
      vizinho: vizinho.get(chave) ?? null,
      anos: antes.slice(0, 5),
      desde: antes.at(-1)?.ano ?? null,
    };
  };
}

/** Uma linha por música, ano e chart: são 4,5 mil, e não as 45 mil do histórico. */
export function carregarAnteriores(db: D1DatabaseLike, ano: number): Promise<LinhaAnterior[]> {
  return consultar<LinhaAnterior>(
    db,
    `SELECT substr(data, 1, 4) AS ano, chart, titulo, MIN(pos) AS melhor, SUM(valor) AS soma
       FROM chart_semana
      WHERE chart IN (?, ?) AND data < ?
      GROUP BY 1, 2, 3`,
    CHART_DO_ANO,
    "SPOTIFY",
    String(ano),
  );
}
