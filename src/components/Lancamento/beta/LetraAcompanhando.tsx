// Letra sincronizada (LRC) que acompanha a música tocando (fase 2+3, Task 17). A linha atual fica em destaque e a
// caixa rola só ela até a linha (nunca a página inteira).
import { useEffect, useMemo, useRef } from "react";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { findCurrentLrcLineIndex, parseLrc } from "@/lib/lrc";

/** Linhas da letra sincronizada (vazio = não foi sincronizada). */
export function useLinhasLrc(lrc: string | null | undefined) {
  return useMemo(() => parseLrc(lrc), [lrc]);
}

export function LetraAcompanhando({ linhas, className = "" }: { linhas: { time: number; text: string }[]; className?: string }) {
  const { currentTime } = useEmpirePlayer();
  const ativa = findCurrentLrcLineIndex(linhas, currentTime);
  const caixa = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = caixa.current;
    const linha = ativa >= 0 ? (el?.children[ativa] as HTMLElement | undefined) : undefined;
    if (!el || !linha) return;
    el.scrollTo({ top: linha.offsetTop - el.clientHeight / 2 + linha.clientHeight / 2, behavior: "smooth" });
  }, [ativa]);
  return (
    <div ref={caixa} data-letra-acompanhando="" className={`relative max-h-60 min-w-0 space-y-1.5 overflow-y-auto ${className}`}>
      {linhas.map((l, i) => (
        <p
          key={i}
          aria-current={i === ativa ? "true" : undefined}
          className={`break-words text-[17px] font-extrabold leading-snug transition-colors [overflow-wrap:anywhere] ${i === ativa ? "text-foreground" : i < ativa ? "text-texto-secundario/70" : "text-texto-secundario"}`}
        >
          {l.text || " "}
        </p>
      ))}
    </div>
  );
}
