import { useEffect, useState } from "react";
import { agoraCorrigido, limitesSemanaEmpire, rotuloSemana, textoFechaEm } from "@/lib/semana";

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
    <p className={`min-w-0 text-xs text-muted-foreground ${className ?? ""}`}>
      ⏱ {rotuloSemana(agora)} · fecha em{" "}
      <span className={urgente ? "text-red-400" : undefined}>{texto}</span>
    </p>
  );
}
