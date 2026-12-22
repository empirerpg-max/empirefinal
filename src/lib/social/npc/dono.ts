// Quem vê o botão de curtir num comentário de NPC. Espelha a regra do servidor (`curtirComentarioNpcController`),
// que confere de novo: dono do post, ou dono do artista do post (no post de imprensa, o artista marcado).

const norm = (t: string) => (t ?? "").normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();

export function podeCurtirNpc(
  post: { telegram_id?: string; npc?: { artista?: string } },
  userId: string,
  perfis: { artista: string; telegramId?: string }[],
): boolean {
  const id = (userId ?? "").trim();
  // "Todos" é o perfil de mídia compartilhado: nunca é o id de um jogador.
  if (!id || id.toLowerCase() === "todos") return false;
  if (String(post.telegram_id ?? "").trim() === id) return true;
  const artista = norm(post.npc?.artista ?? "");
  if (!artista) return false;
  return perfis.some((p) => norm(p.artista) === artista && String(p.telegramId ?? "").trim() === id);
}
