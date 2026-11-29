import { driveRawImg } from "@/lib/api";
import { etiquetaMomento, tituloSemArtista, type Etiqueta, type LinhaChart } from "@/lib/beta/charts";

/**
 * Cartão "Compartilhar" dos Charts (spec 6.22): desenhado no próprio aparelho
 * (canvas) com os dados que a tela do chart já tem. `layoutCartao` é pura
 * (testada); `desenharCartao`/`gerarCartao` só rodam no navegador.
 */

export type DadosCartao = {
  selo: "♛ EMPIRE CHARTS" | "♛ EMPIRE HUB";
  nomeChart?: string;
  pos?: number;
  etiqueta?: Etiqueta;
  titulo: string;
  artista: string;
  album?: string;
  capaUrl?: string;
  semana?: string;
};

export type FormatoCartao = "feed" | "stories";

export const TAMANHO_CARTAO: Record<FormatoCartao, [number, number]> = {
  feed: [1080, 1350],
  stories: [1080, 1920],
};

export type Retangulo = { x: number; y: number; w: number; h: number };

export type TextoCartao = { texto: string; x: number; y: number; tamanho: number; cor: string; peso: number };

/** Roxo da marca (`--destaque` em src/styles.css). */
export const COR_APP = "#957AF8";
const COR_FUNDO = "#0B0B0F";
const COR_TEXTO = "#FAFAFA";
const COR_SECUNDARIA = "#A1A1AA";

export const COR_ETIQUETA: Record<Etiqueta["tipo"], string> = {
  n1: "#F5C542",
  estreia: "#34D399",
  subiu: "#60A5FA",
  mantem: "#A1A1AA",
  caiu: "#A1A1AA",
};

const MARGEM = 72;
const TOPO_CAPA = 190;
/** Altura reservada abaixo da capa (álbum, Nº, etiqueta, música, artista, rodapé). */
const RESERVA_BAIXO = 520;

/**
 * Feed: o Social mostra a mídia em quadrado (`aspect-square` + `object-cover`),
 * que no 1080×1350 corta y 135..1215. Todo o bloco do Feed mora nesse recorte.
 */
export const RECORTE_FEED = { topo: 135, base: 1215 } as const;
const FEED = {
  selo: 195,
  nome: 240,
  topoCapa: 265,
  rodape: 1190,
  /** Base do último texto acima do rodapé (o topo do rodapé fica em 1162). */
  fimBloco: 1150,
};

/** Data do chart em dd/mm/aaaa (aceita aaaa-mm-dd); outro formato fica como veio. */
export function formatarSemana(data: string): string | undefined {
  const s = data.trim();
  if (!s) return undefined;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) return s;
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  return s;
}

/** Link que abre o chart nessa música (a busca do Beta vem preenchida por `q`). */
export function linkDoChart(tab: string, titulo: string): string {
  return `/charts?tab=${encodeURIComponent(tab)}&q=${encodeURIComponent(titulo.slice(0, 200))}`;
}

/** Dados do cartão a partir de uma linha do chart (Task 6 chama ao abrir a folha). */
export function montarDadosCartao(
  linha: LinhaChart,
  nomeChart: string,
  data: string,
  posAnt: number | null,
): DadosCartao {
  const temPos = linha.pos > 0;
  const d: DadosCartao = {
    selo: "♛ EMPIRE CHARTS",
    nomeChart: nomeChart.toUpperCase(),
    titulo: tituloSemArtista(linha.titulo, linha.artista),
    artista: linha.artista,
  };
  if (temPos) {
    d.pos = linha.pos;
    d.etiqueta = etiquetaMomento(linha, posAnt);
  }
  if (linha.capa) d.capaUrl = linha.capa;
  const semana = formatarSemana(data);
  if (semana) d.semana = semana;
  return d;
}

export function layoutCartao(d: DadosCartao, f: FormatoCartao): { capa: Retangulo; textos: TextoCartao[] } {
  const [w, h] = TAMANHO_CARTAO[f];
  const textos: TextoCartao[] = [];
  const add = (texto: string, y: number, tamanho: number, cor: string, peso: number) =>
    textos.push({ texto, x: MARGEM, y, tamanho, cor, peso });

  const feed = f === "feed";
  add(d.selo, feed ? FEED.selo : 110, 36, COR_APP, 800);
  if (d.nomeChart) add(d.nomeChart, feed ? FEED.nome : 160, 32, COR_SECUNDARIA, 700);

  let capa: Retangulo;
  if (feed) {
    // Lado fixo (cabe o bloco mais alto: álbum + Nº + etiqueta + música + artista);
    // com menos texto, a sobra vai metade acima da capa e metade abaixo do bloco.
    const bloco = (d.album ? 52 : 0) + (d.pos !== undefined ? 150 : 0) + (d.etiqueta ? 60 : 0) + 84 + (d.artista ? 56 : 0);
    const ladoFeed = FEED.fimBloco - FEED.topoCapa - (52 + 150 + 60 + 84 + 56);
    const sobra = Math.max(0, FEED.fimBloco - FEED.topoCapa - ladoFeed - bloco);
    capa = { x: Math.round((w - ladoFeed) / 2), y: FEED.topoCapa + Math.round(sobra / 2), w: ladoFeed, h: ladoFeed };
  } else {
    const lado = Math.min(w - 2 * MARGEM, h - TOPO_CAPA - RESERVA_BAIXO);
    // Sobra vertical (Stories) vai metade acima da capa, metade abaixo do bloco.
    const sobra = Math.max(0, h - TOPO_CAPA - lado - RESERVA_BAIXO);
    capa = { x: Math.round((w - lado) / 2), y: TOPO_CAPA + Math.round(sobra / 2), w: lado, h: lado };
  }

  // Mesmos passos que `bloco` acima soma para o Feed.
  let y = capa.y + capa.h;
  if (d.album) {
    y += 52;
    add(d.album, y, 30, COR_SECUNDARIA, 500);
  }
  if (d.pos !== undefined) {
    y += 150;
    add(`Nº ${d.pos}`, y, 140, COR_APP, 900);
  }
  if (d.etiqueta) {
    y += 60;
    add(d.etiqueta.texto, y, 38, COR_ETIQUETA[d.etiqueta.tipo], 700);
  }
  y += 84;
  add(d.titulo.toUpperCase(), y, 64, COR_TEXTO, 800);
  if (d.artista) {
    y += 56;
    add(d.artista.toUpperCase(), y, 40, "#D4D4D8", 600);
  }
  if (d.semana) add(`Semana de ${d.semana}`, feed ? FEED.rodape : h - 64, 28, COR_SECUNDARIA, 500);
  return { capa, textos };
}

