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

export type ItemCriar = {
  id: string;
  rotulo: string;
  to: string;
  search?: Record<string, string>;
  soAdmin?: boolean;
};

const GESTAO = "/empire-play/gestao";

export const ITENS_CRIAR: { principais: ItemCriar[]; editar: ItemCriar; mais: ItemCriar[] } = {
  principais: [
    { id: "musica", rotulo: "Nova música", to: GESTAO, search: { tab: "musica" } },
    { id: "video", rotulo: "Novo vídeo", to: GESTAO, search: { tab: "video" } },
    { id: "album", rotulo: "Novo álbum", to: GESTAO, search: { tab: "album" } },
    { id: "presave", rotulo: "Pre-save", to: "/empire-play/gestao-presave" },
    { id: "post", rotulo: "Post Social", to: "/social" },
    { id: "faixa", rotulo: "Faixa álbum", to: GESTAO, search: { tab: "album" } },
  ],
  editar: { id: "editar", rotulo: "Editar meus lançamentos", to: GESTAO },
  mais: [
    { id: "antigo", rotulo: "Material antigo", to: "/empire-play/gestao/album-antigo" },
    { id: "sync", rotulo: "Sincronizar letra", to: GESTAO },
    { id: "performance", rotulo: "Performance Award", to: GESTAO },
    { id: "noticia", rotulo: "Notícia", to: "/acervo" },
    { id: "revista", rotulo: "Revista", to: "/acervo" },
    { id: "entrevista", rotulo: "Entrevista", to: "/acervo" },
    { id: "turne", rotulo: "Nova turnê", to: "/acoes/tour" },
    { id: "playlist", rotulo: "Nova playlist", to: "/empire-play/playlists/nova" },
    { id: "artista", rotulo: "Novo artista", to: "/artistas", search: { filter: "mine" } },
    { id: "cinema", rotulo: "Cinema (em breve)", to: "/acoes/cinema" },
    { id: "banners", rotulo: "Banners", to: GESTAO, search: { tab: "banners" }, soAdmin: true },
    { id: "tv", rotulo: "Grade da TV", to: GESTAO, search: { tab: "empiretv" }, soAdmin: true },
  ],
};
