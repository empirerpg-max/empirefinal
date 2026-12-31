import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Mundo } from "./Mundo";
import { CAMINHO } from "./planta";

// Uma sonda: quatro pontos do caminho, um por quadro, para ver a geometria do
// arquivo antes de montar a peça inteira. Render de quatro quadros em vez de
// seiscentos — a diferença entre conferir e torcer.
const PONTOS = [
  { z: 200, inclina: 28, nome: "torres, vistas de cima" },
  { z: 3400, inclina: 4, nome: "a descida" },
  { z: 6200, inclina: 0, nome: "o corredor" },
  { z: 10200, inclina: -10, nome: "a escada" },
  { z: 12300, inclina: -6, nome: "o salao" },
];

export const SondaMundo: React.FC = () => {
  const q = useCurrentFrame();
  const p = PONTOS[Math.min(q, PONTOS.length - 1)];
  const linha = CAMINHO(p.z);
  return (
    <AbsoluteFill className="bg-wrapped-brilho">
      <Mundo camera={{ x: linha.x, y: linha.y, z: p.z, giro: 0, inclina: p.inclina }} luz={0.9} />
      <span
        className="absolute bottom-10 left-10 text-wrapped-texto-aba"
        style={{ fontSize: 34, fontWeight: 700 }}
      >
        {p.nome} · z{p.z}
      </span>
    </AbsoluteFill>
  );
};
