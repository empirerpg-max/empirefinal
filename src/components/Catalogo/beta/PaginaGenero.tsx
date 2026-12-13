// Página de gênero do Beta (protótipo `pages.genero`): hero, Top do gênero da semana (a playlist que já existe),
// Lançamentos, Álbuns, Artistas e Clipes. Tudo sai das listas que o Buscar já baixa (mesmas chaves de cache) e do
// índice do painel; nenhuma lógica de charts muda. Estado do "Top" abre a playlist por cima (camada antiga, a
// mesma do Charts › Ao vivo), então nenhuma camada nova é aberta por baixo dela.
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { TelaPlaylistAoVivo } from "@/components/Charts/beta/TelaPlaylistAoVivo";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { LoadErrorState } from "@/components/LoadErrorState";
import { Secao } from "@/components/Inicio/Secao";
import { Cartao, EsqueletoPrateleira, Prateleira, degradeDe } from "@/components/Inicio/Prateleira";
import { montarGenero } from "@/lib/catalogo/genero";
import { useAlbunsAntigos, useAlbunsAtuais, useIndicePlaylists, useMusicas, useVideos } from "@/lib/catalogo/leituras";
import { destinoDoAlbum, juntarAlbuns } from "@/lib/catalogo/unico";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { haptic } from "@/lib/telegram";
import { CapaQuadrada } from "./pecas";

