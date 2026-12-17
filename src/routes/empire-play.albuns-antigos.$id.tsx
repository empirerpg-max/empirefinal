import { useRegistrarHistorico } from "@/hooks/useRegistrarHistorico";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, Disc3, Play, FileText, X, MoreVertical, Pencil } from "lucide-react";
import { api, type PlaylistTrack } from "@/lib/api";
import { ehAdminPorIdLegado } from "@/components/LoginScreen";
import { SmartImg } from "@/components/SmartImg";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { useTelegramUser } from "@/lib/telegram";
import { type PlayableTrack } from "@/components/EmpirePlay/MusicPlayer";
import { AddToPlaylistSheet } from "@/components/AddToPlaylistSheet";

export const Route = createFileRoute("/empire-play/albuns-antigos/$id")({
  component: AlbumAntigoDetail,
});

function AlbumAntigoDetail() {
  const { id } = Route.useParams();
  const { playSong: tocar, currentTrack } = useEmpirePlayer();
  const registrar = useRegistrarHistorico();
  const { user } = useTelegramUser();
  const tgId = (typeof window !== "undefined" ? localStorage.getItem("empire_tg_id") : null) || user?.id || "";
  const [album, setAlbum] = useState<Awaited<ReturnType<typeof api.getAlbumAntigo>> | null | undefined>(undefined);
  const [showLyrics, setShowLyrics] = useState<number | null>(null);
  const [menuTrack, setMenuTrack] = useState<PlaylistTrack | null>(null);
  // Beta: guarda no "Continue ouvindo" (na versão anterior não faz nada).
  const playSong: typeof tocar = (t, l) => {
    tocar(t, l);
    if (album) registrar({ tipo: "album", id: `antigo-${id}`, titulo: album.titulo, capa: album.capa_url || null });
  };

  useEffect(() => {
    api.getAlbumAntigo(id).then(setAlbum);
  }, [id]);

  if (album === undefined) return <div className="h-64 rounded-3xl bg-superficie-1 animate-pulse" />;
  if (album === null)
    return (
      <div>
        <Link to="/empire-play/albuns-antigos" className="text-texto-secundario-4">
          Voltar
        </Link>
        <p className="text-texto-principal mt-2">Álbum não encontrado.</p>
      </div>
    );

  function toPlayable(f: NonNullable<typeof album>["faixas"][number]): PlayableTrack {
    return {
      titulo: f.titulo,
      artista: f.artistas || album!.artista,
      capa_url: album!.capa_url,
      drive_url: f.drive_url,
      duracao: f.duracao,
    };
  }

  return (
    <div className="-mx-3 sm:-mx-4 pb-8">
      <div
        className="px-4 pt-2 pb-6"
        style={{ background: "linear-gradient(180deg, rgba(16,185,129,0.16), transparent)" }}
      >
        <div className="flex items-center justify-between mb-4">
          <Link to="/empire-play/albuns-antigos" className="inline-flex items-center gap-1 text-texto-principal-80">
            <ChevronLeft className="size-5" />
          </Link>
          {/* o servidor ainda só aceita o id antigo aqui; unificar junto com o backend (decisão pendente do usuário) */}
          {tgId && (tgId === album.telegram_id || ehAdminPorIdLegado(tgId)) && (
            <Link
              to="/empire-play/gestao/album-antigo"
              search={{ id: album.id }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-superficie-2 text-texto-principal-80 hover:bg-superficie-4 text-xs font-bold"
            >
              <Pencil className="size-3.5" /> Editar
            </Link>
          )}
        </div>
        <div className="flex items-end gap-4">
          <div className="size-32 sm:size-40 rounded-2xl bg-fundo-neutro-800 overflow-hidden grid place-items-center shadow-2xl shrink-0">
            {album.capa_url ? (
              <SmartImg src={album.capa_url} size={500} alt="" className="w-full h-full object-cover" fallback={<Disc3 className="size-14 text-texto-secundario-2" />} />
            ) : (
              <Disc3 className="size-14 text-texto-secundario-2" />
            )}
          </div>
          <div className="flex-1 min-w-0 pb-2">
            <p className="text-[10px] uppercase font-black tracking-widest text-texto-esmeralda-500">Álbum</p>
            <h1 className="text-2xl sm:text-3xl font-black leading-tight text-texto-principal">{album.titulo}</h1>
            <p className="text-xs text-texto-secundario-4 mt-1">
              {album.artista} • {album.faixas.length} faixas
            </p>
            {album.descricao && (
              <p className="text-xs text-texto-secundario-2 mt-1 whitespace-pre-wrap break-words">{album.descricao}</p>
            )}
          </div>
        </div>
      </div>

      <ul className="px-4">
        {album.faixas.map((f, i) => {
          const active = currentTrack?.drive_url && currentTrack.drive_url === f.drive_url;
          return (
            <li
              key={i}
              onClick={() => playSong(toPlayable(f), album.faixas.map(toPlayable))}
              className={`grid grid-cols-[2.5rem_1fr_auto_auto_auto] items-center gap-3 px-2 py-2 rounded-xl cursor-pointer ${active ? "bg-fundo-esmeralda-500-10" : "hover:bg-superficie-1"}`}
            >
              <span className="text-texto-secundario-2 text-center">{f.numero || i + 1}</span>
              <div className="min-w-0">
                <p className={`font-semibold truncate text-sm ${active ? "text-texto-esmeralda-500" : "text-texto-principal"}`}>
                  {f.titulo}
                </p>
                <p className="text-xs text-texto-secundario-2 truncate">{f.artistas || album.artista}</p>
              </div>
              {f.letra && (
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
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuTrack({
                    album_id: album.id,
                    faixa_numero: f.numero || i + 1,
                    titulo: f.titulo,
                    artistas: f.artistas || album.artista,
                    drive_url: f.drive_url,
                    capa_url: album.capa_url || "",
                    duracao: f.duracao,
                    letra: f.letra || "",
                  });
                }}
                className="text-texto-secundario-2 hover:text-texto-principal"
                title="Salvar / adicionar à playlist"
              >
                <MoreVertical className="size-4" />
              </button>
              <div className={active ? "text-texto-esmeralda-500" : "text-texto-secundario-4"}>
                <Play className="size-4" fill="currentColor" />
              </div>
            </li>
          );
        })}
      </ul>

      {showLyrics !== null && album.faixas[showLyrics] && (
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
                <h3 className="text-lg font-black text-texto-principal">{album.faixas[showLyrics].titulo}</h3>
                <p className="text-xs text-texto-secundario-2">{album.faixas[showLyrics].artistas || album.artista}</p>
              </div>
              <button onClick={() => setShowLyrics(null)} className="text-texto-secundario-4 shrink-0">
                <X className="size-5" />
              </button>
            </div>
            <pre className="whitespace-pre-wrap text-sm font-sans text-texto-neutro-200">
              {album.faixas[showLyrics].letra}
            </pre>
          </div>
        </div>
      )}

      <AddToPlaylistSheet track={menuTrack} onClose={() => setMenuTrack(null)} />
    </div>
  );
}
