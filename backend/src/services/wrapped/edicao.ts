// Edição anual do Wrapped: lê o ano inteiro de charts, apura todas as
// categorias e grava o resultado congelado em `wrapped_resultado`.
//
// Por que congelar: a apuração varre dezenas de milhares de linhas e cruza o
// cadastro de artistas. Rodar isso a cada abertura de tela seria caro e, pior,
// faria o resultado mudar sozinho se alguém corrigisse uma linha de chart em
// janeiro. O Wrapped de um ano é uma foto: apura uma vez, confere, libera.
import type { AnoDoArtista } from "./individual";
import { soParcerias } from "./historia";
import { soLancamentos } from "./lancamentos";
import { estreiasDoAno } from "./singles";
import type { D1DatabaseLike } from "../catalogoDbService";
import { consultar } from "../chartsD1/repo";
import { semAcentoMaiusculo } from "../chartsD1/artistas";
import {
  CHART_DO_ANO,
  ladosDoAno,
  normalizarSexo,
  rankingDeArtistas,
  rankingDeEstreias,
  rankingDeObras,
  rankingDePresenca,
  rankingDeSaltos,
  rankingDeSemanas,
  rankingDosCinco,
  type ChartWrapped,
  type Colocado,
  type Filtro,
  type InfoArtista,
  type LinhaAno,
  type Sexo,
} from "./apuracao";
import { CATEGORIAS, GENEROS, SEXOS, recortesDe, type Categoria } from "./categorias";

/** Os cinco charts de música vivem no D1; o Billboard 200 vive na planilha. */
const CHARTS_NO_D1: readonly ChartWrapped[] = [
  CHART_DO_ANO,
  "SPOTIFY",
  "APPLE MUSIC",
  "YOUTUBE",
  "DIGITAL SALES",
];

export interface LinhaGravada {
  categoria: string;
  recorte: string;
  pos: number;
  tipo: string;
  chave: string;
  rotulo: string;
  valor: number;
  detalhe: string | null;
}

export interface Edicao {
  ano: number;
  estado: "rascunho" | "pronto" | "liberado";
  apurado_em: string | null;
  liberado_em: string | null;
  liberado_por: string | null;
}

/**
 * A última semana que conta, nos anos já encerrados pelo dono. Sem isto, um
 * chart publicado depois mudaria o resultado ao reapurar, e o app deixaria de
 * bater com os vídeos da premiação.
 */
const ENCERRADO_EM: Readonly<Record<number, string>> = { 2026: "2026-12-23" };
const ultimaSemana = (ano: number): string => ENCERRADO_EM[ano] ?? `${ano}-12-31`;

/**
 * Linhas de chart do ano, dos cinco charts de música que estão no D1. Lá a data
 * é aaaa-mm-dd; a apuração trabalha em dd/mm/aaaa, o formato da planilha.
 */
export async function carregarLinhasDoAno(
  db: D1DatabaseLike,
  ano: number,
): Promise<LinhaAno[]> {
  const marcas = CHARTS_NO_D1.map(() => "?").join(",");
  const linhas = await consultar<{
    chart: string;
    data: string;
    pos: number;
    titulo: string;
    valor: number | null;
    genero: string | null;
  }>(
    db,
    `SELECT chart, data, pos, titulo, valor, genero
       FROM chart_semana
      WHERE chart IN (${marcas}) AND data LIKE ? AND data <= ?
      ORDER BY chart, data, pos`,
    ...CHARTS_NO_D1,
    `${ano}-%`,
    ultimaSemana(ano),
  );
  return linhas.map((l) => ({
    chart: l.chart as ChartWrapped,
    data: l.data.split("-").reverse().join("/"),
    pos: l.pos,
    titulo: l.titulo,
    valor: l.valor,
    genero: l.genero,
  }));
}

/**
 * "1.234.567" é ponto de milhar; "45654,76292" é decimal — unidade equivalente
 * de álbum tem fração. Devolve null para o que não for número.
 */
export function numeroDaPlanilha(valor: unknown): number | null {
  const t = String(valor ?? "").trim().replace(/\./g, "").replace(",", ".");
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}

/**
 * Semanas gravadas com a data errada na planilha de álbuns. Fora de ordem, elas
 * mudam quais são as seis primeiras semanas (as de impulso) de cada álbum.
 */
