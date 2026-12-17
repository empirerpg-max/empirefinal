import { comDesvio } from "@/components/Catalogo/DesvioCatalogo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Music, Play, MessageSquare, MoreVertical, Search } from "lucide-react";
import { type PlaylistTrack } from "@/lib/api";
import { SmartImg } from "@/components/SmartImg";
import { toPlayableTrack, toPlaylistTrack } from "@/components/EmpirePlay/mappers";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { type PlayableTrack } from "@/components/EmpirePlay/MusicPlayer";
import { AddToPlaylistSheet } from "@/components/AddToPlaylistSheet";
import { LoadErrorState } from "@/components/LoadErrorState";

export const Route = createFileRoute("/empire-play/musicas")({
  component: comDesvio(EmpirePlayMusicas),
});

function EmpirePlayMusicas() {
  const { playSong } = useEmpirePlayer();
  const [musicas, setMusicas] = useState<PlayableTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(false);
  const [menuTrack, setMenuTrack] = useState<PlaylistTrack | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  function fetchMusicas() {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setErro(false);
      try {
        const res = await fetch("/api/empire-play/musicas")
          .then((r) => r.json())
          .catch(() => null);
        if (res && res.success) {
          if (!cancelled) setMusicas((res.data || []).map(toPlayableTrack));
        } else {
          const fallback = await fetch("/api/musicas")
            .then((r) => r.json())
            .catch(() => null);
          if (fallback && fallback.success) {
            if (!cancelled) setMusicas((fallback.data || []).map(toPlayableTrack));
          } else if (!cancelled) {
            // Antes, as duas rotas falhando resultava só numa lista vazia —
            // indistinguível de "realmente não tem música nenhuma".
            setErro(true);
          }
        }
      } catch {
        if (!cancelled) setErro(true);
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }

  useEffect(() => fetchMusicas(), []);

  const filtered = searchQuery.trim()
    ? musicas.filter((m) => {
        const q = searchQuery.toLowerCase();
        return m.titulo?.toLowerCase().includes(q) || m.artista?.toLowerCase().includes(q);
      })
    : musicas;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-black text-texto-principal uppercase tracking-tight">
          Catálogo de Músicas ({filtered.length})
        </h2>
      </div>
      {!loading && !erro && musicas.length > 0 && (
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-texto-secundario-4" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Pesquisar músicas ou artistas..."
            className="w-full pl-10 pr-4 py-2.5 bg-fundo-neutro-900-80 border border-linha rounded-xl text-xs sm:text-sm text-texto-principal placeholder-neutral-500 focus:outline-none focus:border-linha-esmeralda-500 transition"
          />
        </div>
      )}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-16 bg-fundo-neutro-900-60 rounded-2xl animate-pulse border border-linha-2"
            />
          ))}
        </div>
      ) : erro ? (
        <LoadErrorState onRetry={fetchMusicas} />
      ) : musicas.length === 0 ? (
        <div className="text-center py-12 text-texto-secundario-2 text-xs italic">
          Nenhuma música disponível no momento.
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-texto-secundario-2 text-xs italic">
          Nenhuma música encontrada pra "{searchQuery}".
        </div>
      ) : (
        <div className="space-y-2">
          {/* Antes cortava em 100 silenciosamente — o cabeçalho mostrava o
              total real (ex: 342) mas só 100 apareciam na lista, sem
              nenhum aviso de que tinha mais música. */}
          {filtered.map((m, idx) => (
            <div
              key={m.id || idx}
              onClick={() => playSong(m, musicas)}
              className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-fundo-neutro-900-50 hover:bg-fundo-neutro-800 border border-linha cursor-pointer transition-all group"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span className="font-mono text-xs text-texto-secundario-2 w-6 text-center shrink-0">
                  {idx + 1}
                </span>
                <div className="size-12 rounded-xl bg-fundo-neutro-950 overflow-hidden shrink-0 border border-linha">
                  {m.capa_url ? (
                    <SmartImg
                      src={m.capa_url}
                      size={200}
                      alt={m.titulo}
                      className="size-full object-cover"
                      fallback={
                        <div className="size-full grid place-items-center text-texto-neutro-600">
                          <Music className="size-5" />
                        </div>
                      }
                    />
                  ) : (
                    <div className="size-full grid place-items-center text-texto-neutro-600">
                      <Music className="size-5" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1 pr-2">
                  <p className="font-bold text-xs sm:text-sm text-texto-principal break-words leading-snug group-hover:text-texto-esmeralda-400">
                    {m.titulo}
                  </p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <p className="text-[11px] sm:text-xs text-texto-secundario-4 break-words">
                      {m.artista}
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {m.id && (
                  <Link
                    to="/empire-play/forum"
                    search={{ tab: m.forumTab || "musicas", id: m.id }}
                    onClick={(e) => e.stopPropagation()}
                    title="Ver no Fórum"
                    className="p-2.5 rounded-xl bg-superficie-1 hover:bg-superficie-2 text-texto-secundario-4 hover:text-texto-principal transition-all"
                  >
                    <MessageSquare className="size-4" />
                  </Link>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    playSong(m, musicas);
                  }}
                  className="p-2.5 rounded-xl bg-superficie-1 hover:bg-fundo-esmeralda-500 hover:text-black text-texto-principal transition-all"
                >
                  <Play className="size-4 fill-current" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuTrack(toPlaylistTrack(m));
                  }}
                  className="p-2.5 rounded-xl bg-superficie-1 hover:bg-superficie-2 text-texto-secundario-4 hover:text-texto-principal transition-all"
                >
                  <MoreVertical className="size-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <AddToPlaylistSheet track={menuTrack} onClose={() => setMenuTrack(null)} />
    </div>
  );
}
