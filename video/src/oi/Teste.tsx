import { AbsoluteFill, Audio, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Fio } from "../categoria/pecas";
import { misturaCaixa, type Caixa } from "../categoria/motion";
import { raioDoVidro, sombraDaCaixa } from "../categoria/vidro";
import { Despertar } from "../despertar/Despertar";
import { mola, passo } from "../motion/curvas";
import { Troca } from "./Troca";

// O teste do vídeo de boas-vindas, antes da gravação: uma silhueta no lugar do
// dono, a troca medida nos reels e a puxada da abertura no fim.
export const TOTAL_TESTE = 372;
export const TROCAS = [
  { vira: 36, volta: 96, clipe: "amanda-brokne-lighthouse", nome: "Amanda Brokne", de: 8, lado: "direita" },
  { vira: 128, volta: 196, clipe: "max-gorghan-follia-palco", nome: "Max Gorghan", de: 118, lado: "esquerda" },
] as const;
/** A mão fecha fora do quadro, a caixa entra, para, e cresce. */
const PUXA = 236;
const CRESCE = 284;

const LEGENDAS: [number, number, string][] = [
  [4, 34, "Antes do personagem"], [36, 66, "vim dar um oi"], [66, 96, "como eu mesmo"],
  [100, 128, "Calma"], [130, 162, "ainda"], [162, 196, "não"],
  [202, 232, "Agora sim"], [234, 280, "Vamos voltar pro personagem?"],
];

/** O acabamento dos reels: sombra quente, branco que não estoura, cor contida. */
const ACABAMENTO = "contrast(0.94) saturate(0.86) sepia(0.14) brightness(0.93)";

const Silhueta: React.FC<{ q: number }> = ({ q }) => {
  // Cada corte dele muda o tamanho do plano; é o que dá ritmo sem cortar a fala.
  const plano = q < 100 ? 1 : q < 200 ? 1.22 : 1.06;
  const respira = Math.sin(q / 19) * 5;
  return (
    <AbsoluteFill style={{ background: "linear-gradient(115deg, #6a5752 0%, #4c3d3a 46%, #2c2322 100%)", transform: `scale(${plano})`, transformOrigin: "50% 34%" }}>
      <div style={{ position: "absolute", right: 250, top: 430, width: 340, height: 340, background: "radial-gradient(closest-side, rgb(255 176 110 / 0.5), transparent)" }} />
      {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} style={{ position: "absolute", left: 130 + (i % 3) * 170, top: 190 + Math.floor(i / 3) * 200, width: 128, height: 156, background: "rgb(28 22 21 / 0.85)", border: "7px solid rgb(16 12 12 / 0.9)", filter: "blur(3px)" }} />)}
      <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }}>
        <g transform={`translate(0 ${respira})`} fill="#1b1514">
          <path d="M560 1140 C575 850 700 770 865 735 L865 640 L1055 640 L1055 735 C1220 770 1345 850 1360 1140 Z" fill="#cfc6b6" />
          <path d="M880 610 h160 v135 c-40 40 -120 40 -160 0 z" fill="#8d5f4e" />
          <ellipse cx="960" cy="440" rx="152" ry="198" fill="#a8715c" />
          <path d="M806 420 C800 250 880 205 960 205 C1040 205 1120 250 1114 420 C1090 330 1040 318 960 318 C880 318 830 330 806 420 Z" />
        </g>
      </svg>
      <div className="text-wrapped-texto" style={{ position: "absolute", left: 0, right: 0, top: 412, textAlign: "center", fontSize: 44, fontWeight: 700, opacity: 0.92 }}>você</div>
    </AbsoluteFill>
  );
};

/** A mão: vai até a borda, fecha na quina da caixa e a traz. Fica por cima dela. */
const Mao: React.FC<{ q: number; x: number; y: number }> = ({ q, x, y }) => {
  const vai = passo(q, PUXA - 16, PUXA + 2);
  const solta = passo(q, CRESCE - 4, CRESCE + 8);
  const px = 1330 + vai * vai * (x - 1330), py = 900 + vai * (y - 900) + solta * 420;
  return (
    <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0, filter: ACABAMENTO, opacity: passo(q, PUXA - 16, PUXA - 10) * (1 - solta) }}>
      <path d={`M1240 1120 L${px - 52} ${py + 40} L${px + 42} ${py + 62} L1420 1120 Z`} fill="#bdb3a3" />
      <rect x={px - 66} y={py - 62} width={124} height={132} rx={52} fill="#a8715c" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x={px - 8} y={py - 60 + i * 31} width={82} height={27} rx={13} fill="#b67e68" />)}
    </svg>
  );
};

