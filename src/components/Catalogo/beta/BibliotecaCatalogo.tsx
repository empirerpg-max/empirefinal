// Catálogo › Biblioteca do Beta (protótipo `catalogo()` › biblioteca): o que é do jogador. Cada linha abre a sua
// lista numa folha (camada `useHistoryOverlay`: voltar fecha só a folha). Leituras: uma por abertura, em cache.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { faixas } from "@/lib/catalogo/faixas";
import { createPortal } from "react-dom";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { ChevronRight, Disc3, Heart, ListMusic, Plus, UserRound, Users, Video, X } from "lucide-react";
import { driveImg, type PlaylistPayload } from "@/lib/api";
import { toPlayableTrack } from "@/components/EmpirePlay/mappers";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { LoadErrorState } from "@/components/LoadErrorState";
import { useBiblioteca, type ItemBiblioteca, type TipoItemBiblioteca } from "@/hooks/useBiblioteca";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { useJogador } from "@/hooks/useJogador";
import { lerHistorico, type ItemHistorico } from "@/lib/catalogo/historico";
import { usePlaylistsComunidade, useSalvos, useVideos } from "@/lib/catalogo/leituras";
import { destinoDoAlbum } from "@/lib/catalogo/unico";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { haptic } from "@/lib/telegram";
import { BotaoSalvar } from "./BotaoSalvar";
import { Aviso, CapaQuadrada, EsqueletoLinhas } from "./pecas";

type ChaveLista = "minhas" | "comunidade" | "salvos" | "artistas" | "albuns" | "videos";

const TITULO: Record<ChaveLista, string> = {
  minhas: "Minhas playlists",
  comunidade: "Playlists da comunidade",
  salvos: "Salvos",
  artistas: "Artistas salvos",
  albuns: "Álbuns salvos",
  videos: "Vídeos salvos",
};
const COMO_SALVAR: Record<ChaveLista, string> = {
  minhas: "Você ainda não criou playlists. Toque em “Nova playlist” para começar.",
  comunidade: "Toque no ♡ de uma playlist da comunidade para guardar aqui.",
  salvos: "Nenhuma faixa salva ainda. Toque no ⋮ de uma faixa e escolha “Salvar em Suas Curtidas”.",
  artistas: "Toque no ♡ de um artista (em Buscar › Artistas ou na página dele) para guardar aqui.",
  albuns: "Toque no ♡ na capa de um álbum (em Buscar › Álbuns) para guardar aqui.",
  videos: "Toque no ⋮ de um vídeo (em Buscar › Vídeos) e escolha “Salvar na Biblioteca”.",
};
const COR: Record<ChaveLista, string> = {
  minhas: "var(--lista-cor-minhas)",
  comunidade: "var(--lista-cor-comunidade)",
  salvos: "var(--lista-cor-salvos)",
  artistas: "var(--lista-cor-artistas)",
  albuns: "var(--lista-cor-albuns)",
  videos: "var(--lista-cor-videos)",
};
const ICONE = { minhas: ListMusic, comunidade: Users, salvos: Heart, artistas: UserRound, albuns: Disc3, videos: Video } as const;

function Folha({ titulo, eyebrow, inv, aoFechar, children }: { eyebrow?: string; inv?: string; titulo: string; aoFechar: () => void; children: (sair: (depois: () => void) => void) => ReactNode }) {
  const { fechar } = useHistoryOverlay(true, aoFechar);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={titulo} data-folha="biblioteca" className="fixed inset-0 z-[70] flex flex-col bg-background">
      <header className="flex shrink-0 items-center gap-2 border-b border-linha px-2" style={{ minHeight: "calc(3.5rem + env(safe-area-inset-top))", paddingTop: "env(safe-area-inset-top)" }}>
        <button type="button" aria-label="Fechar" onClick={() => fechar()} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-superficie-1">
          <X aria-hidden="true" className="size-5" />
        </button>
        <div data-inv={inv} className="min-w-0">
          {eyebrow && <p className="text-[10px] font-black uppercase tracking-widest text-texto-secundario">{eyebrow}</p>}
          <h2 className="min-w-0 break-words text-base font-extrabold">{titulo}</h2>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-3">{children((depois) => fechar(depois))}</div>
    </div>,
    document.body,
  );
}