const DATAS_CERTAS: Readonly<Record<string, string>> = {
  "23/0/2026": "23/06/2026",
  "30/07/2026": "30/06/2026",
  "12/08/2026": "11/08/2026",
};

/**
 * Converte as linhas cruas da aba DADOS ÁLBUNS em linhas de chart.
 * Colunas: 0 CHART · 1 DATA · 2 POSIÇÃO · 3 ÁLBUM · 4 VENDAS SEMANA.
 */
export function linhasDeAlbuns(linhas: readonly unknown[][], ano: number): LinhaAno[] {
  const saida: LinhaAno[] = [];
  for (const l of linhas) {
    const escrita = String(l[1] ?? "").trim();
    const data = DATAS_CERTAS[escrita] ?? escrita;
    if (!data.endsWith(`/${ano}`)) continue;
    if (data.split("/").reverse().join("-") > ultimaSemana(ano)) continue;
    const pos = numeroDaPlanilha(l[2]);
    const titulo = String(l[3] ?? "").trim();
    if (pos === null || !titulo) continue;
    saida.push({ chart: "BILLBOARD 200", data, pos, titulo, valor: numeroDaPlanilha(l[4]) });
  }
  return saida;
}

const limpo = (v: string | null | undefined): string | undefined => {
  const t = String(v ?? "").trim();
  return t && t !== "?" ? t : undefined;
};

/**
 * Decisões do dono que o cadastro ainda não tem (23/12). Só preenche buraco: no
 * dia em que o cadastro disser o tipo, é ele que vale.
 */
const SEXO_DECIDIDO: Readonly<Record<string, Sexo>> = { OVERDRIVE: "BANDA" };

/**
 * Cadastro de artistas: quem está cadastrado (para o crédito com " & " ou
 * vírgula não ser partido no meio do nome), com sexo e gênero musical.
 *
 * Duas tabelas, nesta ordem, porque nenhuma basta: `artistas` é o cadastro do
 * jogo e a ÚNICA que tem sexo (139 linhas, 121 com sexo, 127 com gênero);
 * `artista_info` é o espelho dos charts e só tem gênero, e incompleto (136
 * linhas, 93 com gênero). Ler só `artista_info` deixava o Wrapped sem sexo
 * nenhum — e a consulta nem rodava, porque lá não existe coluna `sexo`.
 */
export async function carregarCadastro(
  db: D1DatabaseLike,
): Promise<{ cadastrados: Set<string>; info: Map<string, InfoArtista> }> {
  const [doJogo, dosCharts] = await Promise.all([
    consultar<{ nome: string; sexo: string | null; genero_principal: string | null }>(
      db,
      "SELECT nome, sexo, genero_principal FROM artistas",
    ),
    consultar<{ nome: string; genero: string | null }>(db, "SELECT nome, genero FROM artista_info"),
  ]);
  const cadastrados = new Set<string>();
  const info = new Map<string, InfoArtista>();
  for (const l of doJogo) {
    const chave = semAcentoMaiusculo(l.nome ?? "");
    if (!chave) continue;
    cadastrados.add(chave);
    info.set(chave, {
      sexo: normalizarSexo(l.sexo) ?? SEXO_DECIDIDO[chave],
      genero: limpo(l.genero_principal)?.toUpperCase(),
    });
  }
  // Segunda fonte do gênero, para quem está cadastrado sem ele.
  for (const l of dosCharts) {
    const chave = semAcentoMaiusculo(l.nome ?? "");
    if (!chave) continue;
    cadastrados.add(chave);
    const atual = info.get(chave);
    const genero = limpo(l.genero)?.toUpperCase();
    if (!atual) info.set(chave, { genero });
    else if (!atual.genero && genero) info.set(chave, { ...atual, genero });
  }
  return { cadastrados, info };
}

/** O filtro de uma categoria num recorte. */
export function filtroDoRecorte(recorte: string): Filtro {
  if (recorte === "geral") return {};
  const s = SEXOS.find((x) => x.recorte === recorte);
  if (s) return { sexo: s.sexo };
  if (recorte.startsWith("genero:")) return { genero: recorte.slice(7) };
  return {};
}

