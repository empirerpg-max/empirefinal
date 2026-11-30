import { Link, useRouterState } from "@tanstack/react-router";
import { ScrollRow } from "@/components/ScrollRow";
import { fileiraDaRota } from "@/lib/casca/abas";
import { itemSelecionado, itensDaFileira } from "@/lib/casca/fileiras";

/** Classes da pílula de aba do Beta (ativa = branca no escuro, U13). */
export function classePilula(ativa: boolean): string {
  return `inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors ${
    ativa ? "bg-foreground text-background" : "bg-superficie-1 text-texto-secundario hover:text-foreground"
  }`;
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
              {it.rotulo}
            </Link>
          </div>
        ))}
      </ScrollRow>
    </div>
  );
}
