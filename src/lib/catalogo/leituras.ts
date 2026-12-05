// Leituras do Catálogo do Beta (Início, Buscar, Biblioteca, gênero). Cada lista usa as MESMAS rotas das telas de
// hoje (nenhuma rota nova de catálogo) e a mesma chave de cache entre as telas do Beta: abrir Buscar depois do
// Início, ou a página de gênero depois do Buscar, não pede de novo (React Query, 5 min, sem intervalo).
import { useQuery } from "@tanstack/react-query";
import { api, type Artist, type PlaylistPayload, type PlaylistTrack } from "@/lib/api";
import { opcoesConsulta } from "@/lib/consultas";
import { getIndicePlaylists, type IndicePlaylists } from "@/lib/playlistsEmpirePlay";
import { toPlayableTrack, toPlayableVideo } from "@/components/EmpirePlay/mappers";
import type { PlayableTrack } from "@/components/EmpirePlay/MusicPlayer";
import type { PlayableVideo } from "@/components/EmpirePlay/VideoPlayer";
import type { AlbumAntigoEntrada, AlbumAtualEntrada } from "./unico";
import type { MusicaCatalogo, VideoCatalogo } from "./genero";

const CATALOGO = { ...opcoesConsulta("catalogo"), retry: false } as const;

async function lerSucesso(url: string): Promise<{ data?: unknown[] } | null> {
  try {
    const r = await fetch(url);
    const j = await r.json().catch(() => null);
    return j && j.success ? j : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- músicas
export type MusicasLidas = { tocaveis: PlayableTrack[]; catalogo: MusicaCatalogo[] };

export async function lerMusicas(): Promise<MusicasLidas> {
  // Como hoje: se a rota nova falha, tenta `/api/musicas`; as duas falhando é erro (não "lista vazia").
  const j = (await lerSucesso("/api/empire-play/musicas")) ?? (await lerSucesso("/api/musicas"));
  if (!j) throw new Error("Falha ao ler as músicas");
  const brutos = (j.data ?? []) as Record<string, unknown>[];
  const tocaveis = brutos.map(toPlayableTrack);
  const catalogo = brutos.map((b, i): MusicaCatalogo => ({
    id: String(tocaveis[i].id ?? i),
    titulo: tocaveis[i].titulo,
    artista: tocaveis[i].artista,
    capa: tocaveis[i].capa_url ?? null,
    genero: typeof b.genero === "string" ? b.genero : null,
    dataIso: typeof b.releaseDateIso === "string" ? b.releaseDateIso : null,
    album: typeof b.album === "string" ? b.album : null,
  }));
  return { tocaveis, catalogo };
}
export const useMusicas = () => useQuery({ queryKey: ["catalogo", "musicas"], queryFn: lerMusicas, ...CATALOGO });

// ---------------------------------------------------------------- vídeos
export type VideosLidos = { tocaveis: PlayableVideo[]; catalogo: VideoCatalogo[] };

export async function lerVideos(): Promise<VideosLidos> {
  const j = await lerSucesso("/api/empire-play/videos");
  if (!j) throw new Error("Falha ao ler os vídeos");
  const brutos = (j.data ?? []) as Record<string, unknown>[];
  const tocaveis = brutos.map(toPlayableVideo);
  const catalogo = brutos.map((b, i): VideoCatalogo => ({
    id: String(tocaveis[i].id ?? i),
    titulo: tocaveis[i].titulo,
    artista: tocaveis[i].artista,
    capa: tocaveis[i].capa_url ?? tocaveis[i].poster_url ?? null,
    genero: typeof b.genero === "string" ? b.genero : null,
    dataIso: typeof b.releaseDateIso === "string" ? b.releaseDateIso : null,
    topicoId: typeof b.telegramTopicId === "string" ? b.telegramTopicId : null,
  }));
  return { tocaveis, catalogo };
}
export const useVideos = () => useQuery({ queryKey: ["catalogo", "videos"], queryFn: lerVideos, ...CATALOGO });

// ---------------------------------------------------------------- álbuns (atuais)
const norm = (s: unknown) => String(s ?? "").toLowerCase().trim();

export async function lerAlbunsAtuais(): Promise<AlbumAtualEntrada[]> {
  const j = await lerSucesso("/api/empire-play/albuns");
  if (j && Array.isArray(j.data)) {
    return (j.data as Record<string, any>[]).map((item) => ({
      id: String(item.id || item.title || item.titulo),
      titulo: item.title || item.titulo || item.nome_do_album || "Álbum sem título",
      artista: item.artist || item.artista || item.act_principal || "Artista não informado",
      capa: item.coverUrl || item.cover || item.capa_url || item.capa_do_album || item.capa || null,
      data: item.releaseDateIso || item.releaseDate || item.data_lancamento || null,
      faixas: Array.isArray(item.tracks) ? item.tracks.length : 0,
      genero: typeof item.genero === "string" ? item.genero : null,
      topicoId: item.telegramTopicId || item.topicId || null,
    }));
  }
  // Como hoje: sem a rota nova, usa as rotas antigas de álbuns e músicas e junta as faixas por título e artista.
  const [a, m] = await Promise.all([lerSucesso("/api/albuns"), lerSucesso("/api/musicas")]);
  if (!a) throw new Error("Falha ao ler os álbuns");
  const musicas = (m?.data ?? []) as Record<string, any>[];
  return (a.data as Record<string, any>[]).map((al) => {
    const titulo = norm(al.titulo);
    const artista = norm(al.artista);
    const faixas = musicas.filter((x) => {
      const mAlbum = norm(x.album);
      return (titulo !== "" && mAlbum === titulo) || (titulo !== "" && mAlbum.includes(titulo) && norm(x.artista).includes(artista));
    }).length;
    return {
      id: String(al.id || al.titulo),
      titulo: al.titulo || "Álbum sem título",
      artista: al.artista || "Artista não informado",
      capa: al.capa_url || null,
      data: al.data || al.data_lancamento || null,
      faixas,
      genero: typeof al.genero === "string" ? al.genero : null,
    };
  });
}
export const useAlbunsAtuais = () => useQuery({ queryKey: ["catalogo", "albuns"], queryFn: lerAlbunsAtuais, ...CATALOGO });

// ---------------------------------------------------------------- álbuns antigos (catálogo único)
export async function lerAlbunsAntigos(): Promise<AlbumAntigoEntrada[]> {
  return (await api.listarAlbunsAntigos()) as AlbumAntigoEntrada[];
}
export const useAlbunsAntigos = () => useQuery({ queryKey: ["catalogo", "albuns-antigos"], queryFn: lerAlbunsAntigos, ...CATALOGO });

// ---------------------------------------------------------------- artistas
export const useArtistas = (filtro: "all" | "mine", jogadorId: string | null) =>
  useQuery({
    queryKey: ["catalogo", "artistas", filtro, filtro === "mine" ? jogadorId : null],
    queryFn: (): Promise<Artist[]> => (filtro === "all" ? api.listarTodos() : api.meusArtistas(jogadorId!)),
    enabled: filtro === "all" || !!jogadorId,
    ...CATALOGO,
  });

// ---------------------------------------------------------------- índice do painel (lido UMA vez, sem intervalo)
export const useIndicePlaylists = () =>
  useQuery<IndicePlaylists>({ queryKey: ["catalogo", "indice-playlists"], queryFn: getIndicePlaylists, ...CATALOGO });

// ---------------------------------------------------------------- playlists e salvos
export const usePlaylistsComunidade = () =>
  useQuery<PlaylistPayload[]>({ queryKey: ["catalogo", "playlists"], queryFn: () => api.listarPlaylists(), ...CATALOGO });

export const useSalvos = (jogadorId: string | null) =>
  useQuery<PlaylistTrack[]>({
    queryKey: ["catalogo", "salvos", jogadorId],
    queryFn: () => api.listarSalvos(jogadorId!),
    enabled: !!jogadorId,
    ...CATALOGO,
  });
