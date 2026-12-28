// O que cobre a tela do programa e poe o letreiro do jogo no lugar.
//
// Este video base, ao contrario dos dois anteriores, vem com quatro coisas
// escritas por cima da imagem o tempo todo: o selo do programa no alto a
// esquerda (nome da musica e da cantora), o logo da emissora no alto a
// direita, as legendas da letra ORIGINAL no rodape a esquerda — letra de
// outra musica, que nao e a que vai tocar — e uma caixa de votacao a direita
// com nomes de outros artistas. Nada disso pode aparecer na peca.
//
// Medidas conferidas com grade sobre o quadro, em coordenadas reais de
// 1920x1080 (ver o roteiro em docs/superpowers/specs/).

/** Onde o selo do programa fica no video base. */
export const SELO_ORIGINAL = { x: 78, y: 75, w: 254, h: 104 };
/**
 * Onde o logo da emissora fica.
 *
 * Foi tratado com `delogo` na primeira prova e nao deu certo duas vezes.
 * Colado na marca, o filtro interpola a partir de bordas que ainda sao marca
 * e so a atenua: as letras continuaram legiveis. Com folga, a marca some, mas
 * sobre o telao — que e uma parede de leds, cheia de textura — a interpolacao
 * devolve um retangulo liso que destoa mais do que o logo. Blur, pior ainda:
 * retangulo nitido de borrao.
 *
 * Entao este canto e COBERTO, como o outro, e nao apagado.
 */
export const LOGO_MARCA = { x: 1701, y: 70, w: 139, h: 39 };
/** O que o rodape tem de cobrir: legendas (y 905..978) e votacao (y 882..978). */
export const RODAPE_SUJO = { y: 872, ate: 992 };

/**
 * Quanto a imagem cresce no pico da rampa, nesta peca.
 *
 * Menor do que o 1,06 das anteriores por um motivo concreto: o selo que cobre
 * o do programa e desenhado DEPOIS do zoom, entao ele tem de ser grande o
 * bastante para esconder o original em qualquer ponto da rampa. A 1,06 o
 * original passeia por 288x148 e o selo novo fica desproporcional; a 1,04 ele
 * cabe em 310x145, que e o tamanho de um selo de programa.
 */
export const ZOOM_MAX = 1.04;

/** Onde o original pode estar, somando o quadro parado e o pico da rampa. */
export function passeio(
  r: { x: number; y: number; w: number; h: number },
  zoom = ZOOM_MAX,
): { x: number; y: number; w: number; h: number } {
  // A rampa recorta o centro e amplia: um ponto p vai para (p - borda) * zoom.
  const bx = (1920 - 1920 / zoom) / 2;
  const by = (1080 - 1080 / zoom) / 2;
  const f = (p: number, b: number) => (p - b) * zoom;
  const x = Math.min(r.x, f(r.x, bx));
  const y = Math.min(r.y, f(r.y, by));
  const x2 = Math.max(r.x + r.w, f(r.x + r.w, bx));
  const y2 = Math.max(r.y + r.h, f(r.y + r.h, by));
  return { x, y, w: x2 - x, h: y2 - y };
}

const FONTE_FORTE = "/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf";
const FONTE_MEIA = "/usr/share/fonts/opentype/inter/Inter-Medium.otf";

const DESTAQUE = "0xE8266F";
const TARJA = "0x0B0B14";

/** O nome do artista no jogo e o da musica. Nada do video base entra aqui. */
export const NOME = "SA5M";
export const MUSICA = "WISDOM TOOTH";

/** O selo novo, grande o bastante para esconder o original em toda a rampa. */
export function selo(): { x: number; y: number; w: number; h: number } {
  const p = passeio(SELO_ORIGINAL);
  const folga = 14;
  return {
    x: Math.floor(p.x - folga),
    y: Math.floor(p.y - folga),
    w: Math.ceil(p.w + 2 * folga),
    h: Math.ceil(p.h + 2 * folga),
  };
}

/** Onde a tarja do rodape comeca: ela desce dali ate a borda de baixo. */
export function tarjaDe(): number {
  const p = passeio({ x: 0, y: RODAPE_SUJO.y, w: 1920, h: RODAPE_SUJO.ate - RODAPE_SUJO.y });
  return Math.floor(Math.min(RODAPE_SUJO.y, p.y) - 6);
}

/** O nome da transmissao do jogo, no lugar do logo da emissora. */
export const CANAL = "EMPIRE TV";

/** A caixa que cobre o logo da emissora, com folga para todo ponto da rampa. */
export function canal(): { x: number; y: number; w: number; h: number } {
  const p = passeio(LOGO_MARCA);
  const folga = 12;
  return {
    x: Math.floor(p.x - folga),
    y: Math.floor(p.y - folga),
    w: Math.ceil(p.w + 2 * folga),
    h: Math.ceil(p.h + 2 * folga),
  };
}

/**
 * O filtro aplicado a peca inteira, depois da montagem: a tarja do rodape, o
 * selo do canto e o letreiro. Nenhum deles recebe zoom — sao do jogo, nao da
 * imagem filmada.
 */
export function letreiro(): string {
  const s = selo();
  const c = canal();
  const ty = tarjaDe();
  const th = 1080 - ty;
  const esc = (t: string) => t.replace(/'/g, "\\'").replace(/:/g, "\\:");
  return [
    // Rodape: cobre legendas e votacao, e desce ate a borda.
    `drawbox=x=0:y=${ty}:w=1920:h=${th}:color=${TARJA}@1:t=fill`,
    `drawbox=x=0:y=${ty}:w=1920:h=4:color=${DESTAQUE}@1:t=fill`,
    `drawtext=fontfile=${FONTE_FORTE}:text='${esc(MUSICA)}':fontsize=62:` +
      `fontcolor=white:x=96:y=${ty + 44}`,
    `drawtext=fontfile=${FONTE_MEIA}:text='${esc(NOME)}':fontsize=38:` +
      `fontcolor=${DESTAQUE}:x=96:y=${ty + 122}`,
    // Selo do canto, no lugar e na funcao do que o programa punha ali.
    // OPACO: a 90% o selo do programa vazava por baixo e o nome original
    // continuava legivel — foi o que a primeira prova mostrou.
    `drawbox=x=${s.x}:y=${s.y}:w=${s.w}:h=${s.h}:color=${TARJA}@1:t=fill`,
    `drawbox=x=${s.x}:y=${s.y}:w=7:h=${s.h}:color=${DESTAQUE}@1:t=fill`,
    `drawtext=fontfile=${FONTE_FORTE}:text='${esc(NOME)}':fontsize=52:` +
      `fontcolor=white:x=${s.x + 34}:y=${s.y + 28}`,
    `drawtext=fontfile=${FONTE_MEIA}:text='${esc(MUSICA)}':fontsize=24:` +
      `fontcolor=0xBFBFD0:x=${s.x + 34}:y=${s.y + 92}`,
    // O canto direito, no lugar do logo da emissora.
    `drawbox=x=${c.x}:y=${c.y}:w=${c.w}:h=${c.h}:color=${TARJA}@1:t=fill`,
    `drawbox=x=${c.x + c.w - 7}:y=${c.y}:w=7:h=${c.h}:color=${DESTAQUE}@1:t=fill`,
    `drawtext=fontfile=${FONTE_MEIA}:text='${esc(CANAL)}':fontsize=30:` +
      `fontcolor=0xE8E8F0:x=${c.x + 26}:y=${c.y + (c.h - 30) / 2 - 4}`,
  ].join(",");
}
