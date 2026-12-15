import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Music,
  Tv,
  Film,
  Disc,
  MessageSquare,
  Search,
  Play,
  Pause,
  ChevronLeft,
  Calendar,
  ListMusic,
  FileText,
  Volume2,
  Sparkles,
  Pencil,
  X,
  Check,
  ChevronDown,
  SlidersHorizontal,
  ExternalLink,
  Maximize2,
  TrendingUp,
} from "lucide-react";
import { driveImg, driveRawImg, api, normalizeNome, authHeaders } from "@/lib/api";
import { SmartImg } from "@/components/SmartImg";
import { PreSaveCounterBadge } from "@/components/PreSaveCounterBadge";
import { AwardBadge, type AwardBadgeInfo } from "@/components/AwardBadge";
import { EncarteViewer } from "./EncarteViewer";
import { useTelegramUser, haptic } from "@/lib/telegram";
import { getStoredLogin, isAdminLogin } from "@/components/LoginScreen";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { useBackClose } from "@/hooks/use-back-close";
import { CommentModal } from "./CommentModal";
import { ScoreBadge } from "./ScoreBadge";
import { ReactionBar } from "./ReactionBar";
import { RichTextToolbar } from "./RichTextToolbar";
import { renderRichText } from "@/lib/richText";
import { useDragScroll } from "@/hooks/useDragScroll";
import { StickyScrollArrowLeft, StickyScrollArrowRight } from "@/components/StickyScrollArrows";
import { EditModal } from "./EditModal";
import { ShieldAlert, Trash2, Loader2, RotateCcw } from "lucide-react";

// "music-videos" foi consolidado dentro de "videos" — Vídeos e Music Videos
// vivem na mesma aba da planilha ("Music Videos"), diferenciados por tag
// ("Tipo de vídeo"), não mais por aba/submenu separado.
export type ForumSubmenu = "musicas" | "videos" | "albuns";

interface CommentItem {
  id: string;
  origem?: string;
  data: string;
  titulo: string;
  jogador: string;
  jogadorId: string;
  // Foto de perfil da conta (config padrão do usuário, aba Usuários) — não
  // confundir com foto de artista. Ausente = mostra as iniciais mesmo.
  foto?: string;
  comentario: string;
  nota: string;
  // Linha real na planilha + aba de comentários — null quando o comentário
  // veio de uma fonte de fallback que não suporta reação.
  rowIndex: number | null;
  sheetComments: string | null;
  reactions: Record<string, number>;
  reactedBy: Record<string, string[]>;
  // ID de outro comentário desta mesma lista — presente quando este é uma
  // resposta, não um comentário raiz do tópico.
  replyTo?: string;
}

interface ForumAlbumTrack {
  id: string;
  title: string;
  artist: string;
  trackOrder: number;
  disco?: number;
  coverUrl?: string | null;
  audioUrl?: string | null;
  lyrics?: string | null;
  letraSincronizada?: string | null;
  telegramTopicId?: string | null;
}

interface ForumTopicItem {
  id: string;
  sheetName: string;
  title: string;
  artist: string;
  // "Artista, Feat 1, Feat 2" (padrão Spotify) — só pra EXIBIÇÃO. `artist`
  // continua sendo só o principal, porque filtro/posse dependem dele.
  displayArtists?: string;
  album: string | null;
  cover: string | null;
  link: string | null;
  videoSource?: string | null;
  releaseDate: string | null;
  // Formato ISO (YYYY-MM-DD) — usado pro filtro por data (comparação de
  // string funciona direto nesse formato); releaseDate acima fica como
  // veio da planilha (BR, só pra exibir).
  releaseDateIso?: string | null;
  telegramTopicId: string | null;
  // Tag do vídeo (coluna "Tipo de vídeo") — null pra músicas/álbuns.
  tipoVideo: string | null;
  fields: Record<string, string>;
  // Só pra álbuns: faixas de verdade (com áudio próprio) e encarte.
  tracks?: ForumAlbumTrack[];
  encarte?: string[];
  // Código único (Musicas!Z / Albuns!L) — chave dos botões Shop/Info/Visual
  // (ver ExtraMaterial.tsx). Ausente em conteúdo legado sem código gerado.
  codigoUnico?: string | null;
  // Quantidade de semanas no chart — preenchido só depois de abrir o
  // tópico (vem de resForum.data.media em fetchTopicComments), não na
  // listagem, porque pra vídeo/álbum isso exige um cruzamento extra que
  // só vale a pena fazer pro item que a pessoa efetivamente abriu.
  semanasNoChart?: number | null;
  // Letra estática e sincronizada (LRC) da faixa — usadas pro bloco de
  // letra/karaoke exibido no tópico da música.
  lyrics?: string | null;
  letraSincronizada?: string | null;
  // Aberto direto pelo ID (link de notificação etc.) porque não está na
  // lista da aba (ex.: faixa de álbum ainda pendente) — os dados da mídia
  // chegam junto com os comentários e substituem esse esqueleto.
  abertoPorLink?: boolean;
}

const FORUM_SUBMENUS: ForumSubmenu[] = ["musicas", "videos", "albuns"];

// Telegram atribui uma cor fixa por usuário (derivada do id) pro nome e pro
// avatar em grupos/tópicos — replicamos a mesma ideia aqui com a paleta do
// app (emerald como cor "própria" de destaque continua reservada ao score).
const TELEGRAM_NAME_COLORS = [
  "#FF6B6B",
  "#4ECDC4",
  "#C084FC",
  "#F7B733",
  "#5B9BFF",
  "#FF8FB1",
  "#6FCF97",
];

function nameColorFor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  return TELEGRAM_NAME_COLORS[Math.abs(hash) % TELEGRAM_NAME_COLORS.length];
}

function initialsFor(name: string): string {
  const clean = (name || "?").trim();
  if (!clean) return "?";
  const parts = clean.split(/\s+/);
  const first = parts[0]?.[0] || "?";
  const second = parts.length > 1 ? parts[parts.length - 1]?.[0] || "" : "";
  return (first + second).toUpperCase();
}

// Thumbnail com fallback pra ícone neutro quando a capa falha ao carregar —
// antes trocava por uma foto de banco de imagens (Unsplash) sem nenhuma
// relação com o conteúdo, o que enganava o jogador fazendo parecer que
// aquela era a capa de verdade.
// Thumbnail reduzido (driveImg com tamanho) às vezes falha pra arquivo que a
// versão em tamanho cheio (driveRawImg, mesma usada no modal de "expandir")
// carrega sem problema — o endpoint de thumbnail do Drive é mais instável
// que o de conteúdo direto pra alguns arquivos. Sem esse fallback, o card
// ficava com o ícone genérico pra sempre mesmo quando a imagem existia e
// abria normal ao clicar em cima (confirmado: "SANTISSIMA" da Emma).
function TopicThumbImg({ cover, alt, className }: { cover?: string | null; alt: string; className?: string }) {
  const sizedSrc = driveImg(cover, 400);
  const rawSrc = driveRawImg(cover);
  const [src, setSrc] = useState(sizedSrc || rawSrc);
  const [triedRaw, setTriedRaw] = useState(!sizedSrc);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setSrc(driveImg(cover, 400) || driveRawImg(cover));
    setTriedRaw(!driveImg(cover, 400));
    setFailed(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cover]);

  if (!src || failed) {
    return (
      <div className={`${className || ""} grid place-items-center bg-fundo-neutro-900`}>
        <Music className="size-8 text-texto-neutro-700" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => {
        if (!triedRaw && rawSrc && rawSrc !== src) {
          setTriedRaw(true);
          setSrc(rawSrc);
        } else {
          setFailed(true);
        }
      }}
    />
  );
}

export interface ForumProps {
  onPlayTrack?: (track: PlayableTrack, playlist: PlayableTrack[]) => void;
  onPlayVideo?: (video: PlayableVideo) => void;
  /** Aba inicial (deep link a partir do player/catálogo), ex: "musicas". */
  initialTab?: string;
  /** ID do item a abrir automaticamente assim que a aba carregar. */
  initialItemId?: string;
}

import { VideoMediaBox, PlayableVideo } from "./VideoPlayer";
import { type PlayableTrack } from "./MusicPlayer";
import { ExtraMaterialButtons, useExtraMaterial, VisualBlocosView } from "./ExtraMaterial";
import { useEmpirePlayer } from "./PlayerContext";
import { parseLrc, findCurrentLrcLineIndex } from "@/lib/lrc";

