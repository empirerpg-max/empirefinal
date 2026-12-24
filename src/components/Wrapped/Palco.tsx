// O palco do Wrapped: fundo quase preto, aurora nas pontas e grão por cima.
//
// As 33 referências têm sempre a mesma montagem — massa clara e iridescente em
// cima, texto no escuro embaixo, e uma textura granulada cobrindo tudo. A
// medição por faixa horizontal mostrou isso em número: Y 85–94 no terço de
// cima, 53–62 onde o texto mora (docs/wrapped/analise-ffmpeg-referencias.md).
//
// A aurora aqui é CSS, não imagem: três manchas radiais borradas na cor do
// acento e nas duas vizinhas dele. O grão é uma turbulência SVG em data-URI,
// que não pesa e não faz pedido de rede.
import { VAR_ACENTO, type FamiliaAcento } from "./acentos";
import { cn } from "@/lib/utils";

/** As vizinhas de cada família na roda de cor, para a aurora não ficar chapada. */
const VIZINHAS: Record<FamiliaAcento, [string, string]> = {
  coral: ["var(--wrapped-ambar)", "var(--wrapped-violeta)"],
  violeta: ["var(--wrapped-coral)", "var(--wrapped-verde)"],
  ambar: ["var(--wrapped-verde)", "var(--wrapped-coral)"],
  verde: ["var(--wrapped-ambar)", "var(--wrapped-violeta)"],
};

const GRAO =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23g)' opacity='0.5'/%3E%3C/svg%3E\")";

export function Aurora({
  acento,
  className,
}: {
  acento: FamiliaAcento;
  className?: string;
}) {
  const [a, b] = VIZINHAS[acento];
  const cor = VAR_ACENTO[acento];
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      <div
        className="absolute -top-[42%] -left-[18%] h-[88%] w-[136%] opacity-[0.72] blur-[46px]"
        style={{
          background: `radial-gradient(58% 72% at 22% 62%, ${cor} 0%, transparent 62%),
                       radial-gradient(52% 64% at 62% 38%, ${a} 0%, transparent 60%),
                       radial-gradient(64% 58% at 88% 70%, ${b} 0%, transparent 58%)`,
        }}
      />
      {/* O grão, igual ao das referências: aproxima as faixas do gradiente e
          tira o aspecto de degradê liso de CSS. */}
      <div
        className="absolute inset-0 opacity-[0.12] mix-blend-overlay"
        style={{ backgroundImage: GRAO, backgroundSize: "160px 160px" }}
      />
    </div>
  );
}

/** A folha escura onde uma cena do Wrapped acontece. */
export function Palco({
  acento,
  className,
  children,
}: {
  acento: FamiliaAcento;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("relative overflow-hidden bg-wrapped-palco", className)}>
      <Aurora acento={acento} />
      <div className="relative">{children}</div>
    </div>
  );
}
