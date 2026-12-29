// Os relâmpagos: os prêmios que não ganham vídeo completo na cerimônia, só com
// o vencedor. O vencedor, o número e o clipe saem da apuração; aqui só se
// escolhe a ordem e se diz, em poucas palavras, o que cada prêmio mede.
import type { ItemComVideo } from "../categoria/Categoria";
import { daCategoria } from "../categoria/dados";

export interface Bloco {
  titulo: string;
  /** Tirado do nome de cada prêmio: a cartela já disse. */
  sufixo: string;
  premios: Array<[categoria: string, mede: string]>;
}

export interface Premio { categoria: string; nome: string; mede: string; valor: number; unidade: string }
export interface Cartaz { item: ItemComVideo; premios: Premio[] }

export const BLOCOS: Record<string, Bloco> = {
  "lado-a": {
    titulo: "Lado A",
    sufixo: " do Lado A",
    premios: [
      ["Estouro no Apple Music do Lado A", "A melhor primeira semana de um single no Apple Music"],
      ["Estouro no Spotify do Lado A", "Melhor primeira semana de um single"],
      ["Estouro no YouTube do Lado A", "Melhor primeira semana de um clipe"],
      ["Estouro Geral do Lado A", "Spotify e Apple Music somados"],
      ["Crush do Lado A", "A música que mais pontuou no Apple Music"],
      ["No Repeat do Lado A", "O álbum que mais pontuou no Billboard 200"],
      ["Chiclete do Lado A", "A mais ouvida no Spotify"],
      ["Melhor Semana do Lado A", "A maior semana de streams"],
      ["Parou Tudo do Lado A", "O clipe que mais pontuou no YouTube"],
    ],
  },
};

/** Um cartaz por vencedor: quem levou vários prêmios do bloco aparece uma vez, com todos. */
export function cartazesDoBloco(bloco: Bloco): Cartaz[] {
  const saem: Cartaz[] = [];
  for (const [categoria, mede] of bloco.premios) {
    const dados = daCategoria(categoria);
    const item = dados.itens.find((i) => i.pos === 1);
    if (!item) throw new Error(`${categoria} não tem vencedor`);
    const premio = { categoria, nome: categoria.replace(bloco.sufixo, ""), mede, valor: item.valor, unidade: dados.unidade };
    const mesmo = saem.find((c) => c.item.rotulo === item.rotulo);
    if (mesmo) mesmo.premios.push(premio);
    else saem.push({ item, premios: [premio] });
  }
  return saem;
}

export const dadosDoRelampago = (nome: string) => ({ titulo: BLOCOS[nome]!.titulo, cartazes: cartazesDoBloco(BLOCOS[nome]!) });
