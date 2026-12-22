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

/** Puxar para atualizar: desligado dentro da sala da TV (`/tv?sala=…`), onde o gesto no alto do chat recarregaria a sala. */
export function puxarLigado(pathname: string, search: Record<string, unknown>): boolean {
  return !(pathname === "/tv" && !!search.sala);
}

export type FileiraId = "inicio" | "social";

export function fileiraDaRota(pathname: string, search: Record<string, unknown>): FileiraId | null {
  if (pathname === "/") return "inicio";
  if (pathname === "/tv") return search.sala ? null : "inicio"; // sala aberta: tela cheia
  if (pathname === "/tours") return "inicio"; // detalhe não tem fileira
  // /awards e /awards/$nome são telas empilhadas desde a Task 13 (sem fileira).
  if (pathname === "/acervo") return "social"; // o /social já tem a fileira dele
  return null;
}

/**
 * Tela empilhada do Beta (protótipo `.stackPage`): no lugar do topo do app vem
 * o cabeçalho "‹ tela anterior | título"; no celular a barra de baixo também
 * sai (no tablet/computador o trilho/barra lateral fica). Devolve o título, ou
 * null para as telas normais.
 */
export function paginaEmpilhada(pathname: string): string | null {
  if (pathname === "/perfil") return "Meu Império";
  if (pathname === "/tutorial") return "Como usar";
  if (pathname === "/notificacoes") return "Notificações"; // Beta: o sino abre esta tela
  if (pathname === "/ponto") return "Ponto"; // só a raiz: as subtelas continuam as de hoje
  if (pathname === "/awards" || pathname === "/awards/") return "Awards";
  if (/^\/empire-play\/genero\/[^/]+$/.test(pathname)) return nomeDaUrl(pathname.split("/")[3]); // Beta: página de gênero
  const award = /^\/awards\/([^/]+)$/.exec(pathname);
  if (award) return nomeDaUrl(award[1]);
  return null;
}

/**
 * Para onde vai o "‹" de uma tela empilhada aberta direto (sem tela antes no
 * app): os Awards vêm do Início › Premiações (`/?aba=premiacoes`, P1); as
 * outras, o Início.
 */
export function destinoSemAnterior(pathname: string): { to: string; search?: Record<string, string> } {
  if (pathname === "/awards" || pathname.startsWith("/awards/")) return { to: "/", search: { aba: "premiacoes" } };
  if (pathname.startsWith("/empire-play/genero/")) return { to: "/empire-play/buscar", search: { tipo: "tudo" } };
  return { to: "/" };
}

/**
 * Nome de um segmento da URL (`/awards/$nome`: o nome vem da aba mestre
 * "Awards", texto livre). Chega codificado ou não; "%" solto fica como veio.
 */
function nomeDaUrl(segmento: string): string {
  try {
    return decodeURIComponent(segmento);
  } catch {
    return segmento;
  }
}

/**
 * Aba marcada na barra/trilho/barra lateral (só o visual): a da rota; numa
 * tela empilhada (Meu Império, Como usar, Notificações, Ponto, Awards), o Início, como no protótipo (a
 * pilha abre por cima da aba de origem). Tocar continua usando `abaDaRota`.
 */
export function abaMarcadaDaRota(pathname: string): AbaId | null {
  return abaDaRota(pathname) ?? (paginaEmpilhada(pathname) !== null ? "inicio" : null);
}

/**
 * Telas por entrada do histórico (`__TSR_index` do roteador → pathname). O "‹"
 * da tela empilhada volta UMA entrada, então o rótulo dele é a tela da entrada
 * de índice anterior — não a última tela vista (ex.: Início → Meu Império →
 * Gestão → voltar: o "‹" volta ao Início, não à Gestão).
 */
export type TelasPorEntrada = Record<number, string>;

export function lembrarTela(telas: TelasPorEntrada, indice: number, pathname: string): TelasPorEntrada {
  return telas[indice] === pathname ? telas : { ...telas, [indice]: pathname };
}

/** Tela da entrada para onde o "voltar" leva; null se não se sabe (ou não há). */
export function telaAntes(telas: TelasPorEntrada, indice: number): string | null {
  return indice > 0 ? (telas[indice - 1] ?? null) : null;
}

/**
 * A entrada de antes no histórico é a tela `alvo` (ex.: o "Voltar" de uma
 * subtela do Ponto): então voltar UMA entrada em vez de empilhar outra.
 */
export function anteriorE(telas: TelasPorEntrada, indice: number, alvo: string): boolean {
  return telaAntes(telas, indice) === alvo;
}

/**
 * Rótulo do "‹" da tela empilhada: a aba da tela de antes; "Voltar" se ela não
 * tem aba ou é outra tela empilhada (protótipo: `stack.length ? 'Voltar' : aba`,
 * ex.: Awards › pôster); "Início" se não há tela antes no app.
 */
export function rotuloVoltar(anterior: string | null): string {
  if (anterior === null) return "Início";
  if (paginaEmpilhada(anterior) !== null) return "Voltar";
  const aba = abaDaRota(anterior);
  return aba ? (ABAS_CASCA.find((a) => a.id === aba)?.rotulo ?? "Voltar") : "Voltar";
}

export type TamanhoCasca = "celular" | "tablet" | "computador";

export function tamanhoCasca(largura: number): TamanhoCasca {
  if (largura < 700) return "celular";
  if (largura < 1000) return "tablet";
  return "computador";
}

