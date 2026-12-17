// Estado da tela "Novo vídeo" do Beta (fase 8, entrega 2). As regras de jogo moram em
// `src/lib/gestao/novoVideo.ts`; este hook só guarda o que a pessoa digitou, lê o perfil e o
// catálogo (os mesmos endpoints da tela de hoje, `Gestao.tsx` ~linha 785) e orquestra o envio.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTelegramUser } from "@/lib/telegram";
import { useImageCrop } from "@/hooks/use-image-crop";
import { enviarParaDrive } from "@/lib/envioComProgresso";
import type { Enviador, ExistingTrack } from "@/lib/gestao/novaMusica";
import {
  aoTrocarCategoria,
  avisoVideo,
  endpointVideo,
  maxMusicas,
  montarPayloadVideo,
  montarResumoVideo,
  subirArquivosVideo,
  validarNovoVideo,
  type FormularioVideo,
  type MusicaVinculada,
} from "@/lib/gestao/novoVideo";
import { descartarVideoEnviado, uploadVideoDireto } from "@/lib/uploadVideoDireto";

/** Máximo de participantes, o mesmo da tela de hoje. */
export const MAX_PARTICIPANTES = 5;

export type Resumo = { itens: { label: string; valor: string }[]; aviso?: string };

export type DependenciasCadastro = {
  enviarCapa: Enviador;
  enviarVideo: typeof uploadVideoDireto;
  descartar: (link: string) => Promise<void>;
  postar: (url: string, corpo: Record<string, unknown>) => Promise<{ ok: boolean; data: any }>;
};

/**
 * O envio inteiro do `publicarVideo` da tela de hoje (Gestao.tsx:1248-1340): arquivos, depois o
 * POST. Se o POST falha DEPOIS de o vídeo ter subido, o arquivo vai para a lixeira em vez de
 * ficar órfão no Drive (Gestao.tsx:1333). Falha antes do vídeo subir não descarta nada.
 * Devolve a mensagem de sucesso ou o erro; nunca lança.
 */
export async function cadastrarVideo(
  f: FormularioVideo,
  arquivos: { capa: File | null; media: File | null; linkMedia: string },
  jogador: { nome: string },
  dep: DependenciasCadastro,
  aoAndar?: (e: { rotulo: string; pct: number; gravando: boolean }) => void,
): Promise<{ sucesso: string } | { erro: string }> {
  const arq = await subirArquivosVideo(
    { ...arquivos, artista: f.artista, titulo: f.titulo },
    dep.enviarCapa,
    dep.enviarVideo,
    aoAndar,
  );
  if ("erro" in arq) return { erro: arq.erro };
  try {
    const { ok, data } = await dep.postar(
      endpointVideo(f),
      montarPayloadVideo({ ...f, capaUrl: arq.capaUrl, mediaUrl: arq.mediaUrl }, jogador),
    );
    if (!ok || !data?.success) throw new Error(data?.error || "Erro ao registrar vídeo.");
    const base = f.noPrograma
      ? "Vídeo enviado! Fica pendente até o Admin da Empire TV liberar o tópico."
      : f.categoria === "Music Video"
        ? "Music Video publicado com sucesso!"
        : "Vídeo publicado com sucesso!";
    return { sucesso: data.data?.warning ? `${base} ⚠️ ${data.data.warning}` : base };
  } catch (err: any) {
    if (arq.videoEnviadoAgora) await dep.descartar(arq.videoEnviadoAgora);
    return { erro: err?.message || "Erro ao publicar vídeo." };
  }
}

