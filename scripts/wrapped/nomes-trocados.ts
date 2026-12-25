import { chaveMusica } from "../../backend/src/services/chartsD1/artistas";
import { ordemDaData, type LinhaAno } from "../../backend/src/services/wrapped/apuracao";

/** Já olhados: parecem troca de nome, mas são gravações diferentes. */
const OBRAS_DIFERENTES = new Set(
  [
    "Dagny - JULY (MTV 00's Version)", // regravação; o acumulado recomeça
    "Rayna - Goin' Down (feat. Raven)", // acumulado diferente da versão com Sophie Williams
    "Alexxa Hills - Lost", // dividiu o chart com a versão com RED
  ].map(chaveMusica),
);

const so = (t: string) => t.replace(/[^a-z0-9]/g, "");
const partes = (titulo: string) => {
  const [artistas = "", ...resto] = chaveMusica(titulo).split(" - ");
  const nome = (resto.pop() ?? "").replace(/\(.*?\)|\[.*?\]/g, "").replace(/\s(feat|ft)\.?\s.*/, "").replace(/:.*/, "");
  return { nome: so(nome), artistas: artistas.split(/\s*(?:&|,|\sx\s)\s*/).map(so) };
};

/**
 * Pares com o mesmo nome e um artista em comum em que um sai do chart e o outro
 * entra até três semanas depois: quase sempre é a mesma obra com o nome trocado.
 */
export function nomesTrocados(linhas: readonly LinhaAno[]): string[] {
  const obras = new Map<string, { chart: string; titulo: string; de: string; ate: string }>();
  for (const l of linhas) {
    const id = `${l.chart}|${chaveMusica(l.titulo)}`;
    const dia = ordemDaData(l.data);
    const o = obras.get(id) ?? { chart: l.chart, titulo: l.titulo, de: dia, ate: dia };
    if (dia < o.de) o.de = dia;
    if (dia > o.ate) o.ate = dia;
    obras.set(id, o);
  }
  const grupos = new Map<string, Array<{ titulo: string; de: string; ate: string; artistas: string[] }>>();
  for (const o of obras.values()) {
    const { nome, artistas } = partes(o.titulo);
    if (!nome || /\(live\b/i.test(o.titulo) || OBRAS_DIFERENTES.has(chaveMusica(o.titulo))) continue;
    const id = `${o.chart}|${nome}`;
    grupos.set(id, [...(grupos.get(id) ?? []), { ...o, artistas }]);
  }
  const achados = new Set<string>();
  for (const g of grupos.values())
    for (const a of g)
      for (const b of g) {
        const dias = (Date.parse(b.de) - Date.parse(a.ate)) / 86_400_000;
        if (dias > 0 && dias <= 21 && a.artistas.some((x) => b.artistas.includes(x))) achados.add(`${a.titulo} → ${b.titulo}`);
      }
  return [...achados];
}
