// Itens do menu "Criar" da casca: destinos do spec da fase 1b; rótulos e
// ícones copiados do protótipo (openCreate em 2026-11-25-nova-navegacao.html).

/** Ícones do protótipo usados no Criar e no Início (desenhados em `components/Casca/IconeProto`). */
export type NomeIconeProto =
  | "music" | "video" | "album" | "rocket" | "pen" | "disc" | "ticket" | "archive"
  | "lyric" | "tv" | "mic" | "list" | "users" | "image"
  | "user" | "target" | "trophy" | "star" | "chev" | "forum"
  | "play" | "pause" | "back" | "more" | "heart" | "help" | "bell" | "reply";

const ACOES = ["editar", "faixa-album", "performance", "banners", "empiretv", "wrapped2026", "substituir", "retroativo"] as const;
export type AcaoGestao = (typeof ACOES)[number];

/**
 * Quando a Gestão da rota remonta (`key` = `geracao`): o estado inicial (aba,
 * modal do atalho) é lido só ao montar. O `?tab=` fica de fora: trocar só a
 * aba (ex.: a aba "Gestão" do Catálogo) não pode remontar e perder um
 * formulário que ainda não foi salvo.
 * - Versão anterior: remonta quando o `?acao=` ou o carimbo do Criar mudam.
 * - Beta: o `?acao=` sai da URL depois de aplicado, então tirar o `?acao=`
 *   (ou voltar para a entrada de onde ele foi tirado, ou a entrada-fantasma do
 *   editor, sem `key`) não remonta; remonta um carimbo novo ou uma entrada
 *   NOVA do histórico com `?acao=` (ex.: "Meus lançamentos" de novo).
 * Trocar de versão sozinho nunca remonta.
 */
export type AtalhoGestao = { acao?: AcaoGestao; carimbo: number; entradaAcao: unknown; geracao: number };
export function atalhoGestao(
  anterior: AtalhoGestao | null,
  agora: { acao?: AcaoGestao; carimbo: number; entrada: unknown; beta: boolean },
): AtalhoGestao {
  const { acao, carimbo, entrada, beta } = agora;
  const comEntrada = !!acao && typeof entrada === "string";
  if (!anterior) return { acao, carimbo, entradaAcao: comEntrada ? entrada : null, geracao: 0 };
  const remonta =
    carimbo !== anterior.carimbo || (beta ? comEntrada && entrada !== anterior.entradaAcao : acao !== anterior.acao);
  return {
    acao,
    carimbo,
    entradaAcao: comEntrada ? entrada : anterior.entradaAcao,
    geracao: anterior.geracao + (remonta ? 1 : 0),
  };
}

export function lerAcaoGestao(v: unknown): AcaoGestao | undefined {
  return typeof v === "string" && (ACOES as readonly string[]).includes(v) ? (v as AcaoGestao) : undefined;
}

/**
 * Search sem o `?acao=`: o atalho já foi aplicado e sai da URL (recarregar
 * não reabre o editor nem o modal).
 */
export function buscaSemAcao<T extends { acao?: unknown }>(s: T): Omit<T, "acao"> {
  const { acao: _acao, ...resto } = s;
  return resto;
}

export type DestinoCriar =
  | { tipo: "rota"; to: string; search?: Record<string, string | number> }
  | { tipo: "sub"; sub: "album" | "presave" }
  | { tipo: "vincularArtista" };

export type ItemCriar = {
  id: string;
  rotulo: string;
  icone: NomeIconeProto;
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
  { id: "musica", rotulo: "Nova música", icone: "music", destino: rota(GESTAO, { tab: "musica" }) },
  { id: "video", rotulo: "Novo vídeo", icone: "video", destino: rota(GESTAO, { tab: "video" }) },
  { id: "album", rotulo: "Novo álbum", icone: "album", destino: { tipo: "sub", sub: "album" } },
  { id: "presave", rotulo: "Pre-save", icone: "rocket", destino: { tipo: "sub", sub: "presave" } },
  { id: "post", rotulo: "Post no Social", icone: "pen", destino: rota("/social", { novo: 1 }) },
  { id: "faixa-album", rotulo: "Faixa de álbum", icone: "disc", destino: rota(GESTAO, { acao: "faixa-album" }) },
];

