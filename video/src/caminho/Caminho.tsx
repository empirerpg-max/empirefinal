import { Fragment } from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Fio, Sobe } from "../categoria/pecas";
import { mola, passo } from "../motion/curvas";
import type { Entregue } from "./categorias";
import * as P from "./planta";

// A entrada da Música do Ano. Passos de salto alto, as categorias da noite nas
// paredes, as luzes apagando e o telão no fundo com a única que falta.

export interface DadosDoCaminho {
  paredes: (Entregue & { proporcao: number })[];
  telao: Entregue[];
  ultima: string;
  trilha?: string;
}

const f = P.FPS;
const CENTRO_Y = 43; // o meio do telão, para a tela dele cair em cima da nossa
/** Daqui para o fundo cada parede tem poucos pontos na tela: imagem parada, sem reflexo. */
const PERTO = 5600;
const ar = (longe: number) => Math.exp(-Math.max(0, longe - 1400) / 3800);

export const Caminho: React.FC<{ dados: DadosDoCaminho }> = ({ dados }) => {
  const q = useCurrentFrame();
  const t = q / f;
  const o = P.olhoEm(t);
  return (
    <AbsoluteFill className="bg-wrapped-palco-fundo overflow-hidden">
      {t < P.CORTA && <Clarao t={t} o={o} n={dados.telao.length} />}
      <AbsoluteFill style={{ perspective: P.PERSPECTIVA, perspectiveOrigin: "50% 46%", opacity: t < P.CORTA ? 1 : 0 }}>
        <div style={{ position: "absolute", left: 960, top: 497, transformStyle: "preserve-3d", transform: `translateZ(${P.PERSPECTIVA}px) rotateY(${-o.giro}deg) translate3d(${-o.x}px, ${-o.y}px, ${o.z}px)` }}>
          <Sala t={t} z={o.z} />
          <Telao dados={dados} t={t} q={q} />
          {P.PEGADAS.map((p, j) => <Pegada key={j} p={p} t={t} z={o.z} />)}
          {dados.paredes.map((p, i) => {
            const k = Math.floor(i / 2);
            const longe = P.zDoPar(k) - o.z;
            const brilho = P.luzDoPar(t, k) * ar(longe);
            if (longe < -P.QUADRO_W / 2 || brilho < 0.004) return null;
            return <Parede key={p.categoria} p={p} lado={i % 2 ? 1 : -1} z={P.zDoPar(k)} brilho={brilho} longe={longe > PERTO} />;
          })}
        </div>
      </AbsoluteFill>
      {dados.trilha && <Audio src={staticFile(dados.trilha)} />}
    </AbsoluteFill>
  );
};

const Parede: React.FC<{ p: DadosDoCaminho["paredes"][number]; lado: -1 | 1; z: number; brilho: number; longe: boolean }> = ({ p, lado, z, brilho, longe }) => {
  const { QUADRO_W: W, QUADRO_H: H } = P;
  const forca = Math.min(1.5, brilho);
  const texto = Math.min(1, forca * 1.25);
  const estilo = { width: "100%", height: "100%", objectFit: "cover", objectPosition: p.proporcao < 1.35 ? "50% 28%" : "50% 50%" } as const;
  return (
    <div style={{ position: "absolute", width: W, height: H, left: -W / 2, top: -H / 2, transformStyle: "preserve-3d", transform: `translate3d(${lado * P.PAREDE}px, ${P.CHAO - 300 - H / 2}px, ${-z}px) rotateY(${-lado * 90}deg)` }}>
      {!longe && <Img src={staticFile(`corredor/${p.clipe}-halo.png`)} style={{ position: "absolute", left: -W * 0.5, top: -H * 0.6, width: W * 2, height: H * 2.2, maxWidth: "none", opacity: Math.min(1, forca) }} />}
      <div style={{ position: "absolute", inset: 0, filter: `brightness(${forca})`, WebkitBoxReflect: longe ? undefined : "below 600px linear-gradient(transparent 20%, rgb(0 0 0 / 0.42))" }}>
        <div style={{ position: "absolute", inset: 0, borderRadius: 34, overflow: "hidden" }}>
          {longe ? (
            <Img src={staticFile(`corredor/${p.clipe}-mini.jpg`)} style={estilo} />
          ) : (
            <Sequence from={Math.round(P.ACENDE * f)} layout="none">
              <OffthreadVideo muted src={staticFile(`corredor/${p.clipe}.mp4`)} style={estilo} />
            </Sequence>
          )}
        </div>
        <Fio raio={34} pe={0.3} />
      </div>
      <div className="text-wrapped-texto" style={{ position: "absolute", left: 10, top: H + 24, whiteSpace: "nowrap", opacity: texto, fontSize: Math.min(128, 2700 / p.categoria.length), fontWeight: 700, letterSpacing: "-0.045em", lineHeight: 1.08 }}>{p.categoria}</div>
      <div className="text-wrapped-ambar" style={{ position: "absolute", left: 12, top: H + 170, whiteSpace: "nowrap", opacity: texto, fontSize: 72, fontWeight: 600, letterSpacing: "-0.03em" }}>{p.artista}</div>
    </div>
  );
};

