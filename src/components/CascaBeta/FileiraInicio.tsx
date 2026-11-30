import { Link, useRouterState } from "@tanstack/react-router";
import { ScrollRow } from "@/components/ScrollRow";
import { FILEIRA_INICIO } from "@/lib/beta/casca";
import { abaFileiraInicioAtiva } from "@/lib/beta/casca-telas";

/**
 * Fileira "Para você / Empire TV / Turnês / Premiações" (protótipo: chips
 * `.p-chip` que rolam junto com a tela). Fica no começo do #app-scroll, só
 * nas rotas do Início. Altura total = ALTURA_FILEIRA_INICIO (73 px: 18 em
 * cima, chip de 37, 18 embaixo), que a sala da TV usa em --casca-topo.
 */
export function FileiraInicio() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const ativa = abaFileiraInicioAtiva(pathname);
  if (!ativa) return null;
  return (
    // Protótipo: conteúdo a 68 px do alto (10 abaixo do topo), fileira com 6 em
    // cima e 14 embaixo, chips com 2 em cima e 4 embaixo dentro da rolagem.
    <div className="pt-4 pb-3.5">
      <ScrollRow
        rotulo="Seções do Início"
        selecionado={ativa.to}
        aparencia="prototipo"
        classeFileira="gap-2 px-4 pt-0.5 pb-1"
      >
        {FILEIRA_INICIO.map((a) => {
          const on = a.to === ativa.to;
          return (
            <Link
              key={a.to}
              data-scroll-item={a.to}
              to={a.to}
              activeOptions={{ exact: true }}
              aria-current={on ? "page" : undefined}
              // Chip de 37 px; o ::before (relativo ao padding, por dentro da borda de 1 px) estende o alvo para 40 px.
              className="p-chip relative before:absolute before:inset-x-0 before:-inset-y-[2.5px] before:content-['']"
            >
              {a.rotulo}
            </Link>
          );
        })}
      </ScrollRow>
    </div>
  );
}
