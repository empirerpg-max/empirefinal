// Resumo do Fórum (`/api/forum/resumo`): total de comentários e último comentário de cada tópico, guardado e
// compartilhado no servidor (reconstruído no máximo a cada 10 min). Aqui: 1 leitura, cache de 5 min, nada repete
// sozinho. Falha ou vazio = quem usa mostra a tela SEM os números (nunca "0 comentários").
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { opcoesConsulta } from "@/lib/consultas";
import type { ResumoForumCliente } from "@/lib/catalogo/maisComentados";

export { maisComentados7d } from "@/lib/catalogo/maisComentados";
export type { ResumoForumCliente as ResumoForum, ResumoTopicoCliente as ResumoTopico } from "@/lib/catalogo/maisComentados";

export async function lerResumoForum(): Promise<ResumoForumCliente> {
  const r = await fetch("/api/forum/resumo");
  const j = await r.json().catch(() => null);
  if (!r.ok || !j?.success || !j.data || typeof j.data !== "object") throw new Error("Resumo do Fórum indisponível");
  return j.data as ResumoForumCliente;
}

export function useResumoForum(): UseQueryResult<ResumoForumCliente> {
  return useQuery({ queryKey: ["forum", "resumo"], queryFn: lerResumoForum, ...opcoesConsulta("catalogo"), retry: false });
}
