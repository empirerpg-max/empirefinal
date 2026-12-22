/**
 * O app pede um tópico pelo `id` do item do catálogo, que carrega o prefixo
 * do tipo ("musicas_musica_123...", "videos_...", "albuns_..."); o `id_topico`
 * guardado no D1 não tem prefixo. Quem busca precisa aceitar as duas formas.
 *
 * Não é detalhe de estilo: em 11/12, com as abas do Fórum no D1, uma música
 * pedida com prefixo não era achada, o tópico caía no caminho normal (5 abas
 * INTEIRAS) e a requisição morria de CPU — 503 na tela, prévia sem áudio e
 * "não deu para carregar os comentários".
 */
export function candidatosDoTopico(topicId: string, prefixo: string): string[] {
  const id = String(topicId ?? "").trim();
  if (!id) return [];
  const p = prefixo.endsWith("_") ? prefixo : `${prefixo}_`;
  // Só tira o prefixo se sobrar alguma coisa: "musicas_" sozinho não vira "".
  if (id.startsWith(p) && id.length > p.length) return [id, id.slice(p.length)];
  return [id];
}
