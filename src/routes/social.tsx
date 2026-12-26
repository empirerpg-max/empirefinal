import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useRef, useMemo, lazy, Suspense } from "react";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { useBeta } from "@/hooks/useBeta";
import { EsqueletoTela } from "@/components/Casca/EsqueletoTela";
import { ScrollRow } from "@/components/ScrollRow";
import { classePilula, IndicadorPilula, RotuloPilula } from "@/components/Casca/FileiraSecao";
import { useCarimboCriar } from "@/hooks/useCarimboCriar";
import {
  Instagram,
  Twitter,
  Video,
  Plus,
  Heart,
  MessageCircle,
  Share2,
  X,
  Image as ImageIcon,
  Send,
  MoreVertical,
  Newspaper,
  UserCircle,
  ChevronRight,
  ChevronLeft,
  Grid3x3,
  Play,
  Music2,
  Repeat2,
  Film,
  Tag,
  Rss,
  Users,
  Settings2,
  Loader2,
  Edit,
  Trash2,
  EyeOff,
  Eye,
  Shuffle,
  Disc,
  Music,
  Pause,
  Volume2,
  VolumeX,
  Search,
  Tv,
} from "lucide-react";
import { api, resolveImg, isDirectImageUrl, driveVideo } from "@/lib/api";
import { useImageCrop } from "@/hooks/use-image-crop";
import { SmartImg } from "@/components/SmartImg";
import { extractDriveFileId, extractYouTubeId, loadYouTubeIframeApi } from "@/components/EmpirePlay/MusicPlayer";
import { useTelegramUser, haptic } from "@/lib/telegram";
import { getStoredLogin } from "@/components/LoginScreen";
import { renderRichText } from "@/lib/richText";
import { RichTextToolbar } from "@/components/EmpirePlay/RichTextToolbar";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { useDragScroll } from "@/hooks/useDragScroll";
import { StickyScrollArrowLeft, StickyScrollArrowRight } from "@/components/StickyScrollArrows";
import { SocialPostComposer } from "@/components/Social/SocialPostComposer";
import { PostMedia, PostCarousel, PostAudioBadge, StoryMusicCard } from "@/components/Social/MidiaSocial";
import { perfisPublicos as perfisPublicosDe, interagirComoOpcoes as interagirComoOpcoesDe, escolherInteragirComo, interagirComoSalvo } from "@/lib/social/interagirComo";
import { TikTokViewer } from "@/components/Social/TikTokViewer";
import { StoriesViewer } from "@/components/Social/StoriesViewer";
import type { Post, PostAudio, PostMaterial } from "@/lib/social/tipos";
import { CHAVE_RASCUNHO_COMPARTILHAR } from "@/components/Compartilhar/FolhaCompartilhar";

// Alternativa ao upload: colar direto o link de uma imagem já hospedada em
// outro lugar (.png/.jpg/.jpeg/.webp). Só aplica se o link for válido —
// links do Drive continuam exigindo upload (precisam passar pelo proxy
// autenticado, ver resolveImg em @/lib/api).
function PasteImageLinkInput({
  onApply,
  className,
}: {
  onApply: (url: string) => void;
  className?: string;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);

  function commit() {
    const trimmed = value.trim();
    if (!trimmed) {
      setError(false);
      return;
    }
    if (isDirectImageUrl(trimmed)) {
      onApply(trimmed);
      setError(false);
    } else {
      setError(true);
    }
  }

  return (
    <div className="space-y-1">
      <input
        type="url"
        inputMode="url"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          if (error) setError(false);
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          }
        }}
        placeholder="ou cole o link da imagem (.png/.jpg)"
        className={className}
      />
      {error && (
        <p className="text-[10px] font-bold text-texto-vermelho-400">
          O link precisa terminar em .png, .jpg ou .jpeg (e não pode ser um link do Drive).
        </p>
      )}
    </div>
  );
}

// Proporção padrão de story (retangular em pé, igual Instagram/TikTok).
const STORY_ASPECT = 9 / 16;

// Recorta a imagem escolhida pro centro, na proporção de story — a pessoa
// escolhe qualquer foto e o app ajusta o enquadramento sozinho pro formato
// vertical padrão, em vez de subir a imagem crua (que podia sair cortada
// ou esticada errado dependendo da proporção original).
function cropImageToStoryRatio(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const srcRatio = img.width / img.height;
      let sx = 0, sy = 0, sw = img.width, sh = img.height;
      if (srcRatio > STORY_ASPECT) {
        sw = img.height * STORY_ASPECT;
        sx = (img.width - sw) / 2;
      } else {
        sh = img.width / STORY_ASPECT;
        sy = (img.height - sh) / 2;
      }
      const targetH = Math.min(1920, sh);
      const canvas = document.createElement("canvas");
      canvas.height = targetH;
      canvas.width = targetH * STORY_ASPECT;
      const ctx = canvas.getContext("2d");
      if (!ctx) { reject(new Error("Canvas indisponível.")); return; }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => (blob ? resolve(new File([blob], file.name, { type: "image/jpeg" })) : reject(new Error("Falha ao recortar a imagem."))),
        "image/jpeg",
        0.9,
      );
    };
    img.onerror = () => reject(new Error("Não deu pra ler essa imagem."));
    img.src = URL.createObjectURL(file);
  });
}

// Vídeo de post/story sobe pro Drive via multipart/form-data (uploadToDrive
// abaixo, endpoint uploadDriveController) — sem upload em partes/streaming,
// tem um teto real de tamanho: o corpo da requisição tem limite da própria
// Cloudflare, e o Worker ainda monta o arquivo inteiro em base64 na memória
// antes de mandar pro Drive. Vídeo de celular em boa qualidade estoura isso
// fácil — a requisição cai no meio sem erro nenhum pro usuário ver, só
// "trava" ou "quebra" sem explicação (foi exatamente o que a Emma viu
// tentando postar Story). Essas duas checagens (duração e tamanho) travam
// ANTES de tentar o upload, com uma mensagem que explica o que fazer, em
// vez de deixar a pessoa descobrir sozinha que o vídeo é grande demais.
// Teto real não é duração, é tamanho de corpo de requisição — subimos pra
// 95MB (abaixo do limite de 100MB de corpo de requisição do Cloudflare
// Workers, com folga pro overhead do multipart) e 3min de duração (TikTok
// de verdade permite até 10min, mas nosso teto de tamanho não sustenta
// vídeo tão longo em boa qualidade — 3min já cobre o uso real do app).
const MAX_VIDEO_DURATION_SEC = 180;
const MAX_VIDEO_SIZE_MB = 95;

function getVideoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      const duration = video.duration;
      URL.revokeObjectURL(video.src);
      Number.isFinite(duration) ? resolve(duration) : reject(new Error("Duração inválida."));
    };
    video.onerror = () => {
      URL.revokeObjectURL(video.src);
      reject(new Error("Não deu pra ler esse vídeo."));
    };
    video.src = URL.createObjectURL(file);
  });
}

// Validação antes do upload — devolve uma mensagem de erro (pra mostrar
// num toast) ou null se o vídeo está dentro do limite.
async function validarVideoAntesDeEnviar(file: File): Promise<string | null> {
  const tamanhoMB = file.size / (1024 * 1024);
  if (tamanhoMB > MAX_VIDEO_SIZE_MB) {
    return `Esse vídeo tem ${tamanhoMB.toFixed(0)}MB — o máximo é ${MAX_VIDEO_SIZE_MB}MB. Grave em qualidade menor ou corte um trecho mais curto.`;
  }
  try {
    const duracao = await getVideoDuration(file);
    if (duracao > MAX_VIDEO_DURATION_SEC) {
      return `Esse vídeo tem ${Math.round(duracao)}s — o máximo é ${MAX_VIDEO_DURATION_SEC}s. Corte um trecho mais curto antes de enviar.`;
    }
  } catch {
    // Não deu pra ler a duração (formato incomum) — deixa passar, o
    // tamanho em MB já é uma rede de segurança razoável sozinha.
  }
  return null;
}

function formatCount(n: number | undefined): string {
  const v = Number(n || 0);
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(v >= 10_000_000 ? 0 : 1).replace(/\.0$/, "") + "M";
  if (v >= 1_000) return (v / 1_000).toFixed(v >= 10_000 ? 0 : 1).replace(/\.0$/, "") + "K";
  return String(v);
}

// "Videos" e "Perfis" são abas só da tela nova (Beta: `?aba=` sobrevive ao voltar da página de perfil); a tela antiga as ignora.
const ABAS_SOCIAL = ["Feed", "Midia", "Industry", "News", "Settings", "Videos", "Perfis"] as const;
type AbaSocial = (typeof ABAS_SOCIAL)[number];

export const Route = createFileRoute("/social")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { postId?: string; artist?: string; novo?: 1; aba?: AbaSocial } => ({
    postId: s.postId ? String(s.postId) : undefined,
    artist: s.artist ? String(s.artist) : undefined,
    // Atalhos do "Criar" da casca: novo=1 abre o composer; aba escolhe a aba inicial.
    // Número (não "1"): o router grava string numérica como "%221%22" na URL.
    novo: s.novo === "1" || s.novo === 1 ? 1 : undefined,
    aba: (ABAS_SOCIAL as readonly unknown[]).includes(s.aba) ? (s.aba as AbaSocial) : undefined,
  }),
  component: SocialRoute,
});

type SocialProfile = {
  artista: string;
  rede: string;
  handle: string;
  bio: string;
  avatar_url?: string;
  avatar?: string;
  foto?: string;
  telegramId?: string;
  seguidores?: number;
  seguindo?: number;
};

type News = {
  id: string;
  titulo: string;
  conteudo: string;
  imagem: string;
  autor: string;
  data: string;
  telegramId?: string;
  // Quando a notícia veio de uma ação de turnê (ver tourController.ts,
  // realizarAcaoDiaController): "comentar" nela deve levar direto pra tela
  // de comentários daquela turnê, não abrir o comentário genérico de News.
  origemTipo?: string;
  origemId?: string;
  origemShow?: string;
};

// Beta: a tela nova (SocialBeta, carregada sob demanda); a News foi para a Imprensa (/acervo).
// Versão anterior: a tela de sempre, sem nenhuma mudança.
const SocialBeta = lazy(() => import("@/components/Social/beta/SocialBeta").then((m) => ({ default: m.SocialBeta })));

function SocialRoute() {
  const beta = useBeta().estado.versao === "beta";
  const search = Route.useSearch();
  if (!beta) return <SocialPage />;
  return (
    <Suspense fallback={<EsqueletoTela forma="lista" />}>
      <SocialBeta search={search} />
    </Suspense>
  );
}

