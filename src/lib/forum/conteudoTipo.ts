// Peças puras do conteúdo por tipo da página do lançamento (fase 2+3, Task 17): faixas do álbum, letra da música,
// álbum da faixa, "Mais vídeos" e o vídeo tocável. Mesmas regras do tópico de hoje (Forum.tsx 1543-1865). Nada chama rede.
import { dadosDaMidia } from "@/lib/forum/lancamento";
import { normalizarNome } from "@/lib/forum/lista";

export type FaixaAlbum = {
  /** `id` da faixa ou o índice (chave estável da linha). */
  chave: string;
  numero: number;
  titulo: string;
  artista: string;
  audioUrl: string | null;
  letra: string | null;
  letraSincronizada: string | null;
  /** Id do tópico da música (o "Ver tópico"); `null` se a faixa não tem id. */
  topicoId: string | null;
  telegramTopicId: string | null;
  capa: string | null;
  disco: number;
  /** Número do disco quando esta faixa abre um disco novo e o álbum tem mais de um; senão `null`. */
  cabecalhoDisco: number | null;
};

/** Faixas na ordem em que a API manda, com o cabeçalho "Disco N" só se o álbum tem mais de um disco (Forum.tsx:1556-1580). */
export function faixasDoAlbum(media: Record<string, any> | null | undefined): FaixaAlbum[] {
  const brutas: any[] = Array.isArray(media?.tracks) ? media!.tracks : [];
  const discoDe = (f: any): number => (f?.disco && f.disco > 0 ? Number(f.disco) : 1);
  const varios = brutas.some((f) => discoDe(f) !== discoDe(brutas[0]));
  return brutas.map((f, i) => {
    const disco = discoDe(f);
    const chave = f.id ? String(f.id) : String(i);
    return {
      chave,
      numero: Number(f.trackOrder) || i + 1,
      titulo: String(f.title ?? ""),
      artista: String(f.artist || media?.artist || media?.displayArtists || ""),
      audioUrl: f.audioUrl || null,
      letra: typeof f.lyrics === "string" && f.lyrics.trim() ? f.lyrics.trim() : null,
      letraSincronizada: f.syncedLyrics || f.letra_sincronizada || f.letraSincronizada || null,
      topicoId: f.id ? String(f.id) : null,
      telegramTopicId: f.telegramTopicId || f.id_do_topico || null,
      capa: f.coverUrl || null,
      disco,
      cabecalhoDisco: varios && (i === 0 || disco !== discoDe(brutas[i - 1])) ? disco : null,
    };
  });
}

/** Esta faixa é a que está tocando? (Forum.tsx:1630-1634: pelo id da faixa ou pelo id do tópico.) */
export function faixaEstaTocando(atual: { id?: string; telegramTopicId?: string | null } | null | undefined, f: Pick<FaixaAlbum, "chave" | "telegramTopicId">): boolean {
  if (!atual) return false;
  return atual.id === f.chave || (!!f.telegramTopicId && atual.telegramTopicId === f.telegramTopicId);
}

/** Letra normal da música (Forum.tsx:1768-1783); `null` = "Letra oficial em processamento...". */
export function letraDaMusica(media: Record<string, any> | null | undefined): string | null {
  const f = media?.fields || {};
  const t = String(f.letra || f.letra_da_musica || f.lyrics || media?.lyrics || media?.letra || "").trim();
  return t || null;
}

/** Letra sincronizada (LRC) da música, se foi sincronizada. */
export function letraSincronizadaDaMusica(media: Record<string, any> | null | undefined): string | null {
  return media?.syncedLyrics || media?.letra_sincronizada || null;
}

/** A música tocando agora é a deste tópico? (Forum.tsx:1739-1742.) */
export function musicaEstaTocando(atual: { id?: string; telegramTopicId?: string | null } | null | undefined, m: Record<string, any> | null | undefined): boolean {
  if (!atual || !m) return false;
  return (!!m.id && atual.id === m.id) || (!!m.telegramTopicId && atual.telegramTopicId === m.telegramTopicId);
}

/**
 * "Do álbum": acha, na lista de álbuns, o álbum da faixa pelo nome. Nome igual (sem acento/caixa) e, se houver mais de
 * um com esse nome, o do mesmo artista; sem certeza = `null` (melhor sem atalho do que no álbum errado).
 */
export function acharAlbumDaFaixa(albuns: readonly Record<string, any>[] | null | undefined, nomeAlbum: string | null | undefined, artista: string): Record<string, any> | null {
  const nome = normalizarNome(nomeAlbum ?? "");
  if (!nome || !albuns) return null;
  const iguais = albuns.filter((a) => normalizarNome(a.title || a.titulo || a.nome_do_album || "") === nome);
  if (iguais.length <= 1) return iguais[0] ?? null;
  const art = normalizarNome(artista);
  return iguais.find((a) => normalizarNome(a.artist || a.artista || a.act_principal || "") === art) ?? null;
}

export type MaisVideos = { titulo: string; itens: Record<string, any>[] };

/**
 * "Mais de {artista}" (até 5, mais recentes primeiro) ou, sem outro vídeo do artista, "Explore mais vídeos" (os 5 mais
 * recentes) — nunca mistura os dois (Forum.tsx:1796-1832). `null` quando não há outro vídeo.
 */
export function maisVideos(lista: readonly Record<string, any>[] | null | undefined, atual: { id: string; artista: string }, max = 5): MaisVideos | null {
  const outros = (lista ?? []).filter((v) => String(v.id) !== atual.id && String(v.telegramTopicId ?? "") !== atual.id);
  const recentes = (a: Record<string, any>, b: Record<string, any>) => String(b.releaseDateIso || "").localeCompare(String(a.releaseDateIso || ""));
  const doArtista = outros.filter((v) => dadosDaMidia(v, "video")?.artistaPrincipal === atual.artista).sort(recentes).slice(0, max);
  if (doArtista.length) return { titulo: `Mais de ${atual.artista}`, itens: doArtista };
  const geral = outros.slice().sort(recentes).slice(0, max);
  return geral.length ? { titulo: "Explore mais vídeos", itens: geral } : null;
}

/**
 * Vídeo pronto para o player (o de dentro da página e o mini player): vídeo do Telegram/Drive passa pelo proxy do
 * próprio Worker; YouTube/Vimeo ficam com o link (Forum.tsx:488-509).
 */
export function videoParaPlayer(media: Record<string, any> | null | undefined, id: string) {
  const d = dadosDaMidia(media, "video");
  const raw = d?.link || id;
  const fonte = media?.videoSource || undefined;
  let link = raw || "";
  if (fonte === "telegram" && raw) link = `/api/telegram-video/${encodeURIComponent(raw)}`;
  else if (fonte === "drive" && raw) link = `/api/media/video?id=${raw.match(/[-\w]{25,}/)?.[0] ?? raw}`;
  return {
    id: String(media?.id || id),
    titulo: d?.titulo ?? id,
    artista: d?.artistas ?? "",
    link,
    fonte,
    poster_url: d?.capa || undefined,
    tipo_video: d?.tipoVideo || "Vídeo",
  };
}
