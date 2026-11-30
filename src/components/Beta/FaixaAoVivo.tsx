import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { agoraCorrigido } from "@/lib/semana";
import { contagemCurta, programaAoVivo, textoAssistindo, type ProgramaTv } from "@/lib/beta/inicio";

/**
 * Faixa "Ao vivo" do protótipo (`.liveMini`): cartão neutro de 48 px, ponto
 * vermelho pulsando, "Ao vivo: <programa> · <contagem>" e o botão roxo
 * "Entrar". A linha inteira leva a /tv. Some quando não há programa no ar.
 */
export function FaixaAoVivo({ programas, className }: { programas: ProgramaTv[]; className?: string }) {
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
  // Protótipo: "· 1,2 mil" (curto); o texto inteiro ("1.200 assistindo") vai no title.
  const curta = contagemCurta(no_ar.espectadores);
  const assistindo = textoAssistindo(no_ar.espectadores);
  return (
    <Link
      to="/tv"
      className={`flex min-w-0 items-center gap-2.5 rounded-[12px] bg-[var(--p-surface)] py-2 pr-2 pl-3 text-[13px] ${className ?? ""}`}
    >
      <span
        className="size-2 shrink-0 rounded-full bg-[var(--p-live)] motion-safe:animate-[p-pulse_1.4s_infinite]"
        aria-hidden="true"
      />
      <span className="flex min-w-0 flex-1 items-baseline whitespace-nowrap">
        <b className="shrink-0 font-bold">Ao vivo:&nbsp;</b>
        <span className="min-w-0 truncate">{no_ar.titulo}</span>
        {curta && (
          <span className="shrink-0 text-[var(--p-muted)]" title={assistindo ?? undefined}>
            &nbsp;· {curta}
            <span className="sr-only"> assistindo</span>
          </span>
        )}
      </span>
      <span className="p-btn h-8 shrink-0 bg-[var(--p-accent)] px-3 text-[12px] text-[var(--p-accent-fg)]">Entrar</span>
    </Link>
  );
}
