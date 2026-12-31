// A entrada do Wrapped: três portas no lugar de uma lista com todas as categorias.
import { haptic } from "@/lib/telegram";
import { cn } from "@/lib/utils";
import type { CategoriaWrapped } from "@/lib/wrapped";
import { LADOS, montarLado, type LadoWrapped } from "@/lib/wrappedGrupos";
import { DiscoWrapped } from "./DiscoWrapped";
import { Palco } from "./Palco";
import { TEXTO_ACENTO } from "./acentos";

export function PortasWrapped({
  categorias,
  aoAbrir,
}: {
  categorias: readonly CategoriaWrapped[];
  aoAbrir: (lado: LadoWrapped["id"]) => void;
}) {
  return (
    <section aria-label="Resultados do ano" className="grid grid-cols-2 gap-3">
      {LADOS.map((lado) => {
        const grupos = montarLado(lado, categorias);
        const total = grupos.reduce((s, g) => s + g.categorias.length, 0);
        if (!total) return null;
        const geral = lado.id === "geral";
        return (
          <button
            key={lado.id}
            type="button"
            data-porta={lado.id}
            onClick={() => {
              haptic.selection();
              aoAbrir(lado.id);
            }}
            className={cn(
              "min-w-0 rounded-3xl text-left transition-transform duration-200 active:scale-[0.985] motion-reduce:transition-none",
              geral && "col-span-2",
            )}
          >
            <Palco acento={lado.acento} className="h-full rounded-3xl">
              <DiscoWrapped
                acento={lado.acento}
                foto={grupos[0]!.categorias[0]!.podio[0]?.foto}
                letra={lado.selo}
                className={geral ? "absolute -right-12 top-5 w-44 min-[380px]:w-52 sm:w-60" : "absolute -right-7 -top-7 w-32 sm:w-40"}
              />
              <div className={cn("relative", geral ? "min-h-[15.5rem] px-5 pb-5 pt-[108px]" : "px-4 pb-4 pt-[112px]")}>
                <h2
                  className={cn(
                    "font-black leading-[0.95] tracking-[-0.04em]",
                    TEXTO_ACENTO[lado.acento],
                    geral ? "text-5xl" : "text-[1.9rem]",
                  )}
                >
                  {lado.rotulo}
                </h2>
                <p className="mt-2 text-sm font-bold text-wrapped-texto">{lado.quando}</p>
                <p className={cn("mt-1 text-[13px] leading-snug text-wrapped-texto-fraco", geral && "max-w-[22ch]")}>{lado.explica}</p>
                <p className="mt-3 text-xs font-bold tabular-nums text-wrapped-texto-fraco">
                  {total} {total === 1 ? "categoria" : "categorias"}
                </p>
              </div>
            </Palco>
          </button>
        );
      })}
    </section>
  );
}
