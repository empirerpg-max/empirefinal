import { useRegistrarHistorico } from "@/hooks/useRegistrarHistorico";
import { SalvarSoNoBeta } from "@/components/Catalogo/beta/BotaoSalvar";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, Play, ListMusic, Edit, Trash2, FileText, X } from "lucide-react";
import { api, driveImg, type PlaylistPayload, type PlaylistTrack } from "@/lib/api";
import { getStoredLogin, isAdminLogin } from "@/components/LoginScreen";
import { SmartImg } from "@/components/SmartImg";
import { useTelegramUser } from "@/lib/telegram";
import { notify } from "@/lib/notify";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { type PlayableTrack } from "@/components/EmpirePlay/MusicPlayer";

function toPlayableTrack(t: PlaylistTrack): PlayableTrack {
  return {
    titulo: t.titulo,
    artista: t.artistas,
    capa_url: t.capa_url,
    drive_url: t.drive_url,
    duracao: t.duracao,
  };
}

export const Route = createFileRoute("/empire-play/playlists/$id")({ component: PlaylistView });

function PlaylistView() {
  const { id } = Route.useParams();
  const { user } = useTelegramUser();
  const navigate = useNavigate();
  const { playSong: tocar, currentTrack } = useEmpirePlayer();
  const registrar = useRegistrarHistorico();
  const [pl, setPl] = useState<PlaylistPayload | null | undefined>(undefined);
  const [showLyrics, setShowLyrics] = useState<number | null>(null);
  // Beta: guarda no "Continue ouvindo" (na versão anterior não faz nada).
  const playSong: typeof tocar = (t, l) => {
    tocar(t, l);
    if (pl) registrar({ tipo: "playlist", id, titulo: pl.titulo, capa: pl.capa_url || pl.tracks?.[0]?.capa_url || null });
  };

  useEffect(() => {
    api.getPlaylist(id).then(setPl);
  }, [id]);

  async function excluir() {
    if (!confirm("Excluir essa playlist?")) return;
    const r = (await api.excluirPlaylist(id, user?.id)) as string;
    const { ok } = notify(r, { successFallback: "Playlist excluída." });
    if (ok) navigate({ to: "/empire-play/playlists" });
  }

  if (pl === undefined)
    return (
      <div>
        <div className="h-64 rounded-3xl bg-superficie-1 animate-pulse" />
      </div>
    );
  if (pl === null)
    return (
      <div>
        <Link to="/empire-play/playlists" className="text-texto-secundario-4">
          Voltar
        </Link>
        <p className="text-texto-principal mt-2">Playlist não encontrada.</p>
      </div>
    );

  const localId = typeof window !== "undefined" ? localStorage.getItem("empire_tg_id") : null;
  // Dono da playlist ou admin (critério único isAdminLogin, LoginScreen.tsx).
  // A parte "admin" só vale com localId, como antes (sem ele não havia bypass).
  const isOwner =
    (pl.telegram_id && String(pl.telegram_id) === String(localId)) ||
    (!!localId && isAdminLogin(getStoredLogin(), localId));

  return (
    <div className="-mx-3 sm:-mx-4 pb-8">
      <div
        className="px-4 pt-2 pb-6"
        style={{ background: "linear-gradient(180deg, rgba(16,185,129,0.16), transparent)" }}
      >
        <Link to="/empire-play/playlists" className="inline-flex items-center gap-1 text-texto-principal-80 mb-4">
          <ChevronLeft className="size-5" />
        </Link>
        <div className="flex items-end gap-4">
          <div className="size-32 sm:size-40 rounded-2xl bg-fundo-neutro-800 overflow-hidden grid place-items-center shadow-2xl shrink-0">
            {pl.capa_url ? (
              <SmartImg src={pl.capa_url} size={500} alt="" className="w-full h-full object-cover" fallback={<ListMusic className="size-14 text-texto-secundario-2" />} />
            ) : (
              <ListMusic className="size-14 text-texto-secundario-2" />
            )}
          </div>
          <div className="flex-1 min-w-0 pb-2">
            <p className="text-[10px] uppercase font-black tracking-widest text-texto-esmeralda-500">Playlist</p>
            <h1 className="text-2xl sm:text-3xl font-black leading-tight text-texto-principal">{pl.titulo}</h1>
            <p className="text-xs text-texto-secundario-4 mt-1">
              {pl.owner} • {pl.tracks.length} faixas
            </p>
            {pl.descricao && (
              <p className="text-xs text-texto-secundario-2 mt-1 whitespace-pre-wrap break-words">{pl.descricao}</p>
            )}
          </div>
        </div>
        {isOwner && (
          <div className="flex gap-2 mt-4">
            <Link
              to="/empire-play/playlists/$id/editar"
              params={{ id }}
              className="px-3 py-2 rounded-full bg-superficie-1 border border-linha text-xs font-bold text-texto-principal inline-flex items-center gap-1"
            >
              <Edit className="size-3.5" /> Editar
            </Link>
            <button
              onClick={excluir}
              className="px-3 py-2 rounded-full bg-superficie-1 border border-linha text-xs font-bold inline-flex items-center gap-1 text-texto-vermelho-400"
            >
              <Trash2 className="size-3.5" /> Excluir
            </button>
          </div>
        )}
        {!isOwner && (
          <SalvarSoNoBeta
            className="mt-3 !w-auto gap-1.5 px-3"
            item={{ tipo: "playlist", ref: id, titulo: pl.titulo, capa: pl.capa_url || pl.tracks?.[0]?.capa_url || null }}
          />
        )}
      </div>
      <ul className="px-4">
        {pl.tracks.map((t, i) => {
          const active = currentTrack?.drive_url && currentTrack.drive_url === t.drive_url;
          return (
            <li
              key={i}
              onClick={() => playSong(toPlayableTrack(t), pl.tracks.map(toPlayableTrack))}
              className={`grid grid-cols-[2.5rem_1fr_auto_auto] items-center gap-3 px-2 py-2 rounded-xl cursor-pointer ${active ? "bg-fundo-esmeralda-500-10" : "hover:bg-superficie-1"}`}
            >
              <div className="size-10 grid place-items-center">
                {t.capa_url ? (
                  <SmartImg src={t.capa_url} size={80} alt="" className="size-10 rounded-lg object-cover" fallback={<span className="text-texto-secundario-2">{i + 1}</span>} />
                ) : (
                  <span className="text-texto-secundario-2">{i + 1}</span>
                )}
              </div>
              <div className="min-w-0">
                <p className={`font-semibold truncate text-sm ${active ? "text-texto-esmeralda-500" : "text-texto-principal"}`}>
                  {t.titulo}
                </p>
                <p className="text-xs text-texto-secundario-2 truncate">{t.artistas}</p>
              </div>
              {t.letra && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowLyrics(i);
                  }}
                  className="text-texto-secundario-2 hover:text-texto-principal"
                  title="Ver letra"
                >
                  <FileText className="size-4" />
                </button>
              )}
              <div className={active ? "text-texto-esmeralda-500" : "text-texto-secundario-4"}>
                <Play className="size-4" fill="currentColor" />
              </div>
            </li>
          );
        })}
      </ul>

      {showLyrics !== null && pl.tracks[showLyrics] && (
        <div
          onClick={() => setShowLyrics(null)}
          className="fixed inset-0 z-50 bg-veu-90 grid place-items-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-fundo-neutro-900 border border-linha rounded-2xl max-w-lg w-full max-h-[80vh] overflow-y-auto p-6"
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <p className="text-[10px] uppercase font-black tracking-widest text-texto-esmeralda-500">Letra</p>
                <h3 className="text-lg font-black text-texto-principal">{pl.tracks[showLyrics].titulo}</h3>
                <p className="text-xs text-texto-secundario-2">{pl.tracks[showLyrics].artistas}</p>
              </div>
              <button onClick={() => setShowLyrics(null)} className="text-texto-secundario-4 shrink-0">
                <X className="size-5" />
              </button>
            </div>
            <pre className="whitespace-pre-wrap text-sm font-sans text-texto-neutro-200">
              {pl.tracks[showLyrics].letra}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
