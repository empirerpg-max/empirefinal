import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { DesvioCatalogo } from "@/components/Catalogo/DesvioCatalogo";
import { validarTipoBusca } from "@/lib/catalogo/rotas";
import { EsqueletoTela } from "@/components/Casca/EsqueletoTela";
const CatalogoBeta = lazy(() => import("@/components/Catalogo/beta/CatalogoBeta"));

export const Route = createFileRoute("/empire-play/buscar")({
  validateSearch: (s: Record<string, unknown>) => {
    const tipo = validarTipoBusca(s.tipo);
    return {
      tipo,
      ...(typeof s.q === "string" && s.q ? { q: s.q } : {}),
      ...(tipo === "artistas" && s.filter === "mine" ? { filter: "mine" as const } : {}),
    };
  },
  component: BuscarPage,
});

// Só existe no Beta. Na versão anterior o desvio manda para a tela de hoje equivalente (destinoRota).
function BuscarPage() {
  return (
    <DesvioCatalogo soBeta>
      <Suspense fallback={<EsqueletoTela forma="lista" />}>
        <CatalogoBeta tela="buscar" />
      </Suspense>
    </DesvioCatalogo>
  );
}