export type EstadoNovoVideo = {
  artista: string;
  setArtista: (v: string) => void;
  artistasDoJogador: string[];
  carregandoPerfil: boolean;
  titulo: string;
  setTitulo: (v: string) => void;
  categoria: string;
  /** Troca a categoria já aplicando `aoTrocarCategoria` (só 1 música em Music Video; limpa o programa). */
  trocarCategoria: (v: string) => void;
  /** Data real de lançamento; preenchida É "material antigo" (não há caixa no Beta). */
  dataAntiga: string;
  setDataAntiga: (v: string) => void;
  noPrograma: boolean;
  setNoPrograma: (v: boolean) => void;
  dataPrograma: string;
  setDataPrograma: (v: string) => void;
  musicas: MusicaVinculada[];
  maxMusicas: number;
  /** Do catálogo do jogador, sem as já escolhidas. */
  opcoesMusica: ExistingTrack[];
  erroCatalogo: boolean;
  carregandoCatalogo: boolean;
  recarregarCatalogo: () => void;
  juntarMusica: (m: MusicaVinculada) => void;
  tirarMusica: (id: string) => void;
  descricao: string;
  setDescricao: (v: string) => void;
  participantes: string[];
  trocarParticipante: (i: number, v: string) => void;
  adicionarParticipante: () => void;
  tirarParticipante: (i: number) => void;
  artistasConhecidos: string[];
  capa: File | null;
  previaCapa: string | null;
  /** Abre o recorte 16:9 (como a tela de hoje) e guarda a capa recortada. */
  escolherCapa: (f: File) => Promise<void>;
  /** Janela do recorte: a tela a desenha. */
  recorte: ReactNode;
  media: File | null;
  porMedia: (f: File | null) => void;
  linkMedia: string;
  setLinkMedia: (v: string) => void;
  envio: { rotulo: string; pct: number; gravando: boolean } | null;
  enviando: boolean;
  erro: string | null;
  sucesso: string | null;
  resumo: Resumo | null;
  pedirConfirmacao: () => void;
  fecharResumo: () => void;
  publicar: () => Promise<void>;
};

const POSTAR_REAL: DependenciasCadastro["postar"] = async (url, corpo) => {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  return { ok: res.ok, data: await res.json() };
};

