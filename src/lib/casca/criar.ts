// Itens do menu "Criar" da casca: destinos copiados do spec da fase 1b.
import {
  Album, BellRing, BookOpen, Clapperboard, Disc3, Film, ListMusic, Mic, Music, Newspaper,
  Pencil, Plane, Radio, Share2, Trophy, UserPlus, Video, Image, Languages, LayoutGrid,
  type LucideIcon,
} from "lucide-react";

const ACOES = ["editar", "faixa-album", "performance", "banners", "empiretv", "substituir", "retroativo"] as const;
export type AcaoGestao = (typeof ACOES)[number];

/**
 * `key` da Gestão na rota: só o `?acao=` e o carimbo do Criar remontam a tela.
 * O `?tab=` fica de fora: trocar só a aba (ex.: a aba "Gestão" do Catálogo)
 * não pode remontar e perder um formulário que ainda não foi salvo.
 */
export function chaveGestao(acao: AcaoGestao | undefined, carimbo: number): string {
  return `${acao ?? ""}|${carimbo}`;
}

export function lerAcaoGestao(v: unknown): AcaoGestao | undefined {
  return typeof v === "string" && (ACOES as readonly string[]).includes(v) ? (v as AcaoGestao) : undefined;
}

export type DestinoCriar =
  | { tipo: "rota"; to: string; search?: Record<string, string | number> }
  | { tipo: "sub"; sub: "album" | "presave" }
  | { tipo: "vincularArtista" };

export type ItemCriar = {
  id: string;
  rotulo: string;
  icone: LucideIcon;
  destino: DestinoCriar;
  soAdmin?: boolean;
  emBreve?: boolean;
  /** Linha de apoio (protótipo: "Editar meus lançamentos" e itens das subfolhas). */
  descricao?: string;
};

const GESTAO = "/empire-play/gestao";
const PRESAVE = "/empire-play/gestao-presave";
const rota = (to: string, search?: Record<string, string | number>): DestinoCriar =>
  search ? { tipo: "rota", to, search } : { tipo: "rota", to };

export const CRIAR_PRINCIPAIS: ItemCriar[] = [
  { id: "musica", rotulo: "Nova música", icone: Music, destino: rota(GESTAO, { tab: "musica" }) },
  { id: "video", rotulo: "Novo vídeo", icone: Video, destino: rota(GESTAO, { tab: "video" }) },
  { id: "album", rotulo: "Novo álbum", icone: Album, destino: { tipo: "sub", sub: "album" } },
  { id: "presave", rotulo: "Pre-save", icone: BellRing, destino: { tipo: "sub", sub: "presave" } },
  { id: "post", rotulo: "Post Social", icone: Share2, destino: rota("/social", { novo: 1 }) },
  { id: "faixa-album", rotulo: "Faixa álbum", icone: Disc3, destino: rota(GESTAO, { acao: "faixa-album" }) },
];

export const CRIAR_EDITAR: ItemCriar = {
  id: "editar", rotulo: "Editar meus lançamentos", icone: Pencil, destino: rota(GESTAO, { acao: "editar" }),
  descricao: "Capa, letra, tracklist, encarte, pre-saves",
};

export const CRIAR_MAIS: ItemCriar[] = [
  { id: "antigo", rotulo: "Material antigo", icone: Film, destino: rota(`${GESTAO}/album-antigo`) },
  { id: "letra", rotulo: "Sincronizar letra", icone: Languages, destino: rota(GESTAO, { acao: "editar" }) },
  { id: "performance", rotulo: "Performance Award", icone: Trophy, destino: rota(GESTAO, { acao: "performance" }) },
  { id: "noticia", rotulo: "Notícia", icone: Newspaper, destino: rota("/social", { aba: "News" }) },
  { id: "revista", rotulo: "Revista", icone: BookOpen, destino: rota("/acervo") },
  { id: "entrevista", rotulo: "Entrevista", icone: Mic, destino: rota("/acervo", { aba: "entrevistas" }) },
  { id: "turne", rotulo: "Nova turnê", icone: Plane, destino: rota("/acoes/tour") },
  { id: "playlist", rotulo: "Nova playlist", icone: ListMusic, destino: rota("/empire-play/playlists/nova") },
  { id: "artista", rotulo: "Novo artista", icone: UserPlus, destino: { tipo: "vincularArtista" } },
  { id: "cinema", rotulo: "Cinema", icone: Clapperboard, destino: rota("/acoes/cinema"), emBreve: true },
  { id: "banners", rotulo: "Banners", icone: Image, destino: rota(GESTAO, { acao: "banners" }), soAdmin: true },
  { id: "grade-tv", rotulo: "Grade da TV", icone: Radio, destino: rota(GESTAO, { acao: "empiretv" }), soAdmin: true },
  { id: "painel", rotulo: "Painel do catálogo", icone: LayoutGrid, destino: rota(GESTAO, { acao: "empiretv" }), soAdmin: true },
];

export const CRIAR_SUB: Record<"album" | "presave", ItemCriar[]> = {
  album: [
    { id: "album-registrar", rotulo: "Registrar novo", icone: Album, destino: rota(GESTAO, { tab: "album" }), descricao: "Álbum do zero: tipo, nº de faixas, cada faixa, capa e encarte" },
    { id: "album-substituir", rotulo: "Substituir nos Charts", icone: Disc3, destino: rota(GESTAO, { tab: "album", acao: "substituir" }), descricao: "Incluir faixas novas, trocar capa, novo encarte num álbum já lançado" },
    { id: "album-retroativo", rotulo: "Retroativo", icone: Film, destino: rota(GESTAO, { tab: "album", acao: "retroativo" }), descricao: "Álbum antigo com data aproximada do lançamento real" },
  ],
  presave: [
    { id: "presave-nova", rotulo: "Nova campanha", icone: BellRing, destino: rota(PRESAVE, { aba: "nova" }), descricao: "Contagem regressiva, com ou sem missões diárias, material extra" },
    { id: "presave-minhas", rotulo: "Minhas campanhas", icone: ListMusic, destino: rota(PRESAVE, { aba: "minhas" }), descricao: "Completar missão, editar faixas, ranking, cancelar" },
  ],
};

/**
 * `state` da navegação de um item do Criar: um carimbo novo força o router a
 * empurrar uma entrada mesmo quando o destino é a URL atual (ex.: "Post
 * Social" estando em /social?novo=1), e as telas reagem ao carimbo
 * (`useCarimboCriar`). Marcas de camadas (`__overlays` etc.) não são copiadas.
 */
export function stateCriar(anterior: unknown, agora: number): Record<string, unknown> {
  const base = anterior && typeof anterior === "object" ? { ...(anterior as Record<string, unknown>) } : {};
  delete base.__overlays;
  delete base.__overlay;
  delete base.__backClose;
  return { ...base, criar: agora };
}

/** Maior carimbo já visto: só cresce (voltar para uma entrada mais antiga não "repete" o atalho). */
export function proximoCarimbo(visto: number, atual: unknown): number {
  const n = typeof atual === "number" && Number.isFinite(atual) ? atual : 0;
  return n > visto ? n : visto;
}

export function itensMais(admin: boolean): ItemCriar[] {
  return CRIAR_MAIS.filter((i) => admin || !i.soAdmin);
}
