import { AbsoluteFill, Sequence, Loop, useCurrentFrame, interpolate } from "remotion";
import { Aurora } from "../comum/Aurora";
import { Fama } from "../comum/Fama";
import { Chegada } from "./Chegada";
import { FASES, TOTAL } from "./fases";
import { acentoDaCena } from "../../../src/components/Wrapped/acentos";

// A abertura inteira, montada sobre FASES.
//
// Duas coisas governam tudo o que segue, e vêm da medição da referência:
//
// 1. Os cortes são do FUNDO, nunca da Fama. Ela corre contínua por baixo de
//    todas as rajadas. É o que separa esta peça de um clipe de cortes: o que
//    corta é o cenário, e o personagem atravessa.
// 2. O primeiro ato não tem corte nenhum por quase cinco segundos, e mesmo
//    assim o cenário muda por inteiro. Lá a mudança é de movimento: a aurora
//    cresce e acende. Resolver isso com um corte seria perder o que faz a
//    explosão do meio valer.

/**
 * As vistas por onde os cortes passam, em ordem.
 *
 * São explícitas, e não calculadas: a primeira tentativa derivou zoom e foco
 * do índice por aritmética, e metade dos cortes caiu perto demais do anterior
 * para a troca ser visível. Aqui cada vista é longe das vizinhas — zoom alto
 * depois de baixo, cantos opostos, e a cena espelhada — então todo corte é um
 * corte. O espelho entrou porque só reenquadrar não bastava: a aurora é suave,
 * e deslocar uma arte suave troca pouco pixel; vários cortes ficavam raspando
 * o piso (14,1 a 14,9 contra 15). Espelhar vira a cena inteira sem deixar
 * canto vazio, como rodar deixaria.
 *
 * São OITO, e isso importa: com sete, um número ímpar, o ciclo acaba juntando
 * dois zooms parecidos (a lista volta ao começo fora de fase), e foi
 * exatamente o que deixou o corte do q274 em 12,8 — abaixo do piso — porque
 * ele cai na fase escura, onde pouca diferença some de vez. Com oito, a
 * alternância baixo-alto se mantém dê a volta quantas vezes der.
 */
const VISTAS: Vista[] = [
  { zoom: 1.0, foco: [8, 18], espelho: [false, false] },
  { zoom: 1.45, foco: [88, 84], espelho: [true, true] },
  { zoom: 1.03, foco: [78, 6], espelho: [false, true] },
  { zoom: 1.42, foco: [12, 90], espelho: [true, false] },
  { zoom: 1.06, foco: [46, 96], espelho: [true, true] },
  { zoom: 1.48, foco: [6, 44], espelho: [false, false] },
  { zoom: 1.02, foco: [96, 34], espelho: [true, false] },
  { zoom: 1.4, foco: [40, 10], espelho: [false, true] },
];

/** Um trecho de fundo: começa num corte (ou no início) e vai até o próximo. */
type Trecho = { de: number; dur: number; cena: number } & Vista;
type Vista = { zoom: number; foco: [number, number]; espelho: [boolean, boolean] };

function trechosDeFundo(): Trecho[] {
  const cortes = FASES.flatMap((f) => f.cortes).sort((a, b) => a - b);
  const inicios = [0, ...cortes.filter((c) => c > 0)];
  return inicios.map((de, i) => ({
    de,
    dur: (i + 1 < inicios.length ? inicios[i + 1] : TOTAL) - de,
    // A roda de acentos do app decide a sequência de famílias: é a mesma
    // proporção medida nas 33 referências, e andar por ela em ordem é o que
    // cumpre essa proporção (espalhar por hash entrega qualquer mistura).
    cena: i,
    ...VISTAS[i % VISTAS.length],
  }));
}

