import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { EntradaEmpilhada } from "@/components/Casca/EntradaEmpilhada";
import { DesvioCatalogo } from "@/components/Catalogo/DesvioCatalogo";
import { EsqueletoTela } from "@/components/Casca/EsqueletoTela";
const CatalogoBeta = lazy(() => import("@/components/Catalogo/beta/CatalogoBeta"));

export const Route = createFileRoute("/empire-play/genero/$genero")({
  component: GeneroPage,
});

// Só existe no Beta. Na versão anterior o desvio manda para a tela de hoje equivalente (destinoRota).
function GeneroPage() {
  const { genero } = Route.useParams();
  return (
    <DesvioCatalogo soBeta>
      <Suspense fallback={<EsqueletoTela forma="grade" />}>
        <EntradaEmpilhada>
          <CatalogoBeta tela="genero" param={genero} />
        </EntradaEmpilhada>
      </Suspense>
    </DesvioCatalogo>
  );
}
