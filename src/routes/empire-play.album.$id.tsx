import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { DesvioCatalogo } from "@/components/Catalogo/DesvioCatalogo";
import type { AbrirLancamento } from "@/components/Lancamento/beta/PaginaLancamento";
import { useVoltarSeguro } from "@/hooks/useVoltarSeguro";
import { abaDoTipo } from "@/lib/forum/lista";

const PaginaLancamento = lazy(() => import("@/components/Lancamento/beta/PaginaLancamento"));

export const Route = createFileRoute("/empire-play/album/$id")({
  component: AlbumNovoPage,
});

// Só existe no Beta: é a página do lançamento do álbum (Catálogo e Charts levam para cá; voltar leva à tela de onde veio).
// Na versão anterior o desvio manda para a tela de hoje equivalente; álbum antigo (`antigo-…`) segue a tela de hoje também
// no Beta (`destinoRota`).
function AlbumNovoPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const sair = useVoltarSeguro("/empire-play");
  const abrir: AbrirLancamento = (r) => {
    if (r.tipo === "album") void navigate({ to: "/empire-play/album/$id", params: { id: r.origem === "antigo" ? `antigo-${r.id}` : r.id } });
    else void navigate({ to: "/empire-play/forum", search: { tab: abaDoTipo(r.tipo), id: r.id } });
  };
  return (
    <DesvioCatalogo soBeta>
      <Suspense fallback={<main className="min-h-[50vh]" />}>
        <PaginaLancamento key={id} lancamento={{ tipo: "album", id, origem: "atual" }} aoFechar={sair} aoAbrir={abrir} comoRota rotuloVoltar="Voltar" />
      </Suspense>
    </DesvioCatalogo>
  );
}
