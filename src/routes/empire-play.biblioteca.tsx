import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { DesvioCatalogo } from "@/components/Catalogo/DesvioCatalogo";
import { EsqueletoTela } from "@/components/Casca/EsqueletoTela";

const CatalogoBeta = lazy(() => import("@/components/Catalogo/beta/CatalogoBeta"));

export const Route = createFileRoute("/empire-play/biblioteca")({
  validateSearch: (s: Record<string, unknown>) => (typeof s.lista === "string" && ["minhas", "comunidade", "salvos", "artistas", "albuns", "videos"].includes(s.lista) ? { lista: s.lista } : {}),
  component: BibliotecaPage,
});

// Só existe no Beta. Na versão anterior o desvio manda para a tela de hoje equivalente (destinoRota).
function BibliotecaPage() {
  return (
    <DesvioCatalogo soBeta>
      <Suspense fallback={<EsqueletoTela forma="lista" />}>
        <CatalogoBeta tela="biblioteca" />
      </Suspense>
    </DesvioCatalogo>
  );
}
