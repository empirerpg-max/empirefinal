import { Play, Shuffle } from "lucide-react";
import { CapaChart } from "./LinhaChartBeta";

/** Topo do chart no Beta: capa da posição 1, nome, "Atualiza toda quinta" e Tocar/Aleatório. */
export function CabecalhoChart({
  capa,
  nome,
  podeTocar,
  aoTocar,
  aoAleatorio,
  semBotoes,
}: {
  capa?: string;
  nome: string;
  podeTocar: boolean;
  aoTocar: () => void;
  aoAleatorio: () => void;
  /** Esconde Tocar/Aleatório (ex.: Álbuns, que não tocam daqui). */
  semBotoes?: boolean;
}) {
  return (
    <div className="mb-4">
      <div className="flex items-end gap-4">
        <CapaChart src={capa} className="size-24 sm:size-32 rounded-xl object-cover shrink-0 shadow-2xl" />
        <div className="min-w-0 flex-1 pb-1">
          <h1 className="text-2xl sm:text-3xl font-black leading-tight tracking-tight break-words">{nome}</h1>
          <p className="mt-1 text-xs text-muted-foreground">Atualiza toda quinta</p>
        </div>
      </div>
      {!semBotoes && (
        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={aoTocar}
            disabled={!podeTocar}
            className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-emerald-500 px-5 h-10 text-sm font-black text-black hover:bg-emerald-400 active:scale-95 transition disabled:opacity-30 disabled:pointer-events-none"
          >
            <Play className="size-4 shrink-0 fill-black" />
            <span className="truncate">Tocar</span>
          </button>
          <button
            type="button"
            onClick={aoAleatorio}
            disabled={!podeTocar}
            className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-5 h-10 text-sm font-bold text-foreground hover:bg-white/10 active:scale-95 transition disabled:opacity-30 disabled:pointer-events-none"
          >
            <Shuffle className="size-4 shrink-0" />
            <span className="truncate">Aleatório</span>
          </button>
        </div>
      )}
    </div>
  );
}
