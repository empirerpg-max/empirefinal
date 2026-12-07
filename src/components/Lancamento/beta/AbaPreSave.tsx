// Aba "Pre-save" de Meus lançamentos (Task 18): a Gestão Pre save de hoje, dentro da tela nova. Mesmas rotas
// (`/api/presave/*`) e mesmas ações; o componente é o de hoje (`GestaoPreSave`), que continua sem mudança.
// Lacuna conhecida: o "← Voltar" do detalhe/formulário é estado interno dele, não entrada do histórico (Task 19 refaz).
import { lazy, Suspense } from "react";
import { EsqueletoLinhas } from "@/components/Catalogo/beta/pecas";

const GestaoPreSave = lazy(() => import("@/components/EmpirePlay/GestaoPreSave").then((m) => ({ default: m.GestaoPreSave })));

export default function AbaPreSave() {
  return (
    <section data-aba="presave" className="mx-4 min-w-0">
      <Suspense fallback={<EsqueletoLinhas n={3} />}>
        <GestaoPreSave />
      </Suspense>
    </section>
  );
}
