import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Flame, Sparkles, Music, Film, Play, Search, ChevronLeft, X, MoreVertical, RotateCw, Radio } from "lucide-react";
import { type PlaylistTrack } from "@/lib/api";
import { SmartImg } from "@/components/SmartImg";
import { AddToPlaylistSheet } from "@/components/AddToPlaylistSheet";
import { DynamicCoverCard, type CoverPlatform } from "@/components/EmpirePlay/DynamicCoverCard";
import { toPlayableTrack, toPlaylistTrack } from "@/components/EmpirePlay/mappers";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { type PlayableTrack } from "@/components/EmpirePlay/MusicPlayer";
import type { TelaProps } from "@/components/EmpirePlay/TelaPlaylist";
import { VitrineClipes } from "@/components/EmpirePlay/VitrineClipes";
import { getPlaylist, plataformaDoId, type FaixaPlaylist, type Playlist } from "@/lib/playlistsEmpirePlay";

/** Intervalo de atualização das playlists ao vivo (mesmo cache do servidor). */
const ATUALIZAR_MS = 30_000;

// Títulos e nomes sempre completos: quebram linha em qualquer ponto se
// preciso, nunca "…" (CLAUDE.md + pedido do usuário).
const QUEBRA = "[overflow-wrap:anywhere]";

/**
 * Reconcilia a lista nova com a atual pela `chave` estável: faixa que não
 * mudou mantém o MESMO objeto (React não re-renderiza capa/linha à toa).
 * A fila que está tocando não é tocada aqui — ela vive no PlayerContext e
 * só muda quando o usuário toca algo.
 */
function reconciliar(atual: Playlist | null, nova: Playlist): Playlist {
  if (!atual || atual.id !== nova.id) return nova;
  const antigas = new Map(atual.faixas.map((f) => [f.chave, f]));
  const faixas = nova.faixas.map((f) => {
    const velha = antigas.get(f.chave);
    return velha && JSON.stringify(velha) === JSON.stringify(f) ? velha : f;
  });
  return { ...nova, faixas };
}

/** Faixa do catálogo pronta pro player (capa do chart como reserva). */
function faixaTocavel(f: FaixaPlaylist): PlayableTrack | null {
  if (!f.tocavel || !f.musica) return null;
  const t = toPlayableTrack(f.musica);
  return { ...t, capa_url: t.capa_url || f.capa_url || undefined };
}

