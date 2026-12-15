// Estado da tela "Nova música" do Beta (fase 8). Cresce por seção; aqui, "O lançamento".
// As regras de jogo moram em `src/lib/gestao/novaMusica.ts`; este hook só guarda o que a
// pessoa digitou e lê o perfil, como a tela de hoje (`Gestao.tsx`, ~linha 785).
import { useEffect, useState } from "react";
import { useTelegramUser } from "@/lib/telegram";
import { TIPOS_MUSICA, TIPOS_SINGLE } from "@/lib/gestao/novaMusica";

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
  };
}
