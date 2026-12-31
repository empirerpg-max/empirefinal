import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill } from "remotion";
import { semente } from "../motion/curvas";

// A troca de pessoa, medida quadro a quadro nos dois reels que o dono trouxe
// (docs/wrapped/analise-reels-transformacao.md).
//
// ENTRA (13 quadros): a pessoa nova já está embaixo no primeiro quadro; o
// defeito só cobre a costura. São 5 quadros sujos, 3 limpos e 5 sujos. É a pausa
// limpa no meio que faz o olho acreditar.
// SAI (14 quadros): outro defeito, de TV antiga: linhas, chuvisco e azul. Só o
// último quadro mistura os dois rostos.
export const ENTRA = 13;
export const SAI = 14;

const VIVAS = ["#3bff2e", "#00f0c8", "#c800c8", "#e00030", "#ff8a00", "#e6f23c", "#1f6bff"];
const CINZA = "#625b57";

interface Sujeira {
  /** Negativo da imagem, de 0 a 1. */
  neg?: number;
  /** Quanto a imagem some no cinza. */
  lava?: number;
  cores?: number;
  cinzas?: number;
  roxas?: number;
  /** Faixas esticadas: [topo %, altura %, matiz]. */
  estica?: [number, number, number][];
}
const LIMPO: Sujeira = {};
const ENTRADA: Sujeira[] = [
  { lava: 0.12, cores: 7, cinzas: 6, estica: [[54, 15, 34]] },
  { neg: 1, lava: 0.2, cores: 6, cinzas: 5 },
  { lava: 0.62, cinzas: 5, estica: [[80, 17, 172]] },
  { lava: 0.86, cinzas: 5, roxas: 9 },
  { cores: 4, roxas: 8, estica: [[24, 24, 72]] },
  LIMPO, LIMPO, LIMPO,
  { cores: 6, cinzas: 7, estica: [[76, 19, 76]] },
  { cinzas: 6, roxas: 4 },
  { cores: 5, cinzas: 3, estica: [[36, 27, 88]] },
  { cinzas: 4, estica: [[70, 14, 222]] },
  { cinzas: 2, estica: [[42, 22, 118]] },
];

const faixa = (y: number, h: number, x: number, w: number, extra: CSSProperties, chave: string) => (
  <div key={chave} style={{ position: "absolute", top: `${y}%`, height: `${h}%`, left: `${x}%`, width: `${w}%`, ...extra }} />
);

/** Um pedaço da imagem esticado de lado a lado: listras do mesmo matiz e uns cacos. */
const Esticada: React.FC<{ y: number; h: number; matiz: number; s: number }> = ({ y, h, matiz, s }) => {
  const r = semente(s);
  const listras = Array.from({ length: 11 }, () => 34 + r() * 44);
  const cor = listras.map((l, i) => `hsl(${matiz} ${42 + (i % 3) * 14}% ${l}%) ${(i / 11) * 100}% ${((i + 1) / 11) * 100}%`).join(", ");
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: `${y}%`, height: `${h}%`, background: `linear-gradient(180deg, ${cor})`, opacity: 0.94 }}>
      {Array.from({ length: 9 }, (_, i) => faixa(r() * 88, 8 + r() * 16, r() * 97, 0.7 + r() * 1.5, { background: r() > 0.5 ? "rgb(20 18 16 / 0.8)" : `hsl(${matiz + 70} 40% 78% / 0.85)` }, `c${i}`))}
    </div>
  );
};

export const Defeito: React.FC<{ d: Sujeira; s: number; children: ReactNode }> = ({ d, s, children }) => {
  const r = semente(s * 97 + 13);
  // As quebras caem em poucas colunas, como bloco de vídeo corrompido.
  const colunas = [0, 26, 43, 60, 81, 100];
  const blocos: ReactNode[] = [];
  for (let i = 0; i < (d.cinzas ?? 0); i++) {
    const a = r() > 0.45 ? 0 : colunas[1 + Math.floor(r() * 3)]!;
    blocos.push(faixa(r() * 94, 0.8 + r() * (i < 2 ? 6 : 2.4), a, r() > 0.4 ? 100 - a : 48, { background: CINZA, filter: `brightness(${0.62 + r() * 1})` }, `z${i}`));
  }
  for (let i = 0; i < (d.cores ?? 0); i++) {
    const y = r() * 94, h = 1.6 + r() * 3.6;
    const de = Math.floor(r() * 3), ate = Math.min(5, de + 1 + Math.floor(r() * 3));
    for (let k = de; k < ate; k++) blocos.push(faixa(y + (k % 2) * h * 0.35, h, colunas[k]!, colunas[k + 1]! - colunas[k]!, { background: VIVAS[Math.floor(r() * VIVAS.length)] }, `v${i}-${k}`));
  }
  for (let i = 0; i < (d.roxas ?? 0); i++) {
    const y = i < 3 ? 2 + r() * 8 : 52 + r() * 18;
    for (let k = 0; k < 3; k++) blocos.push(faixa(y, 0.5 + r() * 0.5, r() * 60, 14 + r() * 40, { background: "#4a2ba8" }, `r${i}-${k}`));
  }
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ filter: d.neg ? `invert(${d.neg}) saturate(0.7)` : undefined }}>{children}</AbsoluteFill>
      <AbsoluteFill style={{ background: CINZA, opacity: d.lava ?? 0 }} />
      {d.estica?.map(([y, h, m], i) => <Esticada key={i} y={y} h={h} matiz={m} s={s * 31 + i} />)}
      {blocos}
    </AbsoluteFill>
  );
};

