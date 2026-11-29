import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { agoraCorrigido } from "@/lib/semana";
import { programaAoVivo, textoAssistindo, type ProgramaTv } from "@/lib/beta/inicio";

/** Uma linha "Ao vivo": some quando não há programa no ar. */
export function FaixaAoVivo({ programas }: { programas: ProgramaTv[] }) {
  const [agora, setAgora] = useState(() => agoraCorrigido());
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") setAgora(agoraCorrigido());
    }, 30000);
    const aoVoltar = () => {
      if (document.visibilityState === "visible") setAgora(agoraCorrigido());
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, []);
  const no_ar = programaAoVivo(programas, agora);
  if (!no_ar) return null;
  const assistindo = textoAssistindo(no_ar.espectadores);
  return (
    <Link
      to="/tv"
      className="mb-3 flex min-h-11 items-center gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 px-3"
    >
      <span className="size-2 shrink-0 rounded-full bg-red-500 animate-pulse" aria-hidden="true" />
      <span className="shrink-0 text-[10px] font-black uppercase tracking-wide text-red-400">
        Ao vivo
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-bold">{no_ar.titulo}</span>
      {assistindo && (
        <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-muted-foreground">
          · {assistindo}
        </span>
      )}
      <span className="shrink-0 text-xs font-black text-primary">Entrar</span>
    </Link>
  );
}
