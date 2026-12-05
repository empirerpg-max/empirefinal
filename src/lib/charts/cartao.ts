// Etiqueta do cartão de Compartilhar (spec 6.22): só lê a posição e o `st` que a linha do chart já tem.
import { movimentoDoSt } from "./movimento";

export type CorEtiqueta = "dourada" | "verde" | "azul" | "neutra";
export interface EtiquetaCartao {
  texto: string;
  cor: CorEtiqueta;
}

export function etiquetaCartao(pos: number, st: string): EtiquetaCartao {
  if (pos === 1) return { texto: "Nº 1", cor: "dourada" };
  const m = movimentoDoSt(st);
  switch (m.tipo) {
    case "new":
      return { texto: "Estreia", cor: "verde" };
    case "up":
      return { texto: m.n ? `Subiu ${m.n}` : "Subiu", cor: "azul" };
    case "down":
      return { texto: m.n ? `Caiu ${m.n}` : "Caiu", cor: "neutra" };
    default:
      return { texto: "Mantém a posição", cor: "neutra" };
  }
}
