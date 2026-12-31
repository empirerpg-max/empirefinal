import { Img, staticFile, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { validarFama, alturaDaImagem, QUADROS, type Acao } from "./fama-regras";

/**
 * A Fama tocando uma faixa de uma das suas sequências.
 *
 * As sequências são WebP com canal alfa, e isso não é detalhe: os nove `.webm`
 * do pacote do mascote estão todos em `yuv420p`, SEM alfa, incluindo os dois
 * cujo nome diz `_transparente`. Montar com eles põe a Fama dentro de um
 * retângulo preto chapado sobre a aurora, e isso só aparece quando a peça já
 * está pronta.
 *
 * A faixa é `de`..`ate` dentro da sequência, espalhada pela duração da
 * `<Sequence>` que envolve este componente. É assim, e não tocando a ação
 * inteira, porque as janelas da abertura são mais curtas que as ações: a
 * escolha é qual trecho mostrar, nunca acelerar o movimento — a curva do rig é
 * parte do personagem.
 */
export const Fama: React.FC<{
  acao: Acao;
  de?: number;
  ate?: number;
  /**
   * Altura do SÍMBOLO em pixels de tela — não a da imagem. É assim porque o
   * símbolo ocupa frações diferentes do quadro em cada sequência; pedir a
   * altura da imagem faria a Fama encolher ao mudar de ação.
   */
  altura: number;
  className?: string;
}> = ({ acao, de = 0, ate = QUADROS[acao] - 1, altura, className }) => {
  validarFama(acao, de, ate, altura);
  const quadro = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const indice = Math.round(
    interpolate(quadro, [0, Math.max(1, durationInFrames - 1)], [de, ate], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );

  return (
    <Img
      src={staticFile(`fama/${acao}/${String(indice).padStart(3, "0")}.webp`)}
      style={{ height: alturaDaImagem(acao, altura), width: "auto" }}
      className={className}
    />
  );
};
