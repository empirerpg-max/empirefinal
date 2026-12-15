import { Heart } from "lucide-react";
import { useBiblioteca, type EntradaBiblioteca } from "@/hooks/useBiblioteca";
import { useBeta } from "@/hooks/useBeta";
import { haptic } from "@/lib/telegram";
import { CLASSE_TOQUE } from "@/lib/movimento";

/**
 * ♡ "Salvar na Biblioteca" (P2): alvo de 44 px, `aria-pressed`, rótulo que diz a ação. Guarda no D1 pela sessão
 * (`useBiblioteca`), com resposta na hora. Não propaga o toque (fica dentro de cartões e linhas clicáveis).
 */
export function BotaoSalvar({ item, className = "", sobreCapa = false }: { item: EntradaBiblioteca; className?: string; sobreCapa?: boolean }) {
  const { salvo, alternar } = useBiblioteca();
  const ativo = salvo(item.tipo, item.ref);
  return (
    <button
      type="button"
      aria-pressed={ativo}
      aria-label={ativo ? "Remover da Biblioteca" : "Salvar na Biblioteca"}
      data-salvo={ativo ? "1" : "0"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        haptic.selection();
        void alternar(item);
      }}
      className={`grid size-11 shrink-0 place-items-center rounded-full ${sobreCapa ? "bg-veu-45 text-texto-sobre-midia backdrop-blur-sm" : "text-texto-secundario hover:text-foreground"} ${ativo ? "!text-queda" : ""} ${CLASSE_TOQUE} ${className}`}
    >
      <Heart aria-hidden="true" className={`size-5 shrink-0 ${ativo ? "fill-current" : ""}`} />
    </button>
  );
}

/** Só aparece no Beta (as telas de hoje, que a versão anterior usa, não mudam nem um byte). */
export function SalvarSoNoBeta({ item, className }: { item: EntradaBiblioteca; className?: string }) {
  const beta = useBeta().estado.versao === "beta";
  return beta ? <BotaoSalvar item={item} className={className} /> : null;
}
