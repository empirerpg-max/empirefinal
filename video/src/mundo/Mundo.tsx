import { AbsoluteFill } from "remotion";
import { CartaWrapped } from "../../../src/components/Wrapped/CartaWrapped";
import { type Camera, transformDaCamera, transformDoObjeto } from "./camera";
import { type CartaNoMundo, cartasPerto, comDetalhe } from "./planta";
import { noElenco } from "../abertura/elenco";

// O arquivo do ano, desenhado.
//
// Largura de uma carta no mundo: 900 unidades, a mesma proporção da carta do
// app. Com a perspectiva abaixo, uma carta a 900 de distância ocupa meia tela
// — é essa razão que dá a escala de prédio da referência da TVING.
const LARGURA = 900;
const PERSPECTIVA = 1500;

export const Mundo: React.FC<{
  camera: Camera;
  /** Pinta tudo com esta luz, de 0 (vulto) a 1 (cheio). */
  luz?: number;
  /** A cor do ar do arquivo. Clara, como as duas referências novas. */
  ambiente?: string;
}> = ({ camera, luz = 1, ambiente = "var(--wrapped-brilho)" }) => {
  const perto = cartasPerto(camera);
  const detalhadas = comDetalhe(perto, camera);
  return (
    <AbsoluteFill style={{ perspective: PERSPECTIVA, perspectiveOrigin: "50% 46%", background: ambiente }}>
      <AbsoluteFill
        style={{
          transformStyle: "preserve-3d",
          transform: transformDaCamera(camera),
          transformOrigin: "50% 50%",
        }}
      >
        {perto.map((c, i) => (
          <UmaCarta
            key={`${c.x}-${c.y}-${c.z}`}
            carta={c}
            indice={i}
            inteira={detalhadas.has(c)}
            distancia={c.z - camera.z}
            luz={luz}
          />
        ))}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const UmaCarta: React.FC<{
  carta: CartaNoMundo;
  indice: number;
  inteira: boolean;
  distancia: number;
  luz: number;
}> = ({ carta, indice, inteira, distancia, luz }) => {
  // O que está longe some no ar, como numa foto de verdade. Sem isto o fundo
  // tem o mesmo peso que a frente e a profundidade desaparece.
  // O ar some com a distância, mas nunca de todo: com o piso em 0,12 o campo
  // de torres inteiro desaparecia no preto, e a primeira cena ficava vazia.
  const ar = Math.max(0.1, 1 - distancia / 3600);
  const e = noElenco(indice * 7 + Math.round(carta.z / 160));
  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        width: LARGURA,
        marginLeft: -LARGURA / 2,
        marginTop: -LARGURA * 0.7,
        containerType: "inline-size",
        transformStyle: "preserve-3d",
        transform: `${transformDoObjeto(carta)} rotateX(${carta.tombo}deg)`,
        filter: `brightness(${0.55 + luz * 0.45})`,
        // Longe = mais perto da cor do ar, não mais escuro. Num arquivo claro
        // a distância clareia; escurecer faria o fundo sumir no nada.
        opacity: 0.25 + ar * 0.75,
      }}
    >
      {inteira ? (
        <CartaWrapped
          acento={(["coral", "violeta", "ambar", "verde"] as const)[indice % 4]}
          nome={e.artista}
          metricas={[
            { rotulo: "Pico", valor: `#${e.pico}` },
            { rotulo: "Semanas", valor: String(e.semanas) },
          ]}
          colocacao={(indice % 12) + 1}
          ano="2026"
        />
      ) : (
        <Vulto acento={`var(--wrapped-${(["coral", "violeta", "ambar", "verde"] as const)[indice % 4]})`} />
      )}
    </div>
  );
};

/**
 * Uma carta vista de longe: a silhueta, o brilho do topo e nada mais.
 *
 * É o que a TVING faz com tudo que não está no primeiro plano, e é o que
 * permite ter oitenta cartas num quadro sem pagar por oitenta.
 */
const Vulto: React.FC<{ acento: string }> = ({ acento }) => (
  <div
    className="bg-wrapped-palco"
    style={{
      width: "100%",
      aspectRatio: "900 / 1260",
      borderRadius: "3.5cqw",
      // A lombada clara: é o que identifica uma carta de longe, e o que
      // transforma uma parede de retângulos escuros numa estante.
      boxShadow: "inset -3cqw 0 0 var(--wrapped-brilho)",
    }}
  >
    <div
      style={{
        margin: "9cqw auto 0",
        width: "44cqw",
        height: "44cqw",
        borderRadius: "50%",
        background: acento,
        opacity: 0.5,
      }}
    />
  </div>
);
