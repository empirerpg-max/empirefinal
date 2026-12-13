import { useEffect, useState } from "react";
import { agoraServidor } from "@/lib/relogio";
import { faltaSemana, rotuloSemana } from "@/lib/semana";

/** Faixa "Semana 25/11 – 01/12 · fecha em 6d 08h 06min" (protótipo `.semana`). */
export function CronometroSemana({ className }: { className?: string }) {
  const [agora, setAgora] = useState(() => agoraServidor());

  useEffect(() => {
    let id: ReturnType<typeof setInterval> | null = null;
    const parar = () => {
      if (id !== null) clearInterval(id);
      id = null;
    };
    const ligar = () => {
      parar();
      setAgora(agoraServidor());
      id = setInterval(() => setAgora(agoraServidor()), 1000);
    };
    const aoMudarVisibilidade = () => (document.visibilityState === "visible" ? ligar() : parar());
    if (document.visibilityState === "visible") ligar();
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    return () => {
      parar();
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
    };
  }, []);

  const falta = faltaSemana(agora);
  return (
    <div
      role="timer"
      aria-live="off"
      title="A semana fecha terça às 23:59 (Brasília)"
      className={`mx-4 mb-3 px-3 py-2 rounded-xl bg-superficie-1 text-[12.5px] font-bold flex flex-wrap items-center gap-x-2 gap-y-0.5${className ? ` ${className}` : ""}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
        className="size-4 shrink-0 text-texto-secundario"
      >
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2 2M9 2h6" />
      </svg>
      <span className="flex-1 whitespace-nowrap font-semibold text-texto-secundario">{rotuloSemana(agora)}</span>
      {/* Protótipo `.semana.urgente b`: "fecha em …" inteiro em vermelho. */}
      {/* `text-texto-perigo` em vez do #f87171 cru: no escuro vale exatamente #f87171 (pixel igual) e
          no claro vira #bc242d, que passa AA (4,86:1) sobre as três superfícies claras. O --queda
          (#d1323a no claro) não serve aqui: mede 3,94:1 sobre --superficie-2. */}
      <span className={`whitespace-nowrap ${falta.urgente ? "text-texto-perigo" : ""}`}>
        fecha em{" "}
        <b className="font-bold tabular-nums">
          {falta.texto}
        </b>
      </span>
    </div>
  );
}
