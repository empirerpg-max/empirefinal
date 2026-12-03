import type { MouseEvent } from "react";
import { Users } from "lucide-react";
import type { ProgramaTV } from "@/lib/api";
import { CLASSE_TOQUE } from "@/lib/movimento";
import type { PecasSala } from "./SalaBeta";

/** Centro do botão tocado, na tela (de onde a folha nasce, spec 6.23). */
export function origemDoToque(e: MouseEvent<HTMLElement>): { x: number; y: number } {
  const r = e.currentTarget.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/**
 * Faixa fina logo abaixo do vídeo (protótipo `.tvStrip`): nome do programa
 * (14 px, corta com "…"), "N assistindo · Sobre" (11,5 px; toque abre a folha
 * Sobre), o "Atualizar" da recarga adiada e, à direita, a participação.
 */
export function FaixaPrograma({
  programa,
  espectadores,
  meuPct,
  mostrarParticipacao,
  onSobre,
  onParticipacao,
  pecas,
}: {
  programa: ProgramaTV;
  espectadores: number | null;
  meuPct: number | null;
  mostrarParticipacao: boolean;
  onSobre: (e: MouseEvent<HTMLElement>) => void;
  onParticipacao: (e: MouseEvent<HTMLElement>) => void;
  pecas: PecasSala;
}) {
  const { BotaoAtualizarPendente, ParticipacaoCirculo } = pecas;
  return (
    <div className="flex items-center gap-2.5 min-w-0 shrink-0 border-b border-linha px-3 pt-2 pb-1.5">
      <button
        type="button"
        data-faixa-programa=""
        onClick={onSobre}
        title={programa.titulo}
        // ~38 px visíveis; o ::after (4 px acima e abaixo) leva o toque a 44 px.
        className={`relative flex-1 min-w-0 rounded-md px-1 py-0.5 text-left after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] ${CLASSE_TOQUE}`}
      >
        <b className="block truncate text-[14px] font-bold leading-[1.35]">{programa.titulo}</b>
        <small className="flex min-w-0 items-center gap-1 text-[11.5px] leading-[1.35] text-texto-secundario">
          <Users className="size-3 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {espectadores != null ? `${espectadores.toLocaleString("pt-BR")} assistindo · Sobre` : "Sobre a transmissão"}
          </span>
        </small>
      </button>
      <BotaoAtualizarPendente />
      {mostrarParticipacao && <ParticipacaoCirculo variante="beta" pct={meuPct} onClick={onParticipacao} />}
    </div>
  );
}
