// Estado do modo "Substituir nos Charts" do Beta (fase 8, entrega 3b). Guarda o formulário e lê a
// lista de álbuns do jogador; as regras de jogo moram em `src/lib/gestao/substituirAlbum.ts`
// (testado). Molde: `useNovoAlbum.ts`.
//
// FALTA (Grupo 4): `salvar`/envio — não existe aqui ainda.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTelegramUser } from "@/lib/telegram";
import type { FaixaAlbum } from "@/lib/gestao/novoAlbum";
import { FAIXAS_SUBST_INICIAL, ajustarQuantidade, type AlbumLancado } from "@/lib/gestao/substituirAlbum";

export type EstadoSubstituirAlbum = {
  consulta: string;
  setConsulta: (v: string) => void;
  /** Só os álbuns dos artistas do jogador (como `myAlbuns` da tela de hoje). */
  albuns: AlbumLancado[];
  /**
   * Verdadeiro quando a lista OU o perfil não puderam ser lidos. Os dois entram aqui de
   * propósito: sem o perfil não dá para saber quais artistas são do jogador, então a lista sai
   * filtrada a zero e a tela diria "você ainda não tem álbum" — uma falha de leitura disfarçada
   * de resposta, que é justamente o que esta parte da entrega existe para matar.
   */
  erroAlbuns: boolean;
  carregandoAlbuns: boolean;
  recarregarAlbuns: () => void;
  album: AlbumLancado | null;
  escolherAlbum: (a: AlbumLancado) => void;
  trocarAlbum: () => void;
  faixas: FaixaAlbum[];
  setFaixas: (v: FaixaAlbum[]) => void;
  capaUrl: string;
  setCapaUrl: (v: string) => void;
  capaFile: File | null;
  setCapaFile: (f: File | null) => void;
  encarteAtual: string[];
  setEncarteAtual: (v: string[]) => void;
  encartesFiles: File[];
  setEncartesFiles: (f: File[]) => void;
  encarteMexido: boolean;
  setEncarteMexido: (v: boolean) => void;
};

export function useSubstituirAlbum(): EstadoSubstituirAlbum {
  const { user } = useTelegramUser();
  const tgId = user?.id ? String(user.id) : "";
  const [artistasDoJogador, setArtistasDoJogador] = useState<string[]>([]);
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  const [erroPerfil, setErroPerfil] = useState(false);
  const [consulta, setConsulta] = useState("");
  const [album, setAlbum] = useState<AlbumLancado | null>(null);
  const [faixas, setFaixas] = useState<FaixaAlbum[]>(() => ajustarQuantidade([], FAIXAS_SUBST_INICIAL));
  const [capaUrl, setCapaUrl] = useState("");
  const [capaFile, setCapaFile] = useState<File | null>(null);
  const [encarteAtual, setEncarteAtual] = useState<string[]>([]);
  const [encartesFiles, setEncartesFiles] = useState<File[]>([]);
  const [encarteMexido, setEncarteMexido] = useState(false);

  const [albunsTodos, setAlbunsTodos] = useState<AlbumLancado[]>([]);
  const [erroAlbuns, setErroAlbuns] = useState(false);
  const [carregandoAlbuns, setCarregandoAlbuns] = useState(true);
  const [tentativa, setTentativa] = useState(0);

  const recarregarAlbuns = useCallback(() => setTentativa((n) => n + 1), []);

  // Álbuns já lançados: mesma leitura da tela de hoje (Gestao.tsx ~830).
  //
  // DIVERGÊNCIA PROPOSITAL de hoje: lá o `.catch` só faz `console.error` e a busca fica
  // eternamente vazia — o jogador não sabe se não tem álbum ou se o app não conseguiu ler. Aqui a
  // falha vira erro visível com "tentar de novo" (mesmo padrão de `musicas-em-chart` no Novo álbum).
  useEffect(() => {
    let vivo = true;
    setCarregandoAlbuns(true);
    fetch("/api/gestao/meus-albuns")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (!vivo) return;
        if (!data?.success || !Array.isArray(data.data)) throw new Error("resposta inesperada");
        setAlbunsTodos(data.data);
        setErroAlbuns(false);
      })
      .catch((err) => {
        console.error("Erro ao carregar álbuns:", err);
        if (vivo) setErroAlbuns(true);
      })
      .finally(() => {
        if (vivo) setCarregandoAlbuns(false);
      });
    return () => {
      vivo = false;
    };
  }, [tentativa]);

  // Mesma leitura do perfil do `useNovoAlbum`.
  useEffect(() => {
    let vivo = true;
    if (!tgId) {
      setCarregandoPerfil(false);
      return;
    }
    setCarregandoPerfil(true);
    fetch(`/api/user/me?telegram_id=${tgId}`, { headers: { "x-telegram-id": tgId } })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (!vivo) return;
        if (!data?.success || !data.data) throw new Error("resposta inesperada");
        setArtistasDoJogador(Array.isArray(data.data.associatedArtists) ? data.data.associatedArtists : []);
        setErroPerfil(false);
      })
      .catch((err) => {
        console.error("Erro ao carregar perfil:", err);
        if (vivo) setErroPerfil(true);
      })
      .finally(() => {
        if (vivo) setCarregandoPerfil(false);
      });
    return () => {
      vivo = false;
    };
  }, [tgId, tentativa]);

  // Como `myAlbuns` de hoje (Gestao.tsx ~556): só álbuns dos artistas do jogador, em minúsculas.
  const albuns = useMemo(() => {
    const meus = new Set(artistasDoJogador.map((a) => a.toLowerCase()));
    if (meus.size === 0) return [];
    return albunsTodos.filter((a) => a.artist && meus.has(a.artist.toLowerCase()));
  }, [albunsTodos, artistasDoJogador]);

  const escolherAlbum = (a: AlbumLancado) => {
    setAlbum(a);
    setConsulta("");
    setEncarteAtual(a.encarte ?? []);
    setEncarteMexido(false);
  };
  const trocarAlbum = () => {
    setAlbum(null);
    setConsulta("");
    setEncarteAtual([]);
    setEncarteMexido(false);
  };

  return {
    consulta, setConsulta, albuns, erroAlbuns: erroAlbuns || erroPerfil,
    carregandoAlbuns: carregandoAlbuns || carregandoPerfil, recarregarAlbuns,
    album, escolherAlbum, trocarAlbum, faixas, setFaixas, capaUrl, setCapaUrl, capaFile, setCapaFile,
    encarteAtual, setEncarteAtual, encartesFiles, setEncartesFiles, encarteMexido, setEncarteMexido,
  };
}