/** Evento: o "vendo como" mudou sem recarregar (a raiz recalcula o --casca-topo). */
export const EVENTO_VENDO_COMO = "empire:vendo-como-mudou";

export function mostrarVendoComo(i: { versao: Versao; impersonando: boolean }): boolean {
  return i.versao === "beta" && i.impersonando;
}

/**
 * Altura (px) da fileira de seção do Beta (`FileiraSecao`: 14 px em cima, alvo
 * de 44 px, folga até o conteúdo). Telas fixas abaixo dela (TV) começam aqui.
 */
export const ALTURA_FILEIRA_PX = 66;

/**
 * Marca do elemento que rola a tela inteira quando ela não rola no
 * #app-scroll (Charts e a TV, no Beta): tocar na aba ativa sobe ele também.
 */
export const ATRIBUTO_ROLAGEM_TELA = "data-rolagem-tela";

/**
 * Marca (só no Beta) da tela fixa que É a própria tela (a TV ocupa a área
 * toda num elemento fixo). Qualquer outro elemento fixo dentro do #app-scroll
 * é camada por cima (folha, modal de estado local): deslizar não troca de aba lá.
 */
export const ATRIBUTO_TELA_FIXA = "data-tela-fixa";

/** Altura (px) da faixa "Versão anterior" e da faixa "vendo como". */
const ALTURA_FAIXA_PX = 32;

/**
 * Mini player de música do Beta (protótipo `.mini`): 54 px de altura, 6 px
 * acima da barra de 5 abas no celular (12 px da borda no tablet e na tela
 * empilhada do celular, que não tem a barra). No
 * computador vira barra de ponta a ponta de 84 px colada embaixo. Com uma
 * faixa carregada, o Beta reserva essa altura embaixo do conteúdo e das telas
 * fixas, para nada ficar escondido atrás do player.
 */
export const ALTURA_MINI_PLAYER_PX = 54;
const FOLGA_MINI_PLAYER_PX = 6;
export const ALTURA_BARRA_PLAYER_PX = 84;
/** Folga entre o topo do player e o que flutua acima dele (mini da TV, botões flutuantes). */
const FOLGA_ACIMA_PLAYER_PX = 12;

/**
 * Variáveis CSS que a casca ativa põe no seu contêiner raiz:
 * --casca-topo (altura do topo), --casca-rodape (folga embaixo do conteúdo),
 * --casca-baixo (onde os players flutuantes se apoiam) e --casca-esquerda
 * (largura do trilho lateral), mais --casca-tela-topo/--casca-tela-baixo (onde
 * telas fixas de tela cheia, como Charts e TV, começam e terminam; na versão
 * anterior não contam a faixa, como hoje). Na versão anterior são exatamente os valores de hoje.
 * Só no Beta: --casca-acima-player (onde o que flutua por cima, como o mini da
 * TV, se apoia: 12 px acima do player, ou --casca-baixo sem faixa).
 * `comPlayer` (só Beta): há uma faixa no mini player; o rodapé e o fim das
 * telas fixas sobem a altura dele (no computador, a da barra de 84 px).
 * `empilhada` (só Beta): tela empilhada (`paginaEmpilhada`), sem a barra de
 * baixo no celular.
 */
export function varsDaCasca(
  beta: boolean,
  tamanho: TamanhoCasca,
  comFaixa: boolean,
  vendoComo: boolean,
  comPlayer = false,
  empilhada = false,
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
  const celular = tamanho === "celular";
  // Celular com a barra de 5 abas embaixo (a tela empilhada tira a barra).
  const comBarra = celular && !empilhada;
  // Sem a barra (tablet/computador ou tela empilhada): o mini player flutua 12 px acima da borda de baixo.
  const baixo = comBarra ? "calc(3.5rem + env(safe-area-inset-bottom))" : "calc(0.75rem + env(safe-area-inset-bottom))";
  const vars = {
    "--casca-topo": topo,
    "--casca-rodape": "calc(var(--casca-baixo) + 1rem)",
    "--casca-baixo": baixo,
    "--casca-esquerda": celular ? "0px" : tamanho === "tablet" ? "92px" : "240px",
    "--casca-tela-topo": topo,
    "--casca-tela-baixo": comBarra ? "var(--casca-baixo)" : "0px",
    "--casca-acima-player": "var(--casca-baixo)",
  };
  if (!comPlayer) return vars;
  if (tamanho === "computador") {
    const barra = ALTURA_BARRA_PLAYER_PX;
    return {
      ...vars,
      "--casca-rodape": `calc(${barra}px + 1rem)`,
      "--casca-tela-baixo": `${barra}px`,
      "--casca-acima-player": `calc(${barra}px + ${FOLGA_ACIMA_PLAYER_PX}px)`,
    };
  }
  // A folga de 6 px só existe em cima da barra de abas; sem ela o mini fica em --casca-baixo.
  const mini = ALTURA_MINI_PLAYER_PX + (comBarra ? FOLGA_MINI_PLAYER_PX : 0);
  return {
    ...vars,
    "--casca-rodape": `calc(var(--casca-baixo) + ${mini}px + 1rem)`,
    "--casca-tela-baixo": `calc(var(--casca-baixo) + ${mini}px)`,
    "--casca-acima-player": `calc(var(--casca-baixo) + ${mini}px + ${FOLGA_ACIMA_PLAYER_PX}px)`,
  };
}
