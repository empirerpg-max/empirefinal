import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { DesvioCatalogo } from "@/components/Catalogo/DesvioCatalogo";
import { EsqueletoTela } from "@/components/Casca/EsqueletoTela";

const MeusLancamentos = lazy(() => import("@/components/Lancamento/beta/MeusLancamentos"));

export const Route = createFileRoute("/meus-lancamentos")({
  component: MeusLancamentosPage,
});

// Só existe no Beta (Task 18). Na versão anterior o desvio manda para a tela de hoje equivalente (destinoRota).
function MeusLancamentosPage() {
  return (
    <DesvioCatalogo soBeta>
      <Suspense fallback={<EsqueletoTela forma="lista" />}>
        <MeusLancamentos />
      </Suspense>
    </DesvioCatalogo>
  );
}
