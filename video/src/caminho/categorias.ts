// O que já foi entregue na noite, para a parede e para o telão do caminho.
import { CATEGORIAS, daCategoria } from "../categoria/dados";
import { clipeDe } from "../categoria/clipes";
import { PARES } from "./planta";

export const ULTIMA = "Música do Ano";
export interface Entregue { categoria: string; artista: string; clipe: string; /** Só a cor do clipe, borrada. */ velado?: boolean }

const base = (n: string) => n.replace(/-[b-z]$/, "");

export function entregues(): { telao: Entregue[]; paredes: Entregue[] } {
  const vencedor = (c: string) => daCategoria(c, "Geral").itens.find((i) => i.pos === 1)!.rotulo;
  const campea = clipeDe(ULTIMA, vencedor(ULTIMA))!;
  const dono = vencedor(ULTIMA).split(" - ")[0]!;
  // O clipe da campeã não aparece aqui: entregaria o prêmio. Se a categoria é de
  // artista, entra outro clipe da mesma pessoa. Se é da própria música, trocar o
  // clipe seria mostrar o errado: fica só a cor dele, borrada.
  const lista = CATEGORIAS.filter((c) => c.categoria !== ULTIMA).map((c) => {
    const rotulo = vencedor(c.categoria);
    return { categoria: c.categoria, artista: rotulo.split(" - ")[0]!, clipe: clipeDe(c.categoria, rotulo)!, daMusica: rotulo.includes(" - ") };
  });
  const outros = [...new Set(lista.filter((e) => e.artista === dono && base(e.clipe) !== base(campea)).map((e) => e.clipe))];
  let vez = 0;
  const telao = lista.map((e): Entregue => {
    const { daMusica, ...resto } = e;
    if (base(e.clipe) !== base(campea)) return resto;
    return daMusica ? { ...resto, velado: true } : { ...resto, clipe: outros[vez++ % outros.length]! };
  });

  // Na parede, um clipe de cada, e ninguém de frente nem ao lado de si mesmo.
  const vistos = new Set<string>();
  const unicos = telao.filter((e) => !e.velado && !vistos.has(base(e.clipe)) && vistos.add(base(e.clipe)));
  const paredes: Entregue[] = [];
  while (paredes.length < 2 * PARES) {
    const perto = paredes.slice(-3).map((p) => p.artista);
    // Quem tem mais clipes entra primeiro, senão sobra tudo dele no fim.
    const resta = (a: string) => unicos.filter((u) => u.artista === a).length;
    const pode = unicos.filter((u) => !perto.includes(u.artista)).sort((a, b) => resta(b.artista) - resta(a.artista));
    if (!pode.length) throw new Error("faltam categorias diferentes para as paredes do caminho");
    paredes.push(...unicos.splice(unicos.indexOf(pode[0]!), 1));
  }
  return { telao, paredes };
}
