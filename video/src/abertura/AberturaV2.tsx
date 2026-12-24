import { AbsoluteFill, Sequence, useCurrentFrame } from "remotion";
import { Mundo } from "../mundo/Mundo";
import { Credito } from "../mundo/Credito";
import { CAMINHO } from "../mundo/planta";
import { Fama } from "../comum/Fama";
import { CartaWrapped } from "../../../src/components/Wrapped/CartaWrapped";
import { Estilhacos, Impacto, LinhasVelocidade } from "../motion/pecas";
import { Grao, TipoCinetica } from "../motion/textura";
import { kf, mola, passo, prender } from "../motion/curvas";
import { ELENCO, noElenco } from "./elenco";

// A abertura v2: o ano virou um lugar, e a câmera atravessa esse lugar.
//
// 600 quadros, 20 segundos. A tabela de cenas está em
// docs/wrapped/proposta-abertura-v2.md e é ela que manda aqui.
//
// O que isto faz diferente da v1, e por quê:
//
// A v1 trocava de CENA 29 vezes. Esta não troca de cena nenhuma vez até o
// estouro: é uma viagem contínua por um arquivo, e o que muda é onde a câmera
// está. Foi o que o dono apontou quando disse que as cartas não pareciam
// vivas — numa das três referências um objeto nunca fica de frente e parado.
// Na TVING os objetos são o cenário, e a câmera anda entre eles.

export const TOTAL_V2 = 600;

/** Onde a câmera está, em cada quadro. É a espinha da peça. */
function cameraNoQuadro(q: number) {
  // A viagem em profundidade: devagar no campo, firme no corredor, e um
  // arranco no fim, quando ela sai pelo teto.
  const z = kf([
    [0, 0],
    [75, 900],     // as torres
    [150, 4200],   // a descida
    [285, 9000],   // o corredor
    [360, 11800],  // a escada
    [405, 12350],  // o salão, visto de fora: entrar nele é atravessar as cartas
    [435, 13600],  // a subida
  ])(q);

  const linha = CAMINHO(z);

  // A câmera olha de cima no começo (o campo visto do alto), endireita na
  // descida, segue reta pelo corredor e levanta a cabeça na escada.
  const inclina = kf([
    [0, 30], [75, 16], [150, 2], [285, 0], [330, -12], [405, -4], [435, 26],
  ])(q);

  // E vira a cabeça de leve, duas vezes, no corredor: é o que faz a viagem
  // parecer conduzida por alguém e não por um trilho.
  const giro = kf([
    [150, 0], [200, -7], [240, 5], [285, 0], [360, 0], [405, 9],
  ])(q);

  // A subida final: sai pelo teto do arquivo.
  const subida = q > 405 ? mola((q - 405) / 30, 9, 0.95) * 2600 : 0;

  return { x: linha.x, y: linha.y - subida, z, giro, inclina };
}

/**
 * Quem é creditado, quando e onde.
 *
 * Catorze artistas, como a proposta diz. Os tempos acompanham onde a câmera
 * está: ninguém é creditado numa parte da viagem em que não há carta à vista.
 */
const CREDITOS: { i: number; de: number; dura: number; lado: "esquerda" | "direita"; altura: number }[] = [
  { i: 0, de: 92, dura: 44, lado: "esquerda", altura: 0.58 },
  { i: 1, de: 150, dura: 40, lado: "direita", altura: 0.2 },
  { i: 2, de: 196, dura: 38, lado: "esquerda", altura: 0.6 },
  { i: 3, de: 238, dura: 36, lado: "direita", altura: 0.22 },
  { i: 4, de: 276, dura: 34, lado: "esquerda", altura: 0.56 },
  { i: 5, de: 300, dura: 30, lado: "direita", altura: 0.18 },
  { i: 6, de: 322, dura: 28, lado: "esquerda", altura: 0.6 },
  { i: 7, de: 342, dura: 26, lado: "direita", altura: 0.24 },
  { i: 8, de: 360, dura: 24, lado: "esquerda", altura: 0.58 },
  { i: 9, de: 376, dura: 24, lado: "direita", altura: 0.2 },
  { i: 10, de: 392, dura: 22, lado: "esquerda", altura: 0.62 },
  { i: 11, de: 404, dura: 20, lado: "direita", altura: 0.22 },
  { i: 12, de: 416, dura: 18, lado: "esquerda", altura: 0.58 },
  { i: 13, de: 426, dura: 16, lado: "direita", altura: 0.24 },
];

