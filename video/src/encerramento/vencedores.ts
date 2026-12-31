// Quem levou o quê, contado dos pódios. Se a apuração mudar, o final muda junto.
import { ARTISTAS, clipeDe } from "../categoria/clipes";
import { CATEGORIAS } from "../categoria/dados";

export interface Vencedor {
  artista: string;
  premios: string[];
  clipe?: string;
}

export function vencedores(): Vencedor[] {
  const por = new Map<string, Vencedor>();
  for (const c of CATEGORIAS) {
    const primeiro = c.recortes.find((r) => r.recorte === "Geral")!.itens.find((i) => i.pos === 1)!;
    const artista = primeiro.rotulo.split(" - ")[0]!;
    const v = por.get(artista) ?? { artista, premios: [], clipe: undefined };
    v.premios.push(c.categoria);
    v.clipe ??= clipeDe(c.categoria, primeiro.rotulo) ?? ARTISTAS[artista]?.[0];
    por.set(artista, v);
  }
  // Empate em prêmios: quem ganhou a categoria mais importante fica mais perto do fim.
  return [...por.values()].reverse().sort((a, b) => a.premios.length - b.premios.length);
}