/** Teto de aurora, chão que a reflete e as molduras, que no escuro só recebem a luz do telão. */
const Sala: React.FC<{ t: number; z: number }> = ({ t, z }) => {
  const k0 = Math.max(-3, Math.floor((z - P.zDaMoldura(0)) / P.VAO));
  const telao = P.luzDoTelao(t) * passo(t, P.ESCURO - 0.6, P.ESCURO + 0.6);
  return (
    <>
      {Array.from({ length: 9 }, (_, j) => k0 + j).filter((k) => k < P.PARES).map((k) => {
        const mz = P.zDaMoldura(k);
        const longe = mz - z;
        const par = P.luzDoPar(t, Math.max(0, k)) * ar(longe);
        const doTelao = 0.95 * telao * Math.exp(-(P.zDoTelao - mz) / 2600);
        const forca = Math.min(1.2, par + doTelao);
        if (forca < 0.004) return null;
        const arte = { backgroundImage: `url(${staticFile("aurora-16x9.webp")})`, backgroundSize: "130% auto", backgroundPosition: `${50 + 40 * Math.sin(k * 1.9)}% ${50 + 45 * Math.cos(k * 1.3)}%` };
        const plano = { position: "absolute", left: -P.PAREDE, top: -P.VAO / 2, width: 2 * P.PAREDE, height: P.VAO } as const;
        const meio = -(mz + P.VAO / 2);
        return (
          <Fragment key={k}>
            <div style={{ ...plano, ...arte, opacity: 0.42 * par + 0.12 * doTelao, transform: `translate3d(0, ${P.TETO}px, ${meio}px) rotateX(90deg)` }} />
            <div style={{ ...plano, ...arte, opacity: 0.15 * par + 0.22 * doTelao, transform: `translate3d(0, ${P.CHAO}px, ${meio}px) rotateX(90deg)` }} />
            {longe > 60 && (
              <div style={{ position: "absolute", left: -P.PAREDE, top: P.TETO, width: 2 * P.PAREDE, height: P.CHAO - P.TETO, transform: `translateZ(${-mz}px)`, opacity: Math.min(1, forca * 1.1), borderStyle: "solid", borderWidth: "8px 8px 0", borderColor: "rgb(226 228 255 / 0.75)", boxShadow: "0 0 44px rgb(168 167 251 / 0.4), inset 0 0 44px rgb(168 167 251 / 0.35)" }} />
            )}
          </Fragment>
        );
      })}
    </>
  );
};

