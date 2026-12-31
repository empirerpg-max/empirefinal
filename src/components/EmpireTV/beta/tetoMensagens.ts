// Quantas mensagens o chat da sala segura VIVAS na tela.
//
// Medição de 30/12/2026 (`scripts/navegador/tv-estresse.mjs`): o chat NÃO
// vaza memória — heap, nós e listeners ficam parados por 12 minutos. O que
// ele faz é cobrar quadros: 60 FPS com o vídeo sozinho, 30 FPS com o chat a
// 3 mensagens por segundo no perfil celular. Cada linha viva custa layout,
// e no celular (processador mais lento) a conta aparece na rolagem.
//
// No computador nada disso incomoda, então lá o teto continua o de sempre.

/** Teto de linhas vivas: 60 no celular, 150 no computador. */
export function tetoDeMensagensVivas(celular: boolean): number {
  return celular ? 60 : 150;
}
