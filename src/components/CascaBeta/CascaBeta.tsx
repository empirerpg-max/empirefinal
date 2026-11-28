import { useState } from "react";
import { useLocation } from "@tanstack/react-router";
import { isImpersonating } from "@/components/LoginScreen";
import { naFileiraInicio } from "@/lib/beta/casca";
import {
  ALTURA_FILEIRA_INICIO,
  alturaTopoBeta,
  margemEsquerdaDaCasca,
  mostrarCriarNoTopo,
  mostrarVendoComo,
} from "@/lib/beta/casca-telas";
import { FileiraInicio } from "./FileiraInicio";
import { FolhaCriar } from "./FolhaCriar";
import { NavegacaoBeta, useTamanhoCasca, type TamanhoCasca } from "./NavegacaoBeta";
import { TopoBeta } from "./TopoBeta";

export type EstadoCascaBeta = {
  tamanho: TamanhoCasca;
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
  return {
    tamanho,
    criarAberto,
    abrirCriar: () => setCriarAberto(true),
    fecharCriar: () => setCriarAberto(false),
  };
}

/**
 * Casca nova do Beta. `parte="topo"`: TopoBeta e a fileira do Início (fixa,
 * logo abaixo do topo, só nas rotas dela). `parte="baixo"`: NavegacaoBeta e a
 * folha Criar.
 */
export function CascaBeta({ parte, estado }: { parte: "topo" | "baixo"; estado: EstadoCascaBeta }) {
  const { pathname } = useLocation();
  const { tamanho, criarAberto, abrirCriar, fecharCriar } = estado;
  const esquerda = margemEsquerdaDaCasca(tamanho);

  if (parte === "baixo") {
    return (
      <>
        <NavegacaoBeta tamanho={tamanho} aoCriar={abrirCriar} />
        <FolhaCriar aberto={criarAberto} aoFechar={fecharCriar} />
      </>
    );
  }

  const vendoComo = mostrarVendoComo(isImpersonating());
  return (
    <>
      <TopoBeta aoCriar={abrirCriar} mostrarCriar={mostrarCriarNoTopo(tamanho)} esquerda={esquerda} />
      {naFileiraInicio(pathname) && (
        <div
          className="fixed right-0 z-[60] flex min-w-0 items-center border-b border-white/[0.06] bg-background/85"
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