function colocados(
  cat: Categoria,
  linhas: readonly LinhaAno[],
  cadastrados: ReadonlySet<string>,
  info: ReadonlyMap<string, InfoArtista>,
  recorte: string,
  veteranos?: ReadonlySet<string>,
): Colocado[] {
  const filtro = filtroDoRecorte(recorte);
  if (cat.soEstreantes) {
    // Sem o histórico não dá para saber quem estreou: melhor vazia que errada.
    if (!veteranos) return [];
    filtro.fora = veteranos;
  }
  if (cat.medida === "salto") return rankingDeSaltos(linhas, cat.chart, cadastrados, info, filtro);
  if (cat.medida === "presenca") {
    return rankingDePresenca(cat.soLancamentos ? soLancamentos(linhas) : linhas, cat.chart, cadastrados, info, cat.presenca ?? "obras", filtro);
  }
  if (cat.medida === "estreia") {
    return rankingDeEstreias(linhas, cat.charts ?? [cat.chart], cadastrados, info, estreiasDoAno(linhas[0]?.data.slice(-4) ?? ""), filtro, cat.semestre);
  }
  if (cat.soNosCinco) return rankingDosCinco(linhas, cat.charts ?? [cat.chart], cadastrados, info);
  if (cat.medida === "semana") return rankingDeSemanas(linhas, cat.charts ?? [cat.chart], cadastrados, info, filtro);
  const fn = cat.tipo === "artista" ? rankingDeArtistas : rankingDeObras;
  return fn(linhas, cat.chart, cadastrados, info, filtro, cat.medida);
}

/** Apura todas as categorias em todos os recortes. Puro: não toca no banco. */
export function apurarTudo(
  linhas: readonly LinhaAno[],
  cadastrados: ReadonlySet<string>,
  info: ReadonlyMap<string, InfoArtista>,
  /** Quem já tinha chart antes do ano (ver historia.ts): não concorre à Revelação. */
  veteranos?: ReadonlySet<string>,
): LinhaGravada[] {
  const saida: LinhaGravada[] = [];
  const lados = ladosDoAno(linhas);
  for (const cat of CATEGORIAS) {
    const dela = cat.soParcerias ? soParcerias(linhas, cadastrados) : cat.semestre && cat.medida !== "estreia" ? lados[cat.semestre] : linhas;
    for (const recorte of recortesDe(cat)) {
      for (const c of colocados(cat, dela, cadastrados, info, recorte, veteranos).slice(0, cat.topo)) {
        saida.push({
          categoria: cat.id,
          recorte,
          pos: c.pos,
          tipo: cat.tipo,
          chave: c.chave,
          rotulo: c.rotulo,
          valor: c.valor,
          detalhe: c.detalhe ? JSON.stringify({ nota: c.detalhe }) : null,
        });
      }
    }
  }
  return saida;
}

/** Linhas por comando: o D1 aceita até 2 MB por valor, e 1.500 dão uns 250 KB. */
const LOTE = 1500;

/** O ano de um artista tem uns 10 KB: cinquenta por comando ficam em 500 KB. */
const LOTE_ARTISTAS = 50;

/**
 * Grava a edição inteira: apaga o que havia daquele ano e escreve o novo.
 * Deixa o estado em `pronto` — quem libera é o dono, por outra rota.
 */