/** O brilho que a fase pede, de 0 a 1, para a força da aurora. */
const Fundo: React.FC = () => {
  const quadro = useCurrentFrame();
  const fase = FASES.find((f) => quadro >= f.de && quadro <= f.ate) ?? FASES[0];
  const alvo = interpolate(quadro, [fase.de, fase.ate], fase.brilho, {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill>
      {trechosDeFundo().map((t) => (
        <Sequence key={t.de} from={t.de} durationInFrames={t.dur}>
          <Aurora
            familia={acentoDaCena(t.cena)}
            forca={Math.min(1, alvo / 173)}
            deriva={0.06}
            zoom={t.zoom}
            foco={t.foco}
            espelho={t.espelho}
          />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

export const Abertura: React.FC<{ data: string }> = ({ data }) => (
  <AbsoluteFill className="bg-wrapped-palco-fundo">
    {/* O fundo, até a chegada tomar a tela. */}
    <Sequence durationInFrames={278}>
      <Fundo />
    </Sequence>

    {/* A Fama, contínua por baixo dos cortes.
        As faixas saem da medição das sequências, não de palpite: em `esticar` o
        estirão sobe entre os quadros 20 e 80; em `esticar-e-partir` ele sobe
        até o 80 e fica no alto até o 140, voltando entre 140 e 160. */}
    <Sequence durationInFrames={146}>
      {/* Dormindo em volta, para não desacelerar o movimento: 146 quadros de
          uma ação de 72 tocariam a 49% da velocidade, e a curva do rig é parte
          do personagem. */}
      <Aproximando />
    </Sequence>
    <Sequence from={146} durationInFrames={10}>
      <Famazinha acao="susto" de={0} ate={9} altura={380} />
    </Sequence>
    <Sequence from={156} durationInFrames={34}>
      <Famazinha acao="susto" de={10} ate={43} altura={380} />
    </Sequence>
    <Sequence from={190} durationInFrames={23}>
      <Famazinha acao="esticar" de={20} ate={42} altura={248} />
    </Sequence>
    <Sequence from={213} durationInFrames={36}>
      <Famazinha acao="esticar-e-partir" de={60} ate={95} altura={248} />
    </Sequence>
    <Sequence from={255} durationInFrames={23}>
      <Famazinha acao="esticar-e-partir" de={140} ate={162} altura={248} />
    </Sequence>

    {/* O estouro: um quadro claro que cobre a passagem de partida para
        inteira. É o truque da referência — o corte mais forte esconde a
        costura mais difícil. */}
    <Sequence from={249} durationInFrames={16}>
      <Estouro />
    </Sequence>

    {/* A chegada. Daqui ao fim não há corte: ela sorri, pisca e desliza. */}
    <Sequence from={278} durationInFrames={48}>
      <Chegada data={data} deslize={0} acao="sorrir" de={0} ate={47} />
    </Sequence>
    <Sequence from={326} durationInFrames={39}>
      <Chegada data={data} deslize={0} acao="piscar" de={0} ate={38} />
    </Sequence>
    <Sequence from={365} durationInFrames={TOTAL - 365}>
      <Deslizando data={data} />
    </Sequence>
  </AbsoluteFill>
);

/** A Fama centralizada, do tamanho que a fase pede. */
const Famazinha: React.FC<{ acao: Parameters<typeof Fama>[0]["acao"]; de?: number; ate?: number; altura: number }> = (p) => (
  <AbsoluteFill className="items-center justify-center">
    <Fama {...p} />
  </AbsoluteFill>
);

/**
 * O estouro: entra em um quadro e sai esmaecendo.
 *
 * Sai esmaecendo, e não cortando, porque a referência não tem corte nenhum
 * entre o estouro (q249) e o q272 — um corte na volta seria um corte a mais,
 * que a tabela não declara e o detector acusaria.
 */
const Estouro: React.FC = () => {
  const q = useCurrentFrame();
  return (
    <AbsoluteFill
      className="bg-wrapped-violeta"
            // A saída é longa de propósito: com 9 quadros, a queda por quadro
      // chegava a 28 na medida de diferença, perto do que um corte marca — e a
      // referência não tem corte nenhum entre o estouro e o q272.
      style={{ opacity: interpolate(q, [0, 4, 15], [1, 1, 0], { extrapolateRight: "clamp" }) }}
    />
  );
};

/**
 * O primeiro ato: a Fama dorme enquanto a câmera se aproxima.
 *
 * A aproximação é o movimento que o ato pede — na referência o cenário muda
 * por inteiro nesses cinco segundos sem um corte sequer, e quem muda é a
 * câmera. Sem ela, a Fama fica do mesmo tamanho parada no centro e o ato vira
 * uma espera.
 *
 * Em volta de 72 quadros, e não espalhada pelos 146, para não desacelerar o
 * movimento: 146 quadros de uma ação de 72 tocariam a 49% da velocidade, e a
 * curva do rig é parte do personagem.
 */
const Aproximando: React.FC = () => {
  const q = useCurrentFrame();
  const altura = interpolate(q, [0, 145], [185, 340]);
  return (
    <Loop durationInFrames={72}>
      <AbsoluteFill className="items-center justify-center">
        <Fama acao="dormir" altura={altura} />
      </AbsoluteFill>
    </Loop>
  );
};

const Deslizando: React.FC<{ data: string }> = ({ data }) => {
  const q = useCurrentFrame();
  return <Chegada data={data} deslize={interpolate(q, [0, 24], [0, 1], { extrapolateRight: "clamp" })} />;
};