export const AberturaV2: React.FC<{ data: string }> = ({ data }) => (
  <AbsoluteFill className="bg-wrapped-brilho">
    <Sequence durationInFrames={452}>
      <AViagem />
    </Sequence>

    <Sequence from={430} durationInFrames={TOTAL_V2 - 430}>
      <OTitulo data={data} />
    </Sequence>

    <Grao forca={0.04} />
  </AbsoluteFill>
);

const AViagem: React.FC = () => {
  const q = useCurrentFrame();
  const c = cameraNoQuadro(q);
  // A luz sobe ao longo da viagem: o arquivo vai clareando à medida que ela
  // se aproxima da saída.
  const luz = prender(0.5 + (c.z / 13600) * 0.5);
  return (
    <AbsoluteFill>
      <Mundo camera={c} luz={luz} />

      {/* As linhas de velocidade só na subida final. */}
      <AbsoluteFill style={{ opacity: passo(q, 408, 432) * 0.5 }}>
        <LinhasVelocidade forca={0.6} passoDoTempo={q} cor="var(--wrapped-texto-aba)" />
      </AbsoluteFill>

      {CREDITOS.map((cr) => (
        <Credito
          key={cr.de}
          entrada={noElenco(cr.i)}
          de={cr.de}
          dura={cr.dura}
          lado={cr.lado}
          altura={cr.altura}
        />
      ))}

      {/* O selo da peça, que fica do começo ao fim como o 07PM da Broadcast. */}
      <div
        className="absolute left-[7%] top-[8%] flex items-center gap-3"
        style={{ opacity: passo(q, 10, 30) }}
      >
        <span className="bg-wrapped-texto-aba text-wrapped-texto" style={{ fontSize: 17, fontWeight: 800, letterSpacing: "0.18em", padding: "7px 12px" }}>
          WRAPPED EMPIRE
        </span>
        <span className="text-wrapped-texto-aba" style={{ fontSize: 17, fontWeight: 700, letterSpacing: "0.18em" }}>
          O ARQUIVO DE 2026
        </span>
      </div>

      {/* A Fama sai do arquivo junto com a câmera: primeira das duas vezes. */}
      <Sequence from={412} durationInFrames={40}>
        <ElaSobe />
      </Sequence>
      <Sequence from={424} durationInFrames={28}>
        <Impacto de={0} duracao={9} cor="var(--wrapped-texto)" />
        <Estilhacos de={1} duracao={24} cores={["var(--wrapped-coral)", "var(--wrapped-ambar)", "var(--wrapped-violeta)"]} quantos={40} />
      </Sequence>
    </AbsoluteFill>
  );
};

const ElaSobe: React.FC = () => {
  const q = useCurrentFrame();
  return (
    <AbsoluteFill
      className="items-center justify-center"
      style={{ transform: `translateY(${(1 - mola(q / 30, 8, 0.95)) * 70 - q * 1.1}%)` }}
    >
      <Fama acao="esticar-e-partir" de={40} ate={92} altura={240} />
    </AbsoluteFill>
  );
};

/**
 * O título, com as cartas atravessando as letras.
 *
 * É o truque da Broadcast, e o único jeito de uma tipografia grande conviver
 * com objetos sem parecer colagem: parte das cartas passa ATRÁS das letras e
 * parte passa NA FRENTE. A profundidade existe de verdade.
 */
