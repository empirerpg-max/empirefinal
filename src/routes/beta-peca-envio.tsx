import { createFileRoute } from "@tanstack/react-router";
import { Suspense, lazy } from "react";
import { useIsAdmin, useJogador } from "@/hooks/useJogador";

// Vista de UMA peça: a barra de envio de arquivo (fase 7), nos três estados. Escondida, só admin,
// sem link em menu nenhum — é o que as auditorias de contraste abrem (cena `beta-pecas-envio`).
//
// Por que não dentro de /beta-pecas: a vitrine é arquivo do app original e tem peças de teste
// antigas (pílulas de 36 px, "Voltar" de 24 px) que reprovariam a auditoria por motivo que não é
// a peça medida. Acesso: /beta-peca-envio.
export const Route = createFileRoute("/beta-peca-envio")({
  head: () => ({ meta: [{ title: "Envio de arquivo — Peças do Beta" }] }),
  component: PecaEnvioPage,
});

// Sob demanda de propósito: a `FaixaEnvio` carrega o motor do vidro (~53 KB gzip) e isto é uma rota
// da casca — importada direto, o motor iria para o arranque de TODO MUNDO (medido: +55 KB gzip no
// router). Ver src/components/liquid-glass/index.ts.
const FaixaEnvio = lazy(() => import("@/components/Lancamento/beta/FaixaEnvio").then((m) => ({ default: m.FaixaEnvio })));

function PecaEnvioPage() {
  const { carregado } = useJogador();
  const isAdmin = useIsAdmin();
  if (!carregado) return <main className="flex-1" />;
  if (!isAdmin) return <main className="flex-1 p-4"><p className="text-sm text-texto-secundario">Página não encontrada.</p></main>;
  return (
    <main className="flex-1 p-4">
      <h1 className="mb-3 text-base font-bold">Envio de arquivo (FaixaEnvio)</h1>
      <div data-peca="envio" className="grid gap-2 rounded-2xl bg-superficie-1 p-3">
        <Suspense fallback={<p className="px-1 py-2 text-[13px] text-texto-secundario">Carregando a barra…</p>}>
          <FaixaEnvio envio={{ rotulo: "Enviando o áudio da faixa", pct: 0, gravando: false }} />
          <FaixaEnvio envio={{ rotulo: "Enviando o encarte (2 de 5)", pct: 62, gravando: false }} />
          <FaixaEnvio envio={{ rotulo: "Enviando a capa", pct: 100, gravando: true }} />
        </Suspense>
      </div>
    </main>
  );
}
