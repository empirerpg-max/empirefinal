// Grade do Explorar (folha do Feed do Beta): 3 colunas de células quadradas, em blocos de 6 posts (uma 2x2 + cinco 1x1,
// a grande alternando de lado a cada bloco, regra em `ehCelulaGrande`). CSS puro: `grid-cols-3` + `row dense` + `span 2`.
// A imagem é SEMPRE `SmartImg`, nunca `<video>`: para vídeo do Drive, `resolveImg` entrega o quadro do próprio vídeo pelo
// CDN do Google (de graça). Um `<video preload="metadata">` passaria pelo NOSSO Worker: 30 tiles = 30 pedidos nossos.
import { Images, Play } from "lucide-react";
import { SmartImg } from "@/components/SmartImg";
import { resolveImg } from "@/lib/api";
import { haptic } from "@/lib/telegram";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { gradienteDoArtista } from "@/lib/social/artistaCor";
import { ehCelulaGrande } from "@/lib/social/explorar";
import type { Post } from "@/lib/social/tipos";

export function GradeExplorar({ posts, aoAbrir }: { posts: Post[]; aoAbrir: (p: Post) => void }) {
  return (
    <div data-grade-explorar="" className="grid grid-cols-3 gap-[3px] [grid-auto-flow:row_dense]">
      {posts.map((p, i) => {
        const grande = ehCelulaGrande(i, posts.length);
        const ehVideo = p.media_tipo === "video";
        const ehCarrossel = !ehVideo && (p.extra_media?.length ?? 0) > 0;
        // Imagem que não carrega (link morto, vídeo sem quadro): o nome do artista sobre o gradiente, nunca buraco.
        const reserva = (
          <span className={`absolute inset-0 grid place-items-center text-center font-bold leading-snug text-texto-sobre-midia ${grande ? "p-3 text-[13px]" : "p-1.5 text-[10px]"}`}>
            <span className="min-w-0 break-words">{p.autor}</span>
          </span>
        );
        return (
          <button
            key={p.id}
            type="button"
            data-tile=""
            data-post-id={p.id}
            data-rede={p.tipo}
            data-grande={grande ? "true" : "false"}
            aria-label={`Abrir o post de ${p.autor}`}
            onClick={() => {
              haptic.selection();
              aoAbrir(p);
            }}
            style={{ backgroundImage: gradienteDoArtista(p.autor) }}
            className={`relative block aspect-square min-w-0 overflow-clip rounded-[4px] bg-superficie-2 text-left ${grande ? "col-span-2 row-span-2" : ""} ${CLASSE_TOQUE}`}
          >
            <SmartImg src={resolveImg(p.media_url)} alt="" className="absolute inset-0 size-full object-cover" fallback={reserva} />
            {ehVideo && <Play data-marca="play" aria-hidden="true" className="absolute right-1.5 top-1.5 size-4 shrink-0 fill-texto-sobre-midia text-texto-sobre-midia drop-shadow" />}
            {ehCarrossel && <Images data-marca="fotos" aria-hidden="true" className="absolute right-1.5 top-1.5 size-4 shrink-0 text-texto-sobre-midia drop-shadow" />}
          </button>
        );
      })}
    </div>
  );
}
