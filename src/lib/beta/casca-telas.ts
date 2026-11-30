// Regras puras das telas da casca nova do Beta (sem DOM, fetch nem React).

import { ABAS_BETA, FILEIRA_INICIO, ITENS_CRIAR, abaDaRota, naFileiraInicio, type AbaBeta, type ItemCriar } from "./casca";

// Protótipo: 58 px (8 de folga em cima + 49 + 1 de borda).
export const ALTURA_TOPO_BETA = 58;
export const ALTURA_VENDO_COMO = 32;

export type IdItemTopo = "busca" | "criar" | "sino" | "perfil";

/** Botões da direita do topo, na ordem. Sem ☰ e sem Recarregar. */
export function itensTopoBeta({ mostrarCriar }: { mostrarCriar: boolean }): { id: IdItemTopo; ariaLabel: string | null }[] {
  const itens: { id: IdItemTopo; ariaLabel: string | null }[] = [{ id: "busca", ariaLabel: null }];
  if (mostrarCriar) itens.push({ id: "criar", ariaLabel: "Criar" });
  itens.push({ id: "sino", ariaLabel: null }, { id: "perfil", ariaLabel: "Meu Império" });
  return itens;
}

/** A faixa "Vendo como" só aparece quando o admin está vendo como outro usuário. */
export function mostrarVendoComo(impersonando: boolean): boolean {
  return impersonando;
}

/** Altura total do topo (com a faixa, se houver) mais a área segura de cima. */
export function alturaTopoBeta(vendoComo: boolean): string {
  const px = ALTURA_TOPO_BETA + (vendoComo ? ALTURA_VENDO_COMO : 0);
  return `calc(${px}px + env(safe-area-inset-top))`;
}

export const LARGURA_TRILHO = 92;
export const LARGURA_LATERAL = 240;

/** As 5 abas, com a ativa marcada para a rota atual. */
export function itensNavegacao(pathname: string): { id: AbaBeta; rotulo: string; to: string; ativa: boolean }[] {
  const ativa = abaDaRota(pathname);
  return ABAS_BETA.map((a) => ({ ...a, ativa: a.id === ativa }));
}

/** Tocar na aba já ativa: sobe ao topo em vez de navegar. */
export function deveSubirAoTopo(ativa: boolean): boolean {
  return ativa;
}

export const LATERAL_BIBLIOTECA = {
  titulo: "Sua biblioteca",
  itens: [{ rotulo: "Minhas playlists", to: "/empire-play/playlists" }],
} as const;

export const LATERAL_MEU_IMPERIO = {
  titulo: "Meu Império",
  itens: [
    { rotulo: "Ponto", to: "/ponto" },
    { rotulo: "Perfil e economia", to: "/perfil" },
    { rotulo: "Meus lançamentos", to: "/empire-play/gestao" },
  ],
} as const;

/** Itens de "Mais opções" que a pessoa vê (os `soAdmin` só para admin). */
export function itensMaisVisiveis(admin: boolean): ItemCriar[] {
  return ITENS_CRIAR.mais.filter((i) => admin || !i.soAdmin);
}

/** Itens de "Mais opções" de todos (sem os de admin). */
export function itensMaisDeTodos(): ItemCriar[] {
  return ITENS_CRIAR.mais.filter((i) => !i.soAdmin);
}

/** Itens do subtítulo "Só admin" (vazio para quem não é admin). */
export function itensSoAdmin(admin: boolean): ItemCriar[] {
  return admin ? ITENS_CRIAR.mais.filter((i) => i.soAdmin) : [];
}

/**
 * Rótulo do botão (protótipo): "Mais opções" / "Menos opções" e a contagem
 * dos itens de todos; os de admin ficam à parte, sob "Só admin".
 */
export function rotuloMaisOpcoes(aberto = false): { texto: string; contagem: string } {
  return { texto: aberto ? "Menos opções" : "Mais opções", contagem: `(${itensMaisDeTodos().length})` };
}

/** Para onde o item navega (argumento do `navigate`). */
export function destinoDoItem(item: { to: string; search?: Record<string, string> }): { to: string; search?: Record<string, string> } {
  return item.search ? { to: item.to, search: item.search } : { to: item.to };
}

// ---- Meu Império e fileira do Início (Task 5) ----

export type ItemMeuImperio =
  | { rotulo: string; to: string; search?: Record<string, string> }
  | { rotulo: string; acao: "sair" | "boas-vindas" };

