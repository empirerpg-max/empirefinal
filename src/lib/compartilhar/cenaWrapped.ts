// A cena do Wrapped que está na tela, como imagem PNG para postar ou baixar.
//
// É o mesmo desenho de `components/Wrapped/AnoDoArtista.tsx`, refeito em canvas
// (a tela é HTML e o navegador não fotografa HTML). As medidas são as da tela:
// `cqw`/`cqh` viram 1% da largura e da altura do miolo. As cores saem dos
// tokens `--wrapped-*`, iguais nos dois temas.
import { GIRO_ACENTO, type FamiliaAcento } from "@/components/Wrapped/acentos";
import { driveRawImg } from "@/lib/api";
import { inicial, listaCheia, type Cena } from "@/lib/wrappedIndividual";
import { carregarImagem, MEDIDAS, quebrarLinhas, type FormatoCartao } from "./cartao";

export interface PecaWrapped {
  cena: Cena;
  ano: number;
  artista: string;
  foto: string | null;
}

type Ctx = CanvasRenderingContext2D;
interface Bloco {
  h: number;
  pinta: (y: number) => void;
}

const TOKENS = ["palco", "coral", "violeta", "ambar", "verde", "texto", "texto-fraco", "linha", "texto-aba", "brilho", "aro"] as const;
export type CoresWrapped = Record<(typeof TOKENS)[number], string>;

export function coresDoWrapped(): CoresWrapped {
  const s = getComputedStyle(document.documentElement);
  return Object.fromEntries(TOKENS.map((t) => [t, s.getPropertyValue(`--wrapped-${t}`).trim()])) as CoresWrapped;
}

const rgb = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** `parte` de `a` sobre `b`. */
const mistura = (a: string, b: string, parte: number): string => {
  const [x, y] = [rgb(a), rgb(b)];
  return `rgb(${x.map((v, i) => Math.round(v * parte + y[i]! * (1 - parte))).join(",")})`;
};
const comAlfa = (hex: string, alfa: number): string => `rgba(${rgb(hex).join(",")},${alfa})`;

/** `hue-rotate` do CSS feito na mão: o canvas do Safari não tem `filter`. */
function girarMatiz(px: Uint8ClampedArray, graus: number) {
  const c = Math.cos((graus * Math.PI) / 180);
  const s = Math.sin((graus * Math.PI) / 180);
  const m = [
    0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
    0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283,
    0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072,
  ];
  for (let i = 0; i < px.length; i += 4) {
    const [r, g, b] = [px[i]!, px[i + 1]!, px[i + 2]!];
    px[i] = m[0]! * r + m[1]! * g + m[2]! * b;
    px[i + 1] = m[3]! * r + m[4]! * g + m[5]! * b;
    px[i + 2] = m[6]! * r + m[7]! * g + m[8]! * b;
  }
}

/** A faixa de aurora no alto, na cor da cena, dissolvendo antes do texto. */
async function pintarAurora(c: Ctx, acento: FamiliaAcento, w: number, h: number) {
  const img = await carregarImagem("/wrapped/aurora.webp");
  if (!img) return;
  const folha = document.createElement("canvas");
  folha.width = w;
  folha.height = h;
  const f = folha.getContext("2d")!;
  cobrir(f, img, 0, 0, w, h);
  const dados = f.getImageData(0, 0, w, h);
  girarMatiz(dados.data, GIRO_ACENTO[acento]);
  f.putImageData(dados, 0, 0);
  const mascara = f.createLinearGradient(0, 0, 0, h);
  mascara.addColorStop(0, "rgba(0,0,0,0.95)");
  mascara.addColorStop(0.44, "rgba(0,0,0,0.95)");
  mascara.addColorStop(1, "rgba(0,0,0,0)");
  f.globalCompositeOperation = "destination-in";
  f.fillStyle = mascara;
  f.fillRect(0, 0, w, h);
  c.drawImage(folha, 0, 0);
}