function SocialPage({ embutida }: { embutida?: "Midia" | "Industry" | "News" | "Feed" } = {}) {
  const betaSocial = useBeta().estado.versao === "beta";
  const { postId, artist: artistParam, novo, aba: abaDaUrlBruta } = Route.useSearch();
  const aba = abaDaUrlBruta === "Videos" || abaDaUrlBruta === "Perfis" ? undefined : abaDaUrlBruta;
  // postId/artist (links antigos) têm prioridade sobre os atalhos do "Criar".
  const atalhoValido = !postId && !artistParam;
  const socialTabsScroll = useDragScroll<HTMLDivElement>();
  const interagirComoScroll = useDragScroll<HTMLDivElement>();
  const storiesScroll = useDragScroll<HTMLDivElement>();
  const sigaTambemScroll = useDragScroll<HTMLDivElement>();
  const [posts, setPosts] = useState<Post[]>([]);
  // Posts buscados pelo que SÃO (Stories das últimas 24h, posts do artista aberto, post do
  // link direto), fora da paginação do feed: não entram no feed, só nas telas que os pedem.
  const [extras, setExtras] = useState<Post[]>([]);
  const todosPosts = useMemo(() => {
    const ids = new Set(posts.map((p) => p.id));
    return [...posts, ...extras.filter((p) => !ids.has(p.id))];
  }, [posts, extras]);
  const [versaoPosts, setVersaoPosts] = useState(0); // sobe a cada recarga do feed: refaz a busca do perfil aberto
  const idsBuscadosRef = useRef<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  // Feed de 20 em 20 (R7), na ordem por data; `proximoCursor` null = acabou. `geracaoPosts`
  // descarta a resposta de uma página que chegou depois de um recarregamento.
  const POSTS_POR_PAGINA = 20;
  const [proximoCursor, setProximoCursor] = useState<string | null>(null);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [fimDaLista, setFimDaLista] = useState<HTMLDivElement | null>(null);
  const geracaoPosts = useRef(0);
  const carregandoMaisRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  // Formulário real de post — extraído pra <SocialPostComposer> (ver
  // src/components/Social/SocialPostComposer.tsx), reutilizado também pelo
  // pre-save (missões de post social) pra não duplicar o form. Só o post em
  // edição (campos mínimos) e o tipo/subtipo inicial continuam aqui, pra
  // alimentar os defaults do composer ao reabrir pra editar.
  const [editingPost, setEditingPost] = useState<any | null>(null);
  const [composerInitialType, setComposerInitialType] = useState<"Instagram" | "Twitter" | "TikTok" | null>(null);
  const [composerInitialIgMode, setComposerInitialIgMode] = useState<"Feed" | "Story">("Feed");
  const [composerInitialBlackoutAutor, setComposerInitialBlackoutAutor] = useState<string | undefined>(undefined);
  const [myArtists, setMyArtists] = useState<any[]>([]);
  const [selectedArtist, setSelectedArtist] = useState("");
  const [viewMode, setViewMode] = useState<"Feed" | "Settings" | "News" | "Industry" | "Midia">(
    embutida || (atalhoValido && aba) || "Feed",
  );
  // loadContext terminou (sabemos se o jogador tem perfil para postar).
  const [contexto, setContexto] = useState<"carregando" | "ok" | "falhou">("carregando");
  const { carimbo: carimboCriar, voltouAntes } = useCarimboCriar();
  const [profiles, setProfiles] = useState<SocialProfile[]>([]);
  const [allArtists, setAllArtists] = useState<any[]>([]);
  const [selectedIndustryArtist, setSelectedIndustryArtist] = useState<any | null>(null);
  const [industryViewTab, setIndustryViewTab] = useState<"Instagram" | "Twitter" | "TikTok" | null>(null);
  // Perfil do artista: os posts dele vêm por `autor=` (não dá para depender da 1ª página do feed).
  const nomeArtistaAberto: string | undefined = selectedIndustryArtist?.nome;
  useEffect(() => {
    if (!nomeArtistaAberto || !industryViewTab) return;
    let cancelado = false;
    (async () => {
      let cursor: string | undefined;
      for (let pagina = 0; pagina < 5; pagina++) {
        const data = await (api as any)
          .listarPostsSocial({ autor: nomeArtistaAberto, rede: industryViewTab, ordem: "data", limite: 100, cursor })
          .catch((err: unknown) => {
            console.error("Erro ao carregar posts do artista:", err);
            return null;
          });
        if (cancelado || !Array.isArray(data?.itens)) return;
        setExtras((prev) => {
          // 1ª página: descarta o que já tinha deste artista/rede (um post excluído some)
          const base = pagina === 0 ? prev.filter((p) => !(p.autor === nomeArtistaAberto && p.tipo === industryViewTab && p.subtipo !== "Story")) : prev;
          const novos = new Map(base.map((p) => [p.id, p]));
          for (const p of data.itens as Post[]) novos.set(p.id, p);
          return [...novos.values()];
        });
        if (!data.proximoCursor) return;
        cursor = data.proximoCursor;
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [nomeArtistaAberto, industryViewTab, versaoPosts]);
  const [news, setNews] = useState<News[]>([]);
  const [isNewsModalOpen, setIsNewsModalOpen] = useState(false);
  const [editingNews, setEditingNews] = useState<News | null>(null);

  // Perfis de uso compartilhado (SOCIAL_PERFIS com telegram_id = "Todos") —
  // qualquer jogador pode postar/comentar/interagir em nome deles, além dos
  // próprios artistas. Um por "artista" (dedupe, já que a mesma linha se
  // repete por rede/Instagram-Twitter-TikTok). Só entra pra QUEM PODE
  // POSTAR COMO (seletor "Interagir como") — a aba de gerenciar handle/bio
  // de rede social continua restrita aos artistas de verdade do jogador.
  const perfisPublicos = useMemo(() => perfisPublicosDe(profiles), [profiles]);

  // myArtists (donos de verdade) + perfis públicos, sem duplicar quem já
  // aparece nos dois (ex: um perfil "Todos" com o mesmo nome de um artista
  // que o jogador também possui). A lista é a mesma da tela do Beta
  // (src/lib/social/interagirComo.ts).
  const interagirComoOpcoes = useMemo(() => interagirComoOpcoesDe(myArtists, profiles), [myArtists, profiles]);
  // Embutida no Beta: "Interagindo como" é o escolhido na tela nova (salvo no aparelho), não o primeiro artista.
  useEffect(() => {
    if (!embutida) return;
    const escolhido = escolherInteragirComo(interagirComoOpcoes as any[], interagirComoSalvo());
    if (escolhido) {
      setActiveArtist(escolhido);
      setSelectedArtist(escolhido.nome);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embutida, interagirComoOpcoes]);

  // News form
  const [newsTitle, setNewsTitle] = useState("");
  const [newsContent, setNewsContent] = useState("");
  const [newsImage, setNewsImage] = useState("");
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [editingProfileInfo, setEditingProfileInfo] = useState<{ artista: string; rede: string } | null>(null);
  const [profileHandle, setProfileHandle] = useState("");
  const [profileAvatar, setProfileAvatar] = useState("");
  const [profileBio, setProfileBio] = useState("");
  const [activeArtist, setActiveArtist] = useState<any | null>(null);
  const [isCommentModalOpen, setIsCommentModalOpen] = useState(false);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  // Clicar na FOTO de um post mostra ela inteira (sem corte), em vez de
  // abrir a caixinha de comentário — o card em volta continua abrindo
  // comentário ao clicar em qualquer outro lugar.
  const [zoomedImageUrl, setZoomedImageUrl] = useState<string | null>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [editingCommentRow, setEditingCommentRow] = useState<number | null>(null);
  const [editCommentText, setEditCommentText] = useState("");
  const [savingCommentEdit, setSavingCommentEdit] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [profileFollowers, setProfileFollowers] = useState("0");
  const [profileFollowing, setProfileFollowing] = useState("0");
  const [selectedNews, setSelectedNews] = useState<News | null>(null);
  const [followingSet, setFollowingSet] = useState<Set<string>>(new Set());
  const [likedPulse, setLikedPulse] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingNews, setUploadingNews] = useState(false);
  const { cropModal: avatarCropModal, cropImage: cropAvatar } = useImageCrop({
    targetW: 400,
    targetH: 400,
    shape: "circle",
    title: "Editar foto de perfil",
  });
  const { cropModal: newsCropModal, cropImage: cropNewsImage } = useImageCrop({
    targetW: 1200,
    targetH: 675,
    shape: "square",
    title: "Editar capa da notícia",
  });
  // Feed do Social (Instagram/TikTok) sempre exibe a mídia em quadrado
  // (ver o card de post em aspect-square) — o corte tem que bater com isso,
  // não com a caixa de prévia 16:9 do próprio formulário de criação.
  const { cropModal: postMediaCropModal, cropImage: cropPostMedia } = useImageCrop({
    targetW: 1080,
    targetH: 1080,
    shape: "square",
    title: "Editar imagem do post",
  });
  const { cropModal: extraPhotoCropModal, cropImage: cropExtraPhoto } = useImageCrop({
    targetW: 1080,
    targetH: 1080,
    shape: "square",
    title: "Editar foto",
  });
  const { user, ready } = useTelegramUser();
  const navigate = useNavigate();
  // "empire_tg_id" nunca é gravado em lugar nenhum do app — quem entrou pela
  // tela de usuário/senha só tem o ID real dentro do login salvo por
  // getStoredLogin(), não nessa chave morta.
  const myTgId = getStoredLogin()?.id || user?.id || "";

  type SocialFolderType = "socialPosts" | "socialStories" | "socialAvatars" | "socialNews";

  async function uploadToDrive(file: File, folderType: SocialFolderType): Promise<string | null> {
    const isVideo = file.type.startsWith("video/");
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("fileName", file.name);
      formData.append("folderType", folderType);
      const res = await fetch("/api/gestao/upload", { method: "POST", body: formData });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data?.data?.fileUrl) return data.data.fileUrl as string;
      console.error("Erro no upload:", data?.error || res.status);
      // Mostra o motivo real que o backend devolveu, quando tem um — sem
      // isso, qualquer falha (vídeo grande demais, Drive fora do ar, rede
      // ruim) virava a mesma mensagem genérica, obrigando a pessoa a
      // adivinhar o que fazer.
      toast.error(data?.error || "Não deu pra enviar o arquivo. Tenta de novo.");
    } catch (err) {
      console.error("Erro no upload:", err);
      toast.error(
        isVideo
          ? "A conexão caiu no meio do envio do vídeo. Tenta com uma rede mais estável ou um vídeo mais leve."
          : "Não deu pra enviar o arquivo. Tenta de novo ou cola o link direto.",
      );
    }
    return null;
  }

  useEffect(() => {
    loadPosts();
    loadNews();
  }, []);

  useEffect(() => {
    if (ready) loadContext();
  }, [ready, user]);

  useEffect(() => {
    if (!postId || loading) return;
    const found = todosPosts.find((p) => p.id === postId);
    if (found) {
      setSelectedPost(found);
      loadComments(found.id);
      setIsCommentModalOpen(true);
      return;
    }
    // Não achou nos posts — pode ser uma News (deep-link vindo do card
    // unificado de "Últimas Publicações" na home, que mistura os dois).
    const foundNews = news.find((n) => n.id === postId);
    if (foundNews) {
      handleComentarNews(foundNews);
      return;
    }
    // Nem no feed carregado nem em News: o post pode estar além da 1ª página — busca por id (1 vez).
    if (idsBuscadosRef.current.has(postId)) return;
    idsBuscadosRef.current.add(postId);
    (api as any)
      .listarPostsSocial({ id: postId })
      .then((data: any) => {
        const achado: Post | undefined = Array.isArray(data?.itens) ? data.itens[0] : undefined;
        if (!achado) return;
        setExtras((prev) => (prev.some((p) => p.id === achado.id) ? prev : [...prev, achado]));
        setSelectedPost(achado);
        loadComments(achado.id);
        setIsCommentModalOpen(true);
      })
      .catch((err: unknown) => console.error("Erro ao buscar o post do link:", err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId, loading, news]);

  // Deep-link "/social?artist=Nome" (usado pelo mega perfil do artista) —
  // já abre direto na aba Perfis (Industry), no artista certo.
  useEffect(() => {
    if (!artistParam || allArtists.length === 0) return;
    const norm = artistParam.trim().toLowerCase();
    const found = allArtists.find((a) => (a.nome || "").trim().toLowerCase() === norm);
    if (found) {
      setViewMode("Industry");
      setSelectedIndustryArtist(found);
      setIndustryViewTab(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [artistParam, allArtists]);

  // "?aba=" mudando com a página já aberta (ex.: "Criar › Notícia" estando
  // no Social) ou o mesmo item do Criar tocado de novo (carimbo novo): o
  // valor inicial vem do useState; aqui só as trocas depois.
  const abaAnterior = useRef({ aba, carimboCriar });
  useEffect(() => {
    const antes = abaAnterior.current;
    if (antes.aba === aba && antes.carimboCriar === carimboCriar) return;
    abaAnterior.current = { aba, carimboCriar };
    if (atalhoValido && (aba || antes.aba !== aba)) setViewMode(aba || "Feed");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aba, carimboCriar]);

  // "?novo=1" ("Criar › Post Social"): mesmo que o botão ＋ do Social, mas só
  // com perfil para postar (artista próprio ou perfil compartilhado).
  // Uma vez por chegada (cada toque no Criar é uma chegada: carimbo novo);
  // sair do novo=1 ou voltar para uma entrada mais antiga fecha o composer.
  const novoAtendido = useRef<number | null>(null);
  const rascunhoImagem = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (novo !== 1 || !atalhoValido || voltouAntes) {
      if (novoAtendido.current !== null) {
        setIsModalOpen(false);
        rascunhoImagem.current = undefined;
      }
      novoAtendido.current = null;
      return;
    }
    if (novoAtendido.current === carimboCriar || contexto === "carregando") return;
    novoAtendido.current = carimboCriar;
    if (contexto === "falhou") return;
    if (interagirComoOpcoes.length > 0) {
      haptic.medium();
      // Beta: o composer abre sobre o Feed, mesmo vindo de outra aba (ex.: News).
      if (betaSocial) setViewMode("Feed");
      // Vindo do Compartilhar (Beta): abre o composer com a imagem do cartão (lida uma vez).
      try {
        const bruto = sessionStorage.getItem(CHAVE_RASCUNHO_COMPARTILHAR);
        sessionStorage.removeItem(CHAVE_RASCUNHO_COMPARTILHAR);
        const r = bruto ? (JSON.parse(bruto) as { url?: string; formato?: string; como?: string }) : null;
        const como = r?.como && (interagirComoOpcoes as any[]).find((o) => o.nome === r.como);
        if (como) setActiveArtist(como);
        if (r?.url) {
          rascunhoImagem.current = r.url;
          setComposerInitialType("Instagram");
          setComposerInitialIgMode(r.formato === "stories" ? "Story" : "Feed");
        }
      } catch {
        /* sem rascunho */
      }
      setIsModalOpen(true);
    } else {
      toast("Crie ou vincule um perfil no Social para postar.");
      setViewMode("Feed");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [novo, atalhoValido, contexto, interagirComoOpcoes.length, carimboCriar, voltouAntes]);

  // Fallback de seleção inicial pra quem não tem artista próprio nenhum,
  // mas tem ao menos um perfil público ("Todos") disponível — sem isso, um
  // jogador sem artista ficava sem ninguém selecionado mesmo podendo postar
  // como um desses perfis compartilhados.
  useEffect(() => {
    if (activeArtist || myArtists.length > 0 || perfisPublicos.length === 0) return;
    // Forma de função: o Compartilhar pode ter escolhido um perfil neste mesmo commit.
    setActiveArtist((a: any) => a ?? perfisPublicos[0]);
    setSelectedArtist((s) => s || perfisPublicos[0].nome);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perfisPublicos, myArtists, activeArtist]);

  async function loadContext() {
    try {
      const tgId = user?.id || "";
      const arts = await api.meusArtistas(tgId);
      setMyArtists(arts);

      const allArts = await api.listarTodos();
      setAllArtists(allArts);

      if (arts.length > 0 && !activeArtist) {
        setActiveArtist((a: any) => a ?? arts[0]);
        setSelectedArtist((s) => s || arts[0].nome);
      }

      const profs = await (api as any).listarPerfisSocial();
      setProfiles(profs);
      setContexto("ok");
    } catch (err) {
      // Sem contexto não dá pra saber se tem perfil: o atalho novo=1 não
      // mostra o aviso de "sem perfil" (seria falso).
      console.error("Erro ao carregar contexto do Social:", err);
      setContexto("falhou");
    }
  }

  // Stories das últimas 24h vêm à parte: com a paginação, a página 1 do feed pode não alcançá-los.
  async function loadStories() {
    try {
      const data = await (api as any).listarPostsSocial({
        rede: "Instagram",
        subtipo: "Story",
        desde: Date.now() - 24 * 60 * 60 * 1000,
        ordem: "data",
        limite: 100,
      });
      if (!Array.isArray(data?.itens)) return;
      // troca os Stories (um excluído some); os demais extras ficam
      setExtras((prev) => [...prev.filter((p) => p.subtipo !== "Story"), ...(data.itens as Post[])]);
    } catch (err) {
      console.error("Erro ao carregar Stories:", err);
    }
  }

  // Aplica a mesma mudança (curtida, comentário) ao post esteja ele no feed ou nos extras.
  function atualizarPostEmTodos(fn: (p: Post) => Post) {
    setPosts((prev) => prev.map(fn));
    setExtras((prev) => prev.map(fn));
  }

  async function loadPosts() {
    const geracao = ++geracaoPosts.current;
    setLoading(true);
    try {
      const data = await (api as any).listarPostsSocial({ limite: POSTS_POR_PAGINA, ordem: "data" });
      if (geracao !== geracaoPosts.current) return;
      if (Array.isArray(data?.itens)) {
        setPosts(data.itens);
        setProximoCursor(data.proximoCursor ?? null);
        setVersaoPosts((v) => v + 1);
      }
      loadStories();
    } catch (err) {
      console.error("Erro ao carregar posts:", err);
    } finally {
      if (geracao === geracaoPosts.current) setLoading(false);
    }
  }

  // Próxima página ao chegar perto do fim da lista; nunca repete post (junta por id).
  async function loadMaisPosts() {
    if (!proximoCursor || carregandoMaisRef.current) return;
    carregandoMaisRef.current = true;
    setCarregandoMais(true);
    const geracao = geracaoPosts.current;
    try {
      const data = await (api as any).listarPostsSocial({ limite: POSTS_POR_PAGINA, ordem: "data", cursor: proximoCursor });
      if (geracao !== geracaoPosts.current) return;
      if (Array.isArray(data?.itens)) {
        setPosts((prev) => {
          const ids = new Set(prev.map((p) => p.id));
          return [...prev, ...data.itens.filter((p: Post) => !ids.has(p.id))];
        });
        setProximoCursor(data.proximoCursor ?? null);
      }
    } catch (err) {
      console.error("Erro ao carregar mais posts:", err);
    } finally {
      carregandoMaisRef.current = false;
      setCarregandoMais(false);
    }
  }

  useEffect(() => {
    if (!fimDaLista || !proximoCursor) return;
    const obs = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) loadMaisPosts();
      },
      { rootMargin: "0px 0px 600px 0px" },
    );
    obs.observe(fimDaLista);
    return () => obs.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fimDaLista, proximoCursor, posts.length]);

  async function loadNews() {
    try {
      const data = await (api as any).listarNewsSocial();
      if (Array.isArray(data)) setNews(data);
    } catch (err) {
      console.error("Erro ao carregar news:", err);
    }
  }

  async function loadComments(postId: string) {
    const data = await (api as any).listarComentariosSocial(postId);
    setComments(data);
  }

  function startEditComment(c: any) {
    haptic.selection();
    setEditingCommentRow(c.rowIndex);
    setEditCommentText(c.texto);
  }

  function cancelEditComment() {
    setEditingCommentRow(null);
    setEditCommentText("");
  }

  async function saveEditComment() {
    if (!editingCommentRow || !editCommentText.trim() || !selectedPost) return;
    setSavingCommentEdit(true);
    const tgId = user?.id || "";
    const res = await (api as any).editarComentarioSocial(editingCommentRow, editCommentText.trim(), tgId);
    setSavingCommentEdit(false);
    if (res?.ok) {
      haptic.success();
      setEditingCommentRow(null);
      setEditCommentText("");
      loadComments(selectedPost.id);
    }
  }

  async function handleLike(postId: string) {
    haptic.light();
    setLikedPulse(postId);
    window.setTimeout(() => setLikedPulse((cur) => (cur === postId ? null : cur)), 350);
    // Nome de quem curtiu (vai na notificação do dono do post): mesmo
    // critério do comentário — handle do meu artista na rede do post, ou o
    // nome do artista se não houver perfil configurado nessa rede.
    const norm = (s: string) => (s || "").trim().toLowerCase();
    const postAlvo = todosPosts.find((p) => p.id === postId);
    const perfilNaRede = activeArtist
      ? profiles.find(
          (p) => norm(p.artista) === norm(activeArtist.nome) && norm(p.rede) === norm(postAlvo?.tipo || ""),
        )
      : undefined;
    const autorCurtida = perfilNaRede?.handle || activeArtist?.nome || user?.name || "";
    const res = await (api as any).curtirPostSocial(postId, myTgId, autorCurtida);
    if (res.ok) {
      atualizarPostEmTodos((p) =>
          p.id === postId
            ? {
                ...p,
                analytics: {
                  ...p.analytics,
                  likes: res.likes,
                  likedBy: p.analytics.likedBy?.includes(myTgId)
                    ? p.analytics.likedBy
                    : [...(p.analytics.likedBy || []), myTgId],
                },
              }
            : p,
      );
    }
  }

  async function handleAddComment() {
    if (!selectedPost || !newComment.trim() || !activeArtist || submitting) return;
    setSubmitting(true);
    try {
      // Autor do comentário segue o perfil configurado do meu artista NA REDE
      // da publicação (ex: handle do Instagram, se o post é do Instagram) —
      // não o nome global do artista. Só cai pro nome puro se não existir
      // perfil configurado pra essa rede.
      const norm = (s: string) => (s || "").trim().toLowerCase();
      const perfilNaRede = profiles.find(
        (p) => norm(p.artista) === norm(activeArtist.nome) && norm(p.rede) === norm(selectedPost.tipo),
      );
      const payload = {
        postId: selectedPost.id,
        autor: perfilNaRede?.handle || activeArtist.nome,
        texto: newComment,
      };
      const res = await (api as any).comentarPostSocial(payload, myTgId);
      if (res.ok) {
        haptic.success();
        setNewComment("");
        loadComments(selectedPost.id);
        atualizarPostEmTodos((p) =>
          p.id === selectedPost.id ? { ...p, analytics: { ...p.analytics, comments: p.analytics.comments + 1 } } : p,
        );
      } else {
        // Ex.: post trancado (403, "Comentários desativados neste post.").
        toast.error(res?.error || "Não deu pra enviar o comentário. Tenta de novo.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  // Comentar numa notícia de News: se ela veio de uma ação de turnê
  // (origemTipo="tour"), não abre comentário aqui — manda direto pra tela
  // de comentários da turnê original, que é a "central de notícias"
  // verdadeira daquele show. Senão, abre o mesmo modal de comentário
  // genérico usado pelos posts, com prestígio igual a qualquer comentário.
  function handleComentarNews(newsItem: News) {
    if (newsItem.origemTipo === "tour" && newsItem.origemId) {
      setSelectedNews(null);
      navigate({
        to: "/tours/$nome",
        params: { nome: newsItem.autor },
        search: { id: newsItem.origemId } as any,
        hash: newsItem.origemShow ? `show-comentar-${newsItem.origemShow}` : undefined,
      });
      return;
    }
    // Fecha o overlay da notícia antes de abrir o comentário — os dois
    // ficavam abertos ao mesmo tempo, e como o overlay de News (z-110) fica
    // por cima do modal de comentário (z-100), o comentário abria escondido
    // atrás dele: parecia que "clicar em comentar não fazia nada", e só
    // aparecia depois de fechar a notícia no X.
    setSelectedNews(null);
    setSelectedPost({
      id: newsItem.id,
      tipo: "News" as any,
      autor: newsItem.autor,
      handle: "",
      texto: newsItem.titulo,
      analytics: { likes: 0, comments: 0, shares: 0 },
      data: newsItem.data,
    });
    loadComments(newsItem.id);
    setIsCommentModalOpen(true);
  }

  async function handleSaveProfile() {
    if (!editingProfileInfo || submitting) return;
    setSubmitting(true);
    try {
      const safeSeguindo = parseInt(String(profileFollowing).replace(/\D/g, ""), 10) || 0;

      const p: any = {
        artista: editingProfileInfo.artista,
        rede: editingProfileInfo.rede,
        handle: profileHandle || "@",
        avatar_url: profileAvatar || "",
        avatar: profileAvatar || "",
        foto: profileAvatar || "",
        bio: profileBio || "",
        seguindo: safeSeguindo,
      };

      const tgId = user?.id || "";
      const res = await (api as any).salvarPerfilSocial(p, tgId);
      if (res.ok) {
        haptic.success();
        setIsProfileModalOpen(false);
        loadContext();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  }

  function openEditPost(post: any) {
    haptic.selection();
    setEditingPost(post);
    setComposerInitialType(post.tipo);
    setComposerInitialIgMode(post.subtipo === "Story" ? "Story" : "Feed");
    // Se o nome no post não bate com nenhum dos seus artistas nem com um
    // perfil público, ele foi publicado em Blackout Mode — reabre já no
    // modo certo, com o nome fictício pronto pra editar (ou voltar ao
    // normal).
    const eraBlackout = !!post.autor && !interagirComoOpcoes.some((a) => a.nome === post.autor);
    setComposerInitialBlackoutAutor(eraBlackout ? post.autor : undefined);
    setIsModalOpen(true);
  }

  async function handleDeletePost(post: any) {
    haptic.selection();
    if (!confirm("Excluir este post? Não dá pra desfazer.")) return;
    const res = await api.deletarPostSocial(post.id, user?.id || "");
    if (res.ok) {
      haptic.success();
      loadPosts();
    } else {
      alert((res as any).error || res.erro || "Não deu pra excluir o post.");
    }
  }

  // Exclui um story próprio — mesmo endpoint/regra dos posts do Feed (só o
  // dono, até 24h depois de postar). Fecha o visualizador (avança pro
  // próximo story do grupo, se tiver, senão fecha tudo) antes de recarregar.
  async function handleDeleteStory(story: Post, group: { autor: string; items: Post[] }) {
    haptic.selection();
    if (!confirm("Excluir este story? Não dá pra desfazer.")) return;
    const res = await api.deletarPostSocial(story.id, user?.id || "");
    if (res.ok) {
      haptic.success();
      if (group.items.length > 1) {
        const idx = group.items.findIndex((it) => it.id === story.id);
        setViewingStoryGroup({ autor: group.autor, index: Math.max(0, idx - 1) });
      } else {
        setViewingStoryGroup(null);
      }
      loadPosts();
    } else {
      alert((res as any).error || res.erro || "Não deu pra excluir o story.");
    }
  }

  function closePostModal() {
    setIsModalOpen(false);
    setEditingPost(null);
    setComposerInitialType(null);
    setComposerInitialIgMode("Feed");
    setComposerInitialBlackoutAutor(undefined);
    rascunhoImagem.current = undefined;
  }

  // Disparado pelo <SocialPostComposer> (ver src/components/Social/
  // SocialPostComposer.tsx) depois que o post é criado/editado com sucesso
  // pelo caminho real (salvarPostSocial/editarPostSocial).
  function handlePosted(result: { id: string; payload: Record<string, unknown> }) {
    if (editingPost) {
      closePostModal();
      loadPosts();
      return;
    }
    // Insere o post localmente na hora, sem esperar o recarregamento — a
    // escrita no Sheets confirma antes de ficar visível numa leitura logo em
    // seguida, então só chamar loadPosts() podia deixar quem acabou de
    // postar sem ver o próprio post por alguns segundos ("parecia que não
    // aconteceu nada").
    const autorFinal = String(result.payload.autor || "");
    const perfil = profiles.find((pr) => pr.artista === autorFinal && pr.rede === result.payload.tipo);
    setPosts((prev) => [
      {
        id: result.id,
        tipo: result.payload.tipo as Post["tipo"],
        subtipo: result.payload.subtipo as string | undefined,
        autor: autorFinal,
        handle: perfil?.handle || "",
        avatar: perfil?.avatar_url || perfil?.avatar || perfil?.foto || activeArtist?.foto,
        texto: String(result.payload.texto || ""),
        media_url: (result.payload.media_url as string) || undefined,
        media_tipo: result.payload.media_tipo as string | undefined,
        analytics: { likes: 0, comments: 0, shares: 0 },
        data: new Date().toISOString(),
        telegram_id: user?.id || "",
        material: result.payload.material as PostMaterial | undefined,
        extra_media: result.payload.extra_media as string[] | undefined,
        audio: result.payload.audio as PostAudio | undefined,
        // Já nasce sem contador e com o aviso, antes do feed confirmar a trava.
        trancado: result.payload.npc_modo === "trancado" || undefined,
      },
      ...prev,
    ]);
    closePostModal();
    loadPosts();
  }

  function closeNewsModal() {
    setIsNewsModalOpen(false);
    setEditingNews(null);
    setNewsTitle("");
    setNewsContent("");
    setNewsImage("");
  }

  function openEditNews(item: News) {
    setEditingNews(item);
    setNewsTitle(item.titulo);
    setNewsContent(item.conteudo);
    setNewsImage(item.imagem);
    setSelectedNews(null);
    setIsNewsModalOpen(true);
  }

  async function handleDeleteNews(item: News) {
    haptic.selection();
    if (!confirm("Excluir esta matéria? Não dá pra desfazer.")) return;
    const res = await (api as any).excluirNewsSocial(item.id, user?.id || "");
    if (res.ok) {
      haptic.success();
      setSelectedNews(null);
      loadNews();
    } else {
      alert((res as any).error || res.erro || "Não deu pra excluir a matéria.");
    }
  }

  async function handleSaveNews() {
    if (!newsTitle.trim() || !newsContent.trim() || submitting) return;
    const tgId = user?.id || "";
    setSubmitting(true);
    try {
      if (editingNews) {
        const res = await (api as any).editarNewsSocial(editingNews.id, newsTitle, newsContent, newsImage, tgId);
        if (res.ok) {
          haptic.success();
          closeNewsModal();
          loadNews();
        }
        return;
      }

      if (!activeArtist) return;
      const payload = {
        titulo: newsTitle,
        conteudo: newsContent,
        imagem: newsImage,
        autor: activeArtist.nome,
      };
      const res = await (api as any).salvarNewsSocial(payload, tgId);
      if (res.ok) {
        haptic.success();
        closeNewsModal();
        loadNews();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  }

  // Resolve link do Drive (via proxy autenticado, não depende de permissão
  // pública) ou link direto de imagem colado pelo usuário — ver resolveImg
  // em @/lib/api.
  const driveImg = resolveImg;

  const networkAccent = (tipo: string) => {
    if (tipo === "Twitter") return { icon: Twitter, color: "text-[#1d9bf0]", ring: "border-[#1d9bf0]/30" };
    if (tipo === "TikTok") return { icon: Video, color: "text-[#25F4EE]", ring: "border-[#25F4EE]/30" };
    return { icon: Instagram, color: "text-[#f472b6]", ring: "border-[#f472b6]/30" };
  };

  const card = "rounded-[1.75rem] bg-superficie-1 border border-linha transition-all";

  // Fileira "Em alta agora" no topo do feed — reaproveita os posts do tipo
  // Story do Instagram que já existem (sem precisar de nenhum dado novo),
  // agrupados por autor (mais de um story do mesmo artista vira um grupo
  // navegável, não bolinhas repetidas nem só o mais recente escondendo os
  // outros) — grupo com o story mais recente primeiro.
  const STORY_TTL_MS = 24 * 60 * 60 * 1000;
  const storyGroups = useMemo(() => {
    const cutoff = Date.now() - STORY_TTL_MS;
    const byAuthor = new Map<string, Post[]>();
    for (const p of todosPosts) {
      if (p.tipo !== "Instagram" || p.subtipo !== "Story") continue;
      // Story vale só 24h — igual Instagram de verdade, some sozinho da
      // fileira depois disso (o post continua existindo na planilha, só
      // deixa de contar como destaque ativo).
      if (new Date(p.data).getTime() <= cutoff) continue;
      if (!byAuthor.has(p.autor)) byAuthor.set(p.autor, []);
      byAuthor.get(p.autor)!.push(p);
    }
    const groups = Array.from(byAuthor.entries()).map(([autor, items]) => ({
      autor,
      // Ordem de postagem (mais antigo primeiro) — igual Instagram, avança
      // pra frente no tempo enquanto a pessoa toca pra direita.
      items: items.sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime()),
    }));
    groups.sort(
      (a, b) =>
        new Date(b.items[b.items.length - 1].data).getTime() -
        new Date(a.items[a.items.length - 1].data).getTime(),
    );
    return groups;
  }, [todosPosts]);
  // IDs de story individuais já vistos — o anel da bolinha só apaga quando
  // TODOS os stories daquele autor já foram vistos. Persistido no
  // localStorage (por usuário) pra não "esquecer" que já viu ao sair e
  // voltar pro menu — antes era só estado em memória, resetava a cada
  // remount da tela.
  const seenStoriesStorageKey = `empire_seen_stories_${user?.id || "anon"}`;
  const [seenStories, setSeenStories] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(seenStoriesStorageKey);
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch {
      return new Set();
    }
  });
  // Recarrega se a chave mudar (ex: user.id só resolve depois do 1º render).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(seenStoriesStorageKey);
      if (raw) setSeenStories(new Set(JSON.parse(raw)));
    } catch {
      // ignora
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seenStoriesStorageKey]);
  useEffect(() => {
    try {
      localStorage.setItem(seenStoriesStorageKey, JSON.stringify(Array.from(seenStories)));
    } catch {
      // localStorage indisponível (modo privado etc.) — não trava a UI.
    }
  }, [seenStories, seenStoriesStorageKey]);
  // Stories só aparecem na fileira de destaques (bolinha) — nunca soltos no
  // feed principal, mesmo sendo tecnicamente um post com subtipo "Story".
  const feedPosts = useMemo(
    () => posts.filter((p) => !(p.tipo === "Instagram" && p.subtipo === "Story")),
    [posts],
  );
  const [viewingStoryGroup, setViewingStoryGroup] = useState<{ autor: string; index: number } | null>(null);
  // Player vertical 9:16 em tela cheia dos posts de vídeo do TikTok, com
  // autoplay + scroll um vídeo por vez (igual o app original) — aberto ao
  // tocar num post de vídeo do TikTok no feed. Guarda só os IDs (ordem
  // congelada no momento da abertura, pra rolar o feed por trás não
  // reordenar o que já está sendo visto) — o post de cada slide é sempre
  // lido ao vivo de `posts`, assim like/comentário atualiza na hora dentro
  // do viewer também.
  const [tiktokViewer, setTiktokViewer] = useState<{ ids: string[]; startIndex: number } | null>(null);
  // Marca o story atualmente aberto como visto — cobre tanto o primeiro
  // (aberto direto pela bolinha) quanto cada avanço via goTo.
  useEffect(() => {
    if (!viewingStoryGroup) return;
    const group = storyGroups.find((g) => g.autor === viewingStoryGroup.autor);
    const story = group?.items[Math.min(viewingStoryGroup.index, group.items.length - 1)];
    if (story) setSeenStories((prev) => (prev.has(story.id) ? prev : new Set(prev).add(story.id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewingStoryGroup]);
  // text-base (16px) — abaixo disso o Safari/iOS dá zoom automático ao
  // focar o campo, e é esse zoom que "estica"/desalinha a tela até o
  // usuário beliscar pra voltar. Nunca usar texto menor que 16px em
  // input/textarea que o usuário vai tocar pra digitar.
  const inputCls =
    "w-full bg-superficie-1 border border-linha rounded-2xl p-3.5 text-base font-medium focus:outline-none focus:border-primary/50 transition-colors placeholder:text-muted-foreground/60";

  return (
    <div className="flex-1 bg-background min-h-dvh pb-32">
      {/* Header (embutida no Beta: o cabeçalho é o da tela nova) */}
      {!embutida && <div className="pt-6 px-4 sticky top-0 bg-background/90 backdrop-blur-md z-[60] border-b border-linha-2">
        <div className="flex flex-col gap-2.5 mb-3 max-w-md mx-auto">
          <h1 className="text-2xl font-black uppercase tracking-tight flex items-center gap-2">
            Empire <span className="text-primary">Social</span>
          </h1>

          {/* Linha de tabs rolável (não grid de largura fixa) — um label
              longo como "Tá na Mídia" nunca cabia nas mesmas 5 colunas
              apertadas que "Feed"/"News" em tela estreita, e ficava cortado
              com "...". Cada tab agora tem a largura do próprio conteúdo
              (shrink-0 + padding real) e a fileira rola horizontalmente
              quando não cabe tudo — nunca trunca, em qualquer tamanho de
              tela. */}
          {betaSocial ? (
            <ScrollRow rotulo="Social" selecionado={viewMode} className="-mx-4">
              {(
                [
                  { id: "Feed", label: "Feed" },
                  { id: "Midia", label: "Tá na Mídia" },
                  { id: "Industry", label: "Perfis" },
                  { id: "News", label: "News" },
                  { id: "Settings", label: "Config" },
                ] as const
              ).map((tab, i) => (
                <div key={tab.id} data-scroll-item={tab.id} className={`shrink-0 pr-2 ${i === 0 ? "pl-4" : ""}`}>
                  <button
                    type="button"
                    aria-pressed={viewMode === tab.id}
                    onClick={() => {
                      haptic.selection();
                      setViewMode(tab.id);
                      if (tab.id === "Industry") setSelectedIndustryArtist(null);
                    }}
                    className={classePilula(viewMode === tab.id)}
                  >
                    <IndicadorPilula ativa={viewMode === tab.id} grupo="social-abas" />
                    <RotuloPilula>{tab.label}</RotuloPilula>
                  </button>
                </div>
              ))}
              <div data-scroll-item="imprensa" className="shrink-0 pr-4">
                <Link to="/acervo" className={classePilula(false)}>
                  <RotuloPilula>Imprensa</RotuloPilula>
                </Link>
              </div>
            </ScrollRow>
          ) : (
          <div className="relative">
            <StickyScrollArrowLeft show={socialTabsScroll.canScrollLeft} onClick={() => socialTabsScroll.scrollByAmount(-1)} />
            <StickyScrollArrowRight show={socialTabsScroll.canScrollRight} onClick={() => socialTabsScroll.scrollByAmount(1)} />
            <div
              ref={socialTabsScroll.ref}
              className="flex gap-1.5 overflow-x-auto scrollbar-hide bg-superficie-1 border border-linha rounded-2xl p-1 w-full cursor-grab active:cursor-grabbing select-none"
            >
              {(
                [
                  { id: "Feed", label: "Feed", icon: Rss },
                  { id: "Midia", label: "Tá na Mídia", icon: Tv },
                  { id: "Industry", label: "Perfis", icon: Users },
                  { id: "News", label: "News", icon: Newspaper },
                  { id: "Settings", label: "Config", icon: Settings2 },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = viewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      haptic.selection();
                      setViewMode(tab.id);
                      if (tab.id === "Industry") setSelectedIndustryArtist(null);
                    }}
                    className={`relative shrink-0 px-3 py-1.5 min-h-8 font-black text-[10px] uppercase rounded-xl transition-all flex flex-row items-center justify-center gap-1.5 active:scale-95 whitespace-nowrap ${
                      active
                        ? "text-primary-foreground shadow-[0_4px_18px_-4px_var(--primary)]"
                        : "text-muted-foreground border border-linha bg-white/[0.03] backdrop-blur-md hover:bg-white/[0.06] hover:text-foreground"
                    }`}
                  >
                    {active && <span className="absolute inset-0 rounded-xl bg-gradient-to-br from-primary via-primary to-fundo-fucsia-500-80" aria-hidden="true" />}
                    <Icon className="relative z-10 size-3 shrink-0" />
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          )}
        </div>

        {interagirComoOpcoes.length > 0 && (
          <div className="mb-4 max-w-md mx-auto">
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-2 px-1">
              Interagir como
            </p>
            <div
              ref={interagirComoScroll.ref}
              className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide px-1 items-center cursor-grab active:cursor-grabbing select-none"
            >
              <StickyScrollArrowLeft show={interagirComoScroll.canScrollLeft} onClick={() => interagirComoScroll.scrollByAmount(-1)} />
              <StickyScrollArrowRight show={interagirComoScroll.canScrollRight} onClick={() => interagirComoScroll.scrollByAmount(1)} />
              {interagirComoOpcoes.map((art) => {
                const isActive = activeArtist?.nome === art.nome;
                // Perfis públicos ("Tá na Mídia") têm foto em URL externa,
                // não do Drive — driveImg() só faz sentido pra link do
                // Drive de verdade (ver mesmo fix no card de "Tá na Mídia").
                const imgUrl =
                  art.foto && (art.foto.includes("drive.google.com") || art.foto.includes("googleusercontent.com"))
                    ? driveImg(art.foto)
                    : art.foto;
                return (
                  <button
                    key={art.nome}
                    onClick={() => {
                      haptic.selection();
                      setActiveArtist(art);
                      setSelectedArtist(art.nome);
                    }}
                    title={art.nome}
                    className={`flex items-center gap-1.5 shrink-0 rounded-full border transition-all active:scale-95 ${
                      isActive
                        ? "border-primary bg-primary/10 pl-1 pr-3 py-1"
                        : "border-linha opacity-70 hover:opacity-100 p-1"
                    }`}
                  >
                    <div className="size-8 rounded-full overflow-hidden bg-secondary shrink-0">
                      {imgUrl ? (
                        <img
                          loading="lazy"
                          decoding="async"
                          src={imgUrl}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.onerror = null;
                            target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(art.nome)}&background=111&color=fff&size=128&bold=true`;
                          }}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center font-black text-xs bg-primary/20 text-primary">
                          {art.nome[0]}
                        </div>
                      )}
                    </div>
                    {isActive && (
                      <span className="text-[11px] font-black uppercase tracking-tight text-primary max-w-[6rem] truncate">
                        {art.nome.split(" ")[0]}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>}

      <div className="px-4 max-w-md mx-auto mt-4">
        {viewMode === "Feed" ? (
          <>
            {!loading && (storyGroups.length > 0 || activeArtist) && (
              <div className="mb-4 -mx-1">
                <div className="flex items-baseline justify-between px-1 mb-2">
                  <h4 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Em alta agora</h4>
                  <span className="text-[9px] font-bold text-muted-foreground/60">Stories dos artistas</span>
                </div>
                <div
                  ref={storiesScroll.ref}
                  className="flex gap-3.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden cursor-grab active:cursor-grabbing select-none"
                >
                  <StickyScrollArrowLeft show={storiesScroll.canScrollLeft} onClick={() => storiesScroll.scrollByAmount(-1)} />
                  <StickyScrollArrowRight show={storiesScroll.canScrollRight} onClick={() => storiesScroll.scrollByAmount(1)} />
                  {activeArtist && (
                    <button
                      onClick={() => {
                        haptic.selection();
                        setComposerInitialType("Instagram");
                        setComposerInitialIgMode("Story");
                        setIsModalOpen(true);
                      }}
                      className="flex-none w-14 flex flex-col items-center gap-1.5"
                    >
                      <div className="size-14 rounded-full border-2 border-dashed border-linha-4 flex items-center justify-center text-muted-foreground">
                        <Plus className="size-5" />
                      </div>
                      <span className="text-[9px] font-bold text-muted-foreground truncate w-full text-center">Seu story</span>
                    </button>
                  )}
                  {storyGroups.map((group) => {
                    // Anel só apaga quando TODOS os stories desse autor já
                    // foram vistos — avisa que tem coisa nova mesmo se a
                    // pessoa já tinha visto um story anterior dele.
                    const seen = group.items.every((p) => seenStories.has(p.id));
                    const firstUnseenIdx = group.items.findIndex((p) => !seenStories.has(p.id));
                    const p = group.items[group.items.length - 1];
                    return (
                      <button
                        key={group.autor}
                        onClick={() => {
                          haptic.selection();
                          setViewingStoryGroup({ autor: group.autor, index: firstUnseenIdx === -1 ? 0 : firstUnseenIdx });
                        }}
                        className="flex-none w-14 flex flex-col items-center gap-1.5"
                      >
                        <div
                          className={`size-14 rounded-full p-[2.5px] ${
                            seen ? "bg-superficie-2" : "bg-gradient-to-tr from-primary via-fundo-ceu-400 to-primary"
                          }`}
                        >
                          <div className="w-full h-full rounded-full overflow-hidden border-2 border-background bg-secondary flex items-center justify-center font-black text-[10px] uppercase">
                            {p.avatar ? (
                              <SmartImg src={p.avatar} alt="" className="w-full h-full object-cover" fallback={p.autor[0]} />
                            ) : (
                              p.autor[0]
                            )}
                          </div>
                        </div>
                        <span className="text-[9px] font-bold text-muted-foreground truncate w-full text-center">{p.autor}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {loading ? (
              <div className="flex flex-col items-center justify-center p-20 gap-4">
                <Loader2 className="size-8 text-primary animate-spin" />
                <p className="font-black uppercase text-xs tracking-widest text-muted-foreground">Carregando feed...</p>
              </div>
            ) : feedPosts.length === 0 ? (
              <div className="w-full p-8 rounded-[1.75rem] bg-card/50 border-2 border-dashed border-primary/20 flex flex-col items-center text-center min-h-40 gap-2 mt-6">
                <Rss className="size-8 text-primary/60" />
                <p className="text-sm font-black uppercase tracking-tight">Nenhum post ainda</p>
                <p className="text-[11px] font-medium text-muted-foreground leading-snug max-w-[16rem]">
                  Toque no botão + para lançar o primeiro hype de um dos seus artistas.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-4 pb-4">
                {feedPosts.map((post) => {
                  const isMine = activeArtist && post.autor === activeArtist.nome;
                  const { icon: NetIcon, color: netColor } = networkAccent(post.tipo);
                  return (
                    <motion.div
                      key={post.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      // O destaque do post do próprio jogador (`border-primary/30 bg-primary/[0.04]`) NUNCA chegou à
                      // tela: `card` já traz borda e fundo, e entre duas utilitárias da mesma propriedade quem ganha é
                      // a que o Tailwind escreve por último na folha — e eram as do `card`. A fase 5 renomeou
                      // `border-white/10` para `border-linha`, isso mudou a posição da regra, e a roxa passou a ganhar:
                      // o cartão do meu post ficou com borda roxa na VERSÃO ANTERIOR, que tem de ficar idêntica.
                      // Tirar as duas classes mortas devolve o desenho da base e tira a armadilha (ordem de folha de
                      // estilo não é lugar de decidir cor). O destaque, se o dono quiser de volta, é decisão de design.
                      className={`${card} p-4 sm:p-5 backdrop-blur-xl shadow-[0_10px_40px_-20px_rgba(0,0,0,0.6)]`}
                    >
                      <div
                        className="cursor-pointer"
                        onClick={() => {
                          setSelectedPost(post);
                          loadComments(post.id);
                          setIsCommentModalOpen(true);
                        }}
                      >
                        <div className="flex items-center justify-between mb-3.5 gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const art = allArtists.find((a) => a.nome === post.autor);
                              setSelectedIndustryArtist(art || { nome: post.autor, descricao: "" });
                              setIndustryViewTab(post.tipo as any);
                              setViewMode("Industry");
                            }}
                            className="flex items-center gap-3 min-w-0 text-left"
                          >
                            <div className="size-10 rounded-full overflow-hidden flex-shrink-0 bg-secondary border border-linha flex items-center justify-center font-black ring-1 ring-primary/20">
                              {post.avatar ? (
                                <img
                                  loading="lazy"
                                  decoding="async"
                                  src={
                                    post.avatar.includes("drive.google.com") ||
                                    post.avatar.includes("googleusercontent.com")
                                      ? driveImg(post.avatar)
                                      : post.avatar
                                  }
                                  className="w-full h-full object-cover"
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    target.style.display = "none";
                                    if (target.parentElement) {
                                      target.parentElement.innerHTML = `<div class="w-full h-full flex items-center justify-center text-[10px] font-black uppercase">${post.autor[0]}</div>`;
                                    }
                                  }}
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[10px] font-black uppercase">
                                  {post.autor[0]}
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="font-black text-sm leading-none truncate flex items-center gap-1">
                                <span className="truncate">{post.autor}</span>
                                <VerifiedBadge className="size-3.5 shrink-0" />
                              </p>
                              <p className="text-[10px] text-muted-foreground font-bold mt-1 truncate">{post.handle}</p>
                            </div>
                            {isMine && (
                              <span className="text-[9px] font-black uppercase text-primary bg-primary/10 px-1.5 py-0.5 rounded-md shrink-0">
                                Você
                              </span>
                            )}
                          </button>
                          <NetIcon className={`size-4.5 shrink-0 ${netColor}`} />
                        </div>

                        {post.tipo === "Instagram" && post.subtipo === "Story" ? (
                          <div className="relative aspect-[9/16] max-h-[26rem] bg-secondary rounded-[1.25rem] overflow-hidden mb-3.5 border border-linha shadow-[0_0_0_1px_rgba(255,255,255,0.04),0_20px_50px_-25px_rgba(0,0,0,0.7)]">
                            {post.material ? (
                              <StoryMusicCard material={post.material} audio={post.audio} autoplay={false} />
                            ) : post.media_url ? (
                              <PostMedia
                                url={post.media_url}
                                tipo={post.media_tipo}
                                resolveUrl={driveImg}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-muted-foreground font-black uppercase text-xs">
                                Story
                              </div>
                            )}
                            <div className="absolute top-3 left-3 flex gap-2">
                              <span className="px-2.5 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px] font-black uppercase">
                                Story
                              </span>
                            </div>
                          </div>
                        ) : post.tipo === "TikTok" && post.media_tipo === "video" && post.media_url ? (
                          // Vídeo do TikTok abre no player vertical 9:16 em
                          // tela cheia (igual o app original) em vez do
                          // player padrão do navegador num card quadrado —
                          // o preview aqui já mostra o corte vertical certo.
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              haptic.selection();
                              const ids = feedPosts
                                .filter((p) => p.tipo === "TikTok" && p.media_tipo === "video" && p.media_url)
                                .map((p) => p.id);
                              const startIndex = Math.max(0, ids.indexOf(post.id));
                              setTiktokViewer({ ids, startIndex });
                            }}
                            className="relative w-full aspect-[9/16] max-h-[30rem] bg-veu-100 rounded-[1.25rem] overflow-hidden mb-3.5 border border-linha shadow-[0_0_0_1px_rgba(255,255,255,0.04),0_20px_50px_-25px_rgba(0,0,0,0.7)]"
                          >
                            <video
                              src={driveVideo(post.media_url)}
                              muted
                              playsInline
                              preload="metadata"
                              className="absolute inset-0 w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-veu-10 flex items-center justify-center">
                              <div className="size-14 rounded-full bg-veu-50 backdrop-blur-sm flex items-center justify-center">
                                <Play className="size-6 text-texto-sobre-midia fill-white ml-0.5" />
                              </div>
                            </div>
                          </button>
                        ) : (
                          post.media_url &&
                          (post.extra_media?.length ? (
                            <PostCarousel
                              urls={[post.media_url, ...post.extra_media]}
                              resolveUrl={driveImg}
                              onImageClick={(url) => setZoomedImageUrl(driveImg(url) || url)}
                            />
                          ) : (
                            <div className="aspect-square bg-secondary rounded-[1.25rem] overflow-hidden mb-3.5 border border-linha shadow-[0_0_0_1px_rgba(255,255,255,0.04),0_20px_50px_-25px_rgba(0,0,0,0.7)]">
                              <PostMedia
                                url={post.media_url}
                                tipo={post.media_tipo}
                                resolveUrl={driveImg}
                                className="w-full h-full object-cover"
                                muted={post.tipo === "TikTok" && !!post.audio}
                                onImageClick={
                                  post.media_tipo !== "video"
                                    ? () => setZoomedImageUrl(driveImg(post.media_url) || post.media_url || null)
                                    : undefined
                                }
                              />
                            </div>
                          ))
                        )}

                        {post.audio && <PostAudioBadge audio={post.audio} />}

                        {post.texto && (
                          <p className="font-medium text-sm leading-snug mb-3.5 text-pretty whitespace-pre-wrap break-words">
                            {renderRichText(post.texto, { hashtags: true })}
                          </p>
                        )}

                        {post.material && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              haptic.selection();
                              navigate({
                                to: "/empire-play/forum",
                                search: {
                                  tab: post.material!.tipo === "album" ? "albuns" : "musicas",
                                  id: post.material!.topicId,
                                },
                              });
                            }}
                            className="w-full flex items-stretch rounded-2xl border border-linha-3 bg-white/[0.03] overflow-hidden mb-3.5 text-left active:scale-[0.98] transition-transform"
                          >
                            <div className="size-16 shrink-0 bg-secondary flex items-center justify-center overflow-hidden">
                              {post.material.capaUrl ? (
                                <SmartImg
                                  src={post.material.capaUrl}
                                  alt=""
                                  className="w-full h-full object-cover"
                                  fallback={
                                    post.material.tipo === "album" ? (
                                      <Disc className="size-6 text-muted-foreground" />
                                    ) : (
                                      <Music className="size-6 text-muted-foreground" />
                                    )
                                  }
                                />
                              ) : post.material.tipo === "album" ? (
                                <Disc className="size-6 text-muted-foreground" />
                              ) : (
                                <Music className="size-6 text-muted-foreground" />
                              )}
                            </div>
                            <div className="flex flex-col justify-center min-w-0 px-3.5 py-2">
                              <span className="font-black text-sm truncate">{post.material.titulo}</span>
                              <span className="text-[11px] text-muted-foreground font-bold truncate">
                                {post.material.tipo === "album" ? "Álbum" : "Música"} de{" "}
                                {post.material.artista || post.autor}
                              </span>
                            </div>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-5 pt-3 border-t border-linha-2">
                        <button
                          onClick={() => handleLike(post.id)}
                          className="flex items-center gap-1.5 font-black text-xs min-h-9 px-2.5 rounded-full active:scale-90 transition-transform hover:bg-superficie-1"
                        >
                          <motion.span
                            animate={likedPulse === post.id ? { scale: [1, 1.4, 1] } : { scale: 1 }}
                            transition={{ duration: 0.35 }}
                          >
                            {/* O coração só vem marcado se EU curti (meu telegram_id em
                                likedBy) — antes ele marcava sempre que o post tinha
                                qualquer curtida, dando a entender que fui eu. */}
                            <Heart
                              className={`size-4 ${post.analytics.likedBy?.includes(myTgId) ? "fill-primary text-primary" : "text-muted-foreground"}`}
                            />
                          </motion.span>
                          <span className={post.analytics.likedBy?.includes(myTgId) ? "text-primary" : "text-muted-foreground"}>
                            {post.analytics.likes}
                          </span>
                        </button>
                        <button
                          onClick={() => {
                            setSelectedPost(post);
                            loadComments(post.id);
                            setIsCommentModalOpen(true);
                          }}
                          className="flex items-center gap-1.5 font-black text-xs text-muted-foreground min-h-9 px-2.5 rounded-full active:scale-90 transition-transform hover:bg-superficie-1"
                        >
                          <MessageCircle className="size-4" /> {post.trancado ? null : post.analytics.comments}
                        </button>
                        <button className="flex items-center gap-1.5 font-black text-xs text-muted-foreground min-h-9 px-2.5 rounded-full active:scale-90 transition-transform hover:bg-superficie-1">
                          <Share2 className="size-4" />
                        </button>
                        {post.telegram_id && String(post.telegram_id) === String(user?.id || "") && (
                          <div className="flex items-center gap-3 ml-auto">
                            {!interagirComoOpcoes.some((a) => a.nome === post.autor) && (
                              <span className="flex items-center gap-1 text-[9px] font-black uppercase text-muted-foreground">
                                <EyeOff className="size-3" /> Blackout
                              </span>
                            )}
                            <button
                              onClick={() => openEditPost(post)}
                              className="flex items-center gap-1.5 font-black text-xs text-muted-foreground min-h-9 active:scale-90 transition-transform"
                            >
                              <Edit className="size-4" /> Editar
                            </button>
                            {Date.now() - new Date(post.data).getTime() <= 24 * 60 * 60 * 1000 && (
                              <button
                                onClick={() => handleDeletePost(post)}
                                className="flex items-center gap-1.5 font-black text-xs text-muted-foreground min-h-9 active:scale-90 transition-transform hover:text-destructive"
                              >
                                <Trash2 className="size-4" /> Excluir
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                      {post.analytics.likes > 0 && (
                        <p className="mt-1.5 text-[10.5px] font-bold text-muted-foreground">
                          {post.analytics.likedBy?.includes(myTgId)
                            ? post.analytics.likes === 1
                              ? "Curtido por você"
                              : `Curtido por você e mais ${post.analytics.likes - 1} pessoa${post.analytics.likes - 1 === 1 ? "" : "s"}`
                            : `Curtido por ${post.analytics.likes} pessoa${post.analytics.likes === 1 ? "" : "s"}`}
                        </p>
                      )}
                    </motion.div>
                  );
                })}
                {/* "carregando…" pequeno, só abaixo da dobra, enquanto houver próxima página (R7). */}
                {proximoCursor && (
                  <div ref={setFimDaLista} className="py-2 text-center text-[11px] font-bold text-muted-foreground">
                    {carregandoMais ? "carregando…" : ""}
                  </div>
                )}
              </div>
            )}
          </>
        ) : viewMode === "Midia" ? (
          <div className="grid gap-6 pb-20">
            <h2 className="text-xl font-black uppercase tracking-tight text-center">
              Tá na <span className="text-primary">Mídia</span>
            </h2>
            {perfisPublicos.length === 0 ? (
              <p className="text-center font-medium text-muted-foreground py-10 text-sm">
                Nenhum perfil de mídia disponível ainda.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {perfisPublicos.map((perfil) => (
                  <motion.button
                    key={perfil.nome}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => {
                      haptic.selection();
                      setSelectedIndustryArtist(perfil);
                      setIndustryViewTab(null);
                      setViewMode("Industry");
                    }}
                    className={`${card} p-4 flex flex-col items-center gap-2.5 text-center`}
                  >
                    <div className="size-16 rounded-full overflow-hidden bg-secondary border border-linha flex items-center justify-center shrink-0">
                      {perfil.foto ? (
                        <img
                          loading="lazy"
                          decoding="async"
                          // driveImg() só faz sentido pra link do Drive — em
                          // cima de uma URL externa qualquer (logo de mídia
                          // hospedado fora, ex.: Pitchfork/TMZ/MTV) ele podia
                          // achar um token de 25+ caracteres por coincidência
                          // (UUID, hash) dentro do próprio link e reescrever
                          // pra um link quebrado do Google. E crossOrigin=
                          // "anonymous" exige CORS do servidor de origem —
                          // a maioria desses sites externos não manda esse
                          // header, e o navegador recusa renderizar a imagem
                          // inteira (não só falha silenciosa). Combinados,
                          // isso deixava a maioria dos avatares de perfis
                          // públicos quebrada. Nenhum dos dois é necessário
                          // aqui (não fazemos crop/canvas com essa imagem).
                          src={
                            perfil.foto.includes("drive.google.com") || perfil.foto.includes("googleusercontent.com")
                              ? driveImg(perfil.foto)
                              : perfil.foto
                          }
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.onerror = null;
                            target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(perfil.nome)}&background=111&color=fff&size=128&bold=true`;
                          }}
                        />
                      ) : (
                        <UserCircle className="size-8 text-muted-foreground/40" />
                      )}
                    </div>
                    <span className="font-black text-xs uppercase truncate w-full">{perfil.nome}</span>
                  </motion.button>
                ))}
              </div>
            )}
          </div>
        ) : viewMode === "News" ? (
          <div className="grid gap-6 pb-20">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-xl font-black uppercase tracking-tight">
                Empire <span className="text-primary">News</span>
              </h2>
              <button
                onClick={() => {
                  haptic.light();
                  setIsNewsModalOpen(true);
                }}
                className="size-10 shrink-0 rounded-full bg-primary text-primary-foreground grid place-items-center active:scale-90 transition-transform"
              >
                <Plus className="size-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-5">
              {news.map((item) => (
                <motion.div
                  key={item.id}
                  layoutId={item.id}
                  onClick={() => setSelectedNews(item)}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`${card} overflow-hidden cursor-pointer group active:scale-[0.98] flex flex-col`}
                >
                  <div className="aspect-[16/9] bg-secondary relative overflow-hidden">
                    {item.imagem ? (
                      <SmartImg
                        src={item.imagem}
                        alt=""
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                        fallback={
                          <div className="w-full h-full flex items-center justify-center">
                            <Newspaper className="size-12 text-muted-foreground/20" />
                          </div>
                        }
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Newspaper className="size-12 text-muted-foreground/20" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-veu-60 via-veu-0 to-transparent" />
                    <div className="absolute top-3 left-3">
                      <span className="bg-primary text-primary-foreground text-[10px] font-black uppercase px-2.5 py-1 rounded-full shadow-lg">
                        Exclusivo
                      </span>
                    </div>
                  </div>
                  <div className="p-4 sm:p-5">
                    <div className="flex items-center gap-2 text-[10px] font-black uppercase text-muted-foreground mb-2 tracking-widest">
                      <span className="text-primary">{item.autor}</span>
                      <span className="size-1 rounded-full bg-superficie-4" />
                      <span>{new Date(item.data).toLocaleDateString("pt-BR")}</span>
                    </div>
                    <h3 className="text-lg font-black uppercase leading-tight mb-2 line-clamp-2 group-hover:text-primary transition-colors">
                      {item.titulo}
                    </h3>
                    <p className="text-[13px] font-medium text-muted-foreground leading-snug line-clamp-3 mb-3">
                      {item.conteudo}
                    </p>
                    <div className="flex justify-between items-center pt-3 border-t border-linha-2">
                      <span className="text-[10px] font-bold uppercase text-muted-foreground/60">Leitura 2 min</span>
                      <span className="text-xs font-black uppercase text-primary flex items-center gap-1 group-hover:gap-1.5 transition-all">
                        Ler matéria <ChevronRight className="size-3.5" />
                      </span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>

            {news.length === 0 && (
              <div className="py-16 text-center flex flex-col items-center gap-3">
                <Newspaper className="size-10 text-muted-foreground/20" />
                <p className="font-black uppercase text-xs text-muted-foreground">Sem manchetes no momento</p>
              </div>
            )}
          </div>
        ) : viewMode === "Industry" ? (
          <div className="grid gap-6 pb-20">
            {!selectedIndustryArtist ? (
              <>
                <h2 className="text-xl font-black uppercase tracking-tight text-center">
                  <span className="text-primary">Perfis</span>
                </h2>
                <div className="grid gap-3">
                  {allArtists.map((art) => (
                    <motion.button
                      key={art.nome}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => {
                        haptic.selection();
                        setSelectedIndustryArtist(art);
                        setIndustryViewTab(null);
                      }}
                      className={`${card} flex items-center gap-4 p-4 group active:scale-[0.98]`}
                    >
                      <div className="size-12 rounded-full overflow-hidden flex-shrink-0 bg-secondary border border-linha flex items-center justify-center">
                        <UserCircle className="size-7 text-muted-foreground/40" />
                      </div>
                      <div className="flex flex-col items-start text-left min-w-0">
                        <span className="font-black text-sm uppercase truncate">{art.nome}</span>
                        <span className="text-[10px] font-bold uppercase text-muted-foreground truncate">
                          {art.gravadora || "Independent"}
                        </span>
                      </div>
                      <ChevronRight className="ml-auto size-5 text-primary opacity-0 group-hover:opacity-100 transition-all shrink-0" />
                    </motion.button>
                  ))}
                </div>
              </>
            ) : !industryViewTab ? (
              <div className="space-y-6">
                <div className="flex flex-col items-center text-center gap-2">
                  <button
                    onClick={() => setSelectedIndustryArtist(null)}
                    className="self-start text-[10px] font-black uppercase text-primary mb-2 flex items-center gap-1 min-h-9"
                  >
                    <ChevronLeft className="size-3.5" /> Voltar para Artistas
                  </button>
                  <h2 className="text-2xl font-black uppercase tracking-tight">{selectedIndustryArtist.nome}</h2>
                  <p className="text-xs font-medium text-muted-foreground px-4">{selectedIndustryArtist.descricao}</p>
                </div>

                <div className="grid gap-3 mt-4">
                  {["Instagram", "Twitter", "TikTok"].map((rede) => {
                    const perfil = profiles.find((p) => p.artista === selectedIndustryArtist.nome && p.rede === rede);
                    return (
                      <motion.button
                        key={rede}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => {
                          haptic.selection();
                          setIndustryViewTab(rede as any);
                        }}
                        className={`${card} p-4 flex items-center justify-between group`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div
                            className={`size-11 rounded-2xl flex items-center justify-center shrink-0 ${
                              rede === "Instagram" ? "bg-[#f472b6]/10" : rede === "Twitter" ? "bg-[#1d9bf0]/10" : "bg-[#25F4EE]/10"
                            }`}
                          >
                            {rede === "Instagram" && <Instagram className="size-5 text-[#f472b6]" />}
                            {rede === "Twitter" && <Twitter className="size-5 text-[#1d9bf0]" />}
                            {rede === "TikTok" && <Video className="size-5 text-[#25F4EE]" />}
                          </div>
                          <div className="text-left min-w-0">
                            <h4 className="font-black text-sm uppercase truncate">{rede}</h4>
                            <p className="text-[10px] font-bold text-muted-foreground truncate">
                              {perfil ? perfil.handle : "Sem perfil"}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {perfil && (
                            <span data-seguidores="" className="text-[10px] font-black uppercase bg-superficie-2 px-2 py-0.5 rounded-md">
                              {perfil.seguidores?.toLocaleString() || 0} segs
                            </span>
                          )}
                          <ChevronRight className="size-4 text-muted-foreground group-hover:translate-x-1 transition-transform" />
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            ) : (
              (() => {
                const perfil = profiles.find(
                  (p) => p.artista === selectedIndustryArtist.nome && p.rede === industryViewTab,
                );
                // Stories não são post permanente — não entram na grade do
                // feed do perfil, só na fileira de destaques do feed geral.
                const artistPosts = todosPosts.filter(
                  (p) =>
                    p.autor === selectedIndustryArtist.nome &&
                    p.tipo === industryViewTab &&
                    p.subtipo !== "Story",
                );
                const handle = perfil?.handle || "@" + selectedIndustryArtist.nome.toLowerCase().replace(/\s+/g, "");
                const cleanHandle = handle.replace(/^@/, "");
                const bio = perfil?.bio || ""; // só a bio do perfil na rede (a biografia do artista é da página do artista)
                const followers = perfil?.seguidores || 0;
                const following = perfil?.seguindo || 0;
                const totalLikes = artistPosts.reduce((s, p) => s + (p.analytics?.likes || 0), 0);

                const followKey = `${selectedIndustryArtist.nome}|${industryViewTab}`;
                const isFollowing = followingSet.has(followKey);
                const toggleFollow = () => {
                  haptic.selection();
                  setFollowingSet((prev) => {
                    const next = new Set(prev);
                    if (next.has(followKey)) next.delete(followKey);
                    else next.add(followKey);
                    return next;
                  });
                };

                // "Siga também" — outros artistas com perfil na mesma rede,
                // pra descobrir sem sair da tela (mais seguidores primeiro).
                const suggestions = profiles
                  .filter((p) => p.rede === industryViewTab && p.artista !== selectedIndustryArtist.nome)
                  .sort((a, b) => (b.seguidores || 0) - (a.seguidores || 0))
                  .slice(0, 6);

                const profileAvatarStr = perfil?.avatar_url || perfil?.avatar || perfil?.foto;
                const avatarSrc = !profileAvatarStr
                  ? undefined
                  : profileAvatarStr.includes("drive.google.com") || profileAvatarStr.includes("googleusercontent.com")
                    ? driveImg(profileAvatarStr)
                    : profileAvatarStr;

                const avatarFallback = (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-fundo-zinco-700 to-fundo-zinco-900 text-texto-principal font-black text-2xl">
                    {selectedIndustryArtist.nome[0]}
                  </div>
                );
                const renderAvatar = (className: string) => (
                  <div className={className}>
                    {avatarSrc ? (
                      <img
                        src={avatarSrc}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = "none";
                        }}
                      />
                    ) : (
                      avatarFallback
                    )}
                  </div>
                );

                const BackBar = ({ bg, fg, accent }: { bg: string; fg: string; accent: string }) => (
                  <div
                    className={`flex items-center justify-between px-4 py-3 min-h-[3.25rem] ${bg} ${fg} sticky top-0 z-30 border-b border-current/10`}
                  >
                    <button
                      onClick={() => setIndustryViewTab(null)}
                      className="flex items-center gap-1 text-sm font-bold min-h-9"
                    >
                      <ChevronLeft className="size-5" /> Voltar
                    </button>
                    <p className="font-bold text-sm flex items-center gap-1 min-w-0 truncate">
                      {cleanHandle}
                      <VerifiedBadge className="size-4 shrink-0" />
                    </p>
                    <MoreVertical className="size-5 opacity-70 shrink-0" />
                  </div>
                );

                // ============ INSTAGRAM ============
                if (industryViewTab === "Instagram") {
                  return (
                    <div className="rounded-[1.75rem] overflow-hidden border border-linha bg-white text-black">
                      <BackBar bg="bg-white" fg="text-black" accent="text-[#1d9bf0]" />
                      <div className="px-5 pt-5">
                        <div className="flex items-start gap-6">
                          <div className="p-[3px] rounded-full bg-gradient-to-tr from-[#feda75] via-[#fa7e1e] via-[#d62976] via-[#962fbf] to-[#4f5bd5] shrink-0">
                            <div className="p-[2px] bg-white rounded-full">
                              {renderAvatar("size-20 rounded-full overflow-hidden bg-fundo-zinco-100")}
                            </div>
                          </div>
                          <div className="flex-1 grid grid-cols-3 gap-2 text-center pt-3">
                            <div>
                              <p className="font-black text-base">{artistPosts.length}</p>
                              <p className="text-[11px] text-black/60">posts</p>
                            </div>
                            <div>
                              <p data-seguidores="" className="font-black text-base">{formatCount(followers)}</p>
                              <p className="text-[11px] text-black/60">seguidores</p>
                            </div>
                            <div>
                              <p className="font-black text-base">{formatCount(following)}</p>
                              <p className="text-[11px] text-black/60">seguindo</p>
                            </div>
                          </div>
                        </div>
                        <div className="mt-4">
                          <p className="font-black text-sm flex items-center gap-1">
                            {selectedIndustryArtist.nome}{" "}
                            <VerifiedBadge className="size-4" />
                          </p>
                          <p className="text-[11px] uppercase text-black/50 font-bold tracking-wide">Artista</p>
                          {bio && <p className="text-[13px] mt-1.5 leading-snug whitespace-pre-line">{bio}</p>}
                        </div>
                        <div className="grid grid-cols-2 gap-2 mt-4">
                          <button
                            onClick={toggleFollow}
                            className={
                              isFollowing
                                ? "py-2 min-h-9 rounded-lg text-[13px] font-bold text-black bg-fundo-zinco-100 border border-linha-zinco-200 active:scale-95 transition-transform"
                                : "py-2 min-h-9 rounded-lg text-[13px] font-bold text-texto-principal bg-gradient-to-r from-[#fa7e1e] via-[#d62976] to-[#4f5bd5] active:scale-95 transition-transform"
                            }
                          >
                            {isFollowing ? "Seguindo" : "Seguir"}
                          </button>
                          <button className="py-2 min-h-9 rounded-lg text-[13px] font-bold bg-fundo-zinco-100 border border-linha-zinco-200 active:scale-95 transition-transform">
                            Mensagem
                          </button>
                        </div>
                      </div>

                      {suggestions.length > 0 && (
                        <div className="mt-5 pb-1">
                          <div className="flex items-baseline justify-between px-5 mb-2">
                            <h4 className="text-[11px] font-black uppercase text-black/50 tracking-wide">Siga também</h4>
                          </div>
                          <div
                            ref={sigaTambemScroll.ref}
                            className="flex gap-2.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden cursor-grab active:cursor-grabbing select-none"
                          >
                            <StickyScrollArrowLeft show={sigaTambemScroll.canScrollLeft} onClick={() => sigaTambemScroll.scrollByAmount(-1)} />
                            <StickyScrollArrowRight show={sigaTambemScroll.canScrollRight} onClick={() => sigaTambemScroll.scrollByAmount(1)} />
                            {suggestions.map((s) => {
                              const sArtist = allArtists.find((a) => a.nome === s.artista);
                              const sKey = `${s.artista}|${s.rede}`;
                              const sFollowing = followingSet.has(sKey);
                              return (
                                <button
                                  key={sKey}
                                  onClick={() => {
                                    haptic.selection();
                                    setSelectedIndustryArtist(sArtist || { nome: s.artista, descricao: "" });
                                    setIndustryViewTab(s.rede as any);
                                  }}
                                  className="flex-none w-[104px] rounded-2xl border border-linha-zinco-200 overflow-hidden bg-white text-left"
                                >
                                  <div className="h-12 bg-gradient-to-br from-fundo-zinco-100 to-fundo-zinco-200" />
                                  <div className="p-2">
                                    <p className="text-[10px] font-black truncate flex items-center gap-1">
                                      <span className="truncate">{s.artista}</span>
                                      <VerifiedBadge className="size-3 shrink-0" />
                                    </p>
                                    <p data-seguidores="" className="text-[9px] text-black/50 font-bold mb-1.5">{formatCount(s.seguidores || 0)} segs</p>
                                    <span
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        haptic.selection();
                                        setFollowingSet((prev) => {
                                          const next = new Set(prev);
                                          if (next.has(sKey)) next.delete(sKey);
                                          else next.add(sKey);
                                          return next;
                                        });
                                      }}
                                      className={`block text-center py-1 rounded-md text-[9px] font-black uppercase ${
                                        sFollowing ? "bg-fundo-zinco-100 text-black/60" : "bg-[#f472b6]/10 text-[#f472b6]"
                                      }`}
                                    >
                                      {sFollowing ? "Seguindo" : "Seguir"}
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Tabs */}
                      <div className="grid grid-cols-3 mt-4 border-t border-linha-zinco-200">
                        <button className="py-2.5 flex items-center justify-center border-t-2 border-linha-preto text-black">
                          <Grid3x3 className="size-5" />
                        </button>
                        <button className="py-2.5 flex items-center justify-center border-t-2 border-transparent text-black/40">
                          <Film className="size-5" />
                        </button>
                        <button className="py-2.5 flex items-center justify-center border-t-2 border-transparent text-black/40">
                          <Tag className="size-5" />
                        </button>
                      </div>
                      {/* Grid */}
                      {artistPosts.length > 0 ? (
                        <div className="grid grid-cols-3 gap-[2px] bg-fundo-zinco-200">
                          {artistPosts.map((p) => (
                            <button
                              key={p.id}
                              onClick={() => {
                                setSelectedPost(p);
                                loadComments(p.id);
                                setIsCommentModalOpen(true);
                              }}
                              className="aspect-square bg-fundo-zinco-50 relative overflow-hidden group"
                            >
                              {p.media_url ? (
                                p.media_tipo === "video" ? (
                                  <video src={driveVideo(p.media_url)} muted preload="metadata" className="w-full h-full object-cover" />
                                ) : (
                                  <SmartImg
                                    src={p.media_url}
                                    alt=""
                                    className="w-full h-full object-cover"
                                    fallback={
                                      <div className="w-full h-full bg-gradient-to-br from-fundo-rosa-200 via-fundo-roxo-200 to-fundo-laranja-200 flex items-center justify-center p-2">
                                        <p className="text-[10px] text-black/70 font-bold line-clamp-3 text-left">
                                          {p.texto}
                                        </p>
                                      </div>
                                    }
                                  />
                                )
                              ) : (
                                <div className="w-full h-full bg-gradient-to-br from-fundo-rosa-200 via-fundo-roxo-200 to-fundo-laranja-200 flex items-center justify-center p-2">
                                  <p className="text-[10px] text-black/70 font-bold line-clamp-3 text-left">
                                    {p.texto}
                                  </p>
                                </div>
                              )}
                              {p.media_tipo === "video" && (
                                <Play className="absolute inset-0 m-auto size-6 text-texto-sobre-midia drop-shadow fill-white/30" />
                              )}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="py-16 flex flex-col items-center gap-2 text-black/40">
                          <ImageIcon className="size-10" />
                          <p className="text-xs font-bold">Nenhuma publicação ainda</p>
                        </div>
                      )}
                    </div>
                  );
                }

                // ============ TWITTER / X ============
                if (industryViewTab === "Twitter") {
                  return (
                    <div className="rounded-[1.75rem] overflow-hidden border border-linha bg-veu-100 text-texto-principal">
                      <BackBar bg="bg-veu-95 backdrop-blur" fg="text-texto-sobre-midia" accent="text-[#1d9bf0]" />
                      {/* Banner */}
                      <div className="h-24 sm:h-28 bg-gradient-to-br from-[#1d9bf0] via-[#0a7bbf] to-[#15202b] relative" />
                      <div className="px-4 pb-4 -mt-12">
                        <div className="flex items-end justify-between">
                          <div className="p-1 bg-veu-100 rounded-full">
                            {renderAvatar("size-20 sm:size-24 rounded-full overflow-hidden bg-fundo-zinco-800")}
                          </div>
                          <button
                            onClick={toggleFollow}
                            className={
                              isFollowing
                                ? "mt-12 px-4 py-1.5 min-h-9 rounded-full bg-transparent border border-linha-zinco-600 text-texto-principal font-black text-sm active:scale-95 transition-transform"
                                : "mt-12 px-4 py-1.5 min-h-9 rounded-full bg-white text-black font-black text-sm active:scale-95 transition-transform"
                            }
                          >
                            {isFollowing ? "Seguindo" : "Seguir"}
                          </button>
                        </div>
                        <div className="mt-3 min-w-0">
                          <p className="font-black text-lg sm:text-xl flex items-center gap-1.5 truncate">
                            {selectedIndustryArtist.nome}{" "}
                            <VerifiedBadge className="size-5 shrink-0" />
                          </p>
                          <p className="text-sm text-texto-zinco-500 truncate">{handle}</p>
                          {bio && <p className="text-[14px] mt-2 leading-snug whitespace-pre-line">{bio}</p>}
                          <div className="flex gap-4 mt-3 text-sm">
                            <span>
                              <strong className="text-texto-principal">{formatCount(following)}</strong>{" "}
                              <span className="text-texto-zinco-500">Seguindo</span>
                            </span>
                            <span>
                              <strong data-seguidores="" className="text-texto-principal">{formatCount(followers)}</strong>{" "}
                              <span className="text-texto-zinco-500">Seguidores</span>
                            </span>
                          </div>
                        </div>
                      </div>
                      {/* Tabs */}
                      <div className="grid grid-cols-4 border-b border-linha-zinco-800">
                        {["Posts", "Respostas", "Mídia", "Curtidas"].map((t, i) => (
                          <button
                            key={t}
                            className={`py-3.5 text-[12px] sm:text-[13px] font-bold relative truncate px-1 ${i === 0 ? "text-texto-principal" : "text-texto-zinco-500"}`}
                          >
                            {t}
                            {i === 0 && (
                              <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-1 rounded-full bg-[#1d9bf0]" />
                            )}
                          </button>
                        ))}
                      </div>
                      {/* Timeline */}
                      {artistPosts.length > 0 ? (
                        <div>
                          {artistPosts.map((p) => (
                            <article
                              key={p.id}
                              className="flex gap-3 px-4 py-3 border-b border-linha-zinco-800 hover:bg-white/[0.03] cursor-pointer text-left"
                              onClick={() => {
                                setSelectedPost(p);
                                loadComments(p.id);
                                setIsCommentModalOpen(true);
                              }}
                            >
                              <div className="size-10 rounded-full overflow-hidden bg-fundo-zinco-800 shrink-0">
                                {avatarSrc ? (
                                  <img
                                    src={avatarSrc}
                                    className="w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                    loading="lazy"
                                    decoding="async"
                                  />
                                ) : (
                                  avatarFallback
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1 text-[14px] min-w-0">
                                  <span className="font-black truncate">{selectedIndustryArtist.nome}</span>
                                  <VerifiedBadge className="size-4 shrink-0" />
                                  <span className="text-texto-zinco-500 truncate">{handle}</span>
                                  <span className="text-texto-zinco-500 shrink-0">·</span>
                                  <span className="text-texto-zinco-500 shrink-0">
                                    {new Date(p.data).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
                                  </span>
                                </div>
                                <p className="text-[14px] mt-0.5 leading-snug whitespace-pre-line break-words">
                                  {renderRichText(p.texto, { hashtags: true })}
                                </p>
                                {p.media_url && (
                                  <div className="mt-2 rounded-2xl overflow-hidden border border-linha-zinco-800 aspect-video bg-fundo-zinco-900">
                                    <PostMedia
                                      url={p.media_url}
                                      tipo={p.media_tipo}
                                      resolveUrl={driveImg}
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                )}
                                <div className="flex justify-between mt-3 max-w-xs text-texto-zinco-500 text-[12px]">
                                  <span className="flex items-center gap-1.5 hover:text-[#1d9bf0]">
                                    <MessageCircle className="size-4" /> {p.trancado ? null : p.analytics.comments}
                                  </span>
                                  <span className="flex items-center gap-1.5 hover:text-[#00ba7c]">
                                    <Repeat2 className="size-4" /> 0
                                  </span>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleLike(p.id);
                                    }}
                                    className="flex items-center gap-1.5 hover:text-[#f91880] active:scale-90 transition-transform"
                                  >
                                    <Heart className="size-4" /> {p.analytics.likes}
                                  </button>
                                  <span className="flex items-center gap-1.5 hover:text-[#1d9bf0]">
                                    <Share2 className="size-4" />
                                  </span>
                                </div>
                              </div>
                            </article>
                          ))}
                        </div>
                      ) : (
                        <div className="py-20 flex flex-col items-center gap-2 text-texto-zinco-600">
                          <Twitter className="size-10" />
                          <p className="text-xs font-bold">Sem posts ainda</p>
                        </div>
                      )}
                    </div>
                  );
                }

                // ============ TIKTOK ============
                return (
                  <div className="rounded-[1.75rem] overflow-hidden border border-linha bg-veu-100 text-texto-principal">
                    <BackBar bg="bg-veu-100" fg="text-texto-sobre-midia" accent="text-[#25F4EE]" />
                    <div className="px-5 pt-6 pb-5 flex flex-col items-center text-center">
                      {renderAvatar("size-24 rounded-full overflow-hidden border-2 border-linha-zinco-800 bg-fundo-zinco-900")}
                      <p className="font-black text-lg mt-3 flex items-center gap-1">
                        {handle} <VerifiedBadge className="size-4" />
                      </p>
                      <p className="text-[13px] text-texto-zinco-400">{selectedIndustryArtist.nome}</p>
                      <div className="flex gap-2 mt-3">
                        <button
                          onClick={toggleFollow}
                          className={
                            isFollowing
                              ? "px-6 py-1.5 min-h-9 rounded-md bg-fundo-zinco-800 border border-linha-zinco-600 font-bold text-sm active:scale-95 transition-transform"
                              : "px-6 py-1.5 min-h-9 rounded-md bg-[#FE2C55] font-bold text-sm active:scale-95 transition-transform"
                          }
                        >
                          {isFollowing ? "Seguindo" : "Seguir"}
                        </button>
                        <button className="px-3 py-1.5 min-h-9 rounded-md bg-fundo-zinco-800 font-bold text-sm active:scale-95 transition-transform">
                          Mensagem
                        </button>
                        <button className="px-3 py-1.5 min-h-9 rounded-md bg-fundo-zinco-800 font-bold text-sm active:scale-95 transition-transform">
                          <UserCircle className="size-4" />
                        </button>
                      </div>
                      <div className="flex gap-6 mt-5">
                        <div>
                          <p className="font-black text-base">{formatCount(following)}</p>
                          <p className="text-[11px] text-texto-zinco-400">Seguindo</p>
                        </div>
                        <div>
                          <p data-seguidores="" className="font-black text-base">{formatCount(followers)}</p>
                          <p className="text-[11px] text-texto-zinco-400">Seguidores</p>
                        </div>
                        <div>
                          <p className="font-black text-base">{formatCount(totalLikes)}</p>
                          <p className="text-[11px] text-texto-zinco-400">Curtidas</p>
                        </div>
                      </div>
                      {bio && <p className="text-[13px] mt-4 leading-snug max-w-xs whitespace-pre-line">{bio}</p>}
                    </div>
                    {/* Tabs */}
                    <div className="grid grid-cols-2 border-b border-linha-zinco-800">
                      <button className="py-3 flex items-center justify-center border-b-2 border-white text-texto-principal">
                        <Grid3x3 className="size-5" />
                      </button>
                      <button className="py-3 flex items-center justify-center border-b-2 border-transparent text-texto-zinco-500">
                        <Heart className="size-5" />
                      </button>
                    </div>
                    {/* Grid 9:16 */}
                    {artistPosts.length > 0 ? (
                      <div className="grid grid-cols-3 gap-[2px] bg-fundo-zinco-900">
                        {artistPosts.map((p) => (
                          <button
                            key={p.id}
                            onClick={() => {
                              setSelectedPost(p);
                              loadComments(p.id);
                              setIsCommentModalOpen(true);
                            }}
                            className="aspect-[9/16] bg-fundo-zinco-900 relative overflow-hidden"
                          >
                            {p.media_url ? (
                              p.media_tipo === "video" ? (
                                <video src={driveVideo(p.media_url)} muted preload="metadata" className="w-full h-full object-cover" />
                              ) : (
                                <SmartImg
                                  src={p.media_url}
                                  alt=""
                                  className="w-full h-full object-cover"
                                  fallback={
                                    <div className="w-full h-full bg-gradient-to-br from-[#FE2C55]/40 via-veu-100 to-[#25F4EE]/30 flex items-center justify-center p-2">
                                      <p className="text-[10px] text-texto-principal-80 font-bold line-clamp-4 text-left">{p.texto}</p>
                                    </div>
                                  }
                                />
                              )
                            ) : (
                              <div className="w-full h-full bg-gradient-to-br from-[#FE2C55]/40 via-veu-100 to-[#25F4EE]/30 flex items-center justify-center p-2">
                                <p className="text-[10px] text-texto-sobre-midia-80 font-bold line-clamp-4 text-left">{p.texto}</p>
                              </div>
                            )}
                            <div className="absolute inset-x-0 bottom-0 p-1.5 bg-gradient-to-t from-veu-80 to-transparent flex items-center gap-1 text-texto-sobre-midia text-[11px] font-bold">
                              <Play className="size-3 fill-current" />
                              {formatCount(p.analytics.likes)}
                            </div>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="py-16 flex flex-col items-center gap-2 text-texto-zinco-600">
                        <Music2 className="size-10" />
                        <p className="text-xs font-bold">Nenhum vídeo ainda</p>
                      </div>
                    )}
                  </div>
                );
              })()
            )}
          </div>
        ) : (
          <div className="grid gap-6 pb-20">
            <h2 className="text-xl font-black uppercase tracking-tight text-center">
              Redes <span className="text-primary">Sociais</span>
            </h2>
            {myArtists.map((art) => (
              <div key={art.nome} className={`${card} p-4 sm:p-5`}>
                <h3 className="font-black text-base uppercase mb-4 truncate">{art.nome}</h3>

                <div className="grid gap-3">
                  {["Instagram", "Twitter", "TikTok"].map((rede) => {
                    const perfil = profiles.find((p) => p.artista === art.nome && p.rede === rede);
                    return (
                      <div key={rede} className="flex flex-col gap-2.5 p-3.5 bg-white/[0.03] border border-linha rounded-2xl">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {rede === "Instagram" && <Instagram className="size-4 shrink-0 text-[#f472b6]" />}
                            {rede === "Twitter" && <Twitter className="size-4 shrink-0 text-[#1d9bf0]" />}
                            {rede === "TikTok" && <Video className="size-4 shrink-0 text-[#25F4EE]" />}
                            <span className="text-[11px] font-black uppercase">{rede}</span>
                          </div>
                          <span className="text-[10px] font-black bg-superficie-1 px-2 py-0.5 rounded-md text-muted-foreground truncate max-w-[9rem]">
                            {perfil ? perfil.handle : "Sem perfil"}
                          </span>
                        </div>
                        <button
                          onClick={() => {
                            haptic.light();
                            setEditingProfileInfo({ artista: art.nome, rede });
                            setProfileHandle(perfil?.handle || "@");
                            setProfileAvatar(perfil?.avatar_url || perfil?.avatar || perfil?.foto || "");
                            setProfileBio(perfil?.bio || "");
                            setProfileFollowers(String(perfil?.seguidores || "0"));
                            setProfileFollowing(String(perfil?.seguindo || "0"));
                            setIsProfileModalOpen(true);
                          }}
                          className="w-full py-2.5 min-h-11 bg-primary/10 border border-primary/20 rounded-xl text-[11px] font-black text-primary uppercase active:scale-95 transition-transform"
                        >
                          Configurar {rede}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            {myArtists.length === 0 && (
              <p className="text-center font-medium text-muted-foreground py-10 text-sm">
                Você não possui artistas para gerenciar.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Floating Plus Button */}
      <button
        onClick={() => {
          haptic.medium();
          setIsModalOpen(true);
        }}
        className={`fixed ${betaSocial ? "" : "bottom-24 "}right-6 size-14 bg-primary text-primary-foreground rounded-full shadow-2xl grid place-items-center active:scale-90 transition-transform z-50${betaSocial ? " min-[1000px]:hidden" : ""}`}
        // Beta: acima da barra de abas e do player (variáveis da casca). No
        // computador (≥ 1000 px) some, como o `.fab` do protótipo: o post sai
        // pelo Criar da barra lateral ("Post no Social" → ?novo=1).
        data-social-fab={betaSocial ? "" : undefined}
        style={betaSocial ? { bottom: "calc(var(--casca-acima-player, var(--casca-baixo)) + 1rem)" } : undefined}
      >
        <Plus className="size-7 stroke-[2.5]" />
      </button>

      {/* Post Creation Modal — formulário real extraído pra
          <SocialPostComposer> (ver src/components/Social/SocialPostComposer.tsx),
          reutilizado também pelo pre-save pra cumprir missões de post social
          sem duplicar o form. */}
      {isModalOpen && (
        <SocialPostComposer
          visual={betaSocial ? "beta" : "antigo"}
          telegramId={user?.id || ""}
          activeArtist={activeArtist ? { nome: activeArtist.nome, foto: activeArtist.foto } : undefined}
          profiles={profiles}
          initialType={composerInitialType}
          initialIgMode={composerInitialIgMode}
          initialBlackoutAutor={composerInitialBlackoutAutor}
          initialImageUrl={rascunhoImagem.current}
          editingPost={
            editingPost
              ? {
                  id: editingPost.id,
                  texto: editingPost.texto,
                  media_url: editingPost.media_url,
                  media_tipo: editingPost.media_tipo,
                }
              : null
          }
          onClose={closePostModal}
          onPosted={handlePosted}
        />
      )}

      {/* News Creation Modal */}
      <AnimatePresence>
        {isNewsModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-6 bg-veu-70 backdrop-blur-sm">
            <motion.div
              initial={{ y: 200 }}
              animate={{ y: 0 }}
              exit={{ y: 200 }}
              className="bg-card border-t sm:border border-linha rounded-t-[1.75rem] sm:rounded-[1.75rem] p-5 sm:p-6 max-w-sm w-full shadow-2xl max-h-[90dvh] overflow-y-auto"
            >
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-black uppercase">{editingNews ? "Editar Matéria" : "Nova Matéria"}</h2>
                <button
                  onClick={closeNewsModal}
                  className="size-9 shrink-0 rounded-full bg-superficie-1 border border-linha grid place-items-center active:scale-90 transition-transform"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="grid gap-4">
                <div className="space-y-1.5">
                  <p className="text-[10px] font-black uppercase text-muted-foreground">Título da matéria:</p>
                  <input
                    type="text"
                    value={newsTitle}
                    onChange={(e) => setNewsTitle(e.target.value)}
                    placeholder="Manchete impactante..."
                    className={inputCls + " text-base"}
                  />
                </div>

                <div className="space-y-1.5">
                  <p className="text-[10px] font-black uppercase text-muted-foreground">Conteúdo:</p>
                  <textarea
                    value={newsContent}
                    onChange={(e) => setNewsContent(e.target.value)}
                    placeholder="O que está acontecendo?"
                    className={inputCls + " h-32 resize-none"}
                  />
                </div>

                <div className="space-y-1.5">
                  <p className="text-[10px] font-black uppercase text-muted-foreground">Imagem de capa:</p>
                  {newsImage && (
                    <div className="w-full aspect-video rounded-xl overflow-hidden bg-secondary border border-linha">
                      <img src={driveImg(newsImage)} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    </div>
                  )}
                  <label
                    className={
                      inputCls +
                      " flex items-center justify-center gap-2 cursor-pointer text-center " +
                      (uploadingNews ? "opacity-60 pointer-events-none" : "")
                    }
                  >
                    <ImageIcon className="size-4" />
                    {uploadingNews ? "Enviando..." : newsImage ? "Trocar imagem" : "Selecionar do dispositivo"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        const cropped = await cropNewsImage(file);
                        if (!cropped) return;
                        setUploadingNews(true);
                        const url = await uploadToDrive(cropped, "socialNews");
                        if (url) setNewsImage(url);
                        setUploadingNews(false);
                      }}
                    />
                  </label>
                  <PasteImageLinkInput onApply={setNewsImage} className={inputCls} />
                </div>

                {!editingNews && (
                  <div className="p-3 bg-white/[0.03] border border-linha rounded-xl flex items-center gap-2.5">
                    <div className="size-7 rounded-full bg-superficie-2 overflow-hidden shrink-0">
                      <SmartImg
                        src={activeArtist?.foto}
                        alt=""
                        className="w-full h-full object-cover"
                        fallback={<UserCircle className="size-full text-muted-foreground/40" />}
                      />
                    </div>
                    <p className="text-[10px] font-black uppercase text-muted-foreground truncate">
                      Publicar como <span className="text-foreground">{activeArtist?.nome}</span>
                    </p>
                  </div>
                )}

                <button
                  onClick={handleSaveNews}
                  disabled={submitting || !newsTitle.trim() || !newsContent.trim() || (!editingNews && !activeArtist)}
                  className="mt-2 p-4 min-h-14 bg-primary text-primary-foreground rounded-2xl font-black uppercase tracking-wide flex items-center justify-center gap-3 active:scale-95 transition-transform disabled:opacity-50"
                >
                  {submitting ? "Salvando..." : editingNews ? "Salvar alterações" : "Publicar News"} <Send className="size-4" />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isProfileModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-veu-70 backdrop-blur-sm">
            <motion.div
              initial={{ y: 100, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 100, opacity: 0 }}
              className="bg-card border border-linha rounded-[1.75rem] p-5 sm:p-6 max-w-sm w-full shadow-2xl max-h-[90dvh] overflow-y-auto"
            >
              <div className="flex justify-between items-center mb-6">
                <div className="flex flex-col min-w-0">
                  <h2 className="text-lg font-black uppercase leading-none truncate">{editingProfileInfo?.rede}</h2>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase mt-1 truncate">
                    {editingProfileInfo?.artista}
                  </p>
                </div>
                <button
                  onClick={() => setIsProfileModalOpen(false)}
                  className="size-9 shrink-0 rounded-full bg-superficie-1 border border-linha grid place-items-center active:scale-90 transition-transform"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="grid gap-4">
                <div className="space-y-1.5">
                  <p className="text-[10px] font-black uppercase text-muted-foreground">Handle (usuário):</p>
                  <input
                    type="text"
                    value={profileHandle}
                    onChange={(e) => setProfileHandle(e.target.value)}
                    placeholder="@nome"
                    className={inputCls}
                  />
                </div>

                <div className="space-y-1.5">
                  <p className="text-[10px] font-black uppercase text-muted-foreground">
                    Seguindo (qtd. de pessoas que segue):
                  </p>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={profileFollowing}
                    onChange={(e) => setProfileFollowing(e.target.value.replace(/\D/g, ""))}
                    placeholder="0"
                    className={inputCls}
                  />
                </div>

                <div data-seguidores="" className="p-3 bg-white/[0.03] border border-dashed border-linha rounded-xl text-[10px] font-medium text-muted-foreground leading-snug">
                  <span className="font-black uppercase text-foreground/80">Seguidores:</span> calculados pelo uso real do
                  perfil (posts, curtidas, comentários e reposts). Atual:{" "}
                  <span className="font-black text-foreground">{Number(profileFollowers).toLocaleString("pt-BR")}</span>.
                </div>

                <div className="space-y-1.5">
                  <p className="text-[10px] font-black uppercase text-muted-foreground">Foto de perfil:</p>
                  <div className="flex gap-2.5 items-center">
                    <div className="size-12 rounded-xl overflow-hidden flex-shrink-0 bg-secondary border border-linha">
                      <SmartImg
                        src={profileAvatar}
                        alt=""
                        className="w-full h-full object-cover"
                        fallback={<UserCircle className="size-full text-muted-foreground/40" />}
                      />
                    </div>
                    <label
                      className={
                        inputCls +
                        " flex-1 flex items-center justify-center gap-2 cursor-pointer text-center " +
                        (uploadingAvatar ? "opacity-60 pointer-events-none" : "")
                      }
                    >
                      <ImageIcon className="size-4" />
                      {uploadingAvatar ? "Enviando..." : profileAvatar ? "Trocar foto" : "Selecionar do dispositivo"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (!file) return;
                          const cropped = await cropAvatar(file);
                          if (!cropped) return;
                          setUploadingAvatar(true);
                          const url = await uploadToDrive(cropped, "socialAvatars");
                          if (url) setProfileAvatar(url);
                          setUploadingAvatar(false);
                        }}
                      />
                    </label>
                  </div>
                  <PasteImageLinkInput onApply={setProfileAvatar} className={inputCls} />
                </div>

                <div className="space-y-1.5">
                  <p className="text-[10px] font-black uppercase text-muted-foreground">Bio / descrição:</p>
                  <textarea
                    value={profileBio}
                    onChange={(e) => setProfileBio(e.target.value)}
                    placeholder="Fale um pouco sobre o artista..."
                    className={inputCls + " h-20 resize-none"}
                  />
                </div>

                <button
                  onClick={handleSaveProfile}
                  disabled={submitting}
                  className="mt-2 p-4 min-h-14 bg-primary text-primary-foreground rounded-2xl font-black uppercase tracking-wide flex items-center justify-center gap-3 active:scale-95 transition-transform disabled:opacity-50"
                >
                  {submitting ? "Salvando..." : "Salvar Perfil"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedNews && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-0 sm:p-4 bg-veu-95 backdrop-blur-md">
            <motion.div
              layoutId={selectedNews.id}
              className="bg-card border border-linha sm:rounded-[1.75rem] max-w-lg w-full h-full sm:h-auto sm:max-h-[85dvh] overflow-hidden flex flex-col shadow-2xl"
            >
              <div className="relative h-56 sm:h-64 flex-shrink-0">
                {selectedNews.imagem ? (
                  <SmartImg
                    src={selectedNews.imagem}
                    alt=""
                    className="w-full h-full object-cover"
                    fallback={
                      <div className="w-full h-full flex items-center justify-center bg-primary/10">
                        <Newspaper className="size-16 text-muted-foreground/20" />
                      </div>
                    }
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-primary/10">
                    <Newspaper className="size-16 text-muted-foreground/20" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-veu-70 via-veu-10 to-transparent" />
                <div className="absolute top-4 right-4">
                  <button
                    onClick={() => setSelectedNews(null)}
                    className="size-9 bg-veu-50 backdrop-blur-md text-texto-sobre-midia rounded-full flex items-center justify-center border border-linha-4 active:scale-90 transition-transform"
                  >
                    <X className="size-4" />
                  </button>
                </div>
                <div className="absolute bottom-5 left-5 right-5">
                  <span className="bg-primary text-primary-foreground px-3 py-1 font-black text-[10px] uppercase rounded-lg shadow-lg inline-block">
                    Flash News
                  </span>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5 sm:p-6">
                <div className="flex items-center gap-2 text-[10px] font-black uppercase text-muted-foreground mb-3 tracking-widest">
                  <span className="text-primary inline-flex items-center gap-1">
                    Por {selectedNews.autor}
                    <VerifiedBadge className="size-3.5" />
                  </span>
                  <span className="size-1 rounded-full bg-superficie-4" />
                  <span>{new Date(selectedNews.data).toLocaleDateString("pt-BR")}</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black uppercase leading-tight tracking-tight mb-6">
                  {selectedNews.titulo}
                </h2>
                <div className="text-sm font-medium text-muted-foreground leading-relaxed whitespace-pre-wrap border-l-2 border-primary/30 pl-4">
                  {selectedNews.conteudo}
                </div>
              </div>

              <div className="p-5 border-t border-linha-2 flex items-center justify-center gap-3 shrink-0">
                <button
                  onClick={() => handleComentarNews(selectedNews)}
                  className="px-6 py-3 min-h-11 bg-superficie-1 border border-linha rounded-full font-black uppercase text-sm tracking-wide active:scale-95 transition-transform flex items-center gap-2"
                >
                  <MessageCircle className="size-4" />
                  Comentar
                </button>
                {selectedNews.telegramId && String(selectedNews.telegramId) === String(user?.id || "") && (
                  <>
                    <button
                      onClick={() => openEditNews(selectedNews)}
                      className="flex items-center gap-1.5 px-5 py-3 min-h-11 bg-superficie-1 border border-linha rounded-full font-black uppercase text-sm tracking-wide active:scale-95 transition-transform"
                    >
                      <Edit className="size-4" /> Editar
                    </button>
                    <button
                      onClick={() => handleDeleteNews(selectedNews)}
                      className="flex items-center gap-1.5 px-5 py-3 min-h-11 bg-destructive/10 border border-destructive/30 text-destructive rounded-full font-black uppercase text-sm tracking-wide active:scale-95 transition-transform"
                    >
                      <Trash2 className="size-4" /> Excluir
                    </button>
                  </>
                )}
                <button
                  onClick={() => setSelectedNews(null)}
                  className="px-8 py-3 min-h-11 bg-primary text-primary-foreground rounded-full font-black uppercase text-sm tracking-wide active:scale-95 transition-transform"
                >
                  Fechar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Player vertical 9:16 em tela cheia dos vídeos do TikTok — ver
          TikTokFeedViewer acima. */}
      <AnimatePresence>
        {tiktokViewer && (
          <TikTokViewer
            visual={betaSocial ? "beta" : "antigo"}
            posts={todosPosts}
            ids={tiktokViewer.ids}
            startIndex={tiktokViewer.startIndex}
            myTgId={myTgId}
            onClose={() => setTiktokViewer(null)}
            onLike={handleLike}
            onOpenComments={(post) => {
              setSelectedPost(post);
              loadComments(post.id);
              setIsCommentModalOpen(true);
            }}
          />
        )}
      </AnimatePresence>

      {/* Visualizador de Story — ver StoriesViewer. Busca o grupo atualizado em
          `storyGroups` (reflete curtida/novo story na hora). */}
      <AnimatePresence>
        {viewingStoryGroup && (() => {
          const group = storyGroups.find((g) => g.autor === viewingStoryGroup.autor);
          if (!group) return null;
          const index = Math.min(viewingStoryGroup.index, group.items.length - 1);
          return (
            <StoriesViewer
              visual={betaSocial ? "beta" : "antigo"}
              group={group}
              index={index}
              myTgId={myTgId}
              userId={user?.id}
              likedPulse={likedPulse}
              onIndexChange={(i) => setViewingStoryGroup({ autor: group.autor, index: i })}
              onLike={handleLike}
              onExcluir={handleDeleteStory}
              onClose={() => setViewingStoryGroup(null)}
            />
          );
        })()}
      </AnimatePresence>

      <AnimatePresence>
        {isCommentModalOpen && selectedPost && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-6 bg-veu-70 backdrop-blur-sm">
            <motion.div
              initial={{ y: 100, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 100, opacity: 0 }}
              className="bg-card border-t sm:border border-linha rounded-t-[1.75rem] sm:rounded-[1.75rem] p-5 sm:p-6 max-w-md w-full shadow-2xl max-h-[90dvh] flex flex-col"
            >
              <div className="flex justify-between items-center mb-5">
                <h2 className="text-lg font-black uppercase">Comentários</h2>
                <button
                  onClick={() => setIsCommentModalOpen(false)}
                  className="size-9 shrink-0 rounded-full bg-superficie-1 border border-linha grid place-items-center active:scale-90 transition-transform"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto mb-4 space-y-4 pr-1">
                <div className="p-3 bg-white/[0.03] rounded-xl border border-linha">
                  <p className="text-[10px] font-black uppercase text-muted-foreground mb-1 truncate">{selectedPost.autor}</p>
                  <p className="text-sm font-medium whitespace-pre-wrap break-words">
                    {renderRichText(selectedPost.texto, { hashtags: true })}
                  </p>
                </div>

                <div className="space-y-4">
                  {comments.map((c, idx) => (
                    <div key={idx} className="flex gap-3">
                      <div className="size-8 rounded-full bg-superficie-2 border border-linha flex items-center justify-center font-black text-[10px] flex-shrink-0 overflow-hidden">
                        <SmartImg
                          src={c.avatar}
                          alt=""
                          className="w-full h-full object-cover"
                          fallback={<>{c.autor[0]}</>}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] font-black leading-none truncate">{c.autor}</p>
                        {editingCommentRow === c.rowIndex ? (
                          <div className="mt-1.5">
                            <textarea
                              value={editCommentText}
                              onChange={(e) => setEditCommentText(e.target.value)}
                              rows={2}
                              autoFocus
                              className="w-full bg-superficie-1 border border-linha rounded-lg px-2 py-1.5 text-base outline-none resize-none"
                            />
                            <div className="flex justify-end gap-1.5 mt-1">
                              <button
                                onClick={cancelEditComment}
                                disabled={savingCommentEdit}
                                className="px-2.5 py-1 rounded-full bg-superficie-1 text-muted-foreground text-[10px] font-bold"
                              >
                                Cancelar
                              </button>
                              <button
                                onClick={saveEditComment}
                                disabled={savingCommentEdit || !editCommentText.trim()}
                                className="px-2.5 py-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold disabled:opacity-50"
                              >
                                Salvar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className="text-xs font-medium text-muted-foreground mt-1.5">{c.texto}</p>
                            {c.rowIndex && c.telegram_id && String(c.telegram_id) === String(user?.id || "") && (
                              <button
                                onClick={() => startEditComment(c)}
                                className="text-[10px] text-muted-foreground hover:text-foreground mt-1 inline-flex items-center gap-1"
                              >
                                <Edit className="size-2.5" /> Editar
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                  {comments.length === 0 && !selectedPost.trancado && (
                    <p className="text-center font-medium text-muted-foreground py-10 text-sm">
                      Nenhum comentário por aqui ainda.
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-linha-2">
                {selectedPost.trancado ? (
                  <p className="px-1 py-2 text-center text-sm font-medium text-texto-secundario">Comentários desativados</p>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder={activeArtist ? `Comentar como ${activeArtist.nome}...` : "Selecione um artista..."}
                      className={inputCls + " flex-1"}
                      onKeyDown={(e) => e.key === "Enter" && handleAddComment()}
                    />
                    <button
                      onClick={handleAddComment}
                      disabled={submitting || !newComment.trim() || !activeArtist}
                      className="size-11 shrink-0 bg-primary text-primary-foreground rounded-xl grid place-items-center active:scale-90 transition-transform disabled:opacity-50"
                    >
                      <Send className="size-4.5" />
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Clicar numa foto de post mostra ela inteira (sem o corte do
          aspect-square do card) — fecha clicando em qualquer lugar. */}
      {zoomedImageUrl && (
        <div
          className="fixed inset-0 z-[200] bg-veu-90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomedImageUrl(null)}
        >
          {/* Antes ficava fixo a 16px do topo, sem margem de segurança —
              em celulares com notch/barra de status (ou dentro do Telegram
              WebApp) o X ficava embaixo dessa área, quase impossível de
              acertar o toque. Usa env(safe-area-inset-top) + um respiro
              fixo, e nunca deixa passar de um teto máximo (clamp via min),
              sempre visível dentro da tela. Alvo de toque maior também. */}
          <button
            type="button"
            onClick={() => setZoomedImageUrl(null)}
            style={{ top: "min(calc(env(safe-area-inset-top) + 14px), 10vh)" }}
            className="absolute right-4 size-11 rounded-full bg-superficie-3 hover:bg-superficie-5 text-texto-principal grid place-items-center shadow-lg active:scale-90 transition"
            aria-label="Fechar"
          >
            <X className="size-5" />
          </button>
          <img
            src={zoomedImageUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="max-w-full max-h-full object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
      {avatarCropModal}
      {newsCropModal}
      {postMediaCropModal}
      {extraPhotoCropModal}
    </div>
  );
}
