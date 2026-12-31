// A aba "COM. EMPIRE GERAL" (edicaoCharts) copia, por IMPORTRANGE, os investimentos
// ("ECOIN + INVESTIMENTO") e os comentários ("REGISTRO") da planilha registrosCharts. É dela que
// EDIÇÃO CHARTS S:V lê. Em 30/12/2026 as cópias estavam CONGELADAS havia dias: "Clara Kant - thorns"
// e outras 5 músicas ficaram com 0,20 (o valor de "não achei"), sem erro nenhum na tela.
//
// O que se aprendeu consertando: regravar a MESMA fórmula devolve a cópia velha do cache do Google;
// mudar o intervalo (C2:C1000 -> C2:C1001) busca de novo na hora. Por isso o reparo troca só a última
// linha do intervalo, girando entre FIM_MIN e FIM_MAX.
//
// Custo por rodada sem problema: 4 leituras pequenas no Google Sheets, nada de D1 nem KV.
import { googleSheetsService, updateValuesBatch } from "./googleSheetsService";
import { registrarLogSistema } from "./logSistemaService";

const ORIGEM_ID = "1wNbtP78MrtrOc2Jb1ejXcHVjqndR2Vm4-3EIVqa8aOg";
const ABA_COPIA = "COM. EMPIRE GERAL";
/** Quantas linhas comparar: uma semana cheia usa umas 20; a folga é grande e a leitura segue leve. */
const LINHAS = 300;
const FIM_MIN = 900;
const FIM_MAX = 998; // REGISTRO tem 998 linhas: passar disso sairia da grade.

interface Grupo {
  abaOrigem: "ECOIN + INVESTIMENTO" | "REGISTRO";
  /** Primeira linha dos dados na origem (vai na fórmula). */
  inicioOrigem: number;
  rangeOrigem: string;
  /** Índices, dentro de rangeOrigem, das colunas copiadas. */
  colsOrigem: number[];
  rangeCopia: string;
  colsCopia: number[];
  /** Intervalo de uma linha que contém todas as fórmulas do grupo. */
  rangeFormulas: string;
  formulas: { celula: string; indice: number; de: string; ate: string }[];
}

export const GRUPOS: Grupo[] = [
  {
    abaOrigem: "ECOIN + INVESTIMENTO",
    inicioOrigem: 2,
    rangeOrigem: `C2:K${LINHAS + 1}`,
    colsOrigem: [0, 2, 4, 6, 8], // C, E, G, I, K
    rangeCopia: `S1:AA${LINHAS}`,
    colsCopia: [0, 2, 3, 6, 8], // S, U, V, Y, AA
    rangeFormulas: "S1:AA1",
    formulas: [
      { celula: "S1", indice: 0, de: "C", ate: "C" },
      { celula: "U1", indice: 2, de: "E", ate: "E" },
      { celula: "V1", indice: 3, de: "G", ate: "G" },
      { celula: "Y1", indice: 6, de: "I", ate: "I" },
      { celula: "AA1", indice: 8, de: "K", ate: "K" },
    ],
  },
  {
    abaOrigem: "REGISTRO",
    inicioOrigem: 3,
    rangeOrigem: `H3:J${LINHAS + 2}`,
    colsOrigem: [0, 1, 2],
    rangeCopia: `A2:C${LINHAS + 1}`,
    colsCopia: [0, 1, 2],
    rangeFormulas: "A2:A2",
    formulas: [{ celula: "A2", indice: 0, de: "H", ate: "J" }],
  },
];

const texto = (v: unknown) => String(v ?? "").trim();

/** Linhas (contadas a partir de 1 na leitura) em que a cópia não bate com a origem. */
export function linhasDiferentes(origem: string[][], copia: string[][], grupo: Grupo): number[] {
  const dif: number[] = [];
  for (let i = 0; i < Math.max(origem.length, copia.length); i++) {
    const igual = grupo.colsOrigem.every(
      (c, k) => texto(origem[i]?.[c]) === texto(copia[i]?.[grupo.colsCopia[k]]),
    );
    if (!igual) dif.push(i + 1);
  }
  return dif;
}

/** Última linha do próximo intervalo: sempre diferente da atual e sempre dentro da grade. */
export function proximoFim(atual: number): number {
  return atual >= FIM_MIN && atual < FIM_MAX ? atual + 1 : FIM_MIN;
}

/**
 * Fórmulas novas de um grupo, ou null se alguma célula NÃO tiver o IMPORTRANGE esperado — alguém
 * mudou a planilha, e aí o app avisa em vez de gravar por cima.
 */
