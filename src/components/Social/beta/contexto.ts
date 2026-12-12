// O que as peças do Social no Beta compartilham: quem sou eu, como quem interajo, e as ações que abrem camadas.
import type { QueryClient } from "@tanstack/react-query";
import type { Post } from "@/lib/social/tipos";

export interface PerfilSocialRede {
  artista: string;
  rede: string;
  handle?: string;
  avatar_url?: string;
  avatar?: string;
  foto?: string;
  telegramId?: string;
}

export interface ContextoSocial {
  /** id do jogador (login) e o id que vai em curtida/comentário. */
  myTgId: string;
  userId: string;
  admin: boolean;
  /** Artista do "Interagindo como" (null = o jogador não tem perfil para interagir). */
  ativo: { nome: string; foto?: string } | null;
  /** Nomes dos artistas do próprio jogador; o resto das opções é perfil de mídia. */
  meusNomes: Set<string>;
  profiles: PerfilSocialRede[];
  abrirComentarios: (p: Post) => void;
  editarPost: (p: Post) => void;
  abrirFoto: (url: string) => void;
  abrirTikTok: (ids: string[], start: number) => void;
  /** Abre a página de perfil do artista (na rede do post, quando se sabe). */
  abrirPerfil: (artista: string, rede?: string) => void;
}

const norm = (s: string) => (s || "").trim().toLowerCase();

/** O perfil do artista na rede do post (handle e foto), como a tela antiga procura. */
export function perfilNaRede(profiles: PerfilSocialRede[], artista: string, rede: string): PerfilSocialRede | undefined {
  return profiles.find((p) => norm(p.artista) === norm(artista) && norm(p.rede) === norm(rede));
}

/** Aplica a mesma mudança a um post onde ele estiver no cache: páginas do feed, Stories e o post do link direto. */
export function atualizarPostNoCache(qc: QueryClient, id: string, fn: (p: Post) => Post): void {
  qc.setQueriesData({ queryKey: ["social", "feed"] }, (old: any) =>
    old?.pages ? { ...old, pages: old.pages.map((pg: any) => ({ ...pg, itens: pg.itens.map((p: Post) => (p.id === id ? fn(p) : p)) })) } : old,
  );
  qc.setQueriesData({ queryKey: ["social", "stories"] }, (old: any) => (Array.isArray(old) ? old.map((p: Post) => (p.id === id ? fn(p) : p)) : old));
  qc.setQueriesData({ queryKey: ["social", "post"] }, (old: any) => (old && old.id === id ? fn(old) : old));
}
