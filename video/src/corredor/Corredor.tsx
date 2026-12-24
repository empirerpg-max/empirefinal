import { Fragment } from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Fio, Sobe } from "../categoria/pecas";
import { Adeus } from "../encerramento/Adeus";
import { passo } from "../motion/curvas";
import type { Quadro } from "./elenco";
import * as P from "./planta";

// O fim da noite: um corredor com todo clipe que apareceu na cerimônia.
//
// A luz é a dos próprios clipes: cada um acende na batida e pinta a parede e o
// chão em volta. Quando a música quase some, o corredor apaga; quando o último
// refrão entra, a parede do fundo é o clipe que está tocando.

export interface DadosDoCorredor {
  paredes: (Quadro & { proporcao: number })[];
  fundo: Quadro;
  trilha?: string;
  chamada: string;
}

const f = P.FPS;

export const Corredor: React.FC<{ dados: DadosDoCorredor }> = ({ dados }) => {
  const q = useCurrentFrame();
  const t = q / f;
  const n = dados.paredes.length;
  const o = P.olhoEm(t, n);
  const adeus = q - Math.round(P.ADEUS * f);
  const recuando = t > P.RECUA;
  return (
    <AbsoluteFill className="bg-wrapped-palco-fundo overflow-hidden">
      <AbsoluteFill style={{ perspective: P.PERSPECTIVA, perspectiveOrigin: "50% 46%" }}>
        <div style={{ position: "absolute", left: 960, top: 497, transformStyle: "preserve-3d", transform: `translateZ(${P.PERSPECTIVA}px) rotateY(${-o.giro}deg) translate3d(${-o.x}px, ${-o.y}px, ${o.z}px)` }}>
          <Arquitetura z={o.z} n={n} t={t} />
          <Fundo quadro={dados.fundo} n={n} t={t} z={o.z} />
          {dados.paredes.map((p, i) => {
            const longe = P.zDoClipe(i) - o.z;
            const brilho = P.luzDoClipe(t, i, n);
            if (longe < -P.QUADRO_W / 2 || longe > P.ALCANCE || brilho <= 0.002) return null;
            return <Parede key={p.nome} p={p} i={i} t={t} longe={longe} brilho={brilho} recuando={recuando} n={n} />;
          })}
        </div>
      </AbsoluteFill>
      <Legenda quadro={dados.fundo} q={q} />
      {adeus >= 0 && (
        <AbsoluteFill>
          <AbsoluteFill style={{ background: "radial-gradient(60% 55% at 50% 50%, rgb(5 6 10 / 0.86) 0%, rgb(5 6 10 / 0.6) 55%, rgb(5 6 10 / 0) 100%)", opacity: passo(adeus, 0, 30) }} />
          <Adeus q={adeus} chamada={dados.chamada} />
        </AbsoluteFill>
      )}
      {dados.trilha && <Audio src={staticFile(dados.trilha)} />}
      <AbsoluteFill className="bg-wrapped-palco-fundo" style={{ opacity: Math.max(1 - passo(q, 0, 20), passo(q, P.TOTAL - 24, P.TOTAL - 4)) }} />
    </AbsoluteFill>
  );
};

/** O ar do corredor: quanto mais longe, mais escuro. */
const ar = (longe: number) => Math.exp(-Math.max(0, longe - 1400) / 3600);

const Parede: React.FC<{ p: DadosDoCorredor["paredes"][number]; i: number; t: number; longe: number; brilho: number; recuando: boolean; n: number }> = ({ p, i, t, longe, brilho, recuando, n }) => {
  const lado = P.ladoDoClipe(i);
  const { QUADRO_W: W, QUADRO_H: H } = P;
  const desde = Math.round(P.acendeEm(i, n) * f);
  const forca = Math.min(1.5, brilho) * ar(longe);
  const estilo = { width: "100%", height: "100%", objectFit: "cover", objectPosition: p.proporcao < 1.35 ? "50% 28%" : "50% 50%" } as const;
  // Na volta a câmera passa por dezenas deles: só os da entrada, onde ela para,
  // continuam em movimento.
  const parado = recuando && i > 7;
  const de = recuando ? Math.round((P.ADEUS - 1.5) * f) : desde;
  return (
    <div style={{ position: "absolute", width: W, height: H, left: -W / 2, top: -H / 2, transformStyle: "preserve-3d", transform: `translate3d(${lado * P.PAREDE}px, ${P.CHAO - 270 - H / 2}px, ${-P.zDoClipe(i)}px) rotateY(${-lado * 90}deg)` }}>
      {/* A luz que o clipe joga na parede e no chão. */}
      <Img src={staticFile(`corredor/${p.nome}-halo.png`)} style={{ position: "absolute", left: -W * 0.5, top: -H * 0.6, width: W * 2, height: H * 2.2, maxWidth: "none", opacity: Math.min(1, forca) }} />
      <div style={{ position: "absolute", inset: 0, filter: `brightness(${forca})`, WebkitBoxReflect: `below ${2 * 270}px linear-gradient(transparent 20%, rgb(0 0 0 / 0.42))` }}>
        <div style={{ position: "absolute", inset: 0, borderRadius: 34, overflow: "hidden" }}>
          {parado || t < de / f ? (
            <Img src={staticFile(`categorias/${p.nome}.jpg`)} style={estilo} />
          ) : (
            <Sequence from={de} layout="none">
              <OffthreadVideo muted src={staticFile(`corredor/${p.nome}.mp4`)} style={estilo} />
            </Sequence>
          )}
        </div>
        <Fio raio={34} pe={0.3} />
      </div>
      <div className="text-wrapped-texto" style={{ position: "absolute", left: 10, right: 10, top: H + 26, display: "flex", alignItems: "baseline", gap: 34, whiteSpace: "nowrap", opacity: Math.min(1, forca * 1.3) }}>
        <span style={{ fontSize: 104, fontWeight: 700, letterSpacing: "-0.045em", lineHeight: 1 }}>{p.artista}</span>
        <span style={{ fontSize: 60, letterSpacing: "-0.02em", opacity: 0.86 }}>{p.titulo}</span>
      </div>
      {p.premio && (
        <div className="text-wrapped-ambar" style={{ position: "absolute", left: 12, top: H + 146, fontSize: 52, fontWeight: 600, letterSpacing: "-0.02em", whiteSpace: "nowrap", opacity: Math.min(1, forca * 1.3) }}>1º em {p.premio}</div>
      )}
    </div>
  );
};

