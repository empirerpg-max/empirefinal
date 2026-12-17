// Estado da tela "Novo vídeo" do Beta (fase 8, entrega 2). Cresce por tarefa: hoje guarda a seção
// "O vídeo". As regras de jogo moram em `src/lib/gestao/novoVideo.ts`; este hook só guarda o que a
// pessoa digitou e lê o perfil, como a tela de hoje (`Gestao.tsx`, ~linha 785).
import { useCallback, useEffect, useState } from "react";
import { useTelegramUser } from "@/lib/telegram";
import type { ExistingTrack } from "@/lib/gestao/novaMusica";
import { CATEGORIA_INICIAL, aoTrocarCategoria } from "@/lib/gestao/novoVideo";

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
  programa: boolean;
  dataPrograma: string;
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

  // Os efeitos colaterais da troca de categoria vêm do módulo puro; aqui só se aplicam.
  const trocarCategoria = useCallback(
    (nova: string) => {
      const r = aoTrocarCategoria(nova, { musicas, programa, dataPrograma });
      setCategoria(nova);
      setMusicas(r.musicas);
      setPrograma(r.programa);
      setDataPrograma(r.dataPrograma);
    },
    [musicas, programa, dataPrograma],
  );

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
    carregandoPerfil, titulo, setTitulo, categoria, trocarCategoria, musicas, programa, dataPrograma,
  };
}
