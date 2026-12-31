import { useCurrentFrame } from "remotion";
import { mola, passo } from "../motion/curvas";
import type { Entrada } from "../abertura/elenco";

// O crédito de um artista.
//
// Vem de duas referências ao mesmo tempo:
//
// Da TVING, a ideia de que o nome é **crédito, não manchete**: pequeno, fixo
// num canto, numa cor que não aparece em mais nada, enquanto o mundo inteiro
// se move por trás. É o oposto do que a montagem anterior fazia — nome em
// tipo de 126px tomando a tela, que compete com a cena em vez de nomeá-la.
//
// Da Broadcast, as **etiquetas de dados**: curtas, em caixa sólida,
// inclinadas, e — o detalhe que costura a peça — elas ficam na tela enquanto a
// cena muda por baixo. Numa peça de muitas viradas, é o que dá continuidade.

export const Credito: React.FC<{
  entrada: Entrada;
  /** Quadro em que entra, contado dentro da sequência que o contém. */
  de: number;
  /** Quantos quadros fica. */
  dura: number;
  /** Canto da tela. */
  lado?: "esquerda" | "direita";
  /** Altura na tela, de 0 (topo) a 1 (pé). */
  altura?: number;
}> = ({ entrada, de, dura, lado = "esquerda", altura = 0.62 }) => {
  const q = useCurrentFrame();
  if (q < de - 2 || q > de + dura + 10) return null;

  const entra = mola((q - de) / 30, 18, 0.7);
  const sai = passo(q, de + dura, de + dura + 10);
  const vai = 1 - sai;
  const risco = passo(q, de + 2, de + 11);

  return (
    <div
      style={{
        position: "absolute",
        [lado === "esquerda" ? "left" : "right"]: "7%",
        top: `${altura * 100}%`,
        display: "flex",
        flexDirection: "column",
        alignItems: lado === "esquerda" ? "flex-start" : "flex-end",
        gap: 10,
        opacity: vai,
        transform: `translateY(${(1 - entra) * 26 + sai * -14}px)`,
        // Um respiro claro por baixo: o nome caía sobre partes claras da cena
        // e sumia. Não é caixa — é só ar suficiente para o preto pegar.
        padding: "14px 20px",
        background: "color-mix(in srgb, var(--wrapped-brilho) 72%, transparent)",
        backdropFilter: "blur(5px)",
      }}
    >
      {/* O risco que cresce antes do nome: o olho chega nele antes da palavra. */}
      <div
        className="bg-wrapped-texto-aba"
        style={{ width: `${risco * 190}px`, height: 4 }}
      />
      <span
        className="text-wrapped-texto-aba"
        style={{
          fontSize: 44,
          fontWeight: 700,
          letterSpacing: "-0.02em",
          lineHeight: 1,
          whiteSpace: "nowrap",
        }}
      >
        {entrada.artista}
      </span>
      <span
        className="text-wrapped-texto-aba"
        style={{ fontSize: 25, fontWeight: 500, opacity: 0.72, whiteSpace: "nowrap" }}
      >
        {entrada.obra}
      </span>
      <div style={{ display: "flex", gap: 7, marginTop: 4 }}>
        {[`HOT 100`, `PICO #${entrada.pico}`, `${entrada.semanas} SEMANAS`].map((t, i) => (
          <span
            key={t}
            className="bg-wrapped-texto-aba text-wrapped-texto"
            style={{
              fontSize: 16,
              fontWeight: 700,
              letterSpacing: "0.1em",
              padding: "6px 11px",
              // Inclinadas, como as da Broadcast: uma etiqueta reta parece
              // parte do layout; torta parece colada na cena.
              transform: `rotate(${(i - 1) * 1.8}deg) translateY(${(1 - mola((q - de - 4 - i * 3) / 30, 20, 0.6)) * 18}px)`,
              opacity: passo(q, de + 4 + i * 3, de + 10 + i * 3),
            }}
          >
            {t}
          </span>
        ))}
      </div>
    </div>
  );
};