type Destino = { to: string; params?: Record<string, string>; search?: Record<string, string> };
function LinhaItem({ capa, titulo, apoio, para, aoToque, fim, sair, inv }: { inv?: string; sair: (depois: () => void) => void; capa?: string | null; titulo: string; apoio?: string; para?: Destino; aoToque?: () => void; fim?: ReactNode }) {
  const corpo = (
    <>
      <CapaQuadrada capa={capa} titulo={titulo} className="size-12 rounded-lg" tamanho={150} />
      <span className="min-w-0 flex-1 text-left">
        <b className="block break-words text-sm font-bold leading-snug [overflow-wrap:anywhere]">{titulo}</b>
        {apoio && <small className="block break-words text-[12.5px] text-texto-secundario [overflow-wrap:anywhere]">{apoio}</small>}
      </span>
    </>
  );
  const cls = `flex min-h-[64px] min-w-0 flex-1 items-center gap-3 rounded-2xl px-2 py-2 hover:bg-superficie-1 ${CLASSE_TOQUE}`;
  const navigate = useNavigate();
  return (
    <li className="flex min-w-0 items-center px-2">
      {para ? (
        // A folha sai do histórico antes da navegação (fechar(depois)): senão a entrada dela fica órfã.
        <button
          type="button"
          data-inv={inv}
          onClick={() => {
            haptic.selection();
            sair(() => void navigate({ to: para.to, params: para.params as never, search: para.search as never }));
          }}
          className={cls}
        >
          {corpo}
        </button>
      ) : (
        <button type="button" onClick={aoToque} className={cls}>
          {corpo}
        </button>
      )}
      {fim}
    </li>
  );
}

