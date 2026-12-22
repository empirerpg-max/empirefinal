// Estado da tela "Lançar faixa de álbum" do Beta (fase 8, entrega 4a). Por enquanto: o artista e as
// faixas pendentes dele. As regras de jogo moram em `src/lib/gestao/faixaAlbum.ts`.
import { useEffect, useState } from "react";
import { useTelegramUser } from "@/lib/telegram";
import type { FaixaPendente } from "@/lib/gestao/faixaAlbum";

export type EstadoFaixaAlbum = {
  artista: string;
  setArtista: (v: string) => void;
  artistasDoJogador: string[];
  /** Faixas de álbum ainda sem tópico do artista escolhido, de todos os álbuns. */
  faixas: FaixaPendente[];
  carregandoFaixas: boolean;
};

export function useFaixaAlbum(artistaInicial?: string): EstadoFaixaAlbum {
  const { user } = useTelegramUser();
  const tgId = user?.id ? String(user.id) : "";
  const [artista, setArtista] = useState(artistaInicial ?? "");
  const [artistasDoJogador, setArtistasDoJogador] = useState<string[]>([]);
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  // A resposta guarda de QUEM ela é: ao trocar de artista, as faixas do anterior somem na hora.
  const [lidas, setLidas] = useState<{ artista: string; faixas: FaixaPendente[] } | null>(null);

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

  useEffect(() => {
    let vivo = true;
    if (!artista) return;
    fetch(`/api/gestao/faixas-pendentes?artista=${encodeURIComponent(artista)}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (vivo) setLidas({ artista, faixas: data?.success ? data.data : [] });
      })
      .catch((err) => {
        console.error("Erro ao carregar faixas pendentes:", err);
        if (vivo) setLidas({ artista, faixas: [] });
      });
    return () => {
      vivo = false;
    };
  }, [artista]);

  const daVez = lidas?.artista === artista ? lidas : null;
  return {
    artista,
    setArtista,
    artistasDoJogador,
    faixas: daVez?.faixas ?? [],
    carregandoFaixas: artista ? !daVez : carregandoPerfil,
  };
}
