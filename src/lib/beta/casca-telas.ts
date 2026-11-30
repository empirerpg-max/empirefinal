// Regras puras das telas da casca nova do Beta (sem DOM, fetch nem React).

import { ABAS_BETA, FILEIRA_INICIO, ITENS_CRIAR, abaDaRota, naFileiraInicio, type AbaBeta, type ItemCriar } from "./casca";
import type { NomeIconePrototipo } from "@/components/CascaBeta/IconesPrototipo";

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

// ---- Meu Império e fileira do Início (Task 5; visual do protótipo na fase V) ----

/** Ação de um item do Meu Império que não é navegação. */
export type AcaoMeuImperio = "sair" | "boas-vindas" | "notificacoes" | "beta" | "voltar-admin";
/** Item que abre um bloco dentro do próprio grupo (lista ou formulário de hoje). */
export type ExpansaoMeuImperio = "salvos" | "playlists" | "entrar-como";

/**
 * Linha de grupo do protótipo (`openPage('me')`): ícone colorido 30×30
 * (`cor`), título e subtítulo. Navega (`to`), faz uma ação (`acao`) ou
 * abre um bloco (`expande`; com `to`, o bloco traz o link para a tela).
 */
export type ItemMeuImperio = {
  id: string;
  rotulo: string;
  subtitulo?: string;
  icone: NomeIconePrototipo;
  cor: string;
  to?: string;
  search?: Record<string, string>;
  acao?: AcaoMeuImperio;
  expande?: ExpansaoMeuImperio;
};

/** Evento que reabre a folha de boas-vindas (só a lista, sem os 3 botões). */
export const EVENTO_ABRIR_BOAS_VINDAS = "beta:abrir-boas-vindas";
/** Evento que abre a página Notificações do Beta (detail "config" abre direto a configuração). */
export const EVENTO_ABRIR_NOTIFICACOES = "beta:abrir-notificacoes";

export type GrupoMeuImperio = { titulo: string; itens: ItemMeuImperio[] };

const GESTAO_MI = "/empire-play/gestao";

/**
 * Grupos do Meu Império na ordem do protótipo (Economia, Estúdio,
 * Biblioteca, Premiações e festivais, Admin, App), com tudo o que a tela de
 * hoje tem (Salvos, Minhas playlists, Artistas, Discografia, Premiações,
 * Festivais, Entrar como usuário, Gestão de usuários, Uso do app, Beta
 * test, Guia, Onde ficou cada coisa, Sair). Admin só para admin; vendo
 * como outro usuário, o grupo Admin traz só "Voltar a ser admin".
 */
