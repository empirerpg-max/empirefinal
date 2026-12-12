// Lógica pura do Feed do Beta (fase 4, Task 10): juntar páginas, linha de repost, tempo relativo, link do post.
import type { Post } from "./tipos";

/** Junta as páginas numa lista só, sem repetir id (a 1ª ocorrência vale; a ordem das páginas é mantida). */
export function paginasEmLista<T extends { id: string }>(paginas: { itens: T[] }[]): T[] {
  const vistos = new Set<string>();
  const lista: T[] = [];
  for (const pagina of paginas) {
    for (const item of pagina.itens) {
      if (vistos.has(item.id)) continue;
      vistos.add(item.id);
      lista.push(item);
    }
  }
  return lista;
}

/** Stories (Instagram, subtipo Story) nunca entram no feed: só na fileira de cima. */
export function ehStory(p: Pick<Post, "tipo" | "subtipo">): boolean {
  return p.tipo === "Instagram" && p.subtipo === "Story";
}

/**
 * "🔁 Kai Moreau repostou" + "+N" (5.6.5): mostra o repost mais recente e quantos outros houve.
 * O tempo ("há 3 min") fica por conta de quem desenha (`tempoRelativo(data_ms)`).
 */
export function linhaDeRepost(
  reposts: { artista: string; data_ms: number }[] | undefined,
): { texto: string; mais: number; data_ms: number } | null {
  if (!reposts?.length) return null;
  let recente = reposts[0];
  for (const r of reposts) if (r.data_ms > recente.data_ms) recente = r;
  return { texto: `${recente.artista} repostou`, mais: reposts.length - 1, data_ms: recente.data_ms };
}

/** "agora", "há 3 min", "há 2 h", "há 4 d" e, passada uma semana, a data curta. `agora` injetável para o teste. */
export function tempoRelativo(ms: number, agora: number = Date.now()): string {
  const s = Math.max(0, Math.round((agora - ms) / 1000));
  if (s < 60) return "agora";
  const min = Math.floor(s / 60);
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `há ${d} d`;
  return new Date(ms).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

/** Link do post que Compartilhar copia: `/social?postId=<id>` na origem informada. */
export function linkDoPost(origem: string, postId: string): string {
  return `${origem.replace(/\/$/, "")}/social?postId=${encodeURIComponent(postId)}`;
}

/** Texto da linha "Curtido por …" (igual ao da tela antiga). */
export function textoCurtidas(likes: number, euCurti: boolean): string {
  if (likes <= 0) return "";
  if (euCurti) return likes === 1 ? "Curtido por você" : `Curtido por você e mais ${likes - 1} pessoa${likes - 1 === 1 ? "" : "s"}`;
  return `Curtido por ${likes} pessoa${likes === 1 ? "" : "s"}`;
}

/** Agrupa os Stories por autor (mais antigo primeiro dentro do grupo; grupo com o story mais novo primeiro) — a regra da tela antiga. */
export function gruposDeStory(posts: Post[], agora: number = Date.now(), ttlMs = 24 * 60 * 60 * 1000): { autor: string; items: Post[] }[] {
  const corte = agora - ttlMs;
  const porAutor = new Map<string, Post[]>();
  for (const p of posts) {
    if (!ehStory(p)) continue;
    if (new Date(p.data).getTime() <= corte) continue;
    if (!porAutor.has(p.autor)) porAutor.set(p.autor, []);
    porAutor.get(p.autor)!.push(p);
  }
  const grupos = [...porAutor.entries()].map(([autor, items]) => ({
    autor,
    items: items.sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime()),
  }));
  grupos.sort((a, b) => new Date(b.items[b.items.length - 1].data).getTime() - new Date(a.items[a.items.length - 1].data).getTime());
  return grupos;
}

/**
 * O que a aba Vídeos mostra. "Nenhum vídeo" só vale quando NÃO há mais página: a primeira página pode vir sem nenhum
 * TikTok com vídeo (só texto/foto) e a próxima ter. Com `proximoCursor` o certo é pedir mais (e enquanto isso, carregando).
 */
export function estadoDaAbaVideos(a: { qtdVideos: number; hasNextPage: boolean; isFetchingNextPage: boolean }): "lista" | "carregando" | "vazio" {
  if (a.qtdVideos > 0) return "lista";
  return a.hasNextPage || a.isFetchingNextPage ? "carregando" : "vazio";
}
