import { useEffect, useRef, useState } from "react";
import type { TamanhoCasca } from "@/lib/casca/abas";
import { TopoBeta } from "./TopoBeta";
import { FaixaVendoComo } from "./FaixaVendoComo";
import { NavBeta } from "./NavBeta";
import { PuxarParaAtualizar } from "./PuxarParaAtualizar";
import { FolhaCriar } from "./FolhaCriar";

/**
 * Casca do Beta: topo, faixa "Vendo como", navegação por tamanho (barra de
 * abas / trilho / barra lateral) e puxar para atualizar no celular. O
 * #app-scroll é da raiz (irmão desta casca), não daqui.
 */
export function CascaBeta({ tamanho }: { tamanho: TamanhoCasca }) {
  // Folha Criar (topo no celular, trilho no tablet, barra lateral no computador).
  const [criarAberto, setCriarAberto] = useState(false);
  // Centro do ＋ tocado: a folha nasce dali (spec 6.23).
  const [origemCriar, setOrigemCriar] = useState<{ x: number; y: number } | null>(null);
  const abrirCriar = (gatilho?: HTMLElement) => {
    const r = gatilho?.getBoundingClientRect();
    setOrigemCriar(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null);
    setCriarAberto(true);
  };
  // O #app-scroll vem depois da casca na raiz: só existe depois de montar.
  const appScroll = useRef<HTMLElement | null>(null);
  const [comScroll, setComScroll] = useState(false);
  useEffect(() => {
    appScroll.current = document.getElementById("app-scroll");
    setComScroll(!!appScroll.current);
  }, []);

  return (
    <>
      <TopoBeta tamanho={tamanho} aoCriar={abrirCriar} />
      <FaixaVendoComo />
      <NavBeta tamanho={tamanho} aoCriar={abrirCriar} />
      {comScroll && tamanho === "celular" && <PuxarParaAtualizar alvo={appScroll} />}
      <FolhaCriar
        aberto={criarAberto}
        aoFechar={() => setCriarAberto(false)}
        origem={origemCriar}
        // "Novo artista": o mesmo modal de vincular artista da raiz (__root.tsx).
        aoVincularArtista={() => (window as any).setShowLinkModal?.(true)}
      />
    </>
  );
}
