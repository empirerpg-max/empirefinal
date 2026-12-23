import React, { useState, useEffect, useRef } from "react";
import { driveImg } from "@/lib/api";
import { SmartImg } from "@/components/SmartImg";
import { useBackClose } from "@/hooks/use-back-close";
import { useImageCrop } from "@/hooks/use-image-crop";
import {
  ExtraMaterialEditor,
  emptyExtraMaterialEditorValue,
  fetchExtraMaterial,
  saveExtraMaterial,
  type ExtraMaterialEditorValue,
} from "./ExtraMaterial";
import {
  X,
  Pencil,
  Music,
  Video,
  Disc,
  User,
  Upload,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Image as ImageIcon,
  Save,
  ListMusic,
  Plus,
  ArrowUp,
  ArrowDown,
  FileText,
  Check,
  Mic2,
  FileVideo,
  Search,
} from "lucide-react";
import { SyncStudioModal, type SyncStudioTrack } from "./SyncStudioModal";
import { FocoSelect } from "./FocoSelect";
import { lerFoco, salvarFoco, rotuloFoco } from "@/lib/focoMusica";
import { getStoredLogin, isAdminLogin } from "@/components/LoginScreen";
import { useTelegramUser } from "@/lib/telegram";

// "music-videos" foi consolidado dentro de "videos" — vivem na mesma aba
// da planilha ("Music Videos"), diferenciados por tag, não mais categoria.
export type EditCategory = "musicas" | "videos" | "albuns";

export interface ReleaseItem {
  id: string;
  rowIndex: number;
  tipo: EditCategory;
  titulo: string;
  artista: string;
  descricao?: string;
  capaUrl?: string;
  fields?: Record<string, string>;
  codigoUnico?: string;
}

interface AlbumFaixa {
  musicaRowIndex: number;
  titulo: string;
  ordem: number;
  disco?: number;
  audioUrl: string;
  letra?: string;
  letraSincronizada?: string;
  pendente?: boolean;
  codigoUnico?: string;
}

interface MusicaEmChart {
  label: string;
  artist?: string;
  title: string;
}

const TIPOS_SINGLE_FAIXA = [
  "TRACKLIST ALBUM",
  "LEAD SINGLE",
  "PRÉ-ALBUM",
  "AVULSO",
  "PÓS-ALBUM",
  "PÓS-ALBUM REMIX",
  "SOUNDTRACK",
  "PROMOCIONAL",
  "REMIX",
  "PRÉ-ALBUM REMIX",
  "LEAD SINGLE REMIX",
  "INTERLUDE",
];
const TIPOS_MUSICA_FAIXA = ["SOLO", "PARCERIA", "DUETO", "CONJUNTO"];

interface EditModalProps {
  isOpen: boolean;
  onClose: () => void;
  associatedArtists?: string[];
  defaultArtist?: string;
  /** Categoria inicial (ex: admin abrindo edição direto de um tópico de
   * vídeo/álbum no Fórum) — sem isso, sempre abria em "Músicas". */
  defaultCategory?: EditCategory;
}

const CATEGORIES = [
  { id: "musicas", label: "Músicas", icon: Music, desc: "Singles e Faixas Solas" },
  { id: "videos", label: "Vídeos", icon: Video, desc: "Clipes, lives, vídeos gerais..." },
  { id: "albuns", label: "Álbuns", icon: Disc, desc: "Álbuns e EPs" },
] as const;

