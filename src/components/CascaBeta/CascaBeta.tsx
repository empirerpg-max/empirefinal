import { useEffect, useLayoutEffect, useState } from "react";
import { registrarRota } from "@/lib/beta/rotaAnterior";
import { useLocation } from "@tanstack/react-router";
import { isImpersonating } from "@/components/LoginScreen";
import { useFaixaAberta } from "@/components/EmpirePlay/PlayerContext";
import { FolhaBoasVindas } from "@/components/Beta/FolhaBoasVindas";
import { naFileiraInicio } from "@/lib/beta/casca";
import {
  ALTURA_FILEIRA_INICIO,
  alturaTopoBeta,
  margemEsquerdaDaCasca,
  mostrarCriarNoTopo,
  mostrarLogoNoTopo,
  mostrarVendoComo,
  variaveisDaCasca,
} from "@/lib/beta/casca-telas";
import { FileiraInicio } from "./FileiraInicio";
import { FolhaCriar } from "./FolhaCriar";
import { NavegacaoBeta, useTamanhoCasca, type TamanhoCasca } from "./NavegacaoBeta";
import { TopoBeta } from "./TopoBeta";

const useLayoutEffectNoNavegador = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export type EstadoCascaBeta = {
  tamanho: TamanhoCasca;
  /** Há música no mini player (no computador ele ocupa 84 px embaixo). */
  tocando: boolean;
  criarAberto: boolean;
  abrirCriar: () => void;
  fecharCriar: () => void;
};

/**
 * Estado da casca nova (tamanho da tela e folha Criar). Fica no __root porque
 * a casca tem duas partes em lugares diferentes da árvore: o topo antes do
 * conteúdo e a navegação depois dele (mesma ordem da casca de hoje, para o
 * empilhamento com as telas não mudar).
 */
export function useCascaBeta(): EstadoCascaBeta {
  const tamanho = useTamanhoCasca();
  const [criarAberto, setCriarAberto] = useState(false);
  // Só o "há faixa aberta" (não o contexto do player, que muda a cada tick).
  const tocando = useFaixaAberta();
  return {
    tamanho,
    tocando,
    criarAberto,
    abrirCriar: () => setCriarAberto(true),
    fecharCriar: () => setCriarAberto(false),
  };
}

/**
 * Publica os espaços da casca no <html> (--casca-topo/topo-barra/esquerda/baixo) para as
 * telas `fixed` de hoje (Charts, sala da TV) não ficarem por baixo do topo,
 * da fileira do Início ou do trilho/barra lateral. Some ao sair do Beta.
 */
function VariaveisDaCasca(props: Parameters<typeof variaveisDaCasca>[0]) {
  const vars = variaveisDaCasca(props);
  const chave = JSON.stringify(vars);
  useLayoutEffectNoNavegador(() => {
    const raiz = document.documentElement.style;
    for (const [k, v] of Object.entries(vars)) raiz.setProperty(k, v);
    return () => {
      for (const k of Object.keys(vars)) raiz.removeProperty(k);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  return null;
}

/**
 * Casca nova do Beta. `parte="topo"`: TopoBeta e a fileira do Início (fixa,
 * logo abaixo do topo, só nas rotas dela). `parte="baixo"`: NavegacaoBeta, a
 * folha Criar e as boas-vindas ao Beta.
 */
/** Guarda o caminho de cada entrada do histórico (rótulo "‹ …" das páginas empilhadas). */
function RegistroDeRotas() {
  const loc = useLocation();
  const indice = (loc.state as { __TSR_index?: unknown } | undefined)?.__TSR_index;
  useEffect(() => {
    registrarRota(indice, loc.pathname);
  }, [indice, loc.pathname]);
  return null;
}

export function CascaBeta({ parte, estado }: { parte: "topo" | "baixo"; estado: EstadoCascaBeta }) {
  const { pathname } = useLocation();
  const { tamanho, tocando, criarAberto, abrirCriar, fecharCriar } = estado;
  const esquerda = margemEsquerdaDaCasca(tamanho);

  if (parte === "baixo") {
    return (
      <>
        <NavegacaoBeta tamanho={tamanho} tocando={tocando} aoCriar={abrirCriar} />
        <FolhaCriar aberto={criarAberto} aoFechar={fecharCriar} />
        <FolhaBoasVindas />
      </>
    );
  }

  const vendoComo = mostrarVendoComo(isImpersonating());
  return (
    <>
      <RegistroDeRotas />
      <VariaveisDaCasca tamanho={tamanho} vendoComo={vendoComo} comFileira={naFileiraInicio(pathname)} tocando={tocando} />
      <TopoBeta aoCriar={abrirCriar} mostrarCriar={mostrarCriarNoTopo(tamanho)}
        mostrarLogo={mostrarLogoNoTopo(tamanho)}
        esquerda={esquerda}
      />
      {naFileiraInicio(pathname) && (
        <div
          className="fixed right-0 z-[59] flex min-w-0 items-center border-b border-white/[0.06] bg-background/85"
          style={{
            top: alturaTopoBeta(vendoComo),
            left: esquerda,
            height: ALTURA_FILEIRA_INICIO,
            backdropFilter: "blur(28px) saturate(180%)",
          }}
        >
          <div className="w-full min-w-0">
            <FileiraInicio />
          </div>
        </div>
      )}
    </>
  );
}
