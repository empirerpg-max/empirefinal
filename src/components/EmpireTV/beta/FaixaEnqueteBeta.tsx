import { useEffect, useState } from "react";
import type { EnqueteTV } from "@/lib/api";
import { EnqueteCartao } from "@/components/EmpireTV/EnquetesPanel";

// Mesma chave da faixa da versão anterior (EnqueteFaixa): recolher/expandir
// fica lembrado por enquete no aparelho nas duas versões.
const CHAVE = (id: string) => `tvEnqFaixa:${id}`;

function lerExpandida(id: string): boolean {
  try {
    return window.localStorage.getItem(CHAVE(id)) === "1";
  } catch {
    return false;
  }
}

function gravarExpandida(id: string, v: boolean) {
  try {
    window.localStorage.setItem(CHAVE(id), v ? "1" : "0");
  } catch {
    /* sem armazenamento: só não lembra */
  }
}

/**
 * Faixa da enquete aberta fixada no topo do chat do Beta (protótipo `.tvPin`,
 * `.tvPinBar`, `.tvPinT`, `.pinChev`, `.tvPinBody`): barra roxa, "📊 Enquete
 * aberta" em destaque com a pergunta embaixo, "Votar"/"Recolher" e a seta que
 * gira; expandida, o cartão para votar ali. Fica fora da lista rolável.
 * A versão anterior segue com a `EnqueteFaixa` dela.
 */
export function FaixaEnqueteBeta({
  enquete,
  programaId,
  isAdmin,
  onMudou,
  onExpandidaChange,
}: {
  enquete: EnqueteTV;
  programaId: string;
  isAdmin: boolean;
  onMudou: () => Promise<void>;
  onExpandidaChange: (expandida: boolean) => void;
}) {
  const [expandida, setExpandida] = useState(() => lerExpandida(enquete.id));
  useEffect(() => {
    setExpandida(lerExpandida(enquete.id));
  }, [enquete.id]);
  useEffect(() => {
    onExpandidaChange(expandida);
  }, [expandida, onExpandidaChange]);
  useEffect(() => () => onExpandidaChange(false), [onExpandidaChange]);

  const alternar = () => {
    setExpandida((v) => {
      gravarExpandida(enquete.id, !v);
      return !v;
    });
  };

  return (
    <div
      className="min-w-0 shrink-0 border-b border-linha bg-background/[0.82] backdrop-blur"
      data-enquete-faixa={enquete.id}
    >
      <button
        type="button"
        onClick={alternar}
        aria-expanded={expandida}
        className="flex min-h-11 w-full min-w-0 items-center gap-2.5 px-3 py-1.5 text-left"
      >
        <span
          className="w-[3px] shrink-0 self-stretch rounded-[2px] bg-destaque"
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1">
          <b className="block truncate text-[12.5px] text-destaque">📊 Enquete aberta</b>
          <span className="block truncate text-[12.5px] text-texto-secundario">
            {enquete.pergunta}
          </span>
        </span>
        <span className="shrink-0 text-[12.5px] font-extrabold text-destaque">
          {expandida ? "Recolher" : "Votar"}
        </span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`size-4 shrink-0 text-texto-secundario transition-transform ${expandida ? "-rotate-90" : "rotate-90"}`}
        >
          <path d="m9 6 6 6-6 6" />
        </svg>
      </button>
      {expandida && (
        <div className="max-h-[42vh] overflow-auto px-3 pb-2.5">
          <EnqueteCartao
            enquete={enquete}
            programaId={programaId}
            isAdmin={isAdmin}
            onMudou={onMudou}
            embutido
          />
        </div>
      )}
    </div>
  );
}