const FAMILIA = '"Geist Variable", Geist, system-ui, sans-serif';

function caber(ctx: CanvasRenderingContext2D, texto: string, largura: number): string {
  if (ctx.measureText(texto).width <= largura) return texto;
  let s = texto;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > largura) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

export function desenharCartao(
  ctx: CanvasRenderingContext2D,
  d: DadosCartao,
  f: FormatoCartao,
  capa: HTMLImageElement | null,
): void {
  const [w, h] = TAMANHO_CARTAO[f];
  const l = layoutCartao(d, f);
  ctx.fillStyle = COR_FUNDO;
  ctx.fillRect(0, 0, w, h);
  const brilho = ctx.createRadialGradient(w / 2, 0, 0, w / 2, 0, h * 0.8);
  brilho.addColorStop(0, "rgba(149,122,248,0.28)");
  brilho.addColorStop(1, "rgba(149,122,248,0)");
  ctx.fillStyle = brilho;
  ctx.fillRect(0, 0, w, h);

  const { x, y, w: cw, h: ch } = l.capa;
  ctx.save();
  ctx.beginPath();
  // roundRect não existe no Safari < 16 / Firefox < 112: lá a capa sai com canto reto.
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, cw, ch, 28);
  else ctx.rect(x, y, cw, ch);
  ctx.clip();
  if (capa && capa.naturalWidth > 0) {
    // "cover": corta o meio da imagem para caber no quadrado.
    const s = Math.max(cw / capa.naturalWidth, ch / capa.naturalHeight);
    const iw = capa.naturalWidth * s;
    const ih = capa.naturalHeight * s;
    ctx.drawImage(capa, x + (cw - iw) / 2, y + (ch - ih) / 2, iw, ih);
  } else {
    const g = ctx.createLinearGradient(x, y, x + cw, y + ch);
    g.addColorStop(0, COR_APP);
    g.addColorStop(1, "#2A1E5C");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, cw, ch);
  }
  ctx.restore();

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  for (const t of l.textos) {
    ctx.font = `${t.peso} ${t.tamanho}px ${FAMILIA}`;
    ctx.fillStyle = t.cor;
    ctx.fillText(caber(ctx, t.texto, w - t.x - MARGEM), t.x, t.y);
  }
}

function carregarCapa(url: string | undefined): Promise<HTMLImageElement | null> {
  const src = driveRawImg(url);
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    const fim = (ok: boolean) => {
      clearTimeout(limite);
      resolve(ok ? img : null);
    };
    const limite = setTimeout(() => fim(false), 8000);
    img.onload = () => fim(true);
    img.onerror = () => fim(false);
    img.src = src;
  });
}

function paraBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    // toBlob lança SecurityError na hora se o canvas ficou sujo.
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob vazio"))), "image/png");
  });
}

/** Gera o PNG do cartão. Capa que falha ou suja o canvas → redesenha com degradê. */
export async function gerarCartao(d: DadosCartao, f: FormatoCartao): Promise<Blob> {
  try {
    await Promise.all([document.fonts.load("700 64px Geist"), document.fonts.load('700 64px "Geist Variable"')]);
  } catch {
    // Sem a fonte, desenha com a do sistema.
  }
  const capa = await carregarCapa(d.capaUrl);
  if (!capa) return paraBlob(desenharEmCanvas(d, f, null));
  try {
    return await paraBlob(desenharEmCanvas(d, f, capa));
  } catch {
    // Canvas sujo não fica limpo de novo: desenha num canvas novo, sem capa.
    return paraBlob(desenharEmCanvas(d, f, null));
  }
}

function desenharEmCanvas(d: DadosCartao, f: FormatoCartao, capa: HTMLImageElement | null): HTMLCanvasElement {
  const [w, h] = TAMANHO_CARTAO[f];
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas indisponível");
  desenharCartao(ctx, d, f, capa);
  return canvas;
}
