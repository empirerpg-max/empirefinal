import { useEffect, useMemo, useState } from "react";
import { faixas } from "@/lib/catalogo/faixas";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BannerCarousel } from "@/components/EmpirePlay/BannerCarousel";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { LoadErrorState } from "@/components/LoadErrorState";
import { Secao } from "@/components/Inicio/Secao";
import { Cartao, EsqueletoPrateleira, Prateleira, Vazio, degradeDe } from "@/components/Inicio/Prateleira";
import { chaveInicio } from "@/hooks/useDadosInicio";
import { useResumoForum } from "@/hooks/useResumoForum";
import { opcoesConsulta } from "@/lib/consultas";
import { lerLancamentosRecentes } from "@/lib/inicio/leituras";
import { lerHistorico, type ItemHistorico } from "@/lib/catalogo/historico";
import { comentadosDoCatalogo } from "@/lib/catalogo/maisComentados";
import { destinoDoAlbum } from "@/lib/catalogo/unico";
import { useAlbunsAtuais, useIndicePlaylists, usePlaylistsComunidade, useVideos } from "@/lib/catalogo/leituras";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { haptic } from "@/lib/telegram";
import { CapaQuadrada } from "./pecas";

const CATALOGO = { ...opcoesConsulta("catalogo"), retry: false } as const;

const erro = (recarregar: () => void) => (
  <div className="mx-4">
    <LoadErrorState compacto onRetry={recarregar} />
  </div>
);

function CartaoContinue({ i }: { i: ItemHistorico }) {
  const destino =
    i.tipo === "playlist"
      ? { to: "/empire-play/playlists/$id", params: { id: i.id } }
      : destinoDoAlbum({ id: i.id, origem: i.id.startsWith("antigo-") ? "antigo" : "atual" });
  return (
    <Link
      to={destino.to as string}
      params={(destino as { params?: Record<string, string> }).params as never}
      search={(destino as { search?: Record<string, string> }).search as never}
      onClick={() => haptic.selection()}
      className={`flex min-h-[56px] min-w-0 items-center gap-2 rounded-[14px] bg-superficie-1 p-1.5 text-left ${CLASSE_TOQUE}`}
    >
      <CapaQuadrada capa={i.capa} titulo={i.titulo} className="size-11 rounded-lg" tamanho={150} />
      <b className="line-clamp-2 min-w-0 flex-1 break-words text-[12.5px] font-bold leading-tight">{i.titulo}</b>
    </Link>
  );
}

/**
 * Catálogo › Início do Beta (protótipo `catalogo()` › inicio). O painel de playlists dos charts foi para
 * Charts › Ao vivo; aqui ficam o que é seu (Continue ouvindo) e o que é novo no catálogo. Cada seção lê sozinha
 * (uma falha não derruba as outras), com a MESMA chave de cache das telas que já leem a mesma API, e nada repete
 * sozinho: o índice do painel é lido UMA vez, só para o destaque do atalho "Charts ao vivo".
 */
