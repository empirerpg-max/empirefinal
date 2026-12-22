// Regras do painel de admin do "Social no D1" (PainelSocialD1, dentro da Gestão).
//
// A virada do Social tem uma ORDEM obrigatória — carregar → contadores → ligar — e o
// servidor recusa (409) quem pula um passo ou recarrega com a leitura ligada
// (backend/src/controllers/adminMigrarSocialD1Controller.ts). Aqui ficam as mesmas
// recusas, em português e ANTES do clique, para o painel explicar o motivo em vez de
// deixar o botão dar erro. Só leitura: nenhuma destas funções chama rota nenhuma.

/** Estado da chave `Social` na tabela de estados do D1 (mesmos valores do porteiro). */
export type EstadoSocialD1 = "off" | "carregando" | "on" | "pausado";

export type PassoSocialD1 = "migrar" | "contadores" | "ligar" | "desligar";

export interface StatusSocialD1 {
  estado: EstadoSocialD1;
  noD1: {
    posts: number;
    comentarios: number;
    perfis: number;
    news: number;
    banners: number;
    curtidas: number;
    totalLikes: number;
  };
  contadores: { perfis: number; posts: number; curtidas: number; comentarios: number; reposts: number };
}

const ROTULOS: Record<EstadoSocialD1, string> = {
  off: "Planilha (antigo)",
  carregando: "Ligando…",
  on: "D1 (planilha = cópia)",
  pausado: "Desligando…",
};

export function rotuloEstado(estado: EstadoSocialD1): string {
  return ROTULOS[estado];
}

/** Algo já foi carregado no D1? (as duas tabelas que a virada exige ter conteúdo) */
const temCarga = (s: StatusSocialD1): boolean => s.noD1.posts > 0 || s.noD1.perfis > 0;

/** O próximo passo da virada, para o painel destacar um botão só. */
export function passoAtual(s: StatusSocialD1): PassoSocialD1 {
  if (s.estado === "on") return "desligar";
  if (!temCarga(s)) return "migrar";
  if (s.contadores.perfis === 0) return "contadores";
  return "ligar";
}

/**
 * Por que este passo está bloqueado agora — ou `null` se está liberado.
 * Cada motivo é o mesmo que o servidor usaria para recusar, dito antes do clique.
 */
export function motivoBloqueio(s: StatusSocialD1, passo: PassoSocialD1): string | null {
  if (s.estado === "carregando" || s.estado === "pausado") {
    return "Espere: a virada está em andamento. Atualize o status em alguns segundos.";
  }

  if (passo === "desligar") {
    return s.estado === "on" ? null : "O Social já está lendo da planilha — não há o que desligar.";
  }

  if (s.estado === "on") {
    if (passo === "ligar") return "O Social já está lendo do D1.";
    return "Desligue a leitura primeiro: com ela ligada, isto apagaria curtidas e reposts que só existem no D1.";
  }

  // `migrar` é o passo que CRIA a carga: a trava abaixo é só dos passos seguintes.
  if (passo === "migrar") return null;
  if (!temCarga(s)) return "Carregue as abas no D1 primeiro (passo 1).";
  if (passo === "ligar" && s.contadores.perfis === 0) {
    return "Monte os contadores de seguidores primeiro (passo 2), senão todo mundo ligaria com 0 seguidor.";
  }
  return null;
}

/** Uma linha com o estado e as contagens dos dois lados, sem inventar número. */
export function resumoStatus(s: StatusSocialD1): string {
  const carga = temCarga(s)
    ? `no D1: ${s.noD1.posts} posts, ${s.noD1.comentarios} comentários, ${s.noD1.perfis} perfis, ${s.noD1.curtidas} curtidas`
    : "no D1: nada carregado";
  const contadores =
    s.contadores.perfis > 0 ? `contadores de ${s.contadores.perfis} perfis` : "contadores não montados";
  return `${rotuloEstado(s.estado)} · ${carga} · ${contadores}`;
}

// ------------------------------------------- o que a conferência da carga achou

/** Resposta de `POST /api/admin/social-d1/migrar` (ResultadoMigracaoSocial do servidor). */
export interface DadosMigracaoSocial {
  posts: number;
  comentarios: number;
  perfis: number;
  news: number;
  banners: number;
  curtidas: number;
  totalLikes: number;
  noD1: Omit<DadosMigracaoSocial, "noD1" | "duplicadas" | "ignoradas" | "conferido">;
  duplicadas: { posts: number[]; perfis: number[]; news: number[]; banners: number[] };
  /** Linhas sem id na coluna A: o leitor de hoje também as descarta. */
  ignoradas: number[];
  conferido: boolean;
}

const ABA_DE: Record<keyof DadosMigracaoSocial["duplicadas"], string> = {
  posts: "SOCIAL_POSTS",
  perfis: "SOCIAL_PERFIS",
  news: "SOCIAL_NEWS",
  banners: "SOCIAL_BANNERS",
};

const NOME_CONTAGEM: Record<string, string> = {
  posts: "posts",
  comentarios: "comentários",
  perfis: "perfis",
  news: "matérias",
  banners: "banners",
  curtidas: "curtidas",
  totalLikes: "total de likes",
};

/** Até 20 números; o resto vira "e mais N" (a lista cabe na tela do celular). */
function lista(ns: number[]): string {
  if (ns.length <= 20) return ns.join(", ") + ".";
  return ns.slice(0, 20).join(", ") + `, e mais ${ns.length - 20}.`;
}

/**
 * O que a conferência da carga achou, em frases prontas para a tela: o que não bate
 * (com os dois números), as linhas repetidas por aba e as linhas sem id. Lista vazia
 * quando a conferência bateu — ou quando não veio dado nenhum.
 */
export function detalheMigracao(d: DadosMigracaoSocial | null | undefined): string[] {
  if (!d || !d.noD1) return [];
  const linhas: string[] = [];

  const diferentes = (Object.keys(NOME_CONTAGEM) as (keyof typeof NOME_CONTAGEM)[])
    .map((k) => [k, (d as never as Record<string, number>)[k], (d.noD1 as never as Record<string, number>)[k]] as const)
    .filter(([, naAba, noD1]) => typeof naAba === "number" && typeof noD1 === "number" && naAba !== noD1);
  if (diferentes.length) {
    linhas.push(
      "Não bate: " + diferentes.map(([k, a, b]) => `${NOME_CONTAGEM[k]}, ${a} na planilha × ${b} no D1`).join("; ") + ".",
    );
  }

  for (const chave of Object.keys(ABA_DE) as (keyof typeof ABA_DE)[]) {
    const ns = d.duplicadas?.[chave] ?? [];
    if (ns.length) linhas.push(`Linhas repetidas em ${ABA_DE[chave]} (o D1 guarda uma vez só): ${lista(ns)}`);
  }

  if (d.ignoradas?.length) linhas.push(`Linhas sem id, deixadas de fora: ${lista(d.ignoradas)}`);
  return linhas;
}
