// As quatro listas do Catálogo › Buscar (Músicas, Vídeos, Álbuns, Artistas): as MESMAS APIs, o mesmo filtro por
// texto e as mesmas informações das telas de hoje, no visual do Beta. Todo texto inteiro (quebra linha, sem "…"
// em título e nome); botões com min-w-0, padding real e alvo de 44 px.
import { useEffect, useMemo, useRef, useState } from "react";
import { faixas } from "@/lib/catalogo/faixas";
import { Link, useNavigate } from "@tanstack/react-router";
import { Disc3, ListPlus, MessageSquare, MoreVertical, Music, Play, Tv, MapPin } from "lucide-react";
import { ActionSheet, type AcaoMenu } from "@/components/ActionSheet";
import { AddToPlaylistSheet } from "@/components/AddToPlaylistSheet";
import { LoadErrorState } from "@/components/LoadErrorState";
import { SmartImg } from "@/components/SmartImg";
import { ScoreBadge } from "@/components/EmpirePlay/ScoreBadge";
import { toPlaylistTrack } from "@/components/EmpirePlay/mappers";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import type { PlayableVideo } from "@/components/EmpirePlay/VideoPlayer";
import type { PlaylistTrack } from "@/lib/api";
import { driveImg, fmtEC, fmtMoney } from "@/lib/api";
import { useBiblioteca } from "@/hooks/useBiblioteca";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { useJogador } from "@/hooks/useJogador";
import { destinoDoAlbum, juntarAlbuns, ordenarAlbuns, type AlbumUnico } from "@/lib/catalogo/unico";
import { useAlbunsAntigos, useAlbunsAtuais, useArtistas, useMusicas, useVideos } from "@/lib/catalogo/leituras";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { haptic } from "@/lib/telegram";
import { BotaoSalvar } from "./BotaoSalvar";
import { Aviso, CapaQuadrada, EsqueletoGrade, EsqueletoLinhas, FileiraOpcoes } from "./pecas";

const tem = (a: string | undefined | null, q: string) => (a ?? "").toLowerCase().includes(q);