export default function PaginaGenero({ genero }: { genero: string }) {
  const { playSong, playVideo } = useEmpirePlayer();
  const musicas = useMusicas();
  const videos = useVideos();
  const atuais = useAlbunsAtuais();
  const antigos = useAlbunsAntigos();
  const indice = useIndicePlaylists();
  const [topAberto, setTopAberto] = useState(false);
  const [todas, setTodas] = useState(false);

  // Voltar fecha só o Top aberto (mesma pilha de `AoVivoBeta`).
  useEffect(() => {
    if (!topAberto) return;
    window.history.pushState({ empireSlidingPlaylist: true }, "");
    const aoVoltar = () => {
      if (!window.history.state?.empireSlidingPlaylist) setTopAberto(false);
    };
    window.addEventListener("popstate", aoVoltar);
    return () => window.removeEventListener("popstate", aoVoltar);
  }, [topAberto]);
  const fecharTop = () => (window.history.state?.empireSlidingPlaylist ? window.history.back() : setTopAberto(false));

  const albunsTodos = useMemo(() => (atuais.data ? juntarAlbuns(atuais.data, antigos.data ?? []) : []), [atuais.data, antigos.data]);
  const g = useMemo(
    () => montarGenero(genero, musicas.data?.catalogo ?? [], videos.data?.catalogo ?? [], indice.data ?? null, albunsTodos),
    [genero, musicas.data, videos.data, indice.data, albunsTodos],
  );
  const nome = genero.trim();
  const carregando = musicas.isPending || videos.isPending;
  const tocavel = (id: string) => musicas.data?.tocaveis[musicas.data.catalogo.findIndex((m) => m.id === id)];
  const lancamentos = todas ? g.lancamentos : g.lancamentos.slice(0, 4);

  return (
    <div className="min-w-0">
      <div
        data-inv-hero=""
        className="relative mx-4 mb-1 mt-1 flex h-[150px] min-w-0 flex-col justify-end overflow-hidden rounded-[18px] p-4 text-texto-sobre-midia"
        style={{ background: degradeDe(nome) }}
      >
        <span className="absolute left-3 top-3 rounded-full bg-veu-35 px-2.5 py-0.5 text-[11px] font-extrabold uppercase">Gênero</span>
        <h2 className="break-words font-['Fjalla_One'] text-[30px] font-black uppercase italic leading-none">{nome}</h2>
      </div>

      {indice.isPending ? (
        <EsqueletoPrateleira />
      ) : g.top ? (
        <Secao titulo={`Top ${nome} da semana`}>
          <button
            type="button"
            data-top-genero="1"
            onClick={() => {
              haptic.selection();
              setTopAberto(true);
            }}
            className={`mx-4 flex min-h-16 w-[calc(100%-2rem)] min-w-0 items-center gap-3 rounded-2xl bg-superficie-1 p-2 text-left ${CLASSE_TOQUE}`}
          >
            <CapaQuadrada capa={g.top.capa_url} titulo={g.top.titulo} className="size-16 rounded-[10px]" />
            <span className="min-w-0 flex-1">
              <b className="block break-words text-sm font-bold">{g.top.titulo}</b>
              <small className="block break-words text-[12.5px] text-texto-secundario">Playlist da semana (Global 100 filtrado por gênero)</small>
            </span>
            <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-texto-secundario" />
          </button>
        </Secao>
      ) : (
        <p data-top-genero="0" className="mx-4 mt-4 break-words text-[13px] text-texto-secundario">
          Ainda não há Top {nome} da semana (precisa de 10 músicas no Global 100)
        </p>
      )}

      {carregando ? (
        <EsqueletoPrateleira />
      ) : musicas.isError || videos.isError ? (
        <div className="mx-4 mt-4">
          <LoadErrorState compacto onRetry={() => void (musicas.isError ? musicas.refetch() : videos.refetch())} />
        </div>
      ) : (
        <>
          <Secao titulo={`Lançamentos de ${nome}`} acao={g.lancamentos.length > 4 ? { rotulo: todas ? "Ver menos" : "Ver todos", onClick: () => setTodas((v) => !v) } : undefined}>
            {g.lancamentos.length === 0 ? (
              <p className="mx-4 text-[13px] text-texto-secundario">Nenhuma música deste gênero no catálogo ainda.</p>
            ) : (
              <ul className="px-2">
                {lancamentos.map((m) => {
                  const t = tocavel(m.id);
                  return (
                    <li key={m.id}>
                      <button
                        type="button"
                        disabled={!t}
                        onClick={() => t && musicas.data && playSong(t, musicas.data.tocaveis)}
                        className={`flex min-h-[64px] w-full min-w-0 items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-superficie-1 ${CLASSE_TOQUE}`}
                      >
                        <CapaQuadrada capa={m.capa} titulo={m.titulo} className="size-12 rounded-xl" tamanho={150} />
                        <span className="min-w-0 flex-1">
                          <b className="block break-words text-sm font-bold leading-snug [overflow-wrap:anywhere]">{m.titulo}</b>
                          <small className="block break-words text-[12.5px] text-texto-secundario [overflow-wrap:anywhere]">{m.artista}</small>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Secao>

          {g.albuns.length > 0 && (
            <Secao titulo={`Álbuns de ${nome}`}>
              <Prateleira rotulo={`Álbuns de ${nome}`}>
                {g.albuns.map((a) => (
                  <Cartao key={a.id} capa={a.capa} rotuloCapa={a.titulo} titulo={a.titulo} apoio={a.artista} para={destinoDoAlbum(a) as never} />
                ))}
              </Prateleira>
            </Secao>
          )}

          {g.artistas.length > 0 && (
            <Secao titulo={`Artistas de ${nome}`}>
              <Prateleira rotulo={`Artistas de ${nome}`}>
                {g.artistas.map((a) => (
                  <Link key={a} to="/artistas/$nome" params={{ nome: a }} onClick={() => haptic.selection()} className={`flex w-24 shrink-0 flex-col items-center text-center ${CLASSE_TOQUE}`}>
                    <CapaQuadrada capa={g.fotosArtistas[a] ?? null} titulo={a} className="size-24 rounded-full" />
                    <b className="mt-1.5 w-full break-words text-[12.5px] font-bold leading-tight">{a}</b>
                  </Link>
                ))}
              </Prateleira>
            </Secao>
          )}

          {g.clipes.length > 0 && videos.data && (
            <Secao titulo={`Clipes de ${nome}`}>
              <Prateleira largo rotulo={`Clipes de ${nome}`}>
                {g.clipes.map((c) => {
                  const t = videos.data!.tocaveis[videos.data!.catalogo.findIndex((v) => v.id === c.id)];
                  return <Cartao key={c.id} capa={c.capa} rotuloCapa={c.titulo} titulo={c.titulo} apoio={c.artista} onClick={t ? () => playVideo(t, videos.data!.tocaveis) : undefined} />;
                })}
              </Prateleira>
            </Secao>
          )}
        </>
      )}

      <p className="mx-4 mt-4 text-[11.5px] text-texto-secundario">Tudo aqui vem do gênero cadastrado em cada música do catálogo. Nenhuma lógica de charts muda.</p>
      {topAberto && g.top && typeof document !== "undefined" && createPortal(<TelaPlaylistAoVivo id={g.top.id} onFechar={fecharTop} />, document.body)}
    </div>
  );
}
