import { AbsoluteFill, Sequence, Loop, useCurrentFrame, interpolate } from "remotion";
import { Cena } from "../cena/Cena";
import { MarDeCartas, Raios } from "../cena/MarDeCartas";
import { Fama } from "../comum/Fama";
import { CartaWrapped } from "../../../src/components/Wrapped/CartaWrapped";
import { acentoDaCena } from "../../../src/components/Wrapped/acentos";
import { noElenco } from "./elenco";
import { FASES, TOTAL } from "./fases";

// A abertura inteira: o ritmo medido da referência do prêmio, com o nosso
// material.
//
// Da referência vem a FORMA: um campo de objetos em perspectiva com um marcado
// no meio, a câmera entra, o mascote sai com raios, rajada de cortes, estouro,
// e a tela final chapada com ele ao centro e a data no pé.
//
// Da nossa identidade vem a MATÉRIA: as cartas do Wrapped no lugar das caixas,
// a aurora como moldura e não como fundo, a luminância na faixa estreita das 33
// referências, um acento por bloco.
//
// Duas coisas governam a montagem, e as duas vêm da medição:
//
// 1. Os cortes são do FUNDO e da CENA, nunca da Fama. Ela corre contínua por
//    baixo de todas as rajadas. É o que separa esta peça de um clipe de
//    cortes: o que corta é o cenário, e o personagem atravessa.
// 2. O primeiro ato não tem corte nenhum por quase cinco segundos, e mesmo
//    assim o cenário muda por inteiro. Lá a mudança é de movimento: a câmera
//    entra no campo. Resolver isso com um corte seria perder o que faz a
//    explosão do meio valer.

type Trecho = { de: number; dur: number; cena: number };

function trechos(): Trecho[] {
  const cortes = FASES.flatMap((f) => f.cortes).sort((a, b) => a - b);
  const inicios = [0, ...cortes.filter((c) => c > 0)];
  return inicios.map((de, i) => ({
    de,
    dur: (i + 1 < inicios.length ? inicios[i + 1] : TOTAL) - de,
    cena: i,
  }));
}