/** Evento que reabre a folha de boas-vindas (só a lista, sem os 3 botões). */
export const EVENTO_ABRIR_BOAS_VINDAS = "beta:abrir-boas-vindas";

export type GrupoMeuImperio = { titulo: string; itens: ItemMeuImperio[] };

/** Atalhos do Meu Império (tabela do brief 5). O grupo Admin só existe para admin. */
export function gruposMeuImperio(admin: boolean): GrupoMeuImperio[] {
  const grupos: GrupoMeuImperio[] = [
    {
      titulo: "Estúdio",
      itens: [
        { rotulo: "Meus lançamentos", to: "/empire-play/gestao" },
        { rotulo: "Meus Spotlight Banners", to: "/empire-play/gestao" },
      ],
    },
    {
      titulo: "Economia",
      itens: [
        { rotulo: "Ponto", to: "/ponto" },
        { rotulo: "Market", to: "/market" },
        { rotulo: "Leilão", to: "/market/leilao" },
      ],
    },
    {
      titulo: "Premiações e festivais",
      itens: [
        { rotulo: "Abrir Premiações", to: "/awards" },
        { rotulo: "Indicar", to: "/premiacoes/indicar" },
        { rotulo: "Votação", to: "/premiacoes/votacao" },
        { rotulo: "Inscrição em festival", to: "/festivais/inscricao" },
      ],
    },
    {
      titulo: "Biblioteca",
      itens: [
        { rotulo: "Minhas playlists", to: "/empire-play/playlists" },
        { rotulo: "Artistas", to: "/artistas" },
        { rotulo: "Discografia", to: "/empire-play/albuns" },
      ],
    },
  ];
  if (admin) {
    grupos.push({
      titulo: "Admin",
      itens: [
        { rotulo: "Gestão de usuários", to: "/gestao-usuarios" },
        { rotulo: "Uso do app", to: "/uso-do-app" },
        { rotulo: "Beta test (reportes e chave)", to: "/beta-admin" },
        { rotulo: "Banners", to: "/empire-play/gestao", search: { tab: "banners" } },
        { rotulo: "Programação da Empire TV", to: "/empire-play/gestao", search: { tab: "empiretv" } },
      ],
    });
  }
  grupos.push({
    titulo: "App",
    itens: [
      { rotulo: "Canais oficiais", to: "/acesso-rapido" },
      { rotulo: "Guia de Sobrevivência", to: "/tutorial" },
      { rotulo: "Onde ficou cada coisa", acao: "boas-vindas" },
      { rotulo: "Sair", acao: "sair" },
    ],
  });
  return grupos;
}

/** Aba da fileira do Início acesa para a rota (null fora das rotas dela). */
export function abaFileiraInicioAtiva(pathname: string): { rotulo: string; to: string } | null {
  if (!naFileiraInicio(pathname)) return null;
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const achada = FILEIRA_INICIO.filter((a) => a.to !== "/").find((a) => p === a.to || p.startsWith(a.to + "/"));
  return achada ?? FILEIRA_INICIO[0];
}

// ---- Casca ligada no __root (Task 6) ----

export type Casca = "beta" | "anterior";
export type TamanhoTela = "celular" | "tablet" | "computador";

/** Qual casca o app monta para a versão do jogador. Qualquer outra coisa = anterior. */
export function cascaDaVersao(versao: string | null | undefined): Casca {
  return versao === "beta" ? "beta" : "anterior";
}

/** No computador o Criar fica na barra lateral, não no topo. */
export function mostrarCriarNoTopo(tamanho: TamanhoTela): boolean {
  return tamanho !== "computador";
}

/** No computador o logo e o nome ficam só na barra lateral (o selo continua no topo). */
export function mostrarLogoNoTopo(tamanho: TamanhoTela): boolean {
  return tamanho !== "computador";
}

export const ALTURA_FILEIRA_INICIO = 48;

/** Barra de baixo do celular (protótipo): 6 + 51 + 1 de borda, mais 16 embaixo (ou a área segura, se maior). */
export const ALTURA_BARRA_BAIXO = "calc(58px + max(16px, env(safe-area-inset-bottom)))";
/** Player fixo embaixo no computador (protótipo): 84 px na largura toda. */
export const ALTURA_PLAYER_COMPUTADOR = 84;

/**
 * Altura ocupada embaixo pela casca (barra de baixo e, com faixa aberta, o mini
 * player): celular 74 (+6 +54 = 134), tablet 12 + 54 do mini flutuante,
 * computador o player fixo de 84.
 */