function ListaDaFolha({ chave, sair }: { chave: ChaveLista; sair: (depois: () => void) => void }) {
  const { jogador } = useJogador();
  const navigate = useNavigate();
  const { playSong, playVideo } = useEmpirePlayer();
  const bib = useBiblioteca();
  const playlists = usePlaylistsComunidade();
  const salvos = useSalvos(jogador?.id ?? null);
  const videos = useVideos();
  const minhas = useMemo(
    () => (playlists.data ?? []).filter((p) => jogador && String(p.telegram_id) === String(jogador.id)),
    [playlists.data, jogador],
  );
  const doTipo = (t: TipoItemBiblioteca) => bib.itens.filter((i) => i.tipo === t);
  const vazio = <Aviso>{COMO_SALVAR[chave]}</Aviso>;

  if (chave === "minhas" || chave === "comunidade") {
    if (playlists.isPending) return <EsqueletoLinhas n={3} />;
    if (playlists.isError) return <div className="mx-4"><LoadErrorState onRetry={() => void playlists.refetch()} /></div>;
    type L = { id: string; titulo: string; capa?: string | null; apoio: string; salva: boolean };
    const deP = (p: PlaylistPayload, salva: boolean): L => ({ id: p.id!, titulo: p.titulo, capa: p.capa_url || p.tracks?.[0]?.capa_url, apoio: `${faixas(p.tracks?.length || 0)}${chave === "comunidade" && p.owner ? ` • ${p.owner}` : ""}`, salva });
    const guardadas = new Set(doTipo("playlist").map((i) => i.ref));
    let lista: L[];
    if (chave === "minhas") lista = minhas.map((p) => deP(p, false));
    else {
      // As salvas primeiro (mesmo que a playlist tenha saído da lista), depois as demais da comunidade: nada some.
      const todas = playlists.data ?? [];
      const salvas = doTipo("playlist").map((i): L => { const p = todas.find((x) => x.id === i.ref); return p ? deP(p, true) : { id: i.ref, titulo: i.titulo, capa: i.capa, apoio: "Playlist da comunidade", salva: true }; });
      lista = [...salvas, ...todas.filter((p) => p.id && !guardadas.has(p.id)).map((p) => deP(p, false))];
    }
    if (lista.length === 0)
      return (
        <div data-estado="vazio">
          {vazio}
          {chave === "minhas" && (
            <div className="mx-4 flex justify-center">
              <button type="button" onClick={() => sair(() => void navigate({ to: "/empire-play/playlists/nova" }))} className={`min-h-11 rounded-full bg-superficie-1 px-4 text-sm font-bold ${CLASSE_TOQUE}`}>
                Criar primeira
              </button>
            </div>
          )}
        </div>
      );
    return (
      <ul>
        {lista.map((p, idx) => (
          <LinhaItem
            sair={sair}
            key={p.id}
            inv={idx === 0 ? "CA-playlists-4" : undefined}
            capa={p.capa}
            titulo={p.titulo}
            apoio={p.apoio}
            para={{ to: "/empire-play/playlists/$id", params: { id: p.id } }}
            fim={chave === "comunidade" ? <BotaoSalvar item={{ tipo: "playlist", ref: p.id, titulo: p.titulo, capa: p.capa ?? null }} /> : undefined}
          />
        ))}
      </ul>
    );
  }
  if (chave === "salvos") {
    if (salvos.isPending) return <EsqueletoLinhas n={3} />;
    if (salvos.isError) return <div className="mx-4"><LoadErrorState onRetry={() => void salvos.refetch()} /></div>;
    const tocaveis = (salvos.data ?? []).map((t) => toPlayableTrack({ titulo: t.titulo, artista: t.artistas, drive_url: t.drive_url, capa_url: t.capa_url, letra: t.letra, id: `${t.drive_url}` }));
    if (tocaveis.length === 0) return vazio;
    return (
      <ul>
        {tocaveis.map((t, i) => (
          <LinhaItem sair={sair} key={`${t.id}-${i}`} capa={t.capa_url} titulo={t.titulo} apoio={t.artista} aoToque={() => playSong(t, tocaveis)} />
        ))}
      </ul>
    );
  }
  const itens = doTipo(chave === "artistas" ? "artista" : chave === "albuns" ? "album" : "video");
  if (bib.carregando) return <EsqueletoLinhas n={3} />;
  if (bib.erro) return <div className="mx-4"><LoadErrorState onRetry={bib.recarregar} /></div>;
  if (itens.length === 0) return vazio;
  return (
    <ul>
      {itens.map((i) => {
        const fim = <BotaoSalvar item={{ tipo: i.tipo, ref: i.ref, titulo: i.titulo, capa: i.capa }} />;
        if (i.tipo === "artista") return <LinhaItem sair={sair} key={i.ref} capa={i.capa ? driveImg(i.capa, 150) : null} titulo={i.titulo} para={{ to: "/artistas/$nome", params: { nome: i.ref } }} fim={fim} />;
        if (i.tipo === "album") {
          const d = destinoDoAlbum({ id: i.ref, origem: i.ref.startsWith("antigo-") ? "antigo" : "atual" });
          return <LinhaItem sair={sair} key={i.ref} capa={i.capa} titulo={i.titulo} para={d as Destino} fim={fim} />;
        }
        const t = videos.data?.tocaveis.find((v) => (v.id ?? v.titulo) === i.ref);
        return <LinhaItem sair={sair} key={i.ref} capa={i.capa} titulo={i.titulo} apoio={t ? undefined : "Indisponível agora"} aoToque={t ? () => playVideo(t, videos.data!.tocaveis) : undefined} fim={fim} />;
      })}
    </ul>
  );
}

function contar(chave: ChaveLista, n: { minhas: number; salvos: number; bib: ItemBiblioteca[] }): string {
  switch (chave) {
    case "minhas": return String(n.minhas);
    case "salvos": return n.salvos ? faixas(n.salvos) : "";
    case "comunidade": return String(n.bib.filter((i) => i.tipo === "playlist").length);
    case "artistas": return String(n.bib.filter((i) => i.tipo === "artista").length);
    case "albuns": return String(n.bib.filter((i) => i.tipo === "album").length);
    case "videos": return String(n.bib.filter((i) => i.tipo === "video").length);
  }
}

