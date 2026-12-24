import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { mola, passo, prender, semente } from "./curvas";

// O acabamento. São as três coisas que separam uma peça renderizada de uma
// peça editada: o quadro de visor, o grão e a vinheta.

/** O visor: cantos, número da cena e o tempo correndo. */
export const Visor: React.FC<{ cena: number; de: number; rotulo: string }> = ({ cena, de, rotulo }) => {
  const q = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const s = Math.floor(q / fps);
  const resto = String(q % fps).padStart(2, "0");
  const canto = "border-wrapped-texto";
  return (
    <AbsoluteFill style={{ opacity: 0.46 }} className="pointer-events-none">
      <div className={`absolute left-[3.2%] top-[5.5%] h-10 w-10 border-l-2 border-t-2 ${canto}`} />
      <div className={`absolute right-[3.2%] top-[5.5%] h-10 w-10 border-r-2 border-t-2 ${canto}`} />
      <div className={`absolute bottom-[5.5%] left-[3.2%] h-10 w-10 border-b-2 border-l-2 ${canto}`} />
      <div className={`absolute bottom-[5.5%] right-[3.2%] h-10 w-10 border-b-2 border-r-2 ${canto}`} />
      <span
        className="absolute right-[5%] top-[6.5%] text-wrapped-texto"
        style={{ fontSize: 17, letterSpacing: "0.2em", fontWeight: 600 }}
      >
        {String(cena).padStart(2, "0")} / {String(de).padStart(2, "0")}
      </span>
      <span
        className="absolute bottom-[6.5%] left-[5%] text-wrapped-texto"
        style={{ fontSize: 17, letterSpacing: "0.26em", fontWeight: 600 }}
      >
        {rotulo}
      </span>
      <span
        className="absolute bottom-[6.5%] right-[5%] flex items-center gap-2 text-wrapped-texto"
        style={{ fontSize: 17, letterSpacing: "0.14em", fontWeight: 600 }}
      >
        <span className="inline-block h-2 w-2 rounded-full bg-wrapped-coral" />
        00:{String(s).padStart(2, "0")}:{resto}
        <span style={{ opacity: 0.55 }}> / {(durationInFrames / fps).toFixed(0)}s</span>
      </span>
    </AbsoluteFill>
  );
};

/**
 * Grão de filme. Vale o custo: um fundo chapado sem grão lê como PowerPoint, e
 * as 33 referências do Wrapped todas o têm.
 *
 * O ruído é de semente fixa e trocado a cada quadro — ele PRECISA mudar quadro
 * a quadro, senão vira textura parada em cima da imagem.
 */
export const Grao: React.FC<{ forca?: number }> = ({ forca = 0.055 }) => {
  const q = useCurrentFrame();
  const sorte = semente(q * 977 + 13);
  const pontos = Array.from({ length: 220 }, (_, i) => ({
    i,
    x: sorte() * 100,
    y: sorte() * 100,
    t: 1 + sorte() * 2.4,
    o: sorte(),
  }));
  return (
    <AbsoluteFill style={{ opacity: forca, mixBlendMode: "overlay" }} className="pointer-events-none">
      {pontos.map((p) => (
        <div
          key={p.i}
          className="absolute bg-wrapped-texto"
          style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.t, height: p.t, opacity: p.o }}
        />
      ))}
    </AbsoluteFill>
  );
};

/**
 * Texto que entra com peso: chega torto e embaçado, passa do ponto e assenta.
 *
 * O `atraso` por letra é o que faz a palavra "aterrissar" em vez de aparecer:
 * cada letra tem a sua mola, uma fração de quadro depois da anterior.
 */
export const TipoCinetica: React.FC<{
  texto: string;
  de: number;
  className?: string;
  style?: React.CSSProperties;
  /** Quadros entre uma letra e a seguinte. */
  escada?: number;
}> = ({ texto, de, className, style, escada = 1.6 }) => {
  const q = useCurrentFrame();
  return (
    <span className={className} style={{ ...style, display: "inline-block", whiteSpace: "nowrap" }}>
      {[...texto].map((letra, i) => {
        const t = (q - de - i * escada) / 30;
        const m = mola(t, 17, 0.62);
        return (
          <span
            key={`${letra}-${i}`}
            style={{
              display: "inline-block",
              opacity: prender(passo(q - de - i * escada, 0, 5)),
              transform: `translateY(${(1 - m) * 60}px) scale(${0.72 + m * 0.28})`,
              filter: `blur(${Math.max(0, (1 - m) * 9)}px)`,
            }}
          >
            {letra === " " ? "\u00A0" : letra}
          </span>
        );
      })}
    </span>
  );
};