export const EditModal: React.FC<EditModalProps> = ({
  isOpen,
  onClose,
  associatedArtists = [],
  defaultArtist = "",
  defaultCategory,
}) => {
  const [selectedArtist, setSelectedArtist] = useState<string>(
    defaultArtist || associatedArtists[0] || "",
  );
  const [category, setCategory] = useState<EditCategory>(defaultCategory || "musicas");

  // Reabrir o modal (ex: admin clicando "Editar" num tópico diferente,
  // sem a modal ter sido desmontada) precisa resincronizar a categoria —
  // sem isso, a 2ª abertura herdava a categoria da 1ª.
  useEffect(() => {
    if (isOpen && defaultCategory) setCategory(defaultCategory);
  }, [isOpen, defaultCategory]);

  const [releases, setReleases] = useState<ReleaseItem[]>([]);
  const [loadingReleases, setLoadingReleases] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  // Lista já vem ordenada por data de lançamento (mais recente primeiro),
  // mas pode ficar longa — busca por título filtra sem precisar rolar tudo.
  const [releaseSearch, setReleaseSearch] = useState("");

  // Item selecionado para edição
  const [editingItem, setEditingItem] = useState<ReleaseItem | null>(null);

  // Formulário do item em edição
  const [editTitulo, setEditTitulo] = useState<string>("");
  const [editDescricao, setEditDescricao] = useState<string>("");
  const [editLetra, setEditLetra] = useState<string>("");
  const [extraEdit, setExtraEdit] = useState<ExtraMaterialEditorValue>(emptyExtraMaterialEditorValue());
  const [capaFile, setCapaFile] = useState<File | null>(null);
  const [capaPreview, setCapaPreview] = useState<string | null>(null);
  // Só pra Thumb de VÍDEO — capa de música/álbum fica de fora do editor de
  // recorte, por pedido explícito. Vídeo é 16:9 (aba "Videografia" do
  // artista, estilo YouTube), não quadrado.
  const { cropModal: capaVideoCropModal, cropImage: cropCapaVideo } = useImageCrop({
    targetW: 1280,
    targetH: 720,
    shape: "square",
    title: "Editar thumb do vídeo",
  });
  // Áudio da música em edição — tela de editar lançamento nunca teve como
  // inserir/trocar o áudio (só tinha na criação e no álbum), mesmo já
  // existindo faixa sem áudio nenhum ou com link quebrado.
  const [editAudioFile, setEditAudioFile] = useState<File | null>(null);
  const [editAudioUrlInput, setEditAudioUrlInput] = useState<string>("");
  // Encarte (só categoria "albuns") — a edição existia antes só na tela
  // separada "Substituir nos Charts" (Gestão), pouco descoberta ("não deu
  // a opção" foi o feedback). Agora fica direto aqui, no mesmo lugar onde
  // título/capa já são editados.
  const [editEncarte, setEditEncarte] = useState<string[]>([]);
  const [editEncarteNewFiles, setEditEncarteNewFiles] = useState<File[]>([]);
  const [uploadingEncarte, setUploadingEncarte] = useState(false);
  // Arrastar-e-soltar pra reordenar o encarte (desktop/mouse) — índice do
  // item sendo arrastado no momento, só enquanto o drag está ativo. As
  // setas (mobile/touch, onde drag nativo HTML5 não funciona) continuam
  // sendo o jeito principal de reordenar; isso é um atalho a mais.
  const [encarteDragIndex, setEncarteDragIndex] = useState<number | null>(null);

  const [saving, setSaving] = useState<boolean>(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Faixas do álbum em edição (só categoria "albuns") — reordenar e
  // adicionar faixas novas.
  const [albumFaixas, setAlbumFaixas] = useState<AlbumFaixa[]>([]);
  const [loadingFaixas, setLoadingFaixas] = useState<boolean>(false);
  const [savingOrdem, setSavingOrdem] = useState<boolean>(false);
  // Erro ao gravar a ordem das faixas — mostrado logo acima da lista de
  // faixas (o errorMsg geral fica lá embaixo, perto do botão Salvar, e
  // passaria despercebido enquanto a pessoa mexe nas setas).
  const [erroOrdem, setErroOrdem] = useState<string | null>(null);
  const [musicasEmChart, setMusicasEmChart] = useState<MusicaEmChart[]>([]);
  const [publicandoFaixaIdx, setPublicandoFaixaIdx] = useState<number | null>(null);
  // Tipo escolhido pra cada faixa pendente na hora de publicar — por padrão
  // "LEAD SINGLE", já que publicar uma faixa pendente costuma ser justamente
  // lançá-la como single durante a era do álbum.
  const [publicarTipoSingle, setPublicarTipoSingle] = useState<Record<number, string>>({});
  // Foco (país-alvo) escolhido pra cada faixa pendente — obrigatório quando
  // ela sai como single (tipo ≠ TRACKLIST ALBUM).
  const [publicarFoco, setPublicarFoco] = useState<Record<number, string>>({});
  // Foco já travado de faixas pendentes (musicaRowIndex → país). Faixa que já
  // tem foco mostra ele só-leitura e não exige escolher de novo.
  const [focosTravadosFaixa, setFocosTravadosFaixa] = useState<Record<number, string>>({});

  // Foco do lançamento da música em edição: null = ainda sem foco salvo.
  const [focoAtual, setFocoAtual] = useState<string | null>(null);
  const [focoCarregando, setFocoCarregando] = useState(false);
  const [focoEdit, setFocoEdit] = useState("");
  const [salvandoFoco, setSalvandoFoco] = useState(false);
  const [focoMsg, setFocoMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  // Código da música em edição no momento — descarta resposta de lerFoco
  // que chega depois de o jogador já ter trocado de item.
  const focoCodigoRef = useRef<string | null>(null);
  // Critério único de admin (isAdminLogin, LoginScreen.tsx) — o backend
  // confere de novo pelo token de sessão, isso aqui só decide o que mostrar.
  const { user: telegramUser } = useTelegramUser();
  const loginAtual = getStoredLogin();
  const loginTgId =
    loginAtual?.id ||
    (telegramUser?.id && telegramUser.id !== "guest" ? String(telegramUser.id) : "");
  const isAdminUser = isAdminLogin(loginAtual, loginTgId);

  // Formulário de "adicionar faixa nova"
  const [addingFaixa, setAddingFaixa] = useState<boolean>(false);
  const [novaFaixaInedita, setNovaFaixaInedita] = useState<boolean>(true);
  const [novaFaixaTitulo, setNovaFaixaTitulo] = useState<string>("");
  const [novaFaixaBusca, setNovaFaixaBusca] = useState<string>("");
  const [novaFaixaTipoSingle, setNovaFaixaTipoSingle] = useState<string>("TRACKLIST ALBUM");
  const [novaFaixaTipoMusica, setNovaFaixaTipoMusica] = useState<string>("SOLO");
  // Artistas 2-6 (feat/parceria) — só faz sentido fora de SOLO.
  const [novaFaixaParticipantes, setNovaFaixaParticipantes] = useState<string>("");
  const [novaFaixaMediaUrl, setNovaFaixaMediaUrl] = useState<string>("");
  const [novaFaixaAudioFile, setNovaFaixaAudioFile] = useState<File | null>(null);
  const [uploadingFaixaAudio, setUploadingFaixaAudio] = useState<boolean>(false);
  const [novaFaixaLetra, setNovaFaixaLetra] = useState<string>("");

  // Editar letra de uma faixa já existente do álbum (inline, por faixa).
  const [editingFaixaLetraIndex, setEditingFaixaLetraIndex] = useState<number | null>(null);
  const [faixaLetraText, setFaixaLetraText] = useState<string>("");
  const [savingFaixaLetra, setSavingFaixaLetra] = useState<boolean>(false);

  // Estúdio de Sincronização — aberto direto da Gestão, tanto pra música
  // avulsa quanto pra faixa de álbum (mesmo sem tópico publicado ainda).
  const [syncStudioTrack, setSyncStudioTrack] = useState<SyncStudioTrack | null>(null);

  // Atualizar artista quando props mudam
  useEffect(() => {
    if (defaultArtist || associatedArtists.length > 0) {
      setSelectedArtist(defaultArtist || associatedArtists[0]);
    }
  }, [defaultArtist, associatedArtists]);

  // Buscar lançamentos do artista e categoria
  useEffect(() => {
    if (!isOpen || !selectedArtist) return;

    let isMounted = true;
    setLoadingReleases(true);
    setFetchError(null);
    setEditingItem(null);
    setReleaseSearch("");

    const query = new URLSearchParams({
      artist: selectedArtist,
      tipo: category,
    });

    fetch(`/api/editar?${query.toString()}`)
      .then((res) => (res.ok ? res.json() : Promise.reject("Erro HTTP " + res.status)))
      .then((data) => {
        if (!isMounted) return;
        if (data?.success) {
          setReleases(data.data || []);
        } else {
          setFetchError(data?.error || "Não foi possível buscar lançamentos.");
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        setFetchError("Erro ao conectar ao servidor de lançamentos.");
      })
      .finally(() => {
        if (isMounted) setLoadingReleases(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, selectedArtist, category]);

  // Busca de "faixa existente" pra vincular a um álbum — só faixas do
  // artista que já têm tópico publicado (Musicas!B preenchido) e ainda não
  // pertencem a nenhum álbum (Musicas!K vazio). Faixas "Pendente" (sem
  // tópico ainda) não entram aqui de propósito: elas já pertencem ao álbum
  // desde a criação, não precisam ser "vinculadas", e publicá-las é uma
  // ação separada que ainda não existe no app.
  useEffect(() => {
    if (!isOpen || category !== "albuns" || !selectedArtist) return;
    fetch(`/api/gestao/faixas-sem-album?artista=${encodeURIComponent(selectedArtist)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.data)) setMusicasEmChart(data.data);
      })
      .catch(() => {});
  }, [isOpen, category, selectedArtist]);

  // Lê o foco travado das faixas pendentes que já têm Código único.
  useEffect(() => {
    let vivo = true;
    for (const f of albumFaixas) {
      if (!f.pendente || !f.codigoUnico) continue;
      const linha = f.musicaRowIndex;
      lerFoco(f.codigoUnico)
        .then((r) => {
          if (!vivo || !r.foco) return;
          setFocosTravadosFaixa((prev) => (prev[linha] === r.foco!.pais ? prev : { ...prev, [linha]: r.foco!.pais }));
        })
        .catch(() => {});
    }
    return () => {
      vivo = false;
    };
  }, [albumFaixas]);

  const fetchAlbumFaixas = (topicId: string) => {
    setLoadingFaixas(true);
    fetch(`/api/gestao/album-faixas?topicId=${encodeURIComponent(topicId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data.data) {
          setAlbumFaixas(data.data.faixas || []);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingFaixas(false));
  };

  // "Voltar" fecha o modal em vez de sair da tela por trás dele.
  useBackClose(isOpen, onClose);

  if (!isOpen) return null;

  // Abrir formulário de edição para um item específico
  const handleStartEdit = (item: ReleaseItem) => {
    setEditingItem(item);
    setEditTitulo(item.titulo);
    setEditDescricao(item.descricao || "");
    setEditLetra(item.fields?.letra || "");
    setEditAudioFile(null);
    setEditAudioUrlInput(item.fields?.audioUrl || "");
    setCapaFile(null);
    setCapaPreview(item.capaUrl || null);
    setEditEncarte(
      item.fields?.encarte
        ? item.fields.encarte.split(",").map((u) => u.trim()).filter(Boolean)
        : [],
    );
    setEditEncarteNewFiles([]);
    setSuccessMsg(null);
    setErrorMsg(null);
    setAlbumFaixas([]);
    setErroOrdem(null);
    setAddingFaixa(false);
    setNovaFaixaTitulo("");
    setNovaFaixaBusca("");
    setNovaFaixaMediaUrl("");
    setNovaFaixaAudioFile(null);
    setNovaFaixaLetra("");
    setNovaFaixaParticipantes("");
    setEditingFaixaLetraIndex(null);
    setFaixaLetraText("");
    if (item.tipo === "albuns" && item.fields?.topicId) {
      fetchAlbumFaixas(item.fields.topicId);
    }
    setFocoAtual(null);
    setFocoEdit("");
    setFocoMsg(null);
    focoCodigoRef.current = item.tipo === "musicas" && item.codigoUnico ? item.codigoUnico : null;
    setFocoCarregando(false);
    if (item.tipo === "musicas" && item.codigoUnico) {
      const codigo = item.codigoUnico;
      setFocoCarregando(true);
      lerFoco(codigo)
        .then((r) => {
          if (focoCodigoRef.current !== codigo) return;
          setFocoAtual(r.foco?.pais ?? null);
          setFocoEdit(r.foco?.pais ?? "");
        })
        .catch(() => {
          if (focoCodigoRef.current !== codigo) return;
          setFocoMsg({ ok: false, texto: "Não foi possível carregar o foco atual." });
        })
        .finally(() => {
          if (focoCodigoRef.current === codigo) setFocoCarregando(false);
        });
    }
    setExtraEdit(emptyExtraMaterialEditorValue());
    if (item.codigoUnico && item.tipo !== "videos") {
      fetchExtraMaterial(item.codigoUnico, item.tipo === "albuns" ? "album" : "musica").then((data) =>
        setExtraEdit({
          shopAtivo: data.shop.length > 0,
          shop: data.shop,
          infoAtivo: !!data.info.trim(),
          info: data.info,
          visualAtivo: data.arte.length > 0,
          arte: data.arte,
        }),
      );
    }
  };

  // Grava a ordem nova no servidor (Musicas!U + tracklist do álbum em
  // Albuns!M, via topicId). Antes a resposta era ignorada e a tela mostrava
  // a ordem nova mesmo quando nada tinha sido gravado; agora, se falhar,
  // avisa e recarrega as faixas do servidor pra tela mostrar o que vale.
  const salvarOrdemFaixas = async (reindexed: AlbumFaixa[]) => {
    const topicId = editingItem?.fields?.topicId || "";
    setSavingOrdem(true);
    try {
      const res = await fetch("/api/gestao/album-faixas/reordenar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topicId,
          ordens: reindexed.map((f) => ({ musicaRowIndex: f.musicaRowIndex, ordem: f.ordem, titulo: f.titulo })),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success !== true) {
        throw new Error(json?.error || "Não foi possível salvar a nova ordem das faixas.");
      }
      setErroOrdem(null);
    } catch (err: any) {
      console.error("Erro ao reordenar faixas:", err);
      setErroOrdem(err?.message || "Não foi possível salvar a nova ordem das faixas.");
      if (topicId) fetchAlbumFaixas(topicId);
    } finally {
      setSavingOrdem(false);
    }
  };

  // Move uma faixa pra cima/baixo na lista, trocando a Ordem com a vizinha,
  // e já salva as duas mudanças na planilha.
  const handleMoveFaixa = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= albumFaixas.length) return;

    const updated = [...albumFaixas];
    [updated[index], updated[target]] = [updated[target], updated[index]];
    // Reatribui a Ordem em sequência (1, 2, 3...) conforme a nova posição.
    const reindexed = updated.map((f, i) => ({ ...f, ordem: i + 1 }));
    setAlbumFaixas(reindexed);
    await salvarOrdemFaixas(reindexed);
  };

  // Edita a Ordem digitando o número direto, em vez de só subir/descer uma
  // posição por vez — pedido depois que mover pro topo com as setas não
  // deixava claro que a Ordem tinha realmente virado 1. Move a faixa pra
  // posição digitada e reindexa todo mundo em sequência (1, 2, 3...), igual
  // ao handleMoveFaixa, só que num pulo só.
  const handleSetOrdem = async (index: number, novaOrdemStr: string) => {
    const novaPosicao = parseInt(novaOrdemStr, 10);
    if (!novaPosicao || novaPosicao < 1) return;
    const alvo = Math.min(novaPosicao, albumFaixas.length) - 1;
    if (alvo === index) return;

    const updated = [...albumFaixas];
    const [faixa] = updated.splice(index, 1);
    updated.splice(alvo, 0, faixa);
    const reindexed = updated.map((f, i) => ({ ...f, ordem: i + 1 }));
    setAlbumFaixas(reindexed);
    await salvarOrdemFaixas(reindexed);
  };

  const handleToggleFaixaLetra = (idx: number) => {
    if (editingFaixaLetraIndex === idx) {
      setEditingFaixaLetraIndex(null);
      return;
    }
    setEditingFaixaLetraIndex(idx);
    setFaixaLetraText(albumFaixas[idx]?.letra || "");
  };

  const handleSaveFaixaLetra = async (faixa: AlbumFaixa, idx: number) => {
    setSavingFaixaLetra(true);
    try {
      const res = await fetch("/api/gestao/faixa-letra", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          musicaRowIndex: faixa.musicaRowIndex,
          titulo: faixa.titulo,
          codigoUnico: faixa.codigoUnico,
          letra: faixaLetraText,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Erro ao salvar letra.");
      setAlbumFaixas((prev) =>
        prev.map((f, i) => (i === idx ? { ...f, letra: faixaLetraText } : f)),
      );
      setEditingFaixaLetraIndex(null);
    } catch (err: any) {
      setErrorMsg(err.message || "Erro ao salvar letra da faixa.");
    } finally {
      setSavingFaixaLetra(false);
    }
  };

  const handleAddFaixa = async () => {
    if (!editingItem?.fields?.topicId) return;
    if (novaFaixaInedita && !novaFaixaTitulo.trim()) {
      setErrorMsg("Informe o título da nova faixa.");
      return;
    }
    if (novaFaixaInedita && !novaFaixaMediaUrl.trim() && !novaFaixaAudioFile) {
      setErrorMsg("Envie o arquivo de áudio ou informe o link (Drive/YouTube) da nova faixa.");
      return;
    }
    if (!novaFaixaInedita && !novaFaixaTitulo.trim()) {
      setErrorMsg("Selecione a música existente pra adicionar.");
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      let mediaUrl = novaFaixaMediaUrl.trim();
      if (novaFaixaInedita && novaFaixaAudioFile) {
        setUploadingFaixaAudio(true);
        mediaUrl = await handleUploadAudioToDrive(
          novaFaixaAudioFile,
          `AUDIO_${selectedArtist || "faixa"}_${novaFaixaTitulo}_${Date.now()}`,
        );
        setUploadingFaixaAudio(false);
      }

      const res = await fetch("/api/gestao/album/substituir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          albumTopicId: editingItem.fields.topicId,
          novasFaixas: [
            {
              num: albumFaixas.length + 1,
              inedita: novaFaixaInedita,
              titulo: novaFaixaTitulo,
              tipoSingle: novaFaixaTipoSingle,
              tipoMusica: novaFaixaTipoMusica,
              participantes:
                novaFaixaTipoMusica !== "SOLO"
                  ? novaFaixaParticipantes
                      .split(",")
                      .map((p) => p.trim())
                      .filter(Boolean)
                  : [],
              mediaUrl,
              letra: novaFaixaLetra.trim(),
              abrirTopico: false,
            },
          ],
          nomeJogador: selectedArtist || "Jogador",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Erro ao adicionar faixa.");
      }
      if (json.data?.faixasFalhas?.length > 0) {
        // A faixa selecionada não bateu com nenhuma linha em "Musicas" nem
        // pôde ser criada — não finge sucesso, mostra o motivo real.
        throw new Error(json.data.mensagem || "Não foi possível vincular a faixa selecionada.");
      }
      setSuccessMsg(json.data?.mensagem || "Faixa adicionada com sucesso!");
      setAddingFaixa(false);
      setNovaFaixaTitulo("");
      setNovaFaixaBusca("");
      setNovaFaixaMediaUrl("");
      setNovaFaixaAudioFile(null);
      setNovaFaixaLetra("");
    setNovaFaixaParticipantes("");
      fetchAlbumFaixas(editingItem.fields.topicId);
      const duracaoMsg = json.data?.faixasCriadas?.length > 0 ? 6000 : 2000;
      setTimeout(() => setSuccessMsg(null), duracaoMsg);
    } catch (err: any) {
      setErrorMsg(err.message || "Erro ao adicionar faixa.");
    } finally {
      setSaving(false);
      setUploadingFaixaAudio(false);
    }
  };

  // Publica o tópico de uma faixa "Pendente" — a partir daqui ela some da
  // lista de pendentes, recebe comentário no fórum e conta prestígio/REGISTRO
  // igual uma faixa avulsa (mesma regra confirmada com o usuário).
  const handlePublicarFaixa = async (faixa: AlbumFaixa, idx: number) => {
    const tipoEscolhido = publicarTipoSingle[faixa.musicaRowIndex] || "LEAD SINGLE";
    const focoEscolhido = publicarFoco[faixa.musicaRowIndex] || "";
    // Faixa com foco já travado não exige escolher (nem grava) de novo.
    const exigeFoco = tipoEscolhido !== "TRACKLIST ALBUM" && !focosTravadosFaixa[faixa.musicaRowIndex];
    if (exigeFoco && !focoEscolhido) {
      setErrorMsg("Escolha o foco do lançamento.");
      return;
    }
    setPublicandoFaixaIdx(idx);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/gestao/faixa/publicar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          musicaRowIndex: faixa.musicaRowIndex,
          titulo: faixa.titulo,
          codigoUnico: faixa.codigoUnico,
          nomeJogador: selectedArtist || "Jogador",
          tipoSingle: tipoEscolhido,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Erro ao publicar faixa.");
      }
      // Foco só dá pra gravar agora, com o Código único devolvido pela
      // publicação. Falhou: a faixa já foi publicada, só avisa.
      if (exigeFoco) {
        const codigo: string = json.data?.codigoUnico || "";
        // Faixa que já tinha foco salvo (travado) não grava de novo — senão
        // o 409 do backend viraria um aviso falso de "foco não salvo".
        const jaTemFoco = codigo
          ? await lerFoco(codigo).then(
              (r) => r.foco !== null,
              () => false,
            )
          : false;
        if (!jaTemFoco) {
          const focoOk = codigo
            ? await salvarFoco(codigo, focoEscolhido).then(
                () => true,
                () => false,
              )
            : false;
          if (!focoOk) {
            setErrorMsg("Música registrada, mas o foco não foi salvo. Defina na edição.");
          }
        }
      }
      setSuccessMsg("Faixa publicada com sucesso!");
      if (editingItem?.fields?.topicId) {
        fetchAlbumFaixas(editingItem.fields.topicId);
      }
      setTimeout(() => setSuccessMsg(null), 2000);
    } catch (err: any) {
      setErrorMsg(err.message || "Erro ao publicar faixa.");
    } finally {
      setPublicandoFaixaIdx(null);
    }
  };

  // Grava o foco da música em edição. Não-admin só consegue quando ainda
  // não há foco (o backend devolve 409 se já tiver); admin troca sempre.
  const handleSalvarFoco = async () => {
    const codigo = editingItem?.codigoUnico;
    if (!codigo || !focoEdit) return;
    setSalvandoFoco(true);
    setFocoMsg(null);
    try {
      await salvarFoco(codigo, focoEdit);
      setFocoAtual(focoEdit);
      setFocoMsg({ ok: true, texto: "Foco salvo." });
    } catch (err) {
      setFocoMsg({
        ok: false,
        texto:
          err instanceof Error && err.message ? err.message : "Não foi possível salvar o foco.",
      });
    } finally {
      setSalvandoFoco(false);
    }
  };

  // Upload direto pro Drive (mesmo padrão do Lançamento em Gestao.tsx) — pasta
  // "musicaAudio" pra áudio de faixa nova, evita depender só de link colado.
  const handleUploadAudioToDrive = async (file: File, customName?: string): Promise<string> => {
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("fileName", customName || file.name);
      formData.append("folderType", "musicaAudio");

      const res = await fetch("/api/gestao/upload", { method: "POST", body: formData });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data?.data?.fileUrl) {
        return data.data.fileUrl;
      }
    } catch (err) {
      console.warn("[EditModal] Upload de áudio por FormData falhou, tentando Base64:", err);
    }

    try {
      const base64 = await fileToBase64(file);
      const res = await fetch("/api/gestao/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: customName || file.name,
          mimeType: file.type || "audio/mpeg",
          base64Data: base64,
          folderType: "musicaAudio",
        }),
      });
      const data = await res.json().catch(() => null);
      if (data?.data?.fileUrl) return data.data.fileUrl;
    } catch (err) {
      console.warn("[EditModal] Upload de áudio por Base64 falhou:", err);
    }

    throw new Error("Não foi possível fazer upload do áudio.");
  };

  const handleUploadEncarteImageToDrive = async (file: File, customName: string): Promise<string> => {
    const base64 = await fileToBase64(file);
    const res = await fetch("/api/gestao/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: customName,
        mimeType: file.type || "image/jpeg",
        base64Data: base64,
        folderType: "album",
      }),
    });
    const data = await res.json().catch(() => null);
    if (data?.data?.fileUrl) return data.data.fileUrl;
    throw new Error("Não foi possível fazer upload da imagem do encarte.");
  };

  // Converte imagem para base64
  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (error) => reject(error);
    });
  };

  // Salvar edições
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editTitulo.trim()) {
      setErrorMsg("O título é obrigatório.");
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      let capaBase64 = undefined;
      let capaMimeType = undefined;

      if (capaFile) {
        capaBase64 = await fileToBase64(capaFile);
        capaMimeType = capaFile.type;
      }

      let audioUrl: string | undefined = undefined;
      if (category === "musicas") {
        if (editAudioFile) {
          audioUrl = await handleUploadAudioToDrive(editAudioFile, editTitulo.trim());
        } else if (editAudioUrlInput.trim() && editAudioUrlInput.trim() !== editingItem.fields?.audioUrl) {
          audioUrl = editAudioUrlInput.trim();
        }
      }

      // Encarte — o que sobrou depois de remover (editEncarte) + o que for
      // enviado agora (editEncarteNewFiles), nessa ordem.
      let encarteFinal: string[] | undefined = undefined;
      if (category === "albuns") {
        setUploadingEncarte(true);
        try {
          const novasUrls = await Promise.all(
            editEncarteNewFiles.map((f, i) =>
              handleUploadEncarteImageToDrive(f, `ENCARTE_${i + 1}_${selectedArtist}_${editTitulo.trim()}_${Date.now()}.jpg`),
            ),
          );
          encarteFinal = [...editEncarte, ...novasUrls];
        } finally {
          setUploadingEncarte(false);
        }
      }

      const payload = {
        tipo: category,
        rowIndex: editingItem.rowIndex,
        titulo: editTitulo.trim(),
        oldTitulo: editingItem.titulo,
        descricao: editDescricao.trim(),
        artista: selectedArtist,
        oldCapaUrl: editingItem.capaUrl,
        // Chave estável pra achar a linha certa em EDIÇÃO CHARTS — buscar só
        // por título (mesmo já reconstruído com o prefixo do artista) é
        // frágil contra qualquer divergência de formatação; código único
        // nunca muda e já existe desde a criação (ver bug real documentado
        // em updateReleaseController, editController.ts).
        ...(editingItem.codigoUnico ? { codigoUnico: editingItem.codigoUnico } : {}),
        ...(editingItem.fields?.topicId ? { topicId: editingItem.fields.topicId } : {}),
        ...(encarteFinal ? { encarte: encarteFinal } : {}),
        capaBase64,
        capaMimeType,
        ...(category === "musicas" ? { letra: editLetra } : {}),
        ...(audioUrl ? { audioUrl } : {}),
      };

      const res = await fetch("/api/editar", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Erro ao salvar edições.");
      }

      if (editingItem.codigoUnico && category !== "videos") {
        await saveExtraMaterial(editingItem.codigoUnico, category === "albuns" ? "album" : "musica", {
          shop: extraEdit.shopAtivo ? extraEdit.shop : [],
          info: extraEdit.infoAtivo ? extraEdit.info : "",
          arte: extraEdit.visualAtivo ? extraEdit.arte : [],
        }).catch(() => {});
      }

      setSuccessMsg("Lançamento atualizado com sucesso!");

      // Atualizar lista localmente
      setReleases((prev) =>
        prev.map((r) =>
          r.rowIndex === editingItem.rowIndex
            ? {
                ...r,
                titulo: editTitulo.trim(),
                descricao: editDescricao.trim(),
                capaUrl: json.capaUrl || r.capaUrl,
                fields:
                  category === "musicas"
                    ? { ...r.fields, letra: editLetra, ...(audioUrl ? { audioUrl } : {}) }
                    : category === "albuns" && encarteFinal
                      ? { ...r.fields, encarte: encarteFinal.join(", ") }
                      : r.fields,
              }
            : r,
        ),
      );

      setTimeout(() => {
        setEditingItem(null);
        setSuccessMsg(null);
        setEditEncarteNewFiles([]);
      }, 1200);
    } catch (err: any) {
      setErrorMsg(err.message || "Erro durante o salvamento.");
    } finally {
      setSaving(false);
    }
  };

  const releaseSearchNorm = releaseSearch.trim().toLowerCase();
  const releasesFiltrados = releaseSearchNorm
    ? releases.filter((r) => r.titulo.toLowerCase().includes(releaseSearchNorm))
    : releases;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-veu-80 backdrop-blur-md animate-fade-in">
      <div className="bg-fundo-neutro-900 border border-linha w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* HEADER DO MODAL */}
        <div className="flex items-center justify-between p-6 border-b border-linha bg-fundo-neutro-950-60">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-2xl bg-fundo-ambar-500-20 text-texto-ambar-400 grid place-items-center">
              <Pencil className="size-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-texto-sobre-midia uppercase tracking-tight">
                Editar Lançamentos
              </h2>
              <p className="text-xs text-texto-secundario-4">
                Selecione o artista e a categoria para alterar mídias existentes.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-2xl bg-fundo-neutro-800 hover:bg-fundo-neutro-700 text-texto-secundario-4 hover:text-texto-sobre-midia transition"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* CONTROLES: ARTISTA E CATEGORIA */}
        <div className="p-6 border-b border-linha bg-fundo-neutro-900-50 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Seletor de Artista */}
            <div>
              <label className="block text-xs font-bold text-texto-secundario-4 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <User className="size-3.5 text-texto-ambar-400" />
                Artista Responsável
              </label>
              {associatedArtists.length > 1 ? (
                <select
                  value={selectedArtist}
                  onChange={(e) => setSelectedArtist(e.target.value)}
                  className="w-full px-4 py-2.5 bg-fundo-neutro-800 border border-linha rounded-2xl text-sm text-texto-principal focus:outline-none focus:border-linha-ambar-500"
                >
                  {associatedArtists.map((art) => (
                    <option key={art} value={art}>
                      {art}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={selectedArtist}
                  onChange={(e) => setSelectedArtist(e.target.value)}
                  placeholder="Nome do Artista"
                  className="w-full px-4 py-2.5 bg-fundo-neutro-800 border border-linha rounded-2xl text-sm text-texto-principal focus:outline-none focus:border-linha-ambar-500"
                />
              )}
            </div>

            {/* Seletor de Categoria */}
            <div>
              <label className="block text-xs font-bold text-texto-secundario-4 uppercase tracking-wider mb-2">
                Categoria da Mídia
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-fundo-neutro-950 p-1 rounded-2xl border border-linha-2">
                {CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => setCategory(cat.id as EditCategory)}
                      className={`flex flex-col items-center justify-center p-2 rounded-xl text-[11px] font-bold transition ${
                        active
                          ? "bg-fundo-ambar-500 text-black shadow-md"
                          : "text-texto-secundario-4 hover:text-texto-principal hover:bg-fundo-neutro-800-50"
                      }`}
                    >
                      <Icon className="size-3.5 mb-1" />
                      <span className="truncate w-full text-center">{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* CORPO DO MODAL: LISTAGEM OU EDIÇÃO DA MÍDIA */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {editingItem ? (
            /* PAINEL DE EDIÇÃO DO ITEM */
            <form onSubmit={handleSaveEdit} className="space-y-6 animate-fade-in">
              <div className="flex items-center justify-between pb-3 border-b border-linha">
                <span className="text-xs font-black text-texto-ambar-400 uppercase tracking-wider">
                  Editando: {editingItem.titulo}
                </span>
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="text-xs font-bold text-texto-secundario-4 hover:text-texto-principal underline"
                >
                  Voltar para lista
                </button>
              </div>

              {/* TÍTULO */}
              <div>
                <label className="block text-xs font-bold text-texto-secundario-4 uppercase tracking-wider mb-2">
                  Novo Título
                </label>
                <input
                  type="text"
                  value={editTitulo}
                  onChange={(e) => setEditTitulo(e.target.value)}
                  className="w-full px-4 py-3 bg-fundo-neutro-800 border border-linha rounded-2xl text-sm text-texto-principal focus:outline-none focus:border-linha-ambar-500"
                  required
                />
              </div>

              {/* ENCARTE — apenas Álbuns. Antes só dava pra editar numa tela
                  separada ("Substituir nos Charts"), pouco descoberta.
                  Agora fica direto aqui, junto de título/capa/faixas. */}
              {category === "albuns" && (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-texto-secundario-4 uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="size-3.5 text-texto-ambar-400" />
                    Encarte
                  </label>
                  {editEncarte.length > 0 && (
                    <div className="grid grid-cols-4 gap-2">
                      {editEncarte.map((url, i) => (
                        <div
                          key={`${url}-${i}`}
                          draggable
                          onDragStart={() => setEncarteDragIndex(i)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault();
                            setEncarteDragIndex((from) => {
                              if (from === null || from === i) return null;
                              setEditEncarte((prev) => {
                                const next = [...prev];
                                const [moved] = next.splice(from, 1);
                                next.splice(i, 0, moved);
                                return next;
                              });
                              return null;
                            });
                          }}
                          onDragEnd={() => setEncarteDragIndex(null)}
                          className={`relative aspect-square rounded-lg overflow-hidden border bg-fundo-neutro-900 cursor-grab active:cursor-grabbing transition ${
                            encarteDragIndex === i ? "border-linha-esmeralda-400 opacity-50" : "border-linha"
                          }`}
                        >
                          <SmartImg
                            src={url}
                            size={300}
                            wide
                            alt={`Encarte ${i + 1}`}
                            className="w-full h-full object-cover"
                            fallback={
                              <div className="w-full h-full grid place-items-center text-[10px] text-texto-secundario-2 text-center px-1">
                                Não foi possível carregar
                              </div>
                            }
                          />
                          <button
                            type="button"
                            onClick={() => setEditEncarte((prev) => prev.filter((_, idx) => idx !== i))}
                            className="absolute top-1 right-1 size-6 rounded-full bg-veu-70 text-texto-vermelho-400 grid place-items-center hover:bg-veu-90"
                            title="Remover essa imagem do encarte"
                          >
                            <X className="size-3.5" />
                          </button>
                          {/* Reordenar — só muda o estado local (editEncarte);
                              a ordem nova só grava de verdade quando o jogador
                              clicar em "Salvar alterações", igual o resto do
                              formulário (nunca salva sozinho ao clicar aqui). */}
                          <div className="absolute bottom-1 right-1 flex gap-1">
                            <button
                              type="button"
                              disabled={i === 0}
                              onClick={() =>
                                setEditEncarte((prev) => {
                                  const next = [...prev];
                                  [next[i - 1], next[i]] = [next[i], next[i - 1]];
                                  return next;
                                })
                              }
                              className="size-6 rounded-full bg-veu-70 text-texto-secundario-3 hover:text-texto-sobre-midia hover:bg-veu-90 grid place-items-center disabled:opacity-30 disabled:pointer-events-none"
                              title="Mover pra trás"
                            >
                              <ArrowUp className="size-3 -rotate-90" />
                            </button>
                            <button
                              type="button"
                              disabled={i === editEncarte.length - 1}
                              onClick={() =>
                                setEditEncarte((prev) => {
                                  const next = [...prev];
                                  [next[i], next[i + 1]] = [next[i + 1], next[i]];
                                  return next;
                                })
                              }
                              className="size-6 rounded-full bg-veu-70 text-texto-secundario-3 hover:text-texto-sobre-midia hover:bg-veu-90 grid place-items-center disabled:opacity-30 disabled:pointer-events-none"
                              title="Mover pra frente"
                            >
                              <ArrowDown className="size-3 -rotate-90" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {editEncarteNewFiles.length > 0 && (
                    <p className="text-[11px] text-texto-esmeralda-400">
                      {editEncarteNewFiles.length} imagem(ns) nova(s) selecionada(s) — soma às de cima ao salvar.
                    </p>
                  )}
                  <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-fundo-neutro-800 hover:bg-fundo-neutro-700 text-texto-principal font-bold text-xs uppercase tracking-wider border border-linha transition">
                    <span>Adicionar imagens</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => e.target.files && setEditEncarteNewFiles(Array.from(e.target.files))}
                      className="hidden"
                    />
                  </label>
                </div>
              )}

              {/* FAIXAS DO ÁLBUM (reordenar + adicionar) — apenas Álbuns */}
              {category === "albuns" && (
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-texto-secundario-4 uppercase tracking-wider flex items-center gap-1.5">
                    <ListMusic className="size-3.5 text-texto-ambar-400" />
                    Faixas do Álbum
                  </label>

                  {erroOrdem && (
                    <div className="p-2.5 bg-fundo-vermelho-500-10 border border-linha-vermelho-500-30 rounded-xl text-texto-vermelho-400 text-[11px] font-bold flex items-center gap-2">
                      <AlertCircle className="size-4 shrink-0" />
                      <span className="min-w-0">{erroOrdem}</span>
                    </div>
                  )}

                  {loadingFaixas ? (
                    <div className="flex items-center gap-2 text-xs text-texto-secundario-4 py-4">
                      <Loader2 className="size-4 animate-spin" /> Carregando faixas...
                    </div>
                  ) : albumFaixas.length === 0 ? (
                    <p className="text-xs text-texto-secundario-2 italic py-2">
                      Nenhuma faixa vinculada a este álbum ainda.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {albumFaixas.map((faixa, idx) => {
                        const discoAtual = faixa.disco && faixa.disco > 0 ? faixa.disco : 1;
                        const discoAnterior =
                          idx > 0 ? (albumFaixas[idx - 1].disco && albumFaixas[idx - 1].disco! > 0 ? albumFaixas[idx - 1].disco! : 1) : null;
                        const mostraCabecalhoDisco =
                          albumFaixas.some((f) => (f.disco || 1) !== discoAtual) &&
                          (idx === 0 || discoAtual !== discoAnterior);
                        // Faixa pendente que sai como single precisa de foco pra publicar.
                        const publicaComoSingle =
                          faixa.pendente &&
                          (publicarTipoSingle[faixa.musicaRowIndex] || "LEAD SINGLE") !==
                            "TRACKLIST ALBUM";
                        const focoTravadoFaixa = focosTravadosFaixa[faixa.musicaRowIndex];
                        const faltaFocoPublicar =
                          publicaComoSingle && !focoTravadoFaixa && !publicarFoco[faixa.musicaRowIndex];
                        return (
                      <div key={faixa.musicaRowIndex}>
                          {mostraCabecalhoDisco && (
                            <p className="text-xs font-black uppercase tracking-wider text-texto-ambar-400 mt-3 mb-1 first:mt-0">
                              Disco {discoAtual}
                            </p>
                          )}
                          <div className="flex items-center gap-2 p-2.5 bg-fundo-neutro-800-40 border border-linha rounded-xl">
                            <input
                              type="number"
                              min={1}
                              max={albumFaixas.length}
                              defaultValue={faixa.ordem}
                              key={`ordem-${faixa.musicaRowIndex}-${faixa.ordem}`}
                              disabled={savingOrdem}
                              onBlur={(e) => handleSetOrdem(idx, e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                              }}
                              title="Editar posição na tracklist"
                              className="w-9 text-center font-mono text-[11px] text-texto-secundario-3 bg-fundo-neutro-900 border border-linha rounded-md py-1 outline-none focus:border-linha-ambar-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                            <span className="flex-1 min-w-0 text-xs font-semibold text-texto-neutro-200 truncate">
                              {faixa.titulo}
                            </span>
                            {faixa.pendente && (
                              <span className="px-2 py-0.5 rounded-full bg-fundo-amarelo-500-15 text-texto-amarelo-400 text-[10px] font-black uppercase tracking-wide">
                                Pendente
                              </span>
                            )}
                            {faixa.pendente && (
                              <select
                                value={publicarTipoSingle[faixa.musicaRowIndex] || "LEAD SINGLE"}
                                onChange={(e) =>
                                  setPublicarTipoSingle((prev) => ({
                                    ...prev,
                                    [faixa.musicaRowIndex]: e.target.value,
                                  }))
                                }
                                disabled={publicandoFaixaIdx === idx}
                                title="Tipo do lançamento ao publicar"
                                className="text-[10px] font-bold bg-fundo-neutro-900 border border-linha rounded-md py-1 px-1.5 text-texto-secundario-3 outline-none focus:border-linha-ambar-500"
                              >
                                {TIPOS_SINGLE_FAIXA.map((tipo) => (
                                  <option key={tipo} value={tipo}>
                                    {tipo}
                                  </option>
                                ))}
                              </select>
                            )}
                            {faixa.pendente && (
                              <button
                                type="button"
                                disabled={publicandoFaixaIdx === idx || faltaFocoPublicar}
                                onClick={() => handlePublicarFaixa(faixa, idx)}
                                className="px-2.5 py-1.5 rounded-lg bg-fundo-ambar-500 hover:bg-fundo-ambar-400 text-black text-[10px] font-black uppercase inline-flex items-center gap-1 disabled:opacity-50"
                                title="Publicar faixa (abre tópico no fórum)"
                              >
                                {publicandoFaixaIdx === idx ? (
                                  <Loader2 className="size-3 animate-spin" />
                                ) : (
                                  <Sparkles className="size-3" />
                                )}
                                Publicar
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleToggleFaixaLetra(idx)}
                              className={`size-7 rounded-lg grid place-items-center transition ${
                                faixa.letra
                                  ? "bg-fundo-ambar-500-20 text-texto-ambar-400 hover:bg-fundo-ambar-500-30"
                                  : "bg-fundo-neutro-900 hover:bg-fundo-neutro-700 text-texto-secundario-4 hover:text-texto-principal"
                              }`}
                              title={faixa.letra ? "Editar letra" : "Inserir letra"}
                            >
                              <FileText className="size-3.5" />
                            </button>
                            {faixa.audioUrl && faixa.letra?.trim() && (
                              <button
                                type="button"
                                onClick={() =>
                                  setSyncStudioTrack({
                                    musicaRowIndex: faixa.musicaRowIndex,
                                    codigoUnico: faixa.codigoUnico,
                                    titulo: faixa.titulo,
                                    artista: editingItem?.artista || selectedArtist,
                                    audioUrl: faixa.audioUrl,
                                    letra: faixa.letra || "",
                                    letraSincronizada: faixa.letraSincronizada || null,
                                  })
                                }
                                className="size-7 rounded-lg bg-fundo-esmeralda-500-15 hover:bg-fundo-esmeralda-500-25 text-texto-esmeralda-400 grid place-items-center transition"
                                title="Estúdio de Sincronização — funciona mesmo sem tópico publicado"
                              >
                                <Mic2 className="size-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={idx === 0 || savingOrdem}
                              onClick={() => handleMoveFaixa(idx, -1)}
                              className="size-7 rounded-lg bg-fundo-neutro-900 hover:bg-fundo-neutro-700 text-texto-secundario-4 hover:text-texto-principal grid place-items-center transition disabled:opacity-30 disabled:pointer-events-none"
                              title="Mover pra cima"
                            >
                              <ArrowUp className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === albumFaixas.length - 1 || savingOrdem}
                              onClick={() => handleMoveFaixa(idx, 1)}
                              className="size-7 rounded-lg bg-fundo-neutro-900 hover:bg-fundo-neutro-700 text-texto-secundario-4 hover:text-texto-principal grid place-items-center transition disabled:opacity-30 disabled:pointer-events-none"
                              title="Mover pra baixo"
                            >
                              <ArrowDown className="size-3.5" />
                            </button>
                          </div>

                            {publicaComoSingle && (
                              <div className="mt-1.5 flex items-center gap-2 p-2.5 bg-fundo-neutro-800-40 border border-linha rounded-xl">
                                <span className="shrink-0 text-[10px] font-black uppercase tracking-wide text-texto-secundario-4">
                                  Foco
                                </span>
                                <div className="flex-1 min-w-0">
                                  {focoTravadoFaixa ? (
                                    <p className="truncate px-1 text-[11px] font-bold text-texto-principal">
                                      {rotuloFoco(focoTravadoFaixa)}
                                      <span className="ml-1.5 font-normal text-texto-secundario-2">
                                        (já definido)
                                      </span>
                                    </p>
                                  ) : (
                                  <FocoSelect
                                    value={publicarFoco[faixa.musicaRowIndex] || ""}
                                    onChange={(v) =>
                                      setPublicarFoco((prev) => ({
                                        ...prev,
                                        [faixa.musicaRowIndex]: v,
                                      }))
                                    }
                                    obrigatorio
                                    semAjuda
                                    disabled={publicandoFaixaIdx === idx}
                                    className="w-full min-w-0 text-[11px] font-bold bg-fundo-neutro-900 border border-linha rounded-md py-1 px-1.5 text-texto-secundario-3 outline-none focus:border-linha-ambar-500 disabled:opacity-50"
                                  />
                                  )}
                                </div>
                              </div>
                            )}

                          {editingFaixaLetraIndex === idx && (
                            <div className="mt-1.5 p-2.5 bg-fundo-neutro-800-60 border border-linha-ambar-500-30 rounded-xl space-y-2">
                              <textarea
                                rows={6}
                                autoFocus
                                value={faixaLetraText}
                                onChange={(e) => setFaixaLetraText(e.target.value)}
                                placeholder="Cole ou digite a letra completa..."
                                className="w-full bg-fundo-neutro-900 border border-linha rounded-lg px-3 py-2 text-xs text-texto-principal placeholder-neutral-500 focus:border-linha-ambar-500 focus:outline-none resize-y"
                              />
                              <div className="flex justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditingFaixaLetraIndex(null)}
                                  className="px-3 py-1.5 rounded-lg bg-fundo-neutro-900 text-texto-secundario-4 text-[11px] font-bold uppercase"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="button"
                                  disabled={savingFaixaLetra}
                                  onClick={() => handleSaveFaixaLetra(faixa, idx)}
                                  className="px-3 py-1.5 rounded-lg bg-fundo-ambar-500 hover:bg-fundo-ambar-400 text-black text-[11px] font-black uppercase inline-flex items-center gap-1.5 disabled:opacity-50"
                                >
                                  <Check className="size-3.5" />
                                  {savingFaixaLetra ? "Salvando..." : "Salvar Letra"}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                        );
                      })}
                    </div>
                  )}

                  {addingFaixa ? (
                    <div className="p-3 bg-fundo-neutro-800-40 border border-linha rounded-2xl space-y-2.5">
                      <button
                        type="button"
                        onClick={() => setNovaFaixaInedita(!novaFaixaInedita)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase transition ${
                          novaFaixaInedita
                            ? "bg-fundo-ambar-500-20 text-texto-ambar-400 border border-linha-ambar-500-30"
                            : "bg-fundo-neutro-900 text-texto-secundario-4"
                        }`}
                      >
                        {novaFaixaInedita ? "Música Não Existente" : "Música Existente"}
                      </button>

                      {novaFaixaInedita ? (
                        <>
                          <input
                            type="text"
                            value={novaFaixaTitulo}
                            onChange={(e) => setNovaFaixaTitulo(e.target.value)}
                            placeholder="Título da faixa"
                            className="w-full bg-fundo-neutro-900 border border-linha rounded-lg px-3 py-2 text-xs text-texto-principal placeholder-neutral-500 focus:border-linha-ambar-500 focus:outline-none"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={novaFaixaTipoSingle}
                              onChange={(e) => setNovaFaixaTipoSingle(e.target.value)}
                              className="w-full bg-fundo-neutro-900 border border-linha rounded-lg px-3 py-2 text-xs text-texto-principal focus:border-linha-ambar-500 focus:outline-none"
                            >
                              {TIPOS_SINGLE_FAIXA.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                            <select
                              value={novaFaixaTipoMusica}
                              onChange={(e) => setNovaFaixaTipoMusica(e.target.value)}
                              className="w-full bg-fundo-neutro-900 border border-linha rounded-lg px-3 py-2 text-xs text-texto-principal focus:border-linha-ambar-500 focus:outline-none"
                            >
                              {TIPOS_MUSICA_FAIXA.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </div>
                          {novaFaixaTipoMusica !== "SOLO" && (
                            <input
                              type="text"
                              value={novaFaixaParticipantes}
                              onChange={(e) => setNovaFaixaParticipantes(e.target.value)}
                              placeholder="Artistas (feat/parceria), separados por vírgula"
                              className="w-full bg-fundo-neutro-900 border border-linha rounded-lg px-3 py-2 text-xs text-texto-principal placeholder-neutral-500 focus:border-linha-ambar-500 focus:outline-none"
                            />
                          )}
                          <div className="space-y-1.5">
                            <input
                              type="file"
                              accept="audio/*"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  setNovaFaixaAudioFile(f);
                                  setNovaFaixaMediaUrl("");
                                }
                              }}
                              className="hidden"
                              id="nova-faixa-audio-input"
                            />
                            <label
                              htmlFor="nova-faixa-audio-input"
                              className="w-full inline-flex items-center gap-2 bg-fundo-neutro-900 border border-linha rounded-lg px-3 py-2 text-xs text-texto-principal cursor-pointer hover:border-linha-ambar-500 transition"
                            >
                              <Upload className="size-3.5 text-texto-ambar-400 shrink-0" />
                              <span className="truncate">
                                {novaFaixaAudioFile ? novaFaixaAudioFile.name : "Fazer upload do áudio"}
                              </span>
                            </label>
                            <p className="text-[10px] text-texto-secundario-2 text-center">ou</p>
                            <input
                              type="text"
                              value={novaFaixaMediaUrl}
                              onChange={(e) => {
                                setNovaFaixaMediaUrl(e.target.value);
                                if (e.target.value) setNovaFaixaAudioFile(null);
                              }}
                              placeholder="Link do Drive ou YouTube (áudio)"
                              className="w-full bg-fundo-neutro-900 border border-linha rounded-lg px-3 py-2 text-xs text-texto-principal placeholder-neutral-500 focus:border-linha-ambar-500 focus:outline-none"
                            />
                          </div>
                          <textarea
                            rows={4}
                            value={novaFaixaLetra}
                            onChange={(e) => setNovaFaixaLetra(e.target.value)}
                            placeholder="Letra da faixa (opcional)"
                            className="w-full bg-fundo-neutro-900 border border-linha rounded-lg px-3 py-2 text-xs text-texto-principal placeholder-neutral-500 focus:border-linha-ambar-500 focus:outline-none resize-y"
                          />
                        </>
                      ) : (
                        <div className="relative">
                          {novaFaixaTitulo ? (
                            <div className="flex items-center justify-between gap-3 bg-fundo-ambar-500-10 border border-linha-ambar-500-30 rounded-lg px-3 py-2">
                              <span className="text-xs text-texto-principal font-bold truncate">
                                {novaFaixaTitulo}
                              </span>
                              <button
                                type="button"
                                onClick={() => setNovaFaixaTitulo("")}
                                className="text-[11px] font-bold text-texto-ambar-400 hover:text-texto-ambar-300 shrink-0"
                              >
                                Trocar
                              </button>
                            </div>
                          ) : (
                            <>
                              <input
                                type="text"
                                value={novaFaixaBusca}
                                onChange={(e) => setNovaFaixaBusca(e.target.value)}
                                placeholder="Busque uma faixa já publicada, sem álbum..."
                                className="w-full bg-fundo-neutro-900 border border-linha rounded-lg px-3 py-2 text-xs text-texto-principal placeholder-neutral-500 focus:border-linha-ambar-500 focus:outline-none"
                              />
                              {novaFaixaBusca.trim().length > 0 && (
                                <div className="mt-1 max-h-40 overflow-y-auto bg-fundo-neutro-900 border border-linha rounded-xl">
                                  {musicasEmChart
                                    .filter((m) =>
                                      m.label.toLowerCase().includes(novaFaixaBusca.trim().toLowerCase()),
                                    )
                                    .slice(0, 20)
                                    .map((m) => (
                                      <button
                                        key={m.label}
                                        type="button"
                                        onClick={() => {
                                          setNovaFaixaTitulo(m.label);
                                          setNovaFaixaBusca("");
                                        }}
                                        className="w-full text-left px-3 py-2 text-xs text-texto-principal hover:bg-fundo-ambar-500-10 border-b border-linha-2 last:border-b-0"
                                      >
                                        {m.label}
                                      </button>
                                    ))}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setAddingFaixa(false)}
                          className="px-3 py-2 rounded-xl bg-fundo-neutro-900 text-texto-secundario-4 text-[11px] font-bold uppercase"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={handleAddFaixa}
                          disabled={saving}
                          className="px-3 py-2 rounded-xl bg-fundo-ambar-500 hover:bg-fundo-ambar-400 text-black text-[11px] font-black uppercase disabled:opacity-50"
                        >
                          {uploadingFaixaAudio
                            ? "Enviando áudio..."
                            : saving
                              ? "Adicionando..."
                              : "Adicionar Faixa"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddingFaixa(true)}
                      className="inline-flex items-center gap-2 text-xs font-bold text-texto-ambar-400 hover:text-texto-ambar-300 transition"
                    >
                      <Plus className="size-4" />
                      Adicionar Faixa
                    </button>
                  )}
                </div>
              )}

              {/* DESCRIÇÃO (apenas para Vídeos) */}
              {category === "videos" && (
                <div>
                  <label className="block text-xs font-bold text-texto-secundario-4 uppercase tracking-wider mb-2">
                    Nova Descrição
                  </label>
                  <textarea
                    rows={3}
                    value={editDescricao}
                    onChange={(e) => setEditDescricao(e.target.value)}
                    placeholder="Descrição oficial do vídeo/clipe..."
                    className="w-full px-4 py-3 bg-fundo-neutro-800 border border-linha rounded-2xl text-sm text-texto-principal focus:outline-none focus:border-linha-ambar-500"
                  />
                </div>
              )}

              {/* ÁUDIO (apenas para Músicas) — inserir (quando faltava) ou
                  trocar o áudio já lançado, gravado na coluna C de Musicas.
                  Antes só dava pra definir áudio na criação/álbum, nunca
                  depois de editar um lançamento já existente. */}
              {category === "musicas" && (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-texto-secundario-4 uppercase tracking-wider flex items-center gap-1.5">
                    <FileVideo className="size-3.5 text-texto-ambar-400" />
                    {editingItem.fields?.audioUrl ? "Trocar Áudio" : "Inserir Áudio"}
                  </label>
                  <input
                    type="text"
                    value={editAudioUrlInput}
                    onChange={(e) => setEditAudioUrlInput(e.target.value)}
                    placeholder="Cole o link (YouTube, Google Drive, MP3 URL) ou selecione abaixo"
                    className="w-full px-4 py-3 bg-fundo-neutro-800 border border-linha rounded-2xl text-sm text-texto-principal placeholder-neutral-500 focus:outline-none focus:border-linha-ambar-500"
                  />
                  <div className="flex items-center gap-4 p-4 bg-fundo-neutro-800-40 border border-linha rounded-2xl">
                    <div className="size-14 rounded-xl overflow-hidden bg-veu-100 border border-linha shrink-0 flex items-center justify-center">
                      <FileVideo className="size-6 text-texto-neutro-600" />
                    </div>
                    <div className="space-y-2 min-w-0">
                      <input
                        type="file"
                        accept="audio/*,video/*"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            setEditAudioFile(f);
                            setEditAudioUrlInput("");
                          }
                        }}
                        className="hidden"
                        id="edit-audio-input"
                      />
                      <label
                        htmlFor="edit-audio-input"
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-fundo-neutro-800 hover:bg-fundo-neutro-700 text-texto-principal font-bold text-xs uppercase tracking-wider border border-linha cursor-pointer transition"
                      >
                        <Upload className="size-3.5 text-texto-ambar-400" />
                        <span className="truncate">{editAudioFile ? editAudioFile.name : "Upload de Arquivo Local"}</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* LETRA (apenas para Músicas) — inserir ou editar a letra já
                  lançada, gravada direto na coluna E de Musicas. */}
              {category === "musicas" && (
                <div>
                  <label className="block text-xs font-bold text-texto-secundario-4 uppercase tracking-wider mb-2">
                    Letra da Música
                  </label>
                  <textarea
                    rows={8}
                    value={editLetra}
                    onChange={(e) => setEditLetra(e.target.value)}
                    placeholder="Cole ou digite a letra completa..."
                    className="w-full px-4 py-3 bg-fundo-neutro-800 border border-linha rounded-2xl text-sm text-texto-principal placeholder-neutral-500 focus:outline-none focus:border-linha-ambar-500 resize-y"
                  />
                  {editingItem.fields?.audioUrl && editLetra.trim() ? (
                    <button
                      type="button"
                      onClick={() =>
                        setSyncStudioTrack({
                          musicaRowIndex: editingItem.rowIndex,
                          codigoUnico: editingItem.codigoUnico,
                          titulo: editingItem.titulo,
                          artista: editingItem.artista,
                          audioUrl: editingItem.fields!.audioUrl,
                          letra: editLetra,
                          letraSincronizada: editingItem.fields?.letraSincronizada || null,
                          capaUrl: capaPreview || editingItem.capaUrl,
                        })
                      }
                      className="mt-2 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-fundo-esmeralda-500-15 border border-linha-esmeralda-500-30 text-texto-esmeralda-400 hover:bg-fundo-esmeralda-500-25 font-black text-xs uppercase tracking-wide transition"
                    >
                      <Mic2 className="size-4" />
                      {editingItem.fields?.letraSincronizada
                        ? "Editar Sincronização (Estúdio)"
                        : "Sincronizar Letra (Estúdio)"}
                    </button>
                  ) : (
                    <p className="mt-2 text-[11px] text-texto-secundario-2 italic">
                      Pra sincronizar a letra estilo Spotify, cadastre o áudio e a letra completa primeiro.
                    </p>
                  )}
                </div>
              )}

              {/* CAPA / THUMB — pra vídeos, essa é a "Thumb" (coluna T da
                  aba Music Videos) que vira a capa/fundo do vídeo no
                  catálogo; pra música/álbum, a capa do lançamento. */}
              <div className="space-y-3">
                  <label className="block text-xs font-bold text-texto-secundario-4 uppercase tracking-wider flex items-center gap-1.5">
                    <ImageIcon className="size-3.5 text-texto-ambar-400" />
                    {category === "videos" ? "Substituir Thumb de Destaque" : "Substituir Capa / Imagem"}
                  </label>

                  <div className="flex items-center gap-4 p-4 bg-fundo-neutro-800-40 border border-linha rounded-2xl">
                    <div className="size-20 rounded-2xl overflow-hidden bg-veu-100 border border-linha shrink-0 flex items-center justify-center">
                      {capaPreview ? (
                        <img
                          src={capaPreview.startsWith("blob:") ? capaPreview : driveImg(capaPreview)}
                          alt="Thumb"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="size-8 text-texto-neutro-600" />
                      )}
                    </div>

                    <div className="space-y-2">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          if (!f) return;
                          const finalFile = category === "videos" ? await cropCapaVideo(f) : f;
                          if (finalFile) {
                            setCapaFile(finalFile);
                            setCapaPreview(URL.createObjectURL(finalFile));
                          }
                        }}
                        className="hidden"
                        id="edit-capa-input"
                      />
                      <label
                        htmlFor="edit-capa-input"
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-fundo-neutro-800 hover:bg-fundo-neutro-700 text-texto-principal font-bold text-xs uppercase tracking-wider border border-linha cursor-pointer transition"
                      >
                        <Upload className="size-3.5 text-texto-ambar-400" />
                        {capaFile ? capaFile.name : "Escolher Nova Imagem"}
                      </label>
                      <p className="text-[11px] text-texto-secundario-4">
                        A imagem antiga será removida do Drive e substituída pela nova.
                      </p>
                    </div>
                  </div>
              </div>

              {/* FOCO DO LANÇAMENTO — só música com Código único */}
              {category === "musicas" && editingItem?.codigoUnico && (
                <div className="space-y-2">
                  <label className="text-xs font-black uppercase tracking-wider text-texto-ambar-400">
                    Foco do lançamento
                  </label>
                  {focoCarregando ? (
                    <div className="flex items-center gap-2 text-[11px] text-texto-secundario-4">
                      <Loader2 className="size-3.5 shrink-0 animate-spin" />
                      <span>Carregando foco…</span>
                    </div>
                  ) : focoAtual && !isAdminUser ? (
                    <div className="rounded-xl bg-fundo-neutro-900 border border-linha px-3 py-2.5">
                      <p className="text-sm font-bold text-texto-principal">{rotuloFoco(focoAtual)}</p>
                      <p className="text-[11px] text-texto-secundario-2">
                        Para alterar, fale com a administração.
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <FocoSelect
                          value={focoEdit}
                          onChange={setFocoEdit}
                          obrigatorio={!focoAtual}
                          disabled={salvandoFoco}
                          className="w-full min-w-0 bg-fundo-neutro-900 border border-linha rounded-xl px-3 py-2.5 text-sm text-texto-principal focus:border-linha-ambar-500 focus:outline-none disabled:opacity-50"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleSalvarFoco}
                        disabled={salvandoFoco || !focoEdit || focoEdit === focoAtual}
                        className="shrink-0 min-w-0 max-w-[45%] px-3 py-2.5 rounded-xl bg-fundo-ambar-500 hover:bg-fundo-ambar-400 text-black text-[11px] font-black uppercase inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        {salvandoFoco ? (
                          <Loader2 className="size-3.5 shrink-0 animate-spin" />
                        ) : (
                          <Save className="size-3.5 shrink-0" />
                        )}
                        <span className="truncate">Salvar foco</span>
                      </button>
                    </div>
                  )}
                  {focoMsg && (
                    <p
                      className={`text-[11px] font-bold ${focoMsg.ok ? "text-texto-esmeralda-400" : "text-texto-vermelho-400"}`}
                    >
                      {focoMsg.texto}
                    </p>
                  )}
                </div>
              )}

              {/* SHOP / INFO / VISUAL — retrofit em lançamento já existente */}
              {category !== "videos" && (
                <div>
                  <label className="text-xs font-black uppercase tracking-wider text-texto-ambar-400 mb-3 flex items-center gap-2">
                    <Sparkles className="size-4 text-texto-ambar-400" />
                    Botões do Tópico (Opcional)
                  </label>
                  {editingItem?.codigoUnico ? (
                    <ExtraMaterialEditor
                      value={extraEdit}
                      onChange={setExtraEdit}
                      folderType={category === "albuns" ? "materiaisAlbum" : "materiaisMusica"}
                      contexto={editTitulo || editingItem?.titulo || "edicao"}
                    />
                  ) : (
                    <p className="text-[11px] text-texto-secundario-2 italic">
                      Esse lançamento ainda não tem Código único gerado nos charts — os botões Shop/Info/Visual
                      ficam disponíveis assim que ele aparecer em EDIÇÃO CHARTS.
                    </p>
                  )}
                </div>
              )}

              {/* ALERTAS */}
              {successMsg && (
                <div className="p-4 bg-fundo-esmeralda-500-10 border border-linha-esmeralda-500-30 rounded-2xl text-texto-esmeralda-400 text-xs font-bold flex items-center gap-3">
                  <CheckCircle2 className="size-5 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              {errorMsg && (
                <div className="p-4 bg-fundo-vermelho-500-10 border border-linha-vermelho-500-30 rounded-2xl text-texto-vermelho-400 text-xs font-bold flex items-center gap-3">
                  <AlertCircle className="size-5 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* BOTÃO SALVAR */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-linha">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-5 py-3 rounded-2xl bg-fundo-neutro-800 hover:bg-fundo-neutro-700 text-texto-secundario-3 font-bold text-xs uppercase tracking-wider transition"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-3 rounded-2xl bg-fundo-ambar-500 hover:bg-fundo-ambar-400 text-black font-black text-xs uppercase tracking-wider transition flex items-center gap-2 disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    <>
                      <Save className="size-4" />
                      Salvar Alterações
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            /* LISTAGEM DOS LANÇAMENTOS DO ARTISTA */
            <div className="space-y-4">
              {loadingReleases ? (
                <div className="flex flex-col items-center justify-center py-12 text-texto-secundario-4 gap-3">
                  <Loader2 className="size-8 text-texto-ambar-400 animate-spin" />
                  <span className="text-xs font-bold uppercase tracking-wider">
                    Buscando lançamentos no catálogo...
                  </span>
                </div>
              ) : fetchError ? (
                <div className="p-4 bg-fundo-vermelho-500-10 border border-linha-vermelho-500-30 rounded-2xl text-texto-vermelho-400 text-xs font-bold flex items-center gap-3">
                  <AlertCircle className="size-5" />
                  <span>{fetchError}</span>
                </div>
              ) : releases.length === 0 ? (
                <div className="text-center py-12 text-texto-secundario-2 space-y-2">
                  <Disc className="size-12 mx-auto stroke-1" />
                  <p className="text-sm font-bold">Nenhum lançamento encontrado</p>
                  <p className="text-xs">
                    Não encontramos mídias do artista "{selectedArtist}" na categoria selecinada.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-texto-secundario-2" />
                    <input
                      type="text"
                      value={releaseSearch}
                      onChange={(e) => setReleaseSearch(e.target.value)}
                      placeholder="Buscar por título..."
                      className="w-full pl-10 pr-4 py-2.5 bg-fundo-neutro-800 border border-linha rounded-xl text-sm text-texto-principal placeholder-neutral-500 focus:outline-none focus:border-linha-ambar-500"
                    />
                  </div>

                  <p className="text-xs font-bold text-texto-secundario-4 uppercase tracking-wider">
                    Lançamentos Encontrados ({releasesFiltrados.length}
                    {releaseSearchNorm ? ` de ${releases.length}` : ""}):
                  </p>

                  {releasesFiltrados.length === 0 ? (
                    <p className="text-xs text-texto-secundario-2 italic py-4 text-center">
                      Nenhum lançamento bate com "{releaseSearch}".
                    </p>
                  ) : (
                  <div className="grid grid-cols-1 gap-2.5">
                    {releasesFiltrados.map((rel) => (
                      <div
                        key={rel.id}
                        className="flex items-center justify-between p-4 bg-fundo-neutro-800-40 hover:bg-fundo-neutro-800 border border-linha-2 hover:border-linha-ambar-500-30 rounded-2xl transition group"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          {rel.capaUrl ? (
                            <SmartImg
                              src={rel.capaUrl}
                              alt={rel.titulo}
                              className="size-12 rounded-xl object-cover shrink-0 border border-linha"
                              fallback={
                                <div className="size-12 rounded-xl bg-fundo-neutro-900 grid place-items-center text-texto-secundario-2 shrink-0 border border-linha-2">
                                  <Music className="size-6" />
                                </div>
                              }
                            />
                          ) : (
                            <div className="size-12 rounded-xl bg-fundo-neutro-900 grid place-items-center text-texto-secundario-2 shrink-0 border border-linha-2">
                              <Music className="size-6" />
                            </div>
                          )}

                          <div className="min-w-0">
                            <h4 className="text-sm font-black text-texto-principal truncate group-hover:text-texto-ambar-400 transition">
                              {rel.titulo}
                            </h4>
                            <p className="text-xs text-texto-secundario-4 truncate">
                              {rel.artista} • Linha {rel.rowIndex}
                            </p>
                          </div>
                        </div>

                        {/* BOTAO LÁPIS */}
                        <button
                          onClick={() => handleStartEdit(rel)}
                          className="size-10 rounded-xl bg-fundo-neutro-900 group-hover:bg-fundo-ambar-500 group-hover:text-black text-texto-ambar-400 grid place-items-center transition shrink-0 shadow-md"
                          title="Editar esta mídia"
                        >
                          <Pencil className="size-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {syncStudioTrack && (
        <SyncStudioModal
          track={syncStudioTrack}
          onClose={() => setSyncStudioTrack(null)}
          onSaved={(lrc) => {
            setSyncStudioTrack(null);
            // Reflete localmente sem esperar um novo GET — tanto pro campo
            // da música avulsa (fields.letraSincronizada) quanto pra faixa
            // correspondente na lista do álbum, se for o caso.
            setEditingItem((prev) =>
              prev && prev.rowIndex === syncStudioTrack.musicaRowIndex
                ? { ...prev, fields: { ...prev.fields, letraSincronizada: lrc } }
                : prev,
            );
            setAlbumFaixas((prev) =>
              prev.map((f) =>
                f.musicaRowIndex === syncStudioTrack.musicaRowIndex ? { ...f, letraSincronizada: lrc } : f,
              ),
            );
          }}
        />
      )}
      {capaVideoCropModal}
    </div>
  );
};
