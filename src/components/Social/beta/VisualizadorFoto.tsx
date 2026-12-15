// Foto inteira (sem o corte do card), por cima do feed. Camada com entrada própria no histórico.
import { X } from "lucide-react";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";

export function VisualizadorFoto({ url, aoFechar }: { url: string; aoFechar: () => void }) {
  const { fechar } = useHistoryOverlay(true, aoFechar);
  return (
    <div
      role="dialog"
      aria-label="Foto"
      data-peca-social="foto"
      className="fixed inset-0 z-[200] flex items-center justify-center bg-veu-90 p-4"
      onClick={() => fechar()}
    >
      <button
        type="button"
        onClick={() => fechar()}
        aria-label="Fechar"
        style={{ top: "min(calc(env(safe-area-inset-top) + 14px), 10vh)" }}
        className="absolute right-4 grid size-11 place-items-center rounded-full bg-superficie-3 text-texto-principal active:scale-90"
      >
        <X aria-hidden="true" className="size-5" />
      </button>
      <img src={url} alt="" referrerPolicy="no-referrer" className="max-h-full max-w-full rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />
    </div>
  );
}
