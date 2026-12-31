import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { Fama } from "../comum/Fama";
import { Aurora } from "../comum/Aurora";
import { mola, passo, prender } from "../motion/curvas";
import { Clarao, Parede } from "./Parede";
import * as R from "./roteiro";

const Sobe: React.FC<{ t: number; de: number; sai?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ t, de, sai = 1e9, children, style }) => (
  <div style={{ overflow: "hidden", whiteSpace: "nowrap", padding: "0 0.1em 0.16em 0", ...style }}>
    <div style={{ transform: `translateY(${(1 - mola(t - de, 13, 1)) * 125 - passo(t, sai, sai + 0.16) ** 2 * 125}%)` }}>{children}</div>
  </div>
);

/** No escuro: ela dorme, algo a acorda, e o que ela vê toma a tela. */
const Sono: React.FC<{ quadro: number }> = ({ quadro }) => {
  const t = quadro / R.FPS;
  const acordou = t >= R.ACORDA;
  // A sequência do susto tem 51 quadros: cabe inteira até a parede abrir.
  const q = acordou ? prender(quadro - R.ACORDA * R.FPS, 0, 50) : quadro % 72;
  const luz = passo(t, 0.1, 1.6) * 0.55 + mola(t - R.ACORDA, 9, 1) * 0.45;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ position: "absolute", width: 1500, height: 1100, background: "radial-gradient(closest-side, rgb(149 122 248 / 0.42), rgb(149 122 248 / 0.1) 55%, transparent)", opacity: luz * (acordou ? 1 : 0.62 + 0.12 * Math.sin((t * Math.PI * 2) / 2.4)), transform: `scale(${0.7 + 0.5 * mola(t - R.ACORDA, 6, 1)})` }} />
      <div style={{ opacity: passo(t, 0.15, 1.3), transform: `scale(${1 + t * 0.018 + 0.09 * mola(t - R.ACORDA, 9, 1)})` }}>
        <Fama acao={acordou ? "susto" : "dormir"} de={q} ate={q} altura={430} />
      </div>
    </AbsoluteFill>
  );
};

const Nome: React.FC<{ t: number; de: number; ate: number; nome: [string, string] }> = ({ t, de, ate, nome }) =>
  t < de - 0.1 || t > ate + 0.1 ? null : (
    <div style={{ position: "absolute", left: 96, bottom: 74, letterSpacing: "-0.045em", lineHeight: 1.02 }}>
      <Sobe t={t} de={de - 0.06} sai={ate - 0.24} style={{ fontSize: 118, fontWeight: 800 }}>{nome[0]}</Sobe>
      <Sobe t={t} de={de} sai={ate - 0.24} style={{ fontSize: 48, fontWeight: 500, letterSpacing: "-0.03em" }}>{nome[1]}</Sobe>
    </div>
  );

export const Despertar: React.FC = () => {
  const quadro = useCurrentFrame();
  const t = quadro / R.FPS;
  const abre = passo(t, R.ABRE - 0.24, R.ABRE + 0.14);
  const nomeado = R.PARADAS.filter((p) => p.nome);
  const fimDosNomes = R.PARADAS[nomeado.length]!.chega;
  const sombra = passo(t, R.ABRE, R.ABRE + 0.3) * (1 - passo(t, fimDosNomes - 0.3, fimDosNomes));
  // O número cede o lado para a Fama.
  const lado = mola(t - R.LUGAR_DA_FAMA, 5.2, 1);
  const escala = 1 - 0.27 * lado;
  const sorri = quadro - Math.round((R.LUGAR_DA_FAMA + 0.45) * R.FPS);
  const pisca = quadro - R.PISCA * R.FPS;
  const naFama = pisca < 0 ? prender(sorri, 0, 47) : prender(pisca, 0, 38);
  return (
    <AbsoluteFill className="bg-wrapped-palco text-wrapped-texto" style={{ fontFamily: "'Geist Variable', sans-serif" }}>
      <AbsoluteFill style={{ opacity: 1 - passo(t, R.APAGA, R.DURACAO - 0.12) }}>
        {t < R.ABRE + 0.2 && <Sono quadro={quadro} />}
        {t > R.REVELA - 0.1 && (
          <AbsoluteFill style={{ opacity: 0.34 * passo(t, R.REVELA, R.REVELA + 0.12) * (0.65 + 0.35 * Math.exp(-(t - R.REVELA) * 1.4)), maskImage: "linear-gradient(#000, transparent 74%)", WebkitMaskImage: "linear-gradient(#000, transparent 74%)" }}>
            <Aurora familia="coral" forca={0.9} zoom={1.25} foco={[30 + t * 0.8, 30]} />
          </AbsoluteFill>
        )}
        {quadro >= (R.ABRE - 0.5) * R.FPS && (
          <AbsoluteFill style={{ clipPath: abre < 1 ? `circle(${abre * abre * 1180}px at 53.5% 49%)` : undefined, background: t < R.REVELA - 0.4 ? "var(--wrapped-palco)" : undefined }}>
            <AbsoluteFill style={{ transform: `translate(${lado * 236}px, ${lado * 92}px) scale(${escala})` }}>
              {t > R.REVELA - 0.1 && <Clarao t={t} />}
              <Parede quadro={quadro} />
            </AbsoluteFill>
          </AbsoluteFill>
        )}
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 560, background: "linear-gradient(transparent, rgb(7 8 12 / 0.82))", opacity: sombra }} />
        {nomeado.map((p, i) => <Nome key={p.clipe} t={t} de={p.chega} ate={R.PARADAS[i + 1]!.chega} nome={p.nome!} />)}
        {t > R.LUGAR_DA_FAMA && (
          <>
            <div style={{ position: "absolute", left: 132, bottom: 222, opacity: passo(sorri, 0, 5), transform: `translateX(${(1 - mola(sorri / R.FPS, 7, 1)) * -130}px)` }}>
              <Fama acao={pisca < 0 ? "sorrir" : "piscar"} de={naFama} ate={naFama} altura={520} />
            </div>
            <div style={{ position: "absolute", left: 590, top: 196, fontSize: 158, fontWeight: 900, letterSpacing: "-0.055em", lineHeight: 1 }}>
              <Sobe t={t} de={R.LUGAR_DA_FAMA + 0.5}>Wrapped Empire</Sobe>
            </div>
          </>
        )}
      </AbsoluteFill>
      <Audio src={staticFile("abertura/trilha.m4a")} />
    </AbsoluteFill>
  );
};
