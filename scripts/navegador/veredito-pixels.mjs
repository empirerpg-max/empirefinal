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
export function vereditoDePixels({ htmlIgual, px, controle = null, ruidoMaxPx = 50 }) {
  if (!htmlIgual) return { ok: false, motivo: 'html' };
  if (px.n === 0) return { ok: true, motivo: '' };
  if (px.n < 0) return { ok: false, motivo: px.motivo };                         // tamanho diferente
  if (px.n > ruidoMaxPx) return { ok: false, motivo: `${px.n} px` };             // grande: nunca vira ruído
  if (!controle || !controle.amostras?.length) return { ok: false, motivo: `${px.n} px (sem controle)` };
  const pior = Math.max(...controle.amostras);
  const amostras = `${controle.amostras.length} pares: ${controle.amostras.join('/')} px`;
  if (pior >= px.n) {
    return { ok: true, motivo: `${px.n} px, e o MESMO servidor difere de si mesmo em até ${pior} px (${amostras}) — ruído de rasterização provado` };
  }
  return { ok: false, motivo: `${px.n} px (o mesmo servidor contra ele mesmo: ${amostras} — diferença real)` };
}
