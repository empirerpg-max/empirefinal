// Texto da Biblioteca do Catálogo (Beta): o app aparece igual ao servidor (bibliotecaService). O servidor grava o texto
// aparado; se o app comparasse o texto cru, o ♡ voltava apagado depois de recarregar e o toque mandava "salvar" de novo.
// Título longo é cortado em 200 (o servidor recusaria com 400), em vez de falhar com a mensagem genérica.
export const MAX_TITULO_BIBLIOTECA = 200;

type Entrada = { tipo: "album" | "video" | "playlist" | "artista"; ref: string; titulo: string; capa: string | null };

export const aparar = (t: string): string => t.trim();

export function entradaAparada<T extends Entrada>(i: T): T {
  return { ...i, ref: aparar(i.ref), titulo: aparar(i.titulo).slice(0, MAX_TITULO_BIBLIOTECA).trim(), capa: i.capa ? i.capa.trim() || null : null };
}
