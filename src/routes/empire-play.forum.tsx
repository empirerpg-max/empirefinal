import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Forum } from "@/components/EmpirePlay/Forum";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { useBeta } from "@/hooks/useBeta";

const ForumBeta = lazy(() => import("@/components/Forum/beta/ForumBeta"));

export const Route = createFileRoute("/empire-play/forum")({
  validateSearch: (s: Record<string, unknown>) => ({
    tab: s.tab ? String(s.tab) : undefined,
    id: s.id ? String(s.id) : undefined,
  }),
  component: EmpirePlayForum,
});

function EmpirePlayForum() {
  const { playSong, playVideo } = useEmpirePlayer();
  const { tab, id } = Route.useSearch();
  const beta = useBeta().estado.versao === "beta";
  // Versão anterior: o Fórum de hoje, sem mudança.
  if (!beta) return <Forum onPlayTrack={playSong} onPlayVideo={playVideo} initialTab={tab} initialItemId={id} />;
  // Beta: lista nova; o tópico abre com o Fórum de hoje dentro da casca (até a página do lançamento, Task 17).
  return (
    <Suspense fallback={<main className="min-h-[50vh]" />}>
      <ForumBeta
        tab={tab}
        idNaUrl={id}
        renderTopico={(aba, itemId) => <Forum onPlayTrack={playSong} onPlayVideo={playVideo} initialTab={aba} initialItemId={itemId} />}
      />
    </Suspense>
  );
}
