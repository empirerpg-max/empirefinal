import { MoreVertical, Music } from "lucide-react";
import { SmartImg } from "@/components/SmartImg";
import { movimentoDoSt } from "@/lib/charts/movimento";
import { CLASSE_TOQUE } from "@/lib/movimento";

const COR_MOVIMENTO = { up: "text-alta", down: "text-queda", new: "text-destaque", igual: "text-texto-secundario" } as const;

export interface DadosLinha {
  pos: string;
  tit: string;
  art: string;
  capa: string;
  val: string;
  valTotal?: string;
  /** Movimento (`st`); vazio/omitido = a linha não mostra movimento (visões por país e Paradas). */
  st?: string;
  pais?: string;
  /** "PTS SEMANA", "SEMANA"... */
  unidade?: string;
}

/**
 * Linha do chart (protótipo `.row`): posição (♛ na 1ª), movimento, capa, título e a linha pequena
 * "artista · valor unidade · total" (títulos e nomes inteiros, nunca com "…"), ⋯ no fim. `primeira` leva os
 * `data-inv` do inventário (uma vez por tela). `semAudio` apaga a linha (continua tocável só como aviso).
 */
export function LinhaChart({
  d,
  primeira,
  invLinha,
  tocando,
  semAudio,
  mostrarMovimento,
  onToque,
  onMenu,
}: {
  d: DadosLinha;
  primeira?: boolean;
  /** `data-inv` da própria linha (visões por país e Paradas), só na primeira. */
  invLinha?: string;
  tocando?: boolean;
  semAudio?: boolean;
  mostrarMovimento?: boolean;
  onToque: () => void;
  onMenu: () => void;
}) {
  const inv = (id: string) => (primeira ? { "data-inv": id } : {});
  const mov = movimentoDoSt(d.st);
  const um = d.pos === "1";
  return (
    <div
      role="button"
      tabIndex={0}
      {...(primeira && invLinha ? { "data-inv": invLinha } : {})}
      onClick={onToque}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToque();
        }
      }}
      className={`flex min-h-[64px] w-full min-w-0 items-center gap-3 px-4 py-2.5 text-left hover:bg-superficie-1 ${semAudio ? "opacity-60" : ""} ${CLASSE_TOQUE}`}
    >
      <span {...inv("CH-gl-3")} className="w-[26px] shrink-0 text-center text-[17px] font-black tabular-nums">
        {um ? (
          <span className="text-ouro [filter:drop-shadow(0_0_6px_rgba(245,197,66,.55))]">
            ♛<span className="sr-only">1</span>
          </span>
        ) : (
          d.pos
        )}
      </span>
      {mostrarMovimento && (
        <span {...inv("CH-gl-4")} className={`w-[34px] shrink-0 text-center text-[11px] font-extrabold tabular-nums ${COR_MOVIMENTO[mov.tipo]}`}>
          {mov.rotulo}
        </span>
      )}
      <span {...inv("CH-gl-5")} className="block size-12 shrink-0 overflow-hidden rounded-lg bg-superficie-2">
        <SmartImg
          src={d.capa || null}
          size={150}
          alt=""
          className="size-full object-cover"
          fallback={
            <span className="grid size-full place-items-center text-texto-secundario">
              <Music aria-hidden="true" className="size-5" />
            </span>
          }
        />
      </span>
      <span className="min-w-0 flex-1">
        <b {...inv("CH-gl-6")} className={`block break-words text-sm font-bold leading-snug [overflow-wrap:anywhere] ${tocando ? "text-alta" : ""}`}>
          {d.tit}
        </b>
        <small className="block break-words text-[12.5px] leading-snug text-texto-secundario [overflow-wrap:anywhere]">
          {d.art && <span {...inv("CH-gl-7")}>{d.art}</span>}
          {d.art && " · "}
          <span {...inv("CH-gl-8")}>{d.val}</span>{" "}
          {d.unidade && (
            <span {...inv("CH-gl-9")} className="text-[10px] font-bold uppercase">
              {d.unidade}
            </span>
          )}
          {d.valTotal && d.valTotal !== "0" && (
            <>
              {" · "}
              <span {...inv("CH-gl-10")}>{d.valTotal}</span>{" "}
              <span className="text-[10px] font-bold uppercase">total</span>
            </>
          )}
          {d.pais && (
            <>
              {" · "}
              <span className="text-[10px] font-bold uppercase">{d.pais}</span>
            </>
          )}
        </small>
        {semAudio && <small className="block text-[11px] font-bold text-texto-secundario">Sem áudio no catálogo</small>}
      </span>
      <span
        role="button"
        tabIndex={0}
        aria-label="Opções"
        onClick={(e) => {
          e.stopPropagation();
          onMenu();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            onMenu();
          }
        }}
        className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-texto-secundario hover:text-foreground"
      >
        <MoreVertical aria-hidden="true" className="size-5 shrink-0" />
      </span>
    </div>
  );
}
