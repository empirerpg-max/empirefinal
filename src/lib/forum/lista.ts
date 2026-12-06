// Lista do Fórum no Beta (fase 2+3, Task 12): regras puras. Monta uma lista única de tópicos a partir das três
// listas de hoje (músicas, vídeos, álbuns) + "meus comentários" + premiações + resumo, e filtra como o protótipo
// (Tudo · Músicas · Vídeos · Álbuns · Não comentei, tipo de vídeo, busca, artista, datas).
//
// Regras que não podem quebrar:
//  - A nota (Metacritic) NUNCA vai para música ou álbum; só vídeo mostra Likes (`notaLikes`).
//  - Resumo ausente = sem número e sem último comentário (nunca "0 comentários").
//  - `comentei === null` (meus comentários falharam) = não sabemos: nunca dizer "você ainda não comentou".
import { chaveTopico, chavesDoTopico, type ResumoForumCliente, type ResumoTopicoCliente } from "@/lib/catalogo/maisComentados";

export type ResumoTopico = ResumoTopicoCliente;
export type TipoTopicoLista = "musica" | "video" | "album";
export type Categoria = "tudo" | "musicas" | "videos" | "albuns";

export type PremioCru = {
  award: string;
  ano: string;
  categoria?: string;
  status: "vencedor" | "indicado";
  titulo?: string;
  artista: string;
};
export type PremioTopico = { award: string; ano: string; status: "vencedor" | "indicado" };

export type TopicoLista = {
  /** Chave do resumo: `<tipo>:<tópico normalizado>` (a mesma do servidor). Única na lista. */
  chave: string;
  tipo: TipoTopicoLista;
  /** Id da lista (o que `?id=` aceita). */
  id: string;
  /** `telegramTopicId` do item (id real do tópico na planilha); null se a lista não trouxe. */
  topicoId: string | null;
  titulo: string;
  /** Nome(s) para mostrar: `displayArtists` ou o artista. */
  artista: string;
  /** Artista cru (o do filtro por artista). */
  artistaBase: string;
  verificado: boolean;
  capa: string | null;
  album: string | null;
  tipoVideo?: string;
  /** Nota crua usada para Likes. SÓ vídeo; música e álbum nunca têm. */
  notaLikes?: string;
  premiado: boolean;
  premio?: PremioTopico;
  presave: boolean;
  resumo?: ResumoTopico;
  comentei: boolean | null;
  /** Data de lançamento como a lista de hoje mostra ("12/11/2026"). */
  lancadoEm: string | null;
  /** Data ISO (filtro de datas). */
  dataIso: string | null;
};

type ItemCru = Record<string, any>;

const SEM_ARTISTA = "Artista não informado";

export const normalizarNome = (v: unknown): string =>
  String(v ?? "")
    .trim()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** Nota crua do item, igual à do Fórum de hoje (`getItemScore`): "" quando não há dado real. */
export function notaCrua(item: ItemCru): string {
  const fields = item.fields || { metacritic: item.metacriticAvg || item.metacritic || item.nota };
  return String(fields.metacritic_medio || fields.metacritic || fields.likes_medio || fields.likes || fields.nota || "");
}

/** "27.000 Likes" a partir da nota crua (mesma conta do selo de hoje; nota 0-100 vira likes, acima disso já é contagem). */
export function formatarLikes(nota: string | undefined): string | null {
  const num = parseInt(String(nota ?? ""), 10);
  if (isNaN(num) || num <= 0) return null;
  const likes = num <= 100 ? Math.round(num * 300) : num;
  return `${likes.toLocaleString("pt-BR")} Likes`;
}

/** Melhor premiação do tópico (título + artista; vencedor antes de indicado; edição mais recente em empate). */
export function premioDoTopico(premios: readonly PremioCru[], titulo: string, artista: string): PremioTopico | null {
  if (!premios.length) return null;
  const t = normalizarNome(titulo);
  const a = normalizarNome(artista);
  const candidatos = premios.filter((p) => !!p.titulo && normalizarNome(p.titulo) === t && normalizarNome(p.artista).includes(a));
  if (!candidatos.length) return null;
  candidatos.sort((x, y) => {
    if ((x.status === "vencedor") !== (y.status === "vencedor")) return x.status === "vencedor" ? -1 : 1;
    return (y.ano || "").localeCompare(x.ano || "");
  });
  const m = candidatos[0];
  return { award: m.award, ano: m.ano, status: m.status };
}

