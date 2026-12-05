import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { DesvioCatalogo } from "@/components/Catalogo/DesvioCatalogo";

const CatalogoBeta = lazy(() => import("@/components/Catalogo/beta/CatalogoBeta"));

export const Route = createFileRoute("/meus-lancamentos")({
  component: MeusLancamentosPage,
});

// Só existe no Beta. Na versão anterior o desvio manda para a tela de hoje equivalente (destinoRota).
function MeusLancamentosPage() {
  return (
    <DesvioCatalogo soBeta>
      <Suspense fallback={<main className="min-h-[50vh]" />}>
        <CatalogoBeta tela="meus-lancamentos" />
      </Suspense>
    </DesvioCatalogo>
  );
}
