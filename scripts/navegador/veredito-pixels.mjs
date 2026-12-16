// Veredito de uma comparação do `anterior-igual`: igual, diferente, ou ruído PROVADO.
//
// Por que existe: o Chrome sem tela (rasterização por software) pinta a MESMA página com
// 9 px de diferença na curva de uma borda (/artistas, campo "Buscar artista…") em parte
// das cargas — medido em 8 cargas do mesmo servidor contra ele mesmo: 0 9 9 9 0 0 0. A
// defesa anterior era recapturar até 3 vezes e exigir uma rodada com 0 px; em 09/12 as
// quatro capturas caíram todas na janela ruidosa e a etapa reprovou por motivo que não é
// o código (uma hora de conferência jogada fora, e duas re-execuções depois deram 36/36 e
// 2/2 IGUAL).
//
// Repetir mais vezes só diminuiria a chance, sem decidir nada. O que DECIDE é um controle:
// capturar o MESMO servidor duas vezes e comparar com ele mesmo. Se o mesmo servidor
// difere de si mesmo em pelo menos tantos pixels quanto A difere de B, aquela página está
// sendo rasterizada de forma não determinística agora e a comparação A-vs-B não carrega
// informação; se o controle dá 0 px, a diferença é real e reprova.
//
// Quantas amostras: medido em 09/12, sob carga (3 roteiros em paralelo), /artistas-390-admin do
// MESMO servidor contra ele mesmo, 8 rodadas — 3 delas já diferem no 1º par (~38%) e uma deu
// QUATRO pares ruidosos seguidos. Com ~38% por par, UM par de controle sai limpo ~62% das vezes
// mesmo numa página ruidosa: foi assim que o controle de um par chamou ruído de "diferença real".
// Por isso o controle tira até 5 pares, alternando os dois servidores, e para no primeiro par que
// já explica a diferença. A reprovação exige as 4 capturas A-vs-B diferentes (~0,38^4 = 2%) E os
// 5 pares de controle limpos (~9%): ~0,2% de reprovação por ruído, contra ~2% antes.
//
// Limite consciente: onde o controle prova ruído de N px, uma diferença real de até N px
// naquela página fica indistinguível. O HTML continua comparado byte a byte (toda mudança
// de DOM reprova), e diferença acima de RUIDO_MAX_PX ou de tamanho reprova sem controle.
//
// MAGNITUDE (fase 6, pedido do dono 15/12): o comparador contava QUANTOS pixels diferem e nunca
// POR QUANTO. O antialiasing do Chrome sem tela mudou 218 px do logo em
// `empire_play_forum-1300-admin` com diferença MÁXIMA de canal 23/255 (média 5,7) e recortes
// idênticos a olho — 218 px passa do teto de ruído (50), então reprovou, e a etapa inteira rodada
// sozinha deu 0 diferença em 36 combinações. Agora `pixelsDiferentes` separa:
//   FORTE  (algum canal muda >= 30/255): entra em `px.n` e segue pelo caminho de sempre —
//          recaptura, controle, teto de ruído. 1 px forte ainda reprova.
//   FRACO  (muda, mas nenhum canal chega a 30): é borda de desenho. Não entra em `px.n`.
// O risco de ignorar os fracos é uma REGIÃO inteira repintada numa cor quase igual (um token que
// muda 20/255 numa barra, por exemplo): invisível pixel a pixel, mas enorme em área. Por isso há
// um teto de ÁREA para os fracos (`fracoMaxPx`, 2.000 px = ~45x45): borda de desenho é fina
// (o caso real tinha 218 px numa caixa de 24x34), região pintada é larga. Acima do teto, reprova.
export function vereditoDePixels({ htmlIgual, px, controle = null, ruidoMaxPx = 50, fracoMaxPx = 2000 }) {
  if (!htmlIgual) return { ok: false, motivo: 'html' };
  if (px.n < 0) return { ok: false, motivo: px.motivo };                         // tamanho diferente
  const fracos = px.fracos ?? 0;
  const notaFraca = fracos ? `${fracos} px fracos (canal até ${px.maxDelta ?? '?'})` : '';
  // Área grande de fraco não é borda de desenho: reprova antes de qualquer controle absolver.
  if (fracos > fracoMaxPx) return { ok: false, motivo: `${notaFraca}, acima do teto de ${fracoMaxPx} px — área grande demais para ser borda de desenho` };
  if (px.n === 0) return { ok: true, motivo: fracos ? `0 px forte, ${notaFraca} — borda de desenho` : '' };
  if (px.n > ruidoMaxPx) return { ok: false, motivo: `${px.n} px` };             // grande: nunca vira ruído
  if (!controle || !controle.amostras?.length) return { ok: false, motivo: `${px.n} px (sem controle)` };
  const pior = Math.max(...controle.amostras);
  const amostras = `${controle.amostras.length} pares: ${controle.amostras.join('/')} px`;
  if (pior >= px.n) {
    return { ok: true, motivo: `${px.n} px, e o MESMO servidor difere de si mesmo em até ${pior} px (${amostras}) — ruído de rasterização provado` };
  }
  return { ok: false, motivo: `${px.n} px (o mesmo servidor contra ele mesmo: ${amostras} — diferença real)` };
}