export type EntradaLista = {
  musicas?: readonly ItemCru[] | null;
  videos?: readonly ItemCru[] | null;
  albuns?: readonly ItemCru[] | null;
  /** Resumo do servidor. Ausente/vazio = sem número. */
  resumo?: ResumoForumCliente | null;
  /** Ids de tópico que o jogador já comentou; null = `meus-comentarios` falhou (não sabemos). */
  comentados: ReadonlySet<string> | null;
  premios?: readonly PremioCru[];
  /** Ids de tópico (álbum) com campanha de pre-save ativa, se a tela os tiver. */
  presaveIds?: ReadonlySet<string> | null;
};

function textoOuNulo(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v : null;
}

function um(item: ItemCru, tipo: TipoTopicoLista, e: EntradaLista): TopicoLista {
  const id = String(item.id || item.title || item.titulo || "");
  const topicoId = textoOuNulo(item.telegramTopicId);
  const titulo = String(item.title || item.titulo || item.nome_da_musica || item.nome_do_video || "Sem título");
  const artistaBase = String(item.artist || item.artista || item.act_principal || SEM_ARTISTA);
  const artista = String(item.displayArtists || artistaBase);
  const capa = item.coverUrl || item.cover || item.capa_url || item.capa_da_musica || item.capa_do_album || item.capa || item.thumb || null;
  const chave = `${tipo}:${chaveTopico(topicoId || id)}`;
  let resumoBruto = e.resumo?.[chave];
  for (const k of chavesDoTopico(topicoId, id)) {
    if (resumoBruto) break;
    resumoBruto = e.resumo?.[`${tipo}:${chaveTopico(k)}`];
  }
  const resumo = resumoBruto && typeof resumoBruto.total === "number" ? resumoBruto : undefined;
  const premio = premioDoTopico(e.premios ?? [], titulo, artistaBase) ?? undefined;
  const tipoVideo = tipo === "video" ? textoOuNulo(item.category || item.tipo_video) ?? undefined : undefined;
  const nota = tipo === "video" ? notaCrua(item) : "";
  return {
    chave,
    tipo,
    id,
    topicoId,
    titulo,
    artista,
    artistaBase,
    verificado: artistaBase !== SEM_ARTISTA,
    capa,
    album: textoOuNulo(item.album || item.nome_do_album),
    tipoVideo,
    notaLikes: nota && formatarLikes(nota) ? nota : undefined,
    premiado: !!premio,
    premio,
    presave: tipo === "album" && !!topicoId && !!e.presaveIds?.has(topicoId),
    resumo,
    comentei: e.comentados === null ? null : chavesDoTopico(topicoId, id).some((k) => e.comentados!.has(k)),
    lancadoEm: textoOuNulo(item.releaseDate || item.data_lancamento || item.data),
    dataIso: textoOuNulo(item.releaseDateIso),
  };
}

/**
 * Uma lista só com os três tipos. Ordem: quem tem comentário mais recente primeiro (resumo), o resto na ordem da
 * lista de hoje (Músicas, Vídeos, Álbuns). Sem resumo = a ordem de hoje inteira.
 */
export function montarLista(e: EntradaLista): TopicoLista[] {
  const todos = [
    ...(e.musicas ?? []).map((i) => um(i, "musica", e)),
    ...(e.videos ?? []).map((i) => um(i, "video", e)),
    ...(e.albuns ?? []).map((i) => um(i, "album", e)),
  ];
  const vistas = new Set<string>();
  const unicos = todos.filter((t) => (vistas.has(`${t.chave}|${t.id}`) ? false : (vistas.add(`${t.chave}|${t.id}`), true)));
  const ms = (t: TopicoLista) => (t.resumo?.ultimoEm ? Date.parse(t.resumo.ultimoEm) || 0 : 0);
  return unicos
    .map((t, i) => ({ t, i }))
    .sort((a, b) => ms(b.t) - ms(a.t) || a.i - b.i)
    .map((x) => x.t);
}

