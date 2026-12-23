// Peças visuais do editor de lançamento (Task 19), no desenho do protótipo `pages.editar`: grupo de linhas, cabeçalho de
// seção com ação, botões de 44 px e campos nas cores das folhas do Beta. Só aparência; nenhuma regra nem rede.
import type { ReactNode } from "react";
import { CLASSE_TOQUE } from "@/lib/movimento";

export const CAMPO_EDITOR = "min-h-11 w-full min-w-0 rounded-xl bg-folha-2 px-3 text-[14px] text-foreground outline-none placeholder:text-texto-secundario focus:ring-2 focus:ring-destaque/60 disabled:opacity-60";
export const AREA_EDITOR = "w-full min-w-0 rounded-xl bg-folha-2 px-3 py-2.5 text-[14px] text-foreground outline-none placeholder:text-texto-secundario focus:ring-2 focus:ring-destaque/60 resize-y";
const BASE = `flex min-h-11 min-w-0 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-bold disabled:opacity-50 ${CLASSE_TOQUE}`;
export const BOTAO_SEC = `${BASE} bg-superficie-2`;
export const BOTAO_PRI = `${BASE} bg-destaque text-background`;
export const BOTAO_PERIGO = `${BASE} bg-superficie-2 text-texto-perigo`;
/** Botão quadrado de ▲ ▼ ◀ ▶ (alvo de 44 px). */
export const BOTAO_SETA = `grid size-11 shrink-0 place-items-center rounded-full bg-superficie-2 text-[15px] font-bold disabled:opacity-30 ${CLASSE_TOQUE}`;

export function Secao({ titulo, acao, children, inv }: { titulo: string; acao?: ReactNode; children: ReactNode; inv?: string }) {
  return (
    <section data-inv={inv} aria-label={titulo} className="mt-6 min-w-0">
      <div className="mx-4 mb-2 flex min-w-0 items-center justify-between gap-2">
        <h2 className="min-w-0 break-words text-[12px] font-bold uppercase tracking-wider text-texto-secundario">{titulo}</h2>
        {acao}
      </div>
      {children}
    </section>
  );
}

/** Grupo de linhas em cartão (`.group` do protótipo). */
export function Grupo({ children }: { children: ReactNode }) {
  return <div className="mx-4 min-w-0 divide-y divide-linha overflow-hidden rounded-2xl bg-superficie-1">{children}</div>;
}

/** Linha "rótulo pequeno + valor" com o botão Editar à direita (campo do protótipo). */
export function LinhaCampo({ rotulo, valor, acao, inv, legado }: { rotulo: string; valor: ReactNode; acao?: ReactNode; inv?: string; legado?: boolean }) {
  return (
    <div data-inv={inv} data-inv-legado={legado ? "" : undefined} className="flex min-h-14 min-w-0 items-center gap-3 px-4 py-2">
      <span className="min-w-0 flex-1">
        <small className="block text-[12px] text-texto-secundario">{rotulo}</small>
        <b className="block break-words text-[14.5px] font-bold leading-snug [overflow-wrap:anywhere]">{valor}</b>
      </span>
      {acao}
    </div>
  );
}

/**
 * Lista de opções numa folha: uma escolha só, com a atual marcada. Nasceu do padrão de mesmo nome
 * de `Gestao/beta/TelaNovaMusica.tsx`. O texto quebra em vez de ser cortado com "…".
 */
export function ListaOpcoes({ opcoes, atual, aoEscolher }: { opcoes: readonly string[]; atual: string; aoEscolher: (v: string) => void }) {
  return (
    <div className="space-y-2">
      {opcoes.map((o) => (
        <button
          key={o}
          type="button"
          data-opcao={o}
          aria-pressed={o === atual}
          onClick={() => aoEscolher(o)}
          className={`flex min-h-11 w-full min-w-0 items-center rounded-xl px-4 py-2 text-left text-[14px] font-bold ${o === atual ? "bg-destaque text-background" : "bg-folha-2 text-foreground"}`}
        >
          <span className="min-w-0 break-words [overflow-wrap:anywhere]">{o}</span>
        </button>
      ))}
    </div>
  );
}

export function Mensagem({ tipo, children }: { tipo: "erro" | "ok"; children: ReactNode }) {
  return (
    <p role={tipo === "erro" ? "alert" : "status"} className={`mx-4 mt-3 break-words rounded-xl px-3 py-2 text-[13px] font-bold [overflow-wrap:anywhere] ${tipo === "erro" ? "bg-destructive/10 text-destructive" : "bg-superficie-1 text-foreground"}`}>
      {children}
    </p>
  );
}