// Lista de letra sincronizada com auto-scroll até a linha atual — sem isso,
// quando a linha destacada saía da área visível, era preciso arrastar a
// barra de rolagem manualmente pra achar onde a música estava.
function KaraokeLines({
  lines,
  activeIndex,
  lineClassName,
}: {
  lines: { time: number; text: string }[];
  activeIndex: number;
  lineClassName: (index: number) => string;
}) {
  const lineRefs = React.useRef<(HTMLParagraphElement | null)[]>([]);
  useEffect(() => {
    if (activeIndex < 0) return;
    lineRefs.current[activeIndex]?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [activeIndex]);

  return (
    <>
      {lines.map((line, i) => (
        <p
          key={i}
          ref={(el) => {
            lineRefs.current[i] = el;
          }}
          className={lineClassName(i)}
        >
          {line.text}
        </p>
      ))}
    </>
  );
}

// Item cru da API (listagem ou `media` do tópico aberto) → item do Fórum.
function normalizarItemDoForum(item: any, aba: ForumSubmenu): ForumTopicItem {
  return {
    id: item.id || item.title || item.titulo,
    sheetName: item.sheetName || aba,
    title:
      item.title || item.titulo || item.nome_da_musica || item.nome_do_video || "Sem título",
    artist: item.artist || item.artista || item.act_principal || "Artista não informado",
    displayArtists: item.displayArtists || undefined,
    album: item.album || item.nome_do_album || null,
    cover:
      item.coverUrl ||
      item.cover ||
      item.capa_url ||
      item.capa_da_musica ||
      item.capa_do_album ||
      item.capa ||
      item.thumb ||
      null,
    link:
      item.audioUrl ||
      item.videoUrl ||
      item.link ||
      item.audio_url ||
      item.drive_url ||
      item.youtube_url ||
      item.id_do_arquivo ||
      // Álbum não tem link próprio — usa o áudio da primeira faixa,
      // igual "Tocar Álbum" no catálogo.
      (Array.isArray(item.tracks) && item.tracks[0]?.audioUrl) ||
      null,
    videoSource: item.videoSource || null,
    releaseDate: item.releaseDate || item.data_lancamento || item.data || null,
    releaseDateIso: item.releaseDateIso || null,
    telegramTopicId: item.telegramTopicId || null,
    tipoVideo: item.category || item.tipo_video || null,
    lyrics: item.lyrics || item.letra || item.fields?.letra || null,
    letraSincronizada: item.syncedLyrics || item.letra_sincronizada || null,
    fields: item.fields || {
      letra: item.lyrics || item.letra,
      metacritic: item.metacriticAvg || item.metacritic || item.nota,
      descricao: item.description || item.descricao,
    },
    tracks: Array.isArray(item.tracks)
      ? item.tracks.map((t: any) => ({
          id: t.id,
          title: t.title,
          artist: t.artist,
          trackOrder: t.trackOrder,
          disco: t.disco,
          coverUrl: t.coverUrl,
          audioUrl: t.audioUrl,
          lyrics: t.lyrics,
          letraSincronizada: t.syncedLyrics || t.letra_sincronizada || null,
          telegramTopicId: t.telegramTopicId || t.id_do_topico || null,
        }))
      : undefined,
    encarte: Array.isArray(item.encarte) ? item.encarte : undefined,
    codigoUnico: item.codigoUnico || null,
  };
}

export const Forum: React.FC<ForumProps> = ({
  onPlayTrack,
  onPlayVideo,
  initialTab,
  initialItemId,
}) => {
  const { user: telegramUser } = useTelegramUser();
  const myId = telegramUser?.id ? String(telegramUser.id) : "";

  // Admin-only: critério único isAdminLogin (LoginScreen.tsx) — id
  // histórico OU tipo_de_perfil=Admin na planilha.
  const loginForum = getStoredLogin();
  const isAdminUser = isAdminLogin(loginForum, myId);

  // Ações admin do tópico (ver CLAUDE.md desta task) — editar qualquer
  // material, desfazer um tópico aberto por engano ("marcar pendente") ou
  // excluir o tópico de verdade (irreversível).
  const [showAdminEditModal, setShowAdminEditModal] = useState(false);
  const [adminActionLoading, setAdminActionLoading] = useState<"pendente" | "excluir" | null>(null);
  const [adminActionMsg, setAdminActionMsg] = useState<string | null>(null);
  const [showExcluirConfirm, setShowExcluirConfirm] = useState(false);
  const [excluirConfirmText, setExcluirConfirmText] = useState("");

  const initialSubmenu: ForumSubmenu =
    initialTab && (FORUM_SUBMENUS as string[]).includes(initialTab)
      ? (initialTab as ForumSubmenu)
      : "musicas";
  const [activeSubmenu, setActiveSubmenu] = useState<ForumSubmenu>(initialSubmenu);
  const submenuScroll = useDragScroll<HTMLDivElement>();
  const tagsScroll = useDragScroll<HTMLDivElement>();
  const [items, setItems] = useState<ForumTopicItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  // De qual aba são os `items` atuais (null = ainda não carregou nenhuma) —
  // o link direto só desiste da lista depois que a lista CERTA chegou.
  const [itemsDaAba, setItemsDaAba] = useState<ForumSubmenu | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  // Filtros avançados do Fórum (data/artista/não comentado) — separados da
  // busca livre de título acima, que já existia.
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [filtroArtista, setFiltroArtista] = useState<string>("");
  const [filtroDataDe, setFiltroDataDe] = useState<string>("");
  const [filtroDataAte, setFiltroDataAte] = useState<string>("");
  const [filtroNaoComentado, setFiltroNaoComentado] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState<ForumTopicItem | null>(null);
  const navigate = useNavigate();
  // Sem isso, a URL nunca mudava ao abrir um tópico — sempre ficava em
  // /empire-play/forum, sem jeito de compartilhar/recarregar num tópico
  // específico, e reforçando a impressão (correta, até essa correção) de
  // que tópico não tinha uma identidade própria persistente. "replace" pra
  // não empilhar um item de histórico por tópico aberto (só troca a URL
  // atual), e só dispara com um ID real de tópico — nunca o id sintético
  // baseado em índice, senão a URL herdaria a mesma instabilidade.
  useEffect(() => {
    navigate({
      to: "/empire-play/forum",
      search: {
        tab: activeSubmenu,
        id: selectedTopic ? selectedTopic.telegramTopicId || selectedTopic.id : undefined,
      },
      replace: true,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTopic, activeSubmenu]);
  // Capa quebrada/sem link do tópico aberto — mostra um ícone neutro em vez
  // de trocar por uma foto de banco de imagens (Unsplash) que não tem nada
  // a ver com o conteúdo real, além de vazar dado do visitante pro Unsplash.
  const [heroCoverFailed, setHeroCoverFailed] = useState(false);
  // Página aberta no visualizador de encarte em tela cheia (null = fechado).
  const [encarteAberto, setEncarteAberto] = useState<number | null>(null);
  // Evita reabrir o deep link se o jogador voltar pra lista manualmente.
  const [pendingDeepLinkId, setPendingDeepLinkId] = useState<string | undefined>(initialItemId);
  // Link vindo de FORA com o Fórum já aberto (ex.: busca rápida do
  // cabeçalho): initialTab/initialItemId mudam, mas o useState acima só lê
  // o valor inicial. Só reage quando a URL difere do que está na tela — o
  // próprio Fórum escreve a URL a partir do estado (efeito acima), então
  // nesse caso os valores batem e nada muda.
  useEffect(() => {
    if (initialTab && (FORUM_SUBMENUS as string[]).includes(initialTab) && initialTab !== activeSubmenu) {
      setSelectedTopic(null);
      setItems([]); // evita casar o link com itens da aba anterior
      setActiveSubmenu(initialTab as ForumSubmenu);
    }
    const abertoAgora = selectedTopic ? selectedTopic.telegramTopicId || selectedTopic.id : undefined;
    if (initialItemId && initialItemId !== abertoAgora && initialItemId !== selectedTopic?.id) {
      setPendingDeepLinkId(initialItemId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTab, initialItemId]);
  // Filtro de tag do submenu Vídeos (Music Video, Live, Video, etc).
  const [activeVideoTag, setActiveVideoTag] = useState<string>("Todos");
  // IDs de tópico (telegramTopicId) em que EU já comentei — pra marcar um
  // "✓ você comentou" na listagem, sem precisar abrir cada tópico.
  const [commentedTopicIds, setCommentedTopicIds] = useState<Set<string>>(new Set());
  // Todo resultado de premiação (todas as abas de award), buscado 1x só —
  // usado pra achar o badge de vencedor/indicado de cada tópico, sem 1
  // requisição por item.
  const [premiacoes, setPremiacoes] = useState<
    { award: string; ano: string; categoria: string; status: "vencedor" | "indicado"; titulo?: string; artista: string }[]
  >([]);

  // State para comentários do tópico selecionado
  const [topicComments, setTopicComments] = useState<CommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState<boolean>(false);
  // Distingue "de verdade sem comentário" de "deu erro/timeout buscando" —
  // sem isso, qualquer falha de rede (ex: timeout) fazia a tela mentir
  // "Nenhum comentário registrado ainda" pra um tópico que tem comentário
  // de verdade, só porque a busca não concluiu a tempo.
  const [commentsLoadError, setCommentsLoadError] = useState<boolean>(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const editTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  // ID do tópico REAL da planilha (coluna "ID do tópico"), usado como chave
  // ao gravar comentários — nunca o id sintético gerado pelo app.
  const [resolvedTopicId, setResolvedTopicId] = useState<string>("");
  // Tópico (selectedTopic.id) a que resolvedTopicId pertence.
  const resolvedTopicFor = React.useRef<string | null>(null);

  // State para o Modal de Comentário
  const [isCommentModalOpen, setIsCommentModalOpen] = useState<boolean>(false);
  // ID do comentário com a caixinha de resposta aberta embaixo dele — só um
  // por vez. "Responder" é uma interação normal (não passa pelo formulário
  // padrão de avaliação/registro de ponto), então usa uma caixa de texto
  // simples encaixada ali mesmo, não o CommentModal inteiro.
  const [replyBoxFor, setReplyBoxFor] = useState<{ anchorId: string; rootId: string; jogador: string } | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  // IDs de comentários-raiz cujas respostas estão expandidas ("N respostas").
  const [expandedReplies, setExpandedReplies] = useState<Set<string>>(new Set());

  // Audio preview no tópico de álbum/música
  const [playingTrackUrl, setPlayingTrackUrl] = useState<string | null>(null);
  // Letra expandida inline na lista de faixas do álbum (sem sair da tela).
  const [expandedTrackId, setExpandedTrackId] = useState<string | null>(null);
  // Capa do álbum em tela cheia (lightbox).
  const [coverExpanded, setCoverExpanded] = useState(false);
  useEffect(() => {
    setCoverExpanded(false);
  }, [selectedTopic?.id]);

  // Modo "Visual" do tópico — em vez de popup, substitui o corpo normal
  // (faixas/encarte/letra) pelo conteúdo montado em Extra_Musicas/Extra_Albuns,
  // mantendo sempre a capa e o título/artista fixos. Fecha ao trocar de tópico.
  const extraMaterialTipo = activeSubmenu === "albuns" ? "album" : "musica";
  const extraMaterial = useExtraMaterial(
    activeSubmenu === "musicas" || activeSubmenu === "albuns" ? selectedTopic?.codigoUnico : null,
    extraMaterialTipo,
  );
  const [visualAberto, setVisualAberto] = useState(false);
  useEffect(() => {
    setVisualAberto(false);
  }, [selectedTopic?.id]);

  // "Voltar" (botão físico Android, swipe do iOS ou o BackButton do app)
  // fecha o tópico aberto e volta pra lista do fórum, em vez de sair da
  // rota do fórum inteira — ver src/hooks/use-back-close.ts.
  useBackClose(!!selectedTopic, () => setSelectedTopic(null));

  useEffect(() => {
    setHeroCoverFailed(false);
    setEncarteAberto(null);
  }, [selectedTopic?.id]);

  // Drive e Telegram nunca são tocáveis pelo link/id cru — precisam passar
  // pelo proxy do próprio Worker (mesma conversão de mappers.ts/toPlayableVideo),
  // senão o <video> tenta carregar um link do Drive/ID do Telegram direto e falha.
  const topicToPlayableVideo = (topic: ForumTopicItem): PlayableVideo => {
    const raw = topic.link || topic.id;
    const source = topic.videoSource || undefined;
    let resolvedLink = raw || "";
    if (source === "telegram" && raw) {
      resolvedLink = `/api/telegram-video/${encodeURIComponent(raw)}`;
    } else if (source === "drive" && raw) {
      const match = raw.match(/[-\w]{25,}/);
      const fileId = match ? match[0] : raw;
      resolvedLink = `/api/media/video?id=${fileId}`;
    }

    return {
      id: topic.id,
      titulo: topic.title,
      artista: topic.artist,
      link: resolvedLink,
      fonte: source,
      poster_url: topic.cover || undefined,
      tipo_video: topic.tipoVideo || "Vídeo",
    };
  };

  // 1. Carregar itens do catálogo conforme submenu ativo
  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setSelectedTopic(null);
    setActiveVideoTag("Todos");
    // O artista escolhido no filtro não existe necessariamente na aba nova
    // (Músicas/Vídeos/Álbuns têm listas diferentes) — reseta pra não
    // esconder tudo silenciosamente ao trocar de aba.
    setFiltroArtista("");

    const endpointMap: Record<ForumSubmenu, string> = {
      musicas: "/api/empire-play/musicas",
      videos: "/api/empire-play/videos",
      albuns: "/api/empire-play/albuns",
    };

    fetch(endpointMap[activeSubmenu])
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!isMounted) return;
        let list: any[] = [];
        if (data && data.success && Array.isArray(data.data)) {
          list = data.data;
        } else if (Array.isArray(data)) {
          list = data;
        }
        // Mapeia estrutura amigável para ForumTopicItem
        const normalized = list.map((item: any) => normalizarItemDoForum(item, activeSubmenu));
        setItems(normalized);
        setItemsDaAba(activeSubmenu);
      })
      .catch((err) => {
        console.error("Erro ao carregar itens do fórum:", err);
        if (isMounted) {
          setItems([]);
          setItemsDaAba(activeSubmenu);
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [activeSubmenu]);

  // 1.2 Carrega os tópicos que eu já comentei, pra marcar o "✓" na listagem.
  useEffect(() => {
    if (!myId) return;
    let isMounted = true;
    fetch(`/api/forum/meus-comentarios?tgId=${encodeURIComponent(myId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (isMounted && json?.success && Array.isArray(json.data)) {
          setCommentedTopicIds(new Set(json.data));
        }
      })
      .catch((err) => console.error("Erro ao carregar meus comentários:", err));
    return () => {
      isMounted = false;
    };
  }, [myId]);

  // 1.3 Carrega toda a base de premiações 1x só, pra casar cada tópico com
  // seu badge de vencedor/indicado.
  useEffect(() => {
    let isMounted = true;
    api.listarAwardsTodos().then((data) => {
      if (isMounted) setPremiacoes(data);
    }).catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  // Pra cada tópico, acha a melhor premiação pra exibir (título+artista;
  // se não bater por título, tenta só pelo artista — cobre o caso de vídeo
  // ao vivo etc. cujo título na planilha de awards é livre). Prioriza
  // vencedor > indicado, e a edição mais recente em caso de empate.
  const premioDoTopico = (item: { title: string; artist: string }): AwardBadgeInfo | null => {
    if (!premiacoes.length) return null;
    const t = normalizeNome(item.title);
    const a = normalizeNome(item.artist);
    // Só casa quando tem Título na planilha de award batendo com o
    // tópico — categoria sem título (ex: "Best New Artist", ligada só ao
    // artista) não tem como saber qual material específico badgear, então
    // não entra aqui (evita badgear TODA música de um artista premiado).
    const candidatos = premiacoes.filter(
      (p) => !!p.titulo && normalizeNome(p.titulo) === t && normalizeNome(p.artista).includes(a),
    );
    if (!candidatos.length) return null;
    candidatos.sort((x, y) => {
      if ((x.status === "vencedor") !== (y.status === "vencedor")) {
        return x.status === "vencedor" ? -1 : 1;
      }
      return (y.ano || "").localeCompare(x.ano || "");
    });
    const melhor = candidatos[0];
    return { award: melhor.award, ano: melhor.ano, status: melhor.status };
  };

  // 1.1 Deep link (player/catálogo → fórum): assim que os itens da aba
  // inicial carregam, abre direto o tópico pedido.
  useEffect(() => {
    if (!pendingDeepLinkId || loading) return;
    // Notificações (e outros deep links vindos de fora do fórum) mandam o ID
    // REAL do tópico (mesmo valor gravado nas abas Comentarios_*), não o id
    // sintético que os endpoints de listagem geram — por isso também casa
    // por telegramTopicId, não só por item.id.
    const match = items.find(
      (item) => item.id === pendingDeepLinkId || item.telegramTopicId === pendingDeepLinkId,
    );
    if (match) {
      setSelectedTopic(match);
      setPendingDeepLinkId(undefined);
      return;
    }
    // CORRIGIDO (2026-12-02, "recebi notificação de comentário mas não vejo
    // no fórum"): quando o tópico não estava na lista da aba — faixa de
    // álbum ainda pendente, que só aparece dentro do álbum —, o link não
    // abria nada e o jogador ficava olhando a lista. Agora abre o tópico
    // direto pelo ID: o servidor acha a mídia (pendente ou não) e devolve
    // os dados dela junto com os comentários (ver fetchTopicComments).
    if (itemsDaAba !== activeSubmenu) return;
    setSelectedTopic({
      ...normalizarItemDoForum(
        { id: pendingDeepLinkId, telegramTopicId: pendingDeepLinkId, title: "Carregando tópico…", artist: " " },
        activeSubmenu,
      ),
      abertoPorLink: true,
    });
    setPendingDeepLinkId(undefined);
  }, [pendingDeepLinkId, loading, items, itemsDaAba, activeSubmenu]);

  // 2. Carregar comentários quando um tópico é selecionado
  // Troca rápida de tópico (ex: clicar em "Ver tópico" dentro de outro
  // tópico já aberto) podia disparar duas buscas em paralelo — se a mais
  // antiga respondesse depois da mais nova, ela sobrescrevia os comentários
  // certos com os do tópico errado. O token abaixo garante que só a busca
  // mais recente é aplicada.
  const commentsFetchToken = React.useRef(0);
  // Ver "abertoPorLink" em fetchTopicComments.
  const pularBuscaDoTopico = React.useRef<string | null>(null);
  // BUG REAL confirmado em produção (2026-10-26, recorrente): sem limite de
  // tempo nenhum aqui, qualquer coisa que trave essa chamada (rede, Service
  // Worker antigo ainda ativo, API do Sheets lenta) deixava "Carregando
  // comentários..." preso pra sempre — nada no código revertia
  // loadingComments pra false se o fetch nunca resolvesse NEM rejeitasse.
  // AbortController com teto garante que SEMPRE cai no catch/finally em no
  // máximo o tempo definido abaixo, não importa a causa real do travamento.
  //
  // BUG REAL confirmado ao vivo em produção (2026-11-04, "Bastarda", via
  // DevTools: requisição com status "(canceled)" aos 19.98s): 20s nem
  // sempre é suficiente pra essa chamada terminar numa rede real mais lenta
  // (o backend em si responde rápido quando testado direto, mas a soma de
  // latência de rede + várias idas sequenciais ao Google Sheets pode passar
  // disso) — o abort cortava a conexão bem na hora em que a resposta real
  // (com os comentários) estava prestes a chegar, e a tela mostrava "0
  // comentários" como se fosse dado real. Subir pra 35s dá mais margem;
  // mais importante, ver o bloco abaixo que agora trata esse caso como erro
  // de carregamento (com opção de tentar de novo) em vez de "sem
  // comentários".
  const COMMENTS_FETCH_TIMEOUT_MS = 35_000;
  const fetchComTimeout = (url: string) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), COMMENTS_FETCH_TIMEOUT_MS);
    return fetch(url, { signal: controller.signal }).finally(() => clearTimeout(timer));
  };
  const fetchTopicComments = async (topicOrTitle: ForumTopicItem | string) => {
    const myToken = ++commentsFetchToken.current;
    setLoadingComments(true);
    setCommentsLoadError(false);
    // BUG REAL de produção (2026-10-27): resolvedTopicId não era limpo ao
    // trocar de tópico — enquanto o fetch abaixo não respondia (ex: durante
    // o 503 sob pico já visto nesse endpoint), um clique em "Excluir
    // tópico"/"Marcar como pendente" nesse intervalo usava o id RESOLVIDO
    // DO TÓPICO ANTERIOR (ou, pior, o id sintético prefixado do catálogo —
    // ver fallback abaixo), batendo em "Tópico não encontrado na
    // planilha." ou, em tese, mexendo no tópico errado. Limpa já aqui pra
    // nenhuma ação admin poder usar um id desatualizado/errado enquanto a
    // resolução real não chega.
    const topic: ForumTopicItem =
      typeof topicOrTitle === "string"
        ? ({ id: topicOrTitle, title: topicOrTitle } as ForumTopicItem)
        : topicOrTitle;
    // 2026-11-30: só limpa ao trocar de TÓPICO. Antes limpava em toda
    // recarga — uma recarga do MESMO tópico que falhasse (503/timeout)
    // apagava o id real já confirmado, e "Excluir tópico" dava "Não
    // consegui confirmar o ID real" mesmo com o tópico aberto certinho.
    if (resolvedTopicFor.current !== topic.id) {
      resolvedTopicFor.current = topic.id;
      setResolvedTopicId("");
    }

    try {
      // BUG REAL de produção (2026-11-03, "comentário some" relatado de novo
      // em vários tópicos mesmo com os dados corretos na planilha): aqui
      // sempre mandava topic.id — o ID SINTÉTICO do catálogo (ex:
      // "musicas_musica_1793310298902_fhr476", com prefixo da aba), não o
      // telegramTopicId REAL gravado contra os comentários (ex:
      // "musica_1793310298902_fhr476"). O backend até aceita o id sintético
      // em alguns casos (quando o prefixo bate com o que ele mesmo geraria
      // pra mesma linha), mas não é garantido — qualquer divergência faz a
      // busca do tópico falhar (404), o fetch cai no catch silencioso logo
      // abaixo e a tela mostra "0 comentários" mesmo com comentário real
      // salvo. Usa telegramTopicId (o mesmo valor que já vai pra URL, ver
      // navigate() acima) como primeira opção — é o id que bate de verdade
      // com Comentarios_Musicas/MV/Albuns.
      const topicIdentifier = topic.telegramTopicId || topic.id || topic.title;
      // BUG REAL confirmado ao vivo (2026-11-04, "Bastarda" — ver DevTools:
      // request "(canceled)" aos ~20s): esse .catch(() => null) tratava
      // timeout/erro de rede exatamente igual a "o backend respondeu que
      // não tem comentário" — os dois viravam resForum=null, e a tela
      // mostrava "Nenhum comentário registrado ainda" pros dois casos. Pra
      // quem está vendo a tela, timeout e "realmente vazio" são coisas
      // MUITO diferentes (um esconde comentário real, o outro não) — por
      // isso guarda o motivo da falha agora, em vez de descartá-lo.
      let falhaDeRede = false;
      const resForum = await fetchComTimeout(
        `/api/empire-play/forum/${activeSubmenu}/${encodeURIComponent(topicIdentifier)}`,
      )
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => {
          falhaDeRede = true;
          return null;
        });

      let commentsFromApi: CommentItem[] = [];

      if (myToken !== commentsFetchToken.current) return;
      // Só aceita o "ID do tópico" REAL da planilha (media.topicId) — os
      // fallbacks antigos (media.id / topic.id) são o id SINTÉTICO do
      // catálogo (ex: "videos_video_123..."), com prefixo diferente do que
      // existe na coluna da planilha: usá-los aqui fazia as ações admin
      // (marcar pendente/excluir) procurarem um id que nunca bate com
      // nenhuma linha. Sem o id real, resolvedTopicId fica vazio mesmo —
      // as ações admin ficam desabilitadas em vez de arriscar o id errado.
      if (resForum?.data?.media?.topicId) {
        setResolvedTopicId(resForum.data.media.topicId);
      }

      // Tópico aberto direto pelo link (não estava na lista): troca o
      // esqueleto pelos dados reais da mídia. Marca o id pra o efeito que
      // busca comentários não buscar de novo só por causa dessa troca.
      const media = resForum?.data?.media;
      if (topic.abertoPorLink && (media || !falhaDeRede)) {
        const hidratado: ForumTopicItem = media
          ? {
              ...normalizarItemDoForum(media, activeSubmenu),
              telegramTopicId: media.topicId || media.telegramTopicId || topic.telegramTopicId,
            }
          : {
              ...topic,
              title: "Tópico não encontrado",
              artist: "Esse link aponta para um tópico que não existe mais.",
              abertoPorLink: false,
            };
        if (typeof media?.semanasNoChart === "number") hidratado.semanasNoChart = media.semanasNoChart;
        pularBuscaDoTopico.current = hidratado.id;
        resolvedTopicFor.current = hidratado.id;
        setSelectedTopic((prev) => (prev && prev.id === topic.id ? hidratado : prev));
      }

      // Semanas no chart: a listagem só traz isso de graça pra música
      // (mesma linha). Vídeo/álbum exigem cruzar com outra aba — feito só
      // aqui, pro item aberto, dentro de getEmpirePlayForumTopicController.
      //
      // BUG CONFIRMADO em 2026-10-06 (comentários "piscando e sumindo"):
      // esse setSelectedTopic criava um objeto NOVO a cada busca — e o
      // useEffect que chama fetchTopicComments depende de [selectedTopic]
      // por referência (linha ~672). Resultado: toda busca de comentários
      // trocava a referência de selectedTopic, o que disparava o efeito de
      // novo, que buscava de novo, que trocava a referência nde novo — loop
      // infinito de requisições, cada uma reiniciando loadingComments (tela
      // "pisca" entre vazio/carregando/populado sem parar). Só atualiza
      // (e só então troca a referência) quando o valor realmente muda.
      const semanasNoChart = resForum?.data?.media?.semanasNoChart;
      if (typeof semanasNoChart === "number") {
        setSelectedTopic((prev) =>
          prev && prev.id === topic.id && prev.semanasNoChart !== semanasNoChart
            ? { ...prev, semanasNoChart }
            : prev,
        );
      }

      if (resForum && resForum.success && resForum.data && Array.isArray(resForum.data.comments)) {
        commentsFromApi = resForum.data.comments.map((c: any, idx: number) => ({
          id: c.id || `c_${idx}`,
          data: c.data || c.timestamp || c.data_hora || "",
          titulo: c.titulo || c.title || topic.title,
          jogador: c.jogador || c.player || c.nome_jogador || "Anônimo",
          jogadorId: c.jogadorId || "",
          comentario: c.comentario || c.comment || c.texto || "",
          nota: c.nota || c.rating || c.likes || "",
          rowIndex: c.rowIndex ?? null,
          sheetComments: c.sheetComments ?? null,
          reactions: c.reactions || {},
          reactedBy: c.reactedBy || {},
          replyTo: c.replyTo || "",
          foto: c.foto || "",
        }));
      }

      // Se a rota primária não tiver retornado comentários, busca no /api/forum/comments
      if (commentsFromApi.length === 0) {
        const tipoMediaMap: Record<ForumSubmenu, string> = {
          musicas: "musica",
          videos: "video",
          albuns: "album",
        };
        const tipoMedia = tipoMediaMap[activeSubmenu];
        const res = await fetchComTimeout(
          `/api/forum/comments?titulo=${encodeURIComponent(topic.title)}&idTopico=${encodeURIComponent(topicIdentifier)}&tipoMedia=${tipoMedia}`,
        );
        const json = await res.json();
        if (json && json.success && Array.isArray(json.data)) {
          commentsFromApi = json.data.map((c: any, idx: number) => ({
            id: c.id || `c_fallback_${idx}`,
            data: c.data || c.timestamp || "",
            titulo: c.titulo || c.title || topic.title,
            jogador: c.jogador || c.player || "Anônimo",
            jogadorId: "",
            comentario: c.comentario || c.comment || "",
            nota: c.nota || c.rating || "",
            rowIndex: null,
            sheetComments: null,
            reactions: {},
            reactedBy: {},
            replyTo: c.replyTo || "",
            foto: c.foto || "",
          }));
        }
      }

      if (myToken !== commentsFetchToken.current) return;
      // A chamada principal falhou de verdade (timeout/rede) e o fallback
      // não trouxe nada — não dá pra confiar que "0 comentários" é real
      // (pode ser exatamente o caso do DevTools: a resposta real com
      // comentário estava a caminho e foi cortada). Mostra erro com opção
      // de tentar de novo em vez de fingir que o tópico está vazio.
      if (falhaDeRede && commentsFromApi.length === 0) {
        setTopicComments([]);
        setCommentsLoadError(true);
        return;
      }
      setTopicComments(commentsFromApi);
    } catch (err) {
      console.error("Erro ao carregar comentários:", err);
      if (myToken === commentsFetchToken.current) {
        setTopicComments([]);
        setCommentsLoadError(true);
      }
    } finally {
      if (myToken === commentsFetchToken.current) setLoadingComments(false);
    }
  };

  useEffect(() => {
    if (selectedTopic && pularBuscaDoTopico.current === selectedTopic.id) {
      pularBuscaDoTopico.current = null;
      return;
    }
    pularBuscaDoTopico.current = null;
    if (selectedTopic) {
      fetchTopicComments(selectedTopic);
    } else {
      setTopicComments([]);
    }
  }, [selectedTopic]);

  // Alterna reação de emoji num comentário — atualiza local (otimista) e
  // reconcilia com a resposta real do servidor.
  const handleToggleReaction = async (comment: CommentItem, emoji: string) => {
    if (comment.rowIndex == null || !comment.sheetComments || !myId) return;
    haptic.selection();

    const mineNow = (comment.reactedBy[emoji] || []).includes(myId);
    const optimisticReactedBy = { ...comment.reactedBy };
    optimisticReactedBy[emoji] = mineNow
      ? (optimisticReactedBy[emoji] || []).filter((id) => id !== myId)
      : [...(optimisticReactedBy[emoji] || []), myId];
    if (optimisticReactedBy[emoji].length === 0) delete optimisticReactedBy[emoji];
    const optimisticReactions: Record<string, number> = {};
    Object.entries(optimisticReactedBy).forEach(([e, ids]) => (optimisticReactions[e] = ids.length));

    setTopicComments((prev) =>
      prev.map((c) =>
        c.id === comment.id
          ? { ...c, reactions: optimisticReactions, reactedBy: optimisticReactedBy }
          : c,
      ),
    );

    try {
      const res = await fetch("/api/forum/comment-reaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sheetComments: comment.sheetComments,
          rowIndex: comment.rowIndex,
          emoji,
          jogadorId: myId,
        }),
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setTopicComments((prev) =>
          prev.map((c) =>
            c.id === comment.id
              ? { ...c, reactions: json.data.reactions || {}, reactedBy: json.data.reactedBy || {} }
              : c,
          ),
        );
      }
    } catch (err) {
      console.error("Erro ao reagir ao comentário:", err);
    }
  };

  function startEditComment(comment: CommentItem) {
    haptic.selection();
    setEditingCommentId(comment.id);
    setEditText(comment.comentario);
  }

  function cancelEditComment() {
    setEditingCommentId(null);
    setEditText("");
  }

  async function saveEditComment(comment: CommentItem) {
    if (comment.rowIndex == null || !comment.sheetComments || !myId || !editText.trim()) return;
    setSavingEdit(true);
    try {
      const res = await fetch("/api/forum/comment-edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sheetComments: comment.sheetComments,
          rowIndex: comment.rowIndex,
          jogadorId: myId,
          novoTexto: editText.trim(),
        }),
      });
      const json = await res.json();
      if (json?.success) {
        setTopicComments((prev) =>
          prev.map((c) => (c.id === comment.id ? { ...c, comentario: editText.trim() } : c)),
        );
        setEditingCommentId(null);
        setEditText("");
      }
    } catch (err) {
      console.error("Erro ao editar comentário:", err);
    } finally {
      setSavingEdit(false);
    }
  }

  // "Responder" é uma interação normal, não o formulário padrão de
  // avaliação/registro de ponto — grava direto na aba de comentários (com
  // replyTo apontando pro comentário-pai), sem pedir nota/intervalo. O
  // backend (createCommentController) já pula a parte de nota/audit log/
  // prestígio sozinho quando recebe replyTo.
  async function submitReply() {
    if (!replyBoxFor || !replyText.trim() || !selectedTopic || sendingReply) return;
    setSendingReply(true);
    try {
      const nomeLogin = getStoredLogin()?.nome || telegramUser?.name || "";
      const res = await fetch("/api/forum/comment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipoMedia: getMediaTypeForModal(),
          tituloMedia: selectedTopic.title,
          topicId: resolvedTopicId || selectedTopic.telegramTopicId || selectedTopic.id,
          jogadorId: myId,
          nomeJogador: nomeLogin,
          comentario: replyText.trim(),
          replyTo: replyBoxFor.rootId,
        }),
      });
      const json = await res.json().catch(() => null);
      if (json?.success) {
        setExpandedReplies((prev) => new Set(prev).add(replyBoxFor.rootId));
        fetchTopicComments(selectedTopic);
        // Resposta não conta como "comentado" (só comentário com avaliação conta; decisão do dono, 06/12).
        setReplyBoxFor(null);
        setReplyText("");
      } else {
        // BUG REAL (2026-10-28, "comentários sumindo"): quando a resposta
        // falhava (agora reportada de verdade pelo backend — ver
        // createCommentController), nada acontecia aqui, sem nenhum aviso —
        // o jogador achava que tinha respondido e seguia em frente, mas a
        // linha nunca existiu na planilha. O texto digitado fica no campo
        // (não perde nada), mas o erro agora é visível de verdade.
        alert(json?.error || "Não deu pra enviar sua resposta. Tente de novo.");
      }
    } catch (err) {
      console.error("Erro ao responder comentário:", err);
      alert("Não deu pra enviar sua resposta (falha de rede). Tente de novo.");
    } finally {
      setSendingReply(false);
    }
  }

  // Lista de artistas pra popular o filtro — só os que realmente aparecem
  // na aba atual, em ordem alfabética.
  const artistasDoSubmenu = useMemo(() => {
    const nomes = new Set<string>();
    for (const item of items) {
      if (item.artist && item.artist !== "Artista não informado") nomes.add(item.artist);
    }
    return Array.from(nomes).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [items]);

  // Filtragem por busca (título/artista/álbum) + tag (Vídeos) + filtros
  // avançados (data, artista específico, "não comentei ainda").
  const filteredItems = useMemo(() => {
    let list = items;
    if (activeSubmenu === "videos" && activeVideoTag !== "Todos") {
      list = list.filter((item) => item.tipoVideo === activeVideoTag);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (item) =>
          item.title?.toLowerCase().includes(q) ||
          item.artist?.toLowerCase().includes(q) ||
          item.album?.toLowerCase().includes(q),
      );
    }
    if (filtroArtista) {
      list = list.filter((item) => item.artist === filtroArtista);
    }
    if (filtroDataDe) {
      list = list.filter((item) => !!item.releaseDateIso && item.releaseDateIso >= filtroDataDe);
    }
    if (filtroDataAte) {
      list = list.filter((item) => !!item.releaseDateIso && item.releaseDateIso <= filtroDataAte);
    }
    if (filtroNaoComentado) {
      list = list.filter(
        (item) => !item.telegramTopicId || !commentedTopicIds.has(item.telegramTopicId),
      );
    }
    return list;
  }, [
    items,
    searchQuery,
    activeSubmenu,
    activeVideoTag,
    filtroArtista,
    filtroDataDe,
    filtroDataAte,
    filtroNaoComentado,
    commentedTopicIds,
  ]);

  const filtrosAtivos =
    !!filtroArtista || !!filtroDataDe || !!filtroDataAte || filtroNaoComentado;

  // Extrai nota ou likes dos campos do item — sem dado real, retorna vazio
  // (nunca inventa um número; o ScoreBadge simplesmente não renderiza).
  const getItemScore = (item: ForumTopicItem) => {
    const fields = item.fields || {};
    return (
      fields.metacritic_medio ||
      fields.metacritic ||
      fields.likes_medio ||
      fields.likes ||
      fields.nota ||
      ""
    );
  };

  // Helper de tipo de mídia para o modal
  const getMediaTypeForModal = (): "musica" | "video" | "album" => {
    if (activeSubmenu === "musicas") return "musica";
    if (activeSubmenu === "videos") return "video";
    return "album";
  };

  // "ID do tópico" de verdade (o mesmo gravado nas abas Comentarios_* e
  // usado pelos novos endpoints admin) — SÓ o valor real vindo de
  // /api/empire-play/forum/:tipo/:topicId (media.topicId). BUG REAL
  // corrigido em 2026-10-27: antes caía pro id sintético do catálogo
  // (selectedTopic.id, ex: "videos_video_123...") enquanto a resolução
  // real não chegava — esse id nunca bate com a coluna da planilha, então
  // "Excluir tópico"/"Marcar como pendente" falhavam com "Tópico não
  // encontrado" (ou, pior, agiriam sobre o tópico errado se por acaso
  // batesse com outra linha). Sem o id real ainda carregado, as ações
  // ficam desabilitadas — nunca mandam um id arriscado.
  const idTopicoAdmin = resolvedTopicId;

  async function chamarAcaoAdmin(acao: "marcar-pendente" | "excluir-topico") {
    if (!selectedTopic) return;
    // CORREÇÃO DEFINITIVA (2026-11-30, "Não consegui confirmar o ID real
    // desse tópico" recorrente): não trava mais quando a busca do id real
    // (/api/empire-play/forum/...) falhou. Manda tudo que a tela sabe — id
    // resolvido, telegramTopicId do catálogo, id do catálogo e título — e o
    // BACKEND acha a linha certa na planilha (ver acharLinhaPorTopico em
    // adminForumActionsController.ts): id exato primeiro, título só se for
    // único. O id usado pra apagar comentários/D1 é sempre o da linha
    // encontrada, nunca um chute do front.
    const tipo = getMediaTypeForModal();
    setAdminActionLoading(acao === "marcar-pendente" ? "pendente" : "excluir");
    setAdminActionMsg(null);
    try {
      const res = await fetch(`/api/empire-play/admin/${acao}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders(),
        },
        body: JSON.stringify({
          tipo,
          idTopico: idTopicoAdmin || selectedTopic.telegramTopicId || "",
          idCatalogo: selectedTopic.id,
          titulo: selectedTopic.title,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setAdminActionMsg(json?.error || "Erro ao executar ação de admin.");
        return;
      }
      if (acao === "marcar-pendente") {
        setAdminActionMsg(`"${json.data?.titulo || selectedTopic.title}" marcado como pendente — tópico desfeito.`);
        // Não existe mais tópico pra ver — volta pra lista, igual uma
        // exclusão (a diferença é que o material em si continua existindo,
        // só pendente de novo publicação).
        setTimeout(() => setSelectedTopic(null), 1200);
      } else {
        setAdminActionMsg(`Tópico "${json.data?.titulo || selectedTopic.title}" excluído.`);
        setShowExcluirConfirm(false);
        setExcluirConfirmText("");
        setTimeout(() => setSelectedTopic(null), 1200);
      }
    } catch (err) {
      setAdminActionMsg("Erro de rede ao executar ação de admin.");
    } finally {
      setAdminActionLoading(null);
    }
  }

  // Tags disponíveis pro filtro do submenu Vídeos (derivadas dos itens
  // carregados, igual ao catálogo em /empire-play/videos).
  const videoTags = useMemo(() => {
    if (activeSubmenu !== "videos") return [];
    const set = new Set<string>();
    items.forEach((item) => {
      if (item.tipoVideo) set.add(item.tipoVideo);
    });
    return ["Todos", ...Array.from(set).sort()];
  }, [items, activeSubmenu]);

  const { currentTrack: playingTrack, currentTime: playingTime } = useEmpirePlayer();

  return (
    <div className={`space-y-6 text-texto-principal ${playingTrack ? "pb-24" : ""}`}>
      {/* HEADER DO FÓRUM */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 bg-fundo-neutro-900-80 border border-linha p-4 sm:p-6 rounded-2xl sm:rounded-3xl backdrop-blur-md">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:py-1 rounded-full bg-fundo-esmeralda-500-10 text-texto-esmeralda-400 text-[10px] sm:text-xs font-bold uppercase tracking-wider mb-1 sm:mb-2">
            <MessageSquare className="size-3 sm:size-3.5" />
            Comunidade Empire Hub
          </div>
          <h2 className="text-xl sm:text-3xl font-black text-texto-principal">Fórum</h2>
          <p className="text-[11px] sm:text-xs text-texto-secundario-4 mt-0.5">
            Comente o catálogo dos artistas
          </p>
        </div>

        {/* SUBMENUS / TABS */}
        <div
          ref={submenuScroll.ref}
          className="flex items-center gap-1.5 sm:gap-2 bg-fundo-neutro-950-80 p-1 sm:p-1.5 rounded-xl sm:rounded-2xl border border-linha w-full sm:w-auto overflow-x-auto no-scrollbar cursor-grab active:cursor-grabbing select-none"
        >
          <StickyScrollArrowLeft show={submenuScroll.canScrollLeft} onClick={() => submenuScroll.scrollByAmount(-1)} />
          <StickyScrollArrowRight show={submenuScroll.canScrollRight} onClick={() => submenuScroll.scrollByAmount(1)} />
          <button
            onClick={() => setActiveSubmenu("musicas")}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold uppercase tracking-wider transition shrink-0 ${
              activeSubmenu === "musicas"
                ? "bg-fundo-esmeralda-500 text-black shadow-md shadow-fundo-esmeralda-500-20"
                : "text-texto-secundario-4 hover:text-texto-principal"
            }`}
          >
            <Music className="size-3.5" />
            Músicas
          </button>

          <button
            onClick={() => setActiveSubmenu("videos")}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold uppercase tracking-wider transition shrink-0 ${
              activeSubmenu === "videos"
                ? "bg-fundo-esmeralda-500 text-black shadow-md shadow-fundo-esmeralda-500-20"
                : "text-texto-secundario-4 hover:text-texto-principal"
            }`}
          >
            <Film className="size-3.5" />
            Vídeos
          </button>

          <button
            onClick={() => setActiveSubmenu("albuns")}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold uppercase tracking-wider transition shrink-0 ${
              activeSubmenu === "albuns"
                ? "bg-fundo-esmeralda-500 text-black shadow-md shadow-fundo-esmeralda-500-20"
                : "text-texto-secundario-4 hover:text-texto-principal"
            }`}
          >
            <Disc className="size-3.5" />
            Álbuns
          </button>
        </div>
      </div>

      {/* DETALHE DO TÓPICO SELECIONADO OU LISTA DE TÓPICOS */}
      {selectedTopic ? (
        /* VISÃO DE TÓPICO INDIVIDUAL — hero com fundo desfocado a partir da
           própria capa, estilo Spotify/Apple Music. */
        <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-linha animate-fade-in">
          {/* Fundo desfocado (capa ampliada + blur + degradê escuro por cima) */}
          {selectedTopic.cover && (
            <div className="absolute inset-0 -z-10">
              <SmartImg
                src={selectedTopic.cover}
                size={100}
                alt=""
                className="w-full h-full object-cover scale-125 blur-3xl opacity-40 saturate-150"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-fundo-neutro-950-60 via-fundo-neutro-950-85 to-fundo-neutro-950" />
            </div>
          )}
          <div className="bg-fundo-neutro-900-70 backdrop-blur-md p-4 sm:p-8 space-y-6 sm:space-y-8">
            {/* Botão de Voltar */}
            <button
              onClick={() => setSelectedTopic(null)}
              className="inline-flex items-center gap-2 text-xs font-bold text-texto-secundario-4 hover:text-texto-sobre-midia transition uppercase tracking-wider"
            >
              <ChevronLeft className="size-4" />
              Voltar para lista de {activeSubmenu}
            </button>

            {/* BARRA ADMIN — só pra admin de verdade (ver isAdminUser acima).
                Editar sempre disponível; "Marcar como pendente" sempre também
                (o backend acha a linha certa, ver chamarAcaoAdmin); "Excluir
                tópico" é irreversível e exige confirmação por digitação. */}
            {isAdminUser && (
              <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl border border-linha-ambar-500-30 bg-fundo-ambar-500-5 min-w-0">
                <span className="inline-flex items-center gap-1.5 px-2 text-[10px] font-black uppercase tracking-wider text-texto-ambar-400 shrink-0">
                  <ShieldAlert className="size-3.5 shrink-0" />
                  Admin
                </span>
                <button
                  type="button"
                  onClick={() => setShowAdminEditModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-superficie-2 hover:bg-superficie-4 text-texto-principal text-xs font-bold transition min-w-0"
                >
                  <Pencil className="size-3.5 shrink-0" />
                  <span className="truncate">Editar</span>
                </button>
                  <button
                    type="button"
                    disabled={!!adminActionLoading}
                    onClick={() => {
                      if (window.confirm(`Marcar "${selectedTopic.title}" como pendente? Isso remove o tópico e os comentários, mas NÃO apaga a música/vídeo/álbum.`)) {
                        chamarAcaoAdmin("marcar-pendente");
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-fundo-ambar-500-20 hover:bg-fundo-ambar-500-30 text-texto-ambar-300 text-xs font-bold transition disabled:opacity-50 min-w-0"
                  >
                    {adminActionLoading === "pendente" ? (
                      <Loader2 className="size-3.5 shrink-0 animate-spin" />
                    ) : (
                      <RotateCcw className="size-3.5 shrink-0" />
                    )}
                    <span className="truncate">Marcar como pendente</span>
                  </button>
                <button
                  type="button"
                  disabled={!!adminActionLoading}
                  onClick={() => {
                    setExcluirConfirmText("");
                    setAdminActionMsg(null);
                    setShowExcluirConfirm(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-fundo-vermelho-500-20 hover:bg-fundo-vermelho-500-30 text-texto-vermelho-300 text-xs font-bold transition disabled:opacity-50 min-w-0"
                >
                  <Trash2 className="size-3.5 shrink-0" />
                  <span className="truncate">Excluir tópico</span>
                </button>
                {adminActionMsg && (
                  <span className="w-full text-[11px] font-medium text-texto-secundario-3 mt-1">{adminActionMsg}</span>
                )}
              </div>
            )}

            {/* DADOS DO TÓPICO DEPENDENDO DA MÍDIA */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-10 items-start">
              {/* CAPA OU PLAYER — encolhe no modo Visual pra sobrar mais
                  espaço pro conteúdo customizado (ver mais abaixo). */}
              <div
                className={
                  visualAberto
                    ? "lg:col-span-3 space-y-3 sm:space-y-4"
                    : activeSubmenu === "videos"
                      ? "lg:col-span-9 space-y-4 sm:space-y-6"
                      : "lg:col-span-5 space-y-3 sm:space-y-4"
                }
              >
                {activeSubmenu === "videos" ? (
                  /* CAPA DE VÍDEO — toca direto na própria página do tópico
                     (sem abrir o player em overlay): mesma caixa de mídia do
                     VideoPlayer (resolve Drive/Telegram via proxy do Worker,
                     YouTube/Vimeo via embed oficial), só que embutida aqui.
                     Tela cheia fica a critério de quem assiste, pelos
                     controles nativos do próprio player. Key por tópico pra
                     reiniciar "parado, mostrando a capa" ao trocar de vídeo. */
                  <VideoMediaBox
                    key={selectedTopic.id}
                    video={topicToPlayableVideo(selectedTopic)}
                    wrapperClassName="rounded-2xl sm:rounded-3xl max-w-md sm:max-w-none mx-auto ring-1 ring-linha"
                  />
              ) : (
                /* CAPA DE MÚSICA / ÁLBUM — em destaque, estilo capa de disco.
                   Menor no modo Visual (só pra situar, sem tomar espaço). */
                <div
                  className={`relative aspect-square w-full mx-auto rounded-2xl sm:rounded-3xl overflow-hidden border border-linha-3 shadow-[0_25px_70px_-15px_rgba(0,0,0,0.9)] ring-1 ring-linha bg-fundo-neutro-950 group ${
                    visualAberto ? "max-w-[120px] sm:max-w-[150px]" : "max-w-[280px] sm:max-w-[340px] md:max-w-[400px]"
                  }`}
                >
                  {selectedTopic.cover && !heroCoverFailed ? (
                    // Antes era um <img driveImg> puro, sem fallback pro proxy
                    // autenticado — qualquer arquivo do Drive não compartilhado
                    // como "Qualquer pessoa com o link" (ex: capa do álbum
                    // SANTISSIMA) mostrava o placeholder mesmo com a URL
                    // certinha na planilha. Mesma correção já usada em
                    // TopicThumbImg/SmartImg no resto do app.
                    <SmartImg
                      src={selectedTopic.cover}
                      size={800}
                      alt={selectedTopic.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                      fallback={
                        <div className="w-full h-full grid place-items-center bg-fundo-neutro-900">
                          <Music className="size-16 text-texto-neutro-700" />
                        </div>
                      }
                    />
                  ) : (
                    <div className="w-full h-full grid place-items-center bg-fundo-neutro-900">
                      <Music className="size-16 text-texto-neutro-700" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-veu-50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCoverExpanded(true);
                    }}
                    title="Ver capa em tela cheia"
                    className="absolute top-2 right-2 sm:top-3 sm:right-3 size-8 sm:size-9 rounded-full bg-veu-50 backdrop-blur text-texto-sobre-midia grid place-items-center opacity-100 sm:opacity-0 group-hover:opacity-100 transition hover:bg-veu-70 z-10"
                  >
                    <Maximize2 className="size-3.5 sm:size-4" />
                  </button>
                  {selectedTopic.link && (
                    <button
                      onClick={() => {
                        // Botão de play do CABEÇALHO do álbum — antes mandava
                        // a playlist vazia ([]), então "avançar/voltar" nunca
                        // tinha pra onde ir, mesmo com o álbum tendo várias
                        // faixas. Agora, se o álbum tem faixas próprias, toca
                        // a tracklist inteira a partir da primeira (igual
                        // clicar na primeira faixa da lista); só cai pro link
                        // único do tópico quando não há faixas cadastradas.
                        const tracksComAudio = (selectedTopic.tracks || []).filter((t) => t.audioUrl);
                        if (tracksComAudio.length > 0) {
                          const playlist = tracksComAudio.map((t, ti) => ({
                            id: t.id || String(ti),
                            titulo: t.title,
                            artista: t.artist || selectedTopic.artist,
                            capa_url: t.coverUrl || selectedTopic.cover || undefined,
                            url: t.audioUrl || undefined,
                          }));
                          onPlayTrack?.(playlist[0], playlist);
                          return;
                        }
                        onPlayTrack?.(
                          {
                            id: selectedTopic.id,
                            titulo: selectedTopic.title,
                            artista: selectedTopic.displayArtists || selectedTopic.artist,
                            capa_url: selectedTopic.cover || undefined,
                            url: selectedTopic.link || undefined,
                            telegramTopicId: selectedTopic.telegramTopicId || selectedTopic.id,
                            letra: selectedTopic.lyrics || undefined,
                            letraSincronizada: selectedTopic.letraSincronizada || null,
                          },
                          [],
                        );
                      }}
                      className="absolute inset-0 m-auto size-16 sm:size-20 rounded-full bg-fundo-esmeralda-500-70 hover:bg-fundo-esmeralda-400-85 backdrop-blur-sm text-black flex items-center justify-center shadow-2xl shadow-fundo-esmeralda-500-20 opacity-70 sm:opacity-0 group-hover:opacity-100 transition scale-90 group-hover:scale-100"
                    >
                      <Play className="size-7 sm:size-9 ml-0.5 sm:ml-1 fill-black" />
                    </button>
                  )}
                </div>
              )}

              {/* TÍTULO/ARTISTA — só pra Vídeos: fica ABAIXO do player (igual
                  YouTube), não do lado. Música/Álbum mantêm o título ao lado
                  da capa, no bloco de informações mais abaixo. */}
              {activeSubmenu === "videos" && !visualAberto && (
                <div>
                  <span className="text-[10px] sm:text-xs font-black uppercase tracking-[0.2em] text-texto-esmeralda-400-80">
                    {selectedTopic.tipoVideo || "Vídeo"}
                  </span>
                  <h1 className="text-xl sm:text-3xl md:text-4xl font-black text-texto-principal tracking-tight leading-[1.05] mt-1">
                    {selectedTopic.title}
                  </h1>
                  <p className="text-sm sm:text-lg font-bold text-texto-esmeralda-400 mt-2">
                    {selectedTopic.displayArtists || selectedTopic.artist}
                  </p>
                  {(selectedTopic.releaseDate || !!selectedTopic.semanasNoChart || getItemScore(selectedTopic)) && (
                    <div className="flex flex-wrap items-center gap-2 mt-3">
                      {selectedTopic.releaseDate && (
                        <div className="inline-flex items-center gap-1.5 text-xs text-texto-secundario-4">
                          <Calendar className="size-3.5" />
                          <span>Lançamento: {selectedTopic.releaseDate}</span>
                        </div>
                      )}
                      {!!selectedTopic.semanasNoChart && (
                        <span className="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border backdrop-blur-md max-w-full bg-fundo-esmeralda-500-10 border-linha-esmeralda-400-30 text-texto-esmeralda-300">
                          <TrendingUp className="size-3.5 shrink-0" />
                          <span className="text-[10px] font-bold truncate">
                            {selectedTopic.semanasNoChart} semana{selectedTopic.semanasNoChart === 1 ? "" : "s"} no chart
                          </span>
                        </span>
                      )}
                      {getItemScore(selectedTopic) && (
                        <ScoreBadge score={getItemScore(selectedTopic)} variant="likes" />
                      )}
                    </div>
                  )}
                  {premioDoTopico(selectedTopic) && (
                    <div className="mt-2.5">
                      <AwardBadge {...premioDoTopico(selectedTopic)!} />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* INFORMAÇÕES DO TÓPICO / LETRA / FAIXAS — só Música/Álbum: pra
                Vídeos o título já foi pro bloco acima (dentro da coluna do
                player, como no YouTube), então não sobra conteúdo nenhum
                aqui — renderizar essa coluna vazia só desperdiçaria espaço
                do grid que devia ir pra lateral de sugestões. */}
            {activeSubmenu !== "videos" && (
            <div
              className={
                visualAberto
                  ? "lg:col-span-9 space-y-4 sm:space-y-6"
                  : "lg:col-span-7 space-y-4 sm:space-y-6"
              }
            >
              <div>
                <span className="text-[10px] sm:text-xs font-black uppercase tracking-[0.2em] text-texto-esmeralda-400-80">
                  {activeSubmenu === "musicas" && "Música"}
                  {activeSubmenu === "albuns" && "Álbum"}
                </span>
                <h1
                  className={
                    visualAberto
                      ? "text-lg sm:text-2xl font-black text-texto-principal tracking-tight leading-[1.05] mt-1"
                      : "text-2xl sm:text-4xl md:text-5xl font-black text-texto-principal tracking-tight leading-[1.05] mt-1"
                  }
                >
                  {selectedTopic.title}
                </h1>
                <p className={visualAberto ? "text-sm font-bold text-texto-esmeralda-400 mt-1" : "text-base sm:text-xl font-bold text-texto-esmeralda-400 mt-2"}>
                  {selectedTopic.displayArtists || selectedTopic.artist}
                </p>
                {!visualAberto && (selectedTopic.releaseDate || !!selectedTopic.semanasNoChart) && (
                  <div className="flex flex-wrap items-center gap-2 mt-3">
                    {selectedTopic.releaseDate && (
                      <div className="inline-flex items-center gap-1.5 text-xs text-texto-secundario-4">
                        <Calendar className="size-3.5" />
                        <span>Lançamento: {selectedTopic.releaseDate}</span>
                      </div>
                    )}
                    {!!selectedTopic.semanasNoChart && (
                      <span className="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border backdrop-blur-md max-w-full bg-fundo-esmeralda-500-10 border-linha-esmeralda-400-30 text-texto-esmeralda-300">
                        <TrendingUp className="size-3.5 shrink-0" />
                        <span className="text-[10px] font-bold truncate">
                          {selectedTopic.semanasNoChart} semana{selectedTopic.semanasNoChart === 1 ? "" : "s"} no chart
                        </span>
                      </span>
                    )}
                  </div>
                )}
                {!visualAberto && premioDoTopico(selectedTopic) && (
                  <div className="mt-2.5">
                    <AwardBadge {...premioDoTopico(selectedTopic)!} />
                  </div>
                )}
                {!visualAberto && activeSubmenu === "albuns" && (
                  <div className="mt-2.5">
                    <PreSaveCounterBadge albumTopicId={selectedTopic.id} />
                  </div>
                )}
                {(activeSubmenu === "musicas" || activeSubmenu === "albuns") && (
                  <div className="mt-4">
                    <ExtraMaterialButtons
                      data={extraMaterial}
                      titulo={selectedTopic.title}
                      artista={selectedTopic.artist}
                      visualAtivo={visualAberto}
                      onToggleVisual={() => setVisualAberto((v) => !v)}
                    />
                  </div>
                )}
              </div>

              {!visualAberto && (
                <>

              {/* CASO ÁLBUM: EXIBIR LISTA DE FAIXAS DE VERDADE (com áudio
                  próprio por faixa, ordenadas — igual uma playlist) */}
              {activeSubmenu === "albuns" && (
                <div className="bg-fundo-neutro-800-40 border border-linha rounded-2xl p-4 sm:p-5 space-y-3">
                  <h3 className="text-xs font-black uppercase tracking-wider text-texto-esmeralda-400 flex items-center gap-2">
                    <ListMusic className="size-4" />
                    Faixas do Álbum
                  </h3>
                  <div className="space-y-1 max-h-72 overflow-y-auto pr-1">
                    {selectedTopic.tracks && selectedTopic.tracks.length > 0 ? (
                      selectedTopic.tracks.map((faixa, i) => {
                        const trackKey = faixa.id || String(i);
                        const isExpanded = expandedTrackId === trackKey;
                        const letra = faixa.lyrics?.trim();
                        const discoAtual = faixa.disco && faixa.disco > 0 ? faixa.disco : 1;
                        const discoAnterior =
                          i > 0
                            ? (selectedTopic.tracks![i - 1].disco && selectedTopic.tracks![i - 1].disco! > 0
                                ? selectedTopic.tracks![i - 1].disco!
                                : 1)
                            : null;
                        const mostraCabecalhoDisco =
                          selectedTopic.tracks!.some((t) => (t.disco || 1) !== discoAtual) &&
                          (i === 0 || discoAtual !== discoAnterior);
                        return (
                          <React.Fragment key={trackKey}>
                          {mostraCabecalhoDisco && (
                            <p className="text-[11px] font-black uppercase tracking-wider text-texto-esmeralda-400 mt-3 mb-1 first:mt-0 px-1">
                              Disco {discoAtual}
                            </p>
                          )}
                          <div className="bg-fundo-neutro-900-60 rounded-xl border border-linha-2 overflow-hidden">
                            <div className="w-full flex items-center gap-1 p-2.5 sm:p-3 group">
                              <button
                                type="button"
                                disabled={!faixa.audioUrl}
                                onClick={() =>
                                  onPlayTrack?.(
                                    {
                                      id: trackKey,
                                      titulo: faixa.title,
                                      artista: faixa.artist || selectedTopic.artist,
                                      capa_url: faixa.coverUrl || selectedTopic.cover || undefined,
                                      url: faixa.audioUrl || undefined,
                                      telegramTopicId: faixa.telegramTopicId || trackKey,
                                      letra: faixa.lyrics || undefined,
                                      letraSincronizada: faixa.letraSincronizada || null,
                                    },
                                    selectedTopic.tracks!.map((t, ti) => ({
                                      id: t.id || String(ti),
                                      titulo: t.title,
                                      artista: t.artist || selectedTopic.artist,
                                      capa_url: t.coverUrl || selectedTopic.cover || undefined,
                                      url: t.audioUrl || undefined,
                                      telegramTopicId: t.telegramTopicId || t.id || String(ti),
                                      letra: t.lyrics || undefined,
                                      letraSincronizada: t.letraSincronizada || null,
                                    })),
                                  )
                                }
                                className="flex-1 min-w-0 flex items-center gap-3 text-left disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <span className="w-5 shrink-0 text-center font-mono text-[11px] text-texto-secundario-2 hidden sm:inline sm:group-hover:hidden">
                                  {faixa.trackOrder || i + 1}
                                </span>
                                <Play className="size-3.5 shrink-0 sm:hidden sm:group-hover:block text-texto-esmeralda-400" />
                                <span className="flex-1 min-w-0 text-xs font-semibold text-texto-neutro-200 break-words">
                                  {faixa.title}
                                </span>
                                {!faixa.audioUrl && (
                                  <span className="text-[10px] text-texto-secundario-2 italic shrink-0">
                                    sem áudio
                                  </span>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setExpandedTrackId(isExpanded ? null : trackKey)}
                                title="Ver letra"
                                className={`size-7 shrink-0 rounded-lg grid place-items-center transition ${isExpanded ? "bg-fundo-esmeralda-500-20 text-texto-esmeralda-400" : "text-texto-secundario-2 hover:text-texto-secundario-3 hover:bg-superficie-1"}`}
                              >
                                <ChevronDown className={`size-3.5 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                              </button>
                            </div>
                            {isExpanded && (() => {
                              const isThisTrackPlaying =
                                !!playingTrack &&
                                (playingTrack.id === trackKey ||
                                  (faixa.telegramTopicId &&
                                    playingTrack.telegramTopicId === faixa.telegramTopicId));
                              const syncedLines = isThisTrackPlaying
                                ? parseLrc(playingTrack.letraSincronizada || faixa.letraSincronizada)
                                : [];
                              const activeIdx = findCurrentLrcLineIndex(syncedLines, playingTime);
                              return (
                                <div className="px-3 sm:px-4 pb-3 sm:pb-4 space-y-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-texto-esmeralda-400-80">
                                      {isThisTrackPlaying && syncedLines.length > 0 ? "Letra (acompanhando)" : "Letra"}
                                    </span>
                                    {faixa.id && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveSubmenu("musicas");
                                          setPendingDeepLinkId(faixa.id);
                                        }}
                                        className="flex items-center gap-1 text-[10px] font-bold text-texto-secundario-4 hover:text-texto-esmeralda-400 transition"
                                      >
                                        Ver tópico <ExternalLink className="size-3" />
                                      </button>
                                    )}
                                  </div>
                                  {isThisTrackPlaying && syncedLines.length > 0 ? (
                                    <div className="max-h-60 overflow-y-auto bg-fundo-neutro-950-60 p-3 rounded-xl border border-linha-esmeralda-500-20 space-y-1.5">
                                      <KaraokeLines
                                        lines={syncedLines}
                                        activeIndex={activeIdx}
                                        lineClassName={(li) =>
                                          li === activeIdx
                                            ? "text-texto-esmeralda-400 font-black text-xs transition-colors"
                                            : li < activeIdx
                                              ? "text-texto-neutro-600 text-[11px] transition-colors"
                                              : "text-texto-secundario-4 text-[11px] transition-colors"
                                        }
                                      />
                                    </div>
                                  ) : (
                                    <div className="text-xs text-texto-secundario-3 font-mono leading-relaxed whitespace-pre-wrap max-h-60 overflow-y-auto bg-fundo-neutro-950-60 p-3 rounded-xl border border-linha-2">
                                      {letra || "Letra oficial em processamento no acervo do Empire Hub."}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                          </React.Fragment>
                        );
                      })
                    ) : (
                      <p className="text-xs text-texto-secundario-2 italic">
                        Nenhuma faixa vinculada a este álbum ainda.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* CASO ÁLBUM: ENCARTE */}
              {activeSubmenu === "albuns" &&
                selectedTopic.encarte &&
                selectedTopic.encarte.length > 0 && (
                  <div className="bg-fundo-neutro-800-40 border border-linha rounded-2xl p-4 sm:p-5 space-y-3">
                    <h3 className="text-xs font-black uppercase tracking-wider text-texto-esmeralda-400 flex items-center gap-2">
                      <FileText className="size-4" />
                      Encarte
                    </h3>
                    {/* Antes abria a imagem crua em nova aba (target=_blank)
                        — agora abre um visualizador de página dentro do
                        próprio app, com a experiência de folhear (swipe/
                        setas), pedido desde o início. */}
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {selectedTopic.encarte.map((url, i) => (
                        <button
                          type="button"
                          key={i}
                          onClick={() => {
                            haptic.selection();
                            setEncarteAberto(i);
                          }}
                          className="aspect-square rounded-lg overflow-hidden bg-fundo-neutro-900 border border-linha-2"
                        >
                          <SmartImg
                            src={url}
                            size={300}
                            alt={`Encarte ${i + 1}`}
                            className="w-full h-full object-cover hover:scale-105 transition"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

              {encarteAberto !== null && selectedTopic.encarte && (
                <EncarteViewer
                  paginas={selectedTopic.encarte}
                  indiceInicial={encarteAberto}
                  onClose={() => setEncarteAberto(null)}
                />
              )}

              {/* CASO MÚSICA: EXIBIR LETRA COMPLETA (ou karaoke, se essa é a
                  faixa tocando agora e o dono do artista sincronizou) */}
              {activeSubmenu === "musicas" && (() => {
                const isThisTrackPlaying =
                  !!playingTrack &&
                  (playingTrack.id === selectedTopic.id ||
                    playingTrack.telegramTopicId === selectedTopic.telegramTopicId);
                const syncedLines = isThisTrackPlaying
                  ? parseLrc(playingTrack.letraSincronizada || selectedTopic.letraSincronizada)
                  : [];

                if (isThisTrackPlaying && syncedLines.length > 0) {
                  const activeIdx = findCurrentLrcLineIndex(syncedLines, playingTime);
                  return (
                    <div className="bg-fundo-neutro-800-40 border border-linha-esmeralda-500-20 rounded-2xl p-4 sm:p-5 space-y-2">
                      <h3 className="text-xs font-black uppercase tracking-wider text-texto-esmeralda-400 flex items-center gap-2">
                        <FileText className="size-4" />
                        Letra Sincronizada
                      </h3>
                      <div className="max-h-60 sm:max-h-72 overflow-y-auto bg-fundo-neutro-950-60 p-3 sm:p-4 rounded-xl border border-linha-2 space-y-2">
                        <KaraokeLines
                          lines={syncedLines}
                          activeIndex={activeIdx}
                          lineClassName={(i) =>
                            i === activeIdx
                              ? "text-texto-esmeralda-400 font-black text-sm transition-colors"
                              : i < activeIdx
                                ? "text-texto-neutro-600 text-xs transition-colors"
                                : "text-texto-secundario-4 text-xs transition-colors"
                          }
                        />
                      </div>
                    </div>
                  );
                }

                return (
                  <div className="bg-fundo-neutro-800-40 border border-linha rounded-2xl p-4 sm:p-5 space-y-2">
                    <h3 className="text-xs font-black uppercase tracking-wider text-texto-esmeralda-400 flex items-center gap-2">
                      <FileText className="size-4" />
                      Letra da Música
                    </h3>
                    <div className="text-xs text-texto-secundario-3 font-mono leading-relaxed whitespace-pre-wrap max-h-60 sm:max-h-72 overflow-y-auto bg-fundo-neutro-950-60 p-3 sm:p-4 rounded-xl border border-linha-2">
                      {selectedTopic.fields?.letra ||
                        selectedTopic.fields?.letra_da_musica ||
                        selectedTopic.fields?.lyrics ||
                        "Letra oficial em processamento no acervo do Empire Hub."}
                    </div>
                  </div>
                );
              })()}
                </>
              )}
            </div>
            )}

            {/* LATERAL "MAIS DE {ARTISTA}" — só na aba Vídeos, com o tópico
                selecionado trocando no lugar (sem abrir o player de novo,
                sem perder o layout de página — mesmo clique que a lista
                principal usa). Some no modo Visual, que já encolhe tudo. */}
            {activeSubmenu === "videos" && !visualAberto && (
              <div className="lg:col-span-3 space-y-3">
                {(() => {
                  // Mais recente primeiro; sem data (releaseDateIso vazio)
                  // vai pro fim em vez de embaralhar a ordem.
                  const porMaisRecente = (a: ForumTopicItem, b: ForumTopicItem) =>
                    (b.releaseDateIso || "").localeCompare(a.releaseDateIso || "");

                  const doArtista = items
                    .filter((t) => t.id !== selectedTopic.id && t.artist === selectedTopic.artist)
                    .sort(porMaisRecente)
                    .slice(0, 5);

                  // Artista sem outro vídeo cadastrado: em vez de lateral
                  // vazia, sugere os 5 lançamentos mais recentes de
                  // qualquer artista — nunca mistura os dois casos (lateral
                  // ou é só desse artista ou é só a vitrine geral).
                  const geral = items
                    .filter((t) => t.id !== selectedTopic.id)
                    .sort(porMaisRecente)
                    .slice(0, 5);

                  const lista = doArtista.length > 0 ? doArtista : geral;
                  if (lista.length === 0) return null;
                  const titulo = doArtista.length > 0 ? `Mais de ${selectedTopic.artist}` : "Explore mais vídeos";

                  return (
                    <>
                      <h3 className="px-0.5 text-[11px] font-black uppercase tracking-wider text-texto-secundario-4">
                        {titulo}
                      </h3>
                      <div className="space-y-1">
                        {lista.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setSelectedTopic(t)}
                            className="w-full flex gap-2.5 p-2 rounded-xl hover:bg-superficie-1 transition-colors text-left group"
                          >
                            <div className="w-[120px] aspect-video rounded-lg overflow-hidden bg-fundo-neutro-950 shrink-0 relative">
                              <SmartImg
                                src={t.cover}
                                size={300}
                                alt={t.title}
                                className="size-full object-cover group-hover:scale-105 transition-transform"
                                fallback={
                                  <div className="size-full grid place-items-center text-texto-neutro-600">
                                    <Tv className="size-5" />
                                  </div>
                                }
                              />
                              <span className="absolute inset-0 bg-veu-0 group-hover:bg-veu-40 transition-colors grid place-items-center">
                                <span className="size-7 rounded-full bg-fundo-vermelho-600-0 group-hover:bg-fundo-vermelho-500-85 backdrop-blur-sm text-texto-sobre-midia grid place-items-center transition-colors">
                                  <Play className="size-3 ml-0.5 fill-white opacity-0 group-hover:opacity-100 transition-opacity" />
                                </span>
                              </span>
                            </div>
                            <div className="min-w-0 flex flex-col gap-0.5 pt-0.5">
                              <span className="text-xs font-bold text-texto-neutro-100 group-hover:text-texto-vermelho-400 leading-snug line-clamp-2 transition-colors">
                                {t.title}
                              </span>
                              <span className="text-[11px] text-texto-secundario-2">{t.artist}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </>
                  );
                })()}
              </div>
            )}
          </div>

          {/* MODO VISUAL ATIVO — ocupa toda a largura abaixo da capa/título
              (que ficaram compactos acima), dando o máximo de espaço pra
              pessoa montar o layout dela (inclusive espaçamento em HTML). */}
          {visualAberto && extraMaterial && (
            <VisualBlocosView arte={extraMaterial.arte} />
          )}

          {/* SEÇÃO DE COMENTÁRIOS E AVALIAÇÃO */}
          <div className="border-t border-linha pt-6 sm:pt-8 space-y-4 sm:space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg sm:text-xl font-black text-texto-sobre-midia flex items-center gap-2">
                  <MessageSquare className="size-4 sm:size-5 text-texto-esmeralda-400" />
                  Comentários da Comunidade ({topicComments.length})
                </h3>
                <p className="text-[11px] sm:text-xs text-texto-secundario-4">
                  Participe do debate e contribua para os dados do Empire Play.
                </p>
              </div>

              <button
                onClick={() => setIsCommentModalOpen((v) => !v)}
                className="w-full sm:w-auto px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-fundo-esmeralda-500 hover:bg-fundo-esmeralda-400 text-black font-black text-xs uppercase tracking-wider shadow-lg shadow-fundo-esmeralda-500-20 transition flex items-center justify-center gap-2"
              >
                <Sparkles className="size-4" />
                {isCommentModalOpen ? "Fechar" : "Avaliar & Comentar"}
              </button>
            </div>

            {/* Formulário encaixado na própria página (não é mais um popup
                que cobre o tópico) — dá pra continuar lendo o resto enquanto
                escreve o comentário. */}
            {isCommentModalOpen && (
              <CommentModal
                isOpen={isCommentModalOpen}
                onClose={() => setIsCommentModalOpen(false)}
                tipoMedia={getMediaTypeForModal()}
                tituloMedia={selectedTopic.title}
                topicId={resolvedTopicId || selectedTopic.telegramTopicId || selectedTopic.id}
                onCommentSubmitted={(dados) => {
                  if (selectedTopic) {
                    fetchTopicComments(selectedTopic);
                    const topicKey = resolvedTopicId || selectedTopic.telegramTopicId || selectedTopic.id;
                    // Comentário sem avaliação não marca o tópico como comentado (decisão do dono, 06/12).
                    if (topicKey && !dados?.semAvaliacao) {
                      setCommentedTopicIds((prev) => new Set(prev).add(topicKey));
                    }
                  }
                  setIsCommentModalOpen(false);
                }}
                variant="inline"
              />
            )}

            {/* Admin: reaproveita a MESMA EditModal já usada pelo dono do
                artista (Gestao.tsx) — só pré-carregada com artista/categoria
                deste tópico específico, em vez da lista de artistas do
                próprio jogador. O backend (/api/editar) não tem gate de
                ownership nenhum pra bypassar — qualquer sessão de admin
                comprovado (requestProvesAdmin) já edita qualquer material. */}
            {isAdminUser && showAdminEditModal && (
              <EditModal
                isOpen={showAdminEditModal}
                onClose={() => setShowAdminEditModal(false)}
                defaultArtist={selectedTopic.artist}
                associatedArtists={[selectedTopic.artist]}
                defaultCategory={
                  activeSubmenu === "musicas"
                    ? "musicas"
                    : activeSubmenu === "videos"
                      ? "videos"
                      : "albuns"
                }
              />
            )}

            {/* Admin: confirmação "digite o título" pra excluir — ação
                irreversível, exige mais atrito que window.confirm. */}
            {isAdminUser && showExcluirConfirm && (
              <div className="fixed inset-0 z-[60] bg-veu-80 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowExcluirConfirm(false)}>
                <div
                  className="bg-fundo-neutro-900 border border-linha-vermelho-500-30 rounded-2xl p-5 max-w-sm w-full space-y-4"
                  onClick={(e) => e.stopPropagation()}
                >
                  <h3 className="text-sm font-black text-texto-vermelho-400 flex items-center gap-2">
                    <Trash2 className="size-4 shrink-0" />
                    Excluir tópico — irreversível
                  </h3>
                  <p className="text-xs text-texto-secundario-3">
                    Isso apaga a linha de verdade da planilha, o D1, EDIÇÃO CHARTS e todos os comentários. Pra confirmar, digite o título exato:
                  </p>
                  <p className="text-xs font-bold text-texto-principal bg-superficie-1 rounded-lg px-3 py-2 break-words">{selectedTopic.title}</p>
                  <input
                    type="text"
                    value={excluirConfirmText}
                    onChange={(e) => setExcluirConfirmText(e.target.value)}
                    placeholder="Digite o título aqui"
                    className="w-full px-3 py-2 rounded-lg bg-fundo-neutro-800 border border-linha text-texto-principal text-sm outline-none focus:border-linha-vermelho-500-50"
                  />
                  {/* BUG REAL de UI (2026-10-27): adminActionMsg (erro de
                      "Excluir de verdade"/"Marcar como pendente") renderiza
                      lá embaixo, na barra de ferramentas do tópico — atrás
                      DESTE modal (z-[60], fundo opaco). Quando a exclusão
                      falhava, o admin via o modal continuar aberto sem
                      NENHUMA explicação visível — a mensagem real existia,
                      só ficava tapada. Mostra também aqui dentro, onde dá
                      pra ler de verdade. */}
                  {adminActionMsg && (
                    <p className="text-xs font-semibold text-texto-vermelho-300 bg-fundo-vermelho-500-10 border border-linha-vermelho-500-20 rounded-lg px-3 py-2 break-words">
                      {adminActionMsg}
                    </p>
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowExcluirConfirm(false)}
                      className="flex-1 px-3 py-2 rounded-lg bg-superficie-2 hover:bg-superficie-4 text-texto-principal text-xs font-bold transition"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={excluirConfirmText.trim() !== selectedTopic.title.trim() || adminActionLoading === "excluir"}
                      onClick={() => chamarAcaoAdmin("excluir-topico")}
                      className="flex-1 px-3 py-2 rounded-lg bg-fundo-vermelho-600 hover:bg-fundo-vermelho-500 disabled:opacity-40 disabled:cursor-not-allowed text-texto-sobre-midia text-xs font-bold transition inline-flex items-center justify-center gap-1.5"
                    >
                      {adminActionLoading === "excluir" && <Loader2 className="size-3.5 animate-spin" />}
                      Excluir de verdade
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* LISTA DE COMENTÁRIOS — feed estilo tópico do Telegram: avatar +
                nome colorido por usuário, bolha de mensagem com "rabinho",
                hora dentro da bolha, reações como pills logo abaixo. */}
            {loadingComments ? (
              <div className="p-6 text-center text-xs text-texto-secundario-4 bg-fundo-neutro-800-30 rounded-2xl border border-linha-2">
                Carregando comentários...
              </div>
            ) : commentsLoadError ? (
              <div className="p-6 text-center text-xs text-texto-ambar-400 bg-fundo-ambar-500-5 rounded-2xl border border-linha-ambar-500-20 space-y-2">
                <p>Não deu pra carregar os comentários agora (pode já existir comentário real aqui).</p>
                <button
                  type="button"
                  onClick={() => selectedTopic && fetchTopicComments(selectedTopic)}
                  className="px-3 py-1.5 rounded-lg bg-fundo-ambar-500-20 hover:bg-fundo-ambar-500-30 text-texto-ambar-300 text-[11px] font-bold transition"
                >
                  Tentar de novo
                </button>
              </div>
            ) : topicComments.length === 0 ? (
              <div className="p-6 text-center text-xs text-texto-secundario-2 bg-fundo-neutro-800-30 rounded-2xl border border-linha-2">
                Nenhum comentário registrado ainda. Seja o primeiro a avaliar!
              </div>
            ) : (
              (() => {
                // Comentários-raiz (sem replyTo, ou cujo pai não existe mais
                // na lista) + respostas agrupadas pelo pai — só 1 nível de
                // profundidade (responder a uma resposta também entra na
                // mesma lista do comentário-raiz, igual Instagram/redes
                // sociais reais, sem aninhar infinito).
                const byId = new Map(topicComments.map((c) => [c.id, c] as const));
                const rootOf = (c: CommentItem): string => {
                  let cur = c;
                  const seen = new Set<string>();
                  while (cur.replyTo && byId.has(cur.replyTo) && !seen.has(cur.id)) {
                    seen.add(cur.id);
                    cur = byId.get(cur.replyTo)!;
                  }
                  return cur.id;
                };
                const roots: CommentItem[] = [];
                const repliesByRoot = new Map<string, CommentItem[]>();
                for (const c of topicComments) {
                  const isRoot = !c.replyTo || !byId.has(c.replyTo);
                  if (isRoot) {
                    roots.push(c);
                  } else {
                    const rid = rootOf(c);
                    if (!repliesByRoot.has(rid)) repliesByRoot.set(rid, []);
                    repliesByRoot.get(rid)!.push(c);
                  }
                }

                const renderBubble = (c: CommentItem, isReply: boolean) => {
                  const color = nameColorFor(c.jogador || c.id);
                  return (
                    <div key={c.id} className="flex items-start gap-2 sm:gap-2.5">
                      <div
                        className={`${isReply ? "size-6 sm:size-7" : "size-8 sm:size-9"} rounded-full grid place-items-center flex-shrink-0 text-[10px] sm:text-xs font-black text-texto-principal mt-0.5 overflow-hidden`}
                        style={{ backgroundColor: color }}
                      >
                        {c.foto ? (
                          <SmartImg
                            src={c.foto}
                            alt=""
                            className="w-full h-full object-cover"
                            loading="lazy"
                            fallback={initialsFor(c.jogador)}
                          />
                        ) : (
                          initialsFor(c.jogador)
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        {editingCommentId === c.id ? (
                          <div className="rounded-2xl rounded-tl-sm bg-fundo-neutro-800-70 border border-linha-esmeralda-500-30 px-3 py-2 sm:px-4 sm:py-2.5">
                            <RichTextToolbar
                              textareaRef={editTextareaRef}
                              value={editText}
                              onChange={setEditText}
                            />
                            <textarea
                              ref={editTextareaRef}
                              value={editText}
                              onChange={(e) => setEditText(e.target.value)}
                              rows={2}
                              autoFocus
                              className="w-full bg-transparent text-xs sm:text-sm text-texto-neutro-100 outline-none resize-none placeholder-neutral-500"
                            />
                            <div className="flex justify-end gap-1.5 mt-1.5">
                              <button
                                onClick={cancelEditComment}
                                disabled={savingEdit}
                                className="p-1.5 rounded-full bg-superficie-1 text-texto-secundario-4 hover:bg-superficie-2"
                              >
                                <X className="size-3.5" />
                              </button>
                              <button
                                onClick={() => saveEditComment(c)}
                                disabled={savingEdit || !editText.trim()}
                                className="p-1.5 rounded-full bg-fundo-esmeralda-500 text-black disabled:opacity-50"
                              >
                                <Check className="size-3.5" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-2xl rounded-tl-sm bg-fundo-neutro-800-70 border border-linha-2 px-3 py-2 sm:px-4 sm:py-2.5 inline-block max-w-full">
                            <div className="flex items-baseline gap-2 mb-0.5">
                              <span
                                className="text-[12px] sm:text-[13px] font-bold truncate inline-flex items-center gap-1"
                                style={{ color }}
                              >
                                <span className="truncate">{c.jogador}</span>
                                <VerifiedBadge className="size-3 shrink-0" />
                              </span>
                              {c.nota && (
                                <span className="px-1.5 py-0.5 bg-fundo-esmeralda-500-10 text-texto-esmeralda-400 font-bold text-[9px] sm:text-[10px] rounded border border-linha-esmeralda-500-20 flex-shrink-0">
                                  {activeSubmenu === "videos" ? `${c.nota} likes` : `nota ${c.nota}`}
                                </span>
                              )}
                            </div>
                            <p className="text-xs sm:text-sm text-texto-neutro-100 leading-relaxed whitespace-pre-wrap break-words">
                              {renderRichText(c.comentario)}
                            </p>
                            <span className="block text-right text-[10px] text-texto-secundario-2 mt-1 select-none">
                              {c.data}
                            </span>
                          </div>
                        )}

                        {editingCommentId !== c.id && (
                          <div className="mt-1 pl-1 flex items-center gap-2 flex-wrap">
                            {c.rowIndex != null && (
                              <ReactionBar
                                reactions={c.reactions}
                                reactedBy={c.reactedBy}
                                myId={myId}
                                disabled={!myId}
                                onToggle={(emoji) => handleToggleReaction(c, emoji)}
                              />
                            )}
                            <button
                              onClick={() => {
                                if (replyBoxFor?.anchorId === c.id) {
                                  setReplyBoxFor(null);
                                } else {
                                  setReplyBoxFor({ anchorId: c.id, rootId: rootOf(c), jogador: c.jogador });
                                  setReplyText("");
                                }
                              }}
                              className="text-[10px] text-texto-secundario-2 hover:text-texto-secundario-3 font-semibold"
                            >
                              Responder
                            </button>
                            {c.rowIndex != null && c.jogadorId && c.jogadorId === myId && (
                              <button
                                onClick={() => startEditComment(c)}
                                className="text-[10px] text-texto-secundario-2 hover:text-texto-secundario-3 inline-flex items-center gap-1"
                              >
                                <Pencil className="size-3" /> Editar
                              </button>
                            )}
                          </div>
                        )}

                        {/* Caixinha de resposta inline — interação normal,
                            sem passar pelo formulário padrão de avaliação. */}
                        {replyBoxFor?.anchorId === c.id && (
                          <div className="mt-2 flex items-start gap-2">
                            <div
                              className="size-7 rounded-full grid place-items-center flex-shrink-0 text-[10px] font-black text-texto-principal mt-0.5"
                              style={{ backgroundColor: nameColorFor(getStoredLogin()?.nome || "Você") }}
                            >
                              {initialsFor(getStoredLogin()?.nome || "Você")}
                            </div>
                            <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm bg-fundo-neutro-800-70 border border-linha p-2.5">
                              <p className="text-[10px] text-texto-esmeralda-400 font-semibold mb-1">
                                Respondendo a {c.jogador}
                              </p>
                              <textarea
                                value={replyText}
                                onChange={(e) => setReplyText(e.target.value.slice(0, 500))}
                                rows={2}
                                autoFocus
                                placeholder="Deixar comentário"
                                className="w-full bg-transparent text-xs sm:text-sm text-texto-neutro-100 outline-none resize-none placeholder-neutral-500"
                              />
                              <div className="flex items-center justify-between mt-1.5">
                                <span className="text-[10px] text-texto-secundario-2">{replyText.length}/500</span>
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => setReplyBoxFor(null)}
                                    disabled={sendingReply}
                                    className="text-[10px] text-texto-secundario-4 hover:text-texto-neutro-200 font-semibold px-2 py-1"
                                  >
                                    Cancelar
                                  </button>
                                  <button
                                    onClick={submitReply}
                                    disabled={sendingReply || !replyText.trim()}
                                    className="text-[10px] bg-fundo-esmeralda-500 hover:bg-fundo-esmeralda-400 text-black font-black uppercase px-3 py-1.5 rounded-full disabled:opacity-50"
                                  >
                                    Comentário
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                };

                return (
                  <div className="flex flex-col gap-3 sm:gap-4">
                    {roots.map((root) => {
                      const replies = repliesByRoot.get(root.id) || [];
                      const expanded = expandedReplies.has(root.id);
                      return (
                        <div key={root.id}>
                          {renderBubble(root, false)}
                          {replies.length > 0 && (
                            <div className="pl-8 sm:pl-9 mt-2">
                              {!expanded ? (
                                <button
                                  onClick={() => setExpandedReplies((prev) => new Set(prev).add(root.id))}
                                  className="text-[11px] text-texto-secundario-4 hover:text-texto-neutro-200 font-semibold flex items-center gap-1"
                                >
                                  <span className="w-4 h-px bg-fundo-neutro-600" />
                                  {replies.length} resposta{replies.length > 1 ? "s" : ""}
                                </button>
                              ) : (
                                <div className="flex flex-col gap-3">
                                  {replies.map((r) => renderBubble(r, true))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()
            )}
          </div>
          </div>
        </div>
      ) : (
        /* VISÃO DA LISTA DE TÓPICOS */
        <div className="space-y-4 sm:space-y-6">
          {/* BARRA DE PESQUISA */}
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-texto-secundario-4" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Pesquisar tópicos em ${activeSubmenu}...`}
              className="w-full pl-10 pr-4 py-2.5 sm:py-3.5 bg-fundo-neutro-900-80 border border-linha rounded-xl sm:rounded-2xl text-xs sm:text-sm text-texto-principal placeholder-neutral-500 focus:outline-none focus:border-linha-esmeralda-500 transition shadow-lg"
            />
          </div>

          {/* FILTROS AVANÇADOS (data, artista, não comentado) — pedido
              explícito: além da busca livre por título, filtro estruturado
              por artista, faixa de data de lançamento e só tópicos em que o
              jogador ainda não comentou. */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setFiltrosAbertos((v) => !v)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider border transition ${
                filtrosAtivos
                  ? "bg-fundo-esmeralda-500-15 border-linha-esmeralda-500-40 text-texto-esmeralda-400"
                  : "bg-superficie-1 border-linha text-texto-secundario-4 hover:text-texto-principal hover:border-linha-4"
              }`}
            >
              <SlidersHorizontal className="size-3.5" />
              Filtros
              {filtrosAtivos && (
                <span className="size-1.5 rounded-full bg-fundo-esmeralda-400" aria-hidden="true" />
              )}
              <ChevronDown className={`size-3.5 transition-transform ${filtrosAbertos ? "rotate-180" : ""}`} />
            </button>

            {filtrosAbertos && (
              <div className="rounded-2xl bg-fundo-neutro-900-80 border border-linha p-3.5 sm:p-4 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-wider text-texto-secundario-2">
                      Artista
                    </label>
                    <select
                      value={filtroArtista}
                      onChange={(e) => setFiltroArtista(e.target.value)}
                      className="w-full px-3 py-2 bg-fundo-neutro-950 border border-linha rounded-lg text-xs text-texto-principal focus:outline-none focus:border-linha-esmeralda-500"
                    >
                      <option value="">Todos</option>
                      {artistasDoSubmenu.map((nome) => (
                        <option key={nome} value={nome}>
                          {nome}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-wider text-texto-secundario-2">
                      Lançado de
                    </label>
                    <input
                      type="date"
                      value={filtroDataDe}
                      onChange={(e) => setFiltroDataDe(e.target.value)}
                      className="w-full px-3 py-2 bg-fundo-neutro-950 border border-linha rounded-lg text-xs text-texto-principal focus:outline-none focus:border-linha-esmeralda-500 [color-scheme:dark]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-wider text-texto-secundario-2">
                      Até
                    </label>
                    <input
                      type="date"
                      value={filtroDataAte}
                      onChange={(e) => setFiltroDataAte(e.target.value)}
                      className="w-full px-3 py-2 bg-fundo-neutro-950 border border-linha rounded-lg text-xs text-texto-principal focus:outline-none focus:border-linha-esmeralda-500 [color-scheme:dark]"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2.5 cursor-pointer w-fit">
                  <input
                    type="checkbox"
                    checked={filtroNaoComentado}
                    onChange={(e) => setFiltroNaoComentado(e.target.checked)}
                    className="size-4 rounded accent-emerald-500"
                  />
                  <span className="text-xs font-bold text-texto-secundario-3">
                    Só tópicos que eu ainda não comentei
                  </span>
                </label>

                {filtrosAtivos && (
                  <button
                    type="button"
                    onClick={() => {
                      setFiltroArtista("");
                      setFiltroDataDe("");
                      setFiltroDataAte("");
                      setFiltroNaoComentado(false);
                    }}
                    className="text-[11px] font-bold text-texto-secundario-2 hover:text-texto-principal"
                  >
                    Limpar filtros
                  </button>
                )}
              </div>
            )}
          </div>

          {/* FILTRO DE TAG (só no submenu Vídeos) */}
          {activeSubmenu === "videos" && videoTags.length > 1 && (
            <div
              ref={tagsScroll.ref}
              className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide cursor-grab active:cursor-grabbing select-none"
            >
              <StickyScrollArrowLeft show={tagsScroll.canScrollLeft} onClick={() => tagsScroll.scrollByAmount(-1)} />
              <StickyScrollArrowRight show={tagsScroll.canScrollRight} onClick={() => tagsScroll.scrollByAmount(1)} />
              {videoTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveVideoTag(tag)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-black uppercase tracking-wider whitespace-nowrap transition-all shrink-0 border ${
                    activeVideoTag === tag
                      ? "bg-fundo-esmeralda-500 text-black border-linha-esmeralda-400"
                      : "bg-superficie-1 text-texto-secundario-4 border-linha hover:text-texto-principal hover:border-linha-4"
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          )}

          {/* GRID DE TÓPICOS COMPACTO E RESPONSIVO */}
          {loading ? (
            <div className="p-8 sm:p-12 text-center text-xs text-texto-secundario-4 bg-fundo-neutro-900-60 rounded-2xl sm:rounded-3xl border border-linha">
              Carregando tópicos da comunidade...
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="p-8 sm:p-12 text-center text-xs text-texto-secundario-2 bg-fundo-neutro-900-60 rounded-2xl sm:rounded-3xl border border-linha">
              Nenhum tópico encontrado para esta categoria.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-4">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => setSelectedTopic(item)}
                  className="bg-fundo-neutro-900-80 border border-linha rounded-xl sm:rounded-2xl p-2 sm:p-3 space-y-2 hover:border-linha-esmeralda-500-50 hover:bg-fundo-neutro-800-80 transition duration-300 group cursor-pointer shadow-lg flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    {/* THUMBNAIL / CAPA REDUZIDA */}
                    <div className="aspect-square w-full max-h-36 sm:max-h-44 rounded-lg sm:rounded-xl overflow-hidden bg-fundo-neutro-950 relative border border-linha-2 group-hover:border-linha-esmeralda-500-30 transition">
                      <TopicThumbImg
                        cover={item.cover}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                      />

                      {/* Botão de Play de Vídeo Acessível e Moderno — leva
                          pra página do tópico (mesmo clique do card), nunca
                          mais abre o player em popup separado. */}
                      {(activeSubmenu === "videos") && (
                        <button
                          type="button"
                          aria-label={`Reproduzir vídeo ${item.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTopic(item);
                          }}
                          className="absolute inset-0 m-auto size-12 rounded-full bg-fundo-vermelho-600-90 hover:bg-fundo-vermelho-500 text-texto-sobre-midia flex items-center justify-center shadow-xl shadow-fundo-vermelho-600-40 opacity-90 sm:opacity-0 group-hover:opacity-100 transition duration-300 scale-90 group-hover:scale-100 border border-linha-4"
                        >
                          <Play className="size-6 ml-0.5 fill-white" />
                        </button>
                      )}

                      {activeSubmenu === "videos" && (
                        <div className="absolute top-2 right-2 sm:top-3 sm:right-3 pointer-events-none">
                          <ScoreBadge
                            score={getItemScore(item)}
                            variant="likes"
                            className="!px-2 !py-0.5 sm:!px-3 sm:!py-1 !text-[10px] sm:!text-xs"
                          />
                        </div>
                      )}

                      {item.telegramTopicId && commentedTopicIds.has(item.telegramTopicId) && (
                        <div
                          className="absolute top-2 left-2 sm:top-3 sm:left-3 pointer-events-none size-5 sm:size-6 rounded-full bg-fundo-esmeralda-500 border border-linha-esmeralda-300-50 shadow-lg grid place-items-center"
                          title="Você comentou este tópico"
                        >
                          <Check className="size-3 sm:size-3.5 text-black" strokeWidth={3} aria-hidden="true" />
                        </div>
                      )}

                    </div>

                    {/* METADADOS */}
                    <div>
                      <h3 className="font-bold text-xs sm:text-sm text-texto-principal line-clamp-1 group-hover:text-texto-esmeralda-400 transition">
                        {item.title}
                      </h3>
                      <p className="text-[10px] sm:text-xs text-texto-secundario-4 line-clamp-1 mt-0.5">
                        {item.displayArtists || item.artist}
                      </p>
                      {premioDoTopico(item) && (
                        <div className="mt-1.5">
                          <AwardBadge {...premioDoTopico(item)!} className="!px-2 !py-0.5" />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* RODAPÉ DO TÓPICO */}
                  <div className="pt-2 sm:pt-3 border-t border-linha-2 flex items-center justify-between text-[10px] sm:text-[11px] text-texto-secundario-4">
                    <span className="flex items-center gap-1 text-texto-esmeralda-400 font-bold uppercase tracking-wider">
                      <MessageSquare className="size-3" />
                      Acessar
                    </span>
                    {item.releaseDate && (
                      <span className="hidden sm:inline">{item.releaseDate}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CAPA DO ÁLBUM EM TELA CHEIA */}
      {coverExpanded && selectedTopic && (
        <div
          onClick={() => setCoverExpanded(false)}
          className="fixed inset-0 z-[100] bg-veu-90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
        >
          <button
            type="button"
            onClick={() => setCoverExpanded(false)}
            className="absolute right-4 sm:right-6 size-10 rounded-full bg-superficie-2 hover:bg-superficie-4 text-texto-principal grid place-items-center transition"
            style={{ top: "calc(env(safe-area-inset-top) + 16px)" }}
            aria-label="Fechar"
          >
            <X className="size-5" />
          </button>
          <img
            src={driveRawImg(selectedTopic.cover) || driveImg(selectedTopic.cover, 1600) || "/placeholder.png"}
            alt={selectedTopic.title}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-full rounded-2xl shadow-2xl object-contain"
          />
        </div>
      )}

    </div>
  );
};