export type FiltroLista = {
  categoria: Categoria;
  naoComentei: boolean;
  tipoVideo?: string;
  texto: string;
  artista?: string;
  de?: string;
  ate?: string;
};

export const FILTRO_VAZIO: FiltroLista = { categoria: "tudo", naoComentei: false, texto: "" };

const TIPO_DA_CATEGORIA: Record<Exclude<Categoria, "tudo">, TipoTopicoLista> = { musicas: "musica", videos: "video", albuns: "album" };

/** Só a categoria (base das listas de artista e de tipo de vídeo). */
export function daCategoria(l: readonly TopicoLista[], categoria: Categoria): TopicoLista[] {
  return categoria === "tudo" ? [...l] : l.filter((t) => t.tipo === TIPO_DA_CATEGORIA[categoria]);
}

export function filtrarLista(l: readonly TopicoLista[], f: FiltroLista): TopicoLista[] {
  let r = daCategoria(l, f.categoria);
  if (f.categoria === "videos" && f.tipoVideo && f.tipoVideo !== "Todos") r = r.filter((t) => t.tipoVideo === f.tipoVideo);
  const q = f.texto.trim().toLowerCase();
  if (q) r = r.filter((t) => t.titulo.toLowerCase().includes(q) || t.artistaBase.toLowerCase().includes(q) || (t.album ?? "").toLowerCase().includes(q));
  if (f.artista) r = r.filter((t) => t.artistaBase === f.artista);
  if (f.de) r = r.filter((t) => !!t.dataIso && t.dataIso >= f.de!);
  if (f.ate) r = r.filter((t) => !!t.dataIso && t.dataIso <= f.ate!);
  // Não sabemos (null) nunca some da lista: o filtro só tira quem SABEMOS que já comentou.
  if (f.naoComentei) r = r.filter((t) => t.comentei !== true);
  return r;
}

/** "Todos" + os tipos de vídeo presentes (ordem alfabética), como a fileira de hoje. */
export function tiposDeVideo(l: readonly TopicoLista[]): string[] {
  const set = new Set<string>();
  for (const t of l) if (t.tipo === "video" && t.tipoVideo) set.add(t.tipoVideo);
  return ["Todos", ...[...set].sort()];
}

/** Artistas da lista (sem "Artista não informado"), em ordem alfabética: o seletor "Artista" dos Filtros. */
export function artistasDaLista(l: readonly TopicoLista[]): string[] {
  const set = new Set<string>();
  for (const t of l) if (t.artistaBase && t.artistaBase !== SEM_ARTISTA) set.add(t.artistaBase);
  return [...set].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/** Há filtro avançado ativo (o ponto do botão Filtros): artista, datas ou "Não comentei". */
export function filtrosAvancadosAtivos(f: FiltroLista): boolean {
  return !!f.artista || !!f.de || !!f.ate || f.naoComentei;
}

export const tipoDaAba = (c: Exclude<Categoria, "tudo">): TipoTopicoLista => TIPO_DA_CATEGORIA[c];
/** Aba do Fórum de hoje (`?tab=`) de um tipo. */
export const abaDoTipo = (t: TipoTopicoLista): "musicas" | "videos" | "albuns" => (t === "musica" ? "musicas" : t === "video" ? "videos" : "albuns");

/** "agora", "há 5 min", "há 2 h", "há 3 dias", "há 2 sem", "há 4 meses" (como a lista do protótipo). Data ilegível/futura = null/"agora". */
export function tempoRelativo(iso: string | null | undefined, agora: number): string | null {
  const ms = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(ms)) return null;
  const s = Math.max(0, Math.floor((agora - ms) / 1000));
  if (s < 60) return "agora";
  const min = Math.floor(s / 60);
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `há ${d} ${d === 1 ? "dia" : "dias"}`;
  if (d < 30) return `há ${Math.floor(d / 7)} sem`;
  const m = Math.floor(d / 30);
  if (m < 12) return `há ${m} ${m === 1 ? "mês" : "meses"}`;
  const a = Math.floor(d / 365);
  return `há ${a} ${a === 1 ? "ano" : "anos"}`;
}
