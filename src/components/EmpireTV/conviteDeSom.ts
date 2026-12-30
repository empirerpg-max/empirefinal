/**
 * Quando o convite "Assistir com som" (do tamanho do vídeo) deve aparecer.
 *
 * Regra: aparece quando o vídeo está tocando MUDO POR IMPOSIÇÃO DO NAVEGADOR,
 * não quando a pessoa escolheu o silêncio.
 *
 * O caso que obrigou a existir esta função (achado na revisão de 30/12): quem já
 * liberou o som uma vez no aparelho entra com `jaLiberouSom() === true`, o player
 * tenta tocar com som, o iPhone RECUSA (Safari exige gesto a cada carregamento) e
 * o player cai para mudo. Se a condição do convite fosse "nunca liberou o som", a
 * pessoa ficaria MUDA E SEM CONVITE justamente a partir da segunda visita — o
 * contrário do que a feature promete, no aparelho do relato do dono.
 *
 * Por isso quem manda é `mudoForcado`: o player liga quando acaba mudo sem ter
 * escolhido, e desliga assim que a pessoa mexe no som pelo botão do canto.
 */
export function precisaDeConviteDeSom(e: {
  compacto: boolean;
  tocando: boolean;
  mudo: boolean;
  mudoForcado: boolean;
}): boolean {
  return !e.compacto && e.tocando && e.mudo && e.mudoForcado;
}

/**
 * Se dá para soltar o vídeo (destruir o hls e largar o `src`) quando a aba fica
 * escondida. Soltar devolve a maior parte da memória da sala — mas NÃO quando a
 * pessoa está OUVINDO com a tela bloqueada ou em outro app, que é uso normal
 * numa transmissão ao vivo: aí soltar cortaria o áudio no meio e devolveria tela
 * preta na volta. (Achado na revisão de 30/12.)
 */
export function podeSoltarEmSegundoPlano(v: { pausado: boolean; mudo: boolean }): boolean {
  return v.pausado || v.mudo;
}
