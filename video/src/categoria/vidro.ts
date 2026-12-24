// O vidro das referências, em números medidos.
//
// Está aqui, e não espalhado pelos componentes, porque cada valor veio de uma
// varredura de pixels em docs/wrapped/analise-motion-categoria.md, e um valor
// escolhido no olho ao lado de um medido estraga os dois.

/** O raio do canto: 3,9% da largura do quadro, medido na referência A. */
export const raioDoVidro = (largura: number): number => Math.round(largura * 0.039);

/**
 * A borda: sombra, fio claro de 2 px, sombra.
 *
 * O fio não é branco — mediu `rgb(136,104,100)` sobre um fundo escuro e
 * quente, ou seja, branco a cerca de 45% TOMANDO a cor do fundo. Por isso
 * `color-mix` com a cor da cena, e não um `white/10` fixo: com um branco fixo
 * o painel fica cinza por cima de qualquer cor, que é o que faz um vidro falso
 * parecer adesivo.
 *
 * As duas sombras não são enfeite: sombra-luz-sombra é o que dá espessura à
 * quina. Só o fio claro vira um contorno desenhado.
 */
export function bordaDeVidro(cor: string, forca = 1): string {
  const fio = `color-mix(in srgb, white ${Math.round(45 * forca)}%, ${cor})`;
  return [
    `inset 0 0 0 1px color-mix(in srgb, black 55%, transparent)`,
    `inset 0 1px 0 0 ${fio}`,
    `inset 0 2px 0 0 ${fio}`,
    `inset 0 3px 0 0 color-mix(in srgb, black 42%, transparent)`,
    // Nas laterais o fio é mais fraco, e embaixo quase não existe: é luz
    // vindo de cima batendo numa quina, não um contorno.
    `inset 1px 0 0 0 color-mix(in srgb, white ${Math.round(16 * forca)}%, transparent)`,
    `inset -1px 0 0 0 color-mix(in srgb, white ${Math.round(12 * forca)}%, transparent)`,
    `0 30px 80px color-mix(in srgb, black 62%, transparent)`,
  ].join(", ");
}

/**
 * O interior: vidro fosco de verdade.
 *
 * A razão entre a luz do interior e a do fundo variou de 0,79 a 1,27 ao longo
 * da largura do card — onde o fundo é claro o interior escurece, onde é escuro
 * ele clareia. Nenhum valor de opacidade faz isso; é o borrão achatando o
 * contraste do que está atrás. Daí `backdropFilter`, e não uma cor com alfa.
 */
export const fundoDeVidro = (blur = 42) => ({
  backdropFilter: `blur(${blur}px) saturate(1.25) brightness(1.05)`,
  background: "color-mix(in srgb, black 24%, transparent)",
});
