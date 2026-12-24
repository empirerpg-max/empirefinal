// Quem já pode ter o nome mostrado, a cada momento da contagem.
//
// A contagem é regressiva: 5, 4, 3, 2 e então o 1º. Uma posição só existe na
// tela DEPOIS de ter sido anunciada — antes disso o lugar dela fica marcado,
// mas sem nome. Isso vale para a barra de baixo, para qualquer lista e para
// qualquer peça nova: enquanto o nome não foi dito, ele não aparece.
//
// A versão anterior ocultava só o primeiro lugar, então no 5º já se lia quem
// era o 4º, o 3º e o 2º — a contagem regressiva não tinha o que revelar.

/**
 * `atual` é a posição em cartaz: 5, 4, 3, 2 ou 1; 0 na cartela de abertura e
 * -1 no respiro que antecede o primeiro lugar.
 */
export function jaRevelado(pos: number, atual: number): boolean {
  if (atual === 0) return false;          // a cartela: nada foi dito ainda
  if (pos === 1) return atual === 1;      // o primeiro só na hora dele
  if (atual === -1) return true;          // o respiro: tudo menos o primeiro
  return pos >= atual;                    // regressiva: 5 sai antes do 4
}
