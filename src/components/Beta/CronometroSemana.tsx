import { useEffect, useState } from "react";
import { agoraCorrigido, limitesSemanaEmpire, rotuloSemana, textoFechaEm } from "@/lib/semana";

/**
 * Cronômetro da semana do Empire (só no Beta), no cartão do protótipo
 * (`.semana`): relógio 16 px, "Semana dd/mm – dd/mm" à esquerda e "fecha em …"
 * à direita (vermelho --p-down nas últimas 24 h). Sem "…": em tela estreita o
 * "fecha em …" quebra para a segunda linha. Margens ficam com quem usa.
 */
export function CronometroSemana({ className }: { className?: string }) {
  const [agora, setAgora] = useState(() => agoraCorrigido());
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") setAgora(agoraCorrigido());
    }, 1000);
    const aoVoltar = () => {
      if (document.visibilityState === "visible") setAgora(agoraCorrigido());
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, []);
  const { fimMs } = limitesSemanaEmpire(agora);
  const { texto, urgente } = textoFechaEm(fimMs - agora);
  return (
    <div
      role="timer"
      aria-live="off"
      data-cronometro-semana=""
      className={`flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 rounded-[12px] bg-[var(--p-surface)] px-3 py-2 text-[12.5px] font-bold ${className ?? ""}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
        className="size-4 shrink-0 text-[var(--p-muted)]"
      >
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2 2M9 2h6" />
      </svg>
      {/* Sem "…": se não couber, "fecha em …" desce para a linha de baixo, inteiro. */}
      <span
        className="whitespace-nowrap font-semibold text-[var(--p-muted)]"
        title="A semana fecha terça às 23:59 (Brasília)"
      >
        {rotuloSemana(agora)}
      </span>
      <b className={`ml-auto whitespace-nowrap font-[900] tabular-nums ${urgente ? "text-[var(--p-down)]" : ""}`}>
        fecha em {texto}
      </b>
    </div>
  );
}