export async function gravarEdicao(
  db: D1DatabaseLike,
  ano: number,
  resultado: readonly LinhaGravada[],
  criterio: unknown,
  artistas: readonly AnoDoArtista[] = [],
): Promise<{ gravadas: number }> {
  // Um pedido só, que o D1 trata como transação: ou a edição nova entra inteira,
  // ou a anterior fica. As linhas vão em JSON porque uma por comando passaria
  // das 50 idas ao banco que o plano gratuito aceita (são quase 7 mil).
  const comandos = [db.prepare("DELETE FROM wrapped_resultado WHERE ano = ?").bind(ano)];
  for (let i = 0; i < resultado.length; i += LOTE) {
    const lote = resultado
      .slice(i, i + LOTE)
      .map((r) => [r.categoria, r.recorte, r.pos, r.tipo, r.chave, r.rotulo, r.valor, r.detalhe]);
    comandos.push(
      db
        .prepare(
          `INSERT INTO wrapped_resultado (ano, categoria, recorte, pos, tipo, chave, rotulo, valor, detalhe)
           SELECT ?, value ->> 0, value ->> 1, value ->> 2, value ->> 3, value ->> 4, value ->> 5, value ->> 6, value ->> 7
             FROM json_each(?)`,
        )
        .bind(ano, JSON.stringify(lote)),
    );
  }
  // O ano de cada artista entra na mesma transação: nunca de outra apuração.
  if (artistas.length) {
    comandos.push(db.prepare("DELETE FROM wrapped_artista WHERE ano = ?").bind(ano));
    for (let i = 0; i < artistas.length; i += LOTE_ARTISTAS) {
      const lote = artistas.slice(i, i + LOTE_ARTISTAS).map((a) => [a.chave, a.rotulo, JSON.stringify(a)]);
      comandos.push(
        db
          .prepare(
            `INSERT INTO wrapped_artista (ano, chave, rotulo, dados)
             SELECT ?, value ->> 0, value ->> 1, value ->> 2 FROM json_each(?)`,
          )
          .bind(ano, JSON.stringify(lote)),
      );
    }
  }
  // Reapurar não desfaz uma liberação: o estado só sobe de rascunho para pronto.
  comandos.push(
    db
      .prepare(
        `INSERT INTO wrapped_edicao (ano, estado, criterio, apurado_em)
         VALUES (?, 'pronto', ?, ?)
         ON CONFLICT(ano) DO UPDATE SET
           criterio = excluded.criterio,
           apurado_em = excluded.apurado_em,
           estado = CASE WHEN wrapped_edicao.estado = 'liberado' THEN 'liberado' ELSE 'pronto' END`,
      )
      .bind(ano, JSON.stringify(criterio), new Date().toISOString()),
  );
  await db.batch(comandos);
  return { gravadas: resultado.length };
}

export async function lerEdicao(db: D1DatabaseLike, ano: number): Promise<Edicao | null> {
  const r = await consultar<Edicao>(
    db,
    "SELECT ano, estado, apurado_em, liberado_em, liberado_por FROM wrapped_edicao WHERE ano = ?",
    ano,
  );
  return r[0] ?? null;
}

/** Uma categoria num recorte, já ordenada. */
export async function lerCategoria(
  db: D1DatabaseLike,
  ano: number,
  categoria: string,
  recorte: string,
  limite = 100,
): Promise<LinhaGravada[]> {
  return consultar<LinhaGravada>(
    db,
    `SELECT categoria, recorte, pos, tipo, chave, rotulo, valor, detalhe
       FROM wrapped_resultado
      WHERE ano = ? AND categoria = ? AND recorte = ?
      ORDER BY pos
      LIMIT ?`,
    ano,
    categoria,
    recorte,
    Math.max(1, Math.min(100, limite)),
  );
}

/** Quem tem ano para mostrar. Não traz os dados: são cento e tantos artistas. */
export async function lerArtistasDoAno(
  db: D1DatabaseLike,
  ano: number,
): Promise<Array<{ chave: string; rotulo: string }>> {
  return consultar(db, "SELECT chave, rotulo FROM wrapped_artista WHERE ano = ? ORDER BY rotulo COLLATE NOCASE", ano);
}

/** O ano de um artista, ou null para quem não entrou em chart nenhum. */
export async function lerAnoDoArtista(
  db: D1DatabaseLike,
  ano: number,
  chave: string,
): Promise<AnoDoArtista | null> {
  const [l] = await consultar<{ dados: string }>(
    db,
    "SELECT dados FROM wrapped_artista WHERE ano = ? AND chave = ?",
    ano,
    chave,
  );
  return l ? (JSON.parse(l.dados) as AnoDoArtista) : null;
}

/** Só os primeiros lugares, que é o que a capa da aba mostra. */
export async function lerPodios(db: D1DatabaseLike, ano: number): Promise<LinhaGravada[]> {
  return consultar<LinhaGravada>(
    db,
    `SELECT categoria, recorte, pos, tipo, chave, rotulo, valor, detalhe
       FROM wrapped_resultado
      WHERE ano = ? AND recorte = 'geral' AND pos <= 3
      ORDER BY categoria, pos`,
    ano,
  );
}

export async function liberarEdicao(
  db: D1DatabaseLike,
  ano: number,
  quem: string,
  liberar: boolean,
): Promise<void> {
  await db
    .prepare(
      `UPDATE wrapped_edicao
          SET estado = ?, liberado_em = ?, liberado_por = ?
        WHERE ano = ?`,
    )
    .bind(
      liberar ? "liberado" : "pronto",
      liberar ? new Date().toISOString() : null,
      liberar ? quem : null,
      ano,
    )
    .run();
}

export { GENEROS };
