// Promessa compartilhada entre pedidos (dedupe "em andamento" no isolate).
//
// No Cloudflare Workers (flag handle_cross_request_promise_resolution, padrão
// na nossa compatibility_date), uma promessa criada no pedido A só se resolve
// dentro de A. Se o pedido B se junta a ela (ex.: `readInFlight`) e A termina
// antes — o usuário fechou a aba, a resposta de A já saiu —, B recebe o erro
// "This promise was created by a request that has since ended, so it can
// never settle..." (09/12: apareceu na tela ao excluir um tópico duplicado).
// Nesse caso B refaz o trabalho por conta própria em vez de falhar.

export function ehPromessaDeOutroPedido(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return (
    msg.includes("request that has since ended") ||
    msg.includes("handle_cross_request_promise_resolution") ||
    msg.includes("Cannot perform I/O on behalf of a different request")
  );
}

/** Espera `p` (criada talvez por outro pedido); se ela morreu com o pedido dono, roda `refazer`. */
export async function aguardarCompartilhada<T>(p: Promise<T>, refazer: () => Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (err) {
    if (ehPromessaDeOutroPedido(err)) return refazer();
    throw err;
  }
}

/**
 * Cache de módulo que guarda a promessa: devolve a guardada; se ela morreu com
 * o pedido dono, `esquecer` a tira do cache e `refazer` lê de novo. Sem isso, a
 * promessa morta ficava no cache e derrubava todo mundo até o prazo vencer.
 */
export function reaproveitar<T>(guardada: Promise<T>, esquecer: () => void, refazer: () => Promise<T>): Promise<T> {
  return aguardarCompartilhada(guardada, () => {
    esquecer();
    return refazer();
  });
}

/** Criação de tabelas uma vez por banco (falha ou promessa morta: tenta de novo). */
export function garantirUmaVez(
  mapa: WeakMap<object, Promise<void>>,
  banco: object,
  criar: () => Promise<void>,
): Promise<void> {
  const esquecer = (p: Promise<void>) => {
    if (mapa.get(banco) === p) mapa.delete(banco);
  };
  const guardada = mapa.get(banco);
  if (guardada) return reaproveitar(guardada, () => esquecer(guardada), () => garantirUmaVez(mapa, banco, criar));
  const p = criar();
  mapa.set(banco, p);
  p.catch(() => esquecer(p));
  return p;
}