/** Teto de aurora, chão que a reflete e uma moldura de luz entre cada par. */
const Arquitetura: React.FC<{ z: number; n: number; t: number }> = ({ z, n, t }) => {
  const k0 = Math.max(0, Math.floor((z - P.zDaMoldura(0)) / P.VAO));
  const fim = P.zDoFundo(n);
  const alto = P.CHAO - P.TETO;
  return (
    <>
      {Array.from({ length: 6 }, (_, j) => k0 + j).map((k) => {
        const mz = P.zDaMoldura(k);
        if (mz > fim) return null;
        // Cada vão tem a luz do par que mora nele.
        const par = Math.min(1.2, Math.max(P.luzDoClipe(t, Math.min(n - 1, 2 * k), n), P.luzDoClipe(t, Math.min(n - 1, 2 * k + 1), n)));
        const forca = Math.max(t < P.APAGA || t > P.ESTOURO ? 0.05 : 0, par) * ar(mz - z);
        // A arte desliza de vão em vão: a emenda cai atrás da moldura.
        const arte = { backgroundImage: `url(${staticFile("aurora-16x9.webp")})`, backgroundSize: "130% auto", backgroundPosition: `${50 + 40 * Math.sin(k * 1.9)}% ${50 + 45 * Math.cos(k * 1.3)}%` };
        const plano = { position: "absolute", left: -P.PAREDE, top: -P.VAO / 2, width: 2 * P.PAREDE, height: P.VAO } as const;
        const meio = -(mz + P.VAO / 2);
        return (
          <Fragment key={k}>
            <div style={{ ...plano, ...arte, opacity: 0.46 * forca, transform: `translate3d(0, ${P.TETO}px, ${meio}px) rotateX(90deg)` }} />
            <div style={{ ...plano, ...arte, opacity: 0.16 * forca, transform: `translate3d(0, ${P.CHAO}px, ${meio}px) rotateX(90deg)` }} />
            {mz - z > 60 && (
              <div style={{ position: "absolute", left: -P.PAREDE, top: P.TETO, width: 2 * P.PAREDE, height: alto, transform: `translateZ(${-mz}px)`, opacity: Math.min(1, forca * 1.1), borderStyle: "solid", borderWidth: "8px 8px 0", borderColor: "rgb(226 228 255 / 0.75)", boxShadow: "0 0 44px rgb(168 167 251 / 0.4), inset 0 0 44px rgb(168 167 251 / 0.35)" }} />
            )}
          </Fragment>
        );
      })}
    </>
  );
};

const Fundo: React.FC<{ quadro: Quadro; n: number; t: number; z: number }> = ({ quadro, n, t }) => {
  const l = P.luzDoFundo(t);
  if (l <= 0) return null;
  const w = 2 * P.PAREDE;
  const h = P.CHAO - P.TETO;
  return (
    <div style={{ position: "absolute", left: -w / 2, top: P.TETO, width: w, height: h, transform: `translateZ(${-P.zDoFundo(n)}px)`, WebkitBoxReflect: "below 0px linear-gradient(transparent 55%, rgb(0 0 0 / 0.35))", filter: `brightness(${Math.min(1.5, l)})` }}>
      {/* O arquivo começa 0,3 s antes do refrão: imagem e som no mesmo quadro. */}
      <Sequence from={Math.round((P.ESTOURO - 0.3) * f)} layout="none">
        <OffthreadVideo muted src={staticFile("corredor/fundo.mp4")} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </Sequence>
    </div>
  );
};

/** O nome de quem levou a música do ano, com a câmera já dentro do clipe. */
const Legenda: React.FC<{ quadro: Quadro; q: number }> = ({ quadro, q }) => {
  const d = q - Math.round((P.DENTRO - 1.4) * f);
  const some = passo(q / f, P.RECUA - 0.5, P.RECUA);
  if (d < 0 || some >= 1) return null;
  return (
    <AbsoluteFill style={{ opacity: 1 - some }}>
      <AbsoluteFill style={{ background: "linear-gradient(0deg, rgb(4 5 8 / 0.8) 0%, rgb(4 5 8 / 0.35) 26%, rgb(4 5 8 / 0) 50%)", opacity: passo(d, 0, 20) }} />
      <div className="text-wrapped-texto" style={{ position: "absolute", left: 110, right: 110, bottom: 96, display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontSize: 132, fontWeight: 700, letterSpacing: "-0.05em", lineHeight: 1 }}><Sobe q={d} atraso={6}>{quadro.titulo}</Sobe></div>
          <div style={{ fontSize: 56, letterSpacing: "-0.02em", marginTop: 16 }}><Sobe q={d} atraso={14}>{quadro.artista}</Sobe></div>
        </div>
        <div className="text-wrapped-ambar" style={{ fontSize: 60, fontWeight: 600, letterSpacing: "-0.03em" }}><Sobe q={d} atraso={24}>{quadro.premio}</Sobe></div>
      </div>
    </AbsoluteFill>
  );
};
