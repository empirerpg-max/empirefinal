// A carta do Wrapped — a peça que carrega a identidade.
//
// As proporções não foram escolhidas no olho: saíram do componente das
// referências (ArtistCard, 900×1260), medido peça a peça em
// docs/wrapped/analise-ffmpeg-referencias.md. Estão aqui em `cqw` (1cqw = 1%
// da largura da carta), então a carta é fiel em qualquer tamanho de tela:
//
//   carta 900×1260 → 5/7 · margem 45 → 5% · nome 169,6 → 18,8%
//   rótulo de métrica 25,7 → 2,9% · valor 9,1% · aba à direita → 8,2%
//
// Os três detalhes que fazem a peça e que são fáceis de perder: a inclinação
// de 2,4°, a aba destacável com o texto girado 90° em cor escura sobre a
// parte clara do gradiente, e o grão cobrindo tudo.
import type { ReactNode } from "react";
import { TEXTO_ACENTO, VAR_ACENTO, type FamiliaAcento } from "./acentos";
import { cn } from "@/lib/utils";

/**
 * O nome ocupa 18,8% da largura quando é curto, como "ANOTR" na referência.
 * Nome longo encolhe por degraus até caber em duas linhas — nunca corta com
 * "…", porque o nome do artista é o conteúdo da carta.
 */
function tamanhoDoNome(nome: string): string {
  const n = nome.length;
  if (n <= 7) return "18.8cqw";
  if (n <= 11) return "14cqw";
  if (n <= 16) return "11cqw";
  if (n <= 24) return "8.5cqw";
  return "7cqw";
}

export interface MetricaCarta {
  rotulo: string;
  valor: string;
}

export function CartaWrapped({
  acento,
  nome,
  metricas,
  colocacao,
  ano,
  foto,
  className,
}: {
  acento: FamiliaAcento;
  nome: string;
  /** Até duas, lado a lado, como as duas colunas da referência. */
  metricas: MetricaCarta[];
  /** O que vai girado na aba: "1º lugar", "2º lugar"… */
  colocacao: string;
  ano: number;
  /** A imagem pronta, cobrindo o círculo. Enquanto não carrega, vale a letra. */
  foto?: ReactNode;
  className?: string;
}) {
  const cor = VAR_ACENTO[acento];
  return (
    <div
      className={cn("[container-type:inline-size] w-full", className)}
      style={{ transform: "rotate(-2.4deg)" }}
    >
      <div
        className="relative aspect-[5/7] w-full overflow-hidden rounded-[6cqw] rounded-tl-[22cqw]"
        style={{
          background: `linear-gradient(152deg, color-mix(in oklab, ${cor} 46%, var(--wrapped-palco)) 0%,
                        color-mix(in oklab, ${cor} 26%, var(--wrapped-palco)) 52%,
                        var(--wrapped-palco) 100%)`,
        }}
      >
        {/* A aba destacável: a linha vertical e o texto girado, em cor escura
            porque é onde o gradiente está claro. */}
        <div
          className="absolute inset-y-0 right-0 w-[8.2cqw]"
          style={{
            background: `linear-gradient(190deg, var(--wrapped-brilho) 0%, color-mix(in oklab, ${cor} 32%, var(--wrapped-brilho)) 100%)`,
          }}
        >
          <div
            className="absolute inset-y-[4cqw] left-0 w-px"
            style={{ background: "var(--wrapped-texto-aba)", opacity: 0.3 }}
          />
          <div className="flex h-full flex-col items-center justify-between py-[6cqw]">
            <span
              className="whitespace-nowrap font-black uppercase tracking-[0.12em] text-wrapped-texto-aba"
              style={{ fontSize: "max(10px, 2.9cqw)", writingMode: "vertical-rl" }}
            >
              {ano} Wrapped
            </span>
            <span
              className="whitespace-nowrap font-bold uppercase tracking-[0.12em] text-wrapped-texto-aba"
              style={{ fontSize: "max(9px, 2.6cqw)", writingMode: "vertical-rl" }}
            >
              {colocacao}
            </span>
          </div>
        </div>

        <div className="relative flex h-full flex-col px-[5cqw] py-[5cqw] pr-[11cqw]">
          {/* O miolo: a foto por cima do monograma, que sobra quando ela falta. Nos dois
              casos ocupa 67% da largura, como a foto da referência. */}
          <div className="flex justify-start">
            <div
              className="relative grid aspect-square w-[67cqw] shrink-0 place-items-center overflow-hidden rounded-full"
              style={{
                background: `linear-gradient(150deg, color-mix(in oklab, ${cor} 92%, var(--wrapped-brilho)) 0%, ${cor} 62%, color-mix(in oklab, ${cor} 64%, var(--wrapped-palco)) 100%)`,
              }}
            >
              <span
                className="font-black text-wrapped-palco"
                style={{ fontSize: "30cqw", lineHeight: 1 }}
              >
                {nome.trim().charAt(0).toUpperCase()}
              </span>
              {foto}
              {/* O aro vai por cima: dentro do fundo, a foto o escondia. */}
              <span
                className="absolute inset-0 rounded-full"
                style={{ boxShadow: "inset 0 0 0 0.7cqw var(--wrapped-aro)" }}
              />
            </div>
          </div>

          <p
            className="mt-auto [overflow-wrap:anywhere] font-black uppercase leading-[1.04] tracking-[-0.025em] text-wrapped-texto"
            style={{ fontSize: tamanhoDoNome(nome) }}
          >
            {nome}
          </p>

          <div
            className="mt-[3.5cqw] border-t pt-[2.5cqw]"
            style={{ borderColor: "var(--wrapped-linha)" }}
          >
            <div className="flex gap-[6cqw]">
              {metricas.slice(0, 2).map((m) => (
                <div key={m.rotulo} className="min-w-0">
                  <p
                    className="font-black uppercase tracking-[0.06em] text-wrapped-texto-fraco"
                    style={{ fontSize: "max(10px, 2.9cqw)" }}
                  >
                    {m.rotulo}
                  </p>
                  <p
                    className={cn("font-black tabular-nums leading-none", TEXTO_ACENTO[acento])}
                    style={{ fontSize: "max(22px, 9.1cqw)" }}
                  >
                    {m.valor}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