/** `object-fit: cover`. */
function cobrir(c: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const [iw, ih] = [w / k, h / k];
  c.drawImage(img, (img.naturalWidth - iw) / 2, (img.naturalHeight - ih) / 2, iw, ih, x, y, w, h);
}

function caminho(c: Ctx, w: number, h: number, r: number, primeiro = r) {
  c.beginPath();
  c.moveTo(primeiro, 0);
  c.arcTo(w, 0, w, h, r);
  c.arcTo(w, h, 0, h, r);
  c.arcTo(0, h, 0, 0, r);
  c.arcTo(0, 0, w, 0, primeiro);
  c.closePath();
}

/** `linear-gradient(<graus>, …)` numa caixa a partir da origem. */
function degrade(c: Ctx, w: number, h: number, graus: number, cores: Array<[number, string]>): CanvasGradient {
  const a = (graus * Math.PI) / 180;
  const meio = (Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a))) / 2;
  const [dx, dy] = [Math.sin(a) * meio, -Math.cos(a) * meio];
  const g = c.createLinearGradient(w / 2 - dx, h / 2 - dy, w / 2 + dx, h / 2 + dy);
  for (const [onde, cor] of cores) g.addColorStop(onde, cor);
  return g;
}

const FONTE = '"Geist Variable", system-ui, sans-serif';

interface Texto {
  x: number;
  larg: number;
  tam: number;
  cor: string;
  peso?: number;
  linhas?: number;
  centro?: boolean;
  /** Entrelinha, em relação ao tamanho. */
  entre?: number;
  brilho?: string;
}

/** Texto inteiro sempre: se não couber nas linhas, diminui. Nunca corta. */
export function blocoTexto(c: Ctx, t: string, { x, larg, tam, cor, peso = 900, linhas = 2, centro = false, entre = 1.08, brilho }: Texto): Bloco {
  const usar = (n: number) => (c.font = `${peso} ${n}px ${FONTE}`);
  const medir = (s: string) => c.measureText(s).width;
  const quebrar = (l: number) => quebrarLinhas(medir, t, l, 99);
  let n = tam;
  usar(n);
  let partes = quebrar(larg);
  while (n > 12 && (partes.length > linhas || partes.some((p) => medir(p) > larg))) {
    usar((n *= 0.95));
    partes = quebrar(larg);
  }
  if (centro && partes.length > 1) {
    // Linhas equilibradas, para não sobrar uma palavra sozinha embaixo.
    for (let l = larg; l > larg * 0.4; l *= 0.96) {
      const tenta = quebrar(l);
      if (tenta.length > partes.length || tenta.some((p) => medir(p) > l)) break;
      partes = tenta;
    }
  }
  const passo = n * entre;
  return {
    h: passo * partes.length,
    pinta: (y) => {
      usar(n);
      c.fillStyle = cor;
      c.textAlign = centro ? "center" : "left";
      c.textBaseline = "alphabetic";
      partes.forEach((p, i) => {
        const base = y + passo * i + passo / 2 + n * 0.355;
        if (brilho) {
          c.shadowColor = brilho;
          c.shadowBlur = n * 0.32;
          c.fillText(p, centro ? x + larg / 2 : x, base);
        }
        c.shadowColor = "transparent";
        c.shadowBlur = 0;
        c.fillText(p, centro ? x + larg / 2 : x, base);
      });
      c.textAlign = "left";
    },
  };
}

const vao = (h: number): Bloco => ({ h, pinta: () => {} });
/** Blocos lado a lado, alinhados pelo meio. */
const linha = (h: number, itens: Array<{ b: Bloco }>): Bloco => ({ h, pinta: (y) => itens.forEach(({ b }) => b.pinta(y + (h - b.h) / 2)) });
const coluna = (itens: Bloco[]): Bloco => ({
  h: itens.reduce((s, b) => s + b.h, 0),
  pinta: (y) => {
    for (const b of itens) {
      b.pinta(y);
      y += b.h;
    }
  },
});

type Fotos = Map<string, HTMLImageElement | null>;

