// Estado da tela "Novo vídeo" do Beta (fase 8, entrega 2). Cresce por tarefa: hoje guarda a seção
// "O vídeo". As regras de jogo moram em `src/lib/gestao/novoVideo.ts`; este hook só guarda o que a
// pessoa digitou e lê o perfil, como a tela de hoje (`Gestao.tsx`, ~linha 785).
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTelegramUser } from "@/lib/telegram";
import { useImageCrop } from "@/hooks/use-image-crop";
import { descartarVideoEnviado, uploadVideoDireto } from "@/lib/uploadVideoDireto";
import { conferirArquivoVideo } from "@/lib/formatoVideo";
import { enviarParaDrive } from "@/lib/envioComProgresso";
import type { ExistingTrack } from "@/lib/gestao/novaMusica";
import {
  CATEGORIA_INICIAL,
  aoTrocarCategoria,
  escolherEndpoint,
  ligarPrograma,
  ligarWrapped2026,
  limiteMusicas,
  mensagemSucesso,
  montarPayload,
  montarResumo,
  subirArquivosVideo,
  validarNovoVideo,
  type FormularioVideo,
} from "@/lib/gestao/novoVideo";

/** Máximo de participantes, o mesmo da tela de hoje. */
export const MAX_PARTICIPANTES = 5;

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
  /** Interruptor "Guardar para o Wrapped 2026" (exclusivo com `programa`). */
  wrapped: boolean;
  setWrapped: (v: boolean) => void;
  /** Artistas 2 a 6: começa com 1 campo vazio e vai até 5. */
  participantes: string[];
  trocarParticipante: (i: number, v: string) => void;
  adicionarParticipante: () => void;
  tirarParticipante: (i: number) => void;
  /** Sugestões do campo de participante: artistas do catálogo + do perfil, em ordem. */
  artistasConhecidos: string[];
  descricao: string;
  setDescricao: (v: string) => void;
  /** Capa já recortada em 16:9 (ou a original, se a pessoa pediu "usar original"). */
  capa: File | null;
  previaCapa: string | null;
  /** Abre o recorte 16:9; só grava a capa se a pessoa confirmar. */
  porCapa: (f: File) => Promise<void>;
  /** O modal de recorte (camada por cima, com entrada própria no histórico); renderizar na tela. */
  recorte: ReactNode;
  media: File | null;
  porMedia: (f: File | null) => void;
  /** Arquivo recusado na escolha (formato que o app não toca), desenhado junto do campo. */
  erroMedia: string | null;
  /** Link colado (YouTube, Drive, MP4); o arquivo de vídeo vale mais que ele. */
  linkMedia: string;
  setLinkMedia: (v: string) => void;
  /** Andamento do envio; `null` quando não há envio em curso. */
  envio: { rotulo: string; pct: number; gravando: boolean } | null;
  enviando: boolean;
  /** UM estado de erro só (validação, envio ou POST), desenhado junto do botão Publicar. */
  erro: string | null;
  sucesso: string | null;
  /** Linhas e aviso do duplo aviso; `null` com o aviso fechado. */
  resumo: { itens: { label: string; valor: string }[]; aviso?: string } | null;
  pedirConfirmacao: () => void;
  fecharResumo: () => void;
  publicar: () => Promise<void>;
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
  const [programa, setProgramaCru] = useState(false);
  const [dataPrograma, setDataPrograma] = useState("");
  // Wrapped 2026 (janela temporária, 23/12 a 28/12 às 21:00 de Brasília).
  const [wrapped, setWrappedCru] = useState(false);
  const [cortadas, setCortadas] = useState(0);
  const [catalogoTodo, setCatalogoTodo] = useState<ExistingTrack[]>([]);
  const [erroCatalogo, setErroCatalogo] = useState(false);
  const [carregandoCatalogo, setCarregandoCatalogo] = useState(true);
  const [tentativa, setTentativa] = useState(0);
  const [participantes, setParticipantes] = useState<string[]>([""]);
  const [descricao, setDescricao] = useState("");
  const [capa, setCapa] = useState<File | null>(null);
  const [previaCapa, setPreviaCapa] = useState<string | null>(null);
  const [media, setMedia] = useState<File | null>(null);
  const [erroMedia, setErroMedia] = useState<string | null>(null);
  const [linkMedia, setLinkMedia] = useState("");
  const [envio, setEnvio] = useState<{ rotulo: string; pct: number; gravando: boolean } | null>(null);
  const [nomePerfil, setNomePerfil] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [resumo, setResumo] = useState<{ itens: { label: string; valor: string }[]; aviso?: string } | null>(null);
  // Trava síncrona: `enviando` só vale no próximo render, e dois toques seguidos cabem antes dele.
  const travado = useRef(false);
  const limite = limiteMusicas(categoria);

  // Capa de vídeo é 16:9 (1280x720), não quadrada como a de música; `true` = o recorte entra
  // no histórico (voltar fecha só ele).
  const { cropModal: recorte, cropImage: recortarCapa } = useImageCrop(
    { targetW: 1280, targetH: 720, shape: "square", title: "Editar capa do vídeo" },
    true,
  );
  const porCapa = useCallback(
    async (f: File) => {
      const recortada = await recortarCapa(f);
      if (!recortada) return;
      setCapa(recortada);
      setPreviaCapa(URL.createObjectURL(recortada));
    },
    [recortarCapa],
  );
  const ultimaMedia = useRef<File | null>(null);
  const porMedia = useCallback(async (f: File | null) => {
    ultimaMedia.current = f;
    const recusa = f ? await conferirArquivoVideo(f) : null;
    if (ultimaMedia.current !== f) return; // outra escolha chegou enquanto este era lido
    setErroMedia(recusa);
    setMedia(recusa ? null : f);
  }, []);
  const trocarParticipante = useCallback((i: number, v: string) => {
    setParticipantes((lista) => lista.map((p, idx) => (idx === i ? v : p)));
  }, []);
  const adicionarParticipante = useCallback(() => {
    setParticipantes((lista) => (lista.length < MAX_PARTICIPANTES ? [...lista, ""] : lista));
  }, []);
  const tirarParticipante = useCallback((i: number) => {
    setParticipantes((lista) => lista.filter((_, idx) => idx !== i));
  }, []);

  /**
   * Os dois interruptores são exclusivos: ligar o Wrapped desliga o programa da
   * Empire TV (e limpa a data), e vice-versa. A regra mora em `novoVideo.ts`;
   * aqui só se aplica o resultado, pra não existir vídeo em duas filas.
   */
  const setPrograma = useCallback(
    (v: boolean) => {
      if (!v) {
        setProgramaCru(false);
        return;
      }
      const r = ligarPrograma({ musicas, programa, dataPrograma, wrapped });
      setProgramaCru(r.programa);
      setWrappedCru(r.wrapped ?? false);
    },
    [musicas, programa, dataPrograma, wrapped],
  );
  const setWrapped = useCallback(
    (v: boolean) => {
      if (!v) {
        setWrappedCru(false);
        return;
      }
      const r = ligarWrapped2026({ musicas, programa, dataPrograma, wrapped });
      setWrappedCru(r.wrapped ?? false);
      setProgramaCru(r.programa);
      setDataPrograma(r.dataPrograma);
    },
    [musicas, programa, dataPrograma, wrapped],
  );

  const formulario = (capaUrl: string, mediaUrl: string): FormularioVideo => ({
    artista, titulo, categoria, musicas, descricao, participantes, capaUrl, mediaUrl, materialAntigo, dataAntiga, programa, dataPrograma,
    wrapped,
  });
  const pedirConfirmacao = () => {
    setErro(null);
    setSucesso(null);
    const f = formulario("", linkMedia);
    const msg = validarNovoVideo(f);
    if (msg) {
      setErro(msg);
      return;
    }
    setResumo(montarResumo(f));
  };
  const fecharResumo = () => setResumo(null);

  // Mesma ordem do `publicarVideo` da tela de hoje (Gestao.tsx ~1247).
  const publicar = async () => {
    if (travado.current) return;
    travado.current = true;
    setResumo(null);
    setEnviando(true);
    setErro(null);
    setSucesso(null);
    // Link do vídeo que subiu NESTA tentativa: se o cadastro falhar depois, vai para a lixeira.
    let videoEnviadoAgora: string | null = null;
    try {
      const arq = await subirArquivosVideo(
        { capa, media, linkMedia, artista, titulo },
        (file, pasta, nome, aoAndar) => enviarParaDrive(file, pasta, { nome, aoAndar }),
        uploadVideoDireto,
        setEnvio,
      );
      // Envio falhou: NENHUM POST, e a mensagem vai para o `erro` único, junto do botão Publicar
      // (na entrega 1 o erro ficava só na seção "Arquivos" e quem confirmava não via nada).
      if ("erro" in arq) {
        setErro(arq.erro);
        return;
      }
      videoEnviadoAgora = arq.videoEnviadoAgora;
      const res = await fetch(escolherEndpoint(programa, wrapped), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          montarPayload(formulario(arq.capaUrl, arq.mediaUrl), { playerName: nomePerfil, nomeTelegram: user?.name }),
        ),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Erro ao registrar vídeo.");
      // Cadastrado: o vídeo não é mais órfão, nada a descartar daqui em diante.
      videoEnviadoAgora = null;
      setSucesso(mensagemSucesso(programa, categoria, data.data?.warning, wrapped));
      // Limpeza PARCIAL, igual à de hoje (Gestao.tsx ~1317). NÃO limpa: artista, categoria,
      // descrição, link do vídeo nem o interruptor "material antigo".
      setTitulo("");
      setMusicas([]);
      setCortadas(0);
      setCapa(null);
      setPreviaCapa(null);
      setMedia(null);
      setParticipantes([""]);
      setDataAntiga("");
      setPrograma(false);
      setDataPrograma("");
      // A tela de hoje também desliga (Gestao.tsx ~1359): sem isto o interruptor
      // continua ligado pro PRÓXIMO vídeo, sem ninguém perceber.
      setWrapped(false);
    } catch (err: any) {
      console.error(err);
      if (videoEnviadoAgora) await descartarVideoEnviado(videoEnviadoAgora);
      setErro(err?.message || "Erro ao publicar vídeo.");
    } finally {
      setEnviando(false);
      setEnvio(null);
      travado.current = false;
    }
  };

  // Os efeitos colaterais da troca de categoria vêm do módulo puro; aqui só se aplicam.
  const trocarCategoria = useCallback(
    (nova: string) => {
      const r = aoTrocarCategoria(nova, { musicas, programa, dataPrograma, wrapped });
      setCategoria(nova);
      setCortadas(musicas.length - r.musicas.length);
      setMusicas(r.musicas);
      setProgramaCru(r.programa);
      setDataPrograma(r.dataPrograma);
      setWrappedCru(r.wrapped);
    },
    [musicas, programa, dataPrograma, wrapped],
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

  // Catálogo inteiro (mesmo mapeamento da tela de hoje, ~linha 802), COM as pendentes: "Material Antigo"
  // nasce pendente e, sem elas, quem lançou a música não a achava para vincular o clipe.
  useEffect(() => {
    let vivo = true;
    setCarregandoCatalogo(true);
    fetch("/api/empire-play/musicas?pendentes=1")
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
        if (data.data.playerName) setNomePerfil(String(data.data.playerName));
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

  // Como `knownArtists` da tela de hoje: catálogo INTEIRO + artistas do perfil.
  const artistasConhecidos = useMemo(() => {
    const nomes = new Set<string>();
    catalogoTodo.forEach((s) => {
      if (s.artist) nomes.add(s.artist);
    });
    artistasDoJogador.forEach((a) => nomes.add(a));
    return Array.from(nomes).sort();
  }, [catalogoTodo, artistasDoJogador]);

  return {
    participantes, trocarParticipante, adicionarParticipante, tirarParticipante, artistasConhecidos, descricao, setDescricao,
    capa, previaCapa, porCapa, recorte, media, porMedia, erroMedia, linkMedia, setLinkMedia, envio, enviando, erro, sucesso, resumo,
    pedirConfirmacao, fecharResumo, publicar,
    materialAntigo, setMaterialAntigo, dataAntiga, setDataAntiga, artista, setArtista, artistasDoJogador,
    carregandoPerfil, titulo, setTitulo, categoria, trocarCategoria, musicas, limite, adicionarMusica, removerMusica, catalogo,
    erroCatalogo, carregandoCatalogo, recarregarCatalogo, cortadas, programa, setPrograma, dataPrograma,
    setDataPrograma, wrapped, setWrapped,
  };
}
