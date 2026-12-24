import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Fama } from "../comum/Fama";
import { mola, passo, prender } from "../motion/curvas";

/**
 * A Fama escorre, solta uma gota, e a gota vira a tela.
 *
 * O dono disse: "a esticada do logo não fez sentido pq não tava puxando nada
 * com ele". Estava certo, e por uma razão que eu só vi olhando a sequência
 * quadro a quadro: `esticar-e-partir` não é uma esticada para cima. É a Fama
 * escorrendo como líquido, se alongando até partir, soltando uma gota que cai,
 * e voltando ao normal. Eu tinha usado isso como "ela sobe esticando" — a ação
 * tocava e nada acontecia por causa dela.
 *
 * Aqui a gota tem consequência: ela cai, cresce e pinta a tela inteira. É ela
 * que leva a peça do arquivo claro para o palco escuro do título.
 *
 * E isso resolve o segundo defeito junto. A passagem da viagem para o título
 * era um corte seco — o que o dono chamou de mecânico. Nas três referências
 * medidas, a cena quase nunca corta: ela passa de uma para outra por uma FORMA
 * que atravessa. Aqui a forma é a gota, e ela é da identidade do app.
 */

/** Quando a gota se solta, dentro desta sequência. */
export const QUADRO_DA_GOTA = 26;
/** Quando ela já cobriu a tela: daqui em diante é o palco do título. */
export const QUADRO_DO_PALCO = 46;

export const AGota: React.FC = () => {
  const q = useCurrentFrame();

  // A Fama escorrendo. A ação tem 210 quadros e o escorrer útil está no
  // começo: entre 0 e 96 ela se alonga, parte e a gota cai.
  const dela = prender(Math.round(q * 2.6), 0, 95);

  // A gota: cai, e ao cair cresce. O crescimento é uma mola seca — ela chega
  // antes do olho acompanhar, que é o que dá o baque.
  const caida = passo(q, QUADRO_DA_GOTA, QUADRO_DO_PALCO);
  const raio = mola(caida, 10, 0.98) * 2300;

  return (
    <AbsoluteFill>
      {q < QUADRO_DA_GOTA + 14 && (
        <AbsoluteFill
          className="items-center justify-center"
          style={{
            // Ela sobe junto com a câmera, que está saindo pelo teto.
            transform: `translateY(${34 - q * 2.1}%)`,
            opacity: 1 - passo(q, QUADRO_DA_GOTA + 4, QUADRO_DA_GOTA + 14),
          }}
        >
          <Fama acao="esticar-e-partir" de={dela} ate={dela} altura={240} />
        </AbsoluteFill>
      )}

      {/* A gota, virando a tela. */}
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        <div
          className="bg-wrapped-palco absolute"
          style={{
            left: "50%",
            top: "46%",
            width: raio,
            height: raio,
            marginLeft: -raio / 2,
            marginTop: -raio / 2,
            // Ela deixa de ser círculo quando já é tela: um círculo gigante
            // tem canto vazio em 16:9 até ficar grande demais.
            borderRadius: `${Math.max(0, 50 - caida * 44)}%`,
            transform: `scaleY(${1 + (1 - caida) * 0.5})`,
          }}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
