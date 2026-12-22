import { Check } from "lucide-react";
import { useTema } from "@/hooks/useTema";
import type { Tema } from "@/lib/tema";
import { Folha } from "./Folha";

const OPCOES: { tema: Tema; titulo: string; apoio: string }[] = [
  // ORIGINAL é o app como sempre foi: o Modo claro é uma ALTERNATIVA que se soma, não um
  // redesenho. Por isso o nome não é "Escuro" (que sugeriria dois modos novos), é "Original".
  { tema: "escuro", titulo: "Original", apoio: "O app como sempre foi" },
  { tema: "claro", titulo: "Claro", apoio: "Fundo claro, texto escuro" },
];

/**
 * Escolha do tema (Original/Claro). Trocar vale na hora e a folha continua aberta (a camada e a entrada
 * no histórico não mudam). Aberta a todo jogador do Beta desde o fim da fase 5 (Task 9).
 */
export function FolhaAparencia({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const { tema, trocar } = useTema();
  return (
    <Folha aberto={aberto} titulo="Aparência" aoFechar={aoFechar} movimento="beta">
      {() => (
        <div role="radiogroup" aria-label="Tema do app" className="min-w-0 overflow-hidden rounded-[18px] divide-y divide-linha">
          {OPCOES.map((o) => (
            <button
              key={o.tema}
              type="button"
              role="radio"
              aria-checked={tema === o.tema}
              onClick={() => trocar(o.tema)}
              className="w-full min-w-0 min-h-11 flex items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-folha-2"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{o.titulo}</span>
                <span className="block truncate text-[12.5px] text-texto-secundario">{o.apoio}</span>
              </span>
              <span
                className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${tema === o.tema ? "border-destaque bg-destaque text-texto-sobre-midia" : "border-linha-controle"}`}
                aria-hidden="true"
              >
                {tema === o.tema && <Check className="size-3" strokeWidth={3.5} />}
              </span>
            </button>
          ))}
        </div>
      )}
    </Folha>
  );
}