/** A legenda dos reels: uma pílula só, a palavra acende quando é dita. */
const Legenda: React.FC<{ q: number }> = ({ q }) => {
  const l = LEGENDAS.find(([a, b]) => q >= a && q < b);
  if (!l) return null;
  const palavras = l[2].split(" ");
  const ditas = 1 + Math.floor(((q - l[0]) / Math.min(l[1] - l[0], palavras.length * 9)) * palavras.length);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 92, textAlign: "center" }}>
      <span className="text-wrapped-texto" style={{ display: "inline-block", padding: "13px 30px 15px", borderRadius: 99, background: "rgb(74 46 42 / 0.62)", fontSize: 38, fontWeight: 400, letterSpacing: "-0.01em" }}>
        {palavras.map((p, i) => <span key={i} style={{ opacity: i < ditas ? 1 : 0.32 }}>{i ? " " : ""}{p}</span>)}
      </span>
    </div>
  );
};

export const Teste: React.FC = () => {
  const q = useCurrentFrame();
  const t = TROCAS.find((x) => q >= x.vira && q < x.volta);
  const eu = <AbsoluteFill style={{ filter: ACABAMENTO }}><Silhueta q={q} /></AbsoluteFill>;
  const largura = 800;
  const fora: Caixa = { x: 1990, y: 298, w: largura, h: (largura * 9) / 16 };
  const perto: Caixa = { ...fora, x: 1030 };
  const TELA: Caixa = { x: 0, y: 0, w: 1920, h: 1080 };
  const cresce = mola((q - CRESCE) / 30, 6.4, 1);
  const caixa = misturaCaixa(misturaCaixa(fora, perto, mola((q - PUXA) / 30, 5.4, 1)), TELA, cresce);
  return (
    <AbsoluteFill className="bg-wrapped-palco-fundo" style={{ fontFamily: "'Geist Variable', sans-serif", overflow: "hidden" }}>
      <AbsoluteFill>
        {t ? (
          <Troca q={q} vira={t.vira} volta={t.volta} eu={eu} artista={
            <Sequence from={t.vira} layout="none">
              <OffthreadVideo muted startFrom={t.de} src={staticFile(`categorias/${t.clipe}.mp4`)} style={{ width: "100%", height: "100%", objectFit: "cover", filter: ACABAMENTO }} />
            </Sequence>
          } />
        ) : eu}
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "radial-gradient(120% 110% at 50% 42%, transparent 52%, rgb(12 7 7 / 0.5))" }} />
      {t && q > t.vira + 8 && q < t.volta - 12 && (
        <div className="text-wrapped-texto" style={{ position: "absolute", top: 210, ...(t.lado === "direita" ? { right: 150 } : { left: 150 }), fontSize: 50, fontWeight: 600, letterSpacing: "-0.03em" }}>{t.nome}</div>
      )}
      {q >= PUXA && (
        <div style={{ position: "absolute", left: caixa.x, top: caixa.y, width: caixa.w, height: caixa.h, overflow: "hidden", borderRadius: raioDoVidro(caixa.w) * (1 - cresce), boxShadow: cresce < 0.98 ? sombraDaCaixa : undefined }}>
          <div style={{ width: 1920, height: 1080, position: "relative", transform: `scale(${caixa.w / 1920})`, transformOrigin: "0 0" }}>
            <Sequence from={PUXA}><Despertar /></Sequence>
          </div>
          <Fio raio={raioDoVidro(caixa.w) * (1 - cresce)} forca={1 - cresce} />
        </div>
      )}
      {q > PUXA - 16 && q < CRESCE + 9 && <Mao q={q} x={Math.min(1900, caixa.x)} y={fora.y + fora.h * 0.62} />}
      {q < CRESCE && <Legenda q={q} />}
      <Audio src={staticFile("oi/teste.m4a")} />
    </AbsoluteFill>
  );
};
