import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { haptic } from "@/lib/telegram";
import { useMovimento } from "@/hooks/useMovimento";

/**
 * Grupo do Meu Império (Beta): título pequeno em maiúsculas + lista
 * arredondada de linhas (`LinhaImperio`) ou de outro conteúdo.
 * `ordem`: posição na tela — os grupos entram em cascata na abertura (30 ms
 * entre eles, no máximo 8; spec 6.23).
 */
export function Grupo({
  titulo,
  children,
  id,
  ordem = 0,
}: {
  titulo: string;
  children: ReactNode;
  id?: string;
  ordem?: number;
}) {
  const { item } = useMovimento();
  const c = item(ordem);
  return (
    <motion.section
      initial={c.initial as any}
      animate={c.animate as any}
      id={id}
      aria-label={titulo}
      className="min-w-0 scroll-mt-24"
    >
      <h2 className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-texto-secundario truncate">
        {titulo}
      </h2>
      <div className="min-w-0 overflow-hidden rounded-2xl border border-linha bg-superficie-1 divide-y divide-linha">
        {children}
      </div>
    </motion.section>
  );
}

const CLASSE_LINHA =
  "w-full min-w-0 h-[52px] flex items-center gap-3 px-4 text-left transition-colors hover:bg-superficie-1 active:bg-superficie-1";

/**
 * Linha de 52 px: ícone `shrink-0`, texto `truncate`, `›` à direita.
 * `to` (+ `search`) vira link; senão `onClick` vira botão.
 */
export function LinhaImperio({
  icone: Icone,
  rotulo,
  to,
  search,
  onClick,
  destaque,
}: {
  icone: LucideIcon;
  rotulo: string;
  to?: string;
  search?: Record<string, unknown>;
  onClick?: () => void;
  destaque?: boolean;
}) {
  const conteudo = (
    <>
      <Icone
        className={`size-5 shrink-0 ${destaque ? "text-destaque" : "text-texto-secundario"}`}
        aria-hidden="true"
      />
      <span
        className={`flex-1 min-w-0 truncate text-sm font-medium ${destaque ? "text-destaque" : ""}`}
      >
        {rotulo}
      </span>
      <ChevronRight className="size-4 shrink-0 text-texto-secundario" aria-hidden="true" />
    </>
  );
  const aoTocar = () => {
    haptic.selection();
    onClick?.();
  };
  if (to) {
    return (
      <Link to={to as any} search={search as any} onClick={aoTocar} className={CLASSE_LINHA}>
        {conteudo}
      </Link>
    );
  }
  return (
    <button type="button" onClick={aoTocar} className={CLASSE_LINHA}>
      {conteudo}
    </button>
  );
}
