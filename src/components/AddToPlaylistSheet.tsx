import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Heart, ListMusic, Plus, X, Check, Loader2 } from "lucide-react";
import { api, type PlaylistPayload, type PlaylistTrack } from "@/lib/api";
import { SmartImg } from "@/components/SmartImg";
import { useTelegramUser, haptic } from "@/lib/telegram";

export function AddToPlaylistSheet({
  track,
  onClose,
}: {
  track: PlaylistTrack | null;
  onClose: () => void;
}) {
  const { user } = useTelegramUser();
  const tgId = (typeof window !== "undefined" ? localStorage.getItem("empire_tg_id") : null) || user?.id || "";
  const [myPlaylists, setMyPlaylists] = useState<PlaylistPayload[] | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");

  useEffect(() => {
    if (!track || !tgId) return;
    api.listarPlaylists().then((all) => {
      setMyPlaylists(all.filter((p) => String(p.telegram_id) === String(tgId)));
    });
    api.listarSalvos(tgId).then((salvos) => {
      setIsSaved(salvos.some((s) => s.drive_url === track.drive_url));
    });
  }, [track, tgId]);

  if (!track) return null;

  async function toggleSalvo() {
    if (!tgId || !track) return;
    haptic.selection();
    if (isSaved) {
      setIsSaved(false);
      await api.removerSalvo(tgId, track.drive_url);
    } else {
      setIsSaved(true);
      await api.salvarFaixa(tgId, track);
    }
  }

  async function addToPlaylist(pl: PlaylistPayload) {
    if (!track || busyId) return;
    setBusyId(pl.id!);
    const already = pl.tracks.some((t) => t.drive_url === track.drive_url);
    if (!already) {
      const payload: PlaylistPayload = { ...pl, tracks: [...pl.tracks, track] };
      await api.salvarPlaylist(payload, tgId);
    }
    setBusyId(null);
    setAddedId(pl.id!);
    haptic.success();
    setTimeout(() => setAddedId(null), 1200);
  }

  async function createWithTrack() {
    if (!newTitle.trim() || !track || creating) return;
    setCreating(true);
    const payload: PlaylistPayload = {
      titulo: newTitle.trim(),
      owner: user?.name || "Player",
      telegram_id: tgId,
      tracks: [track],
      data: new Date().toISOString().slice(0, 10),
    };
    const res = await api.salvarPlaylist(payload, tgId);
    setCreating(false);
    if ((res as any)?.ok) {
      haptic.success();
      setNewTitle("");
      const all = await api.listarPlaylists();
      setMyPlaylists(all.filter((p) => String(p.telegram_id) === String(tgId)));
    }
  }

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center bg-veu-70 backdrop-blur-sm" onClick={onClose}>
        <motion.div
          initial={{ y: 200 }}
          animate={{ y: 0 }}
          exit={{ y: 200 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-fundo-neutro-900 border-t sm:border border-linha rounded-t-[1.75rem] sm:rounded-[1.75rem] p-5 sm:p-6 max-w-sm w-full shadow-2xl max-h-[85vh] overflow-y-auto"
        >
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-base font-black uppercase text-texto-sobre-midia truncate pr-2">{track.titulo}</h2>
            <button
              onClick={onClose}
              className="size-8 shrink-0 rounded-full bg-superficie-1 border border-linha grid place-items-center active:scale-90 transition-transform"
            >
              <X className="size-4" />
            </button>
          </div>

          <button
            onClick={toggleSalvo}
            className="w-full flex items-center gap-3 p-3 rounded-2xl bg-superficie-1 border border-linha mb-4 active:scale-[0.98] transition-transform"
          >
            <Heart className={`size-5 ${isSaved ? "fill-icone-esmeralda-500 text-texto-esmeralda-500" : "text-texto-secundario-4"}`} />
            <span className="text-sm font-bold text-texto-sobre-midia">
              {isSaved ? "Salvo em Suas Curtidas" : "Salvar em Suas Curtidas"}
            </span>
          </button>

          <p className="text-[10px] uppercase tracking-widest text-texto-secundario-2 font-black mb-2">
            Adicionar à playlist
          </p>

          <div className="space-y-1.5 mb-4 max-h-60 overflow-y-auto">
            {myPlaylists === null ? (
              <div className="h-12 rounded-xl bg-superficie-1 animate-pulse" />
            ) : myPlaylists.length === 0 ? (
              <p className="text-xs text-texto-secundario-2 py-2">Você ainda não tem playlists.</p>
            ) : (
              myPlaylists.map((pl) => {
                const already = pl.tracks.some((t) => t.drive_url === track.drive_url);
                return (
                  <button
                    key={pl.id}
                    onClick={() => addToPlaylist(pl)}
                    disabled={busyId === pl.id}
                    className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-superficie-1 transition-colors"
                  >
                    <div className="size-10 rounded-lg bg-fundo-neutro-800 overflow-hidden grid place-items-center shrink-0">
                      {pl.capa_url ? (
                        <SmartImg src={pl.capa_url} size={100} alt="" className="w-full h-full object-cover" fallback={<ListMusic className="size-4 text-texto-secundario-2" />} />
                      ) : (
                        <ListMusic className="size-4 text-texto-secundario-2" />
                      )}
                    </div>
                    <span className="text-sm font-bold text-texto-principal truncate flex-1 text-left">{pl.titulo}</span>
                    {busyId === pl.id ? (
                      <Loader2 className="size-4 animate-spin text-texto-secundario-4" />
                    ) : addedId === pl.id || already ? (
                      <Check className="size-4 text-texto-esmeralda-500" />
                    ) : (
                      <Plus className="size-4 text-texto-secundario-4" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          <div className="flex gap-2">
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Nova playlist com essa faixa"
              className="flex-1 bg-superficie-1 border border-linha rounded-xl px-3 py-2.5 text-sm text-texto-principal placeholder-neutral-500 outline-none"
            />
            <button
              onClick={createWithTrack}
              disabled={!newTitle.trim() || creating}
              className="px-4 rounded-xl bg-fundo-esmeralda-500 text-black font-black text-xs uppercase disabled:opacity-40"
            >
              {creating ? <Loader2 className="size-4 animate-spin" /> : "Criar"}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
