// Lógica pura da página de perfil única por artista (fase 4, Task 13; spec 5.6.2) e da busca de Perfis (Task 14).
// Sem rede nem React: o servidor entrega os dados, aqui só se decide o que cada aba mostra.
import type { Post } from "./tipos";

export type PostSocialApi = Post;
export const REDES_PERFIL = ["Instagram", "Twitter", "TikTok"] as const;
export type RedeSocial = (typeof REDES_PERFIL)[number];
export type AbaPerfil = "Posts" | "Reels" | "Marcados" | "Respostas" | "Midia" | "Curtidas" | "Videos" | "Curtidos";

/** O perfil de um artista numa rede, como `GET /api/social/perfis` devolve. */
export interface PerfilSocialApi {
  artista: string;
  rede: string;
  handle: string;
  bio: string;
  avatar_url?: string;
  avatar?: string;
  foto?: string;
  telegramId?: string;
  seguidores?: number;
  seguindo?: number;
}

/** As abas de cada rede (5.6.2): Instagram em grade, Twitter em lista, TikTok em grade vertical. */
export function abasDaRede(rede: RedeSocial): AbaPerfil[] {
  if (rede === "Instagram") return ["Posts", "Reels", "Marcados"];
  if (rede === "Twitter") return ["Posts", "Respostas", "Midia", "Curtidas"];
  return ["Videos", "Curtidos"];
}

export const ROTULOS_ABA_PERFIL: Record<AbaPerfil, string> = {
  Posts: "Posts",
  Reels: "Reels",
  Marcados: "Marcados",
  Respostas: "Respostas",
  Midia: "Mídia",
  Curtidas: "Curtidas",
  Videos: "Vídeos",
  Curtidos: "Curtidos",
};

const semAcento = (v: string): string => (v || "").trim().normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const mesmaRede = (a: string | undefined, b: string | undefined): boolean => semAcento(a || "") === semAcento(b || "");
const ehStory = (p: Post): boolean => p.subtipo === "Story";

/** Perfil de mídia compartilhado (qualquer jogador age como ele): `telegramId` "Todos". */
export function ehPerfilDeMidia(p: { telegramId?: string }): boolean {
  return (p.telegramId || "").trim().toLowerCase() === "todos";
}

/** O texto cita `@handle`? Fronteira de palavra: "@nova" não casa "@novavalente" nem "@nova.valente", mas casa "@nova." (fim de frase). */
export function mencionaHandle(texto: string, handle: string): boolean {
  const h = (handle || "").trim().replace(/^@/, "");
  if (!h) return false;
  const esc = h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^\\w])@${esc}(?![\\w]|\\.\\w)`, "i").test(texto || "");
}

/**
 * O que cada aba mostra. `posts` é o que a tela tem em mãos: os posts do artista (Posts, Reels, Mídia, Vídeos), os
 * posts recentes de todas as redes (Marcados) ou o que o servidor devolveu (Curtidas/Curtidos, já por artista + rede).
 * Respostas não são posts (são comentários): fica de fora, a tela as busca à parte.
 */
export function postsDaAba(aba: AbaPerfil, posts: PostSocialApi[], perfil: PerfilSocialApi): PostSocialApi[] {
  const doArtista = (p: Post) => !ehStory(p) && semAcento(p.autor) === semAcento(perfil.artista);
  const naRede = (p: Post) => mesmaRede(p.tipo, perfil.rede);
  switch (aba) {
    case "Posts":
    case "Videos":
      return posts.filter((p) => doArtista(p) && naRede(p));
    case "Reels":
      return posts.filter((p) => doArtista(p) && naRede(p) && p.media_tipo === "video");
    case "Midia":
      return posts.filter((p) => doArtista(p) && naRede(p) && !!p.media_url);
    case "Marcados":
      return posts.filter((p) => !ehStory(p) && semAcento(p.autor) !== semAcento(perfil.artista) && mencionaHandle(p.texto, perfil.handle));
    case "Curtidas":
    case "Curtidos":
      return posts.filter((p) => !ehStory(p));
    default:
      return [];
  }
}

/** Rede em que a página abre: a do post de onde se veio, se o artista tem perfil nela; senão a primeira configurada (Instagram, Twitter, TikTok). */
export function redeInicial(redeDoPost: string | undefined, perfisDoArtista: PerfilSocialApi[]): RedeSocial | null {
  const configuradas = REDES_PERFIL.filter((r) => perfisDoArtista.some((p) => mesmaRede(p.rede, r)));
  const pedida = REDES_PERFIL.find((r) => mesmaRede(r, redeDoPost));
  if (pedida && configuradas.includes(pedida)) return pedida;
  return configuradas[0] ?? null;
}

/** `?rede=` da URL → rede conhecida ou nada. */
export function redeDaUrl(v: unknown): RedeSocial | undefined {
  return REDES_PERFIL.find((r) => mesmaRede(r, typeof v === "string" ? v : undefined));
}
