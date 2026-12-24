import { AbsoluteFill } from "remotion";
import "./estilo.css";

// Peça descartável: existe só para provar que a fonte e os tokens do app
// chegam até aqui. Sai do Root quando a abertura entrar.
export const Sonda = () => (
  <AbsoluteFill className="items-center justify-center bg-wrapped-palco">
    <span className="text-wrapped-coral" style={{ fontSize: 200, lineHeight: 1 }}>
      Empire
    </span>
  </AbsoluteFill>
);