export function alturaBaixoDaCasca(tamanho: TamanhoTela, tocando = false): string {
  if (tamanho === "celular") return tocando ? "calc(118px + max(16px, env(safe-area-inset-bottom)))" : ALTURA_BARRA_BAIXO;
  if (!tocando) return "0px";
  return tamanho === "tablet" ? "calc(66px + env(safe-area-inset-bottom))" : `${ALTURA_PLAYER_COMPUTADOR}px`;
}
export const LARGURA_MAX_CONTEUDO = 1100;

/** Margem esquerda do conteúdo (e do topo) por causa do trilho/barra lateral. */
export function margemEsquerdaDaCasca(tamanho: TamanhoTela): number {
  if (tamanho === "tablet") return LARGURA_TRILHO;
  if (tamanho === "computador") return LARGURA_LATERAL;
  return 0;
}

export type EspacosConteudo = {
  paddingTop: string;
  paddingBottom: string;
  marginLeft?: number;
  paddingInline?: string;
};

/** Espaços do #app-scroll. A versão anterior devolve exatamente os de hoje. */
export function espacosDoConteudo(e: {
  casca: Casca;
  tamanho: TamanhoTela;
  vendoComo: boolean;
  comFileira: boolean;
  comFaixa: boolean;
  alturaFaixa: number;
  /** Há faixa aberta no mini player (o conteúdo termina acima dele). */
  tocando?: boolean;
}): EspacosConteudo {
  if (e.casca === "anterior") {
    return {
      paddingTop: e.comFaixa
        ? `calc(4rem + env(safe-area-inset-top) + ${e.alturaFaixa}px)`
        : "calc(4rem + env(safe-area-inset-top))",
      paddingBottom: "6rem",
    };
  }
  const topo = alturaTopoBeta(e.vendoComo);
  const paddingTop = e.comFileira ? `calc(${topo} + ${ALTURA_FILEIRA_INICIO}px)` : topo;
  // Com faixa aberta o conteúdo termina acima do mini player (nada fica embaixo dele).
  const baixo = alturaBaixoDaCasca(e.tamanho, e.tocando);
  if (e.tamanho === "celular") return { paddingTop, paddingBottom: e.tocando ? `calc(${baixo} + 1rem)` : "6rem" };
  const marginLeft = margemEsquerdaDaCasca(e.tamanho);
  const paddingBottom = e.tocando ? `calc(${baixo} + 2rem)` : "2rem";
  if (e.tamanho === "tablet") return { paddingTop, paddingBottom, marginLeft };
  return {
    paddingTop,
    paddingBottom,
    marginLeft,
    // Conteúdo com no máximo ~1100 px, centrado, sem embrulhar o <Outlet/>.
    // 100% (largura do pai), não 100vw: vw inclui a barra de rolagem da janela.
    paddingInline: `max(0px, calc((100% - ${marginLeft}px - ${LARGURA_MAX_CONTEUDO}px) / 2))`,
  };
}

/**
 * Espaços da casca nova para as telas que usam `fixed` com o topo de 4rem da
 * casca anterior (Charts, sala da TV). Vão como variáveis CSS no <html> e o
 * styles.css (só sob `data-versao="beta"`) as usa; o markup das telas não muda.
 */
export function variaveisDaCasca(e: {
  tamanho: TamanhoTela;
  vendoComo: boolean;
  comFileira: boolean;
  /** Há faixa aberta no mini player (as telas fixas terminam acima dele). */
  tocando?: boolean;
}): Record<"--casca-topo" | "--casca-topo-barra" | "--casca-esquerda" | "--casca-baixo", string> {
  const topo = alturaTopoBeta(e.vendoComo);
  return {
    "--casca-topo": e.comFileira ? `calc(${topo} + ${ALTURA_FILEIRA_INICIO}px)` : topo,
    // Só a barra do topo (sem a fileira do Início): painéis que nascem sob o topo (busca, sino).
    "--casca-topo-barra": topo,
    "--casca-esquerda": `${margemEsquerdaDaCasca(e.tamanho)}px`,
    // Acima da barra de baixo (celular) e, com faixa aberta, do mini player.
    "--casca-baixo": alturaBaixoDaCasca(e.tamanho, e.tocando),
  };
}

export const TEXTO_404 = {
  titulo: "Página não encontrada",
  descricao: "A página que você procura não existe ou foi movida.",
  voltar: "Voltar ao Início",
} as const;