export function gruposMeuImperio(admin: boolean, { impersonando = false }: { impersonando?: boolean } = {}): GrupoMeuImperio[] {
  const grupos: GrupoMeuImperio[] = [
    {
      titulo: "Economia",
      itens: [
        { id: "ponto", icone: "target", cor: "#0ea5e9", rotulo: "Ponto", subtitulo: "Distribuir pontos, playlists e tabela de valores", to: "/ponto" },
        { id: "market", icone: "bag", cor: "#10b981", rotulo: "Market", subtitulo: "Produtos e Spotlight Banner", to: "/market" },
        { id: "leilao", icone: "gavel", cor: "#f59e0b", rotulo: "Leilão", subtitulo: "Lances e itens em leilão", to: "/market/leilao" },
        { id: "prestigio", icone: "star", cor: "#a855f7", rotulo: "Como ganhar prestígio", to: "/market/regras" },
      ],
    },
    {
      titulo: "Estúdio",
      itens: [
        { id: "lancamentos", icone: "pen", cor: "#7c3aed", rotulo: "Meus lançamentos", subtitulo: "Editar músicas, vídeos, álbuns e pre-saves", to: GESTAO_MI },
        { id: "spotlight", icone: "image", cor: "#0ea5e9", rotulo: "Meus Spotlight Banners", subtitulo: "Ver e excluir", to: GESTAO_MI },
        { id: "performance", icone: "mic", cor: "#ec4899", rotulo: "Performance Award", subtitulo: "Na Gestão de lançamentos", to: GESTAO_MI },
      ],
    },
    {
      titulo: "Biblioteca",
      itens: [
        { id: "salvos", icone: "heart", cor: "#e11d48", rotulo: "Salvos", expande: "salvos" },
        { id: "playlists", icone: "list", cor: "#7c3aed", rotulo: "Minhas playlists", to: "/empire-play/playlists", expande: "playlists" },
        { id: "artistas", icone: "users", cor: "#0ea5e9", rotulo: "Artistas", subtitulo: "Todos os artistas do Empire", to: "/artistas", search: { filter: "all" } },
        { id: "discografia", icone: "album", cor: "#64748b", rotulo: "Discografia", subtitulo: "Álbuns de todos os artistas", to: "/empire-play/albuns" },
      ],
    },
    {
      titulo: "Premiações e festivais",
      itens: [
        { id: "awards", icone: "trophy", cor: "#f59e0b", rotulo: "Abrir Premiações", subtitulo: "Abertas agora, resultados e seus prêmios", to: "/awards" },
        { id: "indicar", icone: "trophy", cor: "#f59e0b", rotulo: "Indicar", subtitulo: "Indicações das premiações abertas", to: "/premiacoes/indicar" },
        { id: "votacao", icone: "star", cor: "#e11d48", rotulo: "Votação", subtitulo: "Categorias abertas para votar", to: "/premiacoes/votacao" },
        { id: "retroativo", icone: "archive", cor: "#64748b", rotulo: "Prêmios já ganhos (retroativo)", to: "/premiacoes" },
        { id: "festival", icone: "ticket", cor: "#ec4899", rotulo: "Inscrição em festival", to: "/festivais/inscricao" },
      ],
    },
  ];
  if (impersonando) {
    grupos.push({
      titulo: "Admin",
      itens: [{ id: "voltar-admin", icone: "users", cor: "#f59e0b", rotulo: "Voltar a ser admin", subtitulo: "Você está vendo o app como outro usuário", acao: "voltar-admin" }],
    });
  } else if (admin) {
    grupos.push({
      titulo: "Admin",
      itens: [
        { id: "beta-admin", icone: "rocket", cor: "#f59e0b", rotulo: "Beta test (reportes e chave)", subtitulo: "Chave do Beta, quem vê e reportes", to: "/beta-admin" },
        { id: "uso", icone: "chart", cor: "#0ea5e9", rotulo: "Uso do app", subtitulo: "Telas e ações mais usadas na semana · anterior × Beta", to: "/uso-do-app" },
        { id: "entrar-como", icone: "users", cor: "#475569", rotulo: "Entrar como usuário", subtitulo: "Ver o app como um jogador", expande: "entrar-como" },
        { id: "usuarios", icone: "users", cor: "#b91c1c", rotulo: "Gestão de usuários", subtitulo: "Deslogar, bloquear e desbloquear jogadores", to: "/gestao-usuarios" },
        { id: "banners", icone: "image", cor: "#475569", rotulo: "Banners do Catálogo", to: GESTAO_MI, search: { tab: "banners" } },
        { id: "tv", icone: "tv", cor: "#475569", rotulo: "Programação da Empire TV", subtitulo: "Vídeos pendentes e publicar", to: GESTAO_MI, search: { tab: "empiretv" } },
        { id: "painel", icone: "list", cor: "#475569", rotulo: "Painel do catálogo", subtitulo: "Fila de backup e D1", to: GESTAO_MI, search: { tab: "empiretv" } },
      ],
    });
  }
  grupos.push({
    titulo: "App",
    itens: [
      { id: "notificacoes", icone: "bell", cor: "#e11d48", rotulo: "Notificações", subtitulo: "O que receber no celular", acao: "notificacoes" },
      { id: "canais", icone: "send", cor: "#0ea5e9", rotulo: "Canais oficiais", to: "/acesso-rapido" },
      { id: "guia", icone: "help", cor: "#64748b", rotulo: "Guia de Sobrevivência", subtitulo: "Como usar: Beta test e versão anterior", to: "/tutorial" },
      { id: "onde", icone: "help", cor: "#957af8", rotulo: "Onde ficou cada coisa", subtitulo: "O que mudou de lugar no Beta", acao: "boas-vindas" },
      { id: "beta", icone: "help", cor: "#f59e0b", rotulo: "Beta test", subtitulo: "Reportar problema ou voltar para a versão anterior", acao: "beta" },
      { id: "sair", icone: "logout", cor: "#475569", rotulo: "Sair", acao: "sair" },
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

/**
 * Altura da fileira do Início no começo do #app-scroll (protótipo: 18 em cima,
 * chip de 37, 18 embaixo). Ela rola com a tela; só a sala da TV (tela `fixed`)
 * ainda conta com ela em --casca-topo para começar logo abaixo da fileira.
 */
export const ALTURA_FILEIRA_INICIO = 73;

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
  // A fileira do Início fica dentro do #app-scroll (rola com a tela): só o topo.
  const paddingTop = alturaTopoBeta(e.vendoComo);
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
    // Com a fileira do Início (que fica no começo da rolagem), as telas fixas
    // dessas rotas (sala da TV) começam logo abaixo dela.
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