// ------------------------------------------------------------------ Músicas
export function ListaMusicas({ texto }: { texto: string }) {
  const { playSong } = useEmpirePlayer();
  const navigate = useNavigate();
  const q = useMusicas();
  const [menu, setMenu] = useState<number | null>(null);
  const [paraPlaylist, setParaPlaylist] = useState<PlaylistTrack | null>(null);
  // A folha "Adicionar à playlist" é de hoje (sem camada própria): aqui o voltar do aparelho fecha só ela.
  useHistoryOverlay(paraPlaylist !== null, () => setParaPlaylist(null));
  const todas = q.data?.tocaveis ?? [];
  const busca = texto.trim().toLowerCase();
  // Como hoje: título e artista; a fila de quem toca é a lista inteira (não só o filtro).
  const filtradas = useMemo(
    () => (busca ? todas.filter((m) => tem(m.titulo, busca) || tem(m.artista, busca)) : todas),
    [todas, busca],
  );
  const alvo = menu !== null ? todas[menu] : null;
  const acoes: AcaoMenu[] = alvo
    ? [
        { id: "playlist", rotulo: "Adicionar à playlist", icone: ListPlus, aoEscolher: () => setParaPlaylist(toPlaylistTrack(alvo)) },
        ...(alvo.id
          ? [{ id: "forum", rotulo: "Ver no Fórum", icone: MessageSquare, navega: true, aoEscolher: () => void navigate({ to: "/empire-play/forum", search: { tab: alvo.forumTab || "musicas", id: alvo.id } as never }) } satisfies AcaoMenu]
          : []),
      ]
    : [];

  return (
    <div>
      <h2 data-inv="CA-musicas-1" className="mx-4 mb-3 break-words text-lg font-black uppercase tracking-tight">
        Catálogo de Músicas ({filtradas.length})
      </h2>
      {q.isPending ? (
        <EsqueletoLinhas n={6} />
      ) : q.isError ? (
        <div className="mx-4">
          <LoadErrorState onRetry={() => void q.refetch()} />
        </div>
      ) : todas.length === 0 ? (
        <Aviso>Nenhuma música disponível no momento.</Aviso>
      ) : filtradas.length === 0 ? (
        <Aviso>Nenhuma música encontrada pra "{texto.trim()}".</Aviso>
      ) : (
        <div className="space-y-1 px-2">
          {filtradas.map((m, idx) => {
            const ordem = todas.indexOf(m);
            const primeira = idx === 0;
            return (
              <div
                key={m.id || idx}
                role="button"
                tabIndex={0}
                {...(primeira ? { "data-inv": "CA-musicas-4" } : {})}
                onClick={() => playSong(m, todas)}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    playSong(m, todas);
                  }
                }}
                className={`flex min-h-[64px] min-w-0 items-center gap-3 rounded-2xl px-2 py-2 hover:bg-superficie-1 ${CLASSE_TOQUE}`}
              >
                <span className="w-6 shrink-0 text-center font-mono text-xs text-texto-secundario">{idx + 1}</span>
                <CapaQuadrada capa={m.capa_url} titulo={m.titulo} className="size-12 rounded-xl" />
                <span className="min-w-0 flex-1">
                  <b className="block break-words text-sm font-bold leading-snug [overflow-wrap:anywhere]">{m.titulo}</b>
                  <small className="block break-words text-[12.5px] leading-snug text-texto-secundario [overflow-wrap:anywhere]">{m.artista}</small>
                </span>
                {m.id && (
                  <Link
                    to="/empire-play/forum"
                    search={{ tab: m.forumTab || "musicas", id: m.id }}
                    onClick={(e) => e.stopPropagation()}
                    title="Ver no Fórum"
                    aria-label={`Ver ${m.titulo} no Fórum`}
                    {...(primeira ? { "data-inv": "CA-musicas-6" } : {})}
                    className="grid size-11 shrink-0 place-items-center rounded-full text-texto-secundario hover:text-foreground"
                  >
                    <MessageSquare aria-hidden="true" className="size-[18px]" />
                  </Link>
                )}
                <button
                  type="button"
                  aria-label={`Tocar ${m.titulo}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    playSong(m, todas);
                  }}
                  className="grid size-11 shrink-0 place-items-center rounded-full text-foreground hover:bg-superficie-2"
                >
                  <Play aria-hidden="true" className="size-[18px] fill-current" />
                </button>
                <button
                  type="button"
                  aria-label={`Mais opções de ${m.titulo}`}
                  {...(primeira ? { "data-inv": "CA-musicas-7" } : {})}
                  onClick={(e) => {
                    e.stopPropagation();
                    haptic.selection();
                    setMenu(ordem);
                  }}
                  className="-mr-1 grid size-11 shrink-0 place-items-center rounded-full text-texto-secundario hover:text-foreground"
                >
                  <MoreVertical aria-hidden="true" className="size-5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
      <ActionSheet aberto={menu !== null} titulo={alvo?.titulo ?? "Opções"} acoes={acoes} aoFechar={() => setMenu(null)} movimento="beta" />
      <AddToPlaylistSheet track={paraPlaylist} onClose={() => setParaPlaylist(null)} />
    </div>
  );
}

// ------------------------------------------------------------------ Vídeos
function youtubeThumb(url?: string): string | undefined {
  if (!url) return undefined;
  const m = url.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/);
  return m ? `https://img.youtube.com/vi/${m[1]}/hqdefault.jpg` : undefined;
}

/** Sem capa: o primeiro quadro do próprio vídeo (hospedado) ou a miniatura do YouTube; senão um ícone. */
function CapaDoVideo({ v }: { v: PlayableVideo }) {
  const [falhou, setFalhou] = useState(false);
  // O <video> só monta quando o cartão entra na tela (senão a grade toda pediria metadados de uma vez).
  const [visivel, setVisivel] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || visivel) return;
    const o = new IntersectionObserver((e) => e[0]?.isIntersecting && (setVisivel(true), o.disconnect()), { rootMargin: "200px" });
    o.observe(el);
    return () => o.disconnect();
  }, [visivel]);
  const bruto = v.url_final_player || v.link || "";
  const inline = v.fonte !== "youtube" && v.fonte !== "vimeo" && !!bruto;
  const yt = youtubeThumb(v.youtube_url || (v.fonte === "youtube" ? bruto : undefined));
  const icone = (
    <span className="grid size-full place-items-center text-texto-secundario">
      <Tv aria-hidden="true" className="size-10" />
    </span>
  );
  if (inline && !falhou) {
    return (
      <div ref={ref} className="size-full">
        {visivel && <video src={bruto} muted playsInline preload="metadata" onError={() => setFalhou(true)} className="size-full object-cover" />}
      </div>
    );
  }
  return yt ? <img src={yt} alt={v.titulo} className="size-full object-cover" /> : icone;
}

export function ListaVideos({ texto }: { texto: string }) {
  const { playVideo } = useEmpirePlayer();
  const navigate = useNavigate();
  const { salvo, alternar } = useBiblioteca();
  const q = useVideos();
  const [tag, setTag] = useState("Todos");
  const [menu, setMenu] = useState<PlayableVideo | null>(null);
  const todos = q.data?.tocaveis ?? [];
  const tags = useMemo(() => ["Todos", ...[...new Set(todos.map((v) => v.tipo_video).filter(Boolean) as string[])].sort()], [todos]);
  const busca = texto.trim().toLowerCase();
  const filtrados = useMemo(() => {
    const porTag = tag === "Todos" ? todos : todos.filter((v) => v.tipo_video === tag);
    return busca ? porTag.filter((v) => tem(v.titulo, busca) || tem(v.artista, busca)) : porTag;
  }, [todos, tag, busca]);
  const acoes: AcaoMenu[] = menu
    ? [
        {
          id: "salvar",
          rotulo: salvo("video", menu.id ?? menu.titulo) ? "Remover da Biblioteca" : "Salvar na Biblioteca",
          aoEscolher: () => void alternar({ tipo: "video", ref: menu.id ?? menu.titulo, titulo: menu.titulo, capa: menu.capa_url ?? menu.poster_url ?? null }),
        },
        ...(menu.id
          ? [{ id: "forum", rotulo: "Ver no Fórum", icone: MessageSquare, navega: true, aoEscolher: () => void navigate({ to: "/empire-play/forum", search: { tab: menu.forumTab || "videos", id: menu.id } as never }) } satisfies AcaoMenu]
          : []),
      ]
    : [];

  return (
    <div>
      <h2 data-inv="CA-videos-1" className="mx-4 mb-3 break-words text-lg font-black uppercase tracking-tight">
        Vídeos ({filtrados.length})
      </h2>
      {tags.length > 1 && (
        <FileiraOpcoes
          rotulo="Tipo de vídeo"
          grupo="busca-tipo-video"
          selecionado={tag}
          onEscolher={setTag}
          className="mb-3"
          itens={tags.map((t, i) => ({ id: t, rotulo: t, inv: i === 0 ? "CA-videos-3" : undefined }))}
        />
      )}
      {q.isPending ? (
        <EsqueletoGrade n={6} colunas="grid-cols-1 sm:grid-cols-2 md:grid-cols-3" />
      ) : q.isError ? (
        <div className="mx-4">
          <LoadErrorState onRetry={() => void q.refetch()} />
        </div>
      ) : todos.length === 0 ? (
        <Aviso>Nenhum vídeo disponível no momento.</Aviso>
      ) : filtrados.length === 0 ? (
        <Aviso>Nenhum vídeo encontrado pra "{texto.trim()}".</Aviso>
      ) : (
        <div className="mx-4 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
          {filtrados.map((v, idx) => {
            const primeiro = idx === 0;
            return (
              <div
                key={v.id || idx}
                role="button"
                tabIndex={0}
                onClick={() => playVideo(v, filtrados)}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    playVideo(v, filtrados);
                  }
                }}
                className={`min-w-0 rounded-[18px] bg-superficie-1 p-2.5 ${CLASSE_TOQUE}`}
              >
                <div {...(primeiro ? { "data-inv": "CA-videos-5" } : {})} className="relative mb-2 aspect-video overflow-hidden rounded-xl bg-superficie-2">
                  {v.capa_url || v.poster_url ? (
                    <SmartImg src={v.capa_url || v.poster_url} size={400} alt={v.titulo} className="size-full object-cover" fallback={<CapaDoVideo v={v} />} />
                  ) : (
                    <CapaDoVideo v={v} />
                  )}
                  <span className="absolute inset-0 grid place-items-center">
                    <span className="grid size-11 place-items-center rounded-full bg-fundo-vermelho-600-80 text-texto-sobre-midia backdrop-blur-sm">
                      <Play aria-hidden="true" className="ml-0.5 size-5 fill-white" />
                    </span>
                  </span>
                  {v.tipo_video && (
                    <span {...(primeiro ? { "data-inv": "CA-videos-6" } : {})} className="absolute left-2 top-2 max-w-[70%] break-words rounded-md bg-veu-80 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-texto-sobre-midia-90">
                      {v.tipo_video}
                    </span>
                  )}
                  <span {...(primeiro ? { "data-inv": "CA-videos-7" } : {})} className="pointer-events-none absolute right-2 top-2">
                    <ScoreBadge score={v.metacriticAvg} variant="likes" />
                  </span>
                </div>
                <div className="flex min-w-0 items-center gap-1">
                  <span {...(primeiro ? { "data-inv": "CA-videos-8" } : {})} className="min-w-0 flex-1 pl-1">
                    <b className="block break-words text-[13px] font-bold leading-snug [overflow-wrap:anywhere]">{v.titulo}</b>
                    <small className="block break-words text-[12px] text-texto-secundario [overflow-wrap:anywhere]">{v.artista}</small>
                  </span>
                  {v.id && (
                    <Link
                      to="/empire-play/forum"
                      search={{ tab: v.forumTab || "videos", id: v.id }}
                      onClick={(e) => e.stopPropagation()}
                      title="Ver no Fórum"
                      aria-label={`Ver ${v.titulo} no Fórum`}
                      {...(primeiro ? { "data-inv": "CA-videos-10" } : {})}
                      className="grid size-11 shrink-0 place-items-center rounded-full text-texto-secundario hover:text-foreground"
                    >
                      <MessageSquare aria-hidden="true" className="size-4" />
                    </Link>
                  )}
                  <button
                    type="button"
                    aria-label={`Opções do vídeo ${v.titulo}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      haptic.selection();
                      setMenu(v);
                    }}
                    className="-mr-1 grid size-11 shrink-0 place-items-center rounded-full text-texto-secundario hover:text-foreground"
                  >
                    <MoreVertical aria-hidden="true" className="size-5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <ActionSheet aberto={!!menu} titulo={menu?.titulo ?? "Opções"} acoes={acoes} aoFechar={() => setMenu(null)} movimento="beta" />
    </div>
  );
}

// ------------------------------------------------------------------ Álbuns (catálogo único)
export function ListaAlbuns({ texto }: { texto: string }) {
  const atuais = useAlbunsAtuais();
  const antigos = useAlbunsAntigos();
  const [ordem, setOrdem] = useState<"recentes" | "ano">("recentes");
  const todos = useMemo(() => {
    if (!atuais.data) return [] as AlbumUnico[];
    return ordenarAlbuns(juntarAlbuns(atuais.data, antigos.data ?? []), ordem);
  }, [atuais.data, antigos.data, ordem]);
  const busca = texto.trim().toLowerCase();
  const filtrados = busca ? todos.filter((a) => tem(a.titulo, busca) || tem(a.artista, busca)) : todos;
  const primeiroAntigo = filtrados.findIndex((a) => a.origem === "antigo");
  const primeiroAtual = filtrados.findIndex((a) => a.origem === "atual");
  // Os antigos aparecem mesmo que a rota nova de álbuns falhe: só o erro das duas fontes vira tela de erro.
  const carregando = atuais.isPending;
  const erro = atuais.isError && !(antigos.data && antigos.data.length > 0);
  const lista = atuais.isError ? ordenarAlbuns(juntarAlbuns([], antigos.data ?? []), ordem).filter((a) => !busca || tem(a.titulo, busca) || tem(a.artista, busca)) : filtrados;

  return (
    <div>
      <h2 data-inv="CA-antigos-1" className="mx-4 mb-3 break-words text-lg font-black uppercase tracking-tight">
        Catálogo · Álbuns ({lista.length})
      </h2>
      <FileiraOpcoes
        rotulo="Ordem dos álbuns"
        grupo="busca-ordem-albuns"
        selecionado={ordem}
        onEscolher={(id) => setOrdem(id as "recentes" | "ano")}
        className="mb-3"
        itens={[{ id: "recentes", rotulo: "Mais recentes" }, { id: "ano", rotulo: "Por ano de lançamento" }]}
      />
      {carregando ? (
        <EsqueletoGrade n={6} />
      ) : erro ? (
        <div className="mx-4">
          <LoadErrorState onRetry={() => void atuais.refetch()} />
        </div>
      ) : lista.length === 0 ? (
        <Aviso>{busca ? `Nenhum álbum encontrado pra "${texto.trim()}".` : "Nenhum álbum encontrado no catálogo."}</Aviso>
      ) : (
        <div className="mx-4 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {lista.map((a) => {
            const d = destinoDoAlbum(a);
            const ehPrimeiroAtual = a.origem === "atual" && a.id === lista[lista.findIndex((x) => x.origem === "atual")]?.id && primeiroAtual >= 0;
            const ehPrimeiroAntigo = a.origem === "antigo" && a.id === lista[lista.findIndex((x) => x.origem === "antigo")]?.id && primeiroAntigo >= 0;
            return (
              <div key={a.id} className="relative min-w-0">
                <Link
                  to={d.to as string}
                  params={d.params as never}
                  search={d.search as never}
                  onClick={() => haptic.selection()}
                  {...(ehPrimeiroAntigo ? { "data-inv": "CA-antigos-2" } : {})}
                  className={`block min-w-0 text-left ${CLASSE_TOQUE}`}
                >
                  <span {...(ehPrimeiroAtual ? { "data-inv": "CA-albuns-3" } : {})} className="relative block aspect-square overflow-hidden rounded-[18px] bg-superficie-1">
                    <SmartImg
                      src={a.capa}
                      size={400}
                      alt=""
                      className="size-full object-cover"
                      fallback={<span className="grid size-full place-items-center text-texto-secundario"><Disc3 aria-hidden="true" className="size-12" /></span>}
                    />
                    {a.faixas > 0 && (
                      <span {...(ehPrimeiroAtual ? { "data-inv": "CA-albuns-4" } : {})} className="absolute bottom-2 right-2 rounded-md bg-veu-80 px-2 py-0.5 font-mono text-[10px] text-texto-sobre-midia">
                        {faixas(a.faixas)}
                      </span>
                    )}
                  </span>
                  <span {...(ehPrimeiroAtual ? { "data-inv": "CA-albuns-5" } : {})} className="mt-1.5 block min-w-0">
                    <b {...(ehPrimeiroAntigo ? { "data-inv": "CA-antigos-6" } : {})} className="block break-words text-[13px] font-bold leading-snug [overflow-wrap:anywhere]">{a.titulo}</b>
                    <small className="block break-words text-xs text-texto-secundario [overflow-wrap:anywhere]">{a.artista}</small>
                    {(a.dataTexto || a.ano) && <small className="block break-words font-mono text-[10px] text-texto-secundario">{a.dataTexto || a.ano}</small>}
                  </span>
                </Link>
                <BotaoSalvar
                  sobreCapa
                  className="absolute right-1 top-1"
                  item={{ tipo: "album", ref: a.id, titulo: a.titulo, capa: a.capa }}
                />
              </div>
            );
          })}
        </div>
      )}
      {antigos.isError && !atuais.isPending && (
        <p data-estado="antigos-erro" role="alert" className="mx-4 mt-3 break-words text-[12.5px] text-queda">
          Falha ao carregar os álbuns legados. Tente novamente em instantes.
        </p>
      )}
      {antigos.isSuccess && antigos.data.length === 0 && (
        <p data-estado="antigos-vazio" className="mx-4 mt-3 break-words text-[12.5px] text-texto-secundario">
          Nenhum álbum antigo cadastrado ainda.
        </p>
      )}
      <p className="mx-4 mt-3 text-[11.5px] text-texto-secundario">
        Um catálogo só: os álbuns lançados como material antigo (retroativo) ficam junto dos outros, com o ano real de
        lançamento. Suas faixas aparecem em Músicas e na página do artista.
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ Artistas
// A fonte (Apps Script legado) às vezes devolve uma data crua em gênero/descrição: nunca é texto que faça sentido.
const DATA_CRUA = /^\w{3}\s\w{3}\s\d{1,2}\s\d{4}.*GMT/i;

export function ListaArtistas({ texto, filtro, onFiltro }: { texto: string; filtro: "all" | "mine"; onFiltro: (f: "all" | "mine") => void }) {
  const { jogador } = useJogador();
  const q = useArtistas(filtro, jogador?.id ?? null);
  const busca = texto.trim().toLowerCase();
  const lista = useMemo(
    () => [...(q.data ?? [])].filter((a) => a.nome.toLowerCase().includes(busca)).sort((a, b) => a.nome.localeCompare(b.nome)),
    [q.data, busca],
  );
  const carregando = q.isPending && (filtro === "all" || !!jogador);

  return (
    <div>
      <header className="mx-4 mb-3 flex min-w-0 items-end justify-between gap-3">
        <div data-inv="CA-artistas-1" className="min-w-0">
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-destaque">A Indústria</p>
          <h2 className="break-words text-xl font-black uppercase italic tracking-tighter">Empire Artists</h2>
        </div>
      </header>
      {jogador && (
        <div data-inv="CA-artistas-2">
          <FileiraOpcoes
            rotulo="Quais artistas"
            grupo="busca-artistas"
            selecionado={filtro}
            onEscolher={(id) => onFiltro(id as "all" | "mine")}
            className="mb-3"
            itens={[{ id: "all", rotulo: "Todos os artistas" }, { id: "mine", rotulo: "Meus artistas" }]}
          />
        </div>
      )}
      {carregando ? (
        <EsqueletoLinhas n={6} alto="h-24" />
      ) : lista.length === 0 ? (
        <Aviso>{busca ? `Nenhum artista encontrado para "${texto.trim()}"` : "Nenhuma lenda registrada no império."}</Aviso>
      ) : (
        <>
          <p data-inv="CA-artistas-4" className="mx-4 mb-2 text-[10px] font-black uppercase tracking-widest text-texto-secundario">
            {lista.length} artista{lista.length !== 1 ? "s" : ""}
          </p>
          <ul className="mx-4 space-y-3">
            {lista.map((a, idx) => {
              const generoRaw = (a.genero || "").trim();
              const genero = generoRaw && !DATA_CRUA.test(generoRaw) ? generoRaw : null;
              const pais = a.pais && a.pais.trim() !== "" ? a.pais : null;
              const desc = (a.descricao || "").trim();
              const temDesc = desc.length > 3 && !DATA_CRUA.test(desc) && !["sim", "não", "vazio", "n/a"].includes(desc.toLowerCase());
              const p = idx === 0;
              return (
                <li key={a.nome} className="relative min-w-0">
                  <Link
                    to="/artistas/$nome"
                    params={{ nome: a.nome }}
                    onClick={() => haptic.selection()}
                    {...(p ? { "data-inv": "CA-artistas-5" } : {})}
                    className={`flex min-w-0 gap-3 rounded-[22px] bg-superficie-1 p-3 pr-12 ${CLASSE_TOQUE}`}
                  >
                    <img
                      src={driveImg(a.foto)}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="size-16 shrink-0 self-start rounded-2xl bg-superficie-2 object-cover object-top"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = "https://images.unsplash.com/photo-1514525253361-bee8718a300c?w=400&h=400&fit=crop";
                      }}
                    />
                    <span className="min-w-0 flex-1">
                      {(genero || pais) && (
                        <span className="mb-1 flex flex-wrap items-center gap-1.5">
                          {genero && <span className="break-words rounded border border-destaque/30 bg-destaque/20 px-1.5 py-0.5 text-[10.5px] font-black uppercase tracking-widest text-destaque">{genero}</span>}
                          {pais && (
                            <span className="inline-flex min-w-0 items-center gap-1 break-words rounded border border-linha bg-superficie-2 px-1.5 py-0.5 text-[10.5px] font-bold uppercase">
                              <MapPin aria-hidden="true" className="size-3 shrink-0 opacity-60" />
                              {pais}
                            </span>
                          )}
                        </span>
                      )}
                      <b className="block break-words text-base font-black uppercase italic leading-tight tracking-tighter">{a.nome}</b>
                      <span {...(p ? { "data-inv": "CA-artistas-6" } : {})} className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
                        {a.fortuna_total !== null && a.fortuna_total !== undefined && (
                          <span className="flex min-w-0 flex-col">
                            <small className="text-[10px] font-black uppercase tracking-wider text-texto-secundario">Fortuna</small>
                            <b className="text-xs font-black text-alta">{fmtMoney(a.fortuna_total)}</b>
                          </span>
                        )}
                        <span className="flex min-w-0 flex-col">
                          <small className="text-[10px] font-black uppercase tracking-wider text-texto-secundario">Seguidores</small>
                          <b className="text-xs font-black text-ouro">{a.seguidores.toLocaleString("pt-BR")}</b>
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <small className="text-[10px] font-black uppercase tracking-wider text-texto-secundario">E$C</small>
                          <b className="text-xs font-black text-destaque">{fmtEC(a.saldo)}</b>
                        </span>
                      </span>
                      {temDesc && (
                        <span {...(p ? { "data-inv": "CA-artistas-7" } : {})} className="mt-2 line-clamp-2 block break-words border-t border-linha pt-2 text-xs italic text-texto-secundario">
                          {a.descricao}
                        </span>
                      )}
                    </span>
                  </Link>
                  <BotaoSalvar className="absolute right-0.5 top-0.5" item={{ tipo: "artista", ref: a.nome, titulo: a.nome, capa: a.foto || null }} />
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

export { Music };
