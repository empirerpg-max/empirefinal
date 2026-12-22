// Editor de lançamento, bloco "Encarte" (só álbum, Task 19): miniaturas com ◀ ▶ (e arrastar no computador), remover e
// "Adicionar imagens" (ED-10). Nada grava na hora: a ordem, as remoções e as imagens novas vão no campo `encarte` do
// `PUT /api/editar` ao tocar em "Salvar alterações" (as novas sobem antes, na pasta "album", como no `EditModal`).
import { useState } from "react";
import { Plus } from "lucide-react";
import { SmartImg } from "@/components/SmartImg";
import { moverEncarte, removerDoEncarte } from "@/lib/lancamento/editorLancamento";
import { BOTAO_PERIGO, BOTAO_SEC, BOTAO_SETA, Secao } from "./PecasEditor";
import type { EditorEstado } from "./useEditorLancamento";

export function EditorEncarte({ e }: { e: EditorEstado }) {
  const [arrastando, setArrastando] = useState<number | null>(null);
  const { encarte } = e;
  return (
    <Secao
      titulo="Encarte"
      inv="ED-10"
      acao={
        <label className={`${BOTAO_SEC} cursor-pointer`}>
          <Plus aria-hidden="true" className="size-4 shrink-0" />
          <span className="truncate">Adicionar imagens</span>
          <input type="file" accept="image/*" multiple data-campo="encarte" aria-label="Adicionar imagens ao encarte" className="sr-only" onChange={(ev) => ev.target.files && e.setEncarteNovos(Array.from(ev.target.files))} />
        </label>
      }
    >
      {encarte.length === 0 ? (
        <p className="mx-4 py-2 text-[13px] italic text-texto-secundario">Este álbum ainda não tem imagens no encarte.</p>
      ) : (
        <ul className="flex min-w-0 gap-3 overflow-x-auto px-4 pb-2">
          {encarte.map((url, i) => (
            <li
              key={`${url}-${i}`}
              data-encarte={i}
              draggable
              onDragStart={() => setArrastando(i)}
              onDragOver={(ev) => ev.preventDefault()}
              onDrop={(ev) => {
                ev.preventDefault();
                if (arrastando === null || arrastando === i) return setArrastando(null);
                const de = arrastando;
                e.setEncarte((prev) => { const prox = [...prev]; const [m] = prox.splice(de, 1); prox.splice(i, 0, m); return prox; });
                setArrastando(null);
              }}
              onDragEnd={() => setArrastando(null)}
              className={`w-[132px] shrink-0 ${arrastando === i ? "opacity-50" : ""}`}
            >
              <span className="block size-[132px] overflow-hidden rounded-xl bg-superficie-2">
                <SmartImg src={url} size={300} wide alt={`Encarte ${i + 1}`} className="size-full object-cover" fallback={<span className="grid size-full place-items-center px-1 text-center text-[11px] text-texto-secundario">Não foi possível carregar</span>} />
              </span>
              <div className="mt-1.5 flex items-center gap-1.5">
                <button type="button" aria-label={`Mover imagem ${i + 1} para trás`} disabled={i === 0} onClick={() => e.setEncarte((p) => moverEncarte(p, i, -1))} className={BOTAO_SETA}>◀</button>
                <button type="button" aria-label={`Mover imagem ${i + 1} para frente`} disabled={i === encarte.length - 1} onClick={() => e.setEncarte((p) => moverEncarte(p, i, 1))} className={BOTAO_SETA}>▶</button>
              </div>
              <button type="button" aria-label={`Remover imagem ${i + 1} do encarte`} title="Remover essa imagem do encarte" onClick={() => e.setEncarte((p) => removerDoEncarte(p, i))} className={`${BOTAO_PERIGO} mt-1.5 w-full`}>
                <span className="truncate">Remover</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {e.encarteNovos.length > 0 && (
        <p className="mx-4 mt-1 text-[12px] text-destaque">{e.encarteNovos.length} imagem(ns) nova(s) selecionada(s) — soma às de cima ao salvar.</p>
      )}
    </Secao>
  );
}
