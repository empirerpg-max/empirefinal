// Lógica pura da Imprensa no Beta (fase 4, Task 16): as 6 abas da fileira, a aba que vem da URL e para onde vai um
// link `?postId=` (o sino e o Início mandam `/social?postId=<id>` mesmo quando o id é de uma News).

export const ABAS_IMPRENSA = ["News", "Revistas", "Entrevistas", "Forbes", "Metacritic", "Empirefork"] as const;
export type AbaImprensa = (typeof ABAS_IMPRENSA)[number];

/** Valores em minúsculo que os links antigos de `/acervo` (Criar, Início, notificações) já usam. */
const ANTIGOS: Record<string, AbaImprensa> = {
  revistas: "Revistas",
  entrevistas: "Entrevistas",
  forbes: "Forbes",
  metacritic: "Metacritic",
  pitchfork: "Empirefork",
};

/** Aba da URL (`?aba=`): nome da aba vale, o valor antigo em minúsculo também; o resto cai em News. */
export function abaImprensaDaUrl(s: Record<string, unknown>): AbaImprensa {
  const v = s?.aba;
  if ((ABAS_IMPRENSA as readonly unknown[]).includes(v)) return v as AbaImprensa;
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(ANTIGOS, v) ? ANTIGOS[v] : "News";
}

/** Id da aba no estado interno de `acervo.tsx` (os ids em minúsculo que a tela já usa). */
export function idInternoDaAba(a: AbaImprensa): "news" | "revistas" | "entrevistas" | "forbes" | "metacritic" | "pitchfork" {
  return a === "Empirefork" ? "pitchfork" : (a.toLowerCase() as "news" | "revistas" | "entrevistas" | "forbes" | "metacritic");
}

/** Para onde vai um `?postId=` no Beta: News abre a matéria na Imprensa; post comum continua nos comentários do Social. */
export function destinoDoPostId(id: string, ehNews: boolean): { to: string; search: Record<string, string> } {
  return ehNews ? { to: "/acervo", search: { aba: "News", postId: id } } : { to: "/social", search: { postId: id } };
}
