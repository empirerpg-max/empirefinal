import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { passo, prender, semente } from "../motion/curvas";
import clipes from "./clipes.json";
import * as R from "./roteiro";

/** Que clipe vai em cada ladrilho. O das paradas é o delas; os outros, sorteados sem repetir vizinho. */
const MAPA: number[][] = (() => {
  const sorte = semente(26);
  const paradas = new Map(R.PARADAS.map((p) => [p.em.join(), clipes.indexOf(p.clipe)]));
  const m: number[][] = [];
  for (let l = 0; l < R.LINHAS; l++) {
    m.push([]);
    for (let c = 0; c < R.COLUNAS; c++) {
      const fixo = paradas.get(`${c - (R.COLUNAS - 1) / 2},${l - (R.LINHAS - 1) / 2}`);
      // Três para cada lado e duas fileiras acima: repetição perto o olho pega.
      const perto = [0, 1, 2].flatMap((a) => [-3, -2, -1, 0, 1, 2, 3].map((d) => m[l - a]?.[c + d]));
      let n = fixo ?? Math.floor(sorte() * clipes.length);
      while (fixo === undefined && perto.includes(n)) n = Math.floor(sorte() * clipes.length);
      m[l]!.push(n);
    }
  }
  return m;
})();

const LETRA = 640;
const ESPACO = -0.055;
const [CL, CA] = [480, 270];
const DE_PAREDE = (R.ABRE - 0.5) * R.FPS;
const SOBRA = 1.24;

/**
 * A parede de clipes. Longe, o que está fora do "2026" se apaga e sobra só o
 * número, recortado no desenho exato da fonte.
 */
