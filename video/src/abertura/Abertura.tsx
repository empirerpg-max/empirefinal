import { AbsoluteFill, Sequence, useCurrentFrame, interpolate } from "remotion";
import { Cena } from "../cena/Cena";
import { MarDeCartas, Raios } from "../cena/MarDeCartas";
import { Fama } from "../comum/Fama";
import { CartaWrapped } from "../../../src/components/Wrapped/CartaWrapped";
import { acentoDaCena } from "../../../src/components/Wrapped/acentos";
import { Estilhacos, Impacto, Inundacao, LinhasVelocidade, Varredura } from "../motion/pecas";
import { Grao, TipoCinetica, Visor } from "../motion/textura";
import { kf, mola, passo, trilha } from "../motion/curvas";
import { noElenco } from "./elenco";
import { FASES, TOTAL } from "./fases";

// A abertura.
//
// A primeira montagem acertou o ritmo e errou tudo o mais: 29 cortes secos
// entre quadros parados. A regra que faltava, do kit de motion graphics que o
// dono trouxe, é esta: **transição é objeto, não corte**. Uma cena entrega a
// seguinte por uma forma que atravessa — uma faixa que varre, uma cor que
// inunda, um impacto que estoura. Corte seco só no tempo forte, no máximo duas
// vezes na peça inteira.
//
// E a outra, que é a mais dura: **nenhuma cena fica parada**. Não existe
// quadro desta peça em que nada se mexa; onde não há evento, a câmera anda.
//
// A tabela de FASES continua governando QUANDO as coisas acontecem — ela veio
// de medir a referência e está certa. O que mudou foi o COMO: cada virada que
// ela marca agora é resolvida por uma peça de movimento.

type Virada = { de: number; dur: number; n: number };

function viradas(): Virada[] {
  const cortes = FASES.flatMap((f) => f.cortes).sort((a, b) => a - b);
  const inicios = [0, ...cortes.filter((c) => c > 0)];
  return inicios.map((de, i) => ({
    de,
    dur: (i + 1 < inicios.length ? inicios[i + 1] : TOTAL) - de,
    n: i,
  }));
}