function blocoCapa(c: Ctx, cores: CoresWrapped, img: HTMLImageElement | null | undefined, x: number, lado: number, raio = 0, giro = 0, nome = ""): Bloco {
  return {
    h: lado,
    pinta: (y) => {
      c.save();
      c.translate(x + lado / 2, y + lado / 2);
      c.rotate((giro * Math.PI) / 180);
      c.translate(-lado / 2, -lado / 2);
      caminho(c, lado, lado, raio);
      c.clip();
      c.fillStyle = comAlfa(cores.texto, 0.1);
      c.fillRect(0, 0, lado, lado);
      if (img) cobrir(c, img, 0, 0, lado, lado);
      else if (nome) {
        c.font = `900 ${lado * 0.42}px ${FONTE}`;
        c.fillStyle = cores.texto;
        c.textAlign = "center";
        c.fillText(inicial(nome), lado / 2, lado * 0.65);
        c.textAlign = "left";
      }
      c.restore();
    },
  };
}

/** A carta inclinada, com as medidas de `CartaWrapped`. */
function blocoCarta(c: Ctx, cores: CoresWrapped, p: PecaWrapped & { cena: Extract<Cena, { tipo: "carta" }> }, img: HTMLImageElement | null | undefined, x: number, w: number): Bloco {
  const h = (w * 7) / 5;
  const u = w / 100;
  const cor = cores[p.cena.acento];
  return {
    h,
    pinta: (y) => {
      c.save();
      c.translate(x + w / 2, y + h / 2);
      c.rotate((-2.4 * Math.PI) / 180);
      c.translate(-w / 2, -h / 2);
      caminho(c, w, h, 6 * u, 22 * u);
      c.clip();
      c.fillStyle = degrade(c, w, h, 152, [[0, mistura(cor, cores.palco, 0.46)], [0.52, mistura(cor, cores.palco, 0.26)], [1, cores.palco]]);
      c.fillRect(0, 0, w, h);

      const aba = 8.2 * u;
      c.save();
      c.translate(w - aba, 0);
      c.fillStyle = degrade(c, aba, h, 190, [[0, cores.brilho], [1, mistura(cor, cores.brilho, 0.32)]]);
      c.fillRect(0, 0, aba, h);
      c.fillStyle = comAlfa(cores["texto-aba"], 0.3);
      c.fillRect(0, 4 * u, 2, h - 8 * u);
      c.rotate(Math.PI / 2);
      c.fillStyle = cores["texto-aba"];
      c.textBaseline = "middle";
      c.font = `900 ${2.9 * u}px ${FONTE}`;
      c.fillText(`${p.ano} WRAPPED`, 6 * u, -aba / 2);
      c.font = `700 ${2.6 * u}px ${FONTE}`;
      c.textAlign = "right";
      c.fillText(p.cena.aba.toUpperCase(), h - 6 * u, -aba / 2);
      c.textAlign = "left";
      c.restore();

      const d = 67 * u;
      c.save();
      c.translate(5 * u, 5 * u);
      c.beginPath();
      c.arc(d / 2, d / 2, d / 2, 0, Math.PI * 2);
      c.fillStyle = degrade(c, d, d, 150, [[0, mistura(cor, cores.brilho, 0.92)], [0.62, cor], [1, mistura(cor, cores.palco, 0.64)]]);
      c.fill();
      c.save();
      c.clip();
      if (img) cobrir(c, img, 0, 0, d, d);
      else {
        c.fillStyle = cores.palco;
        c.font = `900 ${30 * u}px ${FONTE}`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(p.artista.trim().charAt(0).toUpperCase(), d / 2, d / 2);
      }
      c.restore();
      c.beginPath();
      c.arc(d / 2, d / 2, d / 2 - 0.35 * u, 0, Math.PI * 2);
      c.strokeStyle = cores.aro;
      c.lineWidth = 0.7 * u;
      c.stroke();
      c.restore();

      const larg = w - 16 * u;
      const cel = p.cena.metricas.length > 1 ? larg / 2 : larg;
      const pe = p.cena.metricas.slice(0, 2).map((m, i) =>
        coluna([
          blocoTexto(c, m.rotulo.toUpperCase(), { x: 5 * u + cel * i, larg: cel - 3 * u, tam: Math.max(24, 2.9 * u), cor: cores["texto-fraco"], linhas: 1, entre: 1.4 }),
          blocoTexto(c, m.valor, { x: 5 * u + cel * i, larg: cel - 3 * u, tam: 9.1 * u, cor, linhas: 1, entre: 1 }),
        ]),
      );
      const nome = blocoTexto(c, p.artista.toUpperCase(), { x: 5 * u, larg, tam: 18.8 * u, cor: cores.texto, linhas: 2, entre: 1.04 });
      const altoPe = Math.max(0, ...pe.map((b) => b.h));
      let base = h - 5 * u - altoPe;
      for (const b of pe) b.pinta(base);
      base -= 2.5 * u;
      c.fillStyle = cores.linha;
      c.fillRect(5 * u, base, larg, 2);
      nome.pinta(base - 3.5 * u - nome.h);
      c.restore();
    },
  };
}

