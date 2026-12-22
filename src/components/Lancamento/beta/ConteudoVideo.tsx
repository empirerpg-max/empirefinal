// Conteúdo do vídeo na página do lançamento (fase 2+3, Task 17, spec 5.3.4): "Mais vídeos" (os relacionados de hoje:
// "Mais de {artista}" ou "Explore mais vídeos"); tocar um troca o vídeo NO LUGAR (sem reabrir o player nem empilhar
// outra página). O player em si fica no cabeçalho. Regras: Forum.tsx 1796-1865.
import { useMemo } from "react";
import { Tv } from "lucide-react";
import { SmartImg } from "@/components/SmartImg";
import { useListaForumCrua } from "@/components/Forum/beta/useListasForum";
import { maisVideos } from "@/lib/forum/conteudoTipo";
import { dadosDaMidia } from "@/lib/forum/lancamento";
import type { RefLancamento } from "@/lib/forum/topico";
import { CLASSE_TOQUE } from "@/lib/movimento";

export function ConteudoVideo({ idAtual, artista, aoTrocar }: { idAtual: string; artista: string; aoTrocar: (ref: RefLancamento) => void }) {
  const lista = useListaForumCrua("videos");
  const mais = useMemo(() => maisVideos(lista.data, { id: idAtual, artista }), [lista.data, idAtual, artista]);
  if (!mais) return null;
  return (
    <section data-conteudo="video" aria-label={mais.titulo} className="mt-7 min-w-0">
      <h2 className="mx-4 mb-1.5 break-words text-[19px] font-extrabold">{mais.titulo}</h2>
      {mais.itens.map((v) => {
        const d = dadosDaMidia(v, "video")!;
        return (
          <button
            key={String(v.id)}
            type="button"
            data-inv="TP-video-4"
            onClick={() => aoTrocar({ tipo: "video", id: String(v.id), origem: "atual" })}
            className={`flex min-h-[68px] w-full min-w-0 items-center gap-3 px-4 py-1.5 text-left ${CLASSE_TOQUE}`}
          >
            <span className="aspect-video w-24 shrink-0 overflow-hidden rounded-lg bg-superficie-2">
              <SmartImg src={d.capa ?? undefined} size={300} alt="" className="size-full object-cover" fallback={<span className="grid size-full place-items-center text-texto-secundario"><Tv aria-hidden="true" className="size-5" /></span>} />
            </span>
            <span className="min-w-0 flex-1">
              <b className="line-clamp-2 break-words text-[14.5px] leading-snug">{d.titulo}</b>
              <span className="block truncate text-[13px] text-texto-secundario">{[d.tipoVideo, d.artistas].filter(Boolean).join(" · ")}</span>
            </span>
          </button>
        );
      })}
    </section>
  );
}
