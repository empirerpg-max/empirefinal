// Botões por cima do vídeo da sala do Beta (VideoTopoBeta) — regra pura do toque.

/**
 * O que um toque no vídeo faz com os botões por cima dele (spec 6.19.10):
 * toque (dedo ou caneta) fora de um botão/controle com os botões à vista os
 * esconde; qualquer outro toque os mostra (e reinicia o tempo para sumirem).
 * Mouse nunca esconde no clique: ele mostra os botões ao mexer.
 */
export function decidirToqueVideo({
  visiveis,
  ponteiro,
  emControle,
}: {
  visiveis: boolean;
  ponteiro: string;
  emControle: boolean;
}): "esconder" | "mostrar" {
  if (ponteiro !== "mouse" && !emControle && visiveis) return "esconder";
  return "mostrar";
}
