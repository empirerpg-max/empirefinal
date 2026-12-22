// Editor de lançamento, bloco "capa e mídia" (Task 19): a capa (música/álbum) ou a thumb (vídeo) com "Trocar capa" e, na
// música, "Trocar mídia" (o áudio por link ou arquivo). Mesmos campos do `EditModal`: `capaBase64`/`capaMimeType` (ED-3) e
// `audioUrl` (ED-5), gravados em "Salvar alterações". A thumb do vídeo passa pelo recorte 16:9 de hoje.
import { useState } from "react";
import { Music, Upload } from "lucide-react";
import { Folha } from "@/components/Beta/Folha";
import { CapaQuadrada } from "@/components/Catalogo/beta/pecas";
import { TrocarVideo } from "./EditorVideoMidia";
import { BOTAO_PRI, BOTAO_SEC, CAMPO_EDITOR } from "./PecasEditor";
import type { EditorEstado } from "./useEditorLancamento";

export function EditorCapaMidia({ e }: { e: EditorEstado }) {
  const [midiaAberta, setMidiaAberta] = useState(false);
  const video = e.categoria === "videos";
  const temAudio = !!e.item.fields?.audioUrl;
  const previaLocal = e.capaPrevia?.startsWith("blob:");
  return (
    <section aria-label="Capa e mídia" className="flex min-w-0 items-center gap-4 px-4 py-4">
      <span data-inv="ED-3" className="shrink-0">
        {previaLocal ? (
          <img src={e.capaPrevia!} alt="Nova capa escolhida" className="size-[88px] rounded-xl object-cover" />
        ) : (
          <CapaQuadrada capa={e.capaPrevia} titulo={e.item.titulo} className="size-[88px] rounded-xl" tamanho={300} />
        )}
      </span>
      <div className="grid min-w-0 flex-1 gap-2">
        <label className={`${BOTAO_SEC} cursor-pointer`}>
          <Upload aria-hidden="true" className="size-4 shrink-0" />
          <span className="truncate">{video ? "Trocar thumb" : "Trocar capa"}</span>
          <input
            type="file"
            accept="image/*"
            aria-label={video ? "Escolher nova imagem da thumb" : "Escolher nova imagem da capa"}
            data-campo="capa"
            className="sr-only"
            onChange={(ev) => {
              const f = ev.target.files?.[0];
              ev.target.value = "";
              if (f) void e.escolherCapa(f);
            }}
          />
        </label>
        {e.categoria === "musicas" && (
          <button type="button" data-inv="ED-5" onClick={() => setMidiaAberta(true)} className={BOTAO_SEC}>
            <Music aria-hidden="true" className="size-4 shrink-0" />
            <span className="truncate">{temAudio ? "Trocar mídia" : "Inserir mídia"}</span>
          </button>
        )}
        {video && e.topicId && <TrocarVideo e={e} />}
        <p className="break-words text-[12px] text-texto-secundario [overflow-wrap:anywhere]">
          {e.videoArquivo ? `Novo vídeo: ${e.videoArquivo.name}. ` : ""}{e.capaArquivo ? `Nova imagem: ${e.capaArquivo.name}. ` : ""}A imagem antiga será removida do Drive e substituída pela nova.
        </p>
      </div>
      <Folha aberto={midiaAberta} titulo={temAudio ? "Trocar áudio" : "Inserir áudio"} aoFechar={() => setMidiaAberta(false)} movimento="beta">
        {(fechar) => (
          <div data-folha="midia" className="space-y-3">
            <label className="block space-y-1">
              <span className="text-[12px] font-bold text-texto-secundario">Link (YouTube, Google Drive, MP3 URL)</span>
              <input type="text" value={e.audioLink} onChange={(ev) => e.setAudioLink(ev.target.value)} placeholder="Cole o link ou selecione abaixo" className={CAMPO_EDITOR} />
            </label>
            <label className={`${BOTAO_SEC} w-full cursor-pointer`}>
              <Upload aria-hidden="true" className="size-4 shrink-0" />
              <span className="truncate">{e.audioArquivo ? e.audioArquivo.name : "Upload de arquivo local"}</span>
              <input
                type="file"
                accept="audio/*,video/*"
                data-campo="audio"
                aria-label="Escolher arquivo de áudio"
                className="sr-only"
                onChange={(ev) => {
                  const f = ev.target.files?.[0];
                  if (f) { e.setAudioArquivo(f); e.setAudioLink(""); }
                }}
              />
            </label>
            <p className="text-[12px] text-texto-secundario">O áudio só é gravado ao tocar em “Salvar alterações”.</p>
            <button type="button" onClick={() => fechar()} className={`${BOTAO_PRI} w-full`}>Pronto</button>
          </div>
        )}
      </Folha>
      {e.recorteDoVideo}
    </section>
  );
}
