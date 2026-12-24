import React, { useState, useEffect, useMemo } from "react";
import {
  Disc,
  Music,
  Tv,
  Film,
  Upload,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Sparkles,
  User,
  Image as ImageIcon,
  Pencil,
  FileVideo,
  ListMusic,
  FileText,
  Repeat2,
  Link2,
  Rocket,
  Mic2,
  Clock,
} from "lucide-react";
import { useTelegramUser, haptic } from "@/lib/telegram";
import { driveImg, api, normalizeNome, formatarDataBR } from "@/lib/api";
import { MeusSpotlightBanners } from "./MeusSpotlightBanners";
import { EditModal } from "./EditModal";
import { LancarFaixaAlbumModal } from "./LancarFaixaAlbumModal";
import { PerformanceAwardModal } from "./PerformanceAwardModal";
import { BannersManager } from "./BannersManager";
import { GestaoEmpireTv } from "./GestaoEmpireTv";
import { GestaoWrapped2026 } from "./GestaoWrapped2026";
import { blocoWrapped2026Visivel, mostrarWrapped2026, wrapped2026Expirado } from "@/lib/gestao/novoVideo";
import { rotuloPrazoWrapped2026 } from "@/lib/gestao/wrapped2026";
import { PainelCatalogoD1 } from "./PainelCatalogoD1";
import { PainelSocialD1 } from "./PainelSocialD1";
import { AvisoPerfilArtistas } from "./AvisoPerfilArtistas";
import { uploadVideoDireto, descartarVideoEnviado } from "@/lib/uploadVideoDireto";
import { getStoredLogin, isAdminLogin } from "@/components/LoginScreen";
import { useImageCrop } from "@/hooks/use-image-crop";
import {
  ExtraMaterialEditor,
  emptyExtraMaterialEditorValue,
  saveExtraMaterial,
  type ExtraMaterialEditorValue,
} from "./ExtraMaterial";
import { FocoSelect } from "./FocoSelect";
import { ArtistaParticipanteInput } from "./ArtistaParticipanteInput";
import { salvarFoco, rotuloFoco } from "@/lib/focoMusica";
import type { AcaoGestao } from "@/lib/casca/criar";

export type TabType = "musica" | "video" | "album" | "banners" | "empiretv" | "wrapped2026";

export interface UserProfile {
  artistName: string;
  telegramId: string;
  playerName: string;
  associatedArtists: string[];
}

export interface ExistingTrack {
  id: string;
  title: string;
  artist: string;
  capaUrl?: string;
  audioUrl?: string;
}

export interface TrackConfig {
  num: number;
  // Faixa existente: "Artista - Título" selecionado na busca de charts.
  // Faixa inédita: título digitado pelo jogador.
  titulo: string;
  inedita: boolean;
  tipoSingle?: string;
  tipoMusica?: string;
  participantes?: string[];
  mediaUrl?: string;
  // Arquivo de áudio local escolhido pelo jogador pra essa faixa (upload
  // direto pro Drive) — alternativa ao link colado em mediaUrl. Só existe
  // em memória até o álbum ser enviado (não é serializado/salvo).
  mediaFile?: File | null;
  letra?: string;
  abrirTopico?: boolean;
  // Estado só de UI — texto digitado na busca antes de selecionar a faixa.
  buscaQuery?: string;
  // Disco dentro do álbum (1, 2, 3...) — só relevante pra "Deluxe"/"Edição
  // Especial" (ver TIPOS_ALBUM_MULTIDISCO abaixo); ausente = disco 1.
  disco?: number;
  // Foco (país-alvo) — só pedido quando a faixa sai como single na hora
  // (inédita + tópico próprio + tipo ≠ TRACKLIST ALBUM). Só fica no front:
  // é gravado depois, com o Código único devolvido pelo backend.
  foco?: string;
}

// Faixa de álbum que vira single já na publicação precisa de foco.
// Álbum retroativo força todas as faixas a pendentes (sem tópico agora).
function faixaExigeFoco(f: TrackConfig, retroativo = false): boolean {
  return (
    !retroativo &&
    f.inedita &&
    !!f.abrirTopico &&
    (f.tipoSingle || "TRACKLIST ALBUM") !== "TRACKLIST ALBUM"
  );
}

type CodigoFaixaInedita = { num: number; disco: number; titulo: string; codigoUnico: string };

// Grava o foco de cada faixa enviada, casando com o Código único devolvido
// pelo backend por disco + número + título (como foram enviados). Devolve
// quantas faixas ficaram sem foco salvo.
async function salvarFocosFaixas(
  enviadas: { num: number; disco: number; titulo: string; foco: string }[],
  codigos: CodigoFaixaInedita[] | undefined,
): Promise<number> {
  let falhas = 0;
  for (const f of enviadas) {
    const achado = (codigos || []).find(
      (c) => c.num === f.num && (c.disco || 1) === f.disco && c.titulo === f.titulo,
    );
    const ok = achado
      ? await salvarFoco(achado.codigoUnico, f.foco).then(
          () => true,
          () => false,
        )
      : false;
    if (!ok) falhas++;
  }
  return falhas;
}

export interface MusicaEmChart {
  label: string;
  artist: string;
  title: string;
}

export interface MeuAlbum {
  topicId: string;
  label: string;
  artist: string;
  title: string;
  capaUrl: string;
  encarte?: string[];
}

export const TIPOS_ALBUM = ["EP", "Álbum", "Deluxe", "Edição Especial"];
// Tipos que habilitam o campo "Disco" por faixa (álbum com mais de um
// disco, numeração reiniciando em 1 a cada disco — estilo Spotify).
export const TIPOS_ALBUM_MULTIDISCO = ["Deluxe", "Edição Especial"];

// Recalcula "num" (posição) de cada faixa pra reiniciar em 1 a cada disco
// — mantém a ordem relativa em que o jogador digitou/organizou a lista,
// só agrupando por disco na hora de montar o payload. Álbum normal (todo
// mundo em disco 1) vira simplesmente 1..N, igual já era antes.
export function recalcularOrdemPorDisco(faixas: TrackConfig[]): TrackConfig[] {
  const contadores = new Map<number, number>();
  return faixas.map((f) => {
    const disco = f.disco && f.disco > 0 ? f.disco : 1;
    const proximo = (contadores.get(disco) || 0) + 1;
    contadores.set(disco, proximo);
    return { ...f, disco, num: proximo };
  });
}

// Reformulado a pedido do usuário: jogadores estavam clicando em "Registrar
// em Chart" (a) pra música que JÁ EXISTIA — deveria ser "Substituir" (b).
// Título+descrição agora deixam explícito o caso de uso de cada opção, e
// cada uma ganha ícone próprio pra ficar visualmente óbvio que são coisas
// diferentes — mas mantendo o único acento (emerald) que o resto do app já
// usa, não uma cor por opção (ficava "carregado" fora da identidade visual
// do app — ver ScoreBadge/Charts/Social, que usam sempre 1 acento restrito
// + superfícies neutras). Ver também o aviso de "música parecida já existe"
// abaixo (possivelDuplicataChart), que é a segunda camada dessa correção.
const OPCOES_CHART = [
  {
    key: "a",
    value: "a) Registrar essa música em chart",
    title: "Lançamento Novo",
    desc: "Essa música NUNCA foi publicada antes — é a primeira vez que ela entra nos charts.",
    icon: Sparkles,
  },
  {
    key: "b",
    value: "b) Substituir música no chart",
    title: "Substituir Existente",
    desc: "A música JÁ EXISTE no seu catálogo — isso troca o material dela (áudio, capa, letra), sem duplicar.",
    icon: Repeat2,
  },
  {
    key: "c",
    value: "c) Os comentários desse tópico devem valer para uma música já lançada",
    title: "Vincular Comentários",
    desc: "Esse tópico é sobre uma música que já existe (ex: lyric video) — só os comentários passam a valer pra ela.",
    icon: Link2,
  },
];

const TIPOS_SINGLE = [
  "LEAD SINGLE",
  "PRÉ-ALBUM",
  "AVULSO",
  "PÓS-ALBUM",
  "PÓS-ALBUM REMIX",
  "SOUNDTRACK",
  "PROMOCIONAL",
  "TRACKLIST ALBUM",
  "REMIX",
  "PRÉ-ALBUM REMIX",
  "LEAD SINGLE REMIX",
  "INTERLUDE",
];

const TIPOS_MUSICA = ["SOLO", "PARCERIA", "DUETO", "CONJUNTO"];

// Mesmas tags já usadas na coluna "Tipo de vídeo" da planilha (Vídeos e
// Music Videos vivem juntos ali, diferenciados só por essa tag).
const CATEGORIAS_VIDEO = [
  "Music Video",
  "Comercial",
  "Live",
  "Video",
  "Dance Video",
  "Lyric Video",
  "Visualizer",
  "Behind the Scenes",
  "Performance",
  "Alternative Video",
  "Alternative Version",
  "Trailer",
  "Outro",
];