export function useNovoVideo(artistaInicial?: string): EstadoNovoVideo {
  const { user } = useTelegramUser();
  const tgId = user?.id ? String(user.id) : "";
  const [artista, setArtista] = useState(artistaInicial ?? "");
  const [artistasDoJogador, setArtistasDoJogador] = useState<string[]>([]);
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  const [nomePerfil, setNomePerfil] = useState("");
  const [titulo, setTitulo] = useState("");
  // Mesmo valor inicial da tela de hoje (Gestao.tsx:667).
  const [categoria, setCategoria] = useState("Video");
  const [dataAntiga, setDataAntiga] = useState("");
  const [noPrograma, setNoPrograma] = useState(false);
  const [dataPrograma, setDataPrograma] = useState("");
  const [musicas, setMusicas] = useState<MusicaVinculada[]>([]);
  const [descricao, setDescricao] = useState("");
  const [participantes, setParticipantes] = useState<string[]>([""]);
  const [catalogoTodo, setCatalogoTodo] = useState<ExistingTrack[]>([]);
  const [erroCatalogo, setErroCatalogo] = useState(false);
  const [carregandoCatalogo, setCarregandoCatalogo] = useState(true);
  const [tentativa, setTentativa] = useState(0);
  const [capa, setCapa] = useState<File | null>(null);
  const [previaCapa, setPreviaCapa] = useState<string | null>(null);
  const [media, setMedia] = useState<File | null>(null);
  const [linkMedia, setLinkMedia] = useState("");
  const [envio, setEnvio] = useState<{ rotulo: string; pct: number; gravando: boolean } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const nomeJogador = nomePerfil || user?.name || "Jogador";
  // Trava de envio SÍNCRONA: `enviando` (estado) só vale no próximo render, e dois toques no mesmo instante em "Publicar agora"
  // liam o `false` antigo e mandavam 2 POSTs (provado pelo roteiro `gestao-novo-video`). O ref muda na hora.
  const emCurso = useRef(false);

  // Só pra capa de VÍDEO, 16:9 (Gestao.tsx:584). `true` = o voltar do celular fecha só o recorte.
  const { cropModal, cropImage } = useImageCrop({ targetW: 1280, targetH: 720, shape: "square", title: "Editar capa do vídeo" }, true);

  const formulario = useCallback(
    (capaUrl = "", mediaUrl = ""): FormularioVideo => ({
      artista, titulo, categoria, dataAntiga, noPrograma, dataPrograma, musicas, descricao, participantes, capaUrl, mediaUrl,
    }),
    [artista, titulo, categoria, dataAntiga, noPrograma, dataPrograma, musicas, descricao, participantes],
  );

  const trocarCategoria = useCallback(
    (nova: string) => {
      const m = aoTrocarCategoria(formulario(), nova);
      setCategoria(m.categoria ?? nova);
      if (m.musicas) setMusicas(m.musicas);
      if (m.noPrograma !== undefined) setNoPrograma(m.noPrograma);
      if (m.dataPrograma !== undefined) setDataPrograma(m.dataPrograma);
    },
    [formulario],
  );

  const juntarMusica = useCallback(
    (m: MusicaVinculada) => setMusicas((l) => (l.length < maxMusicas(categoria) && !l.some((x) => x.id === m.id) ? [...l, m] : l)),
    [categoria],
  );
  const tirarMusica = useCallback((id: string) => setMusicas((l) => l.filter((m) => m.id !== id)), []);
  const trocarParticipante = useCallback((i: number, v: string) => setParticipantes((l) => l.map((p, idx) => (idx === i ? v : p))), []);
  const adicionarParticipante = useCallback(() => setParticipantes((l) => (l.length < MAX_PARTICIPANTES ? [...l, ""] : l)), []);
  const tirarParticipante = useCallback((i: number) => setParticipantes((l) => l.filter((_, idx) => idx !== i)), []);
  const porMedia = useCallback((f: File | null) => setMedia(f), []);
  const escolherCapa = useCallback(
    async (f: File) => {
      const recortada = await cropImage(f);
      if (!recortada) return;
      setCapa(recortada);
      setPreviaCapa(URL.createObjectURL(recortada));
    },
    [cropImage],
  );

  const pedirConfirmacao = () => {
    setErro(null);
    setSucesso(null);
    const f = formulario();
    const msg = validarNovoVideo(f);
    if (msg) {
      setErro(msg);
      return;
    }
    setResumo({ itens: montarResumoVideo(f), aviso: avisoVideo(f) });
  };
  const fecharResumo = () => setResumo(null);

  const publicar = async () => {
    if (emCurso.current) return;
    emCurso.current = true;
    setResumo(null);
    setEnviando(true);
    setErro(null);
    setSucesso(null);
    try {
      const r = await cadastrarVideo(
        formulario(),
        { capa, media, linkMedia },
        { nome: nomeJogador },
        {
          enviarCapa: (file, pasta, nome, aoAndar) => enviarParaDrive(file, pasta, { nome, aoAndar }),
          enviarVideo: uploadVideoDireto,
          descartar: descartarVideoEnviado,
          postar: POSTAR_REAL,
        },
        setEnvio,
      );
      if ("erro" in r) {
        setErro(r.erro);
        return;
      }
      setSucesso(r.sucesso);
      // Como a tela de hoje (Gestao.tsx:1315-1327): artista e categoria ficam; o resto zera.
      // Descrição e link também zeram (a de hoje os deixa, e o próximo vídeo herdaria o link).
      setTitulo("");
      setMusicas([]);
      setCapa(null);
      setPreviaCapa(null);
      setMedia(null);
      setLinkMedia("");
      setDescricao("");
      setParticipantes([""]);
      setDataAntiga("");
      setNoPrograma(false);
      setDataPrograma("");
    } finally {
      emCurso.current = false;
      setEnviando(false);
      setEnvio(null);
    }
  };
  const recarregarCatalogo = useCallback(() => setTentativa((n) => n + 1), []);

  // Catálogo inteiro: a fonte da busca de "música vinculada" na tela de hoje (`myCatalogSongs`,
  // Gestao.tsx:542), mesma leitura e mesmo mapeamento (~linha 802).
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

  const opcoesMusica = useMemo(() => {
    const meus = new Set(artistasDoJogador.map((a) => a.toLowerCase()));
    if (meus.size === 0) return [];
    return catalogoTodo.filter((s) => s.artist && meus.has(s.artist.toLowerCase()) && !musicas.some((m) => m.id === s.id));
  }, [catalogoTodo, artistasDoJogador, musicas]);

  const artistasConhecidos = useMemo(() => {
    const nomes = new Set<string>();
    catalogoTodo.forEach((s) => {
      if (s.artist) nomes.add(s.artist);
    });
    artistasDoJogador.forEach((a) => nomes.add(a));
    return Array.from(nomes).sort();
  }, [catalogoTodo, artistasDoJogador]);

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

  return {
    artista, setArtista, artistasDoJogador, carregandoPerfil, titulo, setTitulo, categoria, trocarCategoria,
    dataAntiga, setDataAntiga, noPrograma, setNoPrograma, dataPrograma, setDataPrograma, musicas,
    maxMusicas: maxMusicas(categoria), opcoesMusica, erroCatalogo, carregandoCatalogo, recarregarCatalogo,
    juntarMusica, tirarMusica, descricao, setDescricao, participantes, trocarParticipante, adicionarParticipante,
    tirarParticipante, artistasConhecidos, capa, previaCapa, escolherCapa, recorte: cropModal, media, porMedia,
    linkMedia, setLinkMedia, envio, enviando, erro, sucesso, resumo, pedirConfirmacao, fecharResumo, publicar,
  };
}
