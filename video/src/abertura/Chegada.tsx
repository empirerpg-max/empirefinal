import { AbsoluteFill, useCurrentFrame, interpolate } from "remotion";
import { Fama } from "../comum/Fama";
import { QUADROS } from "../comum/fama-regras";

/**
 * A chegada: a Fama já voltou a ser o logo e desliza para a esquerda, abrindo
 * espaço para o nome.
 *
 * O fundo é o `--wrapped-violeta` do app, sem cor nova: ele tem brilho Y=173,
 * que é exatamente onde a referência trava no fim. A cor da marca já estava no
 * ponto.
 *
 * A divisão em duas colunas não é estética: um logo centralizado nunca
 * preencheria um quadro 16:9, e foi "abrir espaço ao lado" que deu a
 * composição.
 */
export const Chegada: React.FC<{ data: string; desliza?: boolean }> = ({ data, desliza = true }) => {
  const quadro = useCurrentFrame();
  const entrada = desliza ? interpolate(quadro, [0, 25], [0, 1], { extrapolateRight: "clamp" }) : 1;

  return (
    <AbsoluteFill className="flex-row items-center bg-wrapped-violeta">
      <div className="flex w-[34%] items-center justify-end pr-[3%]">
        <Fama acao="piscar" de={QUADROS.piscar - 1} ate={QUADROS.piscar - 1} altura={520} />
      </div>
      <div
        className="flex w-[52%] flex-col justify-center gap-2"
        style={{ opacity: entrada, transform: `translateX(${(1 - entrada) * -40}px)` }}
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
