import { Link, useRouterState } from "@tanstack/react-router";
import { ScrollRow } from "@/components/ScrollRow";
import { FILEIRA_INICIO } from "@/lib/beta/casca";
import { abaFileiraInicioAtiva } from "@/lib/beta/casca-telas";

/** Fileira "Para você / Empire TV / Turnês / Premiações". Só nas rotas do Início. */
export function FileiraInicio() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const ativa = abaFileiraInicioAtiva(pathname);
  if (!ativa) return null;
  return (
    <ScrollRow rotulo="Seções do Início" selecionado={ativa.to} className="px-4">
      {FILEIRA_INICIO.map((a) => {
        const on = a.to === ativa.to;
        return (
          <div key={a.to} data-scroll-item={a.to} className="shrink-0 py-1 pr-2">
            <Link
              to={a.to}
              activeOptions={{ exact: true }}
              aria-current={on ? "page" : undefined}
              className={`flex min-h-10 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-sm font-bold transition-colors ${
                on
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-white/10 bg-white/[0.03] text-muted-foreground hover:text-foreground"
              }`}
            >
              {a.rotulo}
            </Link>
          </div>
        );
      })}
    </ScrollRow>
  );
}
