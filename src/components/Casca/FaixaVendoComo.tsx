import { useEffect, useState } from "react";
import { Eye } from "lucide-react";
import { motion } from "motion/react";
import { useMovimento } from "@/hooks/useMovimento";
import { entradaFaixa } from "@/lib/movimento";
import { useBeta } from "@/hooks/useBeta";
import { EVENTO_VENDO_COMO, mostrarVendoComo } from "@/lib/casca/abas";
import { toast } from "sonner";
import { getStoredLogin, isImpersonating, stopImpersonating } from "@/components/LoginScreen";

/**
 * Faixa "Vendo como @usuario" (6.18): fixa logo abaixo do topo do Beta, em todas
 * as telas, enquanto o admin está vendo o app como outro jogador. A altura
 * (32 px) já entra no --casca-topo pela raiz (varsDaCasca).
 */
export function FaixaVendoComo() {
  const { estado } = useBeta();
  const { reduzir } = useMovimento();
  // Faixa de largura total: desfoque + opacidade, sem escala (6.23).
  const entrada = entradaFaixa(reduzir);
  // localStorage só no navegador: lido depois de montar (o servidor não tem).
  const [vendo, setVendo] = useState<{ ativo: boolean; usuario: string }>({ ativo: false, usuario: "" });
  useEffect(() => {
    setVendo({ ativo: isImpersonating(), usuario: getStoredLogin()?.usuario ?? "" });
  }, []);

  const mostrar = mostrarVendoComo({ versao: estado.versao, impersonando: vendo.ativo });
  // Portais (ex.: busca rápida) ficam fora do contêiner raiz: a classe no <html>
  // desce o --casca-tela-topo deles para baixo da faixa (src/styles.css).
  useEffect(() => {
    if (!mostrar) return;
    document.documentElement.classList.add("casca-vendo-como");
    return () => document.documentElement.classList.remove("casca-vendo-como");
  }, [mostrar]);

  if (!mostrar) return null;

  const voltar = () => {
    // Mesmo efeito do "Voltar a ser admin" de /perfil (handleVoltarAdmin).
    if (stopImpersonating()) {
      window.location.reload();
      return;
    }
    // Cópia do login de admin ilegível: ela já foi apagada; a faixa some e o
    // jogador sabe o que fazer (sair e entrar de novo com a conta de admin).
    setVendo({ ativo: false, usuario: "" });
    window.dispatchEvent(new CustomEvent(EVENTO_VENDO_COMO));
    toast.error("Não foi possível voltar a ser admin. Saia e entre de novo.");
  };

  return (
    // Entra desfocada (spec 6.23), sem escala; só existe no Beta.
    <motion.div
      initial={entrada.initial as any}
      animate={entrada.animate as any}
      role="status"
      className="fixed right-0 z-[61] flex h-8 items-center gap-2 border-b border-linha-ambar-500-30 bg-fundo-neutro-950 px-3 text-xs text-texto-ambar-300"
      style={{ top: "calc(3.5rem + env(safe-area-inset-top))", left: "var(--casca-esquerda)" }}
    >
      <Eye className="size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">
        Vendo como <span className="font-semibold">@{vendo.usuario || "jogador"}</span>
      </span>
      {/* Alvo de 44 px: sobra 6 px para cima (parte vazia do fim do topo, por isso
          a faixa fica acima dele) e 6 px para baixo da faixa de 32 px. */}
      <button
        type="button"
        onClick={voltar}
        className="relative flex h-11 min-w-0 shrink-0 items-center px-2 font-semibold text-texto-ambar-200 underline-offset-2 hover:underline"
      >
        <span className="truncate">Voltar a ser admin</span>
      </button>
    </motion.div>
  );
}
