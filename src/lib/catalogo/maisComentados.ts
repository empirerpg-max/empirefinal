// "Mais comentados no Fórum (7 dias)" do Catálogo › Início: sai do resumo do Fórum (`/api/forum/resumo`),
// sem pedido próprio. Chave do resumo = "<tipo>:<tópico normalizado>" (tipo: musica | album | video).

export type ResumoTopicoCliente = {
  total: number;
  total7d: number;
  ultimoEm: string;
  ultimoAutor: string;
  ultimoTrecho: string;
};
export type ResumoForumCliente = Record<string, ResumoTopicoCliente>;

export type TipoTopico = "musica" | "album" | "video";
export type TopicoComentado = { chave: string; tipo: TipoTopico; topico: string; total7d: number; total: number };

const TIPOS: readonly string[] = ["musica", "album", "video"];

/** Os `n` tópicos com mais comentários nos últimos 7 dias (maior primeiro); quem tem 0 fica de fora. */
export function maisComentados7d(resumo: ResumoForumCliente | null | undefined, n = 10): TopicoComentado[] {
  if (!resumo) return [];
  const lista: TopicoComentado[] = [];
  for (const [chave, r] of Object.entries(resumo)) {
    const i = chave.indexOf(":");
    const tipo = chave.slice(0, i);
    const topico = chave.slice(i + 1);
    if (i < 0 || !TIPOS.includes(tipo) || !topico || !r || !(r.total7d > 0)) continue;
    lista.push({ chave, tipo: tipo as TipoTopico, topico, total7d: r.total7d, total: r.total ?? 0 });
  }
  lista.sort((a, b) => b.total7d - a.total7d || b.total - a.total);
  return lista.slice(0, Math.max(0, n));
}

/** Chave de comparação de um id de tópico, igual à do servidor (`normalizeComparison`: sem acento, minúsculo). */
export function chaveTopico(id: unknown): string {
  return String(id ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[​-‍﻿]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
