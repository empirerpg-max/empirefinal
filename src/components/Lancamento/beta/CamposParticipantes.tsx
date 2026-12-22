// Os campos de "artista participante" (feat) das telas de lançamento do Beta: um por participante,
// "tirar" e "Adicionar participante". Fica ao lado de `PecasEditor.tsx` e não dentro dele porque
// aquele é só aparência, sem rede, e o campo daqui lê a lista de artistas.
//
// Nasceu do bloco de `Gestao/beta/TelaNovaMusica.tsx`, que AINDA TEM a própria cópia: correção
// feita aqui precisa ser feita lá também até ela passar a usar esta peça.
import { useEffect, useRef } from "react";
import { Plus, Trash2 } from "lucide-react";
import { ArtistaParticipanteInput } from "@/components/EmpirePlay/ArtistaParticipanteInput";
import { BOTAO_SEC, CAMPO_EDITOR } from "./PecasEditor";

/**
 * Um campo de participante. `ArtistaParticipanteInput` (da tela de hoje, importado sem
 * alteração) não aceita `aria-label`; o nome acessível entra direto no <input> dele.
 */
function CampoParticipante({ numero, valor, extras, aoMudar }: { numero: number; valor: string; extras: string[]; aoMudar: (v: string) => void }) {
  const raiz = useRef<HTMLDivElement>(null);
  const nome = `Artista participante #${numero}`;
  useEffect(() => {
    raiz.current?.querySelector("input")?.setAttribute("aria-label", nome);
  });
  return (
    <div ref={raiz} className="min-w-0 flex-1">
      <ArtistaParticipanteInput value={valor} onChange={aoMudar} placeholder={nome} extras={extras} className={CAMPO_EDITOR} />
    </div>
  );
}

export function CamposParticipantes({ valores, extras, maximo, trocar, adicionar, tirar }: {
  valores: string[];
  /** Nomes a mais para sugerir, além da lista geral de artistas. */
  extras: string[];
  maximo: number;
  trocar: (i: number, v: string) => void;
  adicionar: () => void;
  tirar: (i: number) => void;
}) {
  return (
    <div className="mx-4 min-w-0 space-y-3">
      {valores.map((p, i) => (
        <div key={i} className="flex min-w-0 items-center gap-2">
          {/* O artista 1 é o responsável: os participantes começam no 2. */}
          <CampoParticipante numero={i + 2} valor={p} extras={extras} aoMudar={(v) => trocar(i, v)} />
          {valores.length > 1 && (
            <button
              type="button"
              aria-label={`Remover artista participante #${i + 2}`}
              onClick={() => tirar(i)}
              className="grid size-11 shrink-0 place-items-center rounded-xl bg-superficie-2 text-texto-perigo"
            >
              <Trash2 className="size-4 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      ))}
      {valores.length < maximo && (
        <button type="button" onClick={adicionar} className={`${BOTAO_SEC} max-w-full`}>
          <Plus className="size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 truncate">Adicionar participante</span>
        </button>
      )}
    </div>
  );
}
