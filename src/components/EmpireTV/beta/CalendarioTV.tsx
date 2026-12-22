import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ProgramaTV } from "@/lib/api";
import { haptic } from "@/lib/telegram";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { TextoTroca } from "@/components/Movimento/TextoTroca";
import { chaveDoDia, mesDeHoje, montarMes, mudarMes, nomeDoMes, type DiaCalendario } from "@/lib/tv/calendario";
import type { SalaAtual } from "@/lib/tv/salaFixa";

const SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];
const SEMANA_LONGA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const MESES_MIN = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** "AAAA-MM-DD" → Date local (meio-dia, longe da troca de horário). */
const dataDaChave = (k: string) => {
  const [a, m, d] = k.split("-").map(Number);
  return new Date(a, m - 1, d, 12);
};
/** "Quinta, 3 de dezembro". */
const rotuloDoDia = (k: string) => {
  const d = dataDaChave(k);
  return `${SEMANA_LONGA[d.getDay()]}, ${d.getDate()} de ${MESES_MIN[d.getMonth()]}`;
};

/** Ponto do dia: vermelho com programa no ar, roxo com programa por vir, apagado se todos passaram. */
function corDoPonto(dia: DiaCalendario): string | null {
  if (dia.programas.length === 0) return null;
  if (dia.programas.some((p) => p.estado === "ao-vivo")) return "bg-ao-vivo";
  if (dia.programas.some((p) => p.estado === "vem")) return "bg-destaque";
  return "bg-texto-secundario";
}

/**
 * Calendário fixo da aba Empire TV do Beta (G6), só para visualizar: mês com
 * setas ‹ ›, hoje marcado e um ponto nos dias com programa; tocar num dia
 * lista abaixo "hora · nome" com "● Ao vivo" ou "passou" (apagado). Sem botão
 * de ação. Abre no mês de hoje, com hoje selecionado. Trocar de mês não
 * empurra entrada no histórico (é a mesma tela, não uma camada).
 */
