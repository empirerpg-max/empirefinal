// Página de gênero (Catálogo, Task 10): tudo sai das listas que o Buscar já baixou (músicas, vídeos, álbuns) e do
// índice do painel de playlists (lido uma vez), sem pedido a mais. Regras puras, testadas em genero.test.ts.
import type { IndicePlaylists, CartaoPlaylist } from "../playlistsEmpirePlay";
import type { AlbumUnico } from "./unico";

export type MusicaCatalogo = {
  id: string;
  titulo: string;
  artista: string;
  capa: string | null;
  genero: string | null;
  /** Data de lançamento (ISO) quando o catálogo tem. */
  dataIso: string | null;
  album?: string | null;
};
export type VideoCatalogo = {
  id: string;
  titulo: string;
  artista: string;
  capa: string | null;
  genero: string | null;
  dataIso: string | null;
  topicoId?: string | null;
};

/** Gênero como as playlists agrupam ("Pop" = "POP" = "pop"): caixa alta, sem acento, espaços normalizados. */
export function normalizarGenero(s: string | null | undefined): string {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();
}

const ms = (iso: string | null) => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? t : null;
};
/** Mais recente primeiro; sem data no fim (estável). */
function maisRecentes<T extends { dataIso: string | null }>(l: T[]): T[] {
  return l
    .map((x, i) => ({ x, i, t: ms(x.dataIso) }))
    .sort((a, b) => (a.t === null ? (b.t === null ? 0 : 1) : b.t === null ? -1 : b.t - a.t) || a.i - b.i)
    .map((p) => p.x);
}

export type GeneroMontado = {
  top: CartaoPlaylist | null;
  lancamentos: MusicaCatalogo[];
  albuns: AlbumUnico[];
  artistas: string[];
  /** Foto de cada artista da lista: capa do single mais recente dele no gênero (já baixado, sem pedido a mais). */
  fotosArtistas: Record<string, string | null>;
  clipes: VideoCatalogo[];
};

export function montarGenero(
  g: string,
  musicas: MusicaCatalogo[],
  videos: VideoCatalogo[],
  indicePlaylists: IndicePlaylists | null,
  albunsTodos: AlbumUnico[] = [],
): GeneroMontado {
  const alvo = normalizarGenero(g);
  const doGenero = (x: { genero: string | null }) => alvo !== "" && normalizarGenero(x.genero) === alvo;
  const ms_ = maisRecentes(musicas.filter(doGenero));
  const vs = maisRecentes(videos.filter(doGenero));

  const vistos = new Set<string>();
  const artistas: string[] = [];
  for (const x of [...ms_, ...vs]) {
    const k = normalizarGenero(x.artista);
    if (!k || vistos.has(k)) continue;
    vistos.add(k);
    artistas.push(x.artista.trim());
  }

  const fotosArtistas: Record<string, string | null> = {};
  for (const a of artistas) {
    const k = normalizarGenero(a);
    fotosArtistas[a] = ms_.find((x) => x.capa && normalizarGenero(x.artista) === k)?.capa ?? null;
  }

  const titulosDeAlbum = new Set(ms_.map((m) => normalizarGenero(m.album)).filter(Boolean));
  const albuns = albunsTodos.filter((a) => normalizarGenero(a.genero) === alvo || titulosDeAlbum.has(normalizarGenero(a.titulo)));

  const top = indicePlaylists?.generos?.find((c) => c.id === `semana:genero:${alvo}`) ?? null;
  return { top, lancamentos: ms_, albuns, artistas, fotosArtistas, clipes: vs };
}

/** Gêneros que existem nas músicas, com a grafia da primeira música de cada um, em ordem alfabética. */
export function generosDe(musicas: MusicaCatalogo[]): string[] {
  const por = new Map<string, string>();
  for (const m of musicas) {
    const k = normalizarGenero(m.genero);
    if (k && !por.has(k)) por.set(k, String(m.genero).trim());
  }
  return [...por.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
}
