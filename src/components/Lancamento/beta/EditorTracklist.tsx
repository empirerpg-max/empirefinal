// Editor de lançamento, bloco "Tracklist" (só álbum, Task 19): faixas do álbum com posição editável e ▲▼ (gravam em
// `POST /api/gestao/album-faixas/reordenar`, ED-11), "Publicar" da faixa pendente (ED-12, folha de Meus lançamentos), letra de
// cada faixa (`POST /api/gestao/faixa-letra`) e Estúdio de Sincronização (ED-13), e "＋ Adicionar faixa" (ED-14).
import { useState } from "react";
import { Loader2, Mic2, Plus, Rocket, FileText } from "lucide-react";
import { Folha } from "@/components/Beta/Folha";
import { cabecalhoDeDisco, podeSincronizar, type FaixaDoAlbum } from "@/lib/lancamento/editorLancamento";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { AREA_EDITOR, BOTAO_PRI, BOTAO_SEC, BOTAO_SETA, Mensagem, Secao } from "./PecasEditor";
import { FolhaAdicionarFaixa } from "./FolhaAdicionarFaixa";
import type { EditorEstado } from "./useEditorLancamento";

export function EditorTracklist({ e, aoPublicar, aoSincronizar }: { e: EditorEstado; aoPublicar: (f: FaixaDoAlbum) => void; aoSincronizar: (f: FaixaDoAlbum) => void }) {
  const [letraDe, setLetraDe] = useState<FaixaDoAlbum | null>(null);
  const [texto, setTexto] = useState("");
  const [gravando, setGravando] = useState(false);
  const [adicionando, setAdicionando] = useState(false);
  const { faixas } = e;

  return (
    <Secao titulo="Tracklist" inv="ED-11" acao={faixas.length > 1 ? <span className="shrink-0 text-[12px] text-texto-secundario">Use ▲▼ ou digite a posição</span> : undefined}>
      {e.erroOrdem && <Mensagem tipo="erro">{e.erroOrdem}</Mensagem>}
      {e.carregandoFaixas ? (
        <p className="mx-4 flex items-center gap-2 py-3 text-[13px] text-texto-secundario"><Loader2 aria-hidden="true" className="size-4 shrink-0 animate-spin" />Carregando faixas...</p>
      ) : faixas.length === 0 ? (
        <p className="mx-4 py-3 text-[13px] italic text-texto-secundario">Nenhuma faixa vinculada a este álbum ainda.</p>
      ) : (
        <ul className="mx-4 min-w-0 space-y-2">
          {faixas.map((f, idx) => {
            const disco = cabecalhoDeDisco(faixas, idx);
            return (
              <li key={f.musicaRowIndex} data-faixa={f.musicaRowIndex} className="min-w-0">
                {disco !== null && <p className="mb-1 mt-3 text-[12px] font-black uppercase tracking-wider text-destaque">Disco {disco}</p>}
                <div className="min-w-0 rounded-2xl bg-superficie-1 p-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={faixas.length}
                      defaultValue={f.ordem}
                      key={`ordem-${f.musicaRowIndex}-${f.ordem}`}
                      disabled={e.gravandoOrdem}
                      aria-label={`Posição de ${f.titulo} na tracklist`}
                      title="Editar posição na tracklist"
                      onBlur={(ev) => void e.irParaPosicao(idx, ev.target.value)}
                      onKeyDown={(ev) => ev.key === "Enter" && (ev.target as HTMLInputElement).blur()}
                      className="h-11 w-12 shrink-0 rounded-xl bg-folha-2 text-center font-mono text-[13px] outline-none focus:ring-2 focus:ring-destaque/60 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    />
                    <span className="min-w-0 flex-1">
                      <b className="block break-words text-[14px] font-bold leading-snug [overflow-wrap:anywhere]">{f.titulo}</b>
                      <small className="block text-[12px] text-texto-secundario">{f.pendente ? "Pendente · sem tópico" : "Publicada"}</small>
                    </span>
                    <button type="button" aria-label={`Subir ${f.titulo}`} disabled={idx === 0 || e.gravandoOrdem} onClick={() => void e.mover(idx, -1)} className={BOTAO_SETA}>▲</button>
                    <button type="button" aria-label={`Descer ${f.titulo}`} disabled={idx === faixas.length - 1 || e.gravandoOrdem} onClick={() => void e.mover(idx, 1)} className={BOTAO_SETA}>▼</button>
                  </div>
                  <div className="mt-2 flex min-w-0 flex-wrap gap-2">
                    {f.pendente && (
                      <button type="button" data-inv="ED-12" aria-label={`Publicar ${f.titulo}`} onClick={() => aoPublicar(f)} className={`${BOTAO_PRI} bg-destaque`}>
                        <Rocket aria-hidden="true" className="size-4 shrink-0" />
                        <span className="truncate">Publicar</span>
                      </button>
                    )}
                    <button type="button" data-inv="ED-13" aria-label={`${f.letra ? "Editar letra" : "Inserir letra"} de ${f.titulo}`} onClick={() => { setLetraDe(f); setTexto(f.letra || ""); }} className={BOTAO_SEC}>
                      <FileText aria-hidden="true" className="size-4 shrink-0" />
                      <span className="truncate">{f.letra ? "Editar letra" : "Inserir letra"}</span>
                    </button>
                    {podeSincronizar(f.audioUrl, f.letra) && (
                      <button type="button" aria-label={`Sincronizar letra de ${f.titulo}`} title="Estúdio de Sincronização — funciona mesmo sem tópico publicado" onClick={() => aoSincronizar(f)} className={BOTAO_SEC}>
                        <Mic2 aria-hidden="true" className="size-4 shrink-0" />
                        <span className="truncate">Sincronizar</span>
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div data-inv="ED-14" className="mx-4 mt-3">
        <button type="button" onClick={() => { e.setErro(null); setAdicionando(true); }} className={`${BOTAO_SEC} w-full ${CLASSE_TOQUE}`}>
          <Plus aria-hidden="true" className="size-4 shrink-0" />
          <span className="truncate">Adicionar faixa</span>
        </button>
      </div>

      <Folha aberto={!!letraDe} titulo={letraDe ? `Letra · ${letraDe.titulo}` : "Letra"} aoFechar={() => setLetraDe(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="letra-faixa" className="space-y-3">
            <textarea rows={8} autoFocus aria-label="Texto da letra da faixa" value={texto} onChange={(ev) => setTexto(ev.target.value)} placeholder="Cole ou digite a letra completa..." className={AREA_EDITOR} />
            <button
              type="button"
              disabled={gravando}
              onClick={async () => {
                if (!letraDe) return;
                setGravando(true);
                const ok = await e.salvarLetraDaFaixa(letraDe, texto);
                setGravando(false);
                if (ok) fechar();
              }}
              className={`${BOTAO_PRI} w-full`}
            >
              <span className="truncate">{gravando ? "Salvando..." : "Salvar letra"}</span>
            </button>
          </div>
        )}
      </Folha>
      <FolhaAdicionarFaixa e={e} aberto={adicionando} aoFechar={() => setAdicionando(false)} />
    </Secao>
  );
}
