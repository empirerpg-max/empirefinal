import { AbsoluteFill } from "remotion";
import { CartaWrapped } from "../../../src/components/Wrapped/CartaWrapped";
import { acentoDaCena } from "../../../src/components/Wrapped/acentos";

/**
 * O mar de cartas em perspectiva — o cenário de abertura.
 *
 * É a leitura da referência traduzida para a nossa identidade. Lá, o primeiro
 * ato é um campo de caixas cinzas em perspectiva, cobertas de grafite, com uma
 * caixa marcada no meio; a câmera entra nela e o mascote sai. Aqui as caixas
 * são as cartas do Wrapped — a peça que já carrega a identidade, reaproveitada
 * do app e não redesenhada, com as proporções medidas das 33 referências
 * (900×1260, inclinação de 2,4°, grão, aba destacável).
 *
 * A profundidade é CSS 3D de verdade (`perspective` + `translateZ`), porque é
 * ela que faz o campo existir: cartas só espalhadas no plano dariam um mosaico,
 * e o que a referência tem é um lugar onde a câmera entra.
 */

/** Onde cada carta fica. z negativo é mais longe. */
const CAMPO: { x: number; y: number; z: number; giro: number; nome: string }[] = [
  { x: -42, y: -22, z: -900, giro: -16, nome: "AURORA" },
  { x: 36, y: -28, z: -1050, giro: 14, nome: "KAIO" },
  { x: -30, y: 24, z: -760, giro: 9, nome: "RAYNA" },
  { x: 44, y: 20, z: -820, giro: -11, nome: "DERBY" },
  { x: -52, y: 2, z: -520, giro: -22, nome: "NOVA" },
  { x: 54, y: -4, z: -560, giro: 19, nome: "LUME" },
  { x: -18, y: -34, z: -340, giro: 6, nome: "ÍRIS" },
  { x: 22, y: 32, z: -300, giro: -8, nome: "ZAN" },
];

export const MarDeCartas: React.FC<{
  /** Quanto a câmera avançou, de 0 (longe) a 1 (dentro da carta central). */
  avanco?: number;
  /** A carta do meio, a que se abre. */
  central?: React.ReactNode;
  /**
   * Quanta luz bate no campo, de 0 a 1.
   *
   * As cartas têm gradiente claro por desenho, e um campo delas no escuro
   * acendia a cena inteira: a abertura marcava 63 de luminância média quando a
   * referência abre em 43, e escurecer a aurora não mexia nisso porque não era
   * ela que iluminava. Na referência os objetos do primeiro ato são caixas
   * cinza-escuras — coisas mal iluminadas, ao longe. É o que isto faz.
   */
  luz?: number;
}> = ({ avanco = 0, central, luz = 1 }) => (
  <AbsoluteFill style={{ perspective: 1400, perspectiveOrigin: "50% 48%" }}>
    <AbsoluteFill
      style={{
        transformStyle: "preserve-3d",
        transform: `translateZ(${avanco * 620}px)`,
        filter: `brightness(${0.18 + luz * 0.82})`,
      }}
    >
      {CAMPO.map((c, i) => (
        <div
          key={c.nome}
          className="absolute left-1/2 top-1/2"
          style={{
            transform:
              `translate(-50%, -50%) translate3d(${c.x}vw, ${c.y}vh, ${c.z}px) ` +
              `rotateY(${c.giro}deg) rotateX(${c.giro / 3}deg)`,
            width: 420,
            // As de trás ficam mais apagadas: é o que dá a sensação de campo.
            opacity: 0.32 + (c.z + 1100) / 1100 * 0.5,
            containerType: "inline-size",
          }}
        >
          <CartaWrapped
            acento={acentoDaCena(i)}
            nome={c.nome}
            metricas={[{ rotulo: "No ano", valor: "—" }]}
            colocacao={i + 1}
            ano="2026"
          />
        </div>
      ))}
      {central ? (
        <div
          className="absolute left-1/2 top-1/2"
          style={{ transform: "translate(-50%, -50%) translateZ(-120px)", width: 520, containerType: "inline-size" }}
        >
          {central}
        </div>
      ) : null}
    </AbsoluteFill>
  </AbsoluteFill>
);

/**
 * Os raios da explosão: o que faz a saída do mascote ter força.
 *
 * Na referência eles são leques de linhas que irradiam do ponto de onde o
 * mascote sai. São desenhados, não desfocados — um brilho borrado no lugar
 * deles não lê como impacto.
 */
export const Raios: React.FC<{
  cor: string;
  quantos?: number;
  alcance?: number;
  giro?: number;
  /** De onde eles saem, em % da tela. O padrão é o centro. */
  origem?: [number, number];
}> = ({ cor, quantos = 26, alcance = 1100, giro = 0, origem = [50, 50] }) => (
  <AbsoluteFill>
    <div
      className="absolute"
      style={{ left: `${origem[0]}%`, top: `${origem[1]}%`, transform: `rotate(${giro}deg)` }}
    >
      {Array.from({ length: quantos }, (_, i) => {
        const a = (360 / quantos) * i;
        const comp = alcance * (0.45 + ((i * 7) % 11) / 11 * 0.55);
        return (
          <div
            key={i}
            className="absolute left-0 top-0 origin-left"
            style={{
              width: comp,
              height: 3 + ((i * 5) % 7),
              background: `linear-gradient(90deg, ${cor} 0%, transparent 92%)`,
              transform: `rotate(${a}deg)`,
            }}
          />
        );
      })}
    </div>
  </AbsoluteFill>
);
