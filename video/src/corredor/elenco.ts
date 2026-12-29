// Quem está no corredor: todo clipe que apareceu na noite, uma vez só.
import { CATEGORIAS, daCategoria } from "../categoria/dados";
import { CLIPES, PALCO, TRECHOS, clipeDe } from "../categoria/clipes";
import { PERFORMERS, clipeDoPerformer } from "../performance/performers";

export interface Quadro { nome: string; artista: string; titulo: string; premio?: string }

const limpo = (t: string) => t.replace(/\s*[([](official|short film|starring)[^)\]]*[)\]]/gi, "").trim();

export function elenco(): { paredes: Quadro[]; fundo: Quadro } {
  const vistos = new Map<string, { melhor: number; premio?: string; vezes: number }>();
  const ver = (nome: string | undefined, pos: number, categoria?: string) => {
    if (!nome) return;
    const v = vistos.get(nome) ?? { melhor: 9, vezes: 0 };
    vistos.set(nome, { melhor: Math.min(v.melhor, pos), vezes: v.vezes + 1, premio: v.premio ?? (pos === 1 ? categoria : undefined) });
  };
  for (const c of CATEGORIAS) for (const i of daCategoria(c.categoria, "Geral").itens) ver(clipeDe(c.categoria, i.rotulo), i.pos, c.categoria);
  // O corte do palco é um pedaço do clipe: na parede fica o clipe, uma vez só.
  for (const p of PERFORMERS) {
    const n = clipeDoPerformer(p);
    // Clipe só do palco não entra nas paredes: o corredor já entregue fica como está.
    if (n && !PALCO[n]) ver(TRECHOS[n]?.clipe ?? n, 5);
  }

  const quadro = (nome: string): Quadro => {
    const [artista, ...resto] = limpo(CLIPES[nome]!.titulo).split(" - ");
    return { nome, artista: artista!, titulo: resto.join(" - "), premio: vistos.get(nome)!.premio };
  };
  // A parede do fundo é da Música do Ano; é dela também a trilha.
  const campea = clipeDe("Música do Ano", daCategoria("Música do Ano", "Geral").itens.find((i) => i.pos === 1)!.rotulo)!;
  // Quem venceu fica mais perto do fundo. Vizinho nunca é do mesmo artista.
  const fila = [...vistos].filter(([n]) => n !== campea).sort(([, a], [, b]) => b.melhor - a.melhor || a.vezes - b.vezes).map(([n]) => quadro(n));
  const paredes: Quadro[] = [];
  while (fila.length) {
    const antes = paredes.slice(-2).map((p) => p.artista);
    const i = fila.findIndex((f) => !antes.includes(f.artista));
    paredes.push(...fila.splice(Math.max(0, i), 1));
  }
  return { paredes, fundo: quadro(campea) };
}
