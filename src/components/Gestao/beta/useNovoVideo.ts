// Estado da tela "Novo vídeo" do Beta (fase 8, entrega 2). Cresce por tarefa: hoje guarda a seção
// "O vídeo". As regras de jogo moram em `src/lib/gestao/novoVideo.ts`; este hook só guarda o que a
// pessoa digitou e lê o perfil, como a tela de hoje (`Gestao.tsx`, ~linha 785).
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTelegramUser } from "@/lib/telegram";
import type { ExistingTrack } from "@/lib/gestao/novaMusica";
import { CATEGORIA_INICIAL, aoTrocarCategoria, limiteMusicas } from "@/lib/gestao/novoVideo";

export type EstadoNovoVideo = {
  materialAntigo: boolean;
  setMaterialAntigo: (v: boolean) => void;
  /** Data real de lançamento; só vale com `materialAntigo`. */
  dataAntiga: string;
  setDataAntiga: (v: string) => void;
  artista: string;
  setArtista: (v: string) => void;
  artistasDoJogador: string[];
  carregandoPerfil: boolean;
  titulo: string;
  setTitulo: (v: string) => void;
  categoria: string;
  /** Troca a categoria E aplica os efeitos colaterais de `aoTrocarCategoria` (músicas, programa). */
  trocarCategoria: (nova: string) => void;
  musicas: ExistingTrack[];
  /** Quantas músicas a categoria atual aceita (1 em Music Video, senão 3). */
  limite: number;
  /** Acrescenta à lista; ignora repetida e quem passa do limite. */
  adicionarMusica: (m: ExistingTrack) => void;
  removerMusica: (id: string) => void;
  /** Só as músicas dos artistas do jogador (como `myCatalogSongs` da tela de hoje). */
  catalogo: ExistingTrack[];
  erroCatalogo: boolean;
  carregandoCatalogo: boolean;
  recarregarCatalogo: () => void;
  /** Quantas músicas a última troca de categoria tirou (0 = nada foi cortado). */
  cortadas: number;
  programa: boolean;
  setPrograma: (v: boolean) => void;
  dataPrograma: string;
  setDataPrograma: (v: string) => void;
};

export function useNovoVideo(artistaInicial?: string): EstadoNovoVideo {
  const { user } = useTelegramUser();
  const tgId = user?.id ? String(user.id) : "";
  const [materialAntigo, setMaterialAntigo] = useState(false);
  const [dataAntiga, setDataAntiga] = useState("");
  const [artista, setArtista] = useState(artistaInicial ?? "");
  const [artistasDoJogador, setArtistasDoJogador] = useState<string[]>([]);
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  const [titulo, setTitulo] = useState("");
  const [categoria, setCategoria] = useState<string>(CATEGORIA_INICIAL);
  const [musicas, setMusicas] = useState<ExistingTrack[]>([]);
  const [programa, setPrograma] = useState(false);
  const [dataPrograma, setDataPrograma] = useState("");
  const [cortadas, setCortadas] = useState(0);
  const [catalogoTodo, setCatalogoTodo] = useState<ExistingTrack[]>([]);
  const [erroCatalogo, setErroCatalogo] = useState(false);
  const [carregandoCatalogo, setCarregandoCatalogo] = useState(true);
  const [tentativa, setTentativa] = useState(0);
  const limite = limiteMusicas(categoria);

  // Os efeitos colaterais da troca de categoria vêm do módulo puro; aqui só se aplicam.
  const trocarCategoria = useCallback(
    (nova: string) => {
      const r = aoTrocarCategoria(nova, { musicas, programa, dataPrograma });
      setCategoria(nova);
      setCortadas(musicas.length - r.musicas.length);
      setMusicas(r.musicas);
      setPrograma(r.programa);
      setDataPrograma(r.dataPrograma);
    },
    [musicas, programa, dataPrograma],
  );

  const adicionarMusica = useCallback(
    (m: ExistingTrack) => {
      setCortadas(0);
      setMusicas((prev) => (prev.length >= limite || prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
    },
    [limite],
  );
  const removerMusica = useCallback((id: string) => {
    setCortadas(0);
    setMusicas((prev) => prev.filter((m) => m.id !== id));
  }, []);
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

  const catalogo = useMemo(() => {
    const meus = new Set(artistasDoJogador.map((a) => a.toLowerCase()));
    if (meus.size === 0) return [];
    return catalogoTodo.filter((s) => s.artist && meus.has(s.artist.toLowerCase()));
  }, [catalogoTodo, artistasDoJogador]);

  // Mesma leitura do perfil da tela de hoje e da Nova música.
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
    materialAntigo, setMaterialAntigo, dataAntiga, setDataAntiga, artista, setArtista, artistasDoJogador,
    carregandoPerfil, titulo, setTitulo, categoria, trocarCategoria, musicas, limite, adicionarMusica, removerMusica, catalogo,
    erroCatalogo, carregandoCatalogo, recarregarCatalogo, cortadas, programa, setPrograma, dataPrograma,
    setDataPrograma,
  };
}
