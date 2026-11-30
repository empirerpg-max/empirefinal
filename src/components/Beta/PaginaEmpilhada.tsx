import type { ReactNode } from "react";
import { IconeP } from "@/components/CascaBeta/IconesPrototipo";

/**
 * Página empilhada do protótipo (`.stackPage` / `.stackHead`): cobre o topo,
 * a barra de baixo e o mini player; cabeçalho de 58 px com "‹ <tela de
 * baixo>" roxo 14/700 e o título 15/800. No tablet fica ao lado do trilho
 * (92); no computador ao lado da barra lateral (240) e acima do player fixo.
 *
 * Só desenha: quem usa decide o que o "‹" faz (voltar do histórico ou
 * `useHistoryOverlay`) e onde ela mora (rota ou portal). `z` padrão 110
 * (acima do topo z-[60] e do mini player z-[100]). Por cima dela: modais
 * globais do __root (vínculo de artista e Identidade, z-[115]), página
 * Notificações (120, portal no body: ganha dos popups de premiação z-[120]),
 * folhas (300) e toasts (sonner, z bem maior). O mini player da TV
 * (z-[110], depois no DOM) continua flutuando por cima, usável.
 */
export function PaginaEmpilhada({
  titulo,
  rotuloVoltar,
  aoVoltar,
  children,
  idCorpo,
  z = 110,
  focarVoltar = false,
}: {
  titulo: string;
  rotuloVoltar: string;
  aoVoltar: () => void;
  children: ReactNode;
  idCorpo?: string;
  z?: number;
  /** Foco no "‹" ao abrir (camada aberta por cima, como no protótipo). */
  focarVoltar?: boolean;
}) {
  return (
    <section
      aria-label={titulo}
      className="fixed inset-0 flex flex-col bg-[var(--p-bg)] text-[var(--p-fg)] min-[700px]:left-[92px] min-[1000px]:left-[240px] min-[1000px]:bottom-[var(--casca-baixo,0px)]"
      style={{ zIndex: z }}
    >
      <header
        className="flex shrink-0 items-center gap-1.5 border-b border-[var(--p-line)] bg-[var(--p-bar)] px-2.5 pt-2 backdrop-blur-[20px] backdrop-saturate-[1.7]"
        style={{ height: "calc(58px + env(safe-area-inset-top))", paddingTop: "calc(8px + env(safe-area-inset-top))" }}
      >
        <button
          type="button"
          autoFocus={focarVoltar}
          onClick={aoVoltar}
          className="flex min-h-10 min-w-0 shrink-0 items-center gap-0.5 rounded-[10px] py-1.5 pl-0.5 pr-2 text-[14px] font-bold tracking-normal text-[var(--p-accent)]"
        >
          <IconeP nome="back" className="size-[22px] shrink-0" />
          <span className="truncate">{rotuloVoltar}</span>
        </button>
        <h1 className="min-w-0 flex-1 truncate text-[15px] font-extrabold">{titulo}</h1>
        <span className="w-9 shrink-0" aria-hidden="true" />
      </header>
      <div id={idCorpo} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-10 [scrollbar-width:none]">
        {children}
      </div>
    </section>
  );
}
