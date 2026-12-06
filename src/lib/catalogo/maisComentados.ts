// "Mais comentados no Fórum (7 dias)" do Catálogo › Início: sai do resumo do Fórum (`/api/forum/resumo`),
// sem pedido próprio. Chave do resumo = "<tipo>:<tópico normalizado>" (tipo: musica | album | video).

export type ResumoTopicoCliente = {
  total: number;
  total7d: number;
  ultimoEm: string;
  ultimoAutor: string;
  ultimoTrecho: string;
};
export type ResumoForumCliente = Record<string, ResumoTopicoCliente>;

export type TipoTopico = "musica" | "album" | "video";
export type TopicoComentado = { chave: string; tipo: TipoTopico; topico: string; total7d: number; total: number };

const TIPOS: readonly string[] = ["musica", "album", "video"];

/** Os `n` tópicos com mais comentários nos últimos 7 dias (maior primeiro); quem tem 0 fica de fora. */
export function maisComentados7d(resumo: ResumoForumCliente | null | undefined, n = 10): TopicoComentado[] {
  if (!resumo) return [];
  const lista: TopicoComentado[] = [];
  for (const [chave, r] of Object.entries(resumo)) {
    const i = chave.indexOf(":");
    const tipo = chave.slice(0, i);
    const topico = chave.slice(i + 1);
    if (i < 0 || !TIPOS.includes(tipo) || !topico || !r || !(r.total7d > 0)) continue;
    lista.push({ chave, tipo: tipo as TipoTopico, topico, total7d: r.total7d, total: r.total ?? 0 });
  }
  lista.sort((a, b) => b.total7d - a.total7d || b.total - a.total);
  return lista.slice(0, Math.max(0, n));
}

/** Chave de comparação de um id de tópico, igual à do servidor (`normalizeComparison`: sem acento, minúsculo). */
export function chaveTopico(id: unknown): string {
  return String(id ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[​-‍﻿]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Formas que o id de um tópico pode ter no comentário gravado. A lista dá a cada item um id com o nome da aba na
 * frente ("musicas_<id>", "music_videos_<id>", "videos_<id>") e o servidor grava o comentário sem esse prefixo
 * (`tirarPrefixoSintetico` em forumController.ts); álbum pode estar gravado com ou sem "album_" (`idsCandidatosDoTopico`).
 */
export function chavesDoTopico(topicoId: string | null | undefined, id: string | null | undefined): string[] {
  const saida: string[] = [];
  const add = (v: string) => {
    if (v && !saida.includes(v)) saida.push(v);
  };
  for (const bruto of [topicoId, id]) {
    const v = String(bruto ?? "").trim();
    if (!v) continue;
    add(v);
    const m = v.match(/^(?:musicas|music_videos|videos)_(.+)$/i);
    const base = m ? m[1] : v;
    add(base);
    if (/^album_/i.test(base)) add(base.slice(6));
  }
  return saida;
}

export type ItemParaComentados = { id: string; titulo: string; artista: string; capa: string | null; topicoId?: string | null };
export type ComentadoComCapa = TopicoComentado & { id: string; titulo: string; artista: string; capa: string | null };

/**
 * Casa os mais comentados da semana com os álbuns e vídeos que o Início já baixou (sem pedido a mais), pelo id do
 * tópico (`telegramTopicId`, ou o id do item). Tópico que não casa com nenhum item fica de fora (nunca mostra
 * um cartão sem nome). Músicas não entram: a lista de músicas não é lida no Início.
 */
export function comentadosDoCatalogo(
  resumo: ResumoForumCliente | null | undefined,
  albuns: ItemParaComentados[],
  videos: ItemParaComentados[],
  n = 10,
): ComentadoComCapa[] {
  const indice = (itens: ItemParaComentados[]) => {
    const m = new Map<string, ItemParaComentados>();
    for (const i of itens) {
      for (const k of chavesDoTopico(i.topicoId, i.id)) {
        const c = chaveTopico(k);
        if (c && !m.has(c)) m.set(c, i);
      }
    }
    return m;
  };
  const porTipo = { album: indice(albuns), video: indice(videos), musica: new Map<string, ItemParaComentados>() };
  const saida: ComentadoComCapa[] = [];
  for (const t of maisComentados7d(resumo, Number.MAX_SAFE_INTEGER)) {
    const item = porTipo[t.tipo].get(t.topico);
    if (item) saida.push({ ...t, id: item.id, titulo: item.titulo, artista: item.artista, capa: item.capa });
    if (saida.length >= n) break;
  }
  return saida;
}