/** O brilho que a fase pede, de 0 a 1. */
function luzNoQuadro(quadro: number): number {
  const fase = FASES.find((f) => quadro >= f.de && quadro <= f.ate) ?? FASES[0];
  const y = interpolate(quadro, [fase.de, fase.ate], fase.brilho, {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  // As 33 referências vivem entre 47 e 97 numa escala de 255. A curva medida
  // da referência de vídeo vai bem além disso no fim; aqui ela é trazida para
  // a faixa, porque é a faixa que deixa cortar rápido sem dar flash no olho.
  return Math.min(1, Math.max(0, (y - 30) / 150));
}

export const Abertura: React.FC<{ data: string }> = ({ data }) => (
  <AbsoluteFill className="bg-wrapped-palco-fundo">
    {/* ATO 1 — o campo. Sem corte: a câmera entra. */}
    <Sequence durationInFrames={146}>
      <Campo />
    </Sequence>

    {/* ATO 2 — ela sai, e a cena passa a cortar. */}
    <Sequence from={146} durationInFrames={278 - 146}>
      <Rajadas />
    </Sequence>

    {/* O estouro: entra em um quadro e sai esmaecendo. Esmaecendo porque a
        referência não tem corte nenhum entre o estouro e o q272 — um corte na
        volta seria um corte a mais, que a tabela não declara. */}
    <Sequence from={249} durationInFrames={16}>
      <Estouro />
    </Sequence>

    {/* ATO 3 — a chegada. Daqui ao fim não há corte. */}
    <Sequence from={278} durationInFrames={TOTAL - 278}>
      <Chegada data={data} />
    </Sequence>
  </AbsoluteFill>
);

/** O mar de cartas, com a câmera entrando e a carta do ano no meio. */
const Campo: React.FC = () => {
  const quadro = useCurrentFrame();
  const avanco = interpolate(quadro, [0, 145], [0, 0.86], { extrapolateRight: "clamp" });
  return (
    <Cena familia="violeta" avanco={0.04 + avanco * 0.2} luz={luzNoQuadro(quadro) * 0.62} rodape="EMPIRE HUB">
      <MarDeCartas
        avanco={avanco}
        luz={interpolate(avanco, [0, 1], [0.1, 0.62])}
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
      <Loop durationInFrames={72}>
        <AbsoluteFill className="items-center justify-center">
          <Fama acao="dormir" altura={interpolate(avanco, [0, 1], [60, 210])} />
        </AbsoluteFill>
      </Loop>
    </Cena>
  );
};

/**
 * As rajadas: cada corte é outra cena, e cada cena nomeia alguém do ano.
 *
 * Os nomes são os do catálogo, apurados do chart (ver `elenco.ts`). Numa peça
 * que celebra o ano, nome inventado é mentira sobre o próprio ano.
 */
const Rajadas: React.FC = () => {
  const inicio = 146;
  return (
    <AbsoluteFill>
      {trechos()
        .filter((t) => t.de >= inicio && t.de < 278)
        .map((t) => (
          <Sequence key={t.de} from={t.de - inicio} durationInFrames={t.dur}>
            <UmaRajada quadroAbsoluto={t.de} cena={t.cena} />
          </Sequence>
        ))}
      {/* A Fama atravessa as rajadas inteira, sem corte. Ela corre num plano
          próprio, deslocada do centro: no meio ela cobria o nome do artista
          das cenas com carta, e as duas coisas brigavam. */}
      <Sequence durationInFrames={10}>
        <Dela acao="susto" de={0} ate={9} altura={460} />
      </Sequence>
      <Sequence from={10} durationInFrames={34}>
        <Dela acao="susto" de={10} ate={43} altura={420} />
      </Sequence>
      <Sequence from={44} durationInFrames={23}>
        <Dela acao="esticar" de={20} ate={42} altura={248} />
      </Sequence>
      <Sequence from={67} durationInFrames={36}>
        <Dela acao="esticar-e-partir" de={60} ate={95} altura={248} />
      </Sequence>
      <Sequence from={109} durationInFrames={23}>
        <Dela acao="esticar-e-partir" de={140} ate={162} altura={248} />
      </Sequence>
    </AbsoluteFill>
  );
};

const Dela: React.FC<{ acao: Parameters<typeof Fama>[0]["acao"]; de: number; ate: number; altura: number }> = (p) => (
  <AbsoluteFill className="items-center justify-center" style={{ paddingLeft: "34%" }}>
    <Fama {...p} />
  </AbsoluteFill>
);

const UmaRajada: React.FC<{ quadroAbsoluto: number; cena: number }> = ({ quadroAbsoluto, cena }) => {
  const e = noElenco(cena * 7);
  const familia = acentoDaCena(cena);
  const luz = luzNoQuadro(quadroAbsoluto);
  // Carta e nome alternam a CADA corte, e o nome muda de canto. Com dois
  // cortes seguidos de texto no mesmo lugar, só as letras trocavam e a tela
  // quase não mudava — onze cortes ficaram abaixo do piso de diferença. Um
  // corte que não muda a tela não é um corte.
  const comCarta = cena % 2 === 0;
  const canto = cena % 3; // 0 em cima à esquerda, 1 embaixo, 2 à direita
  return (
    <Cena familia={familia} avanco={0.45} luz={luz} rodape="EMPIRE HUB">
      <AbsoluteFill style={{ opacity: 0.5 }}>
        <Raios cor={`var(--wrapped-${familia})`} quantos={24} alcance={1400} giro={cena * 11} origem={comCarta ? [50, 50] : [canto === 2 ? 22 : 78, canto === 1 ? 28 : 72]} />
      </AbsoluteFill>
      {comCarta ? (
        <AbsoluteFill className="items-center justify-center" style={{ paddingRight: "32%" }}>
          <div style={{ width: 440, containerType: "inline-size", transform: `rotate(${(cena % 5) - 2}deg)` }}>
            <CartaWrapped
              acento={familia}
              nome={e.artista}
              metricas={[
                { rotulo: "Pico", valor: `#${e.pico}` },
                { rotulo: "Semanas", valor: String(e.semanas) },
              ]}
              colocacao={(cena % 12) + 1}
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
            textAlign: canto === 2 ? "right" : "left",
            paddingBottom: canto === 1 ? "9%" : 0,
            paddingTop: canto === 0 ? "7%" : 0,
          }}
        >
          <span className={`text-wrapped-${familia}`} style={{ fontSize: canto === 2 ? 96 : 126, fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 0.95 }}>
            {e.artista}
          </span>
          <span className="text-wrapped-texto" style={{ fontSize: 56, fontWeight: 600, letterSpacing: "-0.02em" }}>
            {e.obra}
          </span>
          <span className="text-wrapped-texto-fraco" style={{ fontSize: 30, marginTop: 14, letterSpacing: "0.08em" }}>
            PICO #{e.pico} · {e.semanas} SEMANAS
          </span>
        </div>
      )}
    </Cena>
  );
};

