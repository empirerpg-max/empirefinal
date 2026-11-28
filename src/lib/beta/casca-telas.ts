// Regras puras das telas da casca nova do Beta (sem DOM, fetch nem React).

export const ALTURA_TOPO_BETA = 56;
import { ABAS_BETA, abaDaRota, type AbaBeta } from "./casca";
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

export const LARGURA_TRILHO = 88;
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
    { rotulo: "Perfil e economia", to: "/perfil" },
    { rotulo: "Meus lançamentos", to: "/empire-play/gestao" },
  ],
} as const;
