import { createFileRoute } from "@tanstack/react-router";
import { Gestao, type TabType } from "@/components/EmpirePlay/Gestao";
import { lerAcaoGestao, type AcaoGestao } from "@/lib/casca/criar";
import { useCarimboCriar } from "@/hooks/useCarimboCriar";

export const Route = createFileRoute("/empire-play/gestao/")({
  validateSearch: (s: Record<string, unknown>): { tab?: TabType; nome?: string; acao?: AcaoGestao } => ({
    tab: s.tab === "musica" || s.tab === "video" || s.tab === "album" ? s.tab : undefined,
    nome: s.nome ? String(s.nome) : undefined,
    // Atalhos do "Criar" da casca; valor desconhecido cai no landing de hoje.
    acao: lerAcaoGestao(s.acao),
  }),
  component: EmpirePlayGestao,
});

function EmpirePlayGestao() {
  const { tab, nome, acao } = Route.useSearch();
  const { carimbo } = useCarimboCriar();
  // Remonta quando tab/acao mudam na mesma rota ou quando um item do "Criar"
  // é tocado de novo com a mesma URL (carimbo novo): o estado inicial (aba,
  // modal) é lido só ao montar. Voltar para uma entrada mais antiga não
  // remonta (o carimbo só cresce).
  return (
    <Gestao
      key={`${tab ?? ""}|${acao ?? ""}|${carimbo}`}
      initialTab={tab}
      initialArtista={nome}
      initialAcao={acao}
    />
  );
}
