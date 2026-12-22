import { useEffect, type ReactNode } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useBeta } from "@/hooks/useBeta";
import { destinoRota, type VersaoApp } from "@/lib/catalogo/rotas";

function pesquisaDaUrl(): Record<string, string> {
  if (typeof window === "undefined") return {};
  return Object.fromEntries(new URLSearchParams(window.location.search));
}

// Com camada aberta por cima (folha, modal, player) não se navega com `replace`
// (ver "Limites conhecidos" em docs/beta-fundacoes.md): o desvio espera.
function haCamadaAberta(): boolean {
  if (typeof window === "undefined") return false;
  const o = (window.history.state as { __overlays?: unknown[] } | null)?.__overlays;
  return Array.isArray(o) && o.length > 0;
}

/**
 * Desvio de versão do Catálogo (fase 2+3). Envolve a tela de cada rota:
 * - tela de hoje (rota antiga) na versão anterior: renderiza só os filhos, sem DOM extra;
 * - rota antiga no Beta, ou rota nova na versão anterior: troca (replace) pela tela da outra versão
 *   (`destinoRota`) e não desenha nada enquanto isso;
 * - rota nova no Beta: renderiza os filhos (a tela nova).
 * `soBeta`: a rota só existe no Beta; antes de o servidor responder (aparelho sem estado guardado)
 * espera, sem mandar ninguém embora.
 */
export function DesvioCatalogo({ children, soBeta = false }: { children: ReactNode; soBeta?: boolean }) {
  const { estado, carregado } = useBeta();
  const versao: VersaoApp = estado.versao === "beta" ? "beta" : "anterior";
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const search = pesquisaDaUrl();
  const destino = destinoRota(versao, pathname, search);
  const espera = soBeta && versao === "anterior" && !carregado;

  useEffect(() => {
    if (!destino || espera) return;
    if (haCamadaAberta()) return;
    void navigate({ to: destino.to, search: destino.search as never, replace: true });
  }, [destino?.to, JSON.stringify(destino?.search), espera, navigate]);

  if (espera || destino) return null;
  return <>{children}</>;
}

/** Embrulha o componente de uma rota existente sem mexer nele (nem no DOM da versão anterior). */
export function comDesvio(Tela: () => ReactNode): () => ReactNode {
  return function ComDesvio() {
    return (
      <DesvioCatalogo>
        <Tela />
      </DesvioCatalogo>
    );
  };
}
