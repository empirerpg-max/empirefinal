// Regras puras: música gravada por cima de outra (caso "Troublemaker", 22/12/2026).
//
// Musicas e EDIÇÃO CHARTS guardam a mesma música, ligadas pelo Código único. Quando a edição de uma cai na linha
// da outra, as duas passam a discordar — e é isso que se procura aqui. Dois estragos, os dois do caso real:
//   - "charts":  EDIÇÃO CHARTS!B diz um artista e a coluna H (ACT PRINCIPAL) da mesma linha diz outro;
//   - "musicas": o título de Musicas é outra música, com a letra idêntica à de uma música de outro artista.
// Só esses dois, com prova na própria planilha, têm conserto automático. Título diferente sem prova pode ser
// renomeação legítima que não chegou num dos lados: vira alerta, nunca palpite.
import { normalizeComparison, normalizeText } from "../services/googleSheetsService";
import { codigoDaFormulaParaLinha } from "../services/codigoUnicoEdicaoCharts";

export type MusicaTrocada = {
  codigo: string;
  onde: "musicas" | "charts" | "indefinido";
  linhaMusicas: number;
  linhaCharts: number;
  tituloMusicas: string;
  tituloCharts: string;
  /** Título a gravar; "" quando não há prova de qual dos dois está certo. */
  tituloCerto: string;
  /** Artistas oficiais da música (Musicas!N a S). */
  artistas: string[];
};

const chave = (s: string) => normalizeComparison(s).replace(/[^\p{L}\p{N}]/gu, "");
const contem = (a: string, b: string) => !a || !b || a.includes(b) || b.includes(a);
const partes = (t: string): [string, string] => {
  const m = normalizeText(t).match(/^(.+?)\s[-–—]\s(.+)$/);
  return m ? [chave(m[1]), chave(semFeat(m[2]))] : ["", chave(semFeat(t))];
};
const semFeat = (t: string) => t.replace(/[([]?\s*\b(feat|ft)\b\.?.*$/i, "");
/** Letra curta ("Instrumental", "-") não prova nada. */
const chaveLetra = (l: string | undefined) => {
  const c = chave(l ?? "");
  return c.length >= 80 ? c : "";
};

/** `musicas`: linhas A:AE. `charts`: EDIÇÃO CHARTS A:BD. As duas com cabeçalho no índice 0. */
export function musicasTrocadas(musicas: string[][], charts: string[][]): MusicaTrocada[] {
  const linhaDoCodigo = new Map<string, number>();
  for (let i = 1; i < charts.length; i++) {
    if (!normalizeText(charts[i]?.[1])) continue;
    const cod = chave(normalizeText(charts[i][55]) || codigoDaFormulaParaLinha(i + 1));
    if (!linhaDoCodigo.has(cod)) linhaDoCodigo.set(cod, i);
  }
  const vezes = new Map<string, number>();
  const porLetra = new Map<string, number[]>();
  for (let i = 1; i < musicas.length; i++) {
    const c = chave(musicas[i]?.[25] ?? "");
    if (c) vezes.set(c, (vezes.get(c) ?? 0) + 1);
    const l = chaveLetra(musicas[i]?.[4]);
    if (l) porLetra.set(l, [...(porLetra.get(l) ?? []), i]);
  }

  const out: MusicaTrocada[] = [];
  for (let i = 1; i < musicas.length; i++) {
    const row = musicas[i] ?? [];
    const cod = chave(row[25] ?? "");
    const j = linhaDoCodigo.get(cod);
    // Código repetido em Musicas (dívida antiga) não diz qual das linhas é a dona.
    if (!cod || j === undefined || vezes.get(cod) !== 1) continue;
    const tituloMusicas = normalizeText(row[7]);
    const tituloCharts = normalizeText(charts[j][1]);
    if (!tituloMusicas) continue;
    const [artM, musM] = partes(tituloMusicas);
    const [artC, musC] = partes(tituloCharts);
    const n = chave(row[13] ?? "");
    const act = chave(charts[j][7] ?? "");
    const base = {
      codigo: normalizeText(row[25]),
      linhaMusicas: i + 1,
      linhaCharts: j + 1,
      tituloMusicas,
      tituloCharts,
      artistas: row
        .slice(13, 19)
        .map((a) => normalizeText(a))
        .filter(Boolean),
    };
    const donoConfere = !!n && n === act;
    const mesma = contem(musM, musC);
    if (artC && !contem(artC, act)) {
      const certo = donoConfere && !!artM && contem(artM, n);
      out.push({
        ...base,
        onde: certo ? "charts" : "indefinido",
        tituloCerto: certo ? tituloMusicas : "",
      });
    } else if (!mesma) {
      const l = chaveLetra(row[4]);
      const copiada =
        !!l &&
        (porLetra.get(l) ?? []).some((k) => {
          const outra = musicas[k];
          return k !== i && chave(outra[13] ?? "") !== n && partes(outra[7] ?? "")[1] === musM;
        });
      const certo = copiada && donoConfere && !!artC && contem(artC, n);
      out.push({
        ...base,
        onde: certo ? "musicas" : "indefinido",
        tituloCerto: certo ? tituloCharts : "",
      });
    }
  }
  return out;
}
