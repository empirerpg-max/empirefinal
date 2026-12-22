// Conteúdo da música na página do lançamento (fase 2+3, Task 17, spec 5.3.4): Letra em destaque (sincronizada e
// acompanhando quando a música toca; senão a letra normal; senão "Letra oficial em processamento...") e o atalho
// "Do álbum". Regras de hoje: Forum.tsx 1739-1795.
import { useMemo } from "react";
import { ChevronRight, Disc3 } from "lucide-react";
import { SmartImg } from "@/components/SmartImg";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { useListaForumCrua } from "@/components/Forum/beta/useListasForum";
import { acharAlbumDaFaixa, letraDaMusica, letraSincronizadaDaMusica, musicaEstaTocando } from "@/lib/forum/conteudoTipo";
import { dadosDaMidia } from "@/lib/forum/lancamento";
import type { RefLancamento } from "@/lib/forum/topico";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { LetraAcompanhando, useLinhasLrc } from "./LetraAcompanhando";

export function ConteudoMusica({ topico, aoAbrir }: { topico: Record<string, any>; aoAbrir: (ref: RefLancamento) => void }) {
  const { currentTrack } = useEmpirePlayer();
  const dados = dadosDaMidia(topico, "musica");
  const tocando = musicaEstaTocando(currentTrack, topico);
  const lrc = tocando ? (currentTrack?.letraSincronizada || letraSincronizadaDaMusica(topico)) : null;
  const linhas = useLinhasLrc(lrc);
  const letra = letraDaMusica(topico);

  const nomeAlbum = topico.album || topico.nome_do_album || null;
  const albuns = useListaForumCrua("albuns", !!nomeAlbum);
  const album = useMemo(() => acharAlbumDaFaixa(albuns.data, nomeAlbum, dados?.artistaPrincipal ?? ""), [albuns.data, nomeAlbum, dados?.artistaPrincipal]);
  const dadosAlbum = album ? dadosDaMidia(album, "album") : null;

  return (
    <>
      <section data-conteudo="musica" aria-label="Letra" className="mt-7 min-w-0">
        <h2 className="mx-4 mb-3 text-[19px] font-extrabold">Letra</h2>
        <div className="mx-4 min-w-0 rounded-[18px] bg-gradient-to-b from-letra-fundo-topo to-letra-fundo-base p-4">
          {linhas.length > 0 ? (
            <div data-inv="TP-musica-2">
              <p className="mb-2.5 text-[11px] font-extrabold uppercase tracking-wider text-texto-secundario">Letra sincronizada · acompanhando</p>
              <LetraAcompanhando linhas={linhas} />
            </div>
          ) : (
            <div data-inv="TP-musica-1">
              <p className="mb-2.5 text-[11px] font-extrabold uppercase tracking-wider text-texto-secundario">Letra</p>
              <p className="max-h-72 min-w-0 overflow-y-auto whitespace-pre-wrap break-words text-[16px] leading-relaxed [overflow-wrap:anywhere]">
                {letra ?? "Letra oficial em processamento no acervo do Empire Hub."}
              </p>
            </div>
          )}
        </div>
      </section>
      {album && dadosAlbum && (
        <section data-inv="TP-musica-3" aria-label="Do álbum" className="mt-7 min-w-0">
          <h2 className="mx-4 mb-2 text-[19px] font-extrabold">Do álbum</h2>
          <button
            type="button"
            onClick={() => aoAbrir({ tipo: "album", id: String(album.id), origem: "atual" })}
            className={`flex min-h-[68px] w-full min-w-0 items-center gap-3.5 px-4 py-2 text-left ${CLASSE_TOQUE}`}
          >
            <span className="size-[52px] shrink-0 overflow-hidden rounded-lg bg-superficie-2">
              <SmartImg src={dadosAlbum.capa ?? undefined} size={120} alt="" className="size-full object-cover" fallback={<span className="grid size-full place-items-center text-texto-secundario"><Disc3 aria-hidden="true" className="size-6" /></span>} />
            </span>
            <span className="min-w-0 flex-1">
              <b className="block truncate text-[15px]">{dadosAlbum.titulo}</b>
              <span className="block truncate text-[13px] text-texto-secundario">
                Álbum{dadosAlbum.faixas ? ` · ${dadosAlbum.faixas} ${dadosAlbum.faixas === 1 ? "faixa" : "faixas"}` : ""}
              </span>
            </span>
            <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-texto-secundario" />
          </button>
        </section>
      )}
    </>
  );
}
