import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";
import { Forum } from "@/components/EmpirePlay/Forum";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { useBeta } from "@/hooks/useBeta";
import { EsqueletoTela } from "@/components/Casca/EsqueletoTela";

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
  const { estado, versaoConhecida } = useBeta();
  const beta = estado.versao === "beta";
  // Link direto (`?id=`): o Fórum de hoje apaga o id da barra ao montar. Se ele montasse antes de o app saber que a
  // versão é a Beta, o link se perdia; então espera o estado (no máximo 3 s) SÓ quando o aparelho não tem o estado
  // guardado (1º uso). Com estado guardado a versão já é conhecida e a tela abre na hora, como antes desta fase.
  const [desistiu, setDesistiu] = useState(false);
  const esperando = !!id && !versaoConhecida && !desistiu;
  useEffect(() => {
    if (!esperando) return;
    const t = setTimeout(() => setDesistiu(true), 3000);
    return () => clearTimeout(t);
  }, [esperando]);
  // Esperando o estado do Beta (1º uso com link direto): esqueleto, não miolo branco por até 3 s (fase D, Task 12).
  if (esperando) return <EsqueletoTela forma="lista" />;
  // Versão anterior: o Fórum de hoje, sem mudança.
  if (!beta) return <Forum onPlayTrack={playSong} onPlayVideo={playVideo} initialTab={tab} initialItemId={id} />;
  // Beta: lista nova; o tópico abre na página nova do lançamento (camada por cima da lista).
  return (
    <Suspense fallback={<EsqueletoTela forma="lista" />}>
      <ForumBeta tab={tab} idNaUrl={id} />
    </Suspense>
  );
}
