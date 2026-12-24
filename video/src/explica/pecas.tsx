import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { mola, passo, prender } from "../motion/curvas";

export const cor = (nome: string): string => `var(--wrapped-${nome})`;

const TITULO: CSSProperties = { fontWeight: 900, letterSpacing: "-0.05em", lineHeight: 1, whiteSpace: "nowrap" };

/** Sobe de trás de uma linha, sem passar do ponto. */
export const Sobe: React.FC<{ t: number; de: number; children: ReactNode; style?: CSSProperties }> = ({ t, de, children, style }) => (
  <div style={{ overflow: "hidden", whiteSpace: "nowrap", padding: "0 0.1em 0.16em", margin: "0 -0.1em -0.16em", ...style }}>
    <div style={{ transform: `translateY(${(1 - mola(t - de, 11, 1)) * 125}%)` }}>{children}</div>
  </div>
);

/** Duas linhas desencontradas: uma na margem esquerda, outra na direita. */
export const Titulo: React.FC<{ t: number; de?: number; topo?: number; tam?: number; l1: string; l2: string }> = ({ t, de = -0.08, topo = 205, tam = 132, l1, l2 }) => (
  <div style={{ position: "absolute", left: 72, right: 72, top: topo, fontSize: tam, ...TITULO }}>
    <Sobe t={t} de={de}>{l1}</Sobe>
    <Sobe t={t} de={de + 0.18} style={{ textAlign: "right" }}>{l2}</Sobe>
  </div>
);

/** A cor da cena seguinte nasce de um ponto da anterior e toma a tela. */
export const Inunda: React.FC<{ t: number; de: number; origem: [number, number]; fundo: string; children?: ReactNode }> = ({ t, de, origem, fundo, children }) => {
  const k = passo(t, de, de + 0.62);
  if (k <= 0) return null;
  const longe = Math.max(...[0, 1080].flatMap((x) => [0, 1920].map((y) => Math.hypot(x - origem[0], y - origem[1]))));
  return (
    <AbsoluteFill style={{ background: fundo, clipPath: k < 1 ? `circle(${(1 - Math.pow(1 - k, 3)) * longe * 1.02}px at ${origem[0]}px ${origem[1]}px)` : undefined }}>
      {children}
    </AbsoluteFill>
  );
};

/** A faixa de aurora do alto, a mesma das telas do app. */
export const Aurora: React.FC<{ t: number; giro?: number; altura?: number; forca?: number }> = ({ t, giro = 0, altura = 620, forca = 1 }) => (
  <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: altura, overflow: "hidden", opacity: forca, maskImage: "linear-gradient(#000 40%, transparent)", WebkitMaskImage: "linear-gradient(#000 40%, transparent)" }}>
    <Img src={staticFile("aurora-16x9.webp")} style={{ position: "absolute", width: "190%", maxWidth: "none", left: `${-28 + Math.sin(t / 4) * 9}%`, top: "-22%", filter: `hue-rotate(${giro}deg)`, transform: `scale(${1.05 + t * 0.012})` }} />
  </div>
);

export const Etiqueta: React.FC<{ t: number; de: number; fundo: string; texto: string; tam?: number; children: ReactNode; style?: CSSProperties }> = ({ t, de, fundo, texto, tam = 46, children, style }) => {
  const m = mola(t - de, 13, 0.9);
  return (
    <div style={{ display: "inline-block", background: fundo, color: texto, fontSize: tam, fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.15, borderRadius: tam * 0.6, padding: `${tam * 0.42}px ${tam * 0.75}px`, opacity: passo(t, de, de + 0.12), transform: `translateY(${(1 - m) * 70}px) scale(${0.9 + 0.1 * m})`, whiteSpace: "nowrap", ...style }}>
      {children}
    </div>
  );
};

export const LARGURA = 600;
export const ALTURA = (LARGURA * 844) / 390;

/** O celular em perspectiva, sempre vivo: ele respira, nunca para de todo. */
export const Celular: React.FC<{ t: number; de?: number; x: number; y: number; rotY: number; rotZ?: number; escala?: number; children: ReactNode; fora?: ReactNode }> = ({ t, de = 0, x, y, rotY, rotZ = 0, escala = 1, children, fora }) => {
  const m = mola(t - de, 6.5, 1);
  const borda = 18;
  return (
    <div style={{ position: "absolute", left: x - LARGURA / 2, top: y - ALTURA / 2, width: LARGURA, height: ALTURA, perspective: 2100 }}>
      <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transform: `translateY(${(1 - m) * 1500}px) scale(${escala}) rotateY(${rotY + Math.sin(t * 0.8) * 2.6 + (1 - m) * 26}deg) rotateX(${5 + Math.cos(t * 0.63) * 1.6}deg) rotateZ(${rotZ + (1 - m) * 7}deg)` }}>
        <div style={{ position: "absolute", inset: -borda, borderRadius: 92, background: "linear-gradient(140deg, #3a3d4c, #101219 34%, #0a0b10 70%, #2c2f3b)", boxShadow: "0 70px 110px -30px rgb(7 8 12 / 0.62), 0 18px 40px rgb(7 8 12 / 0.28)" }} />
        <div style={{ position: "absolute", inset: 0, borderRadius: 74, overflow: "hidden", background: cor("palco") }}>{children}</div>
        {fora}
      </div>
    </div>
  );
};

/** Uma tela dentro do celular. A nova empurra a anterior para o lado. */
export const Tela: React.FC<{ nome: string; k: number; sai: number }> = ({ nome, k, sai }) => (
  <Img src={staticFile(`explica/${nome}.jpg`)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", transform: `translateX(${(1 - k) * 100 - sai * 26}%)`, filter: sai > 0 ? `brightness(${1 - sai * 0.5})` : undefined }} />
);

/** O dedo: chega, aperta, solta. `x` e `y` em pontos da tela de 390 x 844. */
export const Dedo: React.FC<{ t: number; em: number; x: number; y: number }> = ({ t, em, x, y }) => {
  const chega = mola(t - (em - 0.55), 10, 1);
  const aperta = passo(t, em - 0.08, em + 0.04) - passo(t, em + 0.08, em + 0.26);
  const onda = passo(t, em, em + 0.5);
  const some = passo(t, em + 0.22, em + 0.42);
  if (t < em - 0.55 || (some >= 1 && onda >= 1)) return null;
  const k = LARGURA / 390;
  return (
    <div style={{ position: "absolute", left: x * k, top: y * k }}>
      <div style={{ position: "absolute", left: -90, top: -90, width: 180, height: 180, borderRadius: "50%", border: "5px solid #f9fdfe", opacity: onda > 0 ? (1 - onda) * 0.8 : 0, transform: `scale(${0.35 + onda * 0.9})` }} />
      <div style={{ position: "absolute", left: -41, top: -41, width: 82, height: 82, borderRadius: "50%", background: "rgb(249 253 254 / 0.55)", border: "3px solid rgb(249 253 254 / 0.95)", boxShadow: "0 10px 30px rgb(7 8 12 / 0.4)", opacity: prender(chega * 1.6) * (1 - some), transform: `translate(${(1 - chega) * 190}px, ${(1 - chega) * 330}px) scale(${1 - aperta * 0.24})` }} />
    </div>
  );
};
