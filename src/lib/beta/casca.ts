// Regras puras da casca nova do Beta (sem DOM, fetch nem React):
// abas, tamanhos de tela, fileira do Início e itens do menu Criar.

export type AbaBeta = "inicio" | "catalogo" | "forum" | "charts" | "social";

export const ABAS_BETA: readonly { id: AbaBeta; rotulo: string; to: string }[] = [
  { id: "inicio", rotulo: "Início", to: "/" },
  { id: "catalogo", rotulo: "Catálogo", to: "/empire-play" },
  { id: "forum", rotulo: "Fórum", to: "/empire-play/forum" },
  { id: "charts", rotulo: "Charts", to: "/charts" },
  { id: "social", rotulo: "Social", to: "/social" },
];

// Prefixos da tabela 5.1. `null` = nenhuma aba destacada.
// A ordem não importa: a busca sempre testa o prefixo mais longo primeiro.
const PREFIXOS_ABA: readonly (readonly [string, AbaBeta | null])[] = [
  ["/empire-play/forum", "forum"],
  ["/empire-play/gestao-presave", null],
  ["/empire-play/gestao", null],
  ["/empire-play/presave", null],
  ["/empire-play", "catalogo"],
  ["/artistas", "catalogo"],
  ["/albuns", "catalogo"],
  ["/album", "catalogo"],
  ["/charts", "charts"],
  ["/social", "social"],
  ["/acervo", "social"],
  ["/tv", "inicio"],
  ["/tours", "inicio"],
  ["/awards", "inicio"],
];

const PREFIXOS_ORDENADOS = [...PREFIXOS_ABA].sort((a, b) => b[0].length - a[0].length);

/** Tira a barra final (menos na raiz). */
function normalizar(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith("/") ? pathname.replace(/\/+$/, "") || "/" : pathname;
}

function casaPrefixo(p: string, pre: string): boolean {
  return p === pre || p.startsWith(pre + "/");
}

/** Qual aba da barra fica acesa para esta rota (null = nenhuma). */
export function abaDaRota(pathname: string): AbaBeta | null {
  const p = normalizar(pathname);
  if (p === "/") return "inicio";
  for (const [pre, aba] of PREFIXOS_ORDENADOS) {
    if (casaPrefixo(p, pre)) return aba;
  }
  return null;
}

/** Tamanho da casca pela largura da janela (6.10). */
export function tamanhoDaCasca(largura: number): "celular" | "tablet" | "computador" {
  if (largura < 700) return "celular";
  if (largura < 1000) return "tablet";
  return "computador";
}

export const FILEIRA_INICIO: readonly { rotulo: string; to: string }[] = [
  { rotulo: "Para você", to: "/" },
  { rotulo: "Empire TV", to: "/tv" },
  { rotulo: "Turnês", to: "/tours" },
  { rotulo: "Premiações", to: "/awards" },
];

/** A fileira "Para você / TV / Turnês / Premiações" só aparece nestas rotas. */
export function naFileiraInicio(pathname: string): boolean {
  const p = normalizar(pathname);
  return p === "/" || casaPrefixo(p, "/tv") || casaPrefixo(p, "/tours") || casaPrefixo(p, "/awards");
}

/** Nome de um ícone do protótipo (`IconeP`, CascaBeta/IconesPrototipo.tsx). */
export type IconeCriar =
  | "music" | "video" | "album" | "rocket" | "pen" | "disc" | "archive" | "lyric"
  | "mic" | "list" | "image" | "ticket" | "users" | "tv";

export type SubfolhaCriar = "album" | "presave";

export type ItemCriar = {
  id: string;
  rotulo: string;
  to: string;
  search?: Record<string, string>;
  soAdmin?: boolean;
  icone?: IconeCriar;
  /** Abre a subfolha (escolha do destino) em vez de navegar direto. */
  sub?: SubfolhaCriar;
};

const GESTAO = "/empire-play/gestao";
const GESTAO_PRESAVE = "/empire-play/gestao-presave";

