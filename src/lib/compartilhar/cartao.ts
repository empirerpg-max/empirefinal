// Cartão de Compartilhar (spec 6.22): imagem PNG desenhada num <canvas>, sem servidor.
import { coresDe } from "../inicio/degrades";
import { etiquetaCartao, type CorEtiqueta } from "../charts/cartao";

export type FormatoCartao = "feed" | "stories";

export interface DadosCartao {
  titulo: string;
  artista: string;
  /** URL da capa já resolvida (mesma origem/proxy); sem ela (ou se falhar) vai degradê. */
  capaUrl?: string | null;
  /** Posição no chart; sem ela o cartão sai sem etiqueta de posição ("Faixa"). */
  pos?: number;
  st?: string;
  /** Nome do chart ("Spotify Global"); sem ele a faixa de baixo fala só do Empire Hub. */
  chartNome?: string;
  /** Data do chart como a tela mostra ("05/12/2026"); vai no rodapé junto do nome do chart. */
  dataChart?: string;
}

export const MEDIDAS: Record<FormatoCartao, { w: number; h: number }> = {
  feed: { w: 1080, h: 1350 },
  stories: { w: 1080, h: 1920 },
};

const COR_ETIQUETA: Record<CorEtiqueta, string> = { dourada: "#f5c451", verde: "#2ecc8f", azul: "#6aa7ff", neutra: "#b9bdd0" };

export function textoEtiqueta(d: Pick<DadosCartao, "pos" | "st">): { texto: string; cor: CorEtiqueta } {
  if (!d.pos) return { texto: "Faixa do Empire Hub", cor: "neutra" };
  return etiquetaCartao(d.pos, d.st ?? "");
}

/** Rodapé: chart e data dele, depois a marca ("Global 100 · 05/12/2026 · ♛ EMPIRE HUB"). */
export function textoRodape(d: Pick<DadosCartao, "chartNome" | "dataChart">): string {
  const chart = [d.chartNome, d.chartNome ? d.dataChart : undefined].filter(Boolean).join(" · ");
  return chart ? `${chart} · ♛ EMPIRE HUB` : "♛ EMPIRE HUB";
}

export function nomeArquivoCartao(d: Pick<DadosCartao, "titulo">, f: FormatoCartao): string {
  const base = d.titulo.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  return `empire-${base || "cartao"}-${f}.png`;
}

/** Quebra `texto` em até `max` linhas que cabem em `largura` (reticências só se passar de max). */
export function quebrarLinhas(medir: (s: string) => number, texto: string, largura: number, max: number): string[] {
  const palavras = texto.split(/\s+/).filter(Boolean);
  const linhas: string[] = [];
  let atual = "";
  for (const p of palavras) {
    const t = atual ? `${atual} ${p}` : p;
    if (medir(t) <= largura || !atual) atual = t;
    else {
      linhas.push(atual);
      atual = p;
    }
  }
  if (atual) linhas.push(atual);
  if (linhas.length <= max) return linhas;
  const cortadas = linhas.slice(0, max);
  let ult = cortadas[max - 1];
  while (ult.length > 1 && medir(`${ult}…`) > largura) ult = ult.slice(0, -1);
  cortadas[max - 1] = `${ult}…`;
  return cortadas;
}

export function carregarImagem(url: string): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = url;
  });
}

function retArredondado(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/** Desenha o cartão no canvas (muda o tamanho dele para o formato). Devolve false se o canvas não pôde ser usado. */
export async function desenharCartao(d: DadosCartao, formato: FormatoCartao, canvas: HTMLCanvasElement): Promise<boolean> {
  const { w, h } = MEDIDAS[formato];
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d");
  if (!c) return false;
  try {
    await Promise.all([document.fonts.load('700 48px "Geist Variable"'), document.fonts.load('48px "Fjalla One"')]);
  } catch {
    /* sem fonte carrega a do sistema */
  }
  const sans = '"Geist Variable", system-ui, sans-serif';
  const [a, b] = coresDe(d.titulo + d.artista);
  const fundo = c.createLinearGradient(0, 0, w, h);
  fundo.addColorStop(0, a);
  fundo.addColorStop(1, b);
  c.fillStyle = fundo;
  c.fillRect(0, 0, w, h);
  c.fillStyle = "rgba(10,10,20,0.55)";
  c.fillRect(0, 0, w, h);

  // selo do topo
  const margem = 84;
  const topo = formato === "stories" ? 200 : 96;
  c.textBaseline = "alphabetic";
  c.fillStyle = "#f5c451";
  c.font = `800 38px ${sans}`;
  c.fillText("♛ EMPIRE CHARTS", margem, topo + 38);

  // capa
  const lado = formato === "stories" ? 760 : 620;
  const cx = (w - lado) / 2;
  const cy = topo + 110;
  c.save();
  retArredondado(c, cx, cy, lado, lado, 40);
  c.clip();
  const cg = c.createLinearGradient(cx, cy, cx + lado, cy + lado);
  cg.addColorStop(0, a);
  cg.addColorStop(1, b);
  c.fillStyle = cg;
  c.fillRect(cx, cy, lado, lado);
  const img = d.capaUrl ? await carregarImagem(d.capaUrl) : null;
  if (img) c.drawImage(img, cx, cy, lado, lado);
  c.restore();

  // etiqueta
  const et = textoEtiqueta(d);
  c.font = `800 46px ${sans}`;
  const larg = c.measureText(et.texto).width + 72;
  const ey = cy + lado + 64;
  c.fillStyle = "rgba(255,255,255,0.12)";
  retArredondado(c, margem, ey, larg, 84, 42);
  c.fill();
  c.fillStyle = COR_ETIQUETA[et.cor];
  c.fillText(et.texto, margem + 36, ey + 58);

  // título e artista
  const larguraTexto = w - margem * 2;
  c.fillStyle = "#ffffff";
  c.font = `800 66px ${sans}`;
  const linhas = quebrarLinhas((s) => c.measureText(s).width, d.titulo, larguraTexto, 2);
  let y = ey + 84 + 84;
  for (const l of linhas) {
    c.fillText(l, margem, y);
    y += 76;
  }
  c.fillStyle = "rgba(255,255,255,0.78)";
  c.font = `500 44px ${sans}`;
  const art = quebrarLinhas((s) => c.measureText(s).width, d.artista, larguraTexto, 1);
  c.fillText(art[0] ?? "", margem, y + 4);

  // rodapé
  c.fillStyle = "rgba(255,255,255,0.6)";
  c.font = `600 34px ${sans}`;
  const rodape = textoRodape(d);
  c.fillText(rodape, margem, h - (formato === "stories" ? 200 : 80));
  return true;
}

/** PNG do canvas; null se o navegador não deixar (imagem de outra origem sujou o canvas). */
export function canvasParaBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((ok) => {
    try {
      canvas.toBlob((b) => ok(b), "image/png");
    } catch {
      ok(null);
    }
  });
}