export default function BibliotecaCatalogo() {
  const { jogador } = useJogador();
  const navigate = useNavigate();
  const bib = useBiblioteca();
  const playlists = usePlaylistsComunidade();
  const salvos = useSalvos(jogador?.id ?? null);
  const inicial = (useSearch({ strict: false }) as { lista?: unknown }).lista;
  const [aberta, setAberta] = useState<ChaveLista | null>(null);
  // ?lista= (atalho da barra lateral, link antigo do Meu Império): tira o pedido da URL ANTES de abrir a folha (nenhuma
  // camada aberta durante o replace) e então abre a lista. Assim a memória da aba guarda /empire-play/biblioteca e voltar
  // à aba Catálogo não reabre a folha sozinha.
  useEffect(() => {
    if (typeof inicial !== "string" || !(inicial in TITULO)) return;
    void Promise.resolve(navigate({ to: "/empire-play/biblioteca", search: {} as never, replace: true })).then(() => setAberta(inicial as ChaveLista));
  }, [inicial, navigate]);
  const [recentes, setRecentes] = useState<ItemHistorico[]>([]);
  useEffect(() => setRecentes(lerHistorico().slice(0, 4)), []);
  const minhas = (playlists.data ?? []).filter((p) => jogador && String(p.telegram_id) === String(jogador.id)).length;
  const n = { minhas, salvos: salvos.data?.length ?? 0, bib: bib.itens };

  if (!jogador) {
    return (
      <div data-estado="sem-login" className="mx-4 rounded-2xl bg-superficie-1 p-5 text-center">
        <p className="text-sm font-bold">Entre na sua conta para ver a sua Biblioteca.</p>
        <p className="mt-1 text-[12.5px] text-texto-secundario">Playlists, salvos, artistas, álbuns e vídeos ficam guardados na sua conta.</p>
      </div>
    );
  }
  const chaves = Object.keys(TITULO) as ChaveLista[];
  return (
    <div className="min-w-0">
      <div className="mx-4 overflow-hidden rounded-2xl bg-superficie-1">
        {chaves.map((c, i) => {
          const Icone = ICONE[c];
          return (
            <button
              key={c}
              type="button"
              data-linha={c}
              {...(i === 0 ? { "data-inv": "CA-playlists-3" } : {})}
              onClick={() => {
                haptic.selection();
                setAberta(c);
              }}
              className={`flex min-h-[56px] w-full min-w-0 items-center gap-3 px-3 py-2 text-left hover:bg-superficie-2 ${CLASSE_TOQUE}`}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-[10px] text-texto-sobre-midia" style={{ background: COR[c] }}>
                <Icone aria-hidden="true" className="size-[18px]" />
              </span>
              <b className="min-w-0 flex-1 break-words text-sm font-bold">{TITULO[c]}</b>
              <span className="shrink-0 text-[13px] text-texto-secundario">{contar(c, n)}</span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-texto-secundario" />
            </button>
          );
        })}
      </div>

      <h3 className="mx-4 mb-3 mt-[22px] text-lg font-extrabold tracking-[-0.02em]">Tocadas recentemente</h3>
      {recentes.length === 0 ? (
        <Aviso>Nada tocado ainda. O que você ouvir aparece aqui.</Aviso>
      ) : (
        <div className="mx-4 grid grid-cols-2 gap-3">
          {recentes.map((i) => {
            const d = i.tipo === "playlist" ? { to: "/empire-play/playlists/$id", params: { id: i.id } } : destinoDoAlbum({ id: i.id, origem: i.id.startsWith("antigo-") ? "antigo" : "atual" });
            return (
              <Link key={`${i.tipo}:${i.id}`} to={d.to as string} params={(d as { params?: never }).params} search={(d as { search?: never }).search} className={`min-w-0 text-left ${CLASSE_TOQUE}`}>
                <CapaQuadrada capa={i.capa} titulo={i.titulo} className="aspect-square w-full rounded-[18px]" />
                <b className="mt-1.5 block break-words text-[13px] font-bold leading-snug">{i.titulo}</b>
              </Link>
            );
          })}
        </div>
      )}

      <div className="mx-4 mt-4">
        <button
          type="button"
          data-inv="CA-playlists-2"
          onClick={() => {
            haptic.selection();
            void navigate({ to: "/empire-play/playlists/nova" });
          }}
          className={`flex min-h-11 w-full min-w-0 items-center justify-center gap-2 rounded-full bg-superficie-1 px-4 text-sm font-bold ${CLASSE_TOQUE}`}
        >
          <Plus aria-hidden="true" className="size-4 shrink-0" />
          <span className="min-w-0 truncate">Nova playlist</span>
        </button>
      </div>

      {aberta && (
        <Folha titulo={TITULO[aberta]} eyebrow={aberta === "minhas" || aberta === "comunidade" ? "Curadorias do Império" : undefined} inv={aberta === "minhas" || aberta === "comunidade" ? "CA-playlists-1" : undefined} aoFechar={() => setAberta(null)}>
          {(sair) => <ListaDaFolha chave={aberta} sair={sair} />}
        </Folha>
      )}
    </div>
  );
}