// Rótulos, ícones e ordem do protótipo (`openCreate`).
export const ITENS_CRIAR: { principais: ItemCriar[]; editar: ItemCriar; mais: ItemCriar[] } = {
  principais: [
    { id: "musica", rotulo: "Nova música", to: GESTAO, search: { tab: "musica" }, icone: "music" },
    { id: "video", rotulo: "Novo vídeo", to: GESTAO, search: { tab: "video" }, icone: "video" },
    { id: "album", rotulo: "Novo álbum", to: GESTAO, search: { tab: "album" }, icone: "album", sub: "album" },
    { id: "presave", rotulo: "Pre-save", to: GESTAO_PRESAVE, icone: "rocket", sub: "presave" },
    { id: "post", rotulo: "Post no Social", to: "/social", icone: "pen" },
    { id: "faixa", rotulo: "Faixa de álbum", to: GESTAO, search: { tab: "album" }, icone: "disc" },
  ],
  editar: { id: "editar", rotulo: "Editar meus lançamentos", to: GESTAO, icone: "pen" },
  mais: [
    { id: "antigo", rotulo: "Material antigo", to: "/empire-play/gestao/album-antigo", icone: "archive" },
    { id: "sync", rotulo: "Sincronizar letra", to: GESTAO, icone: "lyric" },
    { id: "performance", rotulo: "Performance Award", to: GESTAO, icone: "mic" },
    { id: "noticia", rotulo: "Notícia (News)", to: "/acervo", icone: "list" },
    { id: "revista", rotulo: "Revista", to: "/acervo", icone: "image" },
    { id: "entrevista", rotulo: "Entrevista", to: "/acervo", icone: "mic" },
    { id: "turne", rotulo: "Nova turnê", to: "/acoes/tour", icone: "ticket" },
    { id: "playlist", rotulo: "Nova playlist", to: "/empire-play/playlists/nova", icone: "list" },
    { id: "artista", rotulo: "Novo artista", to: "/artistas", search: { filter: "mine" }, icone: "users" },
    { id: "cinema", rotulo: "Cinema (em breve)", to: "/acoes/cinema", icone: "tv" },
    { id: "banners", rotulo: "Banners", to: GESTAO, search: { tab: "banners" }, soAdmin: true, icone: "image" },
    { id: "tv", rotulo: "Grade da TV", to: GESTAO, search: { tab: "empiretv" }, soAdmin: true, icone: "tv" },
    // O painel do catálogo (fila de backup e D1) fica hoje na Gestão › Empire TV.
    { id: "painel", rotulo: "Painel do catálogo", to: GESTAO, search: { tab: "empiretv" }, soAdmin: true, icone: "list" },
  ],
};

export type ItemSubfolha = { id: string; rotulo: string; subtitulo: string; to: string; search?: Record<string, string> };

/**
 * Subfolhas do Criar (`openCreateSub` do protótipo). Cada opção abre a tela
 * de hoje que faz aquilo: o álbum (registrar, substituir, retroativo) é
 * escolhido dentro da Gestão › Álbuns; as campanhas de pre-save ficam na
 * Gestão Pre save.
 */
export const SUBFOLHAS_CRIAR: Record<SubfolhaCriar, { titulo: string; itens: ItemSubfolha[] }> = {
  album: {
    titulo: "Novo álbum",
    itens: [
      { id: "registrar", rotulo: "Registrar novo", subtitulo: "Álbum do zero: tipo, nº de faixas, cada faixa, capa e encarte", to: GESTAO, search: { tab: "album" } },
      { id: "substituir", rotulo: "Substituir nos Charts", subtitulo: "Incluir faixas novas, trocar capa, novo encarte num álbum já lançado", to: GESTAO, search: { tab: "album" } },
      { id: "retroativo", rotulo: "Retroativo", subtitulo: "Álbum antigo com data aproximada do lançamento real", to: GESTAO, search: { tab: "album" } },
    ],
  },
  presave: {
    titulo: "Pre-save",
    itens: [
      { id: "nova", rotulo: "Nova campanha", subtitulo: "Contagem regressiva, com ou sem missões diárias, material extra", to: GESTAO_PRESAVE },
      { id: "minhas", rotulo: "Minhas campanhas", subtitulo: "Completar missão, editar faixas, ranking, cancelar", to: GESTAO_PRESAVE },
    ],
  },
};
