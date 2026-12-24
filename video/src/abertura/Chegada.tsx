import { AbsoluteFill, interpolate } from "remotion";
import { Fama } from "../comum/Fama";
import { QUADROS, type Acao } from "../comum/fama-regras";

/**
 * A chegada: a Fama já voltou a ser o logo, sorri, pisca e desliza para a
 * esquerda, abrindo espaço para o nome.
 *
 * O fundo é o `--wrapped-violeta` do app, sem cor nova: ele tem brilho Y=173,
 * que é exatamente onde a referência trava no fim. A cor da marca já estava no
 * ponto.
 *
 * `deslize` vai de 0 (a Fama no centro, sem nome) a 1 (ela à esquerda, o nome
 * ao lado). É um parâmetro, e não duas peças, porque o deslize precisa ser
 * contínuo: cortar do centro para o lado é exatamente o que a referência não
 * faz na parte final.
 */
export const Chegada: React.FC<{
  data: string;
  deslize?: number;
  acao?: Acao;
  de?: number;
  ate?: number;
}> = ({ data, deslize = 1, acao = "piscar", de = QUADROS.piscar - 1, ate = QUADROS.piscar - 1 }) => {
  // No centro, a Fama ocupa a largura toda; deslizando, ela recua para a
  // coluna da esquerda. A largura do bloco dela é o que a move.
  const largura = interpolate(deslize, [0, 1], [100, 34]);
  const texto = interpolate(deslize, [0.45, 1], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill className="flex-row items-center bg-wrapped-violeta">
      <div className="flex items-center justify-end pr-[3%]" style={{ width: `${largura}%` }}>
        <Fama acao={acao} de={de} ate={ate} altura={520} />
      </div>
      <div
        className="flex w-[52%] flex-col justify-center gap-2"
        style={{ opacity: texto, transform: `translateX(${(1 - texto) * -40}px)` }}
      >
        <span className="text-wrapped-palco" style={{ fontSize: 86, fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1 }}>
          Wrapped Empire
        </span>
        <span className="text-wrapped-palco" style={{ fontSize: 190, fontWeight: 800, letterSpacing: "-0.05em", lineHeight: 0.9 }}>
          2026
        </span>
        {/* Cor sólida, sem `opacity`: esmaecer um texto sobre um fundo mistura as
            duas cores e produz um tom que token nenhum tem — e aqui derrubava o
            contraste de 8,6:1 para 4,9:1, raspando o mínimo. As referências do
            Wrapped usam texto cheio. */}
        <span className="text-wrapped-palco" style={{ fontSize: 40, marginTop: 12 }}>
          {data}
        </span>
      </div>
    </AbsoluteFill>
  );
};
