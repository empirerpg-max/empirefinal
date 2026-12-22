import { createFileRoute } from "@tanstack/react-router";
import { GestaoPreSave } from "@/components/EmpirePlay/GestaoPreSave";
import { useCarimboCriar } from "@/hooks/useCarimboCriar";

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
  // Atalhos do "Criar" da casca: aba=nova abre o formulário de nova
  // campanha; aba=minhas leva à lista. Sem aba: a tela de hoje.
  validateSearch: (s: Record<string, unknown>): { aba?: "minhas" | "nova" } => ({
    aba: s.aba === "minhas" || s.aba === "nova" ? s.aba : undefined,
  }),
  component: GestaoPreSavePage,
});

function GestaoPreSavePage() {
  const { aba } = Route.useSearch();
  const { carimbo, voltouAntes } = useCarimboCriar();
  return <GestaoPreSave aba={aba} pedido={carimbo} voltouAntes={voltouAntes} />;
}
