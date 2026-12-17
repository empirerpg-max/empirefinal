import { comDesvio } from "@/components/Catalogo/DesvioCatalogo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ListMusic, Plus, Users } from "lucide-react";
import { api, type PlaylistPayload } from "@/lib/api";
import { useTelegramUser, haptic } from "@/lib/telegram";
import { SmartImg } from "@/components/SmartImg";

export const Route = createFileRoute("/empire-play/playlists/")({
  component: comDesvio(PlaylistsPage),
  head: () => ({
    meta: [
      { title: "Playlists — Catálogo" },
      { name: "description", content: "Crie e ouça playlists com músicas dos álbuns lançados." },
    ],
  }),
});

function playlistCover(p: PlaylistPayload): string | undefined {
  // Prioridade: capa manual → capa da 1ª faixa
  return p.capa_url || p.tracks?.[0]?.capa_url || undefined;
}

function PlaylistsPage() {
  const { user, ready } = useTelegramUser();
  const [all, setAll] = useState<PlaylistPayload[] | null>(null);
  const [tab, setTab] = useState<"comunidade" | "minhas">("comunidade");
  useEffect(() => {
    if (ready) api.listarPlaylists().then(setAll);
  }, [ready]);

  const localId = typeof window !== "undefined" ? localStorage.getItem("empire_tg_id") : null;
  const myId = localId || user?.id;

  const list = useMemo(() => {
    if (!all) return null;
    if (tab === "minhas") return all.filter((p) => myId && String(p.telegram_id) === String(myId));
    return all;
  }, [all, tab, myId]);

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <ListMusic className="size-6 text-texto-esmeralda-500" />
          <div>
            <p className="text-[10px] uppercase tracking-widest text-texto-secundario-2 font-black">Curadorias do Império</p>
            <h1 className="text-xl font-black text-texto-principal">Playlists</h1>
          </div>
        </div>
        <Link
          to="/empire-play/playlists/nova"
          className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-fundo-esmeralda-500 text-black text-xs font-black uppercase tracking-wider active:scale-95 transition-transform"
        >
          <Plus className="size-4" /> Nova
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2 p-1 bg-superficie-1 border border-linha rounded-2xl mb-5">
        <button
          onClick={() => {
            haptic.selection();
            setTab("comunidade");
          }}
          className={`py-2 rounded-xl text-[11px] font-black uppercase tracking-widest inline-flex items-center justify-center gap-1.5 transition-all ${tab === "comunidade" ? "bg-fundo-esmeralda-500 text-black" : "text-texto-secundario-4"}`}
        >
          <Users className="size-3.5" /> Comunidade
        </button>
        <button
          onClick={() => {
            haptic.selection();
            setTab("minhas");
          }}
          className={`py-2 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all ${tab === "minhas" ? "bg-fundo-esmeralda-500 text-black" : "text-texto-secundario-4"}`}
        >
          Minhas
        </button>
      </div>

      {list === null ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-16 rounded-2xl bg-superficie-1 animate-pulse" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-3xl bg-fundo-neutro-900 border border-linha p-8 text-center mt-2">
          <ListMusic className="size-10 mx-auto text-texto-neutro-600 mb-2" />
          <p className="text-sm text-texto-secundario-4">
            {tab === "minhas" ? "Você ainda não criou playlists." : "Nenhuma playlist criada ainda."}
          </p>
          <Link
            to="/empire-play/playlists/nova"
            className="inline-flex mt-4 px-4 py-2 rounded-full bg-fundo-esmeralda-500 text-black text-xs font-black uppercase"
          >
            Criar primeira
          </Link>
        </div>
      ) : (
        <div className="space-y-2">
          {list.map((p) => {
            const cover = playlistCover(p);
            return (
              <Link
                key={p.id}
                to="/empire-play/playlists/$id"
                params={{ id: p.id! }}
                className="flex items-center gap-3 p-2.5 rounded-2xl bg-fundo-neutro-900 border border-linha hover:bg-fundo-neutro-800 transition-colors"
              >
                <div className="size-14 rounded-xl bg-fundo-neutro-800 overflow-hidden grid place-items-center shrink-0">
                  {cover ? (
                    <SmartImg src={cover} size={200} alt="" className="w-full h-full object-cover" fallback={<ListMusic className="size-6 text-texto-secundario-2" />} />
                  ) : (
                    <ListMusic className="size-6 text-texto-secundario-2" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm text-texto-principal truncate">{p.titulo}</p>
                  <p className="text-xs text-texto-secundario-2 truncate">
                    {p.tracks?.length || 0} faixas
                    {tab === "comunidade" && p.owner ? ` • ${p.owner}` : ""}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
