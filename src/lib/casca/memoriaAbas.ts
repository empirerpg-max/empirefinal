// Memória por aba: onde o jogador parou (rota + rolagem) em cada aba da casca.
import { ABAS_CASCA, type AbaId } from "./abas";

export type MemoriaAbas = Partial<Record<AbaId, { href: string; rolagem: number }>>;

export function lembrar(m: MemoriaAbas, aba: AbaId, href: string, rolagem: number): MemoriaAbas {
  return { ...m, [aba]: { href, rolagem } };
}

export function destinoAoTocar(
  m: MemoriaAbas,
  aba: AbaId,
  abaAtual: AbaId | null,
): { tipo: "topo" } | { tipo: "ir"; href: string; rolagem: number } {
  if (aba === abaAtual) return { tipo: "topo" };
  const salvo = m[aba];
  if (salvo) return { tipo: "ir", href: salvo.href, rolagem: salvo.rolagem };
  const raiz = ABAS_CASCA.find((a) => a.id === aba)?.para ?? "/";
  return { tipo: "ir", href: raiz, rolagem: 0 };
}
