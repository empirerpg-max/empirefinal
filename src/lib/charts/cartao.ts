// Etiqueta do cartão de Compartilhar (spec 6.22): só lê a posição e o `st` que a linha do chart já tem.
// Pedido do dono (06/12): o cartão mostra a POSIÇÃO atual ("Nº 12"), não o movimento ("Caiu 2"); estreia ganha o selo.
import { movimentoDoSt } from "./movimento";

export type CorEtiqueta = "dourada" | "verde" | "azul" | "neutra";
export interface EtiquetaCartao {
  texto: string;
  cor: CorEtiqueta;
}

export function etiquetaCartao(pos: number, st: string): EtiquetaCartao {
  if (pos === 1) return { texto: "Nº 1", cor: "dourada" };
  if (movimentoDoSt(st).tipo === "new") return { texto: `Nº ${pos} · Estreia`, cor: "verde" };
  return { texto: `Nº ${pos}`, cor: "azul" };
}
