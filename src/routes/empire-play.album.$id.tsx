import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { DesvioCatalogo } from "@/components/Catalogo/DesvioCatalogo";
import type { AbrirLancamento } from "@/components/Lancamento/beta/PaginaLancamento";
import { usePilhaLancamento } from "@/components/Lancamento/beta/usePilhaLancamento";
import { useVoltarSeguro } from "@/hooks/useVoltarSeguro";

const PaginaLancamento = lazy(() => import("@/components/Lancamento/beta/PaginaLancamento"));

export const Route = createFileRoute("/empire-play/album/$id")({
  component: AlbumNovoPage,
});

// Só existe no Beta: é a página do lançamento do álbum (Catálogo e Charts levam para cá; voltar leva à tela de onde veio).
// "Do álbum"/"Ver tópico" abrem outras páginas POR CIMA desta, como camadas (voltar fecha só a de cima e mostra o álbum).
// Na versão anterior o desvio manda para a tela de hoje equivalente; álbum antigo (`antigo-…`) segue a tela de hoje também
// no Beta (`destinoRota`): o desvio não desenha nada enquanto redireciona, então a página nem monta.
function AlbumNovoPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const sair = useVoltarSeguro("/empire-play");
  const { pilha, abrir, fecharDe } = usePilhaLancamento([], (r) => void navigate({ to: "/empire-play/albuns-antigos/$id", params: { id: r.id } }));
  return (
    <DesvioCatalogo soBeta>
      <Suspense fallback={<main className="min-h-[50vh]" />}>
        <PaginaLancamento key={id} lancamento={{ tipo: "album", id, origem: "atual" }} aoFechar={sair} aoAbrir={abrir as AbrirLancamento} comoRota rotuloVoltar="Voltar" />
        {pilha.map((l, i) => (
          <PaginaLancamento key={i} lancamento={l} aoFechar={() => fecharDe(i)} aoAbrir={abrir} rotuloVoltar="Voltar" />
        ))}
      </Suspense>
    </DesvioCatalogo>
  );
}
