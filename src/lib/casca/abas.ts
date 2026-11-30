// Regras puras da casca do Beta: abas, fileira superior, tamanho e "vendo como".
import type { Versao } from "../beta/regras";

export type AbaId = "inicio" | "catalogo" | "forum" | "charts" | "social";

export const ABAS_CASCA: readonly { id: AbaId; rotulo: string; para: string }[] = [
  { id: "inicio", rotulo: "Início", para: "/" },
  { id: "catalogo", rotulo: "Catálogo", para: "/empire-play" },
  { id: "forum", rotulo: "Fórum", para: "/empire-play/forum" },
  { id: "charts", rotulo: "Charts", para: "/charts" },
  { id: "social", rotulo: "Social", para: "/social" },
];

// Do mais específico ao mais geral (o Fórum vem antes do Catálogo).
const PREFIXOS: readonly [string, AbaId][] = [
  ["/empire-play/forum", "forum"],
  ["/empire-play", "catalogo"],
  ["/artistas", "catalogo"],
  ["/albuns", "catalogo"],
  ["/album", "catalogo"],
  ["/tv", "inicio"],
  ["/tours", "inicio"],
  ["/awards", "inicio"],
  ["/social", "social"],
  ["/acervo", "social"],
  ["/charts", "charts"],
];

// Casa só em limite de segmento: "/tv" casa "/tv" e "/tv/x", não "/tv-teste-som".
function casaPrefixo(pathname: string, prefixo: string): boolean {
  return pathname === prefixo || pathname.startsWith(prefixo + "/");
}

// Telas dentro de /empire-play que não pertencem a nenhuma aba (criação e página pública de pre-save).
const SEM_ABA: readonly string[] = ["/empire-play/gestao", "/empire-play/gestao-presave", "/empire-play/presave"];

export function abaDaRota(pathname: string): AbaId | null {
  if (pathname === "/") return "inicio";
  if (SEM_ABA.some((p) => casaPrefixo(pathname, p))) return null;
  for (const [prefixo, aba] of PREFIXOS) if (casaPrefixo(pathname, prefixo)) return aba;
  return null;
}

export type FileiraId = "inicio" | "social";

export function fileiraDaRota(pathname: string, search: Record<string, unknown>): FileiraId | null {
  if (pathname === "/") return "inicio";
  if (pathname === "/tv") return search.sala ? null : "inicio"; // sala aberta: tela cheia
  if (pathname === "/tours") return "inicio"; // detalhe não tem fileira
  if (pathname === "/acervo") return "social"; // o /social já tem a fileira dele
  return null;
}

export type TamanhoCasca = "celular" | "tablet" | "computador";

export function tamanhoCasca(largura: number): TamanhoCasca {
  if (largura < 700) return "celular";
  if (largura < 1000) return "tablet";
  return "computador";
}

export function mostrarVendoComo(i: { versao: Versao; impersonando: boolean }): boolean {
  return i.versao === "beta" && i.impersonando;
}

/**
 * Altura (px) da fileira de seção do Beta (`FileiraSecao`: 14 px em cima, alvo
 * de 44 px, folga até o conteúdo). Telas fixas abaixo dela (TV) começam aqui.
 */
export const ALTURA_FILEIRA_PX = 66;

/** Altura (px) da faixa "Versão anterior" e da faixa "vendo como". */
const ALTURA_FAIXA_PX = 32;

/**
 * Variáveis CSS que a casca ativa põe no seu contêiner raiz:
 * --casca-topo (altura do topo), --casca-rodape (folga embaixo do conteúdo),
 * --casca-baixo (onde os players flutuantes se apoiam) e --casca-esquerda
 * (largura do trilho lateral), mais --casca-tela-topo/--casca-tela-baixo (onde
 * telas fixas de tela cheia, como Charts e TV, começam e terminam; na versão
 * anterior não contam a faixa, como hoje). Na versão anterior são exatamente os valores de hoje.
 */
export function varsDaCasca(
  beta: boolean,
  tamanho: TamanhoCasca,
  comFaixa: boolean,
  vendoComo: boolean,
): Record<string, string> {
  if (!beta) {
    return {
      "--casca-topo": comFaixa
        ? `calc(4rem + env(safe-area-inset-top) + ${ALTURA_FAIXA_PX}px)`
        : "calc(4rem + env(safe-area-inset-top))",
      "--casca-rodape": "6rem",
      "--casca-baixo": "5rem",
      "--casca-esquerda": "0px",
      "--casca-tela-topo": "calc(4rem + env(safe-area-inset-top))",
      "--casca-tela-baixo": "calc(4rem + env(safe-area-inset-bottom))",
    };
  }
  const topo = vendoComo
    ? `calc(3.5rem + env(safe-area-inset-top) + ${ALTURA_FAIXA_PX}px)`
    : "calc(3.5rem + env(safe-area-inset-top))";
  return {
    "--casca-topo": topo,
    "--casca-rodape": "calc(var(--casca-baixo) + 1rem)",
    "--casca-baixo": tamanho === "celular" ? "calc(3.5rem + env(safe-area-inset-bottom))" : "0px",
    "--casca-esquerda": tamanho === "celular" ? "0px" : tamanho === "tablet" ? "92px" : "240px",
    "--casca-tela-topo": topo,
    "--casca-tela-baixo": "var(--casca-baixo)",
  };
}
