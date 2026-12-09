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
// Limite consciente: onde o controle prova ruído de N px, uma diferença real de até N px
// naquela página fica indistinguível. O HTML continua comparado byte a byte (toda mudança
// de DOM reprova), e diferença acima de RUIDO_MAX_PX ou de tamanho reprova sem controle.
export function vereditoDePixels({ htmlIgual, px, controle = null, ruidoMaxPx = 50 }) {
  if (!htmlIgual) return { ok: false, motivo: 'html' };
  if (px.n === 0) return { ok: true, motivo: '' };
  if (px.n < 0) return { ok: false, motivo: px.motivo };                         // tamanho diferente
  if (px.n > ruidoMaxPx) return { ok: false, motivo: `${px.n} px` };             // grande: nunca vira ruído
  if (!controle) return { ok: false, motivo: `${px.n} px (sem controle)` };
  if (controle.n > 0 && controle.n >= px.n) {
    return { ok: true, motivo: `${px.n} px, e o MESMO servidor difere de si mesmo em ${controle.n} px (ruído de rasterização provado)` };
  }
  return { ok: false, motivo: `${px.n} px (o mesmo servidor contra ele mesmo: ${controle.n} px — diferença real)` };
}