export default function InicioCatalogo() {
  const { playVideo } = useEmpirePlayer();
  // Histórico só no navegador (localStorage): lido depois de montar para não divergir da hidratação.
  const [historico, setHistorico] = useState<ItemHistorico[]>([]);
  useEffect(() => setHistorico(lerHistorico().slice(0, 4)), []);

  const lancamentos = useQuery({ queryKey: chaveInicio("lancamentos", null), queryFn: lerLancamentosRecentes, ...CATALOGO });
  const resumo = useResumoForum();
  const albuns = useAlbunsAtuais();
  const videos = useVideos();
  const playlists = usePlaylistsComunidade();
  const indice = useIndicePlaylists();

  const comentados = useMemo(
    () =>
      comentadosDoCatalogo(
        resumo.data,
        (albuns.data ?? []).map((a) => ({ id: a.id, titulo: a.titulo, artista: a.artista, capa: a.capa, topicoId: a.topicoId })),
        (videos.data?.catalogo ?? []).map((v) => ({ id: v.id, titulo: v.titulo, artista: v.artista, capa: v.capa, topicoId: v.topicoId })),
        10,
      ),
    [resumo.data, albuns.data, videos.data],
  );

  // Clipes novos: do mais recente para o mais antigo (sem data, no fim).
  const clipes = useMemo(() => {
    const v = videos.data;
    if (!v) return [];
    const ms = (iso: string | null) => (iso && Number.isFinite(Date.parse(iso)) ? Date.parse(iso) : -Infinity);
    return v.catalogo
      .map((c, i) => ({ c, t: v.tocaveis[i], i }))
      .sort((a, b) => ms(b.c.dataIso) - ms(a.c.dataIso) || a.i - b.i)
      .slice(0, 10);
  }, [videos.data]);

  const destaque = indice.data?.destaque ?? null;
  const lista = lancamentos.data ?? [];
  const pls = playlists.data ?? [];

  return (
    <div className="min-w-0">
      <div data-inv="CA-painel-1" className="mx-4 mt-1">
        <BannerCarousel />
      </div>
      <p className="mx-4 mb-1 mt-2 text-[13px] text-texto-secundario">
        O painel de playlists dos charts foi para Charts › Ao vivo. Aqui fica o que é seu e o que é novo no catálogo.
      </p>

      {historico.length > 0 && (
        <Secao titulo="Continue ouvindo">
          <div data-secao="continue" className="mx-4 grid grid-cols-2 gap-2">
            {historico.map((i) => (
              <CartaoContinue key={`${i.tipo}:${i.id}`} i={i} />
            ))}
          </div>
        </Secao>
      )}

      <Secao titulo="Lançamentos da semana" acao={{ rotulo: "Ver todos", to: "/empire-play/buscar", search: { tipo: "albuns" } }}>
        {lancamentos.isPending ? (
          <EsqueletoPrateleira />
        ) : lancamentos.isError ? (
          erro(() => void lancamentos.refetch())
        ) : lista.length === 0 ? (
          <Vazio>Nenhum lançamento recente.</Vazio>
        ) : (
          <Prateleira rotulo="Lançamentos da semana">
            {lista.map((l) => (
              <Cartao
                key={l.id}
                capa={l.coverUrl}
                rotuloCapa={l.titulo}
                titulo={l.titulo}
                apoio={l.artista}
                para={{ to: "/empire-play/forum", search: { tab: l.tipo === "album" ? "albuns" : "musicas", id: l.id } }}
              />
            ))}
          </Prateleira>
        )}
      </Secao>

      {/* Sem resumo (falhou ou vazio) ou sem nenhum tópico casado: a prateleira some, nunca mostra lista errada. */}
      {comentados.length > 0 && (
        <Secao titulo="Mais comentados no Fórum" acao={{ rotulo: "Fórum", to: "/empire-play/forum" }}>
          <Prateleira rotulo="Mais comentados no Fórum">
            {comentados.map((c) => (
              <Cartao
                key={c.chave}
                capa={c.capa}
                rotuloCapa={c.titulo}
                titulo={c.titulo}
                apoio={`${c.total7d} ${c.total7d === 1 ? "comentário" : "comentários"} na semana`}
                para={{ to: "/empire-play/forum", search: { tab: c.tipo === "video" ? "videos" : "albuns", id: c.id } }}
              />
            ))}
          </Prateleira>
        </Secao>
      )}

      <Secao titulo="Playlists da comunidade" acao={{ rotulo: "Ver todas", to: "/empire-play/biblioteca", search: { lista: "comunidade" } }}>
        <div data-inv="CA-playlists-3">
        {playlists.isPending ? (
          <EsqueletoPrateleira />
        ) : playlists.isError ? (
          erro(() => void playlists.refetch())
        ) : pls.length === 0 ? (
          <Vazio>Nenhuma playlist criada ainda.</Vazio>
        ) : (
          <Prateleira rotulo="Playlists da comunidade">
            {pls.slice(0, 12).map((p) => (
              <Cartao
                key={p.id}
                capa={p.capa_url || p.tracks?.[0]?.capa_url || null}
                rotuloCapa={p.titulo}
                titulo={p.titulo}
                apoio={`${p.owner ? `por ${p.owner} · ` : ""}${faixas(p.tracks?.length || 0)}`}
                para={{ to: "/empire-play/playlists/$id", params: { id: p.id! } }}
              />
            ))}
          </Prateleira>
        )}
        </div>
      </Secao>

      <Secao titulo="Clipes novos" acao={{ rotulo: "Ver todos", to: "/empire-play/buscar", search: { tipo: "videos" } }}>
        {videos.isPending ? (
          <EsqueletoPrateleira largo />
        ) : videos.isError ? (
          erro(() => void videos.refetch())
        ) : clipes.length === 0 ? (
          <Vazio>Nenhum vídeo disponível no momento.</Vazio>
        ) : (
          <Prateleira largo rotulo="Clipes novos">
            {clipes.map(({ c, t }) => (
              <Cartao
                key={c.id}
                capa={c.capa}
                rotuloCapa={c.titulo}
                titulo={c.titulo}
                apoio={`${t.tipo_video ? `${t.tipo_video} · ` : ""}${c.artista}`}
                onClick={() => playVideo(t, videos.data!.tocaveis)}
              />
            ))}
          </Prateleira>
        )}
      </Secao>

      <Secao titulo="Charts ao vivo" acao={{ rotulo: "Abrir", to: "/charts" }}>
        <Link
          to="/charts"
          onClick={() => haptic.selection()}
          data-destaque={destaque ? "1" : "0"}
          className={`relative mx-4 block min-h-[120px] min-w-0 overflow-hidden rounded-[18px] p-3.5 text-left text-texto-principal ${CLASSE_TOQUE}`}
          style={{ background: `radial-gradient(120% 100% at 100% 0%, rgba(34,211,238,.45) 0%, transparent 50%), ${degradeDe(destaque?.titulo ?? "Charts ao vivo")}` }}
        >
          <span className="inline-flex items-center rounded-full bg-ao-vivo px-2.5 py-0.5 text-[11px] font-extrabold uppercase">Ao vivo</span>
          <b className="mt-2 block break-words text-[18px] font-extrabold leading-tight">
            {destaque ? `Mais quente agora: ${destaque.musica}` : indice.isPending ? "Charts ao vivo" : "Veja os charts ao vivo"}
          </b>
          {destaque && <small className="mt-1 block break-words text-[12.5px] opacity-90">{destaque.titulo}</small>}
        </Link>
      </Secao>
    </div>
  );
}
