import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Heart, ListMusic } from "lucide-react";
import { LoadErrorState } from "@/components/LoadErrorState";
import { haptic } from "@/lib/telegram";
import { api, driveImg, type PlaylistPayload, type PlaylistTrack } from "@/lib/api";

type LoadState<T> = { status: "loading" } | { status: "error" } | { status: "ok"; data: T };
export type AbaBiblioteca = "salvos" | "playlists";

/**
 * Biblioteca do /perfil (versão anterior): abas Salvos / Minhas Playlists com as listas.
 * `inicial` vem do ?biblioteca=. No Beta a Biblioteca completa mora no Catálogo
 * (decisão do dono, 06/12); o Meu Império só tem uma linha que leva até ela.
 */
export function Biblioteca({
  tgId,
  inicial,
}: {
  tgId: string;
  inicial?: AbaBiblioteca;
}) {
  const [libTab, setLibTab] = useState<AbaBiblioteca>(inicial ?? "salvos");
  // Trocar o ?biblioteca= com a tela já aberta (atalho da barra lateral).
  useEffect(() => {
    if (inicial) setLibTab(inicial);
  }, [inicial]);
  const [salvos, setSalvos] = useState<LoadState<PlaylistTrack[]>>({ status: "loading" });
  const [minhasPlaylists, setMinhasPlaylists] = useState<LoadState<PlaylistPayload[]>>({
    status: "loading",
  });

  // Carga das duas listas numa função só, porque o estado de erro precisa de um
  // "Tentar novamente" que refaça a leitura (unslop, 15/12: as duas listas já
  // gravavam `status: "error"` mas nenhuma o desenhava, e a falha de leitura
  // aparecia para o jogador como "não tem nada aqui").
  const carregar = useCallback(() => {
    if (!tgId) return;
    setSalvos({ status: "loading" });
    setMinhasPlaylists({ status: "loading" });
    api
      .listarSalvos(tgId)
      .then((d) => setSalvos({ status: "ok", data: d }))
      .catch(() => setSalvos({ status: "error" }));
    api
      .listarPlaylists()
      .then((all) =>
        setMinhasPlaylists({
          status: "ok",
          data: all.filter((p) => String(p.telegram_id) === String(tgId)),
        }),
      )
      .catch(() => setMinhasPlaylists({ status: "error" }));
  }, [tgId]);
  useEffect(carregar, [carregar]);

  // `navegar` (só Beta, dentro da folha): o link não navega sozinho; a folha
  // sai do histórico antes (fechar(depois)). Sem ele, o <Link> de hoje.
  const aoTocarLink = (navegar?: () => void) => (e: { preventDefault: () => void; button?: number; metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean; altKey?: boolean }) => {
    haptic.selection();
    if (!navegar || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navegar();
  };
  const renderLista = (aba: AbaBiblioteca, navegar?: (destino: { to: string; params?: Record<string, string> }) => void) =>
    aba === "salvos" ? (
      salvos.status === "loading" ? (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <div key={i} className="h-14 rounded-2xl bg-superficie-1 animate-pulse" />
          ))}
        </div>
      ) : salvos.status === "ok" && salvos.data.length > 0 ? (
        <div className="space-y-2">
          {salvos.data.map((t, i) => (
            <div
              key={`${t.drive_url}-${i}`}
              className="flex items-center gap-3 p-2.5 rounded-2xl bg-superficie-1 border border-linha"
            >
              <div className="size-11 rounded-xl bg-secondary overflow-hidden flex-shrink-0 border border-linha grid place-items-center">
                {t.capa_url ? (
                  <img
                    src={driveImg(t.capa_url, 100)}
                    className="w-full h-full object-cover"
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <Heart className="size-4 text-muted-foreground" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate">{t.titulo}</p>
                <p className="text-[11px] text-muted-foreground truncate">{t.artistas}</p>
              </div>
            </div>
          ))}
        </div>
      ) : salvos.status === "error" ? (
        <LoadErrorState onRetry={carregar} />
      ) : (
        <div className="w-full p-6 rounded-2xl bg-card/50 border-2 border-dashed border-primary/20 flex flex-col items-center text-center">
          <Heart className="size-8 text-primary mb-2" />
          <p className="text-sm font-black uppercase">Nenhuma faixa salva ainda</p>
          <p className="text-[11px] text-muted-foreground mt-1">
            Toque no ⋮ de uma faixa e escolha "Salvar em Suas Curtidas".
          </p>
        </div>
      )
    ) : minhasPlaylists.status === "loading" ? (
      <div className="space-y-2">
        {[1, 2].map((i) => (
          <div key={i} className="h-14 rounded-2xl bg-superficie-1 animate-pulse" />
        ))}
      </div>
    ) : minhasPlaylists.status === "ok" && minhasPlaylists.data.length > 0 ? (
      <div className="space-y-2">
        {minhasPlaylists.data.map((p) => (
          <Link
            key={p.id}
            to="/empire-play/playlists/$id"
            params={{ id: p.id! }}
            onClick={aoTocarLink(navegar && (() => navegar({ to: "/empire-play/playlists/$id", params: { id: p.id! } })))}
            className="flex items-center gap-3 p-2.5 rounded-2xl bg-superficie-1 border border-linha hover:bg-white/[0.08] transition-all"
          >
            <div className="size-11 rounded-xl bg-secondary overflow-hidden flex-shrink-0 border border-linha grid place-items-center">
              {p.capa_url ? (
                <img
                  src={driveImg(p.capa_url, 100)}
                  className="w-full h-full object-cover"
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <ListMusic className="size-4 text-muted-foreground" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold truncate">{p.titulo}</p>
              <p className="text-[11px] text-muted-foreground truncate">
                {p.tracks?.length || 0} faixas
              </p>
            </div>
            <ChevronRight className="size-4 text-muted-foreground" />
          </Link>
        ))}
      </div>
    ) : minhasPlaylists.status === "error" ? (
      <LoadErrorState onRetry={carregar} />
    ) : (
      <Link
        to="/empire-play/playlists/nova"
        onClick={aoTocarLink(navegar && (() => navegar({ to: "/empire-play/playlists/nova" })))}
        className="w-full p-6 rounded-2xl bg-card/50 border-2 border-dashed border-primary/20 flex flex-col items-center text-center hover:bg-primary/5 transition-all"
      >
        <ListMusic className="size-8 text-primary mb-2" />
        <p className="text-sm font-black uppercase">Crie sua primeira playlist</p>
      </Link>
    );

  const lista = renderLista(libTab);

  return (
    <section className="mb-8">
      <div className="grid grid-cols-2 gap-2 p-1 bg-superficie-1 border border-linha rounded-2xl mb-3">
        <button
          onClick={() => {
            haptic.selection();
            setLibTab("salvos");
          }}
          className={`py-2 rounded-xl text-[11px] font-black uppercase tracking-widest inline-flex items-center justify-center gap-1.5 transition-all ${libTab === "salvos" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
        >
          <Heart className="size-3.5" /> Salvos
        </button>
        <button
          onClick={() => {
            haptic.selection();
            setLibTab("playlists");
          }}
          className={`py-2 rounded-xl text-[11px] font-black uppercase tracking-widest inline-flex items-center justify-center gap-1.5 transition-all ${libTab === "playlists" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
        >
          <ListMusic className="size-3.5" /> Minhas Playlists
        </button>
      </div>
      {lista}
    </section>
  );
}
