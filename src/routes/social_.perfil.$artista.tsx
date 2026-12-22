// Página de perfil única por artista (fase 4, Task 13; spec 5.6.2): /social/perfil/$artista?rede=Instagram|Twitter|TikTok.
// O `_` tira a tela de dentro do layout `/social` (que não tem <Outlet />), como `premiacoes_.indicar.tsx`.
import { lazy, Suspense } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { EsqueletoTela } from "@/components/Casca/EsqueletoTela";
import { redeDaUrl, type RedeSocial } from "@/lib/social/perfil";

const PaginaPerfil = lazy(() => import("@/components/Social/beta/PaginaPerfil").then((m) => ({ default: m.PaginaPerfil })));

export const Route = createFileRoute("/social_/perfil/$artista")({
  validateSearch: (s: Record<string, unknown>): { rede?: RedeSocial } => ({ rede: redeDaUrl(s.rede) }),
  component: PerfilRoute,
});

function PerfilRoute() {
  const { artista } = Route.useParams();
  const { rede } = Route.useSearch();
  return (
    <Suspense fallback={<EsqueletoTela forma="lista" />}>
      <PaginaPerfil key={artista} artista={artista} redeDaUrl={rede} />
    </Suspense>
  );
}