/** Chuvisco de fita: ruído esticado na horizontal. */
const Chuvisco: React.FC<{ s: number; azul?: boolean }> = ({ s, azul }) => (
  <svg width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
    <filter id={`ch${s}`} x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.028 0.42" numOctaves={2} seed={s} />
      <feColorMatrix values={azul ? "0 0 0 0 0.29  0 0 0 0 0.2  0 0 0 0 0.86  2.6 0 0 0 -0.72" : "0 0 0 0 0.72  0 0 0 0 0.7  0 0 0 0 0.68  2.6 0 0 0 -0.95"} />
    </filter>
    <rect width="100%" height="100%" fill={azul ? "#150b52" : "#171412"} />
    <rect width="100%" height="100%" filter={`url(#ch${s})`} />
  </svg>
);

const LINHAS: CSSProperties = { background: "repeating-linear-gradient(180deg, rgb(0 0 0 / 0.72) 0 4.6px, rgb(255 255 255 / 0.05) 4.6px 9.3px)" };
type Fita = { blocos?: [number, number, number, number, "claro" | "azul" | "escuro"][]; chuva?: "cinza" | "azul"; janela?: [number, number] };
const SAIDA: Fita[] = [
  {},
  { blocos: [[14, 20, 24, 70, "escuro"], [34, 20, 24, 70, "claro"]] },
  { blocos: [[0, 20, 38, 62, "azul"], [44, 20, 0, 34, "azul"], [44, 20, 52, 48, "azul"], [84, 16, 52, 48, "azul"]] },
  { chuva: "cinza", janela: [44, 18] },
  {},
  { chuva: "azul", janela: [58, 14] },
  { blocos: [[28, 20, 94, 6, "claro"], [50, 20, 24, 76, "escuro"], [88, 12, 24, 76, "azul"]] },
  {},
  { blocos: [[16, 20, 22, 70, "claro"], [60, 11, 30, 40, "escuro"]] },
  {},
  { blocos: [[2, 11, 70, 30, "azul"], [51, 20, 0, 100, "azul"]] },
  { chuva: "cinza", janela: [38, 26] },
  { chuva: "azul" },
  {},
];
const PINTA = { claro: "rgb(236 232 226)", azul: "rgb(28 14 150 / 0.92)", escuro: "rgb(20 17 15 / 0.72)" };

const Desliga: React.FC<{ q: number; de: ReactNode; para: ReactNode }> = ({ q, de, para }) => {
  const f = SAIDA[q]!;
  return (
    <AbsoluteFill>
      {de}
      {q === SAI - 1 && <AbsoluteFill style={{ opacity: 0.5 }}>{para}</AbsoluteFill>}
      {f.chuva && (
        <AbsoluteFill style={{ clipPath: f.janela ? `polygon(0 0, 100% 0, 100% ${f.janela[0]}%, 74% ${f.janela[0]}%, 74% ${f.janela[0] + f.janela[1]}%, 100% ${f.janela[0] + f.janela[1]}%, 100% 100%, 0 100%, 0 ${f.janela[0] + f.janela[1]}%, 30% ${f.janela[0] + f.janela[1]}%, 30% ${f.janela[0]}%, 0 ${f.janela[0]}%)` : undefined }}>
          <Chuvisco s={q + 3} azul={f.chuva === "azul"} />
        </AbsoluteFill>
      )}
      {f.blocos?.map(([y, h, x, w, c], i) => faixa(y, h, x, w, { background: PINTA[c] }, `b${i}`))}
      <AbsoluteFill style={{ ...LINHAS, opacity: q === 0 ? 0.35 : 1 }} />
    </AbsoluteFill>
  );
};

/**
 * Troca `eu` por `artista` em `vira` e devolve em `volta`. Fora das trocas, a
 * imagem passa intacta.
 */
export const Troca: React.FC<{ q: number; vira: number; volta: number; eu: ReactNode; artista: ReactNode }> = ({ q, vira, volta, eu, artista }) => {
  if (q < vira || q >= volta) return <>{eu}</>;
  if (q < vira + ENTRA) return <Defeito d={ENTRADA[q - vira]!} s={q - vira + 1}>{artista}</Defeito>;
  if (q >= volta - SAI) return <Desliga q={q - (volta - SAI)} de={artista} para={eu} />;
  return <>{artista}</>;
};