/** Comprida no chão porque a câmera a vê quase de lado. */
const PEGADA = 1060;
/** A sola em gota e o salto: a marca acende onde o pé tocou e some como vapor. */
const Pegada: React.FC<{ p: (typeof P.PEGADAS)[number]; t: number; z: number }> = ({ p, t, z }) => {
  const d = t - p.t;
  // Some antes de cruzar a câmera: ali ela já saiu do quadro, e a imagem dela cresceria sem fim (9 GB de memória).
  if (d < 0 || d > 3.2 || p.z - z < PEGADA / 2 + 240) return null;
  const luz = (passo(d, 0, 0.05) * (0.55 + 0.45 * Math.exp(-d * 5))) * Math.exp(-d * 0.75) * (1 - passo(d, 2.4, 3.2));
  return (
    <div style={{ position: "absolute", left: p.lado * 150 - 190, top: -PEGADA / 2, width: 380, height: PEGADA, opacity: luz, transform: `translate3d(0, ${P.CHAO - 2}px, ${-p.z}px) rotateX(90deg) rotate(${p.lado * 4}deg)` }}>
      <svg viewBox="-75 -130 150 260" width="380" height={PEGADA} preserveAspectRatio="none">
        <defs>
          <radialGradient id="poca"><stop offset="0" stopColor="rgb(168 167 251)" stopOpacity="0.55" /><stop offset="1" stopColor="rgb(168 167 251)" stopOpacity="0" /></radialGradient>
        </defs>
        <ellipse rx="74" ry="128" fill="url(#poca)" />
        <g fill="rgb(236 236 255)" transform={p.lado < 0 ? "scale(-1 1)" : undefined}>
          <path d="M-9 -112 C2 -100 27 -66 27 -38 C27 -12 13 6 9 24 C6 34 -6 34 -9 24 C-13 6 -24 -14 -24 -40 C-24 -72 -16 -98 -9 -112 Z" />
          <path d="M-10 82 C-11 72 11 72 10 82 C10 94 -10 94 -10 82 Z" />
        </g>
      </svg>
    </div>
  );
};

const COL = 9, LIN = 6, VAO = 14, MARGEM = 56;
const TW = (1920 - 2 * MARGEM - (COL - 1) * VAO) / COL;
const TH = (1080 - 2 * MARGEM - (LIN - 1) * VAO) / LIN;
/** A que falta fica no meio do telão, desde o começo, apagada. */
const MEIO = 2 * COL + 4;
/** A mesma caixa em que o vídeo da categoria começa: um emenda no outro. */
const CARTAO = { x: 220, y: 118, w: 1480, h: 740 };

// Embaralhada, sempre a mesma: 29 não divide 53, então passa por todas.
const ordem = (i: number, n: number) => (i * 29 + 11) % n;

/**
 * O clarão atrás do telão, desenhado na tela e não na sala: como plano em 3D ele
 * atravessava o chão e o teto, e o navegador o recortava em pedaços.
 */
const Clarao: React.FC<{ t: number; o: P.Olho; n: number }> = ({ t, o, n }) => {
  const restam = Array.from({ length: n }, (_, i) => i).filter((i) => t < P.telaApagaEm(i, n)).length / n;
  const forca = P.luzDoTelao(t) * (t < P.ULTIMA ? restam : 0.35 * passo(t, P.ULTIMA, P.ULTIMA + 0.1));
  if (forca <= 0) return null;
  const s = P.PERSPECTIVA / (P.zDoTelao - o.z);
  const x = 960 - o.x * s - Math.tan((o.giro * Math.PI) / 180) * P.PERSPECTIVA;
  const y = 497 + (CENTRO_Y - o.y) * s;
  return <div style={{ position: "absolute", left: x - 230, top: y - 150, width: 460, height: 300, transform: `scale(${10 * s})`, background: "radial-gradient(closest-side, rgb(148 146 240 / 0.42) 30%, rgb(148 146 240 / 0))", opacity: forca }} />;
};

