import { useCallback, useLayoutEffect, useSyncExternalStore } from "react";
import { useBeta } from "@/hooks/useBeta";
import { CHAVE_TEMA, aplicarTemaNoDocumento, salvarTema, temaEfetivo, temaSalvo, type Tema } from "@/lib/tema";

// A escolha mora no aparelho (localStorage); vários componentes a leem ao mesmo tempo, então
// o aviso de mudança é um só (módulo) e a leitura é sempre a do aparelho.
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());

function assinar(f: () => void): () => void {
  ouvintes.add(f);
  // Outra aba mudou a escolha: acompanha.
  const noStorage = (e: StorageEvent) => {
    if (e.key === CHAVE_TEMA || e.key === null) f();
  };
  window.addEventListener("storage", noStorage);
  return () => {
    ouvintes.delete(f);
    window.removeEventListener("storage", noStorage);
  };
}

/**
 * O tema do app. `tema` = o que o jogador escolheu; `efetivo` = o que vale agora (fora do Beta é sempre
 * escuro, mesmo com claro escolhido). Mantém as classes do <html>/<body>, a barra do celular e a chave
 * que o script do <head> lê — inclusive quando a versão troca sem recarregar. Zero pedido ao servidor.
 * Montado em UM lugar da raiz (`TemaDoApp`); as folhas só leem/trocam.
 */
export function useTema(): { tema: Tema; efetivo: Tema; trocar: (t: Tema) => void } {
  const { estado } = useBeta();
  const tema = useSyncExternalStore(assinar, temaSalvo, () => "escuro" as Tema);
  const efetivo = temaEfetivo(tema, estado.versao === "beta");
  const trocar = useCallback((t: Tema) => {
    salvarTema(t);
    avisar();
  }, []);
  return { tema, efetivo, trocar };
}

/** Aplica o tema efetivo no documento. Um só na raiz, dentro do `BetaProvider`. */
export function useAplicarTema(): void {
  const { efetivo } = useTema();
  // Antes da pintura: trocar de versão não pisca com o tema da outra.
  useLayoutEffect(() => {
    aplicarTemaNoDocumento(efetivo);
  }, [efetivo]);
}
