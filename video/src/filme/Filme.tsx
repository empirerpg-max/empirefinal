import { Fragment } from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Fio, lugar } from "../categoria/pecas";
import { misturaCaixa, type Caixa } from "../categoria/motion";
import { raioDoVidro, sombraDaCaixa } from "../categoria/vidro";
import { Fama } from "../comum/Fama";
import { mola, passo } from "../motion/curvas";
import { Defeito } from "../oi/Troca";
import creditos from "./creditos.json";
import * as R from "./roteiro";

// O filme de boas-vindas: um disco que toca 2026, com janeiro a junho no Lado A
// e julho a dezembro no Lado B. Os clipes já chegam montados na batida
// (scripts/filme/montagem.py e parede.py); aqui entram o disco, as palavras e as
// passagens. O último quadro é o primeiro da abertura.
const filme = (nome: string) => staticFile(`filme/${nome}`);
const TELA: Caixa = { x: 0, y: 0, w: 1920, h: 1080 };

const Linha: React.FC<{ t: number; de: number; ate: number; corpo: number; peso?: number; seco?: boolean; children: React.ReactNode }> = ({ t, de, ate, corpo, peso = 700, seco, children }) => (
  <div style={{ overflow: "hidden", whiteSpace: "nowrap", padding: "0.06em 0.12em 0.2em 0.04em", margin: "-0.06em 0 -0.2em -0.04em", fontSize: corpo, fontWeight: peso, lineHeight: 1.02, letterSpacing: corpo > 60 ? "-0.05em" : "-0.025em" }}>
    <div style={{ transform: seco ? undefined : `translateY(${(1 - mola(t - de, 11, 1)) * 130 - passo(t, ate - 0.22, ate) ** 2 * 130}%)` }}>{children}</div>
  </div>
);
const Sombra: React.FC<{ forca: number }> = ({ forca }) => (
  <AbsoluteFill style={{ opacity: forca, background: "linear-gradient(0deg, rgb(4 5 8 / 0.78) 0%, rgb(4 5 8 / 0.36) 17%, rgb(4 5 8 / 0) 36%), linear-gradient(180deg, rgb(4 5 8 / 0.5) 0%, rgb(4 5 8 / 0) 20%)" }} />
);