/** "187.049.605" -> 187049605 (só os dígitos, como `parseNum` do Ao vivo de hoje). */
export function numeroDoValor(v: unknown): number {
  const n = Number(String(v ?? "").replace(/[^\d]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

interface Props {
  /** Id da playlist aberta ("ao-vivo:spotify", "pais:apple:BRASIL", "semana:hot"...). */
  id: string;
  onFechar: () => void;
}

/**
 * Tela cheia de uma playlist do Empire Play. Carrega por id, recarrega a
 * cada 30 s se for ao vivo (só com a aba visível) e escolhe o layout pela
 * plataforma: YouTube → vitrine de clipes; demais → lista de áudio.
 */
/**
 * Cópia da `TelaPlaylist` de hoje para o Ao vivo do Beta (mesmos dados, API, intervalo de 30 s e pausas, e voltar),
 * mais a barra fina de AV-11. Duplicação de propósito: a original não pode mudar (versão anterior idêntica); sai na fase 6.
 */
export function TelaPlaylistAoVivo({ id, onFechar }: Props) {
  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [erro, setErro] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const seqRef = useRef(0);

  const carregar = useCallback(
    (inicial: boolean) => {
      const seq = ++seqRef.current;
      if (inicial) setErro(false);
      getPlaylist(id)
        .then((p) => {
          if (seq !== seqRef.current) return;
          setPlaylist((atual) => reconciliar(atual, p));
          setErro(false);
        })
        .catch((err) => {
          if (seq !== seqRef.current) return;
          console.warn("[TelaPlaylist] Erro ao carregar playlist:", err);
          // Falha numa atualização ao vivo mantém a lista que já está na tela.
          if (inicial) setErro(true);
        });
    },
    [id],
  );

  // Abertura (ou "Tentar novamente"): começa do zero.
  useEffect(() => {
    setPlaylist(null);
    carregar(true);
    return () => {
      seqRef.current++;
    };
  }, [carregar, tentativa]);

  // Ao vivo: recarrega a cada 30 s enquanto a tela está aberta e visível;
  // ao voltar pra aba depois de 30 s parada, atualiza na hora.
  const aoVivo = !!playlist?.aoVivo;
  useEffect(() => {
    if (!aoVivo) return;
    let ultima = Date.now();
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - ultima < ATUALIZAR_MS - 500) return;
      ultima = Date.now();
      carregar(false);
    };
    const timer = window.setInterval(tick, ATUALIZAR_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [aoVivo, carregar]);

  const props: TelaProps = {
    id,
    playlist,
    erro,
    onTentarDeNovo: () => setTentativa((n) => n + 1),
    onFechar,
  };

  // Playlists do YouTube abrem na vitrine de clipes (já no carregamento/erro,
  // pelo id, pra tela não trocar de layout quando os dados chegam).
  if ((playlist?.plataforma ?? plataformaDoId(id)) === "youtube") return <VitrineClipes {...props} />;

  return <ListaAudioPlaylistBeta {...props} />;
}


function ListaAudioPlaylistBeta({ id, playlist, erro, onTentarDeNovo, onFechar }: TelaProps) {
  const { currentTrack, playSong } = useEmpirePlayer();
  const [busca, setBusca] = useState("");
  const [menuTrack, setMenuTrack] = useState<PlaylistTrack | null>(null);

  useEffect(() => setBusca(""), [id]);

  const faixas = playlist?.faixas ?? [];

  // Faixa tocável de cada chave (memo por objeto: a reconciliação mantém o
  // mesmo objeto quando a faixa não mudou).
  const linhas = useMemo(
    () => faixas.map((f) => ({ faixa: f, track: faixaTocavel(f) })),
    [faixas],
  );
  // Fila = só as tocáveis, na ordem da playlist (pula "Sem áudio no catálogo").
  const fila = useMemo(
    () => linhas.map((l) => l.track).filter((t): t is PlayableTrack => t !== null),
    [linhas],
  );
  const semAudio = faixas.length - fila.length;
  // AV-11: barra fina sob cada linha, proporcional ao maior valor da lista (como o "Ao vivo" de hoje, charts.tsx).
  const maiorValor = Math.max(1, ...faixas.map((f) => numeroDoValor(f.valor)));

  const q = busca.toLowerCase().trim();
  const visiveis = q
    ? linhas.filter(
        ({ faixa }) =>
          faixa.titulo.toLowerCase().includes(q) || faixa.artista.toLowerCase().includes(q),
      )
    : linhas;

  const plataforma = playlist?.plataforma ?? plataformaDoId(id);
  const coverPlatform: CoverPlatform = plataforma ?? (id === "semana:hot" ? "hot" : "spotify");
  const gradient =
    plataforma === "spotify"
      ? "from-fundo-esmeralda-800-60"
      : plataforma === "apple"
        ? "from-fundo-rosado-800-60"
        : plataforma === "youtube"
          ? "from-fundo-vermelho-900-60"
          : "from-fundo-roxo-800-60";
  const PlatformIcon =
    plataforma === "spotify" ? Flame : plataforma === "apple" ? Music : plataforma === "youtube" ? Film : Sparkles;
  const titulo = playlist?.titulo ?? (erro ? "Playlist" : "Carregando playlist");

  return (
    <div className="fixed inset-0 z-[140] bg-fundo-neutro-950 flex flex-col transition-all duration-300 ease-out animate-in slide-in-from-right overflow-hidden">
      {/* Hero — capa grande + título completo */}
      <div className={`relative shrink-0 overflow-hidden bg-gradient-to-b ${gradient} to-fundo-neutro-950`}>
        <button
          type="button"
          onClick={onFechar}
          aria-label="Voltar"
          style={{ top: "max(1rem, calc(env(safe-area-inset-top) + 0.6rem))" }}
          className="absolute left-4 z-10 size-10 rounded-full bg-veu-60 hover:bg-veu-80 backdrop-blur-sm text-texto-sobre-midia grid place-items-center shadow-lg transition"
        >
          <ChevronLeft className="size-5 shrink-0" />
        </button>
        <div className="flex items-end gap-4 sm:gap-5 px-5 sm:px-8 pt-16 pb-5">
          <div className="relative size-28 sm:size-40 rounded-xl shadow-2xl overflow-hidden shrink-0 bg-fundo-neutro-800">
            {playlist?.capa_url ? (
              <SmartImg
                src={playlist.capa_url}
                size={400}
                alt=""
                className="absolute inset-0 size-full object-cover"
                fallback={<DynamicCoverCard platform={coverPlatform} className="absolute inset-0" />}
              />
            ) : (
              <DynamicCoverCard platform={coverPlatform} className="absolute inset-0" />
            )}
          </div>
          <div className="flex-1 min-w-0 pb-1">
            <p className="flex flex-wrap items-center gap-2 text-[10px] font-black uppercase tracking-widest text-texto-principal-60">
              <span>Playlist</span>
              {playlist?.aoVivo && (
                <span className="inline-flex items-center gap-1 rounded-full bg-fundo-vermelho-500-90 px-2 py-0.5 text-[9px] text-texto-sobre-midia">
                  <Radio className="size-3 shrink-0" />
                  <span>Ao vivo</span>
                </span>
              )}
            </p>
            <h1 className={`text-2xl sm:text-4xl font-black text-texto-principal leading-[1.05] tracking-tight ${QUEBRA}`}>
              {titulo}
            </h1>
            {playlist?.subtitulo && (
              <p className={`text-xs text-texto-principal-70 mt-1.5 ${QUEBRA}`}>{playlist.subtitulo}</p>
            )}
            {playlist && (
              <p className="text-[11px] sm:text-xs text-texto-principal-60 mt-1.5 flex flex-wrap items-center gap-x-1.5">
                <PlatformIcon className="size-3.5 shrink-0" />
                <span>{faixas.length} músicas</span>
                {semAudio > 0 && <span className="text-texto-principal-40">· {semAudio} sem áudio</span>}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Barra de ações */}
      <div className="flex items-center gap-3 px-5 sm:px-8 py-4 bg-fundo-neutro-950 border-b border-linha-2 shrink-0">
        <button
          type="button"
          aria-label="Tocar playlist"
          onClick={() => {
            if (fila.length > 0) playSong(fila[0], fila);
          }}
          disabled={fila.length === 0}
          className="size-12 sm:size-14 shrink-0 rounded-full bg-fundo-esmeralda-500 hover:bg-fundo-esmeralda-400 disabled:opacity-30 disabled:pointer-events-none text-black grid place-items-center shadow-lg shadow-fundo-esmeralda-500-20 active:scale-95 transition"
        >
          <Play className="size-5 sm:size-6 fill-black ml-0.5 shrink-0" />
        </button>
        <div className="flex items-center gap-2 flex-1 min-w-0 bg-superficie-1 rounded-xl px-3 py-2.5">
          <Search className="size-4 text-texto-secundario-2 shrink-0" />
          {/* `aria-label`: sem ele quem usa leitor de tela ouve só "editar texto" — o placeholder
              some assim que a pessoa digita e não conta como rótulo (unslop, 15/12). */}
          <input
            type="text"
            aria-label="Pesquisar nesta lista"
            placeholder="Pesquisar nesta lista..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="w-full bg-transparent text-xs text-texto-principal placeholder-neutral-500 focus:outline-none min-w-0"
          />
        </div>
        <button
          type="button"
          aria-label="Fechar"
          onClick={onFechar}
          className="p-2.5 rounded-full bg-superficie-1 hover:bg-superficie-2 text-texto-secundario-4 hover:text-texto-principal transition shrink-0"
        >
          <X className="size-5 shrink-0" />
        </button>
      </div>

      {/* Faixas */}
      <div className="flex-1 overflow-y-auto px-2 sm:px-6 py-3">
        {!playlist && erro ? (
          <div className="flex flex-col items-center gap-3 py-20 text-center">
            <p className="text-texto-secundario-4 font-bold text-xs">Não foi possível carregar a playlist.</p>
            <button
              type="button"
              onClick={onTentarDeNovo}
              className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full border border-linha bg-superficie-1 px-4 py-2 text-xs font-black text-texto-principal hover:bg-superficie-2 active:scale-95 transition"
            >
              <RotateCw className="size-3.5 shrink-0" />
              <span className="truncate">Tentar novamente</span>
            </button>
          </div>
        ) : !playlist ? (
          <div className="text-center py-20 text-texto-secundario-2 font-bold text-xs">Carregando playlist...</div>
        ) : visiveis.length === 0 ? (
          <div className="text-center py-20 text-texto-secundario-2 font-bold text-xs">
            {faixas.length === 0 ? "Sem dados agora." : "Nenhum item encontrado nesta lista."}
          </div>
        ) : (
          visiveis.map(({ faixa, track }) => {
            const tocando = !!track && !!currentTrack && currentTrack.id === track.id;
            const tocar = () => {
              if (track) playSong(track, fila);
            };
            return (
              <div
                key={`${faixa.chave}:${faixa.pos}`}
                role={track ? "button" : undefined}
                tabIndex={track ? 0 : undefined}
                aria-disabled={track ? undefined : true}
                onClick={tocar}
                onKeyDown={(e) => {
                  // Só a própria linha: Enter/Espaço no botão "Salvar" de dentro não toca a faixa.
                  if (e.target !== e.currentTarget) return;
                  if (track && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    tocar();
                  }
                }}
                className={`relative flex items-center gap-3 px-2 sm:px-4 py-3 rounded-xl transition-all ${
                  !track
                    ? "opacity-45 grayscale cursor-default"
                    : tocando
                      ? "bg-fundo-esmeralda-500-10 cursor-pointer"
                      : "hover:bg-superficie-1 cursor-pointer"
                }`}
              >
                {/* Posição */}
                <span
                  className={`font-mono font-black text-xs min-w-[26px] text-center shrink-0 ${
                    tocando ? "text-texto-esmeralda-400" : "text-texto-secundario-2"
                  }`}
                >
                  {faixa.pos}
                </span>

                {/* Capa */}
                <div className="size-11 rounded-xl bg-fundo-neutro-900 border border-linha overflow-hidden shrink-0 relative">
                  {track?.capa_url || faixa.capa_url ? (
                    <SmartImg
                      src={(track?.capa_url || faixa.capa_url) as string}
                      size={150}
                      alt=""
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

                {/* Título e artista completos (quebram linha) */}
                <div className="flex-1 min-w-0">
                  <h4
                    className={`font-extrabold text-sm leading-tight ${QUEBRA} ${
                      tocando ? "text-texto-esmeralda-400" : track ? "text-texto-principal" : "text-texto-secundario-4"
                    }`}
                  >
                    {faixa.titulo}
                  </h4>
                  {faixa.artista && (
                    <p className={`text-[11px] text-texto-secundario-4 mt-0.5 ${QUEBRA}`}>{faixa.artista}</p>
                  )}
                  {(!track || faixa.posGlobal != null) && (
                    <p className="text-[10px] text-texto-secundario-2 mt-0.5 flex flex-wrap gap-x-2">
                      {!track && <span className="font-bold">Sem áudio no catálogo</span>}
                      {faixa.posGlobal != null && <span>#{faixa.posGlobal} no Global 100</span>}
                    </p>
                  )}
                </div>

                {/* Valor do chart */}
                {faixa.valor && (
                  <span className="shrink-0 text-right font-mono text-[11px] font-bold text-texto-secundario-3 tabular-nums">
                    {faixa.valor}
                  </span>
                )}

                {faixa.valor && (
                  <span
                    data-inv="AV-11"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-2 bottom-0.5 h-[3px] overflow-hidden rounded-full bg-superficie-2 sm:inset-x-4"
                  >
                    <span
                      className="block h-full rounded-full bg-fundo-esmeralda-400-80"
                      style={{ width: `${Math.max(4, (numeroDoValor(faixa.valor) / maiorValor) * 100)}%` }}
                    />
                  </span>
                )}

                {/* Salvar / adicionar à playlist (só faixas com áudio) */}
                {track ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuTrack(toPlaylistTrack(track, faixa.pos - 1));
                    }}
                    className="p-2 -mr-1 text-texto-secundario-4 hover:text-texto-principal transition-all shrink-0"
                    title="Salvar / adicionar à playlist"
                    aria-label="Salvar / adicionar à playlist"
                  >
                    <MoreVertical className="size-4 shrink-0" />
                  </button>
                ) : (
                  <span className="w-8 -mr-1 shrink-0" aria-hidden />
                )}
              </div>
            );
          })
        )}
      </div>

      <AddToPlaylistSheet track={menuTrack} onClose={() => setMenuTrack(null)} />
    </div>
  );
}