const LADO_DA_CAPA = [24, 21.6, 19.4, 17.4, 15.6];

function blocosDaCena(c: Ctx, cores: CoresWrapped, p: PecaWrapped, fotos: Fotos, w: number, alto: number): Bloco[] {
  const { cena } = p;
  const cor = cores[cena.acento];
  const cw = w / 100;
  const ch = alto / 100;
  const x = 6 * cw;
  const larg = w - 2 * x;
  const titulo = (t: string) => blocoTexto(c, t, { x, larg, tam: Math.min(7.4 * cw, 5 * ch), cor, centro: true });

  switch (cena.tipo) {
    case "carta": {
      const lado = Math.min(80 * cw, 58 * ch);
      return [titulo(`Meu ${p.ano} no Empire`), vao(3.5 * ch), blocoCarta(c, cores, { ...p, cena }, p.foto ? fotos.get(p.foto) : null, (w - lado) / 2, lado)];
    }
    case "numero":
      return [
        titulo(cena.titulo),
        vao(3 * ch),
        blocoTexto(c, cena.numero, { x, larg, tam: Math.min(40 * cw, 30 * ch), cor, linhas: 1, centro: true, entre: 0.95, brilho: comAlfa(cor, 0.6) }),
        vao(3 * ch),
        blocoTexto(c, cena.frase, { x: x + 6 * cw, larg: larg - 12 * cw, tam: Math.min(4.8 * cw, 3.2 * ch), cor, peso: 500, linhas: 4, centro: true, entre: 1.32 }),
      ];
    case "obra": {
      const lado = Math.min(66 * cw, 46 * ch);
      const cel = larg / cena.metricas.length;
      const metricas = cena.metricas.map((m, i) =>
        coluna([
          blocoTexto(c, m.rotulo, { x: x + cel * i, larg: cel - 16, tam: 3.1 * cw, cor: cores["texto-fraco"], peso: 700, linhas: 1, centro: true, entre: 1.4 }),
          blocoTexto(c, m.valor, { x: x + cel * i, larg: cel - 16, tam: 7.2 * cw, cor, linhas: 1, centro: true, entre: 1.15 }),
        ]),
      );
      return [
        titulo(cena.titulo),
        vao(3.4 * ch),
        cena.redonda
          ? blocoCapa(c, cores, fotos.get(cena.capa), (w - lado) / 2, lado, lado / 2, 0, cena.nome)
          : blocoCapa(c, cores, fotos.get(cena.capa), (w - lado) / 2, lado, 3 * cw, -2.4),
        vao(3.6 * ch),
        blocoTexto(c, cena.nome, { x, larg, tam: Math.min(9 * cw, 6 * ch), cor: cores.texto, centro: true, entre: 1.05 }),
        ...(cena.credito ? [blocoTexto(c, cena.credito, { x, larg, tam: 4 * cw, cor: cores["texto-fraco"], peso: 500, centro: true, entre: 1.3 })] : []),
        ...(metricas.length ? [vao(2.4 * ch), linha(Math.max(...metricas.map((b) => b.h)), metricas.map((b) => ({ b })))] : []),
      ];
    }
    case "lista":
      return [
        titulo(cena.titulo),
        vao(3 * ch),
        ...cena.linhas.map((l, i) => {
          const cheia = listaCheia(cena);
          const lado = LADO_DA_CAPA[i]! * Math.min(cw * (cheia ? 1 : 1.3), ch * (cheia ? 0.76 : 0.95));
          const esq = x + (cena.numerada ? 8 * cw : 0);
          const tx = esq + lado + 3.4 * cw;
          const texto = coluna([
            blocoTexto(c, l.titulo, { x: tx, larg: w - x - tx, tam: (5.4 - i * 0.25) * cw, cor, entre: 1.1 }),
            vao(0.4 * ch),
            blocoTexto(c, l.nota, { x: tx, larg: w - x - tx, tam: 3.4 * cw, cor: cores["texto-fraco"], peso: 500, entre: 1.25 }),
          ]);
          return linha(Math.max(lado, texto.h), [
            ...(cena.numerada ? [{ b: blocoTexto(c, String(i + 1), { x, larg: 7 * cw, tam: 5 * cw, cor, peso: 500, linhas: 1 }) }] : []),
            { b: blocoCapa(c, cores, fotos.get(l.capa), esq, lado, cena.redonda ? lado / 2 : 0, 0, cena.redonda ? l.titulo : "") },
            { b: texto },
          ]);
        }),
      ];
    case "resumo": {
      const lado = Math.min(46 * cw, 32 * ch);
      const vaoCol = 5 * cw;
      const cel = (larg - vaoCol * (cena.colunas.length - 1)) / cena.colunas.length;
      const colunas = cena.colunas.map((col, i) => {
        const cx = x + (cel + vaoCol) * i;
        return coluna([
          blocoTexto(c, col.titulo, { x: cx, larg: cel, tam: 3.1 * cw, cor: cores["texto-fraco"], peso: 700, linhas: 1, entre: 1.6 }),
          ...col.linhas.map((l, n) => {
            const texto = blocoTexto(c, l, { x: cx + 5 * cw, larg: cel - 5 * cw, tam: 3.9 * cw, cor, linhas: 3, entre: 1.15 });
            const num = blocoTexto(c, String(n + 1), { x: cx, larg: 4 * cw, tam: 3.9 * cw, cor, peso: 500, linhas: 1, entre: 1.15 });
            return { h: texto.h + 0.9 * ch, pinta: (y: number) => { num.pinta(y); texto.pinta(y); } };
          }),
        ]);
      });
      const alturaCol = Math.max(...colunas.map((b) => b.h));
      const celM = larg / cena.metricas.length;
      const metricas = cena.metricas.map((m, i) =>
        coluna([
          blocoTexto(c, m.rotulo, { x: x + celM * i, larg: celM - 16, tam: 2.9 * cw, cor: cores["texto-fraco"], peso: 700, linhas: 1, entre: 1.4 }),
          blocoTexto(c, m.valor, { x: x + celM * i, larg: celM - 16, tam: 6 * cw, cor, linhas: 1, entre: 1.15 }),
        ]),
      );
      const altoM = Math.max(...metricas.map((b) => b.h));
      return [
        titulo(cena.titulo),
        vao(2.6 * ch),
        blocoCapa(c, cores, fotos.get(cena.capa), (w - lado) / 2, lado, 3 * cw),
        vao(2.6 * ch),
        // Alinhadas em cima, e não pelo meio: uma lista pode ser mais curta que a outra.
        { h: alturaCol, pinta: (y) => colunas.forEach((b) => b.pinta(y)) },
        vao(2 * ch),
        { h: 2, pinta: (y) => { c.fillStyle = cores.linha; c.fillRect(x, y, larg, 2); } },
        vao(1.6 * ch),
        linha(altoM, metricas.map((b) => ({ b }))),
      ];
    }
    case "colocacoes":
      return [
        titulo(cena.titulo),
        vao(2.6 * ch),
        ...cena.linhas.map((l, i) => {
          const tx = x + 23 * cw;
          const texto = coluna([
            blocoTexto(c, l.rotulo, { x: tx, larg: w - x - tx, tam: 4.3 * cw, cor: cores.texto, entre: 1.2 }),
            ...(l.recorte ? [blocoTexto(c, l.recorte, { x: tx, larg: w - x - tx, tam: 3.4 * cw, cor: cores["texto-fraco"], peso: 500, entre: 1.35 })] : []),
          ]);
          const pos = blocoTexto(c, `${l.pos}º`, { x, larg: 20 * cw, tam: Math.min(10.5 * cw, 7.4 * ch), cor, linhas: 1, entre: 1 });
          const h = Math.max(texto.h, pos.h) + 2.4 * ch;
          const b = linha(h, [{ b: pos }, { b: texto }]);
          return {
            h,
            pinta: (y: number) => {
              if (i) {
                c.fillStyle = cores.linha;
                c.fillRect(x, y, larg, 2);
              }
              b.pinta(y);
            },
          };
        }),
      ];
  }
}

