import { useState } from "react";
import { MoreHorizontal, Music } from "lucide-react";
import { resolveImg } from "@/lib/api";
import { tituloSemArtista, type LinhaChart } from "@/lib/beta/charts";
import type { PlayableTrack } from "@/components/EmpirePlay/MusicPlayer";

/** Capa com o mesmo fallback do `CoverImg` dos charts (sem placeholder externo). */
export function CapaChart({ src, className }: { src?: string; className?: string }) {
  const [falhou, setFalhou] = useState(false);
  if (!src || falhou) {
    return (
      <div className={`${className ?? ""} bg-muted grid place-items-center`}>
        <Music className="size-1/3 shrink-0 text-muted-foreground" />
      </div>
    );
  }
  return (
    <img
      src={resolveImg(src)}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      className={className}
      onError={() => setFalhou(true)}
    />
  );
}

// Mesmas cores e símbolos da lista de hoje (ChartsGlobalView).
const MOVIMENTO: Record<LinhaChart["st"], { texto: string; cor: string; rotulo: string }> = {
  "↑": { texto: "▲", cor: "text-emerald-400", rotulo: "Subiu" },
  "↓": { texto: "▼", cor: "text-red-400", rotulo: "Caiu" },
  NEW: { texto: "NEW", cor: "text-primary", rotulo: "Estreia" },
  "=": { texto: "=", cor: "text-muted-foreground", rotulo: "Mantém a posição" },
};

export function LinhaChartBeta({
  linha,
  pais,
  track,
  tocando,
  aoTocar,
  aoMenu,
  ativa,
  buscando,
  semMovimento,
}: {
  linha: LinhaChart;
  /** Por país/Paradas: país da linha, mostrado junto do artista ("Artista · País"). */
  pais?: string;
  track: PlayableTrack | null;
  tocando: boolean;
  aoTocar: () => void;
  aoMenu: () => void;
  /** Clicável mesmo sem `track` (ex.: Álbuns, que abrem no Fórum). Padrão: só com `track`. */
  ativa?: boolean;
  /** Cruzamento com o catálogo ainda em andamento: linha normal (sem apagar), só não toca. */
  buscando?: boolean;
  /** Esconde a marca de movimento (ex.: Por país/Paradas, que hoje não mostram). */
  semMovimento?: boolean;
}) {
  const clicavel = ativa ?? !!track;
  const apagada = !clicavel && !buscando;
  const mov = MOVIMENTO[linha.st];
  const mostraTotal = !!linha.valTotal && linha.valTotal !== "0";
  const subtitulo = [linha.artista, pais].filter(Boolean).join(" · ");
  return (
    <div
      role={clicavel ? "button" : undefined}
      tabIndex={clicavel ? 0 : undefined}
      // Sem aria-disabled na linha apagada: ele passa para os descendentes e
      // marcaria o ⋯ (que continua funcionando) como desativado.
      onClick={clicavel ? aoTocar : undefined}
      onKeyDown={(e) => {
        // Só a própria linha: Enter/Espaço no ⋯ não toca a faixa.
        if (e.target !== e.currentTarget || !clicavel) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          aoTocar();
        }
      }}
      className={`flex items-center gap-2 rounded-2xl border border-border/50 p-2.5 pr-1 shadow-sm shadow-black/10 transition ${
        apagada
          ? "opacity-45 bg-card/40 cursor-default"
          : !clicavel
            ? "bg-card/40 cursor-default"
            : tocando
              ? "bg-emerald-500/10 cursor-pointer"
              : "bg-card/40 hover:bg-white/5 cursor-pointer"
      }`}
    >
      <div className="w-8 shrink-0 text-center">
        <div className={`text-base font-black ${tocando ? "text-emerald-400" : ""}`}>
          {linha.posTexto}
        </div>
        {!semMovimento && (
          <div className={`text-[9px] font-bold ${mov.cor}`} aria-label={mov.rotulo}>
            {mov.texto}
          </div>
        )}
      </div>
      <CapaChart src={linha.capa} className="size-11 rounded-xl object-cover shrink-0" />
      <div className="min-w-0 flex-1">
        {/* Quebra entre palavras; `break-words` só age numa palavra maior que a coluna inteira. */}
        <div
          className={`text-sm font-semibold line-clamp-2 leading-snug break-words ${tocando ? "text-emerald-400" : ""}`}
        >
          {tituloSemArtista(linha.titulo, linha.artista)}
        </div>
        {subtitulo && (
          <div className="text-xs text-muted-foreground line-clamp-1 break-words">{subtitulo}</div>
        )}
      </div>
      {/* O rótulo do valor ("VIEWS SEMANA · TOTAL") fica uma vez só, no cabeçalho da lista. */}
      <div className="shrink-0 text-right tabular-nums">
        <div className="text-xs font-black">{linha.valor}</div>
        {mostraTotal && <div className="text-[10px] font-bold text-primary">{linha.valTotal}</div>}
      </div>
      <button
        type="button"
        aria-label="Mais opções"
        onClick={(e) => {
          e.stopPropagation();
          aoMenu();
        }}
        className="size-10 shrink-0 rounded-full grid place-items-center text-muted-foreground hover:text-foreground hover:bg-white/5 transition"
      >
        <MoreHorizontal className="size-5 shrink-0" />
      </button>
    </div>
  );
}
