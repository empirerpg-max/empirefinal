import { Link, useRouterState } from "@tanstack/react-router";
import { motion } from "motion/react";
import { ScrollRow } from "@/components/ScrollRow";
import { useMovimento } from "@/hooks/useMovimento";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { fileiraDaRota } from "@/lib/casca/abas";
import { itemSelecionado, itensDaFileira } from "@/lib/casca/fileiras";

/**
 * Classes da pílula de aba do Beta (ativa = branca no escuro, U13). O fundo
 * branco da ativa é o `IndicadorPilula` (filho da pílula), que desliza de uma
 * para a outra (spec 6.23).
 */
export function classePilula(ativa: boolean): string {
  return `relative isolate inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold ${CLASSE_TOQUE} ${
    ativa ? "text-background" : "bg-superficie-1 text-texto-secundario hover:text-foreground"
  }`;
}

/**
 * Fundo da pílula ativa: um por fileira (`grupo`), desliza entre as pílulas
 * com a mola (`layoutId`). Fica DENTRO da pílula, então o contrato do
 * ScrollRow (filhos diretos com `data-scroll-item`) não muda.
 */
export function IndicadorPilula({ ativa, grupo }: { ativa: boolean; grupo: string }) {
  const { layout } = useMovimento();
  if (!ativa) return null;
  return (
    <motion.span
      layoutId={`pilula-${grupo}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 rounded-full bg-foreground"
      transition={layout}
    />
  );
}

/**
 * Fileira de seção do Beta: fica no slot 0 do #app-scroll (rola junto com o
 * conteúdo). Início em `/`, `/tv`, `/tours`; Social só em `/acervo` (o
 * `/social` tem a fileira própria). Sem fileira: devolve null.
 */
export function FileiraSecao() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const search = useRouterState({ select: (s) => s.location.search }) as Record<string, unknown>;
  const fileira = fileiraDaRota(pathname, search);
  if (!fileira) return null;
  const itens = itensDaFileira(fileira);
  const sel = itemSelecionado(fileira, pathname);
  return (
    <div className="mx-auto h-14 w-full max-w-[1100px] px-4 pt-3">
      <ScrollRow rotulo={fileira === "inicio" ? "Início" : "Social"} selecionado={sel} className="-mx-4">
        {itens.map((it, i) => (
          <div
            key={it.id}
            data-scroll-item={it.id}
            className={`shrink-0 ${i === 0 ? "pl-4" : ""} ${i === itens.length - 1 ? "pr-4" : "pr-2"}`}
          >
            <Link
              to={it.para as string}
              search={(it.busca ?? {}) as never}
              aria-current={it.id === sel ? "page" : undefined}
              className={classePilula(it.id === sel)}
            >
              <IndicadorPilula ativa={it.id === sel} grupo={fileira} />
              {it.rotulo}
            </Link>
          </div>
        ))}
      </ScrollRow>
    </div>
  );
}