const Estouro: React.FC = () => {
  const q = useCurrentFrame();
  return (
    <AbsoluteFill
      className="bg-wrapped-ambar"
      style={{ opacity: interpolate(q, [0, 4, 15], [1, 1, 0], { extrapolateRight: "clamp" }) }}
    />
  );
};

/**
 * A chegada: a tela chapada no verde-limão, ela ao centro, o nome e a data.
 *
 * Ela sorri, pisca e só então o nome entra — foi o que o dono pediu. Nada de
 * corte daqui ao fim.
 *
 * O contorno escuro na Fama não é enfeite: ela é violeta (#957af8) e, sobre
 * qualquer fundo claro da paleta, o contraste fica entre 1,4 e 3,0 — some.
 */
const Chegada: React.FC<{ data: string }> = ({ data }) => {
  const q = useCurrentFrame();
  const texto = interpolate(q, [87, 112], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const recuo = interpolate(q, [87, 112], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const acao = q < 48 ? "sorrir" : "piscar";
  const quadroDela = q < 48 ? q : Math.min(38, q - 48);

  return (
    <AbsoluteFill className="bg-wrapped-verde overflow-hidden">
      <AbsoluteFill style={{ opacity: 0.16 }}>
        <Raios cor="var(--wrapped-palco)" quantos={30} alcance={1500} />
      </AbsoluteFill>
      {[
        { x: -40, y: -30, g: -18 }, { x: -43, y: 30, g: 11 },
        { x: -27, y: 34, g: 19 }, { x: -24, y: -35, g: -9 },
      ].map((c, i) => (
        <div
          key={`${c.x}-${c.y}`}
          className="absolute left-1/2 top-1/2"
          style={{
            transform:
              `translate(-50%,-50%) translate(${c.x}vw, ${c.y}vh) rotate(${c.g}deg) ` +
              `scale(${interpolate(q, [0, 40], [0.7, 1], { extrapolateRight: "clamp" })})`,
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
      ))}
      <AbsoluteFill
        className="items-center justify-center"
        style={{ transform: `translateX(${recuo * -24}%)`, paddingTop: "4%" }}
      >
        <div style={{ filter: CONTORNO }}>
          {/* de === ate fixa o quadro: a Fama interpola entre os dois pela
              duração da cena, então pedir o mesmo nos dois congela ali. É
              assim, e não com uma <Sequence> de um quadro, que mostraria a
              Fama só no primeiro quadro da chegada inteira. */}
          <Fama acao={acao} de={quadroDela} ate={quadroDela} altura={480} />
        </div>
      </AbsoluteFill>
      <div
        className="absolute right-[8%] top-1/2 flex -translate-y-1/2 flex-col"
        style={{ opacity: texto, transform: `translateY(-50%) translateX(${(1 - texto) * 40}px)` }}
      >
        <span className="text-wrapped-palco" style={{ fontSize: 56, fontWeight: 700, letterSpacing: "0.08em" }}>
          WRAPPED EMPIRE
        </span>
        <span className="text-wrapped-palco" style={{ fontSize: 230, fontWeight: 800, letterSpacing: "-0.05em", lineHeight: 0.84 }}>
          2026
        </span>
      </div>
      <div className="absolute inset-x-0 bottom-[5%] flex items-center justify-center gap-5">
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