// Alguns jogadores digitam "Artista - Nome" de novo no campo de nome da
// música, achando que precisa — como o título final já prefixa o artista
// automaticamente, isso duplicava o nome (ex: "Purple Sheeps - Purple
// Sheeps - Teste 1"). Remove esse prefixo redundante antes de montar o
// título final.
// Editor de uma faixa de álbum — música existente (buscada nos charts) ou
// inédita (formulário completo). Reutilizado tanto na criação de álbum
// quanto na adição de novas faixas a um álbum já lançado (Substituir).
export const FaixaEditor: React.FC<{
  faixa: TrackConfig;
  onChange: (patch: Partial<TrackConfig>) => void;
  /** Faixa sai como single agora: mostra o select de foco (obrigatório). */
  focoObrigatorio?: boolean;
  myChartSongs: MusicaEmChart[];
}> = ({ faixa, onChange, myChartSongs, focoObrigatorio }) => {
  const buscaResultados = (faixa.buscaQuery || "").trim()
    ? myChartSongs.filter((m) =>
        m.label.toLowerCase().includes((faixa.buscaQuery || "").trim().toLowerCase()),
      )
    : [];

  return (
    <div className="p-3 bg-fundo-neutro-900 border border-linha-2 rounded-xl space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-texto-esmeralda-400">Faixa #{faixa.num}</span>
        <button
          type="button"
          onClick={() => onChange({ inedita: !faixa.inedita, titulo: "", buscaQuery: "" })}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase transition ${
            faixa.inedita
              ? "bg-fundo-esmeralda-500-20 text-texto-esmeralda-400 border border-linha-esmeralda-500-30"
              : "bg-fundo-neutro-800 text-texto-secundario-4"
          }`}
        >
          {faixa.inedita ? "Música Não Existente" : "Música Existente"}
        </button>
      </div>

      {faixa.inedita ? (
        <>
          <input
            type="text"
            value={faixa.titulo}
            onChange={(e) => onChange({ titulo: e.target.value })}
            placeholder={`Título da faixa #${faixa.num}`}
            className="w-full bg-fundo-neutro-950 border border-linha rounded-lg px-3 py-2 text-xs text-texto-principal placeholder-neutral-500 focus:border-linha-esmeralda-500 focus:outline-none"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={faixa.tipoSingle || "TRACKLIST ALBUM"}
              onChange={(e) => onChange({ tipoSingle: e.target.value })}
              className="w-full bg-fundo-neutro-950 border border-linha rounded-lg px-3 py-2 text-xs text-texto-principal focus:border-linha-esmeralda-500 focus:outline-none"
            >
              {TIPOS_SINGLE.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={faixa.tipoMusica || "SOLO"}
              onChange={(e) => onChange({ tipoMusica: e.target.value })}
              className="w-full bg-fundo-neutro-950 border border-linha rounded-lg px-3 py-2 text-xs text-texto-principal focus:border-linha-esmeralda-500 focus:outline-none"
            >
              {TIPOS_MUSICA.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            value={faixa.mediaUrl || ""}
            onChange={(e) => onChange({ mediaUrl: e.target.value })}
            placeholder="Link do Drive ou YouTube (áudio)"
            className="w-full bg-fundo-neutro-950 border border-linha rounded-lg px-3 py-2 text-xs text-texto-principal placeholder-neutral-500 focus:border-linha-esmeralda-500 focus:outline-none"
          />
          <div className="flex items-center gap-2">
            <div className="h-px flex-1 bg-superficie-1" />
            <span className="text-[10px] font-bold uppercase text-texto-neutro-600">ou</span>
            <div className="h-px flex-1 bg-superficie-1" />
          </div>
          <label className="cursor-pointer w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-fundo-neutro-800 hover:bg-fundo-neutro-700 text-texto-principal font-bold text-[11px] uppercase tracking-wider border border-linha transition">
            <Upload className="size-3.5 text-texto-esmeralda-400" />
            <span className="truncate">
              {faixa.mediaFile ? `Selecionado: ${faixa.mediaFile.name}` : "Upload de arquivo local"}
            </span>
            <input
              type="file"
              accept="audio/*,video/*"
              onChange={(e) => onChange({ mediaFile: e.target.files?.[0] || null })}
              className="hidden"
            />
          </label>
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-texto-secundario-2">
              Participantes (Feat, opcional)
            </span>
            {(faixa.participantes || []).map((part, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <ArtistaParticipanteInput
                  value={part}
                  onChange={(valor) => {
                    const atualizados = [...(faixa.participantes || [])];
                    atualizados[idx] = valor;
                    onChange({ participantes: atualizados });
                  }}
                  placeholder="Nome do artista"
                  className="w-full bg-fundo-neutro-950 border border-linha rounded-lg px-3 py-2 text-xs text-texto-principal placeholder-neutral-500 focus:border-linha-esmeralda-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      participantes: (faixa.participantes || []).filter((_, i) => i !== idx),
                    })
                  }
                  className="p-2 text-texto-vermelho-400 hover:bg-fundo-vermelho-500-10 rounded-lg border border-linha-vermelho-500-20 transition shrink-0"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}
            {(faixa.participantes || []).length < 5 && (
              <button
                type="button"
                onClick={() => onChange({ participantes: [...(faixa.participantes || []), ""] })}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-texto-esmeralda-400 hover:text-texto-esmeralda-300 transition"
              >
                <Plus className="size-3.5" />
                <span>Adicionar participante</span>
              </button>
            )}
          </div>
          <textarea
            rows={3}
            value={faixa.letra || ""}
            onChange={(e) => onChange({ letra: e.target.value })}
            placeholder="Letra da música (opcional)"
            className="w-full bg-fundo-neutro-950 border border-linha rounded-lg px-3 py-2 text-xs text-texto-principal placeholder-neutral-500 focus:border-linha-esmeralda-500 focus:outline-none"
          />
          <label className="flex items-center gap-2 text-[11px] text-texto-secundario-4">
            <input
              type="checkbox"
              checked={!!faixa.abrirTopico}
              onChange={(e) => onChange({ abrirTopico: e.target.checked })}
              className="accent-emerald-500"
            />
            Abrir tópico próprio pra essa faixa no fórum (senão ela fica só dentro do álbum)
          </label>
          {focoObrigatorio && (
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-texto-secundario-2">
                Foco do lançamento
              </span>
              <FocoSelect
                value={faixa.foco || ""}
                onChange={(v) => onChange({ foco: v })}
                obrigatorio
                className="w-full min-w-0 bg-fundo-neutro-950 border border-linha rounded-lg px-3 py-2 text-xs text-texto-principal focus:border-linha-esmeralda-500 focus:outline-none disabled:opacity-50"
              />
            </div>
          )}
        </>
      ) : (
        <div className="relative">
          {faixa.titulo ? (
            <div className="flex items-center justify-between gap-3 bg-fundo-esmeralda-500-10 border border-linha-esmeralda-500-30 rounded-lg px-3 py-2.5">
              <span className="text-xs text-texto-principal font-bold truncate">{faixa.titulo}</span>
              <button
                type="button"
                onClick={() => onChange({ titulo: "", buscaQuery: "" })}
                className="text-[11px] font-bold text-texto-esmeralda-400 hover:text-texto-esmeralda-300 shrink-0"
              >
                Trocar
              </button>
            </div>
          ) : (
            <>
              <input
                type="text"
                value={faixa.buscaQuery || ""}
                onChange={(e) => onChange({ buscaQuery: e.target.value })}
                placeholder="Busque a música já lançada nos charts..."
                className="w-full bg-fundo-neutro-950 border border-linha rounded-lg px-3 py-2 text-xs text-texto-principal placeholder-neutral-500 focus:border-linha-esmeralda-500 focus:outline-none"
              />
              {(faixa.buscaQuery || "").trim().length > 0 && (
                <div className="absolute z-10 mt-1 w-full max-h-48 overflow-y-auto bg-fundo-neutro-900 border border-linha rounded-xl shadow-2xl">
                  {buscaResultados.slice(0, 20).map((m) => (
                    <button
                      key={m.label}
                      type="button"
                      onClick={() => onChange({ titulo: m.label, buscaQuery: "" })}
                      className="w-full text-left px-3 py-2 text-xs text-texto-principal hover:bg-fundo-esmeralda-500-10 border-b border-linha-2 last:border-b-0"
                    >
                      {m.label}
                    </button>
                  ))}
                  {buscaResultados.length === 0 && (
                    <p className="px-3 py-2.5 text-xs text-texto-secundario-2 italic">
                      Nenhuma música encontrada nos charts.
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};

export function stripArtistPrefix(nome: string, artista: string): string {
  const trimmedNome = nome.trim();
  const trimmedArtista = artista.trim();
  if (!trimmedArtista) return trimmedNome;
  const prefix = `${trimmedArtista} - `;
  if (trimmedNome.toLowerCase().startsWith(prefix.toLowerCase())) {
    return trimmedNome.slice(prefix.length).trim();
  }
  return trimmedNome;
}

export const Gestao: React.FC<{
  initialTab?: TabType;
  initialArtista?: string;
  // Atalho do "Criar" da casca (?acao=): aplicado só ao montar (a rota
  // remonta a Gestão quando acao/carimbo mudam; só o ?tab= não). Sem acao: comportamento de hoje.
  initialAcao?: AcaoGestao;
  // Voltou para uma entrada mais antiga do Criar com a mesma URL: fecha os
  // modais de atalho (Faixa de álbum / Performance). Só o Beta tem carimbo.
  fecharAtalhos?: boolean;
}> = ({ initialTab, initialArtista, initialAcao, fecharAtalhos }) => {
  const { user: telegramUser } = useTelegramUser();
  // Fora do Telegram (login normal por usuário/senha), telegramUser.id vem
  // "guest" — o id de verdade do jogador logado é o do getStoredLogin(). E o
  // "admin" que importa aqui não é só o id histórico de admin (ver
  // isAdminLogin em LoginScreen.tsx, único lugar com ele) — é também quem tem
  // tipo_de_perfil = "Admin" na aba Usuários (ver getStoredLogin().tipoPerfil,
  // preenchido a partir dessa coluna no login).
  const storedLogin = getStoredLogin();
  const loginTgId =
    storedLogin?.id ||
    (telegramUser?.id && telegramUser.id !== "guest" ? String(telegramUser.id) : "");
  const isAdminUser = isAdminLogin(storedLogin, loginTgId);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState<boolean>(true);
  // Aba/tela que o atalho pede: as duas variações do álbum
  // (substituir/retroativo, sempre na aba álbum) e banners/Empire TV (só
  // admin e só sem `tab` explícito; senão cai no comportamento de hoje).
  const abaDaAcao: TabType | undefined =
    initialAcao === "substituir" || initialAcao === "retroativo"
      ? "album"
      : (initialAcao === "banners" || initialAcao === "empiretv" || initialAcao === "wrapped2026") &&
          isAdminUser &&
          !initialTab
        ? initialAcao
        : undefined;
  const [activeTab, setActiveTab] = useState<TabType>(abaDaAcao || initialTab || "musica");
  // Painel de início com ações rápidas, no lugar das 3 abas gigantes sempre
  // abertas — só pula direto pro formulário quando chega por um link
  // profundo já com o tipo definido (ex.: botão "Álbum" no perfil do
  // artista), pra não quebrar esse fluxo existente.
  const [showLanding, setShowLanding] = useState<boolean>(!initialTab && !abaDaAcao);
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(initialAcao === "editar");
  const [lancarFaixaAlbumOpen, setLancarFaixaAlbumOpen] = useState<boolean>(
    initialAcao === "faixa-album",
  );
  const [performanceAwardOpen, setPerformanceAwardOpen] = useState<boolean>(
    initialAcao === "performance",
  );
  const [temPerformancePendente, setTemPerformancePendente] = useState<boolean>(false);
  useEffect(() => {
    if (!fecharAtalhos) return;
    setLancarFaixaAlbumOpen(false);
    setPerformanceAwardOpen(false);
  }, [fecharAtalhos]);

  useEffect(() => {
    if (!loginTgId) return;
    api
      .listarPendenciasPerformance(loginTgId)
      .then((data) => setTemPerformancePendente(data.length > 0));
  }, [loginTgId]);

  // Músicas do catálogo para seleção
  const [catalogSongs, setCatalogSongs] = useState<ExistingTrack[]>([]);
  // Só para escolher a música de um vídeo: inclui as pendentes ("Material Antigo" nasce pendente)
  const [songsParaVideo, setSongsParaVideo] = useState<ExistingTrack[]>([]);
  // Músicas em chart (aba Pontos) — usadas na busca de faixa existente do álbum
  const [musicasEmChart, setMusicasEmChart] = useState<MusicaEmChart[]>([]);
  // Álbuns já lançados — usados na busca de "qual álbum substituir"
  const [meusAlbunsLancados, setMeusAlbunsLancados] = useState<MeuAlbum[]>([]);

  // Nomes de artistas do catálogo e do perfil — somados à aba ARTISTAS
  // inteira nas sugestões do campo de participante (ArtistaParticipanteInput).
  const knownArtists = useMemo(() => {
    const names = new Set<string>();
    catalogSongs.forEach((s) => {
      if (s.artist) names.add(s.artist);
    });
    if (profile?.associatedArtists) {
      profile.associatedArtists.forEach((a) => names.add(a));
    }
    return Array.from(names).sort();
  }, [catalogSongs, profile]);

  // Músicas só dos artistas que o jogador controla — usado na busca de
  // "qual música substituir/vincular", pra não deixar editar/referenciar
  // lançamento de outro jogador.
  const myCatalogSongs = useMemo(() => {
    const meus = new Set((profile?.associatedArtists || []).map((a) => a.toLowerCase()));
    if (meus.size === 0) return [];
    return catalogSongs.filter((s) => s.artist && meus.has(s.artist.toLowerCase()));
  }, [catalogSongs, profile]);
  const mySongsParaVideo = useMemo(() => {
    const meus = new Set((profile?.associatedArtists || []).map((a) => a.toLowerCase()));
    // Se a lista com as pendentes não carregou, fica a de sempre.
    const lista = songsParaVideo.length > 0 ? songsParaVideo : catalogSongs;
    return lista.filter((s) => s.artist && meus.has(s.artist.toLowerCase()));
  }, [songsParaVideo, catalogSongs, profile]);

  // Músicas em chart (aba Pontos) só dos artistas que o jogador controla —
  // usado na busca de faixa existente pra compor um álbum.
  const myChartSongs = useMemo(() => {
    const meus = new Set((profile?.associatedArtists || []).map((a) => normalizeNome(a)));
    if (meus.size === 0) return [];
    return musicasEmChart.filter((m) => m.artist && meus.has(normalizeNome(m.artist)));
  }, [musicasEmChart, profile]);

  // Álbuns já lançados só dos artistas que o jogador controla — usado na
  // busca de "qual álbum substituir".
  const myAlbuns = useMemo(() => {
    const meus = new Set((profile?.associatedArtists || []).map((a) => a.toLowerCase()));
    if (meus.size === 0) return [];
    return meusAlbunsLancados.filter((a) => a.artist && meus.has(a.artist.toLowerCase()));
  }, [meusAlbunsLancados, profile]);

  // States Comuns
  const [artistaResponsavel, setArtistaResponsavel] = useState<string>(initialArtista || "");
  const [participantes, setParticipantes] = useState<string[]>([""]);

  // Capa & Mídia
  const [capaFile, setCapaFile] = useState<File | null>(null);
  const [capaPreview, setCapaPreview] = useState<string | null>(null);
  // Alternativa de EMERGÊNCIA ao upload de capa de álbum: colar o link de
  // uma imagem já no Drive (ou qualquer link público), igual já existe pra
  // faixa (mediaUrlInput, "Drive ou YouTube") — usado quando o upload do
  // arquivo trava sem erro nenhum (caso real: requisição nunca chega no
  // servidor, nenhum log gravado em nenhum dos dois pontos já
  // instrumentados, sinal de falha de rede/cliente antes de sair do
  // navegador). Sempre que preenchido, tem prioridade sobre capaFile.
  const [capaUrlAlbumInput, setCapaUrlAlbumInput] = useState<string>("");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaUrlInput, setMediaUrlInput] = useState<string>("");
  // Só pra capa de VÍDEO — capa de música/álbum (single/álbum de verdade)
  // fica de fora do editor de recorte, por pedido explícito. Vídeo é 16:9
  // (aba "Videografia" do artista, estilo YouTube), não quadrado.
  const { cropModal: capaVideoCropModal, cropImage: cropCapaVideo } = useImageCrop({
    targetW: 1280,
    targetH: 720,
    shape: "square",
    title: "Editar capa do vídeo",
  });

  // Material extra (botões Shop/Info/Visual do tópico) — um estado por tipo
  // porque música e álbum são formulários/submits separados nesta mesma tela.
  const [extraMusica, setExtraMusica] = useState<ExtraMaterialEditorValue>(
    emptyExtraMaterialEditorValue(),
  );
  const [extraAlbum, setExtraAlbum] = useState<ExtraMaterialEditorValue>(
    emptyExtraMaterialEditorValue(),
  );

  // Duplo aviso antes de publicar (música e vídeo) — mostra um resumo do
  // que foi preenchido + um aviso opcional (ex: categoria de vídeo que não
  // pontua no YouTube), e só publica de fato quando o jogador confirma.
  const [confirmacao, setConfirmacao] = useState<{
    titulo: string;
    itens: { label: string; valor: string }[];
    aviso?: string;
    onConfirm: () => void;
  } | null>(null);

  // Form Música
  const [opcaoChart, setOpcaoChart] = useState<string>(OPCOES_CHART[0].value);
  const [nomeMusica, setNomeMusica] = useState<string>("");
  const [tipoSingle, setTipoSingle] = useState<string>("LEAD SINGLE");
  const [tipoMusica, setTipoMusica] = useState<string>("SOLO");
  // Foco (país-alvo) do lançamento — obrigatório só em "Lançamento Novo":
  // substituir/vincular usam o código da música que já existe (e o foco
  // dela, se já definido, fica travado).
  const [focoMusica, setFocoMusica] = useState<string>("");
  const [letraInput, setLetraInput] = useState<string>("");
  // Música existente referenciada (obrigatório quando opcaoChart é "b" ou "c")
  const [musicaReferenciaQuery, setMusicaReferenciaQuery] = useState<string>("");
  const [musicaReferencia, setMusicaReferencia] = useState<ExistingTrack | null>(null);

  const exigeFocoMusica = opcaoChart === OPCOES_CHART[0].value;

  // Aviso de "essa música já existe" quando o jogador escolhe "Lançamento
  // Novo" (a) mas digita um título parecido com algo que o artista dele já
  // tem no catálogo — causa raiz do erro reportado (gente clicando em
  // "Registrar" pra música que já existia e deveria ser "Substituir").
  // Comparação simples (normaliza acento/pontuação/maiúsculas e casa por
  // igualdade OU um título contido no outro) — não precisa ser perfeita,
  // só pegar o caso óbvio de "mesma música, escrita quase igual".
  const possivelDuplicataChart = useMemo(() => {
    if (opcaoChart !== OPCOES_CHART[0].value) return null;
    const tituloNorm = nomeMusica
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9 ]/g, "")
      .trim();
    if (tituloNorm.length < 3) return null;
    const artistaNorm = artistaResponsavel.trim().toLowerCase();
    return (
      myCatalogSongs.find((s) => {
        if (!artistaNorm || s.artist?.toLowerCase() !== artistaNorm) return false;
        const existenteNorm = s.title
          ?.trim()
          .toLowerCase()
          .normalize("NFD")
          .replace(/[̀-ͯ]/g, "")
          .replace(/[^a-z0-9 ]/g, "")
          .trim();
        if (!existenteNorm) return false;
        return (
          existenteNorm === tituloNorm ||
          existenteNorm.includes(tituloNorm) ||
          tituloNorm.includes(existenteNorm)
        );
      }) || null
    );
  }, [opcaoChart, nomeMusica, artistaResponsavel, myCatalogSongs]);

  // Form Vídeo (unificado — Vídeos e Music Video são a mesma aba de
  // cadastro, diferenciados pela Categoria/Tipo de Vídeo selecionada)
  const [tituloVideo, setTituloVideo] = useState<string>("");
  const [categoriaVideo, setCategoriaVideo] = useState<string>("Video");
  const [musicaVinculadaQuery, setMusicaVinculadaQuery] = useState<string>("");
  // "Music Video" só aceita 1 música vinculada (é o clipe oficial dela);
  // outros tipos (Live, Behind the Scenes etc) aceitam até 3. Sempre
  // obrigatório pelo menos 1 — foi cadastrar um vídeo sem nenhuma música
  // vinculada que deixou o código único e a caixinha de PONTOS soltos, sem
  // nenhum aviso (ver PR de correção do caso WISDOM/CURSED BLESSED).
  const [musicasVinculadas, setMusicasVinculadas] = useState<ExistingTrack[]>([]);
  const maxMusicasVinculadas = categoriaVideo === "Music Video" ? 1 : 3;
  const [descricaoInput, setDescricaoInput] = useState<string>("");
  // Empire TV — só pras categorias que fazem sentido entrar num programa
  // (Music Video, Comercial, Performance). Marcando, o vídeo NÃO é
  // publicado na hora: fica pendente até o Admin aprovar/publicar pela
  // tela de gestão do Empire TV (mesma autoria do jogador, o Admin só
  // aciona a publicação).
  const CATEGORIAS_COM_PROGRAMA_EMPIRE_TV = ["Music Video", "Comercial", "Performance"];
  const [lancarNoProgramaEmpireTv, setLancarNoProgramaEmpireTv] = useState<boolean>(false);
  // Wrapped 2026 (pedido do dono, 23/12/2026): janela temporária que fecha
  // segunda, 28/12, às 21:00 de Brasília. Exclusivo com o interruptor do
  // programa da Empire TV — um vídeo nunca fica em duas filas.
  const [guardarNoWrapped2026, setGuardarNoWrapped2026] = useState<boolean>(false);
  const [dataProgramaEmpireTv, setDataProgramaEmpireTv] = useState<string>("");

  // Form Álbum
  // "b" = Substituir nos Charts (atalho ?acao=substituir).
  const [albumObjetivo, setAlbumObjetivo] = useState<"a" | "b">(
    initialAcao === "substituir" ? "b" : "a",
  );
  const [tituloAlbum, setTituloAlbum] = useState<string>("");
  const [tipoAlbum, setTipoAlbum] = useState<string>("Álbum");
  const [encartesFiles, setEncartesFiles] = useState<File[]>([]);
  const [totalFaixasCount, setTotalFaixasCount] = useState<number>(3);
  const [faixasConfig, setFaixasConfig] = useState<TrackConfig[]>([]);
  // Álbum retroativo — substitui o antigo "álbum legado": em vez de um
  // cadastro isolado sem tópico/chart, publica pelo mesmo fluxo de álbum
  // normal (vira tópico no fórum, entra nos charts), só que com a Data de
  // lançamento escolhida pelo jogador em vez de hoje — o backend calcula
  // quantas semanas o álbum já "correu" a partir dela. Toda faixa entra
  // pendente (o jogador decide depois se quer relançar cada uma).
  const [albumRetroativo, setAlbumRetroativo] = useState<boolean>(initialAcao === "retroativo");
  const [dataLancamentoRetroativo, setDataLancamentoRetroativo] = useState<string>("");

  // "Material Antigo" — entrada única (botão na landing) pras 3 abas
  // (Música/Vídeo/Álbum) quando o material já é antigo (lançado antes, só
  // agora sendo cadastrado no app): data de lançamento real obrigatória em
  // vez de hoje, e as semanas de chart já "correndo" a partir dela em vez
  // de estrear na semana 1 (mesma lógica que já existia só pra álbum
  // retroativo — ver weeksOverride/calcularSemanasRetroativas no backend).
  // Pra álbum especificamente, reaproveita o mecanismo de álbum retroativo
  // já existente (albumRetroativo/dataLancamentoRetroativo) em vez de
  // duplicar — ver efeito logo abaixo que sincroniza os dois.
  const [materialAntigo, setMaterialAntigo] = useState<boolean>(false);
  const [dataLancamentoAntigo, setDataLancamentoAntigo] = useState<string>("");

  useEffect(() => {
    if (materialAntigo && activeTab === "album") {
      setAlbumRetroativo(true);
      setDataLancamentoRetroativo(dataLancamentoAntigo);
    }
  }, [materialAntigo, activeTab, dataLancamentoAntigo]);

  // Form Álbum — Substituir (troca capa/encarte/adiciona faixas a um álbum
  // já lançado, sem duplicar o registro nos charts)
  const [albumSubstQuery, setAlbumSubstQuery] = useState<string>("");
  const [albumSubstSelecionado, setAlbumSubstSelecionado] = useState<MeuAlbum | null>(null);
  const [substNovasFaixasCount, setSubstNovasFaixasCount] = useState<number>(0);
  const [substNovasFaixas, setSubstNovasFaixas] = useState<TrackConfig[]>([]);
  // Encarte já cadastrado do álbum selecionado, editável aqui — antes só
  // dava pra ANEXAR encarte novo às cegas (sem ver o que já existia nem
  // conseguir tirar uma imagem específica); agora mostra as imagens atuais
  // com botão de remover, e o que sobrar + o que for enviado de novo vira
  // a lista final gravada.
  const [encarteAtual, setEncarteAtual] = useState<string[]>([]);

  // Submissão
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Reset de formulários ao trocar de aba
  const resetFormState = () => {
    setCapaFile(null);
    setCapaUrlAlbumInput("");
    setCapaPreview(null);
    setMediaFile(null);
    setMediaUrlInput("");
    setLetraInput("");
    setDescricaoInput("");
    setMusicaVinculadaQuery("");
    setMusicasVinculadas([]);
    setEncartesFiles([]);
    setParticipantes([""]);
    setMusicaReferenciaQuery("");
    setMusicaReferencia(null);
    setOpcaoChart(OPCOES_CHART[0].value);
    setSuccessMsg(null);
    setErrorMsg(null);
  };

  // Carregar Perfil do Usuário
  useEffect(() => {
    let isMounted = true;
    setLoadingProfile(true);

    const tgId = telegramUser?.id ? String(telegramUser.id) : "";

    if (!tgId) {
      setLoadingProfile(false);
      setErrorMsg(
        "Não foi possível identificar sua conta. Entre na sua conta para continuar.",
      );
      return () => {
        isMounted = false;
      };
    }

    setErrorMsg(null);

    fetch(`/api/user/me?telegram_id=${tgId}`, {
      headers: { "x-telegram-id": tgId },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!isMounted) return;
        if (data?.success && data.data) {
          const prof: UserProfile = data.data;
          setProfile(prof);
          const defaultArt = prof.artistName || prof.associatedArtists[0] || "";
          setArtistaResponsavel(defaultArt);
        }
      })
      .catch((err) => {
        console.error("Erro ao carregar perfil:", err);
      })
      .finally(() => {
        if (isMounted) setLoadingProfile(false);
      });

    // Buscar músicas do catálogo
    fetch("/api/empire-play/musicas")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!isMounted) return;
        const list = Array.isArray(data) ? data : data.data || [];
        const formatted = list.map((item: any, idx: number) => ({
          id: item.id || `m_${idx}`,
          title: item.title || item.titulo,
          artist: item.artist || item.artista,
          capaUrl: item.coverUrl || item.capa_da_musica || "",
          audioUrl: item.audioUrl || item.id_do_arquivo || "",
        }));
        setCatalogSongs(formatted);
      })
      .catch((err) => console.error("Erro ao carregar catálogo:", err));

    fetch("/api/empire-play/musicas?pendentes=1")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!isMounted || !Array.isArray(data?.data)) return;
        setSongsParaVideo(data.data.map((s: any) => ({ id: s.id, title: s.title, artist: s.artist, capaUrl: s.coverUrl || "" })));
      })
      .catch((err) => console.error("Erro ao carregar músicas para o vídeo:", err));

    // Buscar músicas em chart (aba Pontos) — usado na busca de faixas do álbum
    fetch("/api/gestao/musicas-em-chart")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!isMounted) return;
        if (data?.success && Array.isArray(data.data)) {
          setMusicasEmChart(data.data);
        }
      })
      .catch((err) => console.error("Erro ao carregar músicas em chart:", err));

    // Buscar álbuns já lançados — usado na busca de "qual álbum substituir"
    fetch("/api/gestao/meus-albuns")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!isMounted) return;
        if (data?.success && Array.isArray(data.data)) {
          setMeusAlbunsLancados(data.data);
        }
      })
      .catch((err) => console.error("Erro ao carregar álbuns:", err));

    return () => {
      isMounted = false;
    };
  }, [telegramUser]);

  // Atualizar lista de faixas do álbum — mexer no "Quantidade de Faixas"
  // (+/-) só deve adicionar/remover faixas do FIM da lista, nunca apagar o
  // que já foi preenchido nas faixas existentes. Antes essa lista era
  // reconstruída campo a campo (sem spread do `existing`), o que
  // silenciosamente descartava mediaFile e letra de TODAS as faixas — o
  // jogador enchia o formulário, ajustava a quantidade, e perdia áudio/
  // letra sem nenhum aviso.
  useEffect(() => {
    const updated: TrackConfig[] = [];
    for (let i = 1; i <= totalFaixasCount; i++) {
      const existing = faixasConfig[i - 1];
      updated.push(existing ? { ...existing, num: i } : { num: i, titulo: "", inedita: true });
    }
    setFaixasConfig(updated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalFaixasCount]);

  // Atualizar lista de novas faixas a adicionar num álbum (fluxo Substituir)
  // — mesma correção acima (preserva mediaFile/letra das faixas já preenchidas).
  useEffect(() => {
    const updated: TrackConfig[] = [];
    for (let i = 1; i <= substNovasFaixasCount; i++) {
      const existing = substNovasFaixas[i - 1];
      updated.push(existing ? { ...existing, num: i } : { num: i, titulo: "", inedita: true });
    }
    setSubstNovasFaixas(updated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [substNovasFaixasCount]);

  // File to Base64
  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (error) => reject(error);
    });
  };

  // Upload no Drive (com suporte a FormData e fallback resiliente)
  const handleUploadToDrive = async (
    file: File,
    folderType: "musica" | "musicaAudio" | "album" | "video",
    customName?: string,
  ): Promise<string> => {
    const resolvedFolderType = folderType === "video" ? "musica" : folderType;

    // Timeout próprio nas duas tentativas — sem isso, um upload grande
    // (ex: áudio de álbum) que trava no servidor deixa o fetch pendurado
    // pra sempre, o botão "enviando" nunca termina, e o jogador acha que
    // "não aconteceu nada" (quando na real nunca ia terminar mesmo).
    //
    // BUG REAL suspeito (reportado: upload de álbum falhando com
    // "tentativas esgotadas" sem log nenhum do lado do servidor — nem
    // depois de instrumentar as duas camadas de erro no backend): 45s é
    // curto demais pra um arquivo de ÁUDIO de verdade passando por dois
    // saltos (navegador → Worker → Drive), em especial numa conexão de
    // celular — o navegador desiste e corta a conexão ANTES do servidor
    // terminar, o que explica a ausência total de log (a requisição nunca
    // chega a dar erro no servidor, só é abortada no meio do caminho).
    // Arquivo de áudio ganha bem mais tempo; imagem/capa/encarte continua
    // com o teto original (não tem motivo pra demorar).
    const TIMEOUT_MS = folderType === "musicaAudio" ? 120_000 : 45_000;
    const fetchComTimeout = (input: string, init: RequestInit) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      return fetch(input, { ...init, signal: controller.signal }).finally(() =>
        clearTimeout(timer),
      );
    };

    // 1. Tentar via FormData primeiro (evita estouro de memória Base64 no cliente)
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("fileName", customName || file.name);
      formData.append("folderType", resolvedFolderType);

      const res = await fetchComTimeout("/api/gestao/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data?.data?.fileUrl) {
        return data.data.fileUrl;
      }
    } catch (err) {
      console.warn("[Gestao] Upload por FormData falhou, tentando Base64:", err);
    }

    // 2. Fallback via Base64 JSON
    try {
      const base64 = await fileToBase64(file);
      const fileName = customName || file.name;

      const res = await fetchComTimeout("/api/gestao/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName,
          mimeType: file.type || "image/jpeg",
          base64Data: base64,
          folderType: resolvedFolderType,
        }),
      });

      const data = await res.json().catch(() => null);
      if (data?.data?.fileUrl) {
        return data.data.fileUrl;
      }
    } catch (err) {
      console.warn("[Gestao] Upload por Base64 falhou:", err);
    }

    // BUG REAL confirmado em produção (relatado por vários jogadores,
    // música/vídeo/áudio): quando as duas tentativas acima falhavam (ex:
    // upload grande estourando os 45s, erro transitório no backend), esse
    // "fallback seguro" devolvia o link da PASTA pública do Drive como se
    // fosse a URL do arquivo recém-enviado — nada aqui detectava isso, e o
    // formulário seguia em frente gravando esse link de pasta (nunca
    // reproduzível, não existe arquivo nenhum ali) como se o upload tivesse
    // dado certo. Resultado: vídeos/áudios/capas que pareciam "publicados"
    // mas na real nunca tiveram arquivo nenhum enviado — só descoberto
    // quando o jogador tentava tocar e via "Não foi possível carregar".
    // Agora lança erro de verdade — todo chamador já está dentro de um
    // try/catch que mostra isso pro jogador (setErrorMsg) em vez de deixar
    // a publicação seguir com um link que nunca vai funcionar.
    throw new Error(
      "Não foi possível enviar o arquivo pro Drive (tentativas esgotadas). Tente novamente — se o arquivo for grande, uma conexão mais estável pode ajudar.",
    );
  };

  // Participantes handlers
  const handleAddParticipante = () => {
    if (participantes.length < 5) {
      setParticipantes([...participantes, ""]);
    }
  };

  const handleRemoveParticipante = (index: number) => {
    setParticipantes(participantes.filter((_, i) => i !== index));
  };

  const handleParticipanteChange = (index: number, val: string) => {
    const updated = [...participantes];
    updated[index] = val;
    setParticipantes(updated);
  };

  // Handler de Capa
  const handleCapaSelect = (file: File) => {
    setCapaFile(file);
    const url = URL.createObjectURL(file);
    setCapaPreview(url);
  };

  // Submeter Lançamento de Música
  const handleSubmitMusica = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg(null);
    setErrorMsg(null);

    if (!artistaResponsavel.trim()) {
      setErrorMsg("Selecione ou informe o Artista Responsável.");
      return;
    }
    if (!nomeMusica.trim()) {
      setErrorMsg("Informe o Título da Música.");
      return;
    }
    const precisaReferencia = opcaoChart !== OPCOES_CHART[0].value;
    if (precisaReferencia && !musicaReferencia) {
      setErrorMsg("Selecione qual música existente essa opção se refere.");
      return;
    }
    if (materialAntigo && !dataLancamentoAntigo) {
      setErrorMsg("Informe a data real de lançamento do material antigo.");
      return;
    }
    if (exigeFocoMusica && !focoMusica) {
      setErrorMsg("Escolha o foco do lançamento.");
      return;
    }

    // Duplo aviso antes de publicar de fato — mostra um resumo do que foi
    // preenchido pro jogador conferir (a pedido do usuário, depois do erro
    // de gente escolhendo "Lançamento Novo" pra música que já existia).
    const opcaoEscolhida = OPCOES_CHART.find((o) => o.value === opcaoChart);
    setConfirmacao({
      titulo: "Confirmar Lançamento de Música",
      itens: [
        { label: "Artista Responsável", valor: artistaResponsavel },
        {
          label: "Título",
          valor: `${artistaResponsavel} - ${stripArtistPrefix(nomeMusica, artistaResponsavel)}`,
        },
        { label: "Tipo de Single", valor: tipoSingle },
        { label: "Tipo de Música", valor: tipoMusica },
        { label: "Objetivo no Chart", valor: opcaoEscolhida?.title || opcaoChart },
        ...(exigeFocoMusica
          ? [{ label: "Foco do lançamento", valor: rotuloFoco(focoMusica) }]
          : []),
        ...(musicaReferencia
          ? [
              {
                label: "Música Referenciada",
                valor: `${musicaReferencia.artist} - ${musicaReferencia.title}`,
              },
            ]
          : []),
        ...(participantes.filter((p) => p.trim()).length > 0
          ? [{ label: "Participantes", valor: participantes.filter((p) => p.trim()).join(", ") }]
          : []),
      ],
      onConfirm: () => publicarMusica(),
    });
  };

  const publicarMusica = async () => {
    setConfirmacao(null);
    setIsSubmitting(true);
    setUploadProgress("Fazendo upload da capa...");

    try {
      // Em "Substituir no chart"/"Vincular a música lançada", se o jogador
      // não enviar capa/áudio novos, mantém os mesmos da música referenciada
      // em vez de gravar em branco.
      let capaUrl = musicaReferencia?.capaUrl || "";
      if (capaFile) {
        capaUrl = await handleUploadToDrive(
          capaFile,
          "musica",
          `CAPA_${artistaResponsavel}_${nomeMusica}_${Date.now()}.jpg`,
        );
      }

      let mediaUrl = mediaUrlInput.trim() || musicaReferencia?.audioUrl || "";
      if (mediaFile) {
        setUploadProgress("Fazendo upload do áudio...");
        mediaUrl = await handleUploadToDrive(
          mediaFile,
          "musicaAudio",
          `AUDIO_${artistaResponsavel}_${nomeMusica}_${Date.now()}`,
        );
      }

      setUploadProgress("Registrando lançamento de música...");

      const nomeMusicaLimpo = stripArtistPrefix(nomeMusica, artistaResponsavel);
      const fullTitle = `${artistaResponsavel} - ${nomeMusicaLimpo}`;
      const payload = {
        opcaoChart,
        tituloMusica: fullTitle,
        nomeMusica: nomeMusicaLimpo,
        artistaPrincipal: artistaResponsavel,
        participantes: participantes.filter((p) => p.trim().length > 0),
        tipoSingle,
        tipoMusica,
        capaUrl,
        mediaUrl,
        letra: letraInput.trim(),
        nomeJogador: profile?.playerName || telegramUser?.name || "Jogador",
        jogadorId: telegramUser?.id ? String(telegramUser.id) : "",
        musicaReferencia: musicaReferencia
          ? `${musicaReferencia.artist} - ${musicaReferencia.title}`
          : "",
        ...(materialAntigo ? { dataLancamento: dataLancamentoAntigo } : {}),
      };

      const res = await fetch("/api/gestao/musica", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erro ao registrar música.");
      }

      // Só salva o material extra (Shop/Info/Visual) se o jogador ativou
      // alguma das 3 seções — e só é possível AGORA, depois de criada,
      // porque só aqui a gente sabe o Código único de verdade.
      const codigoUnicoNovo = data.data?.codigoUnico || "";
      if (
        codigoUnicoNovo &&
        (extraMusica.shopAtivo || extraMusica.infoAtivo || extraMusica.visualAtivo)
      ) {
        await saveExtraMaterial(codigoUnicoNovo, "musica", {
          shop: extraMusica.shopAtivo ? extraMusica.shop : [],
          info: extraMusica.infoAtivo ? extraMusica.info : "",
          arte: extraMusica.visualAtivo ? extraMusica.arte : [],
        }).catch(() => {});
      }

      // Foco do lançamento — mesmo esquema do material extra: só dá pra
      // gravar agora, com o Código único real. Se falhar, a música já foi
      // criada: avisa em vez de desfazer o cadastro.
      if (exigeFocoMusica && focoMusica) {
        const focoOk = codigoUnicoNovo
          ? await salvarFoco(codigoUnicoNovo, focoMusica).then(
              () => true,
              () => false,
            )
          : false;
        if (!focoOk) setErrorMsg("Música registrada, mas o foco não foi salvo. Defina na edição.");
      }

      setSuccessMsg("Lançamento de Música publicado com sucesso!");
      setNomeMusica("");
      setCapaFile(null);
      setCapaUrlAlbumInput("");
      setCapaPreview(null);
      setMediaFile(null);
      setParticipantes([""]);
      setMusicaReferenciaQuery("");
      setMusicaReferencia(null);
      setOpcaoChart(OPCOES_CHART[0].value);
      setFocoMusica("");
      setExtraMusica(emptyExtraMaterialEditorValue());
      setDataLancamentoAntigo("");
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Erro inesperado ao publicar música.");
    } finally {
      setIsSubmitting(false);
      setUploadProgress(null);
    }
  };

  // Submeter Lançamento de Vídeo
  const handleSubmitVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg(null);
    setErrorMsg(null);

    if (!artistaResponsavel.trim()) {
      setErrorMsg("Selecione ou informe o Artista Responsável.");
      return;
    }
    if (!tituloVideo.trim()) {
      setErrorMsg("Informe o Título do Vídeo.");
      return;
    }
    // Marcando "Lançar em um programa dessa semana?", a música vinculada
    // vira opcional aqui — pedido explícito do usuário: se o jogador não
    // souber/não tiver a música pronta ainda, o Admin preenche na tela da
    // Empire TV antes de publicar (criarVideoNoCatalogo continua exigindo
    // pelo menos 1 na hora de publicar de verdade, então nada passa sem
    // música — só adia quem preenche).
    if (!lancarNoProgramaEmpireTv && !guardarNoWrapped2026) {
      if (musicasVinculadas.length === 0) {
        setErrorMsg("Selecione pelo menos uma Música Vinculada.");
        return;
      }
      if (categoriaVideo === "Music Video" && musicasVinculadas.length > 1) {
        setErrorMsg("Music Video só pode ter uma única Música Vinculada.");
        return;
      }
    }
    if (materialAntigo && !dataLancamentoAntigo) {
      setErrorMsg("Informe a data real de lançamento do material antigo.");
      return;
    }
    if (lancarNoProgramaEmpireTv && !dataProgramaEmpireTv) {
      setErrorMsg("Informe a data do programa da Empire TV.");
      return;
    }

    // Duplo aviso antes de publicar — mesmo padrão da Nova Música, e aqui
    // reforça especificamente que só a categoria "Music Video" dá o
    // impulso no chart do YouTube (jogador esquecendo disso era o pedido
    // do usuário).
    setConfirmacao({
      titulo: "Confirmar Lançamento de Vídeo",
      itens: [
        { label: "Artista Responsável", valor: artistaResponsavel },
        { label: "Título", valor: tituloVideo },
        { label: "Categoria", valor: categoriaVideo },
        {
          label: "Músicas Vinculadas",
          valor:
            musicasVinculadas.length > 0
              ? musicasVinculadas.map((s) => `${s.artist} - ${s.title}`).join(", ")
              : "Nenhuma ainda — o Admin precisa escolher antes de publicar",
        },
        ...(participantes.filter((p) => p.trim()).length > 0
          ? [{ label: "Participantes", valor: participantes.filter((p) => p.trim()).join(", ") }]
          : []),
        ...(lancarNoProgramaEmpireTv
          ? [{ label: "Programa Empire TV", valor: formatarDataBR(dataProgramaEmpireTv) || dataProgramaEmpireTv }]
          : []),
        // Sem este item e o aviso abaixo, o jogador confirmava uma tela que dizia
        // "Confirmar Lançamento de Vídeo" e depois não achava o vídeo em lugar nenhum.
        ...(guardarNoWrapped2026
          ? [{ label: "Wrapped 2026", valor: "Sim — fica guardado até o Admin publicar" }]
          : []),
      ],
      aviso: guardarNoWrapped2026
        ? "Esse vídeo NÃO será publicado agora — fica guardado até o Admin publicar no Wrapped 2026, mantendo sua autoria."
        : lancarNoProgramaEmpireTv
        ? "Esse vídeo NÃO será publicado agora — fica pendente de aprovação até o Admin da Empire TV liberar o tópico, mantendo sua autoria."
        : categoriaVideo !== "Music Video"
          ? `Categoria "${categoriaVideo}" NÃO conta pontos no chart do YouTube — só a categoria "Music Video" dá esse impulso. Se a intenção é pontuar no YouTube, volte e troque a categoria.`
          : undefined,
      onConfirm: () => publicarVideo(),
    });
  };

  const publicarVideo = async () => {
    setConfirmacao(null);
    setIsSubmitting(true);
    setUploadProgress("Fazendo upload da capa do vídeo...");
    // Link do vídeo enviado nesta tentativa — se o cadastro falhar depois,
    // o arquivo vai pra lixeira em vez de ficar órfão no Drive.
    let videoEnviadoAgora: string | null = null;

    try {
      let capaUrl = "";
      if (capaFile) {
        capaUrl = await handleUploadToDrive(
          capaFile,
          "video",
          `CAPA_VIDEO_${artistaResponsavel}_${tituloVideo}_${Date.now()}.jpg`,
        );
      }

      let mediaUrl = mediaUrlInput.trim();
      if (mediaFile) {
        // Vídeo sobe DIRETO do navegador para o Drive (sem passar pelo
        // Worker, que tem limite de tamanho por requisição) — ver
        // src/lib/uploadVideoDireto.ts.
        setUploadProgress("Enviando vídeo... 0%");
        mediaUrl = await uploadVideoDireto(
          mediaFile,
          `VIDEO_${artistaResponsavel}_${tituloVideo}_${Date.now()}`,
          (pct) => setUploadProgress(`Enviando vídeo... ${pct}%`),
        );
        videoEnviadoAgora = mediaUrl;
      }

      setUploadProgress("Cadastrando vídeo...");

      const payload = {
        tituloVideo,
        artistaResponsavel,
        categoriaVideo,
        musicasVinculadas: musicasVinculadas.map((s) => `${s.artist} - ${s.title}`),
        descricao: descricaoInput.trim(),
        participantes: participantes.filter((p) => p.trim().length > 0),
        capaUrl,
        mediaUrl,
        nomeJogador: profile?.playerName || telegramUser?.name || "Jogador",
        ...(materialAntigo ? { dataLancamento: dataLancamentoAntigo } : {}),
        ...(lancarNoProgramaEmpireTv ? { dataPrograma: dataProgramaEmpireTv } : {}),
      };

      const res = await fetch(
        guardarNoWrapped2026
          ? "/api/gestao/video-wrapped-2026-pendente"
          : lancarNoProgramaEmpireTv
            ? "/api/gestao/video-empire-tv-pendente"
            : "/api/gestao/video",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erro ao registrar vídeo.");
      }

      const mensagemBase = guardarNoWrapped2026
        ? "Vídeo guardado! Fica pendente até o Admin publicar no Wrapped 2026."
        : lancarNoProgramaEmpireTv
        ? "Vídeo enviado! Fica pendente até o Admin da Empire TV liberar o tópico."
        : categoriaVideo === "Music Video"
          ? "Music Video publicado com sucesso!"
          : "Vídeo publicado com sucesso!";
      setSuccessMsg(data.data?.warning ? `${mensagemBase} ⚠️ ${data.data.warning}` : mensagemBase);
      setTituloVideo("");
      setMusicaVinculadaQuery("");
      setMusicasVinculadas([]);
      setCapaFile(null);
      setCapaUrlAlbumInput("");
      setCapaPreview(null);
      setMediaFile(null);
      setParticipantes([""]);
      setDataLancamentoAntigo("");
      setLancarNoProgramaEmpireTv(false);
      setDataProgramaEmpireTv("");
      setGuardarNoWrapped2026(false);
    } catch (err: any) {
      console.error(err);
      if (videoEnviadoAgora) await descartarVideoEnviado(videoEnviadoAgora);
      setErrorMsg(err.message || "Erro ao publicar vídeo.");
    } finally {
      setIsSubmitting(false);
      setUploadProgress(null);
    }
  };

  // Submeter Álbum
  const handleSubmitAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg(null);
    setErrorMsg(null);

    if (albumObjetivo === "b") {
      setErrorMsg(
        'Substituir álbum nos charts ainda não está disponível — use "Registrar" por enquanto.',
      );
      return;
    }
    if (!artistaResponsavel.trim()) {
      setErrorMsg("Selecione ou informe o Artista do Álbum.");
      return;
    }
    if (!tituloAlbum.trim()) {
      setErrorMsg("Informe o Título do Álbum.");
      return;
    }
    if (albumRetroativo && !dataLancamentoRetroativo) {
      setErrorMsg("Informe a data de lançamento do álbum retroativo.");
      return;
    }
    for (const faixa of faixasConfig) {
      if (!faixa.titulo.trim()) {
        setErrorMsg(
          faixa.inedita
            ? `Informe o título da Faixa #${faixa.num}.`
            : `Selecione a música existente da Faixa #${faixa.num}.`,
        );
        return;
      }
      if (faixa.inedita && !faixa.mediaUrl?.trim() && !faixa.mediaFile) {
        setErrorMsg(
          `Informe o link do áudio (Drive ou YouTube) ou envie um arquivo pra Faixa #${faixa.num}.`,
        );
        return;
      }
      if (faixaExigeFoco(faixa, albumRetroativo) && !faixa.foco) {
        setErrorMsg(`Escolha o foco do lançamento da Faixa #${faixa.num}.`);
        return;
      }
    }

    setIsSubmitting(true);
    setUploadProgress("Fazendo upload da capa do álbum...");

    try {
      let capaUrl = capaUrlAlbumInput.trim();
      if (!capaUrl && capaFile) {
        // A capa do álbum usa a mesma pasta das capas de música — só o
        // encarte (abaixo) tem pasta própria. Antes os dois iam pra pasta
        // de encarte, o que estava errado.
        capaUrl = await handleUploadToDrive(
          capaFile,
          "musica",
          `CAPA_ALBUM_${artistaResponsavel}_${tituloAlbum}_${Date.now()}.jpg`,
        );
      }

      const encartesUrls: string[] = [];
      if (encartesFiles.length > 0) {
        for (let i = 0; i < encartesFiles.length; i++) {
          setUploadProgress(`Fazendo upload do encarte ${i + 1} de ${encartesFiles.length}...`);
          const url = await handleUploadToDrive(
            encartesFiles[i],
            "album",
            `ENCARTE_${i + 1}_${artistaResponsavel}_${tituloAlbum}_${Date.now()}.jpg`,
          );
          encartesUrls.push(url);
        }
      }

      // Faixas inéditas com arquivo de áudio local (em vez de link colado)
      // sobem pro Drive antes de montar o payload — mesma pasta usada pra
      // música avulsa (musicaAudio).
      const faixasComAudio: TrackConfig[] = [];
      for (const f of faixasConfig) {
        if (f.inedita && f.mediaFile) {
          setUploadProgress(`Fazendo upload do áudio da Faixa #${f.num}...`);
          const url = await handleUploadToDrive(
            f.mediaFile,
            "musicaAudio",
            `AUDIO_${artistaResponsavel}_${f.titulo}_${Date.now()}`,
          );
          faixasComAudio.push({ ...f, mediaUrl: url });
        } else {
          faixasComAudio.push(f);
        }
      }

      setUploadProgress("Registrando álbum no sistema...");

      // Mesma numeração enviada ao backend — usada também pra casar o foco
      // de cada faixa com o Código único devolvido.
      const faixasOrdenadas = recalcularOrdemPorDisco(faixasComAudio);

      const payload = {
        tituloAlbum,
        artistaAlbum: artistaResponsavel,
        tipoAlbum,
        capaUrl,
        encartesUrls,
        nomeJogador: profile?.playerName || telegramUser?.name || "Jogador",
        jogadorId: telegramUser?.id ? String(telegramUser.id) : "",
        // "num" vira a posição DENTRO do disco (reinicia em 1 a cada
        // disco), não mais a posição na lista inteira — é isso que o
        // backend grava como "ordem" na tracklist própria do álbum (ver
        // construirTracklistEntries em gestaoController.ts). Álbum sem
        // multi-disco (disco sempre 1 implícito) continua se comportando
        // exatamente como antes.
        faixas: faixasOrdenadas.map((f) => ({
          num: f.num,
          disco: f.disco || 1,
          inedita: f.inedita,
          titulo: f.titulo,
          tipoSingle: f.tipoSingle,
          tipoMusica: f.tipoMusica,
          participantes: (f.participantes || []).filter((p) => p.trim()),
          mediaUrl: f.mediaUrl,
          letra: f.letra,
          abrirTopico: f.abrirTopico,
        })),
        ...(albumRetroativo ? { dataLancamento: dataLancamentoRetroativo } : {}),
      };

      const res = await fetch("/api/gestao/album", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erro ao registrar álbum.");
      }

      const codigoUnicoNovo = data.data?.codigoUnico || "";
      if (
        codigoUnicoNovo &&
        (extraAlbum.shopAtivo || extraAlbum.infoAtivo || extraAlbum.visualAtivo)
      ) {
        await saveExtraMaterial(codigoUnicoNovo, "album", {
          shop: extraAlbum.shopAtivo ? extraAlbum.shop : [],
          info: extraAlbum.infoAtivo ? extraAlbum.info : "",
          arte: extraAlbum.visualAtivo ? extraAlbum.arte : [],
        }).catch(() => {});
      }

      // Foco das faixas lançadas como single — só dá pra gravar agora, com
      // o Código único de cada uma. Falha não desfaz o álbum, só avisa.
      const faixasComFoco = faixasOrdenadas
        .filter((f) => faixaExigeFoco(f, albumRetroativo) && f.foco)
        .map((f) => ({ num: f.num, disco: f.disco || 1, titulo: f.titulo, foco: f.foco || "" }));
      if (faixasComFoco.length > 0) {
        const falhasFoco = await salvarFocosFaixas(faixasComFoco, data.data?.codigosFaixasIneditas);
        if (falhasFoco > 0) {
          setErrorMsg("Música registrada, mas o foco não foi salvo. Defina na edição.");
        }
      }

      // BUG REAL encontrado (álbum de 12 faixas publicando só 5, sem
      // aviso nenhum): o backend já calcula e devolve quantas faixas
      // inéditas falharam (faixasIneditasEsperadas - faixasIneditasGravadas),
      // mas isso nunca era lido aqui — o toast de sucesso aparecia igual,
      // escondendo a perda. Agora avisa explicitamente quando faltar faixa.
      const esperadas = data.data?.faixasIneditasEsperadas ?? 0;
      const gravadas = data.data?.faixasIneditasGravadas ?? 0;
      const faltaram = esperadas - gravadas;
      const avisoFaltaram =
        faltaram > 0
          ? ` ATENÇÃO: ${faltaram} de ${esperadas} faixa(s) inédita(s) não foram gravadas (provável limite da API do Sheets) — confira quais faltaram e tente de novo.`
          : "";
      setSuccessMsg(
        (albumRetroativo
          ? "Álbum retroativo publicado! As faixas entraram como pendentes — relance cada uma quando quiser."
          : "Álbum e faixas publicados com sucesso!") + avisoFaltaram,
      );
      setTituloAlbum("");
      setCapaFile(null);
      setCapaUrlAlbumInput("");
      setCapaPreview(null);
      setEncartesFiles([]);
      setExtraAlbum(emptyExtraMaterialEditorValue());
      setAlbumRetroativo(false);
      setDataLancamentoRetroativo("");
      setDataLancamentoAntigo("");
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Erro inesperado ao publicar álbum.");
    } finally {
      setIsSubmitting(false);
      setUploadProgress(null);
    }
  };

  // Submeter Substituição de Álbum (troca capa/encarte e/ou adiciona faixas
  // a um álbum já lançado)
  const handleSubstituirAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg(null);
    setErrorMsg(null);

    if (!albumSubstSelecionado) {
      setErrorMsg("Selecione qual álbum você quer substituir.");
      return;
    }
    for (const faixa of substNovasFaixas) {
      if (!faixa.titulo.trim()) {
        setErrorMsg(
          faixa.inedita
            ? `Informe o título da nova faixa #${faixa.num}.`
            : `Selecione a música existente da nova faixa #${faixa.num}.`,
        );
        return;
      }
      if (faixa.inedita && !faixa.mediaUrl?.trim() && !faixa.mediaFile) {
        setErrorMsg(
          `Informe o link do áudio (Drive ou YouTube) ou envie um arquivo pra nova faixa #${faixa.num}.`,
        );
        return;
      }
      if (faixaExigeFoco(faixa) && !faixa.foco) {
        setErrorMsg(`Escolha o foco do lançamento da nova faixa #${faixa.num}.`);
        return;
      }
    }

    setIsSubmitting(true);
    setUploadProgress("Registrando alterações...");

    try {
      let novaCapaUrl = capaUrlAlbumInput.trim();
      if (!novaCapaUrl && capaFile) {
        setUploadProgress("Fazendo upload da nova capa...");
        novaCapaUrl = await handleUploadToDrive(
          capaFile,
          "musica",
          `CAPA_ALBUM_${albumSubstSelecionado.artist}_${albumSubstSelecionado.title}_${Date.now()}.jpg`,
        );
      }

      // Lista final = o que sobrou do encarte atual (jogador pode ter
      // removido alguma imagem na tela) + o que for enviado de novo agora —
      // nunca mais um upload "cego" que substitui tudo sem o jogador ver o
      // que já existia.
      const novosEncartesUrls: string[] = [...encarteAtual];
      if (encartesFiles.length > 0) {
        for (let i = 0; i < encartesFiles.length; i++) {
          setUploadProgress(`Fazendo upload do encarte ${i + 1} de ${encartesFiles.length}...`);
          const url = await handleUploadToDrive(
            encartesFiles[i],
            "album",
            `ENCARTE_${i + 1}_${albumSubstSelecionado.artist}_${albumSubstSelecionado.title}_${Date.now()}.jpg`,
          );
          novosEncartesUrls.push(url);
        }
      }

      // Mesma lógica da criação de álbum: faixa inédita com arquivo local
      // sobe pro Drive antes de montar o payload.
      const substFaixasComAudio: TrackConfig[] = [];
      for (const f of substNovasFaixas) {
        if (f.inedita && f.mediaFile) {
          setUploadProgress(`Fazendo upload do áudio da nova faixa #${f.num}...`);
          const url = await handleUploadToDrive(
            f.mediaFile,
            "musicaAudio",
            `AUDIO_${albumSubstSelecionado.artist}_${f.titulo}_${Date.now()}`,
          );
          substFaixasComAudio.push({ ...f, mediaUrl: url });
        } else {
          substFaixasComAudio.push(f);
        }
      }

      setUploadProgress("Salvando alterações do álbum...");

      const payload = {
        albumTopicId: albumSubstSelecionado.topicId,
        novaCapaUrl,
        novosEncartesUrls,
        novasFaixas: substFaixasComAudio.map((f) => ({
          num: f.num,
          inedita: f.inedita,
          titulo: f.titulo,
          tipoSingle: f.tipoSingle,
          tipoMusica: f.tipoMusica,
          participantes: (f.participantes || []).filter((p) => p.trim()),
          mediaUrl: f.mediaUrl,
          letra: f.letra,
          abrirTopico: f.abrirTopico,
        })),
        nomeJogador: profile?.playerName || telegramUser?.name || "Jogador",
        jogadorId: telegramUser?.id ? String(telegramUser.id) : "",
      };

      const res = await fetch("/api/gestao/album/substituir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erro ao substituir álbum.");
      }

      // Foco das novas faixas lançadas como single (o backend grava sempre
      // no disco 1 aqui, já que a substituição não manda disco).
      const novasComFoco = substFaixasComAudio
        .filter((f) => faixaExigeFoco(f) && f.foco)
        .map((f) => ({ num: f.num, disco: 1, titulo: f.titulo, foco: f.foco || "" }));
      if (novasComFoco.length > 0) {
        const falhasFoco = await salvarFocosFaixas(novasComFoco, data.data?.codigosFaixasIneditas);
        if (falhasFoco > 0) {
          setErrorMsg("Música registrada, mas o foco não foi salvo. Defina na edição.");
        }
      }

      setSuccessMsg("Álbum atualizado com sucesso!");
      setAlbumSubstSelecionado(null);
      setAlbumSubstQuery("");
      setSubstNovasFaixasCount(0);
      setCapaFile(null);
      setCapaUrlAlbumInput("");
      setCapaPreview(null);
      setEncartesFiles([]);
      setEncarteAtual([]);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Erro inesperado ao substituir álbum.");
    } finally {
      setIsSubmitting(false);
      setUploadProgress(null);
    }
  };

  return (
    <div className="space-y-6 text-texto-principal max-w-5xl mx-auto">
      {showLanding ? (
        <div className="space-y-7">
          {/* HEADER MINIMALISTA */}
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-texto-esmeralda-400 mb-1">
                Central do gravador
              </p>
              <h2 className="text-xl sm:text-2xl font-black italic uppercase tracking-tight text-texto-principal">
                Gestão
              </h2>
            </div>
            <button
              onClick={() => setIsEditModalOpen(true)}
              className="px-3.5 py-2 rounded-full bg-fundo-neutro-900 border border-linha text-[11px] font-bold text-texto-secundario-3 hover:text-texto-principal hover:border-linha-4 transition flex items-center gap-1.5 shrink-0"
            >
              <Pencil className="size-3.5 text-texto-esmeralda-400" />
              <span className="hidden sm:inline">Editar meus materiais</span>
              <span className="sm:hidden">Editar</span>
            </button>
          </div>

          {/* Artistas do jogador sem nacionalidade/estilo no perfil */}
          <AvisoPerfilArtistas artistas={profile?.associatedArtists || []} />

          {/* AÇÕES RÁPIDAS */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { tab: "musica" as TabType, icon: Music, label: "Nova Música", accent: true },
              { tab: "video" as TabType, icon: Tv, label: "Novo Vídeo", accent: false },
              { tab: "album" as TabType, icon: Disc, label: "Novo Álbum", accent: false },
            ].map(({ tab, icon: Icon, label, accent }) => (
              <button
                key={tab}
                onClick={() => {
                  setActiveTab(tab);
                  resetFormState();
                  setMaterialAntigo(false);
                  setDataLancamentoAntigo("");
                  setShowLanding(false);
                }}
                className="flex flex-col items-center gap-2 text-center group"
              >
                <div
                  className={`w-full aspect-square rounded-2xl grid place-items-center transition ${
                    accent
                      ? "bg-fundo-esmeralda-500 text-black"
                      : "bg-fundo-neutro-900 border border-linha text-texto-neutro-200 group-hover:border-linha-4"
                  }`}
                >
                  <Icon className="size-5" />
                </div>
                <span className="text-[10px] font-bold text-texto-secundario-4 group-hover:text-texto-neutro-200 leading-tight">
                  {label}
                </span>
              </button>
            ))}
            <button
              onClick={() => {
                setActiveTab("musica");
                resetFormState();
                setMaterialAntigo(true);
                setDataLancamentoAntigo("");
                setShowLanding(false);
              }}
              className="flex flex-col items-center gap-2 text-center group"
            >
              <div className="w-full aspect-square rounded-2xl bg-fundo-neutro-900 border border-linha text-texto-neutro-200 grid place-items-center group-hover:border-linha-4 transition">
                <Clock className="size-5" />
              </div>
              <span className="text-[10px] font-bold text-texto-secundario-4 group-hover:text-texto-neutro-200 leading-tight">
                Material Antigo
              </span>
            </button>
            <button
              onClick={() => {
                // Sincronizar letra só faz sentido pra música já postada —
                // abre direto a lista de lançamentos do artista (mesma tela
                // de "Editar meus materiais"), não o formulário de cadastro.
                setIsEditModalOpen(true);
              }}
              className="flex flex-col items-center gap-2 text-center group"
            >
              <div className="w-full aspect-square rounded-2xl bg-fundo-neutro-900 border border-linha text-texto-neutro-200 grid place-items-center group-hover:border-linha-4 transition">
                <ListMusic className="size-5" />
              </div>
              <span className="text-[10px] font-bold text-texto-secundario-4 group-hover:text-texto-neutro-200 leading-tight">
                Sincronizar Letra
              </span>
            </button>
            <button
              onClick={() => {
                haptic.selection();
                setLancarFaixaAlbumOpen(true);
              }}
              className="flex flex-col items-center gap-2 text-center group"
            >
              <div className="w-full aspect-square rounded-2xl bg-fundo-neutro-900 border border-linha text-texto-neutro-200 grid place-items-center group-hover:border-linha-4 transition">
                <Rocket className="size-5" />
              </div>
              <span className="text-[10px] font-bold text-texto-secundario-4 group-hover:text-texto-neutro-200 leading-tight">
                Lançar Faixa de Álbum
              </span>
            </button>
            {temPerformancePendente && (
              <button
                onClick={() => {
                  haptic.selection();
                  setPerformanceAwardOpen(true);
                }}
                className="flex flex-col items-center gap-2 text-center group"
              >
                <div className="w-full aspect-square rounded-2xl bg-fundo-neutro-900 border border-linha text-texto-neutro-200 grid place-items-center group-hover:border-linha-4 transition">
                  <Mic2 className="size-5" />
                </div>
                <span className="text-[10px] font-bold text-texto-secundario-4 group-hover:text-texto-neutro-200 leading-tight">
                  Performance Award
                </span>
              </button>
            )}
            {isAdminUser && (
              <button
                onClick={() => {
                  setActiveTab("banners");
                  resetFormState();
                  setShowLanding(false);
                }}
                className="flex flex-col items-center gap-2 text-center group"
              >
                <div className="w-full aspect-square rounded-2xl bg-fundo-neutro-900 border border-linha text-texto-neutro-200 grid place-items-center group-hover:border-linha-4 transition">
                  <ImageIcon className="size-5" />
                </div>
                <span className="text-[10px] font-bold text-texto-secundario-4 group-hover:text-texto-neutro-200 leading-tight">
                  Banners
                </span>
              </button>
            )}
            {isAdminUser && (
              <button
                onClick={() => {
                  setActiveTab("empiretv");
                  resetFormState();
                  setShowLanding(false);
                }}
                className="flex flex-col items-center gap-2 text-center group"
              >
                <div className="w-full aspect-square rounded-2xl bg-fundo-neutro-900 border border-linha text-texto-neutro-200 grid place-items-center group-hover:border-linha-4 transition">
                  <Tv className="size-5" />
                </div>
                <span className="text-[10px] font-bold text-texto-secundario-4 group-hover:text-texto-neutro-200 leading-tight">
                  Empire TV
                </span>
              </button>
            )}
            {isAdminUser && (
              <button
                onClick={() => {
                  setActiveTab("wrapped2026");
                  resetFormState();
                  setShowLanding(false);
                }}
                className="flex flex-col items-center gap-2 text-center group"
              >
                <div className="w-full aspect-square rounded-2xl bg-fundo-neutro-900 border border-linha text-texto-neutro-200 grid place-items-center group-hover:border-linha-4 transition">
                  <Mic2 className="size-5" />
                </div>
                <span className="text-[10px] font-bold text-texto-secundario-4 group-hover:text-texto-neutro-200 leading-tight">
                  Wrapped 2026
                </span>
              </button>
            )}
          </div>

          <p className="text-[11px] text-texto-secundario-2 leading-relaxed">
            Cadastre músicas, vídeos, music videos e álbuns para pontuação nos Charts e catálogo do
            Empire Play — escolha uma ação acima pra começar.
          </p>

          <MeusSpotlightBanners telegramId={loginTgId} />
        </div>
      ) : (
        <>
          {/* HEADER DA GESTÃO (modo formulário) */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowLanding(true)}
              className="size-9 shrink-0 rounded-full bg-fundo-neutro-900 border border-linha text-texto-secundario-3 hover:text-texto-principal hover:border-linha-4 transition grid place-items-center"
              title="Voltar ao início da Gestão"
            >
              <span className="sr-only">Voltar</span>←
            </button>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg sm:text-xl font-black italic uppercase tracking-tight text-texto-principal truncate">
                {materialAntigo && activeTab !== "banners" && activeTab !== "empiretv" && activeTab !== "wrapped2026" ? "Material Antigo — " : ""}
                {activeTab === "musica"
                  ? "Nova Música"
                  : activeTab === "video"
                    ? "Novo Vídeo"
                    : activeTab === "banners"
                      ? "Banners do Catálogo"
                      : activeTab === "empiretv"
                        ? "Gestão Empire TV"
                        : activeTab === "wrapped2026"
                          ? "Wrapped 2026"
                          : "Novo Álbum"}
              </h2>
            </div>
            <button
              onClick={() => setIsEditModalOpen(true)}
              className="px-3.5 py-2 rounded-full bg-fundo-neutro-900 border border-linha text-[11px] font-bold text-texto-secundario-3 hover:text-texto-principal hover:border-linha-4 transition flex items-center gap-1.5 shrink-0"
            >
              <Pencil className="size-3.5 text-texto-esmeralda-400" />
              <span className="hidden sm:inline">Editar meus materiais</span>
            </button>
          </div>

          {/* TABS DE SELEÇÃO (banners tem tela própria, sem essas 3 abas) */}
          {activeTab !== "banners" && activeTab !== "empiretv" && activeTab !== "wrapped2026" && (
            <div className="grid grid-cols-3 gap-1.5 bg-fundo-neutro-950-60 p-1.5 rounded-2xl border border-linha-2">
              <button
                onClick={() => {
                  setActiveTab("musica");
                  resetFormState();
                }}
                className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                  activeTab === "musica"
                    ? "bg-fundo-esmeralda-500 text-black"
                    : "text-texto-secundario-4 hover:text-texto-principal hover:bg-superficie-1"
                }`}
              >
                <Music className="size-4" />
                <span>Músicas</span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("video");
                  resetFormState();
                }}
                className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                  activeTab === "video"
                    ? "bg-fundo-esmeralda-500 text-black"
                    : "text-texto-secundario-4 hover:text-texto-principal hover:bg-superficie-1"
                }`}
              >
                <Tv className="size-4" />
                <span>Vídeos</span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("album");
                  resetFormState();
                }}
                className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                  activeTab === "album"
                    ? "bg-fundo-esmeralda-500 text-black shadow-lg shadow-fundo-esmeralda-500-20"
                    : "text-texto-secundario-4 hover:text-texto-principal hover:bg-superficie-1"
                }`}
              >
                <Disc className="size-4" />
                <span>Álbuns</span>
              </button>
            </div>
          )}

          {/* BANNERS DO CATÁLOGO — tela própria, fora do fluxo de músicas/vídeos/álbuns.
          Só admin (critério de isAdminLogin, LoginScreen.tsx) — o backend
          também recusa sem o token de sessão de admin. */}
          {activeTab === "banners" && isAdminUser && <BannersManager tgId={loginTgId} />}
          {activeTab === "empiretv" && isAdminUser && (
            <>
              <PainelCatalogoD1 />
              <PainelSocialD1 />
              <GestaoEmpireTv />
            </>
          )}
          {/* WRAPPED 2026 (23/12/2026) — fila das Performances guardadas, tela
          própria e só admin; o backend também recusa sem token de admin. */}
          {activeTab === "wrapped2026" && isAdminUser && <GestaoWrapped2026 />}

          {/* MENSAGENS DE SUCESSO E ERRO (músicas/vídeos/álbuns) */}
          {activeTab !== "banners" && activeTab !== "empiretv" && activeTab !== "wrapped2026" && successMsg && (
            <div className="p-4 rounded-2xl bg-fundo-esmeralda-500-10 border border-linha-esmeralda-500-30 text-texto-esmeralda-400 text-xs font-bold flex items-center gap-3">
              <CheckCircle2 className="size-5 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {activeTab !== "banners" && activeTab !== "empiretv" && activeTab !== "wrapped2026" && errorMsg && (
            <div className="p-4 rounded-2xl bg-fundo-vermelho-500-10 border border-linha-vermelho-500-30 text-texto-vermelho-400 text-xs font-bold flex items-center gap-3">
              <AlertCircle className="size-5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* FORMULÁRIO DE MÚSICA */}
          {activeTab === "musica" && (
            <form
              onSubmit={handleSubmitMusica}
              className="bg-white/[0.04] border border-linha rounded-3xl p-6 sm:p-8 space-y-6 backdrop-blur-2xl shadow-2xl shadow-veu-40"
            >
              {materialAntigo && (
                <div className="p-4 rounded-2xl bg-fundo-neutro-900-90 border border-linha-esmeralda-500-30 space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3">
                    Data real de lançamento
                  </label>
                  <input
                    type="date"
                    value={dataLancamentoAntigo}
                    onChange={(e) => setDataLancamentoAntigo(e.target.value)}
                    max={new Date().toISOString().slice(0, 10)}
                    className="w-full p-3 rounded-xl bg-fundo-neutro-950-60 border border-linha text-texto-principal text-sm"
                  />
                  <p className="text-[11px] text-texto-secundario-4">
                    A música entra nos charts já na semana correspondente a essa data (em vez de
                    estrear na semana 1).
                  </p>
                </div>
              )}

              {/* SELEÇÃO DO ARTISTA RESPONSÁVEL */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 flex items-center gap-2">
                  <User className="size-4 text-texto-esmeralda-400" />
                  Artista Responsável
                </label>
                {profile?.associatedArtists && profile.associatedArtists.length > 0 ? (
                  <select
                    value={artistaResponsavel}
                    onChange={(e) => setArtistaResponsavel(e.target.value)}
                    className="w-full bg-veu-25 border border-linha rounded-xl px-4 py-3 backdrop-blur-sm text-sm text-texto-principal focus:border-linha-esmeralda-500 focus:outline-none"
                  >
                    {profile.associatedArtists.map((art) => (
                      <option key={art} value={art}>
                        {art}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={artistaResponsavel}
                    onChange={(e) => setArtistaResponsavel(e.target.value)}
                    placeholder="Ex: Taylor Swift"
                    className="w-full bg-veu-25 border border-linha rounded-xl px-4 py-3 backdrop-blur-sm text-sm text-texto-principal placeholder-neutral-500 focus:border-linha-esmeralda-500 focus:outline-none"
                  />
                )}
              </div>

              {/* TÍTULO DA MÚSICA */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 flex items-center gap-2">
                  <Music className="size-4 text-texto-esmeralda-400" />
                  Título da Música
                </label>
                <input
                  type="text"
                  value={nomeMusica}
                  onChange={(e) => setNomeMusica(e.target.value)}
                  placeholder="Ex: Anti-Hero"
                  className="w-full bg-veu-25 border border-linha rounded-xl px-4 py-3 backdrop-blur-sm text-sm text-texto-principal placeholder-neutral-500 focus:border-linha-esmeralda-500 focus:outline-none"
                />
                <p className="text-[11px] text-texto-secundario-4 leading-relaxed">
                  Só o nome da música — o artista já vem do campo acima e é adicionado
                  automaticamente.
                  <br />
                  <span className="text-texto-esmeralda-400 font-bold">Certo:</span> "Anti-Hero"
                  <span className="text-texto-neutro-600"> → vira "Taylor Swift - Anti-Hero"</span>
                  <br />
                  <span className="text-texto-vermelho-400 font-bold">Errado:</span> "Taylor Swift - Anti-Hero"
                  <span className="text-texto-neutro-600"> → duplica o nome do artista</span>
                </p>
              </div>

              {/* TIPO DE SINGLE E TIPO DE MÚSICA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3">
                    Tipo de Single
                  </label>
                  <select
                    value={tipoSingle}
                    onChange={(e) => setTipoSingle(e.target.value)}
                    className="w-full bg-veu-25 border border-linha rounded-xl px-4 py-3 backdrop-blur-sm text-sm text-texto-principal focus:border-linha-esmeralda-500 focus:outline-none"
                  >
                    {TIPOS_SINGLE.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3">
                    Tipo de Música
                  </label>
                  <select
                    value={tipoMusica}
                    onChange={(e) => setTipoMusica(e.target.value)}
                    className="w-full bg-veu-25 border border-linha rounded-xl px-4 py-3 backdrop-blur-sm text-sm text-texto-principal focus:border-linha-esmeralda-500 focus:outline-none"
                  >
                    {TIPOS_MUSICA.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* FOCO DO LANÇAMENTO — só em "Lançamento Novo" */}
              {exigeFocoMusica && (
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3">
                    Foco do lançamento
                  </label>
                  <FocoSelect
                    value={focoMusica}
                    onChange={setFocoMusica}
                    obrigatorio
                    disabled={isSubmitting}
                    className="w-full min-w-0 bg-veu-25 border border-linha rounded-xl px-4 py-3 backdrop-blur-sm text-sm text-texto-principal focus:border-linha-esmeralda-500 focus:outline-none disabled:opacity-50"
                  />
                </div>
              )}

              {/* OPÇÕES DE CHART — ícone/cor própria por opção (antes eram 3
              cards visualmente idênticos, causa de gente clicar errado). */}
              <div className="space-y-3">
                <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3">
                  Objetivo no Chart
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {OPCOES_CHART.map((op) => {
                    const Icon = op.icon;
                    const ativo = opcaoChart === op.value;
                    return (
                      <button
                        type="button"
                        key={op.key}
                        onClick={() => setOpcaoChart(op.value)}
                        className={`text-left p-4 rounded-2xl border cursor-pointer transition flex flex-col gap-2 ${
                          ativo
                            ? "bg-fundo-esmeralda-500-10 border-linha-esmeralda-500-30 text-texto-principal"
                            : "bg-fundo-neutro-950-60 border-linha-2 text-texto-secundario-4 hover:border-linha-4"
                        }`}
                      >
                        <Icon
                          className={`size-5 ${ativo ? "text-texto-esmeralda-400" : "text-texto-secundario-2"}`}
                        />
                        <span className="font-black text-xs uppercase tracking-wide text-texto-principal">
                          {op.title}
                        </span>
                        <span className="text-[11px] text-texto-secundario-4 leading-relaxed">
                          {op.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* AVISO DE POSSÍVEL DUPLICATA — o pedido original: detectar que
                o jogador escolheu "Lançamento Novo" pra uma música que já
                existe no catálogo do artista dele, e oferecer trocar pra
                "Substituir" com a música já pré-selecionada. */}
                {possivelDuplicataChart && (
                  <div className="flex items-start gap-3 p-4 rounded-2xl border border-linha-ambar-500-30 bg-fundo-ambar-500-10">
                    <AlertTriangle className="size-5 text-texto-ambar-400 shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0 space-y-2">
                      <p className="text-xs text-texto-ambar-200 leading-relaxed">
                        Encontramos uma música parecida no seu catálogo:{" "}
                        <span className="font-black text-texto-principal">
                          {possivelDuplicataChart.artist} - {possivelDuplicataChart.title}
                        </span>
                        . Tem certeza que esse é um lançamento{" "}
                        <span className="font-black">novo</span>? Se não for, use "Substituir
                        Existente" pra não duplicar a música no chart.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setOpcaoChart(OPCOES_CHART[1].value);
                          setMusicaReferencia(possivelDuplicataChart);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-black text-texto-ambar-300 hover:text-texto-ambar-200 uppercase tracking-wide"
                      >
                        <Repeat2 className="size-3.5" />
                        Na verdade, é pra substituir essa música
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* SELEÇÃO DE MÚSICA EXISTENTE — obrigatório para (b) e (c) */}
              {opcaoChart !== OPCOES_CHART[0].value && (
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3">
                    {opcaoChart === OPCOES_CHART[1].value
                      ? "Qual música você quer substituir?"
                      : "A qual música lançada os comentários devem valer?"}
                  </label>
                  {musicaReferencia ? (
                    <div className="flex items-center justify-between gap-3 bg-fundo-esmeralda-500-10 border border-linha-esmeralda-500-30 rounded-xl px-4 py-3">
                      <span className="text-sm text-texto-principal font-bold truncate">
                        {musicaReferencia.artist} - {musicaReferencia.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setMusicaReferencia(null);
                          setMusicaReferenciaQuery("");
                        }}
                        className="text-xs font-bold text-texto-esmeralda-400 hover:text-texto-esmeralda-300 shrink-0"
                      >
                        Trocar
                      </button>
                    </div>
                  ) : (
                    <div className="relative">
                      <input
                        type="text"
                        value={musicaReferenciaQuery}
                        onChange={(e) => setMusicaReferenciaQuery(e.target.value)}
                        placeholder="Busque pelo título ou artista..."
                        className="w-full bg-veu-25 border border-linha rounded-xl px-4 py-3 backdrop-blur-sm text-sm text-texto-principal placeholder-neutral-500 focus:border-linha-esmeralda-500 focus:outline-none"
                      />
                      {musicaReferenciaQuery.trim().length > 0 && (
                        <div className="absolute z-10 mt-1 w-full max-h-56 overflow-y-auto bg-fundo-neutro-900 border border-linha rounded-xl shadow-2xl">
                          {myCatalogSongs
                            .filter((s) => {
                              const q = musicaReferenciaQuery.trim().toLowerCase();
                              return (
                                s.title?.toLowerCase().includes(q) ||
                                s.artist?.toLowerCase().includes(q)
                              );
                            })
                            .slice(0, 20)
                            .map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => {
                                  setMusicaReferencia(s);
                                  setMusicaReferenciaQuery("");
                                }}
                                className="w-full text-left px-4 py-2.5 text-xs text-texto-principal hover:bg-fundo-esmeralda-500-10 border-b border-linha-2 last:border-b-0"
                              >
                                <span className="font-bold">{s.artist}</span> - {s.title}
                              </button>
                            ))}
                          {myCatalogSongs.filter((s) => {
                            const q = musicaReferenciaQuery.trim().toLowerCase();
                            return (
                              s.title?.toLowerCase().includes(q) ||
                              s.artist?.toLowerCase().includes(q)
                            );
                          }).length === 0 && (
                            <p className="px-4 py-3 text-xs text-texto-secundario-2 italic">
                              Nenhuma música encontrada.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* PARTICIPANTES (FEAT) */}
              <div className="space-y-3">
                <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3">
                  Participantes (Feat / Artistas 2 a 6)
                </label>
                {participantes.map((part, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <ArtistaParticipanteInput
                      value={part}
                      onChange={(valor) => handleParticipanteChange(idx, valor)}
                      placeholder={`Artista participante #${idx + 2}`}
                      extras={knownArtists}
                      className="w-full bg-fundo-neutro-950 border border-linha rounded-xl px-4 py-2.5 text-sm text-texto-principal placeholder-neutral-500 focus:border-linha-esmeralda-500 focus:outline-none"
                    />
                    {participantes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveParticipante(idx)}
                        className="p-2.5 text-texto-vermelho-400 hover:bg-fundo-vermelho-500-10 rounded-xl border border-linha-vermelho-500-20 transition"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    )}
                  </div>
                ))}
                {participantes.length < 5 && (
                  <button
                    type="button"
                    onClick={handleAddParticipante}
                    className="inline-flex items-center gap-2 text-xs font-bold text-texto-esmeralda-400 hover:text-texto-esmeralda-300 transition"
                  >
                    <Plus className="size-4" />
                    <span>Adicionar Participante</span>
                  </button>
                )}
              </div>

              {/* UPLOAD DE ARQUIVOS COM BOTÕES EXATOS DA ESPECIFICAÇÃO */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-linha">
                {/* CAPA */}
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 block">
                    Capa do Lançamento
                  </label>
                  <div className="flex items-center gap-4 bg-fundo-neutro-950 p-4 rounded-2xl border border-linha">
                    {capaPreview ? (
                      <img
                        src={capaPreview}
                        alt="Capa Preview"
                        className="size-16 object-cover rounded-xl border border-linha"
                      />
                    ) : (
                      <div className="size-16 rounded-xl bg-fundo-neutro-900 border border-linha flex items-center justify-center text-texto-secundario-2">
                        <ImageIcon className="size-6" />
                      </div>
                    )}
                    <label className="cursor-pointer px-4 py-2.5 rounded-xl bg-fundo-neutro-800 hover:bg-fundo-neutro-700 text-texto-principal font-bold text-xs uppercase tracking-wider border border-linha transition inline-flex items-center gap-2">
                      <Upload className="size-4 text-texto-esmeralda-400" />
                      <span>Selecione a Capa</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => e.target.files?.[0] && handleCapaSelect(e.target.files[0])}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {/* ÁUDIO (LINK OU ARQUIVO) */}
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 block">
                    Arquivo de Áudio ou Link (YouTube / Drive)
                  </label>
                  <input
                    type="text"
                    value={mediaUrlInput}
                    onChange={(e) => setMediaUrlInput(e.target.value)}
                    placeholder="Cole o Link (YouTube, Google Drive, MP3 URL) ou selecione abaixo"
                    className="w-full bg-fundo-neutro-950 border border-linha rounded-xl px-4 py-2.5 text-xs text-texto-principal placeholder-neutral-500 focus:border-linha-esmeralda-500 focus:outline-none mb-2"
                  />
                  <div className="flex items-center gap-4 bg-fundo-neutro-950 p-4 rounded-2xl border border-linha">
                    <div className="size-16 rounded-xl bg-fundo-neutro-900 border border-linha flex items-center justify-center text-texto-secundario-2">
                      <FileVideo className="size-6" />
                    </div>
                    <label className="cursor-pointer px-4 py-2.5 rounded-xl bg-fundo-neutro-800 hover:bg-fundo-neutro-700 text-texto-principal font-bold text-xs uppercase tracking-wider border border-linha transition inline-flex items-center gap-2">
                      <Upload className="size-4 text-texto-esmeralda-400" />
                      <span>Upload de Arquivo local</span>
                      <input
                        type="file"
                        accept="audio/*,video/*"
                        onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {mediaFile && (
                    <p className="text-[11px] text-texto-esmeralda-400 truncate">
                      Selecionado: {mediaFile.name}
                    </p>
                  )}
                </div>
              </div>

              {/* LETRA DA MÚSICA */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 flex items-center gap-2">
                  <FileText className="size-4 text-texto-esmeralda-400" />
                  Letra da Música (Opcional)
                </label>
                <textarea
                  rows={4}
                  value={letraInput}
                  onChange={(e) => setLetraInput(e.target.value)}
                  placeholder="Cole aqui a letra completa da música..."
                  className="w-full bg-fundo-neutro-950 border border-linha rounded-xl p-4 text-xs text-texto-principal placeholder-neutral-500 focus:border-linha-esmeralda-500 focus:outline-none"
                />
              </div>

              {/* SHOP / INFO / VISUAL — opcional, ativado aqui já na criação */}
              <div>
                <label className="text-xs font-black uppercase tracking-wider text-texto-esmeralda-400 mb-3 flex items-center gap-2">
                  <Sparkles className="size-4 text-texto-esmeralda-400" />
                  Botões do Tópico (Opcional)
                </label>
                <ExtraMaterialEditor
                  value={extraMusica}
                  onChange={setExtraMusica}
                  folderType="materiaisMusica"
                  contexto={`${artistaResponsavel} ${nomeMusica}`.trim()}
                />
              </div>

              {/* BOTÃO PRINCIPAL DE ENVIO */}
              {exigeFocoMusica && !focoMusica && (
                <p className="text-[11px] font-bold text-texto-ambar-400 text-center">
                  Escolha o foco do lançamento.
                </p>
              )}
              <button
                type="submit"
                disabled={isSubmitting || (exigeFocoMusica && !focoMusica)}
                className="w-full px-3 py-4 rounded-2xl bg-fundo-esmeralda-500 hover:bg-fundo-esmeralda-400 text-black font-black text-sm uppercase tracking-wider shadow-xl shadow-fundo-esmeralda-500-20 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Sparkles className="size-5 shrink-0" />
                <span className="min-w-0 text-center">
                  {isSubmitting ? uploadProgress || "Enviando..." : "Publicar Lançamento de Música"}
                </span>
              </button>
            </form>
          )}

          {/* FORMULÁRIO DE VÍDEO */}
          {activeTab === "video" && (
            <form
              onSubmit={handleSubmitVideo}
              className="bg-white/[0.04] border border-linha rounded-3xl p-6 sm:p-8 space-y-6 backdrop-blur-2xl shadow-2xl shadow-veu-40"
            >
              {materialAntigo && (
                <div className="p-4 rounded-2xl bg-fundo-neutro-900-90 border border-linha-esmeralda-500-30 space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3">
                    Data real de lançamento
                  </label>
                  <input
                    type="date"
                    value={dataLancamentoAntigo}
                    onChange={(e) => setDataLancamentoAntigo(e.target.value)}
                    max={new Date().toISOString().slice(0, 10)}
                    className="w-full p-3 rounded-xl bg-fundo-neutro-950-60 border border-linha text-texto-principal text-sm"
                  />
                  <p className="text-[11px] text-texto-secundario-4">
                    Vídeo antigo só pode ser vinculado a uma música que já existe no catálogo —
                    selecione abaixo.
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 flex items-center gap-2">
                  <User className="size-4 text-texto-esmeralda-400" />
                  Artista Responsável
                </label>
                {profile?.associatedArtists && profile.associatedArtists.length > 0 ? (
                  <select
                    value={artistaResponsavel}
                    onChange={(e) => setArtistaResponsavel(e.target.value)}
                    className="w-full bg-veu-25 border border-linha rounded-xl px-4 py-3 backdrop-blur-sm text-sm text-texto-principal focus:border-linha-esmeralda-500 focus:outline-none"
                  >
                    {profile.associatedArtists.map((art) => (
                      <option key={art} value={art}>
                        {art}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={artistaResponsavel}
                    onChange={(e) => setArtistaResponsavel(e.target.value)}
                    placeholder="Ex: Taylor Swift"
                    className="w-full bg-veu-25 border border-linha rounded-xl px-4 py-3 backdrop-blur-sm text-sm text-texto-principal placeholder-neutral-500 focus:border-linha-esmeralda-500 focus:outline-none"
                  />
                )}
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 flex items-center gap-2">
                  <Tv className="size-4 text-texto-esmeralda-400" />
                  Título do Vídeo
                </label>
                <input
                  type="text"
                  value={tituloVideo}
                  onChange={(e) => setTituloVideo(e.target.value)}
                  placeholder="Ex: Entrevista Exclusiva no Empire Hub"
                  className="w-full bg-veu-25 border border-linha rounded-xl px-4 py-3 backdrop-blur-sm text-sm text-texto-principal placeholder-neutral-500 focus:border-linha-esmeralda-500 focus:outline-none"
                />
                <p className="text-[11px] text-texto-secundario-4 leading-relaxed">
                  Só o título — o artista já vem do campo acima e é adicionado automaticamente.
                  <br />
                  <span className="text-texto-esmeralda-400 font-bold">Certo:</span> "Entrevista Exclusiva"
                  <span className="text-texto-neutro-600">
                    {" "}
                    → vira "Taylor Swift - Entrevista Exclusiva"
                  </span>
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3">
                  Categoria / Tipo de Vídeo
                </label>
                <select
                  value={categoriaVideo}
                  onChange={(e) => {
                    const novaCategoria = e.target.value;
                    setCategoriaVideo(novaCategoria);
                    // Music Video só aceita 1 música — se já tinha mais de uma
                    // selecionada num outro tipo, mantém só a primeira.
                    if (novaCategoria === "Music Video") {
                      setMusicasVinculadas((prev) => prev.slice(0, 1));
                    }
                    if (!CATEGORIAS_COM_PROGRAMA_EMPIRE_TV.includes(novaCategoria)) {
                      setLancarNoProgramaEmpireTv(false);
                      setDataProgramaEmpireTv("");
                    }
                    // O Wrapped só existe na Performance.
                    if (!mostrarWrapped2026(novaCategoria)) {
                      setGuardarNoWrapped2026(false);
                    }
                  }}
                  className="w-full bg-veu-25 border border-linha rounded-xl px-4 py-3 backdrop-blur-sm text-sm text-texto-principal focus:border-linha-esmeralda-500 focus:outline-none"
                >
                  {CATEGORIAS_VIDEO.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Enquanto marcado o bloco fica, mesmo passadas as 21:00: quem marcou
                  antes do prazo e enviou depois precisa poder desmarcar. */}
              {blocoWrapped2026Visivel(categoriaVideo, guardarNoWrapped2026) && (
                <div className="space-y-2 bg-veu-20 border border-linha rounded-xl p-4">
                  <label className="flex items-center gap-2 text-xs font-bold text-texto-principal cursor-pointer">
                    <input
                      type="checkbox"
                      checked={guardarNoWrapped2026}
                      onChange={(e) => {
                        setGuardarNoWrapped2026(e.target.checked);
                        // Exclusivo com o programa da Empire TV.
                        if (e.target.checked) {
                          setLancarNoProgramaEmpireTv(false);
                          setDataProgramaEmpireTv("");
                        }
                      }}
                      className="size-4 accent-emerald-500"
                    />
                    Guardar para o Wrapped 2026
                  </label>
                  <p className="text-[11px] text-texto-secundario-4">
                    {wrapped2026Expirado(categoriaVideo, guardarNoWrapped2026)
                      ? "O prazo fechou às 21:00. Desmarque aqui pra publicar o vídeo agora."
                      : rotuloPrazoWrapped2026()}
                  </p>
                  {guardarNoWrapped2026 && !wrapped2026Expirado(categoriaVideo, guardarNoWrapped2026) && (
                    <p className="text-[11px] text-texto-secundario-4">
                      O vídeo não é publicado agora — fica guardado até o Admin publicar no Wrapped
                      2026, mantendo seus dados e sua autoria.
                    </p>
                  )}
                </div>
              )}

              {CATEGORIAS_COM_PROGRAMA_EMPIRE_TV.includes(categoriaVideo) && (
                <div className="space-y-2 bg-veu-20 border border-linha rounded-xl p-4">
                  <label className="flex items-center gap-2 text-xs font-bold text-texto-principal cursor-pointer">
                    <input
                      type="checkbox"
                      checked={lancarNoProgramaEmpireTv}
                      onChange={(e) => {
                        setLancarNoProgramaEmpireTv(e.target.checked);
                        if (e.target.checked) setGuardarNoWrapped2026(false);
                      }}
                      className="size-4 accent-emerald-500"
                    />
                    Lançar em um programa dessa semana?
                  </label>
                  {lancarNoProgramaEmpireTv && (
                    <div className="space-y-1.5 pt-1">
                      <label className="text-[11px] text-texto-secundario-4">
                        Data do programa
                      </label>
                      <input
                        type="date"
                        value={dataProgramaEmpireTv}
                        onChange={(e) => setDataProgramaEmpireTv(e.target.value)}
                        className="w-full bg-veu-25 border border-linha rounded-xl px-4 py-2.5 text-sm text-texto-principal focus:border-linha-esmeralda-500 focus:outline-none"
                      />
                      <p className="text-[11px] text-texto-secundario-4">
                        O vídeo não é publicado agora — fica pendente até o Admin da Empire TV
                        aprovar e liberar o tópico, mantendo seus dados e sua autoria.
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 flex items-center gap-2">
                  <Music className="size-4 text-texto-esmeralda-400" />
                  Música(s) Vinculada(s){" "}
                  {lancarNoProgramaEmpireTv || guardarNoWrapped2026
                    ? "(opcional — o Admin preenche antes de publicar, se faltar)"
                    : categoriaVideo === "Music Video"
                      ? "(1 obrigatória)"
                      : `(1 a ${maxMusicasVinculadas} obrigatórias)`}
                </label>
                {musicasVinculadas.length > 0 && (
                  <div className="space-y-1.5">
                    {musicasVinculadas.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-3 bg-fundo-esmeralda-500-10 border border-linha-esmeralda-500-30 rounded-xl px-4 py-3"
                      >
                        <span className="text-sm text-texto-principal font-bold truncate">
                          {s.artist} - {s.title}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setMusicasVinculadas((prev) => prev.filter((m) => m.id !== s.id))
                          }
                          className="text-xs font-bold text-texto-esmeralda-400 hover:text-texto-esmeralda-300 shrink-0"
                        >
                          Remover
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {musicasVinculadas.length < maxMusicasVinculadas && (
                  <div className="relative">
                    <input
                      type="text"
                      value={musicaVinculadaQuery}
                      onChange={(e) => setMusicaVinculadaQuery(e.target.value)}
                      placeholder="Busque pelo título ou artista da música lançada..."
                      className="w-full bg-veu-25 border border-linha rounded-xl px-4 py-3 backdrop-blur-sm text-sm text-texto-principal placeholder-neutral-500 focus:border-linha-esmeralda-500 focus:outline-none"
                    />
                    {musicaVinculadaQuery.trim().length > 0 && (
                      <div className="absolute z-10 mt-1 w-full max-h-56 overflow-y-auto bg-fundo-neutro-900 border border-linha rounded-xl shadow-2xl">
                        {mySongsParaVideo
                          .filter((s) => {
                            const q = musicaVinculadaQuery.trim().toLowerCase();
                            const jaSelecionada = musicasVinculadas.some((m) => m.id === s.id);
                            return (
                              !jaSelecionada &&
                              (s.title?.toLowerCase().includes(q) ||
                                s.artist?.toLowerCase().includes(q))
                            );
                          })
                          .slice(0, 20)
                          .map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                setMusicasVinculadas((prev) => [...prev, s]);
                                setMusicaVinculadaQuery("");
                              }}
                              className="w-full text-left px-4 py-2.5 text-xs text-texto-principal hover:bg-fundo-esmeralda-500-10 border-b border-linha-2 last:border-b-0"
                            >
                              <span className="font-bold">{s.artist}</span> - {s.title}
                            </button>
                          ))}
                        {mySongsParaVideo.filter((s) => {
                          const q = musicaVinculadaQuery.trim().toLowerCase();
                          const jaSelecionada = musicasVinculadas.some((m) => m.id === s.id);
                          return (
                            !jaSelecionada &&
                            (s.title?.toLowerCase().includes(q) ||
                              s.artist?.toLowerCase().includes(q))
                          );
                        }).length === 0 && (
                          <p className="px-4 py-3 text-xs text-texto-secundario-2 italic">
                            Nenhuma música encontrada.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {categoriaVideo === "Music Video" && (
                  <p className="text-[11px] text-texto-secundario-4">
                    Ao publicar, a linha dessa música na aba de Pontos será marcada como videoclipe
                    lançado.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 flex items-center gap-2">
                  <FileText className="size-4 text-texto-esmeralda-400" />
                  Descrição do Vídeo (Opcional)
                </label>
                <textarea
                  rows={3}
                  value={descricaoInput}
                  onChange={(e) => setDescricaoInput(e.target.value)}
                  placeholder="Descreva detalhes, sinopse ou contexto do vídeo..."
                  className="w-full bg-fundo-neutro-950 border border-linha rounded-xl p-4 text-xs text-texto-principal placeholder-neutral-500 focus:border-linha-esmeralda-500 focus:outline-none"
                />
              </div>

              {/* PARTICIPANTES */}
              <div className="space-y-3">
                <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3">
                  Participantes (Artistas 2 a 6)
                </label>
                {participantes.map((part, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <ArtistaParticipanteInput
                      value={part}
                      onChange={(valor) => handleParticipanteChange(idx, valor)}
                      placeholder={`Participante #${idx + 2}`}
                      extras={knownArtists}
                      className="w-full bg-fundo-neutro-950 border border-linha rounded-xl px-4 py-2.5 text-sm text-texto-principal placeholder-neutral-500 focus:border-linha-esmeralda-500 focus:outline-none"
                    />
                    {participantes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveParticipante(idx)}
                        className="p-2.5 text-texto-vermelho-400 hover:bg-fundo-vermelho-500-10 rounded-xl border border-linha-vermelho-500-20 transition"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    )}
                  </div>
                ))}
                {participantes.length < 5 && (
                  <button
                    type="button"
                    onClick={handleAddParticipante}
                    className="inline-flex items-center gap-2 text-xs font-bold text-texto-esmeralda-400 hover:text-texto-esmeralda-300 transition"
                  >
                    <Plus className="size-4" />
                    <span>Adicionar Participante</span>
                  </button>
                )}
              </div>

              {/* UPLOAD DE ARQUIVOS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-linha">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 block">
                    Capa do Vídeo / Thumbnail
                  </label>
                  <div className="flex items-center gap-4 bg-fundo-neutro-950 p-4 rounded-2xl border border-linha">
                    {capaPreview ? (
                      <img
                        src={capaPreview}
                        alt="Capa Preview"
                        className="size-16 object-cover rounded-xl border border-linha"
                      />
                    ) : (
                      <div className="size-16 rounded-xl bg-fundo-neutro-900 border border-linha flex items-center justify-center text-texto-secundario-2">
                        <ImageIcon className="size-6" />
                      </div>
                    )}
                    <label className="cursor-pointer px-4 py-2.5 rounded-xl bg-fundo-neutro-800 hover:bg-fundo-neutro-700 text-texto-principal font-bold text-xs uppercase tracking-wider border border-linha transition inline-flex items-center gap-2">
                      <Upload className="size-4 text-texto-esmeralda-400" />
                      <span>Selecione a Capa</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          if (!f) return;
                          const cropped = await cropCapaVideo(f);
                          if (cropped) handleCapaSelect(cropped);
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 block">
                    Arquivo ou Link do Vídeo (YouTube / Drive)
                  </label>
                  <input
                    type="text"
                    value={mediaUrlInput}
                    onChange={(e) => setMediaUrlInput(e.target.value)}
                    placeholder="Cole o Link (YouTube, Drive, MP4 URL) ou selecione abaixo"
                    className="w-full bg-fundo-neutro-950 border border-linha rounded-xl px-4 py-2.5 text-xs text-texto-principal placeholder-neutral-500 focus:border-linha-esmeralda-500 focus:outline-none mb-2"
                  />
                  <div className="flex items-center gap-4 bg-fundo-neutro-950 p-4 rounded-2xl border border-linha">
                    <div className="size-16 rounded-xl bg-fundo-neutro-900 border border-linha flex items-center justify-center text-texto-secundario-2">
                      <FileVideo className="size-6" />
                    </div>
                    <label className="cursor-pointer px-4 py-2.5 rounded-xl bg-fundo-neutro-800 hover:bg-fundo-neutro-700 text-texto-principal font-bold text-xs uppercase tracking-wider border border-linha transition inline-flex items-center gap-2">
                      <Upload className="size-4 text-texto-esmeralda-400" />
                      <span>Upload de Arquivo</span>
                      <input
                        type="file"
                        accept="video/*"
                        onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {mediaFile && (
                    <p className="text-[11px] text-texto-esmeralda-400 truncate">
                      Selecionado: {mediaFile.name}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-4 rounded-2xl bg-fundo-esmeralda-500 hover:bg-fundo-esmeralda-400 text-black font-black text-sm uppercase tracking-wider shadow-xl shadow-fundo-esmeralda-500-20 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Sparkles className="size-5" />
                <span>
                  {isSubmitting
                    ? uploadProgress || "Enviando..."
                    : categoriaVideo === "Music Video"
                      ? "Publicar Music Video"
                      : "Publicar Vídeo"}
                </span>
              </button>
            </form>
          )}

          {/* FORMULÁRIO DE ÁLBUM */}
          {activeTab === "album" && (
            <div className="space-y-6">
              {materialAntigo ? (
                <div className="p-4 rounded-2xl bg-fundo-esmeralda-500-10 border border-linha-esmeralda-500-30 text-texto-principal">
                  <span className="text-xs font-bold">
                    Material <span className="text-texto-esmeralda-400">Antigo</span> — a data real de
                    lançamento abaixo é obrigatória; o álbum entra nos charts já na semana
                    correspondente a ela (em vez de estrear na semana 1), e todas as faixas entram
                    como pendentes.
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAlbumObjetivo("a");
                    setAlbumRetroativo((v) => !v);
                  }}
                  className={`w-full flex items-center justify-between p-4 rounded-2xl border transition-colors ${
                    albumRetroativo
                      ? "bg-fundo-esmeralda-500-20 border-linha-esmeralda-500 text-texto-principal"
                      : "bg-fundo-esmeralda-500-10 border-linha-esmeralda-500-30 text-texto-principal hover:bg-fundo-esmeralda-500-20"
                  }`}
                >
                  <span className="text-xs font-bold text-left">
                    Tem um álbum <span className="text-texto-esmeralda-400">retroativo</span> pra cadastrar?
                    Ele vira tópico no fórum e entra nos charts na semana certa.
                  </span>
                  <span className="text-[11px] font-black uppercase text-texto-esmeralda-400 shrink-0 ml-3">
                    {albumRetroativo ? "Ativado ✓" : "Ativar →"}
                  </span>
                </button>
              )}

              {(albumRetroativo || materialAntigo) && (
                <div className="p-4 rounded-2xl bg-fundo-neutro-900-90 border border-linha-esmeralda-500-30 space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3">
                    Data real de lançamento
                  </label>
                  <input
                    type="date"
                    value={materialAntigo ? dataLancamentoAntigo : dataLancamentoRetroativo}
                    onChange={(e) =>
                      materialAntigo
                        ? setDataLancamentoAntigo(e.target.value)
                        : setDataLancamentoRetroativo(e.target.value)
                    }
                    max={new Date().toISOString().slice(0, 10)}
                    className="w-full p-3 rounded-xl bg-fundo-neutro-950-60 border border-linha text-texto-principal text-sm"
                  />
                  {!materialAntigo && (
                    <p className="text-[11px] text-texto-secundario-4">
                      O álbum entra nos charts já na semana correspondente a essa data (em vez de
                      estrear na semana 1), e todas as faixas entram como pendentes — você relança
                      cada uma quando quiser.
                    </p>
                  )}
                </div>
              )}

              {/* OBJETIVO */}
              <div className="bg-fundo-neutro-900-90 border border-linha rounded-3xl p-6 sm:p-8 space-y-2 backdrop-blur-md">
                <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3">
                  O que você quer fazer?
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div
                    onClick={() => setAlbumObjetivo("a")}
                    className={`p-4 rounded-2xl border cursor-pointer transition flex flex-col justify-between ${
                      albumObjetivo === "a"
                        ? "bg-fundo-esmeralda-500-10 border-linha-esmeralda-500 text-texto-principal"
                        : "bg-fundo-neutro-950-60 border-linha-2 text-texto-secundario-4 hover:border-linha-4"
                    }`}
                  >
                    <span className="font-bold text-xs text-texto-principal mb-1">Registrar</span>
                    <span className="text-[11px] text-texto-secundario-4">
                      Cadastra um álbum novo com suas faixas.
                    </span>
                  </div>
                  <div
                    onClick={() => setAlbumObjetivo("b")}
                    className={`p-4 rounded-2xl border cursor-pointer transition flex flex-col justify-between ${
                      albumObjetivo === "b"
                        ? "bg-fundo-esmeralda-500-10 border-linha-esmeralda-500 text-texto-principal"
                        : "bg-fundo-neutro-950-60 border-linha-2 text-texto-secundario-4 hover:border-linha-4"
                    }`}
                  >
                    <span className="font-bold text-xs text-texto-principal mb-1">Substituir nos Charts</span>
                    <span className="text-[11px] text-texto-secundario-4">
                      Troca capa, encarte e/ou adiciona faixas a um álbum já lançado.
                    </span>
                  </div>
                </div>
              </div>

              {albumObjetivo === "a" && (
                <form
                  onSubmit={handleSubmitAlbum}
                  className="bg-white/[0.04] border border-linha rounded-3xl p-6 sm:p-8 space-y-6 backdrop-blur-2xl shadow-2xl shadow-veu-40"
                >
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 flex items-center gap-2">
                      <User className="size-4 text-texto-esmeralda-400" />
                      Artista do Álbum
                    </label>
                    {profile?.associatedArtists && profile.associatedArtists.length > 0 ? (
                      <select
                        value={artistaResponsavel}
                        onChange={(e) => setArtistaResponsavel(e.target.value)}
                        className="w-full bg-veu-25 border border-linha rounded-xl px-4 py-3 backdrop-blur-sm text-sm text-texto-principal focus:border-linha-esmeralda-500 focus:outline-none"
                      >
                        {profile.associatedArtists.map((art) => (
                          <option key={art} value={art}>
                            {art}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={artistaResponsavel}
                        onChange={(e) => setArtistaResponsavel(e.target.value)}
                        placeholder="Ex: Taylor Swift"
                        className="w-full bg-veu-25 border border-linha rounded-xl px-4 py-3 backdrop-blur-sm text-sm text-texto-principal placeholder-neutral-500 focus:border-linha-esmeralda-500 focus:outline-none"
                      />
                    )}
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 flex items-center gap-2">
                      <Disc className="size-4 text-texto-esmeralda-400" />
                      Título do Álbum
                    </label>
                    <input
                      type="text"
                      value={tituloAlbum}
                      onChange={(e) => setTituloAlbum(e.target.value)}
                      placeholder="Ex: Midnights"
                      className="w-full bg-veu-25 border border-linha rounded-xl px-4 py-3 backdrop-blur-sm text-sm text-texto-principal placeholder-neutral-500 focus:border-linha-esmeralda-500 focus:outline-none"
                    />
                    <p className="text-[11px] text-texto-secundario-4 leading-relaxed">
                      Só o título — o artista já vem do campo acima e é adicionado automaticamente.
                      <br />
                      <span className="text-texto-esmeralda-400 font-bold">Certo:</span> "Midnights"
                      <span className="text-texto-neutro-600"> → vira "Taylor Swift - Midnights"</span>
                    </p>
                  </div>

                  {/* TIPO DO ÁLBUM */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3">
                      Tipo
                    </label>
                    <select
                      value={tipoAlbum}
                      onChange={(e) => setTipoAlbum(e.target.value)}
                      className="w-full bg-veu-25 border border-linha rounded-xl px-4 py-3 backdrop-blur-sm text-sm text-texto-principal focus:border-linha-esmeralda-500 focus:outline-none"
                    >
                      {TIPOS_ALBUM.map((tipo) => (
                        <option key={tipo} value={tipo}>
                          {tipo}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* QUANTIDADE DE FAIXAS — os spinners nativos do input number são
              minúsculos e difíceis de tocar no celular; um stepper com
              botões grandes de +/- resolve isso, mantendo o campo digitável
              pra quem preferir digitar direto. */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 flex items-center gap-2">
                      <ListMusic className="size-4 text-texto-esmeralda-400" />
                      Quantidade de Faixas ({totalFaixasCount})
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setTotalFaixasCount((n) => Math.max(1, n - 1))}
                        disabled={totalFaixasCount <= 1}
                        className="size-11 shrink-0 rounded-xl bg-fundo-neutro-950 border border-linha text-texto-principal flex items-center justify-center active:scale-95 transition-transform disabled:opacity-30 disabled:active:scale-100"
                        aria-label="Diminuir quantidade de faixas"
                      >
                        <Minus className="size-4" />
                      </button>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={30}
                        value={totalFaixasCount}
                        onChange={(e) =>
                          setTotalFaixasCount(Math.max(1, parseInt(e.target.value, 10) || 1))
                        }
                        className="w-16 text-center bg-fundo-neutro-950 border border-linha rounded-xl px-2 py-2.5 text-sm text-texto-principal focus:border-linha-esmeralda-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setTotalFaixasCount((n) => Math.min(30, n + 1))}
                        disabled={totalFaixasCount >= 30}
                        className="size-11 shrink-0 rounded-xl bg-fundo-neutro-950 border border-linha text-texto-principal flex items-center justify-center active:scale-95 transition-transform disabled:opacity-30 disabled:active:scale-100"
                        aria-label="Aumentar quantidade de faixas"
                      >
                        <Plus className="size-4" />
                      </button>
                    </div>
                  </div>

                  {/* TRACKLIST CONFIG */}
                  <div className="space-y-3 bg-fundo-neutro-950-60 p-4 rounded-2xl border border-linha-2 max-h-[32rem] overflow-y-auto">
                    <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 block">
                      Lista de Faixas do Álbum
                    </label>
                    {TIPOS_ALBUM_MULTIDISCO.includes(tipoAlbum) && (
                      <p className="text-[11px] text-texto-secundario-4 leading-relaxed -mt-1">
                        Álbum com mais de um disco (Deluxe/Edição Especial): marque o número do
                        disco de cada faixa abaixo — a posição reinicia em 1 a cada disco, igual
                        no Spotify.
                      </p>
                    )}
                    {faixasConfig.map((faixa, idx) => {
                      const discoAtual = faixa.disco && faixa.disco > 0 ? faixa.disco : 1;
                      const discoAnterior =
                        idx > 0
                          ? (faixasConfig[idx - 1].disco && faixasConfig[idx - 1].disco! > 0
                              ? faixasConfig[idx - 1].disco!
                              : 1)
                          : null;
                      const mostraMultidisco = TIPOS_ALBUM_MULTIDISCO.includes(tipoAlbum);
                      const mostraCabecalhoDisco =
                        mostraMultidisco && (idx === 0 || discoAtual !== discoAnterior);
                      return (
                        <div key={idx}>
                          {mostraCabecalhoDisco && (
                            <p className="text-xs font-black uppercase tracking-wider text-texto-esmeralda-400 mt-3 mb-1">
                              Disco {discoAtual}
                            </p>
                          )}
                          {mostraMultidisco && (
                            <div className="flex items-center gap-2 mb-1.5">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-texto-secundario-2">
                                Disco desta faixa
                              </span>
                              <input
                                type="number"
                                min={1}
                                max={20}
                                value={discoAtual}
                                onChange={(e) => {
                                  const novoDisco = Math.max(1, parseInt(e.target.value, 10) || 1);
                                  const updated = [...faixasConfig];
                                  updated[idx] = { ...updated[idx], disco: novoDisco };
                                  setFaixasConfig(updated);
                                }}
                                className="w-14 text-center bg-fundo-neutro-950 border border-linha rounded-lg px-1 py-1 text-xs text-texto-principal focus:border-linha-esmeralda-500 focus:outline-none"
                              />
                            </div>
                          )}
                          <FaixaEditor
                            faixa={faixa}
                            myChartSongs={myChartSongs}
                            focoObrigatorio={faixaExigeFoco(faixa, albumRetroativo)}
                            onChange={(patch) => {
                              const updated = [...faixasConfig];
                              updated[idx] = { ...updated[idx], ...patch };
                              setFaixasConfig(updated);
                            }}
                          />
                        </div>
                      );
                    })}
                  </div>

                  {/* UPLOAD DA CAPA E ENCARTES */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-linha">
                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 block">
                        Capa do Álbum
                      </label>
                      <div className="flex items-center gap-4 bg-fundo-neutro-950 p-4 rounded-2xl border border-linha">
                        {capaPreview ? (
                          <img
                            src={capaPreview}
                            alt="Capa Preview"
                            className="size-16 object-cover rounded-xl border border-linha"
                          />
                        ) : (
                          <div className="size-16 rounded-xl bg-fundo-neutro-900 border border-linha flex items-center justify-center text-texto-secundario-2">
                            <ImageIcon className="size-6" />
                          </div>
                        )}
                        <label className="cursor-pointer px-4 py-2.5 rounded-xl bg-fundo-neutro-800 hover:bg-fundo-neutro-700 text-texto-principal font-bold text-xs uppercase tracking-wider border border-linha transition inline-flex items-center gap-2">
                          <Upload className="size-4 text-texto-esmeralda-400" />
                          <span>Selecione a Capa</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) =>
                              e.target.files?.[0] && handleCapaSelect(e.target.files[0])
                            }
                            className="hidden"
                          />
                        </label>
                      </div>
                      {/* Alternativa de emergência: se o upload do arquivo
                          travar sem erro, cola o link direto (mesmo padrão
                          já usado pra faixa de música) e publica sem
                          depender do upload. */}
                      <input
                        type="text"
                        value={capaUrlAlbumInput}
                        onChange={(e) => setCapaUrlAlbumInput(e.target.value)}
                        placeholder="Ou cole o link da capa (Drive) aqui"
                        className="w-full px-3 py-2 rounded-xl bg-fundo-neutro-950 border border-linha text-xs text-texto-principal placeholder:text-texto-neutro-600 focus:outline-none focus:border-linha-esmeralda-500-50"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 block">
                        Encartes / Imagens Adicionais
                      </label>
                      <div className="flex items-center gap-4 bg-fundo-neutro-950 p-4 rounded-2xl border border-linha">
                        <div className="size-16 rounded-xl bg-fundo-neutro-900 border border-linha flex items-center justify-center text-texto-secundario-2">
                          <ImageIcon className="size-6" />
                        </div>
                        <label className="cursor-pointer px-4 py-2.5 rounded-xl bg-fundo-neutro-800 hover:bg-fundo-neutro-700 text-texto-principal font-bold text-xs uppercase tracking-wider border border-linha transition inline-flex items-center gap-2">
                          <Upload className="size-4 text-texto-esmeralda-400" />
                          <span>Selecione os Encartes (Fotos)</span>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={(e) =>
                              e.target.files && setEncartesFiles(Array.from(e.target.files))
                            }
                            className="hidden"
                          />
                        </label>
                      </div>
                      {encartesFiles.length > 0 && (
                        <p className="text-[11px] text-texto-esmeralda-400">
                          {encartesFiles.length} encarte(s) selecionado(s)
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-texto-esmeralda-400 mb-3 flex items-center gap-2">
                      <Sparkles className="size-4 text-texto-esmeralda-400" />
                      Botões do Tópico (Opcional)
                    </label>
                    <ExtraMaterialEditor
                      value={extraAlbum}
                      onChange={setExtraAlbum}
                      folderType="materiaisAlbum"
                      contexto={`${artistaResponsavel} ${tituloAlbum}`.trim()}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-4 rounded-2xl bg-fundo-esmeralda-500 hover:bg-fundo-esmeralda-400 text-black font-black text-sm uppercase tracking-wider shadow-xl shadow-fundo-esmeralda-500-20 transition flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Sparkles className="size-5" />
                    <span>
                      {isSubmitting
                        ? uploadProgress || "Enviando..."
                        : albumRetroativo
                          ? "Publicar Álbum Retroativo"
                          : "Publicar Lançamento"}
                    </span>
                  </button>
                </form>
              )}

              {albumObjetivo === "b" && (
                <form
                  onSubmit={handleSubstituirAlbum}
                  className="bg-white/[0.04] border border-linha rounded-3xl p-6 sm:p-8 space-y-6 backdrop-blur-2xl shadow-2xl shadow-veu-40"
                >
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 flex items-center gap-2">
                      <Disc className="size-4 text-texto-esmeralda-400" />
                      Qual álbum você quer substituir?
                    </label>
                    {albumSubstSelecionado ? (
                      <div className="flex items-center justify-between gap-3 bg-fundo-esmeralda-500-10 border border-linha-esmeralda-500-30 rounded-xl px-4 py-3">
                        <span className="text-sm text-texto-principal font-bold truncate">
                          {albumSubstSelecionado.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setAlbumSubstSelecionado(null);
                            setAlbumSubstQuery("");
                            setEncarteAtual([]);
                          }}
                          className="text-xs font-bold text-texto-esmeralda-400 hover:text-texto-esmeralda-300 shrink-0"
                        >
                          Trocar
                        </button>
                      </div>
                    ) : (
                      <div className="relative">
                        <input
                          type="text"
                          value={albumSubstQuery}
                          onChange={(e) => setAlbumSubstQuery(e.target.value)}
                          placeholder="Busque pelo título do álbum já lançado..."
                          className="w-full bg-veu-25 border border-linha rounded-xl px-4 py-3 backdrop-blur-sm text-sm text-texto-principal placeholder-neutral-500 focus:border-linha-esmeralda-500 focus:outline-none"
                        />
                        {albumSubstQuery.trim().length > 0 && (
                          <div className="absolute z-10 mt-1 w-full max-h-56 overflow-y-auto bg-fundo-neutro-900 border border-linha rounded-xl shadow-2xl">
                            {myAlbuns
                              .filter((a) =>
                                a.label
                                  .toLowerCase()
                                  .includes(albumSubstQuery.trim().toLowerCase()),
                              )
                              .slice(0, 20)
                              .map((a) => (
                                <button
                                  key={a.topicId}
                                  type="button"
                                  onClick={() => {
                                    setAlbumSubstSelecionado(a);
                                    setAlbumSubstQuery("");
                                    setEncarteAtual(a.encarte || []);
                                  }}
                                  className="w-full text-left px-4 py-2.5 text-xs text-texto-principal hover:bg-fundo-esmeralda-500-10 border-b border-linha-2 last:border-b-0"
                                >
                                  {a.label}
                                </button>
                              ))}
                            {myAlbuns.filter((a) =>
                              a.label.toLowerCase().includes(albumSubstQuery.trim().toLowerCase()),
                            ).length === 0 && (
                              <p className="px-4 py-3 text-xs text-texto-secundario-2 italic">
                                Nenhum álbum encontrado.
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {albumSubstSelecionado && (
                    <>
                      {/* NOVAS FAIXAS */}
                      <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 flex items-center gap-2">
                          <ListMusic className="size-4 text-texto-esmeralda-400" />
                          Adicionar Faixas Novas (Opcional) ({substNovasFaixasCount})
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={30}
                          value={substNovasFaixasCount}
                          onChange={(e) =>
                            setSubstNovasFaixasCount(Math.max(0, parseInt(e.target.value, 10) || 0))
                          }
                          className="w-32 bg-fundo-neutro-950 border border-linha rounded-xl px-4 py-2.5 text-sm text-texto-principal focus:border-linha-esmeralda-500 focus:outline-none"
                        />
                      </div>

                      {substNovasFaixasCount > 0 && (
                        <div className="space-y-3 bg-fundo-neutro-950-60 p-4 rounded-2xl border border-linha-2 max-h-[32rem] overflow-y-auto">
                          {substNovasFaixas.map((faixa, idx) => (
                            <FaixaEditor
                              key={idx}
                              faixa={faixa}
                              myChartSongs={myChartSongs}
                              focoObrigatorio={faixaExigeFoco(faixa)}
                              onChange={(patch) => {
                                const updated = [...substNovasFaixas];
                                updated[idx] = { ...updated[idx], ...patch };
                                setSubstNovasFaixas(updated);
                              }}
                            />
                          ))}
                        </div>
                      )}

                      {/* NOVA CAPA E ENCARTES */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-linha">
                        <div className="space-y-2">
                          <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 block">
                            Nova Capa (Opcional)
                          </label>
                          <div className="flex items-center gap-4 bg-fundo-neutro-950 p-4 rounded-2xl border border-linha">
                            {capaPreview ? (
                              <img
                                src={capaPreview}
                                alt="Capa Preview"
                                className="size-16 object-cover rounded-xl border border-linha"
                              />
                            ) : (
                              <div className="size-16 rounded-xl bg-fundo-neutro-900 border border-linha flex items-center justify-center text-texto-secundario-2">
                                <ImageIcon className="size-6" />
                              </div>
                            )}
                            <label className="cursor-pointer px-4 py-2.5 rounded-xl bg-fundo-neutro-800 hover:bg-fundo-neutro-700 text-texto-principal font-bold text-xs uppercase tracking-wider border border-linha transition inline-flex items-center gap-2">
                              <Upload className="size-4 text-texto-esmeralda-400" />
                              <span>Selecione a Capa</span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) =>
                                  e.target.files?.[0] && handleCapaSelect(e.target.files[0])
                                }
                                className="hidden"
                              />
                            </label>
                          </div>
                          <input
                            type="text"
                            value={capaUrlAlbumInput}
                            onChange={(e) => setCapaUrlAlbumInput(e.target.value)}
                            placeholder="Ou cole o link da nova capa (Drive) aqui"
                            className="w-full px-3 py-2 rounded-xl bg-fundo-neutro-950 border border-linha text-xs text-texto-principal placeholder:text-texto-neutro-600 focus:outline-none focus:border-linha-esmeralda-500-50"
                          />
                        </div>

                        <div className="space-y-2">
                          <label className="text-xs font-bold uppercase tracking-wider text-texto-secundario-3 block">
                            Encarte
                          </label>
                          {encarteAtual.length > 0 && (
                            <div className="grid grid-cols-4 gap-2 mb-2">
                              {encarteAtual.map((url, i) => (
                                <div
                                  key={`${url}-${i}`}
                                  className="relative aspect-square rounded-lg overflow-hidden border border-linha bg-fundo-neutro-900"
                                >
                                  <img
                                    src={driveImg(url, 200)}
                                    alt={`Encarte ${i + 1}`}
                                    className="w-full h-full object-cover"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEncarteAtual((prev) => prev.filter((_, idx) => idx !== i))
                                    }
                                    className="absolute top-1 right-1 size-6 rounded-full bg-veu-70 text-texto-vermelho-400 grid place-items-center hover:bg-veu-90"
                                    title="Remover essa imagem do encarte"
                                  >
                                    <Trash2 className="size-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                          <label className="text-[11px] text-texto-secundario-2 block">
                            Adicionar imagens novas:
                          </label>
                          <div className="flex items-center gap-4 bg-fundo-neutro-950 p-4 rounded-2xl border border-linha">
                            <div className="size-16 rounded-xl bg-fundo-neutro-900 border border-linha flex items-center justify-center text-texto-secundario-2">
                              <ImageIcon className="size-6" />
                            </div>
                            <label className="cursor-pointer px-4 py-2.5 rounded-xl bg-fundo-neutro-800 hover:bg-fundo-neutro-700 text-texto-principal font-bold text-xs uppercase tracking-wider border border-linha transition inline-flex items-center gap-2">
                              <Upload className="size-4 text-texto-esmeralda-400" />
                              <span>Selecione os Encartes (Fotos)</span>
                              <input
                                type="file"
                                accept="image/*"
                                multiple
                                onChange={(e) =>
                                  e.target.files && setEncartesFiles(Array.from(e.target.files))
                                }
                                className="hidden"
                              />
                            </label>
                          </div>
                          {encartesFiles.length > 0 && (
                            <p className="text-[11px] text-texto-esmeralda-400">
                              {encartesFiles.length} encarte(s) selecionado(s)
                            </p>
                          )}
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full py-4 rounded-2xl bg-fundo-esmeralda-500 hover:bg-fundo-esmeralda-400 text-black font-black text-sm uppercase tracking-wider shadow-xl shadow-fundo-esmeralda-500-20 transition flex items-center justify-center gap-2 disabled:opacity-50"
                      >
                        <Sparkles className="size-5" />
                        <span>
                          {isSubmitting ? uploadProgress || "Enviando..." : "Salvar Alterações"}
                        </span>
                      </button>
                    </>
                  )}
                </form>
              )}
            </div>
          )}
        </>
      )}

      {/* MODAL DE EDIÇÃO */}
      <EditModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        associatedArtists={profile?.associatedArtists || []}
        defaultArtist={artistaResponsavel}
      />

      {lancarFaixaAlbumOpen && (
        <LancarFaixaAlbumModal
          associatedArtists={profile?.associatedArtists || []}
          defaultArtist={artistaResponsavel}
          nomeJogador={profile?.playerName || telegramUser?.name || "Jogador"}
          jogadorId={telegramUser?.id ? String(telegramUser.id) : ""}
          onClose={() => setLancarFaixaAlbumOpen(false)}
          uploadToDrive={handleUploadToDrive}
        />
      )}

      {performanceAwardOpen && (
        <PerformanceAwardModal
          telegramId={loginTgId}
          onClose={() => setPerformanceAwardOpen(false)}
          onSubmitted={() =>
            api
              .listarPendenciasPerformance(loginTgId)
              .then((data) => setTemPerformancePendente(data.length > 0))
          }
        />
      )}

      {/* DUPLO AVISO ANTES DE PUBLICAR — música e vídeo. Mostra tudo que foi
          preenchido pro jogador conferir de olho aberto antes de publicar
          de vez, em vez do botão disparar direto. */}
      {confirmacao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-veu-70 backdrop-blur-sm">
          <div className="w-full max-w-md bg-fundo-neutro-900 border border-linha rounded-3xl p-6 space-y-5 shadow-2xl">
            <div className="space-y-1">
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-texto-esmeralda-400">
                Confira antes de publicar
              </p>
              <h3 className="text-lg font-black text-texto-principal">{confirmacao.titulo}</h3>
            </div>

            <div className="space-y-2.5">
              {confirmacao.itens.map((item, i) => (
                <div
                  key={i}
                  className="flex flex-col gap-0.5 pb-2 border-b border-linha-2 last:border-b-0"
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-texto-secundario-2">
                    {item.label}
                  </span>
                  <span className="text-sm text-texto-principal font-bold break-words">
                    {item.valor || "—"}
                  </span>
                </div>
              ))}
            </div>

            {confirmacao.aviso && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-2xl border border-linha-ambar-500-30 bg-fundo-ambar-500-10">
                <AlertTriangle className="size-4 text-texto-ambar-400 shrink-0 mt-0.5" />
                <p className="text-xs text-texto-ambar-200 leading-relaxed">{confirmacao.aviso}</p>
              </div>
            )}

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setConfirmacao(null)}
                className="flex-1 py-3 rounded-2xl bg-fundo-neutro-800 hover:bg-fundo-neutro-700 text-texto-principal font-bold text-xs uppercase tracking-wider border border-linha transition"
              >
                Revisar
              </button>
              <button
                type="button"
                onClick={confirmacao.onConfirm}
                className="flex-1 py-3 rounded-2xl bg-fundo-esmeralda-500 hover:bg-fundo-esmeralda-400 text-black font-black text-xs uppercase tracking-wider transition"
              >
                Confirmar e Publicar
              </button>
            </div>
          </div>
        </div>
      )}
      {capaVideoCropModal}
    </div>
  );
};
