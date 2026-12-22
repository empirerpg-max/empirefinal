// Tipos do Social usados pela tela antiga e pelas peças extraídas (TikTokViewer, StoriesViewer, Beta).
// Movidos de src/routes/social.tsx sem mudança.
import type { ModoNpc } from "./npc/engajamento";

export type Post = {
  id: string;
  tipo: "Instagram" | "Twitter" | "TikTok";
  subtipo?: string;
  autor: string;
  handle: string;
  avatar?: string;
  texto: string;
  media_url?: string;
  media_tipo?: "imagem" | "video" | string;
  analytics: { likes: number; comments: number; shares: number; likedBy?: string[] };
  data: string;
  telegram_id?: string;
  material?: PostMaterial;
  extra_media?: string[];
  audio?: PostAudio;
  /** Reposts (E2, Task 11): um por artista+rede, o servidor só manda o campo quando há. */
  reposts?: { artista: string; rede: string; data_ms: number }[];
  /** Meta de curtidas/comentários de NPC (perfis inventados); o número visível sai de `curtidasNpcVisiveis`. */
  npc?: { modo: ModoNpc; curtidasTotal: number; comentariosTotal: number; geradoEmMs: number; artista?: string; liberacoes?: number[] };
  /** Post "Trancado para comentários": o servidor recusa o comentário e a tela avisa no lugar do campo. */
  trancado?: boolean;
};

// Trecho de música tocando por cima de uma publicação do Instagram (feed) —
// até 10s, a pessoa escolhe o início.
export type PostAudio = {
  titulo: string;
  artista: string;
  url: string;
  topicId: string;
  startSec: number;
  durationSec: number;
};

// Música ou álbum do catálogo anexado a um post (compartilhar no Twitter,
// futuramente também em Instagram/TikTok) — clicar no card leva direto pro
// tópico correspondente no fórum/catálogo (mesmo destino das notificações).
export type PostMaterial = {
  tipo: "musica" | "album";
  titulo: string;
  artista: string;
  capaUrl?: string;
  topicId: string;
};