const Telao: React.FC<{ dados: DadosDoCaminho; t: number; q: number }> = ({ dados, t, q }) => {
  const n = dados.telao.length;
  const luz = P.luzDoTelao(t);
  const canto = (c: number) => ({ x: MARGEM + (c % COL) * (TW + VAO), y: MARGEM + Math.floor(c / COL) * (TH + VAO) });
  const abre = t < P.ULTIMA ? 0 : mola(t - P.ULTIMA - 0.5, 7, 1);
  const c = canto(MEIO);
  const entre = (a: number, b: number) => a + (b - a) * abre;
  const acesa = t < P.ULTIMA ? 0.16 : 0.16 + 0.84 * passo(t, P.ULTIMA, P.ULTIMA + 0.08) + 0.5 * Math.exp(-(t - P.ULTIMA) * 5);
  // Parada de todo a imagem morre: a câmera continua chegando, bem devagar.
  const parada = P.CHEGA + 0.5;
  const s = (P.TELAO_W / 1920) * (1 + 0.022 * passo(t, parada, P.CORTA) ** 1.25);
  return (
    <div style={{ position: "absolute", left: -960, top: CENTRO_Y - 540, width: 1920, height: 1080, transform: `translateZ(${-P.zDoTelao}px) scale(${s})`, WebkitBoxReflect: "below 0px linear-gradient(transparent 62%, rgb(0 0 0 / 0.3))" }}>
      <div className="bg-wrapped-palco-fundo" style={{ position: "absolute", inset: 0, overflow: "hidden", boxShadow: "0 0 0 14px rgb(5 6 10)" }}>
        <div style={{ position: "absolute", inset: 0, filter: `brightness(${luz})` }}>
          {dados.telao.map((e, i) => {
            const d = t - P.telaApagaEm(ordem(i, n), n);
            const b = d < 0 ? 1 : d < 0.04 ? 1.7 : 0.8 * Math.exp(-d * 16);
            if (b < 0.01) return null;
            const { x, y } = canto(i < MEIO ? i : i + 1);
            return (
              <div key={e.categoria} style={{ position: "absolute", left: x, top: y, width: TW, height: TH, borderRadius: 14, overflow: "hidden", filter: b === 1 ? undefined : `brightness(${b})`, opacity: Math.min(1, b * 3) }}>
                <Img src={staticFile(`corredor/${e.clipe}${e.velado ? "-luz" : ""}-mini.jpg`)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                <div style={{ position: "absolute", inset: 0, background: "linear-gradient(0deg, rgb(4 5 8 / 0.9) 0%, rgb(4 5 8 / 0.62) 46%, rgb(4 5 8 / 0.12) 100%)" }} />
                <div className="text-wrapped-texto" style={{ position: "absolute", left: 13, right: 10, bottom: 11, fontSize: 21, fontWeight: 650, letterSpacing: "-0.02em", lineHeight: 1.12, textWrap: "balance" }}>{e.categoria.replace(/Lado /, "Lado\u00a0")}</div>
                <Fio raio={14} pe={0.2} />
              </div>
            );
          })}
        </div>
        <div style={{ position: "absolute", left: entre(c.x, CARTAO.x), top: entre(c.y, CARTAO.y), width: entre(TW, CARTAO.w), height: entre(TH, CARTAO.h), borderRadius: entre(14, 58), overflow: "hidden", filter: `brightness(${acesa * Math.min(1, luz * 1.2)})`, background: "rgb(20 20 32)" }}>
          <div style={{ position: "absolute", inset: 0, opacity: passo(t, P.ULTIMA, P.ULTIMA + 0.1), background: `radial-gradient(120% 130% at 50% 0%, rgb(90 86 190 / ${0.6 - 0.32 * abre}), rgb(20 20 32 / 0) 70%)` }} />
          <div className="text-wrapped-texto" style={{ position: "absolute", left: 13, bottom: 11, right: 10, fontSize: 21, fontWeight: 650, letterSpacing: "-0.02em", lineHeight: 1.12, opacity: 1 - passo(t, P.ULTIMA + 0.45, P.ULTIMA + 0.6) }}>{dados.ultima}</div>
          <div className="text-wrapped-texto flex flex-col justify-center" style={{ position: "absolute", left: 90, top: 0, width: 1300, height: CARTAO.h, paddingBottom: 40, fontSize: 168, fontWeight: 700, letterSpacing: "-0.045em", lineHeight: 1, whiteSpace: "nowrap" }}>
            <Sobe q={q - Math.round((P.ULTIMA + 0.72) * f)} atraso={0}>{dados.ultima}</Sobe>
          </div>
          <Fio raio={entre(14, 58)} />
        </div>
      </div>
    </div>
  );
};
