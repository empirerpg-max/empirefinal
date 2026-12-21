// Editor de vídeo: trocar o arquivo do clipe e a música vinculada (os dois só gravam em "Salvar alterações",
// por `PUT /api/editar/video`). Nasceu do clipe publicado em AVI, que não tocava e não havia como substituir.
import { useEffect, useState } from "react";
import { Clapperboard, FileVideo } from "lucide-react";
import { Folha } from "@/components/Beta/Folha";
import { LoadErrorState } from "@/components/LoadErrorState";
import { TEXTO_FORMATOS_VIDEO } from "@/lib/formatoVideo";
import { alternarMusica, limiteMusicasDoVideo } from "@/lib/lancamento/editorVideo";
import { BOTAO_PRI, BOTAO_SEC, CAMPO_EDITOR, LinhaCampo } from "./PecasEditor";
import type { EditorEstado } from "./useEditorLancamento";

/** Botão "Trocar vídeo" e a folha dele (link ou arquivo). */
export function TrocarVideo({ e }: { e: EditorEstado }) {
  const [aberta, setAberta] = useState(false);
  return (
    <>
      <button type="button" data-acao="trocar-video" onClick={() => setAberta(true)} className={BOTAO_SEC}>
        <Clapperboard aria-hidden="true" className="size-4 shrink-0" />
        <span className="truncate">Trocar vídeo</span>
      </button>
      <Folha aberto={aberta} titulo="Trocar vídeo" aoFechar={() => setAberta(false)} movimento="beta">
        {(fechar) => (
          <div data-folha="trocar-video" className="space-y-3">
            <label className="block space-y-1">
              <span className="text-[12px] font-bold text-texto-secundario">Link do vídeo (YouTube ou Google Drive)</span>
              <input type="text" value={e.videoLink} disabled={!!e.videoArquivo} onChange={(ev) => e.setVideoLink(ev.target.value)} placeholder="Cole o link ou selecione abaixo" className={CAMPO_EDITOR} />
            </label>
            <label className={`${BOTAO_SEC} w-full cursor-pointer`}>
              <FileVideo aria-hidden="true" className="size-4 shrink-0" />
              <span className="truncate">{e.videoArquivo ? "Escolher outro arquivo" : "Selecionar o arquivo de vídeo"}</span>
              <input
                type="file"
                accept="video/*"
                data-campo="video"
                aria-label="Escolher o novo arquivo de vídeo"
                className="sr-only"
                onChange={(ev) => {
                  const f = ev.target.files?.[0];
                  ev.target.value = "";
                  if (f) void e.escolherVideo(f);
                }}
              />
            </label>
            {e.videoArquivo && <p className="break-words text-[13px] font-bold text-foreground [overflow-wrap:anywhere]">Novo vídeo: {e.videoArquivo.name}</p>}
            {e.erroVideo && <p role="alert" data-erro="formato-video" className="break-words text-[13px] font-bold text-texto-perigo">{e.erroVideo}</p>}
            <p className="break-words text-[12px] text-texto-secundario">Formatos: {TEXTO_FORMATOS_VIDEO}. Comentários e curtidas continuam. O vídeo só é trocado ao tocar em “Salvar alterações”.</p>
            <button type="button" onClick={() => fechar()} className={`${BOTAO_PRI} w-full`}>Pronto</button>
          </div>
        )}
      </Folha>
    </>
  );
}

type Musica = { id: string; nome: string };

/** Linha "Música vinculada" e a folha para trocá-la, com as músicas do artista (inclusive "Material antigo"). */
export function MusicaVinculada({ e }: { e: EditorEstado }) {
  const [aberta, setAberta] = useState(false);
  const [busca, setBusca] = useState("");
  const [lista, setLista] = useState<Musica[] | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const limite = limiteMusicasDoVideo(e.item.fields?.tipoVideo);
  const rotulo = limite === 1 ? "Música vinculada" : "Músicas vinculadas";

  useEffect(() => {
    if (!aberta) return;
    let vivo = true;
    setFalhou(false);
    fetch(`/api/empire-play/musicas?pendentes=1&artist=${encodeURIComponent(e.artista)}`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => {
        if (!Array.isArray(d?.data)) throw new Error("resposta sem lista");
        if (vivo) setLista(d.data.map((m: { id: string; title: string; artist: string }) => ({ id: m.id, nome: `${m.artist} - ${m.title}` })));
      })
      .catch(() => { if (vivo) setFalhou(true); });
    return () => { vivo = false; };
  }, [aberta, tentativa, e.artista]);

  const q = busca.trim().toLowerCase();
  const achadas = (lista ?? []).filter((m) => !q || m.nome.toLowerCase().includes(q));
  return (
    <>
      <LinhaCampo
        rotulo={rotulo}
        valor={e.videoMusicas.join("; ") || "Nenhuma"}
        acao={
          <button type="button" aria-label="Editar música vinculada" onClick={() => setAberta(true)} className={BOTAO_SEC}>
            <span className="truncate">Editar</span>
          </button>
        }
      />
      <Folha aberto={aberta} titulo={rotulo} aoFechar={() => { setAberta(false); setBusca(""); }} movimento="beta">
        {(fechar) => (
          <div data-folha="musica-vinculada" className="space-y-3">
            <input type="text" aria-label="Buscar música" value={busca} onChange={(ev) => setBusca(ev.target.value)} placeholder="Busque pelo título..." className={CAMPO_EDITOR} />
            {limite > 1 && <p className="px-1 text-[12px] text-texto-secundario">{e.videoMusicas.length} de {limite} escolhidas</p>}
            {falhou ? (
              <LoadErrorState compacto onRetry={() => setTentativa((n) => n + 1)} />
            ) : !lista ? (
              <p className="px-1 text-[13px] text-texto-secundario">Carregando…</p>
            ) : achadas.length === 0 ? (
              <p className="px-1 text-[13px] italic text-texto-secundario">Nenhuma música encontrada.</p>
            ) : (
              <div className="max-h-[45dvh] space-y-2 overflow-y-auto">
                {achadas.map((m) => {
                  const escolhida = e.videoMusicas.includes(m.nome);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      data-musica={m.id}
                      aria-pressed={escolhida}
                      onClick={() => e.setVideoMusicas(alternarMusica(e.videoMusicas, m.nome, limite))}
                      className={`flex min-h-11 w-full min-w-0 items-center justify-between gap-3 rounded-xl px-4 py-2 text-left text-[14px] ${escolhida ? "bg-destaque text-background" : "bg-folha-2 text-foreground"}`}
                    >
                      <span className="min-w-0 break-words [overflow-wrap:anywhere]">{m.nome}</span>
                      {escolhida && <span className="shrink-0 text-[12px] font-bold">Escolhida</span>}
                    </button>
                  );
                })}
              </div>
            )}
            <button type="button" onClick={() => fechar()} className={`${BOTAO_PRI} w-full`}>Pronto</button>
          </div>
        )}
      </Folha>
    </>
  );
}
