// Wrapped 2026 — janela temporária pedida pelo dono em 23/12/2026: de hoje até
// segunda, 28/12, às 21:00 de Brasília. Dentro dela, quem escolher a categoria
// "Performance" no formulário de vídeo pode GUARDAR o vídeo em vez de publicar:
// ele fica invisível e nada é cadastrado (nem linha no catálogo, nem prestígio,
// nem ponto, nem bônus) até o Admin publicar na gestão "Wrapped 2026".
//
// Este módulo é a ÚNICA fonte da janela: a tela o lê pra mostrar o interruptor e
// o servidor o lê pra aceitar o envio. Sem isso, esconder e recusar podiam
// discordar — tela sem botão com servidor ainda aceitando, ou o contrário.
//
// Brasília é UTC−3 fixo (sem horário de verão desde 2019), o mesmo que
// backend/src/services/tvLimpezaChat.ts e src/lib/tv/calendario.ts assumem.

/** Fim da janela: segunda, 28/12/2026, 21:00 de Brasília (= 29/12 00:00 UTC). */
export const WRAPPED_2026_FIM_MS = Date.parse("2026-12-28T21:00:00-03:00");

/** Única categoria que mostra e aceita o interruptor do Wrapped 2026. */
export const CATEGORIA_WRAPPED_2026 = "Performance";

/**
 * A janela está aberta? Às 21:00:00 em ponto já está FECHADA (`<`, não `<=`):
 * o prazo é o instante em que acaba, não o último instante válido.
 */
export function janelaWrapped2026Aberta(agoraMs: number = Date.now()): boolean {
  return agoraMs < WRAPPED_2026_FIM_MS;
}

/** Prazo escrito pro jogador, no bloco do interruptor. */
export function rotuloPrazoWrapped2026(): string {
  return "Fecha segunda, 28/12, às 21:00 (horário de Brasília)";
}

/**
 * Recusa do servidor depois do prazo. Diz o que aconteceu E o que fazer: sem
 * isso o jogador acha que o vídeo foi publicado (não foi) ou que se perdeu.
 */
export const ERRO_JANELA_WRAPPED_2026 =
  "A janela do Wrapped 2026 fechou às 21:00 — o vídeo não foi publicado. Envie de novo sem o Wrapped para publicar agora.";
