import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { haptic } from "@/lib/telegram";
import { CLASSE_TOQUE } from "@/lib/movimento";

export type AcaoSecao =
  | { rotulo: string; to: string; search?: Record<string, string> }
  | { rotulo: string; onClick(): void };

// Ação roxa 13 px 700; o alvo cresce para 44 px com padding invisível
// (margem negativa: o desenho do protótipo não muda).
const CLASSE_ACAO = `-my-3 -mr-2 inline-flex min-h-11 shrink-0 items-center rounded-[10px] px-2 text-[13px] font-bold text-destaque ${CLASSE_TOQUE}`;

/**
 * Título de seção do Para você (protótipo `.h2`): `h3` 18 px 800, tracking
 * −0,02em, a 22 px da seção de cima e 14 px do conteúdo (a margem que o
 * protótipo desenha), 16 px das bordas; ação opcional à direita.
 */
export function Secao({ titulo, acao, children }: { titulo: string; acao?: AcaoSecao; children: ReactNode }) {
  // Nome acessível com a seção: duas ações "Charts" (Global 100 e Top por plataforma) e duas
  // "Abrir" (Social e Imprensa) levam a lugares diferentes. Começa pelo texto visível (WCAG 2.5.3).
  const nomeAcao = acao ? `${acao.rotulo}: ${titulo}` : undefined;
  return (
    <section aria-label={titulo} className="min-w-0">
      <div className="mx-4 mb-3.5 mt-[22px] flex min-w-0 items-baseline justify-between gap-2.5">
        <h3 className="min-w-0 break-words text-lg font-extrabold tracking-[-0.02em]">{titulo}</h3>
        {acao &&
          ("to" in acao ? (
            <Link
              to={acao.to as string}
              search={(acao.search ?? {}) as never}
              onClick={() => haptic.selection()}
              aria-label={nomeAcao}
              className={CLASSE_ACAO}
            >
              {acao.rotulo}
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                haptic.selection();
                acao.onClick();
              }}
              aria-label={nomeAcao}
              className={CLASSE_ACAO}
            >
              {acao.rotulo}
            </button>
          ))}
      </div>
      {children}
    </section>
  );
}
