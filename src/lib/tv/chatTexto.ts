// Marcadores e cores do chat da Empire TV, usados pelo chat da versão anterior
// (src/routes/tv.tsx) e pelo chat compacto do Beta (src/components/EmpireTV/beta).
// Puro (sem React), para os testes.

// Mensagens de GIF/sticker guardam só um marcador + a URL do Drive no
// campo de texto (sem mudar o schema da tabela de novo). Celulares muitas
// vezes salvam "GIFs" na galeria como vídeo de verdade (mp4/mov) em vez de
// .gif — por isso existe também o prefixo de vídeo (renderiza <video> em
// loop mudo em vez de <img>).
export const GIF_PREFIX = "GIF::";
export const VIDEO_GIF_PREFIX = "VIDGIF::";

// Prefixo usado na mensagem de sistema do Chat quando um look é publicado no
// Red Carpet — carrega o postId (pra navegar direto até ele) e o nome exato
// da sala (coluna "Programa" da Agenda_TV, ex: "Testes RC"), não um texto
// genérico. Formato: RC_ARRIVAL::postId::Nome do artista::Nome do programa
export const RC_ARRIVAL_PREFIX = "RC_ARRIVAL::";

// Avisos de enquete do bot "empire-tv" (os mesmos de useEnquetesTV.ts).
export const ENQ_PREFIX_CHAT = "ENQ::";
export const ENQRES_PREFIX_CHAT = "ENQRES::";

/** Id do bot que escreve os avisos (enquetes) no chat. */
export const USUARIO_SISTEMA = "empire-tv";

export const NAME_COLORS = [
  "text-texto-rosado-400",
  "text-texto-ambar-400",
  "text-texto-esmeralda-400",
  "text-texto-ceu-400",
  "text-texto-violeta-400",
  "text-texto-rosa-400",
  "text-texto-laranja-400",
  "text-texto-verde-agua-400",
];

export function colorFor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return NAME_COLORS[h % NAME_COLORS.length];
}

/** Mensagem de GIF/figurinha (imagem ou vídeo)? */
export function ehMidiaChat(texto: string): boolean {
  return texto.startsWith(GIF_PREFIX) || texto.startsWith(VIDEO_GIF_PREFIX);
}
