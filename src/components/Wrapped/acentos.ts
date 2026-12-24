// O acento do Wrapped: uma cor por categoria, girando entre quatro famílias.
//
// Não é enfeite — é o mecanismo central da identidade das referências que o
// dono trouxe. Lá o fundo é constante e cada cena troca uma variável só
// (`--accent`), que pinta título, número e rodapé. A medição das 33 cenas
// (docs/wrapped/analise-ffmpeg-referencias.md) deu a proporção que elas usam:
// coral 11, violeta 10, âmbar 8, verde 4 — coral e violeta carregam, âmbar e
// verde pontuam. A roda abaixo reproduz essa proporção em 33 passos.

export type FamiliaAcento = "coral" | "violeta" | "ambar" | "verde";

/** Classe de cor de texto, por família. Tokens, nunca cor crua. */
export const TEXTO_ACENTO: Record<FamiliaAcento, string> = {
  coral: "text-wrapped-coral",
  violeta: "text-wrapped-violeta",
  ambar: "text-wrapped-ambar",
  verde: "text-wrapped-verde",
};

/** A mesma cor como variável CSS, para gradiente e sombra. */
export const VAR_ACENTO: Record<FamiliaAcento, string> = {
  coral: "var(--wrapped-coral)",
  violeta: "var(--wrapped-violeta)",
  ambar: "var(--wrapped-ambar)",
  verde: "var(--wrapped-verde)",
};

/**
 * A roda de 33 passos, na proporção medida. Intercalada (não em blocos) para
 * que categorias vizinhas nunca repitam a cor — nas referências duas cenas
 * seguidas jamais dividem o acento.
 */
const RODA: FamiliaAcento[] = [
  "coral", "violeta", "ambar", "coral", "violeta", "verde",
  "coral", "ambar", "violeta", "coral", "violeta", "ambar",
  "coral", "verde", "violeta", "coral", "ambar", "violeta",
  "coral", "violeta", "ambar", "coral", "verde", "violeta",
  "coral", "ambar", "violeta", "coral", "violeta", "ambar",
  "coral", "verde", "violeta",
];

/**
 * O acento da cena de índice `i`.
 *
 * Vai pela posição, e não por um hash do id, porque a proporção medida só se
 * cumpre andando pela roda em ordem: espalhar 21 ids por hash entrega qualquer
 * mistura, e foi o que aconteceu na primeira tentativa — verde, que é 4 em 33
 * nas referências, caiu logo na categoria de abertura.
 */
export function acentoDaCena(i: number): FamiliaAcento {
  return RODA[((i % RODA.length) + RODA.length) % RODA.length];
}

/**
 * Quanto girar o matiz da arte da aurora, que nasce na família coral.
 *
 * Mora aqui, e não no Palco, porque é dado e não componente: as peças de vídeo
 * (`video/`) precisam destes ângulos e importá-los daqui não arrasta React nem
 * Tailwind junto. Um valor só, num lugar só — repetir os ângulos no vídeo é o
 * jeito conhecido de a identidade divergir da tela com o tempo.
 */
export const GIRO_ACENTO: Record<FamiliaAcento, number> = {
  coral: 0,
  violeta: 42,
  ambar: 196,
  verde: 272,
};