export const Parede: React.FC<{ quadro: number }> = ({ quadro }) => {
  const tela = useRef<HTMLCanvasElement>(null);
  const numero = useRef<HTMLCanvasElement | null>(null);
  const imagens = useRef<Record<string, CanvasImageSource>>({});
  const t = quadro / R.FPS;

  // O número é desenhado em canvas, que não espera a fonte: sem isto, ele sai na serifada do sistema.
  const [espera] = useState(() => delayRender("Geist 900"));
  const [fonte, setFonte] = useState(false);
  useEffect(() => {
    document.fonts.load(`900 ${LETRA}px "Geist Variable"`, "2026").then((f) => {
      if (!f.length) throw new Error("a Geist não carregou");
      setFonte(true);
      continueRender(espera);
    });
  }, [espera]);

  const pintar = useCallback(() => {
    const cv = tela.current;
    const parede = imagens.current.parede;
    if (!cv || !parede) return;
    const [w, h] = [cv.width, cv.height];
    numero.current ??= Object.assign(document.createElement("canvas"), { width: w, height: h });
    const resto = 1 - passo(t, R.REVELA - 2.1, R.REVELA - 0.35);

    const ladrilhos = (g: CanvasRenderingContext2D, s: number) => {
      const c = R.camera(s);
      const [pl, pa] = [R.LADRILHO.l * c.escala, R.LADRILHO.a * c.escala];
      const vao = Math.max(1.1, pl * 0.014);
      const canto = pl > 150 ? pl * 0.018 : 0;
      const x0 = w / 2 - c.x * c.escala - (R.COLUNAS * pl) / 2;
      const y0 = h / 2 - c.y * c.escala - (R.LINHAS * pa) / 2;
      for (let l = Math.max(0, Math.floor(-y0 / pa)); l < R.LINHAS && y0 + l * pa < h; l++) {
        for (let k = Math.max(0, Math.floor(-x0 / pl)); k < R.COLUNAS && x0 + k * pl < w; k++) {
          const i = MAPA[l]![k]!;
          const alvo = [x0 + k * pl + vao / 2, y0 + l * pa + vao / 2, pl - vao, pa - vao] as const;
          const parada = R.PARADAS.findIndex((p) => p.em[0] === k - (R.COLUNAS - 1) / 2 && p.em[1] === l - (R.LINHAS - 1) / 2);
          const alta = pl > CL && parada >= 0 ? imagens.current[`parada${parada}`] : undefined;
          if (canto) {
            g.save();
            g.beginPath();
            g.roundRect(...alvo, canto);
            g.clip();
          }
          if (alta) g.drawImage(alta, ...alvo);
          else g.drawImage(parede, (i % 7) * CL + 1, Math.floor(i / 7) * CA + 1, CL - 2, CA - 2, ...alvo);
          if (canto) g.restore();
        }
      }
    };

    const g = cv.getContext("2d")!;
    g.globalAlpha = 1;
    g.clearRect(0, 0, w, h);
    if (resto > 0) {
      // Obturador: na troca rápida, o quadro é a média de vários instantes.
      const [a, b] = [R.camera(t), R.camera(t + 0.5 / R.FPS)];
      const anda = Math.hypot((b.x - a.x) * a.escala, (b.y - a.y) * a.escala);
      const n = Math.min(14, Math.max(1, Math.round(anda / 9)));
      for (let i = 0; i < n; i++) {
        g.globalAlpha = 1 / (i + 1);
        ladrilhos(g, t + (i / n) * (0.5 / R.FPS));
      }
      g.globalAlpha = 1;
      if (resto < 1) {
        g.fillStyle = `rgb(12 14 20 / ${1 - resto})`;
        g.fillRect(0, 0, w, h);
      }
    }
    if (resto < 1) {
      const nc = numero.current;
      const n = nc.getContext("2d")!;
      const c = R.camera(t);
      n.globalCompositeOperation = "source-over";
      n.fillStyle = "#f9fdfe";
      n.fillRect(0, 0, w, h);
      ladrilhos(n, t);
      // Um véu claro por cima dos clipes: o número precisa ler como número, mesmo em clipe escuro.
      const luz = 0.2 + 0.5 * Math.exp(-Math.max(0, t - R.REVELA) * 3) * passo(t, R.REVELA - 0.02, R.REVELA);
      n.globalCompositeOperation = "screen";
      n.fillStyle = `rgb(${Math.round(205 * luz)} ${Math.round(185 * luz)} ${Math.round(255 * luz)})`;
      n.fillRect(0, 0, w, h);
      // As quatro cores do Wrapped atravessam o número: é ele, e não um mosaico qualquer.
      const cores = n.createLinearGradient(w / 2 - 760, h / 2 + 200, w / 2 + 760, h / 2 - 200);
      ["#ed957f", "#f7c242", "#d5ed8f", "#a8a7fb", "#ed957f"].forEach((c2, i) => cores.addColorStop(prender(i / 4 + 0.03 * Math.sin(t * 0.9 + i)), c2));
      n.globalCompositeOperation = "overlay";
      n.globalAlpha = 0.75 * passo(t, R.REVELA - 0.02, R.REVELA + 0.1);
      n.fillStyle = cores;
      n.fillRect(0, 0, w, h);
      n.globalAlpha = 1;
      n.globalCompositeOperation = "destination-in";
      n.setTransform(c.escala, 0, 0, c.escala, w / 2 - c.x * c.escala, h / 2 - c.y * c.escala);
      n.font = `900 ${LETRA}px "Geist Variable"`;
      n.letterSpacing = `${LETRA * ESPACO}px`;
      n.textAlign = "center";
      n.textBaseline = "alphabetic";
      n.fillText("2026", (LETRA * ESPACO) / -2, LETRA * 0.355);
      n.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1 - resto;
      g.drawImage(nc, 0, 0);
      g.globalAlpha = 1;
    }
  }, [t, fonte]);
  useLayoutEffect(pintar, [pintar]);
  const chegou = (nome: string) => (img: CanvasImageSource) => {
    imagens.current[nome] = img;
    pintar();
  };

  const c = R.camera(t);
  return (
    <>
      <div style={{ position: "absolute", visibility: "hidden" }}>
        <Sequence from={DE_PAREDE} layout="none">
          <OffthreadVideo muted src={staticFile("abertura/parede.mp4")} onVideoFrame={chegou("parede")} />
        </Sequence>
        {R.PARADAS.map((p, i) => {
          const de = Math.round((p.chega - 0.5) * R.FPS);
          const prox = R.PARADAS[i + 1];
          return (
            <Sequence key={p.clipe} from={de} durationInFrames={Math.round((prox ? prox.chega + 0.55 : R.RECUA + 3.5) * R.FPS) - de} layout="none">
              <OffthreadVideo muted src={staticFile(`abertura/parada${i}.mp4`)} onVideoFrame={chegou(`parada${i}`)} />
            </Sequence>
          );
        })}
      </div>
      <AbsoluteFill style={{ perspective: 1900, alignItems: "center", justifyContent: "center" }}>
        <canvas ref={tela} width={Math.round(1920 * SOBRA)} height={Math.round(1080 * SOBRA)} style={{ flex: "none", transform: `rotateY(${c.giro}deg) rotateX(${c.tomba}deg)` }} />
      </AbsoluteFill>
    </>
  );
};

/** A luz da aurora que sai de trás do número quando ele se forma. */
export const Clarao: React.FC<{ t: number }> = ({ t }) => (
  <div
    style={{
      position: "absolute", left: 0, right: 0, top: 540 - LETRA * 0.5, textAlign: "center", fontSize: LETRA, lineHeight: 1, fontWeight: 900, letterSpacing: `${ESPACO}em`, textIndent: `${-ESPACO}em`,
      color: "transparent", backgroundImage: `url(${staticFile("aurora-16x9.webp")})`, backgroundSize: "150% auto", backgroundPosition: `${30 + t * 1.5}% 40%`, backgroundClip: "text", WebkitBackgroundClip: "text",
      filter: `blur(${46 + 10 * Math.sin(t * 2)}px) saturate(1.5) brightness(1.5)`, transform: `scale(${R.camera(t).escala * 1.03})`,
      opacity: prender((t - R.REVELA + 0.03) * 30) * (0.5 + 0.5 * Math.exp(-Math.max(0, t - R.REVELA) * 1.6)),
    }}
  >
    2026
  </div>
);
