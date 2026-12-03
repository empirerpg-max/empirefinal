// Regras puras da versão do Beta test (sem DOM, fetch nem backend):
// usadas pelo app e pelo Worker.
export type ModoBeta = "desligado" | "convidados" | "todos" | "obrigatorio";
export type Versao = "beta" | "anterior";
export type ConfigBeta = { modo: ModoBeta; convidados: string[] };

export const CONFIG_BETA_PADRAO: ConfigBeta = { modo: "desligado", convidados: [] };

const MODOS: readonly string[] = ["desligado", "convidados", "todos", "obrigatorio"];
const MAX_CONVIDADOS = 500;

/** Lê a config salva (JSON); qualquer coisa fora do formato vira o padrão. */
export function lerConfigBeta(raw: string | null): ConfigBeta {
  if (!raw) return { ...CONFIG_BETA_PADRAO, convidados: [] };
  let o: unknown;
  try {
    o = JSON.parse(raw);
  } catch {
    return { ...CONFIG_BETA_PADRAO, convidados: [] };
  }
  if (!o || typeof o !== "object") return { ...CONFIG_BETA_PADRAO, convidados: [] };
  const { modo, convidados } = o as { modo?: unknown; convidados?: unknown };
  if (typeof modo !== "string" || !MODOS.includes(modo)) return { ...CONFIG_BETA_PADRAO, convidados: [] };
  const lista: string[] = [];
  if (Array.isArray(convidados)) {
    for (const c of convidados) {
      if (typeof c !== "string") continue;
      const t = c.trim();
      if (t && !lista.includes(t)) lista.push(t);
      if (lista.length >= MAX_CONVIDADOS) break;
    }
  }
  return { modo: modo as ModoBeta, convidados: lista };
}

/** Quem vê o Beta, se pode voltar à versão anterior e qual versão abre. */
export function estadoBeta(i: {
  modo: ModoBeta;
  convidado: boolean;
  admin: boolean;
  escolha: Versao | null;
}): { podeVer: boolean; podeVoltar: boolean; versao: Versao } {
  const { modo, convidado, admin, escolha } = i;
  if (modo === "obrigatorio") return { podeVer: true, podeVoltar: false, versao: "beta" };
  // Admin vê o Beta em qualquer modo (testa antes de ligar).
  const podeVer = admin || modo === "todos" || (modo === "convidados" && convidado);
  if (!podeVer) return { podeVer: false, podeVoltar: false, versao: "anterior" };
  const padrao: Versao = modo === "desligado" ? "anterior" : "beta";
  return { podeVer: true, podeVoltar: true, versao: escolha ?? padrao };
}

export const MOTIVOS_VOLTA = ["nao_achei", "quebrou", "lento", "visual_antigo", "outro"] as const;
export type MotivoVolta = (typeof MOTIVOS_VOLTA)[number];

export const ROTULO_MOTIVO: Record<MotivoVolta, string> = {
  nao_achei: "Não achei uma função",
  quebrou: "Algo quebrou",
  lento: "Ficou lento",
  visual_antigo: "Prefiro o visual antigo",
  outro: "Outro",
};

/** O que o app sabe do Beta para este jogador (resposta de GET /api/beta/estado). */
export type EstadoBeta = {
  modo: ModoBeta;
  podeVer: boolean;
  podeVoltar: boolean;
  versao: Versao;
  boasVindasVistas: boolean;
};

/** Estado de segurança: sem Beta, versão anterior, sem boas-vindas. */
export const ESTADO_SEGURO: EstadoBeta = {
  modo: "desligado",
  podeVer: false,
  podeVoltar: false,
  versao: "anterior",
  boasVindasVistas: true,
};

/** Ação de uso ao voltar para a versão anterior: só o código do motivo, nunca texto livre. */
export function acaoUsoVoltar(motivo?: MotivoVolta | null): string {
  return `beta:voltar:${motivo && (MOTIVOS_VOLTA as readonly string[]).includes(motivo) ? motivo : "sem_motivo"}`;
}

/** Faixa "Versão anterior": só para quem pode ver o Beta e está na anterior. */
export function mostrarFaixa(e: EstadoBeta): boolean {
  return e.podeVer && e.versao === "anterior";
}

/** Selo "BETA" no topo: só na versão beta. */
export function mostrarSelo(e: EstadoBeta): boolean {
  return e.versao === "beta";
}

/**
 * Popup de boas-vindas abre sozinho: só no Beta, com o estado já confirmado
 * pelo servidor (`carregado`; o guardado no aparelho pode estar velho) e
 * enquanto o jogador não o viu.
 */
export function mostrarBoasVindas(e: EstadoBeta, carregado: boolean): boolean {
  return carregado && e.versao === "beta" && !e.boasVindasVistas;
}

export type AcaoBoasVindas = "tutorial" | "comecar" | "anterior";

/**
 * Botões do popup de boas-vindas, na ordem da tela. "Prefiro a versão
 * anterior" só para quem pode voltar (nunca no modo obrigatório) e nunca na
 * revisão ("Ver de novo o que mudou", aberta pelo Como usar).
 */
export function acoesBoasVindas(e: EstadoBeta, revisao: boolean): AcaoBoasVindas[] {
  return e.podeVoltar && !revisao ? ["tutorial", "comecar", "anterior"] : ["tutorial", "comecar"];
}

/** Teto da espera dos popups diários pelo estado do Beta (depois disso, desenham como hoje). */
export const ESPERA_MAX_POPUPS_MS = 1500;

/**
 * Os popups diários (VMA, votação, festival) ficam sem desenhar agora? Nunca
 * junto com as boas-vindas do Beta: seguram enquanto elas estão na tela ou vão
 * abrir nesta montagem. Enquanto o estado do servidor não chega, seguram só se
 * o estado guardado já diz que o jogador vê o Beta, e no máximo
 * `ESPERA_MAX_POPUPS_MS` (`esperaEsgotada`). Quem nunca viu o Beta não espera.
 */
export function segurarPopupsDiarios(i: {
  estado: EstadoBeta;
  confirmando: boolean;
  esperaEsgotada: boolean;
  boasVindasNaTela: boolean;
  boasVindasPendente: boolean;
}): boolean {
  if (i.estado.versao === "beta" && (i.boasVindasNaTela || i.boasVindasPendente)) return true;
  return i.confirmando && !i.esperaEsgotada && (i.estado.podeVer || i.estado.versao === "beta");
}

/** Evento: abre a folha do selo BETA de fora do topo (ex.: "Abrir o Beta test" do tutorial). A `CascaBeta` ouve. */
export const EVENTO_ABRIR_FOLHA_BETA = "empire:abrir-folha-beta";
