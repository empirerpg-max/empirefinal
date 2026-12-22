// Intervalo que só corre com a aba VISÍVEL (fase D, Task 12).
//
// O problema: o sino pedia `/api/notificacoes` a cada 60 s por jogador, em toda
// tela, mesmo com a aba escondida — celular no bolso, outra aba na frente, app
// em segundo plano. Era pedido ao servidor sem ninguém olhando, e é o que mais
// pesa na leitura gratuita (um pedido por jogador por minuto, para sempre).
//
// A peça é uma função pura de propósito (recebe o `document` e os temporizadores
// por parâmetro): dá para provar o comportamento sem navegador nenhum.
export interface DocumentoLike {
  visibilityState: string;
  addEventListener(tipo: string, ouvinte: () => void): void;
  removeEventListener(tipo: string, ouvinte: () => void): void;
}

export interface Temporizadores {
  marcar(fn: () => void, ms: number): unknown;
  limpar(id: unknown): void;
}

/**
 * Corre `aoRodar` a cada `ms`, mas só enquanto a aba está visível. Ao voltar
 * para a aba, roda uma vez na hora (quem volta quer o dado de agora, não o de
 * quando saiu) e retoma o intervalo. Devolve a função que para tudo.
 *
 * Não roda na largada: quem chama normalmente já fez a primeira busca.
 */
export function agendarVisivel(opcoes: {
  aoRodar: () => void;
  ms: number;
  doc?: DocumentoLike;
  temporizadores?: Temporizadores;
  /** Rodar uma vez ao voltar para a aba. Padrão: sim. */
  rodarAoVoltar?: boolean;
}): () => void {
  const { aoRodar, ms } = opcoes;
  const doc =
    opcoes.doc ?? (typeof document === "undefined" ? undefined : (document as unknown as DocumentoLike));
  const t: Temporizadores =
    opcoes.temporizadores ?? { marcar: (fn, m) => setInterval(fn, m), limpar: (id) => clearInterval(id as number) };
  const rodarAoVoltar = opcoes.rodarAoVoltar !== false;

  // Sem `document` (servidor): corre direto, como antes.
  if (!doc) {
    const id = t.marcar(aoRodar, ms);
    return () => t.limpar(id);
  }

  let id: unknown = null;
  const parar = () => {
    if (id !== null) t.limpar(id);
    id = null;
  };
  const comecar = () => {
    if (id === null) id = t.marcar(aoRodar, ms);
  };
  const aoMudar = () => {
    if (doc.visibilityState === "visible") {
      if (rodarAoVoltar) aoRodar();
      comecar();
    } else {
      parar();
    }
  };

  if (doc.visibilityState === "visible") comecar();
  doc.addEventListener("visibilitychange", aoMudar);
  return () => {
    parar();
    doc.removeEventListener("visibilitychange", aoMudar);
  };
}
