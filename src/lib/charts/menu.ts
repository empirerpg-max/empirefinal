// Itens do ⋯ de uma linha de chart (spec 5.5.2), na ordem: Adicionar à playlist · Salvar · Abrir no Fórum · Compartilhar.
export type ItemMenuChart = "playlist" | "salvar" | "forum" | "compartilhar";

export function itensMenuLinhaChart(i: {
  /** A linha tem tópico no Fórum (achou o material no catálogo). */
  temForum: boolean;
  ehAlbum: boolean;
  /** Música sem áudio no catálogo não vai para playlist nem para Curtidas. Padrão: tem. */
  temAudio?: boolean;
  /** "Salvar" de álbum só existe com o salvar da Biblioteca (Task 11). Padrão: não. */
  temSalvarAlbum?: boolean;
  /** "Compartilhar" só aparece quando a folha existe (Task 6). Padrão: não. */
  temCompartilhar?: boolean;
}): ItemMenuChart[] {
  const temAudio = i.temAudio ?? true;
  const itens: ItemMenuChart[] = [];
  if (!i.ehAlbum && temAudio) itens.push("playlist");
  if (i.ehAlbum ? i.temSalvarAlbum : temAudio) itens.push("salvar");
  if (i.temForum) itens.push("forum");
  if (i.temCompartilhar) itens.push("compartilhar");
  return itens;
}
