// Arrastar a folha para baixo para fechar (spec 5.7.1): regra pura, sem DOM.

/** Arrasto mínimo (px) para fechar ao soltar. */
export const LIMIAR_ARRASTO = 80;
/** Velocidade (px/ms, para baixo) que conta como "peteleco" e fecha mesmo com arrasto curto. */
export const VELOCIDADE_PETELECO = 0.5;
/** Peteleco só conta depois de um mínimo de arrasto (evita fechar num toque trêmulo). */
const MINIMO_PETELECO = 20;

/** Quanto a folha desce na tela para um arrasto `dy` (subir não move). */
export function deslocamentoArrasto(dy: number): number {
  return dy > 0 ? dy : 0;
}

/** Ao soltar: fecha se passou do limiar ou se foi um peteleco para baixo; senão volta ao lugar. */
export function decidirArrasto(dy: number, velocidade: number): "fechar" | "voltar" {
  if (!(dy > 0)) return "voltar";
  if (dy >= LIMIAR_ARRASTO) return "fechar";
  if (dy >= MINIMO_PETELECO && velocidade >= VELOCIDADE_PETELECO) return "fechar";
  return "voltar";
}
