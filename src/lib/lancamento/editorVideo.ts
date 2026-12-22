// Regras puras de "trocar o vídeo" e "trocar a música vinculada" no editor de um clipe já publicado.
// O servidor (backend/src/controllers/videoEditarController.ts) confere tudo de novo.

export const listaDeMusicas = (campo: string | undefined): string[] => (campo ?? "").split(";").map((m) => m.trim()).filter(Boolean);

/** Quantas músicas o tipo aceita (Music Video é o clipe de UMA música). */
export const limiteMusicasDoVideo = (tipo: string | undefined): number => ((tipo ?? "").trim().toLowerCase() === "music video" ? 1 : 3);

/** Toque numa música da lista: marca, desmarca (nunca deixa sem nenhuma) ou, no limite 1, troca. */
export function alternarMusica(atuais: readonly string[], musica: string, limite: number): string[] {
  if (atuais.includes(musica)) return atuais.length > 1 ? atuais.filter((m) => m !== musica) : [...atuais];
  if (limite === 1) return [musica];
  return atuais.length >= limite ? [...atuais] : [...atuais, musica];
}

/** Corpo do `PUT /api/editar/video` só com o que mudou; `null` = nada mudou, nenhuma chamada a fazer. */
export function corpoTrocarVideo(
  item: { rowIndex: number; fields?: Record<string, string> },
  link: string,
  musicas: readonly string[],
): { rowIndex: number; topicId: string; videoUrl?: string; musicasVinculadas?: string[] } | null {
  const videoUrl = link.trim();
  const trocouVideo = !!videoUrl && videoUrl !== (item.fields?.videoUrl ?? "");
  const trocouMusica = musicas.length > 0 && musicas.join("; ") !== listaDeMusicas(item.fields?.musicasVinculadas).join("; ");
  const topicId = item.fields?.topicId ?? "";
  if (!topicId || (!trocouVideo && !trocouMusica)) return null;
  return { rowIndex: item.rowIndex, topicId, ...(trocouVideo ? { videoUrl } : {}), ...(trocouMusica ? { musicasVinculadas: [...musicas] } : {}) };
}
