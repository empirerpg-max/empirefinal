import { createFileRoute } from "@tanstack/react-router";
import { GestaoPreSave } from "@/components/EmpirePlay/GestaoPreSave";

export const Route = createFileRoute("/empire-play/gestao-presave")({
  head: () => ({
    meta: [
      { title: "Gestão Pre save — Empire Hub" },
      {
        name: "description",
        content: "Campanhas de pre-save de álbum: contagem regressiva e missões diárias.",
      },
    ],
  }),
  // Atalho do "Criar" da casca: aba=minhas leva à lista de campanhas.
  validateSearch: (s: Record<string, unknown>): { aba?: "minhas" } => ({
    aba: s.aba === "minhas" ? "minhas" : undefined,
  }),
  component: GestaoPreSavePage,
});

function GestaoPreSavePage() {
  const { aba } = Route.useSearch();
  return <GestaoPreSave aba={aba} />;
}
