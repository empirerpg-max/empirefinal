// O vidro das referências, em números medidos.
//
// Está aqui, e não espalhado pelos componentes, porque cada valor veio de uma
// varredura de pixels em docs/wrapped/analise-motion-categoria.md, e um valor
// escolhido no olho ao lado de um medido estraga os dois.

/** O raio do canto: 3,9% da largura do quadro, medido na referência A. */
export const raioDoVidro = (largura: number): number => Math.round(largura * 0.039);

/**
 * A borda: um fio de 2 px claro em cima, quase nada embaixo, que pega a cor do
 * que está atrás. Na referência ele mediu rgb(136,104,100) sobre vermelho
 * escuro, com uma linha escura de cada lado.
 *
 * É uma camada POR CIMA do conteúdo. Como sombra interna da própria caixa, o
 * vídeo cobria o fio e a caixa ficava sem borda nenhuma.
 */
export const fioDeVidro = (forca = 1, pe = 0.07) => ({
  padding: 2,
  background: `linear-gradient(180deg, rgb(255 255 255 / ${0.62 * forca}) 0%, rgb(255 255 255 / ${0.2 * forca}) 38%, rgb(255 255 255 / ${pe * forca}) 100%)`,
  WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
  WebkitMaskComposite: "xor",
  maskComposite: "exclude",
}) as const;

/** As duas linhas escuras que dão espessura à quina, e a sombra no chão. */
export const sombraDaCaixa = "0 0 0 1px rgb(0 0 0 / 0.5), 0 40px 90px rgb(0 0 0 / 0.55)";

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