export function formulasNovas(
  linhaFormulas: string[],
  grupo: Grupo,
): { celula: string; formula: string }[] | null {
  const novas: { celula: string; formula: string }[] = [];
  for (const f of grupo.formulas) {
    const atual = texto(linhaFormulas[f.indice]);
    const m = atual.match(/^=IMPORTRANGE\("([^"]+)"\s*[;,]\s*"([^"!]+)!([A-Z]+)(\d+):([A-Z]+)(\d*)"\)$/i);
    if (
      !m ||
      m[1] !== ORIGEM_ID ||
      m[2] !== grupo.abaOrigem ||
      m[3] !== f.de ||
      Number(m[4]) !== grupo.inicioOrigem ||
      m[5] !== f.ate
    ) {
      return null;
    }
    novas.push({
      celula: f.celula,
      formula: `=IMPORTRANGE("${ORIGEM_ID}";"${grupo.abaOrigem}!${f.de}${grupo.inicioOrigem}:${f.ate}${proximoFim(Number(m[6]))}")`,
    });
  }
  return novas;
}

export type EstadoCopia = "em dia" | "atrasada" | "destravada" | "ainda travada" | "formula mudou";
export interface ResultadoCopia {
  aba: string;
  estado: EstadoCopia;
  linhasDiferentes: number;
}

async function comparar(grupo: Grupo): Promise<number> {
  const [origem, copia] = await Promise.all([
    googleSheetsService.registrosCharts.readValuesFresh(grupo.abaOrigem, grupo.rangeOrigem),
    googleSheetsService.edicaoCharts.readValuesFresh(ABA_COPIA, grupo.rangeCopia),
  ]);
  return linhasDiferentes(origem, copia, grupo).length;
}

const dormir = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Compara as cópias com a origem e, com `reparar`, destrava a que ficou para trás. Leitura que falha
 * LANÇA: sem saber o que há na origem, nada é gravado.
 */
export async function conferirCopiaInvestimentos(
  opcoes: { reparar: boolean; esperaMs?: number },
): Promise<ResultadoCopia[]> {
  const espera = opcoes.esperaMs ?? 10_000;
  return Promise.all(
    GRUPOS.map(async (grupo): Promise<ResultadoCopia> => {
      const resultado = (estado: EstadoCopia, n: number) => ({
        aba: grupo.abaOrigem,
        estado,
        linhasDiferentes: n,
      });
      if (!(await comparar(grupo))) return resultado("em dia", 0);
      // Um investimento feito agora leva alguns segundos para chegar à cópia: isso não é congelamento.
      await dormir(espera);
      const n = await comparar(grupo);
      if (!n) return resultado("em dia", 0);
      if (!opcoes.reparar) return resultado("atrasada", n);

      const [linha = []] = await googleSheetsService.edicaoCharts.readValuesFormula(
        ABA_COPIA,
        grupo.rangeFormulas,
      );
      const novas = formulasNovas(linha, grupo);
      if (!novas) return resultado("formula mudou", n);
      const gravou = await updateValuesBatch(
        "edicaoCharts",
        novas.map((f) => ({ sheetName: ABA_COPIA, range: f.celula, values: [[f.formula]] })),
      );
      if (!gravou) return resultado("ainda travada", n);
      await dormir(espera);
      const resto = await comparar(grupo);
      return resto ? resultado("ainda travada", resto) : resultado("destravada", n);
    }),
  );
}

/** Uma linha em LOGS por cópia que não estava em dia. */
export async function avisarCopiaInvestimentos(resultados: ResultadoCopia[]): Promise<void> {
  for (const r of resultados) {
    if (r.estado === "em dia") continue;
    const ok = r.estado === "destravada";
    await registrarLogSistema({
      categoria: ok ? "Ação concluída" : "Erro do app",
      oQueAconteceu: ok
        ? `A cópia de "${r.aba}" em "${ABA_COPIA}" estava congelada (${r.linhasDiferentes} linha(s) diferentes) e foi destravada.`
        : `A cópia de "${r.aba}" em "${ABA_COPIA}" está com ${r.linhasDiferentes} linha(s) diferentes da origem (${r.estado}).`,
      onde: "copiaInvestimentos",
      causaProvavel: "O IMPORTRANGE entre as duas planilhas parou de atualizar (cache do Google).",
      comoResolver: ok
        ? "Nada a fazer."
        : `Antes de rodar a ATUALIZAÇÃO BASE CHARTS, abra "${ABA_COPIA}" e refaça as fórmulas IMPORTRANGE mudando a última linha do intervalo.`,
    });
  }
}
