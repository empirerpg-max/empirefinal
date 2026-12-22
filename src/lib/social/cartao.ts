// Lógica pura do cartão do "Social único" (fase 4b, Task 1). Um esqueleto, duas densidades: `alta` quando o post tem
// mídia (foto/vídeo inteiros, trilho em pé) e `rente` quando é texto (texto primeiro, trilho deitado) — protótipo
// `docs/superpowers/prototipos/2026-12-10-social-unico.html`.
//
// A "curtida de jogador de verdade" sai de `analytics.likedBy`, que já vem em todo post: é a lista de jogadores de
// carne e osso que curtiram, dentro do número grande (que inclui o público simulado do jogo). Nenhum pedido de rede
// novo. Sem backend não existe quem traduza id de jogador em nome, então só dá para nomear quem tem perfil no
// Social: o resto é contado em `semPerfil`, dito com todas as letras na tela (R7).
import type { PerfilSocialApi } from "./perfil";
import { curtidasNpcVisiveis, fracaoCurtidas } from "./npc/engajamento";
import type { Post } from "./tipos";

export type Densidade = "alta" | "rente";

const norm = (s: string | undefined) => (s || "").trim().toLowerCase();

/** Quem decide a densidade é a mídia: post com foto/vídeo/carrossel é `alta`; o resto (texto, música anexada) é `rente`. */
export function densidadeDoPost(p: Pick<Post, "media_url">): Densidade {
  return p.media_url?.trim() ? "alta" : "rente";
}

/** Ids de jogador distintos que curtiram (sem vazio e sem repetir), normalizados. */
function jogadoresQueCurtiram(p: Pick<Post, "analytics">): string[] {
  const vistos = new Set<string>();
  for (const bruto of p.analytics.likedBy ?? []) {
    const id = norm(String(bruto ?? ""));
    if (id) vistos.add(id);
  }
  return [...vistos];
}

/** Quantas daquelas curtidas vieram de jogador de verdade. Zero quando não há (e aí a tela não mostra selo nenhum). */
export function curtidasDeJogador(p: Pick<Post, "analytics">): number {
  return jogadoresQueCurtiram(p).length;
}

/** Número grande de curtidas na tela: as reais (`analytics.likes`) mais as de NPC já liberadas pela curva de tempo. */
export function curtidasExibidas(p: Pick<Post, "analytics" | "npc">, agoraMs: number): number {
  const reais = p.analytics.likes;
  return p.npc ? reais + curtidasNpcVisiveis(p.npc.curtidasTotal, p.npc.geradoEmMs, agoraMs) : reais;
}

/** Comentários no cartão: os reais mais a fração de NPC pela curva de tempo (sem contar linhas; pode divergir da lista). */
export function comentariosExibidos(p: Pick<Post, "analytics" | "npc">, agoraMs: number): number {
  const reais = p.analytics.comments;
  return p.npc ? reais + Math.round(p.npc.comentariosTotal * fracaoCurtidas(agoraMs - p.npc.geradoEmMs)) : reais;
}

export type QuemCurtiu = {
  /** Jogadores que dá para nomear, na ordem em que curtiram; um jogador aparece uma vez só. */
  nomes: { artista: string; handle: string }[];
  /** Quantos curtiram e não têm perfil no Social (nome nenhum a mostrar). */
  semPerfil: number;
};

/**
 * Quem curtiu de verdade, com nome quando dá: casa `likedBy` com os perfis pelo `telegramId`, preferindo o @ do
 * perfil na REDE do post e caindo em outra rede do mesmo artista. Perfil de mídia (`telegramId = "Todos"`) é
 * compartilhado por todos os jogadores, então não identifica ninguém: o id cai em `semPerfil`.
 */
export function quemCurtiuDeVerdade(p: Pick<Post, "analytics" | "tipo">, perfis: PerfilSocialApi[]): QuemCurtiu {
  const nomes: { artista: string; handle: string }[] = [];
  let semPerfil = 0;
  const jaNomeados = new Set<string>();
  for (const id of jogadoresQueCurtiram(p)) {
    const dele = id === "todos" ? [] : perfis.filter((perfil) => norm(perfil.telegramId) === id && norm(perfil.telegramId) !== "todos");
    const escolhido = dele.find((perfil) => norm(perfil.rede) === norm(p.tipo)) ?? dele[0];
    if (!escolhido) {
      semPerfil++;
      continue;
    }
    const chave = norm(escolhido.artista);
    if (jaNomeados.has(chave)) continue;
    jaNomeados.add(chave);
    nomes.push({ artista: escolhido.artista, handle: escolhido.handle.replace(/^@/, "") });
  }
  return { nomes, semPerfil };
}

/** O post tem anexo (música/álbum do catálogo ou trecho de áudio)? Na densidade `alta` o anexo vai no chão sólido abaixo da mídia. */
export function temAnexo(p: Pick<Post, "audio" | "material">): boolean {
  return !!p.material || !!p.audio;
}

/**
 * Proporções que o jogador pode escolher ao recortar a foto de um post, no Beta (fase 4b, R9).
 *
 * A fusão desenhou o cartão `alta` para foto em pé, então o recorte oferece o alto (9:16); mas quem manda no
 * enquadramento é o jogador: o 1x1 é o PRIMEIRO (é o que o app já fazia, para quem não escolhe nada) e o modal
 * continua tendo "Usar original" (que já existia antes desta fase). Lista pequena de propósito: três chips cabem
 * numa fileira sem cortar texto em 320 px.
 *
 * A largura é sempre 1080 para o arquivo gravado não mudar de tamanho conforme a escolha.
 */
export const PROPORCOES_POST: { id: string; rotulo: string; w: number; h: number }[] = [
  { id: "1x1", rotulo: "Quadrado", w: 1080, h: 1080 },
  { id: "4x5", rotulo: "Retrato", w: 1080, h: 1350 },
  { id: "9x16", rotulo: "Alto", w: 1080, h: 1920 },
];
