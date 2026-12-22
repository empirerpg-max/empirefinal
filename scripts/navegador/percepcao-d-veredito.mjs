// Veredito da 1a foto da fase D, separado do roteiro porque é a decisão que precisa de
// teste próprio (o roteiro sobe navegador no import e não dá para importar num teste).
//
// Dois estados muito diferentes caíam os dois em "miolo branco" (medido em 12/12: a tela
// Acervo reprovou com `área 0` numa execução e passou 6/6 na mesma máquina, mesmo código):
//
//   casca === 0  → o documento INTEIRO não pintou nada aos 700 ms. Não diz nada sobre a
//                  tela: a navegação nem chegou ao primeiro pixel. Medição NÃO VALE.
//   casca  >  0  → a casca (cabeçalho, barra de baixo) está na tela. Se o miolo não tem
//                  esqueleto nem texto, aí sim é a tela que ficou branca → DEFEITO.
//
// Por isso o veredito olha a casca antes de acusar: sem isso, lentidão do contêiner e
// defeito de verdade recebem a mesma mensagem, e quem lê o relatório não sabe qual é qual.

// Quantas vezes a tela é reaberta quando NADA pintou. Só vale para `nao-pintou`:
// `branca` reprova na primeira, para o defeito não ficar escondido atrás de repetição.
export const TENTATIVAS_BRANCO = 3;

// Texto que conta como "a tela disse algo". Abaixo disso é sobra de casca.
export const TEXTO_MINIMO = 10;

export function vereditoCedo({ casca, esqueletos, textoN }) {
  if (!casca) return 'nao-pintou';
  if (esqueletos === 0 && textoN < TEXTO_MINIMO) return 'branca';
  return 'ok';
}