export const CRIAR_EDITAR: ItemCriar = {
  id: "editar", rotulo: "Editar meus lançamentos", icone: "pen", destino: rota("/meus-lancamentos"),
  descricao: "Capa, letra, tracklist, encarte, pre-saves",
};

export const CRIAR_MAIS: ItemCriar[] = [
  { id: "antigo", rotulo: "Material antigo", icone: "archive", destino: rota(`${GESTAO}/album-antigo`) },
  // A letra se sincroniza no editor de um lançamento, e a lista deles é o /meus-lancamentos (o
  // `?acao=editar` da Gestão abre a lista antiga, que essa tela substituiu).
  { id: "letra", rotulo: "Sincronizar letra", icone: "lyric", destino: rota("/meus-lancamentos") },
  { id: "performance", rotulo: "Performance Award", icone: "mic", destino: rota(GESTAO, { acao: "performance" }) },
  { id: "noticia", rotulo: "Notícia (News)", icone: "list", destino: rota("/social", { aba: "News" }) },
  { id: "revista", rotulo: "Revista", icone: "image", destino: rota("/acervo", { aba: "revistas" }) },
  { id: "entrevista", rotulo: "Entrevista", icone: "mic", destino: rota("/acervo", { aba: "entrevistas" }) },
  { id: "turne", rotulo: "Nova turnê", icone: "ticket", destino: rota("/acoes/tour") },
  { id: "playlist", rotulo: "Nova playlist", icone: "list", destino: rota("/empire-play/playlists/nova") },
  { id: "artista", rotulo: "Novo artista", icone: "users", destino: { tipo: "vincularArtista" } },
  { id: "cinema", rotulo: "Cinema (em breve)", icone: "tv", destino: rota("/acoes/cinema"), emBreve: true },
  { id: "banners", rotulo: "Banners", icone: "image", destino: rota(GESTAO, { acao: "banners" }), soAdmin: true },
  { id: "grade-tv", rotulo: "Grade da TV", icone: "tv", destino: rota(GESTAO, { acao: "empiretv" }), soAdmin: true },
  { id: "painel", rotulo: "Painel do catálogo", icone: "list", destino: rota(GESTAO, { acao: "empiretv" }), soAdmin: true },
  // Wrapped 2026 (23/12/2026): fila das Performances guardadas, só admin.
  { id: "wrapped2026", rotulo: "Wrapped 2026", icone: "mic", destino: rota(GESTAO, { acao: "wrapped2026" }), soAdmin: true },
];

export const CRIAR_SUB: Record<"album" | "presave", ItemCriar[]> = {
  album: [
    { id: "album-registrar", rotulo: "Registrar novo", icone: "album", destino: rota(GESTAO, { tab: "album" }), descricao: "Álbum do zero: tipo, nº de faixas, cada faixa, capa e encarte" },
    { id: "album-substituir", rotulo: "Substituir nos Charts", icone: "disc", destino: rota(GESTAO, { tab: "album", acao: "substituir" }), descricao: "Incluir faixas novas, trocar capa, novo encarte num álbum já lançado" },
    { id: "album-retroativo", rotulo: "Retroativo", icone: "archive", destino: rota(GESTAO, { tab: "album", acao: "retroativo" }), descricao: "Álbum antigo com data aproximada do lançamento real" },
  ],
  presave: [
    { id: "presave-nova", rotulo: "Nova campanha", icone: "rocket", destino: rota(PRESAVE, { aba: "nova" }), descricao: "Contagem regressiva, com ou sem missões diárias, material extra" },
    { id: "presave-minhas", rotulo: "Minhas campanhas", icone: "list", destino: rota(PRESAVE, { aba: "minhas" }), descricao: "Completar missão, editar faixas, ranking, cancelar" },
  ],
};

/**
 * `state` da navegação de um item do Criar: um carimbo novo força o router a
 * empurrar uma entrada mesmo quando o destino é a URL atual (ex.: "Post
 * no Social" estando em /social?novo=1), e as telas reagem ao carimbo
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

/** Evento: abre a folha Criar de fora da casca (ex.: "Abrir o Criar" do tutorial). A `CascaBeta` ouve. */
export const EVENTO_ABRIR_CRIAR = "empire:abrir-criar";
