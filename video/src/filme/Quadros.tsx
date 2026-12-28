import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { Fio, luz, lugar, poster } from "../categoria/pecas";
import type { Caixa } from "../categoria/motion";
import { raioDoVidro, sombraDaCaixa } from "../categoria/vidro";
import { Fama } from "../comum/Fama";
import { Defeito } from "../oi/Troca";

// Os seis quadros-chave do filme de boas-vindas: um disco que toca o ano, com
// janeiro a junho no Lado A e julho a dezembro no Lado B. Um quadro da
// composição para cada momento; servem para o dono aprovar o visual antes do
// filme. O disco vem de scripts/filme/disco.py (luz simulada nos sulcos).
export const TOTAL_QUADROS = 6;

const filme = (nome: string) => staticFile(`filme/${nome}`);
const Tela: React.FC<{ nome: string }> = ({ nome }) => <Img src={filme(nome)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
const Letreiro: React.FC<{ x: number; y: number; corpo: number; children: React.ReactNode }> = ({ x, y, corpo, children }) => (
  <div className="text-wrapped-texto" style={{ position: "absolute", left: x, top: y, fontSize: corpo, fontWeight: 700, letterSpacing: "-0.05em", lineHeight: 1, whiteSpace: "nowrap", textShadow: "0 6px 40px rgb(0 0 0 / 0.45)" }}>
    {children}
  </div>
);

const Prologo = () => (
  <>
    <Tela nome="agulha.png" />
    <Letreiro x={118} y={120} corpo={168}>2008. Orkut.</Letreiro>
  </>
);

const CAPA: Caixa = { x: 150, y: 132, w: 1216, h: 684 };
const LadoA = () => (
  <>
    <Img src={filme("lado-a.jpg")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", transform: "scale(1.4)", filter: "blur(90px) saturate(1.2) brightness(0.42)" }} />
    <Disco x={1424} y={CAPA.y + CAPA.h / 2} d={660} lado="a" giro={-14} />
    <div style={{ ...lugar(CAPA), borderRadius: raioDoVidro(CAPA.w), overflow: "hidden", boxShadow: `${sombraDaCaixa}, 26px 0 60px rgb(0 0 0 / 0.6)` }}>
      <Img src={filme("lado-a.jpg")} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      <AbsoluteFill style={{ background: "linear-gradient(0deg, rgb(4 5 8 / 0.72) 0%, rgb(4 5 8 / 0.2) 30%, rgb(4 5 8 / 0) 50%)" }} />
      <Fio raio={raioDoVidro(CAPA.w)} />
    </div>
    <Letreiro x={214} y={684} corpo={252}>Lado A</Letreiro>
    <div className="text-wrapped-texto" style={{ position: "absolute", right: 554, top: 848, fontSize: 40, fontWeight: 600, letterSpacing: "-0.02em" }}>Janeiro a junho</div>
  </>
);

const Disco: React.FC<{ x: number; y: number; d: number; lado: "a" | "b"; giro: number }> = ({ x, y, d, lado, giro }) => (
  <div style={{ position: "absolute", left: x - d / 2, top: y - d / 2, width: d, height: d }}>
    <Img src={filme("cima.png")} style={{ width: d, height: d }} />
    <Img src={filme(`rotulo-${lado}.png`)} style={{ position: "absolute", left: d * 0.3355, top: d * 0.3355, width: d * 0.329, height: d * 0.329, borderRadius: "50%", transform: `rotate(${giro}deg)`, filter: "brightness(0.82)" }} />
    <div className="bg-wrapped-palco-fundo" style={{ position: "absolute", left: d * 0.488, top: d * 0.488, width: d * 0.024, height: d * 0.024, borderRadius: "50%" }} />
  </div>
);

const Maio = () => (
  <>
    <Tela nome="maio.png" />
    <Letreiro x={1180} y={118} corpo={112}>Maio.</Letreiro>
    <div className="text-wrapped-texto-fraco" style={{ position: "absolute", left: 1186, top: 252, fontSize: 40, fontWeight: 500, letterSpacing: "-0.02em" }}>Nenhum lançamento.</div>
  </>
);

/** O Lado B já aparece pelos rasgos do sinal. */
const RASGOS: [number, number, number, number][] = [[6, 15, 52, 48], [27, 6, 0, 100], [72, 16, 40, 60], [93, 7, 0, 70]];
const Virada = () => (
  <Defeito d={{ cores: 2, cinzas: 2, estica: [[64, 5, 256]] }} s={4}>
    <Tela nome="virada.png" />
    {RASGOS.map(([y, h, x, w]) => (
      <Img key={y} src={filme("lado-b.jpg")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", clipPath: `inset(${y}% ${100 - x - w}% ${100 - y - h}% ${x}%)`, transform: `translateX(${(y % 5) * 9 - 18}px)` }} />
    ))}
  </Defeito>
);

// Um clipe vira quatro, que viram dezesseis: a tela se divide a cada batida.
const GRANDE = "eduarda-papper-theatrical";
const MEDIOS: Record<string, string> = {
  "0,0": "amanda-brokne-core", "2,0": "max-gorghan-follia", "1,1": "hayley-wonderwall-beautiful-distortion", "3,1": "samantha-cooper-cursed-blessed",
  "2,2": "marco-housewarm", "3,3": "angela-stamp-on-it", "1,0": "ted-nostalgic-traveller", "3,2": "cowboy-fresh-el-baile-de-los-muertos",
};
const PEQUENOS: Record<string, string[]> = {
  "0,1": ["rose-thompson-boulangerie", "sa5m-wisdom-tooth", "brida-al-la-al-larme", "samantha-cooper-its-over"],
  "3,0": ["alexxa-hills-dance-till-you-die", "ted-oliver", "marco-home", "loreena-el-nino"],
  "2,1": ["annibal-paris-bad-friend", "max-gorghan-fuori-rotta", "samantha-cooper-fucked-up", "rayna-who-would-i-be-without-you"],
  "2,3": ["emma-abaddon", "amanda-brokne-lighthouse", "brida-bastarda", "rayna-dancing-with-a-stranger"],
};
const Peca: React.FC<{ nome: string; x: number; y: number; w: number; h: number; pe?: boolean }> = ({ nome, x, y, w, h, pe }) => {
  const raio = Math.round(raioDoVidro(w) * 0.8 + 4);
  return (
    <div style={{ position: "absolute", left: x + 5, top: y + 5, width: w - 10, height: h - 10, borderRadius: raio, overflow: "hidden" }}>
      <Img src={poster(nome)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      {pe && <AbsoluteFill style={{ background: "linear-gradient(0deg, rgb(4 5 8 / 0.86) 0%, rgb(4 5 8 / 0.5) 38%, rgb(4 5 8 / 0) 72%)" }} />}
      <Fio raio={raio} forca={0.8} />
    </div>
  );
};
const LadoB = () => (
  <>
    <Img src={luz("max-gorghan-follia")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", transform: "scale(1.3)", filter: "brightness(0.35)" }} />
    <Peca nome={GRANDE} x={0} y={540} w={960} h={540} pe />
    {Object.entries(MEDIOS).map(([k, n]) => { const [c, l] = k.split(",").map(Number) as [number, number]; return <Peca key={k} nome={n} x={c * 480} y={l * 270} w={480} h={270} />; })}
    {Object.entries(PEQUENOS).flatMap(([k, ns]) => { const [c, l] = k.split(",").map(Number) as [number, number]; return ns.map((n, i) => <Peca key={n} nome={n} x={c * 480 + (i % 2) * 240} y={l * 270 + (i >> 1) * 135} w={240} h={135} />); })}
    <Letreiro x={62} y={770} corpo={236}>Lado B</Letreiro>
  </>
);

const Final = () => (
  <>
    <Img src={filme("disco-de-clipes.png")} style={{ position: "absolute", left: 440, top: 20, width: 1040, height: 1040 }} />
    <AbsoluteFill style={{ display: "grid", placeItems: "center" }}>
      {/* O mesmo quadro em que a abertura começa. */}
      <div style={{ opacity: 0.8 }}><Fama acao="dormir" de={15} ate={15} altura={200} /></div>
    </AbsoluteFill>
  </>
);

const CENAS = [Prologo, LadoA, Maio, Virada, LadoB, Final];
export const Quadros: React.FC = () => {
  const Cena = CENAS[useCurrentFrame()]!;
  return <AbsoluteFill className="bg-wrapped-palco-fundo overflow-hidden"><Cena /></AbsoluteFill>;
};
