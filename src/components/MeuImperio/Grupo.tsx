import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { haptic } from "@/lib/telegram";
import { useMovimento } from "@/hooks/useMovimento";

/**
 * Grupo do Meu Império (Beta, protótipo `.h2` + `.group`): título de 18 px +
 * lista arredondada (raio 18, sem contorno) de linhas (`LinhaImperio`) ou de
 * outro conteúdo. `acao`: link à direita do título (ex.: "Gerenciar").
 * `semCaixa`: o conteúdo vai solto, sem a lista arredondada (ex.: prateleira).
 * `ordem`: posição na tela — os grupos entram em cascata na abertura (30 ms
 * entre eles, no máximo 8; spec 6.23).
 */
export function Grupo({
  titulo,
  children,
  id,
  ordem = 0,
  acao,
  semCaixa = false,
}: {
  titulo: string;
  children: ReactNode;
  id?: string;
  ordem?: number;
  acao?: ReactNode;
  semCaixa?: boolean;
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
      <div className="mb-3.5 flex min-w-0 items-baseline justify-between gap-2.5">
        <h2 className="min-w-0 truncate text-lg font-bold tracking-[-0.02em]">{titulo}</h2>
        {acao}
      </div>
      {semCaixa ? (
        children
      ) : (
        <div className="min-w-0 overflow-hidden rounded-[18px] bg-superficie-1 divide-y divide-linha">
          {children}
        </div>
      )}
    </motion.section>
  );
}

const CLASSE_LINHA =
  "w-full min-w-0 min-h-[54px] flex items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-superficie-1 active:bg-superficie-1";

/**
 * Linha do protótipo (`.group .row`): ícone branco num quadrado colorido de
 * 30 px (`cor`, classe de fundo; padrão cinza-ardósia), título 14 px 700,
 * linha de apoio opcional (`apoio`) e `›`. Texto `truncate`.
 * `to` (+ `search`) vira link; senão `onClick` vira botão.
 */
export function LinhaImperio({
  icone: Icone,
  rotulo,
  to,
  search,
  onClick,
  destaque,
  cor = "bg-slate-600",
  apoio,
  expandido,
}: {
  icone: LucideIcon;
  rotulo: string;
  to?: string;
  search?: Record<string, unknown>;
  onClick?: () => void;
  destaque?: boolean;
  cor?: string;
  apoio?: string;
  /** Linha que abre conteúdo logo abaixo (ex.: "Entrar como usuário"): `aria-expanded` e o › gira. */
  expandido?: boolean;
}) {
  const conteudo = (
    <>
      <span
        className={`grid size-[30px] shrink-0 place-items-center rounded-[8px] text-white ${cor}`}
      >
        <Icone className="size-[17px]" aria-hidden="true" />
      </span>
      <span className="flex-1 min-w-0">
        <span className={`block truncate text-sm font-bold ${destaque ? "text-destaque" : ""}`}>
          {rotulo}
        </span>
        {apoio && (
          <span className="block truncate text-[12.5px] text-texto-secundario">{apoio}</span>
        )}
      </span>
      <ChevronRight
        className={`size-[18px] shrink-0 text-texto-secundario transition-[rotate] duration-[180ms] motion-reduce:transition-none ${expandido ? "rotate-90" : ""}`}
        aria-hidden="true"
      />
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
    <button type="button" onClick={aoTocar} aria-expanded={expandido} className={CLASSE_LINHA}>
      {conteudo}
    </button>
  );
}
