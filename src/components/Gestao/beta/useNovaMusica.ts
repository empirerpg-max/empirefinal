// Estado da tela "Nova música" do Beta (fase 8). Cresce por seção; aqui, "O lançamento".
// As regras de jogo moram em `src/lib/gestao/novaMusica.ts`; este hook só guarda o que a
// pessoa digitou e lê o perfil, como a tela de hoje (`Gestao.tsx`, ~linha 785).
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTelegramUser } from "@/lib/telegram";
import {
  OPCOES_CHART,
  TIPOS_MUSICA,
  TIPOS_SINGLE,
  acharDuplicata,
  stripArtistPrefix,
  type ExistingTrack,
} from "@/lib/gestao/novaMusica";

export type EstadoNovaMusica = {
  artista: string;
  setArtista: (v: string) => void;
  artistasDoJogador: string[];
  titulo: string;
  setTitulo: (v: string) => void;
  tipoSingle: string;
  setTipoSingle: (v: string) => void;
  tipoMusica: string;
  setTipoMusica: (v: string) => void;
  dataAntiga: string;
  setDataAntiga: (v: string) => void;
  carregandoPerfil: boolean;
  opcaoChart: string;
  setOpcaoChart: (v: string) => void;
  foco: string;
  setFoco: (v: string) => void;
  referencia: ExistingTrack | null;
  setReferencia: (v: ExistingTrack | null) => void;
  /** Catálogo já filtrado pelos artistas do jogador. */
  catalogo: ExistingTrack[];
  /** A leitura do catálogo falhou: a tela diz isso, nunca "nenhuma música". */
  erroCatalogo: boolean;
  carregandoCatalogo: boolean;
  recarregarCatalogo: () => void;
  duplicata: ExistingTrack | null;
};

export function useNovaMusica(artistaInicial?: string): EstadoNovaMusica {
  const { user } = useTelegramUser();
  const tgId = user?.id ? String(user.id) : "";
  const [artista, setArtista] = useState(artistaInicial ?? "");
  const [artistasDoJogador, setArtistasDoJogador] = useState<string[]>([]);
  const [titulo, setTitulo] = useState("");
  const [tipoSingle, setTipoSingle] = useState(TIPOS_SINGLE[0]);
  const [tipoMusica, setTipoMusica] = useState(TIPOS_MUSICA[0]);
  const [dataAntiga, setDataAntiga] = useState("");
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  const [opcaoChart, setOpcaoChart] = useState(OPCOES_CHART[0].value);
  const [foco, setFoco] = useState("");
  const [referencia, setReferencia] = useState<ExistingTrack | null>(null);
  const [catalogoTodo, setCatalogoTodo] = useState<ExistingTrack[]>([]);
  const [erroCatalogo, setErroCatalogo] = useState(false);
  const [carregandoCatalogo, setCarregandoCatalogo] = useState(true);
  const [tentativa, setTentativa] = useState(0);
  const recarregarCatalogo = useCallback(() => setTentativa((n) => n + 1), []);

  // Catálogo inteiro (mesma leitura e mesmo mapeamento da tela de hoje, ~linha 802).
  useEffect(() => {
    let vivo = true;
    setCarregandoCatalogo(true);
    fetch("/api/empire-play/musicas")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (!vivo) return;
        const lista = Array.isArray(data) ? data : data?.data || [];
        setCatalogoTodo(
          lista.map((item: any, idx: number) => ({
            id: item.id || `m_${idx}`,
            title: item.title || item.titulo,
            artist: item.artist || item.artista,
            capaUrl: item.coverUrl || item.capa_da_musica || "",
            audioUrl: item.audioUrl || item.id_do_arquivo || "",
          })),
        );
        setErroCatalogo(false);
      })
      .catch((err) => {
        console.error("Erro ao carregar catálogo:", err);
        if (vivo) setErroCatalogo(true);
      })
      .finally(() => {
        if (vivo) setCarregandoCatalogo(false);
      });
    return () => {
      vivo = false;
    };
  }, [tentativa]);

  // Só as músicas dos artistas do jogador (como `myCatalogSongs` da tela de hoje).
  const catalogo = useMemo(() => {
    const meus = new Set(artistasDoJogador.map((a) => a.toLowerCase()));
    if (meus.size === 0) return [];
    return catalogoTodo.filter((s) => s.artist && meus.has(s.artist.toLowerCase()));
  }, [catalogoTodo, artistasDoJogador]);

  const duplicata = useMemo(
    () => acharDuplicata(opcaoChart, stripArtistPrefix(titulo, artista), artista, catalogo),
    [opcaoChart, titulo, artista, catalogo],
  );

  useEffect(() => {
    let vivo = true;
    if (!tgId) {
      setCarregandoPerfil(false);
      return;
    }
    fetch(`/api/user/me?telegram_id=${tgId}`, { headers: { "x-telegram-id": tgId } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!vivo || !data?.success || !data.data) return;
        const associados: string[] = Array.isArray(data.data.associatedArtists) ? data.data.associatedArtists : [];
        setArtistasDoJogador(associados);
        // O artista vindo da URL (`artistaInicial`) vale mais que o do perfil.
        if (!artistaInicial) setArtista(data.data.artistName || associados[0] || "");
      })
      .catch((err) => console.error("Erro ao carregar perfil:", err))
      .finally(() => {
        if (vivo) setCarregandoPerfil(false);
      });
    return () => {
      vivo = false;
    };
  }, [tgId, artistaInicial]);

  return {
    artista, setArtista, artistasDoJogador, titulo, setTitulo, tipoSingle, setTipoSingle,
    tipoMusica, setTipoMusica, dataAntiga, setDataAntiga, carregandoPerfil,
    opcaoChart, setOpcaoChart, foco, setFoco, referencia, setReferencia, catalogo, erroCatalogo,
    carregandoCatalogo, recarregarCatalogo, duplicata,
  };
}
