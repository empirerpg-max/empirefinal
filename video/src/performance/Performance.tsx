import { AbsoluteFill, Img, OffthreadVideo, interpolate, staticFile, useCurrentFrame } from "remotion";
import { CartaWrapped } from "../../../src/components/Wrapped/CartaWrapped";
import { Fio, Sobe, luz, lugar } from "../categoria/pecas";
import { misturaCaixa, type Caixa } from "../categoria/motion";
import { fundoDeVidro, raioDoVidro, sombraDaCaixa } from "../categoria/vidro";
import { Aurora } from "../comum/Aurora";
import { mola, passo } from "../motion/curvas";
import { LAMINAS, NOME, SAI, TOTAL, vidroDaLamina } from "./tempos";

// O anúncio de quem sobe ao palco.
//
// É a mesma sala e a mesma caixa das categorias, mas aqui o vidro é canelado:
// dá para ver que tem alguém atrás, não dá para ver quem. O vidro limpa do meio
// para as pontas, o nome rompe a borda de baixo (nas categorias quem rompe é o
// número, em cima) e, no fim, a caixa cresce até virar a tela: a performance
// começa de dentro dela.

export interface DadosDaPerformance {
  artista: string;
  musica?: string;
  clipe?: { nome: string; proporcao: number };
}

const PALCO: Caixa = { x: 220, y: 118, w: 1480, h: 740 };
const TELA: Caixa = { x: 0, y: 0, w: 1920, h: 1080 };

