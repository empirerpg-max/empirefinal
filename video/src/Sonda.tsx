import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Aurora } from "./comum/Aurora";
import { Fama } from "./comum/Fama";
import type { FamiliaAcento } from "../../src/components/Wrapped/acentos";
import "./estilo.css";

// Peças descartáveis: existem só para as provas da Tarefa 1 e 2. Saem do Root
// quando a abertura entrar.

export const Sonda = () => (
  <AbsoluteFill className="items-center justify-center bg-wrapped-palco">
    <span className="text-wrapped-coral" style={{ fontSize: 200, lineHeight: 1 }}>
      Empire
    </span>
  </AbsoluteFill>
);

export const SondaAurora = () => <Aurora familia="coral" />;

/** Quadro 0 em coral, quadro 1 em verde: é a prova de que a família muda a cor. */
export const SondaAuroraComparada: React.FC<{ quadro?: number }> = () => {
  const familias: FamiliaAcento[] = ["coral", "verde"];
  return <SondaFamilia familias={familias} />;
};

const SondaFamilia: React.FC<{ familias: FamiliaAcento[] }> = ({ familias }) => {
  const q = useCurrentFrame();
  return <Aurora familia={familias[Math.min(q, familias.length - 1)]} deriva={0} />;
};

/** Fama sobre magenta puro: é como se prova que o fundo dela é transparente. */
export const SondaFama = () => (
  <AbsoluteFill className="items-center justify-center" style={{ backgroundColor: "#ff00ff" }}>
    <Fama acao="sorrir" altura={600} />
  </AbsoluteFill>
);

/** A mesma altura pedida em duas sequências de quadro diferente. */
export const SondaAlturas = () => {
  const q = useCurrentFrame();
  return (
    <AbsoluteFill className="items-center justify-center" style={{ backgroundColor: "#ff00ff" }}>
      <Fama acao={q === 0 ? "sorrir" : "esticar"} de={0} ate={0} altura={200} />
    </AbsoluteFill>
  );
};
