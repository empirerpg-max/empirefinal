// Estado do modo "Substituir nos Charts" do Beta (fase 8, entrega 3b). Guarda o formulário e lê a
// lista de álbuns do jogador; as regras de jogo moram em `src/lib/gestao/substituirAlbum.ts`
// (testado). Molde: `useNovoAlbum.ts`.
//
// FALTA (Grupo 4): `salvar`/envio — não existe aqui ainda.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTelegramUser } from "@/lib/telegram";
import { normalizeNome } from "@/lib/api";
import type { MusicaChart } from "./useNovoAlbum";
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
  /** Tira a imagem de índice `i` do encarte atual e marca `encarteMexido` (o servidor então limpa/regrava a coluna). */
  removerDoEncarte: (i: number) => void;
  mudarQuantidade: (n: number) => void;
  mudarFaixa: (i: number, patch: Partial<FaixaAlbum>) => void;
  /** Só os do chart dos artistas do jogador. Carregado sob demanda (ver o efeito no hook). */
  musicasChart: MusicaChart[];
  erroChart: boolean;
  carregandoChart: boolean;
  recarregarChart: () => void;
  artistasConhecidos: string[];
  /** Prévia (object URL) da capa escolhida; `null` sem arquivo. Solta a URL antiga ao trocar/sair. */
  previaCapa: string | null;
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

  const [previaCapa, setPreviaCapa] = useState<string | null>(null);
  const [chartTodo, setChartTodo] = useState<MusicaChart[]>([]);
  const [erroChart, setErroChart] = useState(false);
  const [carregandoChart, setCarregandoChart] = useState(false);
  const [tentativaChart, setTentativaChart] = useState(0);
  // Trava: uma vez que o chart foi pedido, continua pedido (apagar as faixas não descarrega nem recarrega).
  const [chartPedido, setChartPedido] = useState(false);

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

  // Prévia da capa: deriva do arquivo (como `useNovoAlbum`) e solta a URL antiga.
  useEffect(() => {
    if (!capaFile) {
      setPreviaCapa(null);
      return;
    }
    const url = URL.createObjectURL(capaFile);
    setPreviaCapa(url);
    return () => URL.revokeObjectURL(url);
  }, [capaFile]);

  const mudarFaixa = (i: number, patch: Partial<FaixaAlbum>) =>
    setFaixas((lista) => lista.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  const mudarQuantidade = (n: number) => setFaixas((lista) => ajustarQuantidade(lista, n));
  const removerDoEncarte = (i: number) => {
    setEncarteAtual((lista) => lista.filter((_, j) => j !== i));
    // É isto que faz o servidor entender "limpa a coluna" em vez de "não mexe" (ver `encartesFinais`).
    setEncarteMexido(true);
  };

  // Músicas em chart (mesma leitura do `useNovoAlbum`), mas SOB DEMANDA: só depois que existe ao
  // menos uma faixa nova. A busca de música existente só vive dentro de uma faixa; quem vai trocar
  // só a capa não deve pagar uma leitura da planilha (o Sheets tem quota e este projeto mede isso).
  // Carregado uma vez, não recarrega a cada mudança — só no "tentar de novo".
  const pedirChart = chartPedido || faixas.length > 0;
  useEffect(() => {
    if (faixas.length > 0) setChartPedido(true);
  }, [faixas.length]);

  const recarregarChart = useCallback(() => setTentativaChart((n) => n + 1), []);
  useEffect(() => {
    if (!pedirChart) return;
    let vivo = true;
    setCarregandoChart(true);
    fetch("/api/gestao/musicas-em-chart")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (!vivo) return;
        if (!data?.success || !Array.isArray(data.data)) throw new Error("resposta inesperada");
        setChartTodo(data.data);
        setErroChart(false);
      })
      .catch((err) => {
        console.error("Erro ao carregar músicas em chart:", err);
        if (vivo) setErroChart(true);
      })
      .finally(() => {
        if (vivo) setCarregandoChart(false);
      });
    return () => {
      vivo = false;
    };
  }, [pedirChart, tentativaChart]);

  const musicasChart = useMemo(() => {
    const meus = new Set(artistasDoJogador.map((a) => normalizeNome(a)));
    if (meus.size === 0) return [];
    return chartTodo.filter((m) => m.artist && meus.has(normalizeNome(m.artist)));
  }, [chartTodo, artistasDoJogador]);

  // Catálogo inteiro só para os NOMES de sugestão de participante (como `useNovoAlbum`); também sob
  // demanda, pelo mesmo motivo. Falha silenciosa: o campo ainda sugere os artistas do jogador.
  const [nomesCatalogo, setNomesCatalogo] = useState<string[]>([]);
  useEffect(() => {
    if (!pedirChart) return;
    let vivo = true;
    fetch("/api/empire-play/musicas")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!vivo) return;
        const lista = Array.isArray(data) ? data : data?.data || [];
        setNomesCatalogo(lista.map((item: any) => item.artist || item.artista).filter(Boolean));
      })
      .catch((err) => console.error("Erro ao carregar catálogo:", err));
    return () => {
      vivo = false;
    };
  }, [pedirChart]);

  const artistasConhecidos = useMemo(
    () => Array.from(new Set([...nomesCatalogo, ...artistasDoJogador])).sort(),
    [nomesCatalogo, artistasDoJogador],
  );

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
    removerDoEncarte, mudarQuantidade, mudarFaixa, musicasChart, erroChart,
    carregandoChart,
    recarregarChart, artistasConhecidos, previaCapa,
  };
}