/** O que fica reservado em cima e embaixo; no stories o app da rede cobre as pontas. */
const RESERVA: Record<FormatoCartao, { topo: number; pe: number }> = { feed: { topo: 84, pe: 130 }, stories: { topo: 230, pe: 290 } };

export function pintarCena(c: Ctx, cores: CoresWrapped, p: PecaWrapped, fotos: Fotos, formato: FormatoCartao) {
  const { w, h } = MEDIDAS[formato];
  const { topo, pe } = RESERVA[formato];
  const alto = h - topo - pe;
  const blocos = coluna(blocosDaCena(c, cores, p, fotos, w, alto));
  // Uma cena com nomes compridos pode passar da altura: encolhe inteira.
  const k = Math.min(1, alto / blocos.h);
  c.save();
  c.translate((w * (1 - k)) / 2, topo + (alto - blocos.h * k) / 2);
  c.scale(k, k);
  blocos.pinta(0);
  c.restore();

  const cor = cores[p.cena.acento];
  const marca = `Wrapped Empire ${p.ano}`;
  c.font = `900 34px ${FONTE}`;
  const larg = c.measureText(marca).width;
  const y = h - pe + (formato === "feed" ? 44 : 30);
  blocoTexto(c, marca, { x: w - 65 - larg, larg: larg + 4, tam: 34, cor, linhas: 1 }).pinta(y);
  blocoTexto(c, p.artista, { x: 65, larg: w - 170 - larg, tam: 34, cor, linhas: 1 }).pinta(y);
}