const Prologo: React.FC = () => {
  const t = useCurrentFrame() / R.FPS;
  return (
    <AbsoluteFill style={{ opacity: passo(t, 0.1, 1.8) }}>
      <OffthreadVideo muted src={filme("agulha.mp4")} style={{ width: "100%", height: "100%" }} />
      {R.FALAS.map((f) => {
        const de = f.de * R.BATIDA_A, ate = f.ate * R.BATIDA_A;
        return t < de - 0.05 || t > ate + 0.05 ? null : (
          <div key={f.linhas[0]} style={{ position: "absolute", left: 118, top: 112, textShadow: "0 6px 40px rgb(0 0 0 / 0.5)" }}>
            {f.linhas.map((l, i) => <Linha key={l} t={t} de={de + i * 0.12} ate={ate} corpo={168}>{l}</Linha>)}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Disco: React.FC<{ x: number; y: number; d: number; lado: "a" | "b"; giro: number }> = ({ x, y, d, lado, giro }) => (
  <div style={{ position: "absolute", left: x - d / 2, top: y - d / 2, width: d, height: d }}>
    <Img src={filme("cima.png")} style={{ width: d, height: d }} />
    <Img src={filme(`rotulo-${lado}.png`)} style={{ position: "absolute", left: d * 0.3355, top: d * 0.3355, width: d * 0.329, height: d * 0.329, borderRadius: "50%", transform: `rotate(${giro}deg)`, filter: "brightness(0.82)" }} />
    <div className="bg-wrapped-palco-fundo" style={{ position: "absolute", left: d * 0.488, top: d * 0.488, width: d * 0.024, height: d * 0.024, borderRadius: "50%" }} />
  </div>
);

interface Credito { de: number; ate: number; mes: string; artista: string; titulo: string; caixa?: number[] }
/** Quem é e em que mês estamos. O mês só se mexe quando muda. */
const Creditos: React.FC<{ lista: Credito[]; batida: number }> = ({ lista, batida }) => {
  const f = useCurrentFrame(), t = f / R.FPS;
  // O nome troca no mesmo quadro do corte: a montagem arredonda assim.
  const quadro = (b: number) => Math.round(b * batida * R.FPS);
  const meses: { mes: string; de: number; ate: number }[] = [];
  for (const c of lista) { const u = meses[meses.length - 1]; if (u?.mes === c.mes) u.ate = Math.max(u.ate, c.ate); else meses.push({ mes: c.mes, de: c.de, ate: c.ate }); }
  return (
    <>
      <div style={{ position: "absolute", left: 80, top: 64, textShadow: "0 2px 26px rgb(0 0 0 / 0.55)" }}>
        {meses.map((m) => { const de = quadro(m.de) / R.FPS, ate = quadro(m.ate) / R.FPS; return f < quadro(m.de) || f >= quadro(m.ate) ? null : <Linha key={m.mes} t={t} de={de} ate={ate} corpo={76}>{m.mes}</Linha>; })}
      </div>
      {lista.map((c) => {
        const de = quadro(c.de) / R.FPS, ate = quadro(c.ate) / R.FPS;
        if (f < quadro(c.de) || f >= quadro(c.ate)) return null;
        const [x, y, w, h] = c.caixa ?? [0, 0, 1920, 1080];
        const cheia = w! > 1500, k = cheia ? 1 : 0.76;
        // Num corte de uma ou duas batidas o nome já chega pronto: não dá tempo de entrar.
        const seco = ate - de < 1;
        return (
          <Fragment key={`${c.de}${c.artista}${c.titulo}`}>
          {!cheia && <div style={{ position: "absolute", left: x, top: y! + h! * 0.42, width: w, height: h! * 0.58, borderRadius: `0 0 ${w! * 0.031 + 4}px ${w! * 0.031 + 4}px`, opacity: passo(t, de + 0.12, de + 0.3), background: "linear-gradient(0deg, rgb(4 5 8 / 0.74) 0%, rgb(4 5 8 / 0.42) 45%, rgb(4 5 8 / 0) 100%)" }} />}
          <div style={{ position: "absolute", left: x! + (cheia ? 80 : 44), bottom: 1080 - y! - h! + (cheia ? 62 : 34), textShadow: "0 2px 26px rgb(0 0 0 / 0.6)" }}>
            <Linha t={t} de={de} ate={ate} corpo={68 * k} seco={seco}>{c.artista}</Linha>
            <div style={{ height: 6 * k }} />
            <Linha t={t} de={de + 0.05} ate={ate} corpo={38 * k} peso={500} seco={seco}>{c.titulo}</Linha>
          </div>
          </Fragment>
        );
      })}
    </>
  );
};

/** A capa abre, o disco sai de trás e a capa cresce até virar a tela. */
const CAPA: Caixa = { x: 150, y: 132, w: 1216, h: 684 };
const LadoA: React.FC = () => {
  const f = useCurrentFrame(), t = f / R.FPS, b = R.BATIDA_A;
  const abre = passo(t, 6.55 * b, 8 * b) ** 2.4;
  const chega = mola(t, 7, 1), sai = mola(t - 1 * b, 4.6, 1);
  const c = misturaCaixa({ ...CAPA, y: CAPA.y + (1 - chega) * 130 }, TELA, abre);
  const raio = raioDoVidro(CAPA.w) * (1 - abre);
  const video = <OffthreadVideo muted src={filme("lado-a.mp4")} style={{ width: "100%", height: "100%", objectFit: "cover" }} />;
  const fim = 27 * 4 * b;
  if (t >= 8 * b) return (
    <AbsoluteFill style={{ opacity: 1 - passo(t, fim - 0.75, fim - 0.05) }}>
      {video}
      <Sombra forca={1 - passo(t, fim - 2.2, fim - 1.6)} />
      <Creditos lista={creditos.a} batida={b} />
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill>
      <Img src={filme("lado-a.jpg")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", transform: "scale(1.4)", filter: "blur(90px) saturate(1.2) brightness(0.42)", opacity: chega }} />
      <div style={{ transform: `translateX(${abre * 900}px)` }}><Disco x={1000 + 424 * sai} y={CAPA.y + CAPA.h / 2 + (1 - chega) * 130} d={660} lado="a" giro={-14 + t * 200} /></div>
      <div style={{ ...lugar(c), borderRadius: raio, overflow: "hidden", boxShadow: `${sombraDaCaixa}, 26px 0 60px rgb(0 0 0 / 0.6)`, opacity: passo(t, 0, 0.12) }}>
        {video}
        <AbsoluteFill style={{ opacity: 1 - abre, background: "linear-gradient(0deg, rgb(4 5 8 / 0.72) 0%, rgb(4 5 8 / 0.2) 30%, rgb(4 5 8 / 0) 50%)" }} />
        <div style={{ opacity: 1 - abre }}><Fio raio={raio} /></div>
      </div>
      <div style={{ position: "absolute", left: 214, top: 676, textShadow: "0 6px 40px rgb(0 0 0 / 0.45)" }}><Linha t={t} de={0.5 * b} ate={6.9 * b} corpo={252}>Lado A</Linha></div>
      <div style={{ position: "absolute", right: 554, top: 848 }}><Linha t={t} de={1.5 * b} ate={6.8 * b} corpo={40} peso={600}>Janeiro a junho</Linha></div>
    </AbsoluteFill>
  );
};

const Maio: React.FC = () => {
  const t = useCurrentFrame() / R.FPS;
  return (
    <AbsoluteFill style={{ opacity: passo(t, 0, 0.7) * (1 - passo(t, 4.72, 4.98)) }}>
      <OffthreadVideo muted src={filme("maio.mp4")} style={{ width: "100%", height: "100%" }} />
      <div style={{ position: "absolute", left: 1180, top: 118 }}><Linha t={t} de={1} ate={4.6} corpo={112}>Maio.</Linha></div>
      <div className="text-wrapped-texto-fraco" style={{ position: "absolute", left: 1186, top: 252 }}><Linha t={t} de={1.9} ate={4.6} corpo={40} peso={500}>Nenhum lançamento.</Linha></div>
    </AbsoluteFill>
  );
};

const RASGOS: [number, number, number, number][][] = [
  [[44, 5, 0, 100]], [[6, 11, 52, 48], [71, 5, 0, 60]], [[27, 6, 0, 100]], [[6, 15, 52, 48], [27, 6, 0, 100], [72, 16, 40, 60], [93, 7, 0, 70]],
  [[10, 24, 0, 100], [60, 9, 30, 70]], [[0, 38, 0, 100], [52, 12, 0, 64], [80, 20, 22, 78]], [[0, 100, 0, 100]],
];
const Virada: React.FC = () => {
  const f = useCurrentFrame(), t = f / R.FPS;
  const falta = R.q(4) - f, n = falta <= 14 ? Math.min(6, (14 - falta) >> 1) : -1;
  const disco = <OffthreadVideo muted src={filme("virada.mp4")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", transform: `scale(${1 + 0.16 * passo(t, 3.1, 4) ** 2})` }} />;
  return (
    <AbsoluteFill style={{ opacity: passo(t, 0, 0.35) }}>
      {n < 0 ? disco : (
        <Defeito d={{ cores: 2 + (n % 3), cinzas: 2, estica: n % 2 ? [[64 - n * 6, 5 + n, 256]] : [] }} s={4 + n}>
          {disco}
          {RASGOS[n]!.map(([y, h, x, w]) => <Img key={y} src={filme("lado-b.jpg")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", clipPath: `inset(${y}% ${100 - x - w}% ${100 - y - h}% ${x}%)`, transform: `translateX(${n < 6 ? (y % 5) * 9 - 18 : 0}px)` }} />)}
        </Defeito>
      )}
    </AbsoluteFill>
  );
};

const LadoB: React.FC = () => {
  const t = useCurrentFrame() / R.FPS, b = R.BATIDA_B;
  return (
    <AbsoluteFill>
      <OffthreadVideo muted src={filme("lado-b.mp4")} style={{ width: "100%", height: "100%" }} />
      <Sombra forca={1} />
      {t < 7.6 * b && (
        <div style={{ position: "absolute", left: 80, bottom: 70, textShadow: "0 6px 40px rgb(0 0 0 / 0.5)" }}>
          <Linha t={t} de={0} ate={7.5 * b} corpo={252}>Lado B</Linha>
          <div style={{ paddingLeft: 12 }}><Linha t={t} de={1 * b} ate={7.4 * b} corpo={44} peso={600}>Julho a dezembro</Linha></div>
        </div>
      )}
      <Creditos lista={creditos.b} batida={b} />
      <AbsoluteFill className="bg-wrapped-texto" style={{ opacity: 0.5 * Math.exp(-t * 16) }} />
    </AbsoluteFill>
  );
};

const Final: React.FC = () => {
  const f = useCurrentFrame(), t = f / R.FPS; // contado do começo da parede
  const { x, y } = R.discoEm(f - R.VIRA_DISCO), m = R.mergulho(f - R.VIRA_DISCO);
  // No disco ela é o rótulo; no fim, está do tamanho em que a abertura começa.
  const altura = 200 + (430 * (1 + R.AB_ENTRA * 0.018) - 200) * m;
  // O sono chega à abertura no quadro em que ela o pega.
  const pose = (((f - R.VIRA_DISCO - R.DISCO + R.AB_ENTRA * R.FPS) % 72) + 72) % 72;
  return (
    <AbsoluteFill>
      <Sequence from={0} layout="none"><OffthreadVideo muted src={filme("parede.mp4")} style={{ width: "100%", height: "100%" }} /></Sequence>
      <div style={{ position: "absolute", left: 210, top: -10, width: 1500, height: 1100, background: "radial-gradient(closest-side, rgb(149 122 248 / 0.42), rgb(149 122 248 / 0.1) 55%, transparent)", opacity: 0.34 * m, transform: "scale(0.7)" }} />
      {f > R.VIRA_DISCO && (
        <div style={{ position: "absolute", left: x, top: y, transform: "translate(-50%, -50%)", opacity: passo(t, 4.6, 5.8) * (0.92 + 0.08 * m) }}>
          <Fama acao="dormir" de={pose} ate={pose} altura={Math.round(altura)} />
        </div>
      )}
      <div style={{ position: "absolute", left: 1136, top: 432 }}>
        <Linha t={t} de={5.4} ate={9.4} corpo={104}>Obrigado por</Linha>
        <Linha t={t} de={5.52} ate={9.4} corpo={104}>tudo em 2026.</Linha>
      </div>
      <div style={{ position: "absolute", left: 1136, top: 484 }}><Linha t={t} de={9.8} ate={14.2} corpo={104}>Feliz ano novo.</Linha></div>
    </AbsoluteFill>
  );
};

/** A abertura da cerimônia, por cima do sono, com a emenda dentro do borrão. */
const Abertura: React.FC = () => {
  const f = useCurrentFrame(), corta = R.q(R.AB_CORTA - R.AB_ENTRA);
  return (
    <AbsoluteFill style={{ opacity: passo(f, 0, 12) }}>
      {f < corta
        ? <OffthreadVideo muted src={filme("abertura.mp4")} startFrom={R.q(R.AB_ENTRA)} style={{ width: "100%", height: "100%" }} />
        : <Sequence from={corta} layout="none"><OffthreadVideo muted src={filme("abertura.mp4")} startFrom={R.q(R.AB_VOLTA)} style={{ width: "100%", height: "100%" }} /></Sequence>}
    </AbsoluteFill>
  );
};

export const Filme: React.FC = () => {
  const cena = (de: number, ate: number, no: React.ReactNode) => <Sequence from={R.q(de)} durationInFrames={R.q(ate) - R.q(de)}>{no}</Sequence>;
  return (
    <AbsoluteFill className="bg-wrapped-palco-fundo text-wrapped-texto overflow-hidden" style={{ fontFamily: "'Geist Variable', sans-serif" }}>
      {cena(0, R.LADO_A, <Prologo />)}
      {cena(R.LADO_A, R.FIM_A, <LadoA />)}
      {cena(R.FIM_A, R.VIRA, <Maio />)}
      {cena(R.VIRA, R.LADO_B, <Virada />)}
      {cena(R.LADO_B, R.PAREDE, <LadoB />)}
      <Sequence from={R.q(R.PAREDE)} durationInFrames={R.ABERTURA + 12 - R.q(R.PAREDE)}><Final /></Sequence>
      <Sequence from={R.ABERTURA}><Abertura /></Sequence>
      <Audio src={filme("trilha.wav")} />
    </AbsoluteFill>
  );
};
