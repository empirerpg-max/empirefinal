import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Heart, ListMusic } from "lucide-react";
import { haptic } from "@/lib/telegram";
import { api, driveImg, type PlaylistPayload, type PlaylistTrack } from "@/lib/api";
import { ScrollRow } from "@/components/ScrollRow";
import { Grupo } from "./Grupo";
import { classePilula, IndicadorPilula, RotuloPilula } from "@/components/Casca/FileiraSecao";

type LoadState<T> = { status: "loading" } | { status: "error" } | { status: "ok"; data: T };
export type AbaBiblioteca = "salvos" | "playlists";

const ABAS_BETA: { id: AbaBiblioteca; rotulo: string; icone: typeof Heart }[] = [
  { id: "salvos", rotulo: "Salvos", icone: Heart },
  { id: "playlists", rotulo: "Minhas playlists", icone: ListMusic },
];

/**
 * Biblioteca do /perfil: abas Salvos / Minhas Playlists com as listas.
 * `inicial` vem do ?biblioteca= (atalhos da barra lateral do Beta).
 * `variante="beta"`: mesmo conteúdo dentro do grupo do Meu Império, com as
 * abas numa `ScrollRow`.
 */
export function Biblioteca({
  tgId,
  inicial,
  variante = "anterior",
}: {
  tgId: string;
  inicial?: AbaBiblioteca;
  variante?: "anterior" | "beta";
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

  useEffect(() => {
    if (!tgId) return;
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

  const lista =
    libTab === "salvos" ? (
      salvos.status === "loading" ? (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <div key={i} className="h-14 rounded-2xl bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : salvos.status === "ok" && salvos.data.length > 0 ? (
        <div className="space-y-2">
          {salvos.data.map((t, i) => (
            <div
              key={`${t.drive_url}-${i}`}
              className="flex items-center gap-3 p-2.5 rounded-2xl bg-white/5 border border-white/10"
            >
              <div className="size-11 rounded-xl bg-secondary overflow-hidden flex-shrink-0 border border-white/10 grid place-items-center">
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
          <div key={i} className="h-14 rounded-2xl bg-white/5 animate-pulse" />
        ))}
      </div>
    ) : minhasPlaylists.status === "ok" && minhasPlaylists.data.length > 0 ? (
      <div className="space-y-2">
        {minhasPlaylists.data.map((p) => (
          <Link
            key={p.id}
            to="/empire-play/playlists/$id"
            params={{ id: p.id! }}
            onClick={() => haptic.selection()}
            className="flex items-center gap-3 p-2.5 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/[0.08] transition-all"
          >
            <div className="size-11 rounded-xl bg-secondary overflow-hidden flex-shrink-0 border border-white/10 grid place-items-center">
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
    ) : (
      <Link
        to="/empire-play/playlists/nova"
        onClick={() => haptic.selection()}
        className="w-full p-6 rounded-2xl bg-card/50 border-2 border-dashed border-primary/20 flex flex-col items-center text-center hover:bg-primary/5 transition-all"
      >
        <ListMusic className="size-8 text-primary mb-2" />
        <p className="text-sm font-black uppercase">Crie sua primeira playlist</p>
      </Link>
    );

  if (variante === "beta") {
    return (
      <Grupo titulo="Biblioteca" id="biblioteca" ordem={5}>
        <div className="min-w-0 p-3 space-y-3">
          <ScrollRow rotulo="Biblioteca" selecionado={libTab}>
            {ABAS_BETA.map((a) => (
              <div key={a.id} data-scroll-item={a.id} className="shrink-0 pr-2">
                <button
                  type="button"
                  aria-pressed={libTab === a.id}
                  onClick={() => {
                    haptic.selection();
                    setLibTab(a.id);
                  }}
                  className={classePilula(libTab === a.id)}
                >
                  <IndicadorPilula ativa={libTab === a.id} grupo="biblioteca" />
                  <RotuloPilula>
                    <span className="inline-flex items-center gap-1.5">
                      <a.icone className="size-4 shrink-0" aria-hidden="true" />
                      {a.rotulo}
                    </span>
                  </RotuloPilula>
                </button>
              </div>
            ))}
          </ScrollRow>
          {lista}
        </div>
      </Grupo>
    );
  }

  return (
    <section className="mb-8">
      <div className="grid grid-cols-2 gap-2 p-1 bg-white/5 border border-white/10 rounded-2xl mb-3">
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