export const Performance: React.FC<{ dados: DadosDaPerformance }> = ({ dados }) => {
  const q = useCurrentFrame();
  const cresce = mola((q - SAI) / 30, 5.2, 1);
  const chega = mola(q / 30, 7, 1);
  const caixa = misturaCaixa(PALCO, TELA, cresce);
  const raio = raioDoVidro(PALCO.w) * (1 - cresce);
  const vai = passo(q, SAI - 8, SAI + 10);
  const corpo = dados.artista.length > 18 ? 118 : dados.artista.length > 11 ? 168 : 228;
  return (
    <AbsoluteFill className="bg-wrapped-palco-fundo overflow-hidden">
      <Aurora familia="violeta" forca={0.42} zoom={1.5} />
      <AbsoluteFill className="bg-wrapped-palco-fundo" style={{ opacity: 0.52 }} />
      {dados.clipe && (
        <AbsoluteFill className="bg-wrapped-palco-fundo" style={{ opacity: passo(q, 70, 130) }}>
          <Img src={luz(dados.clipe.nome)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scale(1.25)", filter: "saturate(1.4) brightness(0.5)" }} />
        </AbsoluteFill>
      )}

      <div style={{ ...lugar(caixa), borderRadius: raio, overflow: "hidden", boxShadow: sombraDaCaixa, ...fundoDeVidro(40), opacity: passo(q, 0, 10), transform: `scale(${0.94 + 0.06 * chega})` }}>
        {Array.from({ length: LAMINAS }, (_, i) => (
          <Lamina key={i} i={i} q={q} caixa={caixa} dados={dados} />
        ))}
        <AbsoluteFill style={{ opacity: 1 - cresce, background: "linear-gradient(0deg, rgb(4 5 8 / 0.8) 0%, rgb(4 5 8 / 0.42) 26%, rgb(4 5 8 / 0) 58%)" }} />
        <Fio raio={raio} forca={1 - cresce} />
      </div>
      {dados.clipe && (
        <OffthreadVideo
          src={staticFile(`categorias/${dados.clipe.nome}.mp4`)}
          style={{ position: "absolute", width: 2, height: 2, opacity: 0 }}
          // Atrás do vidro a música chega baixa; quando ele limpa, ela abre.
          volume={(f) => interpolate(f, [0, 14, 66, 118, SAI + 20, TOTAL - 4], [0, 0.22, 0.26, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
        />
      )}

      <div className="text-wrapped-texto" style={{ position: "absolute", left: 290, top: PALCO.y + PALCO.h - 176, fontSize: 104, fontWeight: 700, letterSpacing: "-0.045em", lineHeight: 1, opacity: 1 - passo(q, 74, 88) }}>
        <Sobe q={q} atraso={16}>Agora, no palco</Sobe>
      </div>

      <div className="text-wrapped-texto" style={{ position: "absolute", left: 282, right: 220, top: PALCO.y + PALCO.h - corpo * 0.64, opacity: 1 - vai, transform: `translateY(${vai * vai * 140}px)` }}>
        <div style={{ fontSize: corpo, fontWeight: 700, letterSpacing: "-0.05em", lineHeight: 1, whiteSpace: "nowrap", textShadow: "0 6px 40px rgb(0 0 0 / 0.45)" }}>
          <Sobe q={q} atraso={NOME}>{dados.artista}</Sobe>
        </div>
        {dados.musica && (
          <div style={{ fontSize: 46, fontWeight: 400, letterSpacing: "-0.02em", marginTop: 14, marginLeft: 8, opacity: passo(q, NOME + 16, NOME + 32) }}>{dados.musica}</div>
        )}
      </div>
      <div className="text-wrapped-texto text-right" style={{ position: "absolute", right: 220, top: 38, fontSize: 34, fontWeight: 600, letterSpacing: "-0.02em", opacity: passo(q, 14, 28) * (1 - vai) }}>
        Performance
      </div>
      <AbsoluteFill className="bg-wrapped-palco-fundo" style={{ opacity: passo(q, TOTAL - 24, TOTAL - 1) }} />
    </AbsoluteFill>
  );
};

/**
 * Um gomo do vidro canelado. Ele encolhe na horizontal o que está atrás, como a
 * lente que é, e por isso mostra um pedaço do vizinho: é o que quebra o rosto.
 */
const Lamina: React.FC<{ i: number; q: number; caixa: Caixa; dados: DadosDaPerformance }> = ({ i, q, caixa, dados }) => {
  const v = vidroDaLamina(q, i);
  const w = caixa.w / LAMINAS;
  const aperto = 1 - 0.62 * v;
  // Do canto ao canto: com o centro do gomo, os das pontas mostravam o vazio.
  const centro = (i / (LAMINAS - 1)) * caixa.w;
  return (
    <div style={{ position: "absolute", left: i * w, top: 0, width: w + 1, height: "100%", overflow: "hidden" }}>
      <div style={{ position: "absolute", left: -i * w, top: 0, width: caixa.w, height: caixa.h, transformOrigin: `${centro}px 50%`, transform: `scale(${aperto}, 1)`, filter: v > 0.01 ? `blur(${v * 16}px) brightness(${1 - 0.25 * v})` : undefined }}>
        <Fundo dados={dados} />
      </div>
      {/* O volume do gomo: luz de um lado, sombra do outro. */}
      <div style={{ position: "absolute", inset: 0, opacity: v, background: "linear-gradient(90deg, rgb(0 0 0 / 0.42) 0%, rgb(255 255 255 / 0.16) 26%, rgb(255 255 255 / 0.03) 62%, rgb(0 0 0 / 0.34) 100%)" }} />
    </div>
  );
};

const Fundo: React.FC<{ dados: DadosDaPerformance }> = ({ dados }) => {
  if (!dados.clipe)
    return (
      <AbsoluteFill>
        <Aurora familia="violeta" forca={0.8} />
        <div style={{ position: "absolute", left: "50%", top: 60, height: "72%", aspectRatio: "900 / 1260", containerType: "inline-size", transform: "translateX(-50%)" }}>
          <CartaWrapped acento="violeta" nome={dados.artista} metricas={[]} colocacao="1" ano={2026} />
        </div>
      </AbsoluteFill>
    );
  return <OffthreadVideo muted src={staticFile(`categorias/${dados.clipe.nome}.mp4`)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: dados.clipe.proporcao < 1.35 ? "50% 28%" : "50% 50%" }} />;
};
