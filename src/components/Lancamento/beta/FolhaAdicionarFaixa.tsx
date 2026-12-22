// Folha "Adicionar faixa" do editor (ED-14, Task 19): faixa inédita (título, tipo da faixa, tipo de música, artistas feat,
// áudio por arquivo ou link, letra) ou já publicada sem álbum (`GET /api/gestao/faixas-sem-album`). Envia como o `EditModal`:
// `POST /api/gestao/album/substituir` com `tipoSingle` e `tipoMusica`.
import { useState } from "react";
import { Upload } from "lucide-react";
import { Folha } from "@/components/Beta/Folha";
import { TIPOS_MUSICA_FAIXA, TIPOS_SINGLE_FAIXA, type NovaFaixa } from "@/lib/lancamento/editorLancamento";
import { AREA_EDITOR, BOTAO_PRI, BOTAO_SEC, CAMPO_EDITOR } from "./PecasEditor";
import { FaixaEnvio } from "@/components/Beta/FaixaEnvio";
import type { EditorEstado } from "./useEditorLancamento";

const VAZIA: NovaFaixa = { inedita: true, titulo: "", tipoSingle: "TRACKLIST ALBUM", tipoMusica: "SOLO", participantes: "", mediaUrl: "", letra: "" };

export function FolhaAdicionarFaixa({ e, aberto, aoFechar }: { e: EditorEstado; aberto: boolean; aoFechar: () => void }) {
  const [f, setF] = useState<NovaFaixa>(VAZIA);
  const [audio, setAudio] = useState<File | null>(null);
  const [busca, setBusca] = useState("");
  const mudar = (p: Partial<NovaFaixa>) => setF((a) => ({ ...a, ...p }));
  const achadas = busca.trim() ? e.semAlbum.filter((m) => m.label.toLowerCase().includes(busca.trim().toLowerCase())).slice(0, 20) : [];
  const limpar = () => { setF(VAZIA); setAudio(null); setBusca(""); };

  return (
    <Folha aberto={aberto} titulo="Adicionar faixa" aoFechar={() => { aoFechar(); }} movimento="beta">
      {(fechar) => (
        <div data-folha="adicionar-faixa" className="space-y-3">
          <div className="flex gap-2" role="group" aria-label="Origem da faixa">
            <button type="button" aria-pressed={f.inedita} onClick={() => mudar({ inedita: true, titulo: "" })} className={`${f.inedita ? BOTAO_PRI : BOTAO_SEC} flex-1`}>Música não existente</button>
            <button type="button" aria-pressed={!f.inedita} onClick={() => mudar({ inedita: false, titulo: "" })} className={`${!f.inedita ? BOTAO_PRI : BOTAO_SEC} flex-1`}>Música existente</button>
          </div>
          {f.inedita ? (
            <>
              <input type="text" aria-label="Título da faixa" value={f.titulo} onChange={(ev) => mudar({ titulo: ev.target.value })} placeholder="Título da faixa" className={CAMPO_EDITOR} />
              <div className="grid grid-cols-2 gap-2">
                <select aria-label="Tipo da faixa" value={f.tipoSingle} onChange={(ev) => mudar({ tipoSingle: ev.target.value })} className={CAMPO_EDITOR}>
                  {TIPOS_SINGLE_FAIXA.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <select aria-label="Tipo de música" value={f.tipoMusica} onChange={(ev) => mudar({ tipoMusica: ev.target.value })} className={CAMPO_EDITOR}>
                  {TIPOS_MUSICA_FAIXA.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              {f.tipoMusica !== "SOLO" && <input type="text" aria-label="Artistas (feat/parceria)" value={f.participantes} onChange={(ev) => mudar({ participantes: ev.target.value })} placeholder="Artistas (feat/parceria), separados por vírgula" className={CAMPO_EDITOR} />}
              <label className={`${BOTAO_SEC} w-full cursor-pointer`}>
                <Upload aria-hidden="true" className="size-4 shrink-0" />
                <span className="truncate">{audio ? audio.name : "Fazer upload do áudio"}</span>
                <input type="file" accept="audio/*" data-campo="audio-faixa" aria-label="Arquivo de áudio da nova faixa" className="sr-only" onChange={(ev) => { const a = ev.target.files?.[0]; if (a) { setAudio(a); mudar({ mediaUrl: "" }); } }} />
              </label>
              <p className="text-center text-[12px] text-texto-secundario">ou</p>
              <input type="text" aria-label="Link do áudio" value={f.mediaUrl} onChange={(ev) => { mudar({ mediaUrl: ev.target.value }); if (ev.target.value) setAudio(null); }} placeholder="Link do Drive ou YouTube (áudio)" className={CAMPO_EDITOR} />
              <textarea rows={4} aria-label="Letra da faixa nova" value={f.letra} onChange={(ev) => mudar({ letra: ev.target.value })} placeholder="Letra da faixa (opcional)" className={AREA_EDITOR} />
            </>
          ) : f.titulo ? (
            <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl bg-folha-2 px-3 py-2">
              <span className="min-w-0 break-words text-[14px] font-bold [overflow-wrap:anywhere]">{f.titulo}</span>
              <button type="button" onClick={() => mudar({ titulo: "" })} className={BOTAO_SEC}>Trocar</button>
            </div>
          ) : (
            <>
              <input type="text" aria-label="Buscar faixa publicada" value={busca} onChange={(ev) => setBusca(ev.target.value)} placeholder="Busque uma faixa já publicada, sem álbum..." className={CAMPO_EDITOR} />
              {achadas.length > 0 && (
                <ul className="max-h-48 overflow-y-auto rounded-xl bg-folha-2">
                  {achadas.map((m) => (
                    <li key={m.label}>
                      <button type="button" onClick={() => { mudar({ titulo: m.label }); setBusca(""); }} className="min-h-11 w-full break-words px-3 py-2 text-left text-[14px] [overflow-wrap:anywhere]">{m.label}</button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          {e.erro && <p role="alert" className="break-words rounded-xl bg-destructive/10 px-3 py-2 text-[13px] font-bold text-destructive [overflow-wrap:anywhere]">{e.erro}</p>}
          <FaixaEnvio envio={e.envio} />
          <button
            type="button"
            disabled={e.salvando}
            onClick={async () => {
              if (await e.adicionarFaixa(f, audio)) { limpar(); fechar(); }
            }}
            className={`${BOTAO_PRI} w-full`}
          >
            <span className="truncate">{e.enviandoAudioFaixa ? "Enviando áudio..." : e.salvando ? "Adicionando..." : "Adicionar faixa"}</span>
          </button>
        </div>
      )}
    </Folha>
  );
}
