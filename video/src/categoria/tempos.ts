// A aritmética do tempo de uma categoria, separada da peça para poder ser
// provada sem renderizar nada.
//
// O dono fixou: dez segundos de vídeo para as posições 5, 4, 3 e 2, e trinta
// para o primeiro lugar. Tudo o mais se encaixa em volta disso.

export const FPS = 30;

export const CARTELA = 4 * FPS; // a categoria e o seu critério
export const POSICAO = 10 * FPS; // cada uma das posições 5, 4, 3 e 2
export const RESPIRO = 2 * FPS; // antes do primeiro, com o pódio à vista
export const PRIMEIRO = 30 * FPS; // o primeiro lugar

/**
 * A transição entre posições: 12 quadros, medidos na referência B, onde as
 * trocas são janelas de 24 quadros a 60 fps.
 *
 * Ela acontece DENTRO do tempo da posição que está saindo, não entre as duas.
 * Fosse entre, cada posição perderia meio segundo de vídeo e os dez segundos
 * que o dono pediu virariam nove e meio.
 */
export const DESLIZE = 12;

export interface Bloco {
  /** 5, 4, 3, 2, 1 — ou 0 na cartela de abertura. */
  pos: number;
  de: number;
  dura: number;
}

/**
 * Onde cada bloco começa, para um pódio de `quantos` colocados.
 *
 * Pódio curto não é preenchido com invenção: uma categoria com três colocados
 * roda três posições e acaba mais cedo. Inventar lugares vazios seria pior que
 * mostrar três.
 */
export function roteiroDaCategoria(quantos: number): Bloco[] {
  const blocos: Bloco[] = [{ pos: 0, de: 0, dura: CARTELA }];
  let t = CARTELA;
  // Do último colocado até o segundo, em ordem decrescente.
  for (let p = Math.min(quantos, 5); p >= 2; p--) {
    blocos.push({ pos: p, de: t, dura: POSICAO });
    t += POSICAO;
  }
  if (quantos >= 1) {
    blocos.push({ pos: -1, de: t, dura: RESPIRO }); // o respiro
    t += RESPIRO;
    blocos.push({ pos: 1, de: t, dura: PRIMEIRO });
    t += PRIMEIRO;
  }
  return blocos;
}

export const duracaoDaCategoria = (quantos: number): number => {
  const b = roteiroDaCategoria(quantos);
  return b[b.length - 1].de + b[b.length - 1].dura;
};
