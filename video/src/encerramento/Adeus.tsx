import { AbsoluteFill } from "remotion";
import { Sobe } from "../categoria/pecas";
import { Fama } from "../comum/Fama";
import { mola, passo, prender } from "../motion/curvas";

export const Adeus: React.FC<{ q: number; chamada: string }> = ({ q, chamada }) => {
  // Pisca uma vez, como na abertura, e depois dorme.
  const piscando = q < 14 + 39 + 40;
  const quadro = piscando ? prender(q - 34, 0, 38) : prender(q - 93, 0, 44);
  const some = passo(q, 172, 192);
  return (
    <AbsoluteFill className="items-center justify-center text-wrapped-texto" style={{ flexDirection: "column", opacity: 1 - some }}>
      <div style={{ transform: `translateY(${(1 - mola((q - 8) / 30, 7, 1)) * 60}px)`, opacity: passo(q, 8, 22), marginBottom: 44 }}>
        <Fama acao={piscando ? "piscar" : "dormir"} de={quadro} ate={quadro} altura={250} />
      </div>
      <div style={{ fontSize: 150, fontWeight: 700, letterSpacing: "-0.05em", lineHeight: 1 }}>
        <Sobe q={q} atraso={18}>Wrapped Empire 2026</Sobe>
      </div>
      <div style={{ fontSize: 44, fontWeight: 400, letterSpacing: "-0.02em", marginTop: 30, opacity: passo(q, 40, 58) }}>{chamada}</div>
    </AbsoluteFill>
  );
};