export async function desenharCenaWrapped(p: PecaWrapped, formato: FormatoCartao, canvas: HTMLCanvasElement): Promise<boolean> {
  const { cena } = p;
  const capas = cena.tipo === "carta" ? [p.foto] : cena.tipo === "obra" || cena.tipo === "resumo" ? [cena.capa] : cena.tipo === "lista" ? cena.linhas.map((l) => l.capa) : [];
  const unicas = [...new Set(capas.filter((u): u is string => !!u))];
  // Pelo proxy do app: imagem de outra origem sujaria o canvas e o PNG não sairia.
  const [fotos] = await Promise.all([
    Promise.all(unicas.map(async (u) => [u, await carregarImagem(driveRawImg(u) ?? u)] as const)),
    document.fonts.load(`900 48px ${FONTE}`).catch(() => []),
    document.fonts.load(`500 48px ${FONTE}`).catch(() => []),
  ]);
  // Só agora o canvas muda: trocar de formato no meio não deixa meia imagem.
  const { w, h } = MEDIDAS[formato];
  const c = canvas.getContext("2d");
  if (!c) return false;
  canvas.width = w;
  canvas.height = h;
  const cores = coresDoWrapped();
  c.fillStyle = cores.palco;
  c.fillRect(0, 0, w, h);
  await pintarAurora(c, cena.acento, w, Math.round(h * (cena.tipo === "carta" ? 0.17 : 0.24)));
  pintarCena(c, cores, p, new Map(fotos), formato);
  return true;
}