export function CalendarioTV({ programas, sala, agora }: { programas: ProgramaTV[]; sala: SalaAtual | null; agora: number }) {
  const hoje = useMemo(() => new Date(agora), [agora]);
  // Mês e dia de hoje em Brasília (como o servidor), em qualquer fuso do aparelho.
  const [mes, setMes] = useState(() => mesDeHoje(hoje));
  const [selecionado, setSelecionado] = useState(() => chaveDoDia(hoje));
  const dias = useMemo(() => montarMes(mes.ano, mes.mes0, programas, sala, hoje), [mes, programas, sala, hoje]);
  const temAgenda = useMemo(() => programas.some((p) => !!p.data), [programas]);
  const nome = nomeDoMes(mes.ano, mes.mes0);
  const dia = dias.find((d) => d.data === selecionado) ?? null;

  const trocarMes = (delta: number) => {
    haptic.selection();
    setMes((m) => mudarMes(m.ano, m.mes0, delta));
  };
  const escolher = (d: DiaCalendario) => {
    haptic.selection();
    setSelecionado(d.data);
    // Dia de fora do mês (cinza): o calendário vai para o mês dele.
    if (!d.doMes) {
      const x = dataDaChave(d.data);
      setMes({ ano: x.getFullYear(), mes0: x.getMonth() });
    }
  };

  return (
    <div data-calendario-tv="" className="min-[1000px]:mx-4 min-[1000px]:grid min-[1000px]:grid-cols-[minmax(0,380px)_minmax(0,1fr)] min-[1000px]:items-start min-[1000px]:gap-4">
      <div className="mx-4 rounded-[22px] bg-superficie-1 px-1 pb-2 pt-1.5 min-[360px]:px-2.5 min-[1000px]:mx-0">
        <div className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            onClick={() => trocarMes(-1)}
            aria-label="Mês anterior"
            className={`grid size-11 shrink-0 place-items-center ${CLASSE_TOQUE}`}
          >
            <span className="grid size-8 place-items-center rounded-full bg-superficie-2">
              <ChevronLeft className="size-[18px] shrink-0" aria-hidden="true" />
            </span>
          </button>
          <b className="min-w-0 flex-1 truncate px-1 text-center text-[15px] font-extrabold" aria-live="polite" data-mes-tv="">
            <TextoTroca chave={nome}>{nome}</TextoTroca>
          </b>
          <button
            type="button"
            onClick={() => trocarMes(1)}
            aria-label="Próximo mês"
            className={`grid size-11 shrink-0 place-items-center ${CLASSE_TOQUE}`}
          >
            <span className="grid size-8 place-items-center rounded-full bg-superficie-2">
              <ChevronRight className="size-[18px] shrink-0" aria-hidden="true" />
            </span>
          </button>
        </div>
        <div aria-hidden="true" className="mt-1 grid grid-cols-7 text-center text-[11px] font-bold text-texto-secundario">
          {SEMANA.map((s, i) => (
            <span key={i} className="py-1">
              {s}
            </span>
          ))}
        </div>
        <div role="group" aria-label={`Dias de ${nome}`} className="grid grid-cols-7">
          {dias.map((d) => {
            const ponto = corDoPonto(d);
            const sel = d.data === selecionado;
            const n = Number(d.data.slice(8));
            const qtd = d.programas.length;
            return (
              <button
                key={d.data}
                type="button"
                data-dia={d.data}
                aria-pressed={sel}
                aria-current={d.hoje ? "date" : undefined}
                aria-label={`${rotuloDoDia(d.data)}${d.hoje ? ", hoje" : ""}${qtd ? `, ${qtd} ${qtd === 1 ? "programa" : "programas"}` : ""}`}
                onClick={() => escolher(d)}
                className={`relative grid h-11 min-w-0 place-items-center ${CLASSE_TOQUE}`}
              >
                <span
                  className={`grid size-8 place-items-center rounded-full text-[13.5px] tabular-nums ${
                    sel
                      ? "bg-foreground font-extrabold text-background"
                      : d.hoje
                        ? "font-extrabold text-destaque ring-[1.5px] ring-inset ring-destaque"
                        : d.doMes
                          ? "font-semibold"
                          : "font-semibold text-texto-secundario opacity-50"
                  }`}
                >
                  {n}
                </span>
                {ponto && <span aria-hidden="true" className={`absolute bottom-[3px] size-1 rounded-full ${ponto}`} />}
              </button>
            );
          })}
        </div>
      </div>

      {!temAgenda ? (
        <p className="mx-4 mt-3 text-[13px] text-texto-secundario min-[1000px]:mx-0 min-[1000px]:mt-1">Nenhum programa na agenda</p>
      ) : (
        <div data-dia-tv={selecionado}>
          <p className="mx-4 mb-2 mt-3.5 min-[1000px]:mx-0 min-[1000px]:mt-1 truncate text-[12.5px] font-bold text-texto-secundario">
            {rotuloDoDia(selecionado)}
            {dia?.hoje ? " · hoje" : ""}
          </p>
          {dia && dia.programas.length > 0 ? (
            <ul className="mx-4 min-[1000px]:mx-0 divide-y divide-linha overflow-hidden rounded-[18px] bg-superficie-1">
              {dia.programas.map((p) => (
                <li
                  key={`${p.id}-${p.horario}`}
                  data-estado={p.estado}
                  className={`flex min-w-0 items-center gap-3 px-3.5 py-3 ${p.estado === "passou" ? "opacity-50" : ""}`}
                >
                  <span className="min-w-[44px] shrink-0 text-[13px] font-black tabular-nums">{p.horario || "—"}</span>
                  <b className="min-w-0 flex-1 truncate text-[15px] font-bold">{p.titulo}</b>
                  {p.estado === "ao-vivo" ? (
                    <span className="inline-flex shrink-0 items-center gap-[5px] rounded-full bg-ao-vivo px-2 py-[3px] text-[10.5px] font-extrabold uppercase tracking-[0.04em] text-texto-sobre-midia">
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full bg-white animate-[pulse_1.4s_ease-in-out_infinite] motion-reduce:animate-none"
                      />
                      Ao vivo
                    </span>
                  ) : p.estado === "passou" ? (
                    <span className="shrink-0 text-xs text-texto-secundario">passou</span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mx-4 text-[13px] text-texto-secundario min-[1000px]:mx-0">Nada na agenda neste dia</p>
          )}
        </div>
      )}
    </div>
  );
}

/** Esqueleto do calendário (carregando a grade). */
export function EsqueletoCalendarioTV() {
  return (
    <div aria-hidden="true" className="mx-4 rounded-[22px] bg-superficie-1 p-3 min-[1000px]:max-w-[380px]">
      <div className="mx-auto mb-3 h-4 w-2/5 animate-pulse rounded bg-superficie-2" />
      <div className="grid grid-cols-7 gap-y-2.5">
        {Array.from({ length: 35 }, (_, i) => (
          <span key={i} className="mx-auto size-7 animate-pulse rounded-full bg-superficie-2" />
        ))}
      </div>
    </div>
  );
}
