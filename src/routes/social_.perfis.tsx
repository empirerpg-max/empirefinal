// Configurar meus perfis (fase 4, Task 15; spec 5.6.3): /social/perfis?artista=&rede=. Tela única para os 3 perfis do artista.
// O `_` tira a tela de dentro do layout `/social`, como `social_.perfil.$artista.tsx`.
import { lazy, Suspense } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { EsqueletoTela } from "@/components/Casca/EsqueletoTela";

const ConfigurarPerfis = lazy(() => import("@/components/Social/beta/ConfigurarPerfis").then((m) => ({ default: m.ConfigurarPerfis })));

export const Route = createFileRoute("/social_/perfis")({
  validateSearch: (s: Record<string, unknown>): { artista?: string; rede?: string } => ({
    artista: typeof s.artista === "string" ? s.artista : undefined,
    rede: typeof s.rede === "string" ? s.rede : undefined,
  }),
  component: PerfisRoute,
});

function PerfisRoute() {
  const { artista, rede } = Route.useSearch();
  return (
    <Suspense fallback={<EsqueletoTela forma="lista" abas={false} />}>
      <ConfigurarPerfis artista={artista} rede={rede} />
    </Suspense>
  );
}