function luzNoQuadro(q: number): number {
  const fase = FASES.find((f) => q >= f.de && q <= f.ate) ?? FASES[0];
  const y = interpolate(q, [fase.de, fase.ate], fase.brilho, {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return Math.min(1, Math.max(0, (y - 30) / 150));
}

export const Abertura: React.FC<{ data: string }> = ({ data }) => (
  <AbsoluteFill className="bg-wrapped-palco-fundo">
    <EmpurraoDeCamera>
    <Sequence durationInFrames={150}>
      <Campo />
    </Sequence>

    <Sequence from={146} durationInFrames={282 - 146}>
      <Rajadas />
    </Sequence>

    {/* O estouro, e a inundação que entrega a chegada. A cor que cresce JÁ É o
        fundo da última cena: a passagem acontece sem corte. */}
    <Sequence from={249} durationInFrames={TOTAL - 249}>
      <Impacto de={0} duracao={9} cor="var(--wrapped-brilho)" />
      <Estilhacos de={2} duracao={26} cores={["var(--wrapped-ambar)", "var(--wrapped-coral)", "var(--wrapped-texto)"]} quantos={40} />
    </Sequence>
    <Sequence from={262} durationInFrames={TOTAL - 262}>
      <Inundacao de={0} duracao={22} cor="var(--wrapped-verde)" origem={[50, 54]}>
        <Chegada data={data} />
      </Inundacao>
    </Sequence>

    </EmpurraoDeCamera>

    {/* O acabamento corre por cima de tudo, do primeiro quadro ao último — e
        fora do empurrão, porque um visor que se mexe com a câmera não é um
        visor. */}
    <Grao />
    <Visor cena={1} de={4} rotulo="ABERTURA" />
  </AbsoluteFill>
);

/**
 * O empurrão que corre por baixo da peça inteira, do primeiro quadro ao
 * último, e que nunca para.
 *
 * Um editor nunca deixa um plano 100% imóvel: mesmo uma cena "parada" tem um
 * push-in lento. Sem ele, um quadro sai idêntico ao anterior e a peça lê como
 * imagem exibida, não como imagem filmada.
 */
const EmpurraoDeCamera: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const q = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{
        // Vai e volta devagar, sem nunca ficar onde estava.
        transform: `scale(${1 + 0.014 * (1 + Math.sin(q / 47))}) translate(${Math.sin(q / 61) * 0.5}%, ${Math.cos(q / 53) * 0.4}%)`,
        transformOrigin: "50% 48%",
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/**
 * O campo de cartas, com a câmera entrando.
 *
 * Nada corta aqui por cinco segundos — e mesmo assim o quadro nunca para: a
 * câmera avança, o campo gira de leve, a Fama respira e as partículas passam.
 * É o ato que prova que movimento e corte são coisas diferentes.
 */
const Campo: React.FC = () => {
  const q = useCurrentFrame();
  // Começa quase parada, ganha velocidade e dispara no fim: é a aproximação da
  // referência, onde a câmera "cai" dentro da caixa nos últimos quadros.
  // Acelera do primeiro quadro ao ultimo, sem patamar: e a queda dentro da
  // carta. `kf` ficaria errada aqui porque para em cada quadro-chave.
  const avanco = 0.05 + Math.pow(q / 149, 1.75) * 1.16;
  const giro = trilha(-1.2, [[0, -4.2, 3], [2.4, 3.1, 5], [4, -1, 7]])(q / 30);
  return (
    <AbsoluteFill>
      <Cena familia="violeta" avanco={0.04 + avanco * 0.2} luz={luzNoQuadro(q) * 0.62} rodape="">
        <AbsoluteFill style={{ transform: `rotate(${giro}deg) scale(${1 + avanco * 0.12})` }}>
          <MarDeCartas
            avanco={avanco}
            luz={interpolate(avanco, [0, 1], [0.1, 0.66])}
            central={
              <CartaWrapped
                acento="coral"
                nome="2026"
                metricas={[{ rotulo: "A cerimônia", valor: "começa" }]}
                colocacao={1}
                ano="2026"
              />
            }
          />
        </AbsoluteFill>
        {/* As partículas de antecipação: a referência as usa desde o q12. */}
        <Estilhacos de={34} duracao={28} cores={["var(--wrapped-texto)"]} quantos={12} origem={[50, 46]} />
        <Estilhacos de={96} duracao={30} cores={["var(--wrapped-texto)"]} quantos={14} origem={[50, 44]} />
        {/* O jato: o evento que avisa, dez quadros antes, que a carta vai abrir. */}
        <AbsoluteFill
          className="items-center justify-center"
          style={{ opacity: passo(q, 118, 132) * (1 - passo(q, 140, 150)) }}
        >
          <div
            className="bg-wrapped-texto"
            style={{
              width: 26,
              height: `${mola((q - 118) / 30, 9, 0.95) * 70}%`,
              marginBottom: "28%",
              filter: "blur(5px)",
              opacity: 0.7,
            }}
          />
        </AbsoluteFill>
        <AbsoluteFill style={{ opacity: passo(q, 120, 146) * 0.5 }}>
          <LinhasVelocidade forca={0.5} passoDoTempo={q} />
        </AbsoluteFill>
      </Cena>
    </AbsoluteFill>
  );
};

/** As rajadas: um artista por virada, cada passagem feita por uma forma. */
const Rajadas: React.FC = () => {
  const inicio = 146;
  return (
    <AbsoluteFill>
      {viradas()
        .filter((v) => v.de >= inicio && v.de < 282)
        .map((v, idx) => (
          <Sequence key={v.de} from={v.de - inicio} durationInFrames={v.dur + 4}>
            <UmaVirada quadroAbsoluto={v.de} n={v.n} primeira={idx === 0} dura={v.dur} />
          </Sequence>
        ))}

      {/* A Fama atravessa inteira, sem corte, e nunca no mesmo lugar: ela
          anda pelo quadro enquanto o cenário troca por baixo. */}
      <Dela />
    </AbsoluteFill>
  );
};

const Dela: React.FC = () => {
  const q = useCurrentFrame();
  const x = trilha(0, [[0, 8, 9, 0.66], [0.8, 22, 8, 0.7]])(q / 30);
  // Ela sobe e sai pelo topo, como o troféu da referência.
  const y = trilha(14, [[0, -4, 7, 0.68], [0.9, -46, 6, 0.9]])(q / 30);
  // Ela sai, cresce, estica e vai embora pelo alto: 42 quadros ao todo, e
  // depois a rajada corre sem ela.
  const trechos: [number, number, Parameters<typeof Fama>[0]["acao"], number, number, number][] = [
    [0, 11, "susto", 0, 10, 520],
    [11, 14, "susto", 11, 24, 470],
    [25, 17, "esticar-e-partir", 44, 92, 240],
  ];
  return (
    <AbsoluteFill style={{ transform: `translate(${x}%, ${y}%)` }}>
      {trechos.map(([de, dur, acao, a, b, altura]) => (
        <Sequence key={de} from={de} durationInFrames={dur}>
          <AbsoluteFill className="items-center justify-center">
            <Fama acao={acao} de={a} ate={b} altura={altura} />
          </AbsoluteFill>
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

const UmaVirada: React.FC<{ quadroAbsoluto: number; n: number; primeira: boolean; dura: number }> = ({
  quadroAbsoluto,
  n,
  primeira,
  dura,
}) => {
  const q = useCurrentFrame();
  const e = noElenco(n * 7);
  const familia = acentoDaCena(n);
  const luz = luzNoQuadro(quadroAbsoluto);
  const comCarta = n % 2 === 0;
  const canto = n % 3;
  // Um trecho de dois quadros não cabe uma entrada de cinco. Onde o corte é
  // mais rápido que a animação, o conteúdo entra pronto.
  const relampago = dura <= 5;
  // A cena inteira deriva o tempo todo: escala e posição nunca ficam onde
  // estavam no quadro anterior. É o que impede o slide.
  const deriva = q / 30;
  const escala = 1.04 + deriva * (comCarta ? 0.1 : 0.16);
  const desloca = (n % 2 ? -1 : 1) * deriva * (comCarta ? 3.2 : 1.1);

  const conteudo = (
    <Cena familia={familia} avanco={0.45} luz={luz} rodape="">
      <AbsoluteFill style={{ opacity: 0.5, transform: `rotate(${deriva * 7}deg)` }}>
        <Raios cor={`var(--wrapped-${familia})`} quantos={24} alcance={1400} giro={n * 11} origem={comCarta ? [50, 50] : [canto === 2 ? 22 : 78, canto === 1 ? 28 : 72]} />
      </AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${escala}) translateX(${desloca}%)` }}>
        {comCarta ? (
          <AbsoluteFill className="items-center justify-center" style={{ paddingRight: "32%" }}>
            <div
              style={{
                width: 440,
                containerType: "inline-size",
                transform: `rotate(${(n % 5) - 2 + deriva * 2.5}deg) scale(${relampago ? 1 + deriva * 0.3 : 0.86 + mola(q / 30, 16, 0.6) * 0.16})`,
              }}
            >
              <CartaWrapped
                acento={familia}
                nome={e.artista}
                metricas={[
                  { rotulo: "Pico", valor: `#${e.pico}` },
                  { rotulo: "Semanas", valor: String(e.semanas) },
                ]}
                colocacao={(n % 12) + 1}
                ano="2026"
              />
            </div>
          </AbsoluteFill>
        ) : (
          <div
            className="flex h-full flex-col"
            style={{
              justifyContent: canto === 1 ? "flex-end" : canto === 2 ? "center" : "flex-start",
              alignItems: canto === 2 ? "flex-end" : "flex-start",
              paddingBottom: canto === 1 ? "9%" : 0,
              paddingTop: canto === 0 ? "7%" : 0,
              // Margem segura: a deriva empurra a cena, e sem isto o nome do
              // artista saía pela borda. Nome de artista cortado é erro, não
              // estilo.
              paddingLeft: "8%",
              paddingRight: "8%",
            }}
          >
            <TipoCinetica
              texto={e.artista}
              de={relampago ? -40 : 0}
              escada={relampago ? 0 : 1.6}
              className={`text-wrapped-${familia}`}
              style={{ fontSize: canto === 2 ? 96 : 126, fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 0.95 }}
            />
            <TipoCinetica
              texto={e.obra}
              de={relampago ? -40 : 2}
              escada={relampago ? 0 : 1.1}
              className="text-wrapped-texto"
              style={{ fontSize: 56, fontWeight: 600, letterSpacing: "-0.02em" }}
            />
            <span
              className="text-wrapped-texto-fraco"
              style={{ fontSize: 30, marginTop: 14, letterSpacing: "0.08em", opacity: relampago ? 1 : passo(q, 4, 9) }}
            >
              PICO #{e.pico} · {e.semanas} SEMANAS
            </span>
          </div>
        )}
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: 0.2 }}>
        <LinhasVelocidade forca={0.5} passoDoTempo={quadroAbsoluto + q} cor={`var(--wrapped-${familia})`} />
      </AbsoluteFill>
    </Cena>
  );

  // A passagem. A primeira virada é a única da peça que estoura: é a saída da
  // carta, e a referência também usa um impacto ali. Todas as outras passam
  // por uma faixa que varre levando a cena nova consigo.
  if (primeira) {
    return (
      <AbsoluteFill>
        {conteudo}
        <Impacto de={0} duracao={8} cor="var(--wrapped-brilho)" />
        <Estilhacos de={1} duracao={22} cores={["var(--wrapped-coral)", "var(--wrapped-ambar)", "var(--wrapped-texto)"]} quantos={34} />
      </AbsoluteFill>
    );
  }
  if (relampago) return conteudo;
  return (
    <AbsoluteFill>
      <Varredura de={0} duracao={4} cor={`var(--wrapped-${familia})`} angulo={n % 2 ? 16 : -16}>
        {conteudo}
      </Varredura>
    </AbsoluteFill>
  );
};

/** A chegada. Daqui ao fim não há corte — e também não há quadro parado. */
const Chegada: React.FC<{ data: string }> = ({ data }) => {
  const q = useCurrentFrame();
  const texto = passo(q, 58, 84);
  const recuo = mola((q - 58) / 30, 12, 0.72);
  const acao = q < 40 ? "sorrir" : "piscar";
  const quadroDela = q < 40 ? Math.min(47, 18 + q) : Math.min(38, (q - 40) % 39);

  return (
    <AbsoluteFill className="overflow-hidden">
      <AbsoluteFill style={{ opacity: 0.16, transform: `rotate(${q * 0.06}deg) scale(1.3)` }}>
        <Raios cor="var(--wrapped-palco)" quantos={30} alcance={1500} />
      </AbsoluteFill>
      {[
        { x: -40, y: -30, g: -18 }, { x: -43, y: 30, g: 11 },
        { x: -27, y: 34, g: 19 }, { x: -24, y: -35, g: -9 },
      ].map((c, i) => {
        const entra = mola((q - 4 - i * 3) / 30, 13, 0.58);
        return (
          <div
            key={`${c.x}-${c.y}`}
            className="absolute left-1/2 top-1/2"
            style={{
              transform:
                `translate(-50%,-50%) translate(${c.x}vw, ${c.y}vh) ` +
                `rotate(${c.g + Math.sin((q + i * 20) / 26) * 2.4}deg) scale(${0.3 + entra * 0.7})`,
              width: 220,
              containerType: "inline-size",
              filter: "drop-shadow(0 10px 24px rgb(0 0 0 / 0.3))",
            }}
          >
            <CartaWrapped
              acento="violeta"
              nome={noElenco(i).artista}
              metricas={[{ rotulo: "Pico", valor: `#${noElenco(i).pico}` }]}
              colocacao={i + 1}
              ano="2026"
            />
          </div>
        );
      })}
      <AbsoluteFill
        className="items-center justify-center"
        style={{
          transform: `translateX(${recuo * -24}%) scale(${0.82 + mola(q / 30, 11, 0.64) * 0.18})`,
          paddingTop: "4%",
        }}
      >
        <div style={{ filter: CONTORNO }}>
          <Fama acao={acao} de={quadroDela} ate={quadroDela} altura={480} />
        </div>
      </AbsoluteFill>
      <div
        className="absolute right-[8%] top-1/2 flex -translate-y-1/2 flex-col items-end"
        style={{ opacity: texto }}
      >
        <TipoCinetica
          texto="WRAPPED EMPIRE"
          de={58}
          escada={0.9}
          className="text-wrapped-palco"
          style={{ fontSize: 56, fontWeight: 700, letterSpacing: "0.08em" }}
        />
        <TipoCinetica
          texto="2026"
          de={66}
          escada={2.4}
          className="text-wrapped-palco"
          style={{ fontSize: 230, fontWeight: 800, letterSpacing: "-0.05em", lineHeight: 0.84 }}
        />
      </div>
      <div
        className="absolute inset-x-0 bottom-[5%] flex items-center justify-center gap-5"
        style={{ opacity: passo(q, 84, 100) }}
      >
        <span className="text-wrapped-palco" style={{ fontSize: 26, fontWeight: 700, letterSpacing: "0.2em" }}>
          EMPIRE HUB
        </span>
        <span className="text-wrapped-palco" style={{ fontSize: 26, fontWeight: 800, letterSpacing: "0.04em" }}>
          {data}
        </span>
      </div>
    </AbsoluteFill>
  );
};

const CONTORNO =
  "drop-shadow(0 6px 0 var(--wrapped-palco)) drop-shadow(0 -6px 0 var(--wrapped-palco)) " +
  "drop-shadow(6px 0 0 var(--wrapped-palco)) drop-shadow(-6px 0 0 var(--wrapped-palco))";