const OTitulo: React.FC<{ data: string }> = ({ data }) => {
  const q = useCurrentFrame();
  const subir = (atraso: number) => mola((q - atraso) / 30, 7, 0.9);
  return (
    <AbsoluteFill className="bg-wrapped-brilho overflow-hidden">
      {/* As que passam ATRÁS do título. */}
      {CARTAS_DO_TITULO.filter((c) => c.atras).map((c) => (
        <CartaQueSobe key={`${c.x}-${c.atraso}`} {...c} avanco={subir(c.atraso)} />
      ))}

      <AbsoluteFill className="items-center justify-center" style={{ flexDirection: "column" }}>
        <TipoCinetica
          texto="WRAPPED EMPIRE"
          de={30}
          escada={1.1}
          className="text-wrapped-texto-aba"
          style={{ fontSize: 72, fontWeight: 700, letterSpacing: "0.1em" }}
        />
        <TipoCinetica
          texto="2026"
          de={44}
          escada={3}
          className="text-wrapped-texto-aba"
          style={{ fontSize: 330, fontWeight: 800, letterSpacing: "-0.05em", lineHeight: 0.9 }}
        />
      </AbsoluteFill>

      {/* As que passam NA FRENTE. */}
      {CARTAS_DO_TITULO.filter((c) => !c.atras).map((c) => (
        <CartaQueSobe key={`${c.x}-${c.atraso}`} {...c} avanco={subir(c.atraso)} />
      ))}

      {/* A Fama chega por último, à direita, e é a segunda e última vez.
          Só existe a partir do quadro 70: antes disso o cálculo do quadro dela
          dava negativo, e a validação da sequência recusou — com razão. */}
      <Sequence from={70}>
        <ADela />
      </Sequence>

      <div
        className="absolute inset-x-0 bottom-[6%] flex items-center justify-center gap-5"
        style={{ opacity: passo(q, 92, 110) }}
      >
        <span className="bg-wrapped-texto-aba text-wrapped-texto" style={{ fontSize: 20, fontWeight: 800, letterSpacing: "0.2em", padding: "8px 14px" }}>
          EMPIRE HUB
        </span>
        <span className="text-wrapped-texto-aba" style={{ fontSize: 20, fontWeight: 700, letterSpacing: "0.1em" }}>
          {data}
        </span>
      </div>
    </AbsoluteFill>
  );
};

/** A chegada dela: sorri, depois pisca em laço. */
const ADela: React.FC = () => {
  const q = useCurrentFrame();
  const sorrindo = q < 48;
  const quadro = sorrindo
    ? prender(18 + q, 0, 47)
    : prender((q - 48) % 39, 0, 38);
  return (
    <div
      className="absolute bottom-[4%] right-[4%]"
      style={{
        transform: `translateY(${(1 - mola(q / 30, 9, 0.68)) * 90}%)`,
        filter: CONTORNO,
      }}
    >
      {/* No canto e menor: no meio ela cobria as letras do título, e quem
          fecha a peça é o nome, não o mascote. */}
      <Fama acao={sorrindo ? "sorrir" : "piscar"} de={quadro} ate={quadro} altura={330} />
    </div>
  );
};

type CartaSubindo = { x: number; giro: number; tamanho: number; atraso: number; atras: boolean; quem: number };

// As de trás sobem alto e cruzam as letras; as da frente ficam nas bordas e
// sobem pouco. A primeira versão punha as da frente no meio e elas tapavam o
// "2026" — o truque da Broadcast é o objeto CRUZAR a tipografia, não cobri-la.
const CARTAS_DO_TITULO: CartaSubindo[] = [
  { x: 14, giro: -13, tamanho: 250, atraso: 6, atras: true, quem: 0 },
  { x: 33, giro: 8, tamanho: 300, atraso: 12, atras: true, quem: 1 },
  { x: 58, giro: -6, tamanho: 270, atraso: 9, atras: true, quem: 2 },
  { x: 81, giro: 14, tamanho: 320, atraso: 15, atras: true, quem: 3 },
  { x: 6, giro: 11, tamanho: 230, atraso: 22, atras: false, quem: 4 },
  { x: 94, giro: -9, tamanho: 250, atraso: 26, atras: false, quem: 5 },
  { x: 47, giro: 5, tamanho: 180, atraso: 34, atras: false, quem: 6 },
];

const CartaQueSobe: React.FC<CartaSubindo & { avanco: number }> = ({
  x, giro, tamanho, atras, quem, avanco,
}) => {
  const e = ELENCO[quem % ELENCO.length];
  return (
    <div
      style={{
        position: "absolute",
        left: `${x}%`,
        bottom: `${-34 + avanco * (atras ? 62 : 22)}%`,
        width: tamanho,
        containerType: "inline-size",
        transform: `translateX(-50%) rotate(${giro * avanco}deg)`,
        filter: `drop-shadow(0 ${atras ? 10 : 22}px ${atras ? 20 : 40}px rgb(0 0 0 / ${atras ? 0.12 : 0.22}))`,
      }}
    >
      <CartaWrapped
        acento={(["coral", "violeta", "ambar", "verde"] as const)[quem % 4]}
        nome={e.artista}
        metricas={[{ rotulo: "Pico", valor: `#${e.pico}` }]}
        colocacao={quem + 1}
        ano="2026"
      />
    </div>
  );
};

const CONTORNO =
  "drop-shadow(0 5px 0 var(--wrapped-brilho)) drop-shadow(0 -5px 0 var(--wrapped-brilho)) " +
  "drop-shadow(5px 0 0 var(--wrapped-brilho)) drop-shadow(-5px 0 0 var(--wrapped-brilho))";
