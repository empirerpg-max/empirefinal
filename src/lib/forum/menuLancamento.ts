// Itens do ⋯ da página do lançamento (fase 2+3, Task 16). Só decide o que MOSTRAR; as rotas de admin recusam
// quem não é admin (conferido no roteador `lancamento-2-3`).
export type ItemMenuLancamento = "compartilhar" | "reportar" | "editar-lancamento" | "editar-topico" | "pendente" | "excluir";

/**
 * Jogador comum: Compartilhar e Reportar. Dono do lançamento (ou admin): + Editar lançamento. Só admin: Editar
 * tópico, Marcar como pendente e Excluir tópico (destrutivo por último).
 */
export function itensMenuLancamento(i: { ehDono: boolean; ehAdmin: boolean }): ItemMenuLancamento[] {
  const itens: ItemMenuLancamento[] = ["compartilhar", "reportar"];
  if (i.ehDono || i.ehAdmin) itens.push("editar-lancamento");
  if (i.ehAdmin) itens.push("editar-topico", "pendente", "excluir");
  return itens;
}
