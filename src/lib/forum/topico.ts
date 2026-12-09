// Dados do tópico/lançamento no Beta (fase 2+3, Task 15). Lógica COPIADA de `Forum.tsx` (selectedTopic): mesmas rotas,
// mesmo timeout, mesmo token de corrida, mesmas regras de ordem/aninhamento. Não importa nada de Forum.tsx.
//
// Regras que não podem quebrar:
//  - A nota (Metacritic) só aparece em vídeo (Likes); em música e álbum nunca (`comentarioVisivel`).
//  - Falha de rede sem comentários = `erro: true`, nunca "0 comentários" (Forum.tsx:848-857).
//  - Resposta e comentário "sem avaliação" não contam como "comentado" (decisão do dono, 06/12).
import { authHeaders } from "@/lib/api";
import type { PreviaLancamento } from "@/lib/forum/previaLancamento";

export type TipoLancamento = "musica" | "video" | "album";
export type OrigemLancamento = "atual" | "antigo";
/**
 * Qual lançamento a página mostra. `previa` é o que a lista do fórum já tinha na mão (título, artista, capa): quando ela
 * vem, o cabeçalho desenha na hora e a rede só preenche o resto (ver lib/forum/previaLancamento). Nunca entra na chave
 * do cache nem em URL: só `tipo`, `id` e `origem` identificam o tópico.
 */
export type RefLancamento = { tipo: TipoLancamento; id: string; origem: OrigemLancamento; previa?: PreviaLancamento };

export type ComentarioTopico = {
  id: string;
  data: string;
  titulo: string;
  jogador: string;
  jogadorId: string;
  foto?: string;
  comentario: string;
  nota: string;
  rowIndex: number | null;
  sheetComments: string | null;
  reactions: Record<string, number>;
  reactedBy: Record<string, string[]>;
  replyTo?: string;
};

/** "antigo-12" → antigo/12; id simples → atual. `tipo` só se o id tiver o prefixo `musica_`, `video_` ou `album_`. */
export function parseIdLancamento(bruto: string): { origem: OrigemLancamento; id: string; tipo?: TipoLancamento } {
  const antigo = /^antigo-(.+)$/.exec(bruto);
  const id = antigo ? antigo[1] : bruto;
  const m = /^(musica|video|album)_/.exec(id);
  return { origem: antigo ? "antigo" : "atual", id, tipo: m ? (m[1] as TipoLancamento) : undefined };
}

/** Grade rule do dono: só vídeo mostra nota (Likes); música e álbum nunca. */
export function comentarioVisivel(_c: ComentarioTopico, tipo: TipoLancamento): { mostrarNota: boolean } {
  return { mostrarNota: tipo === "video" };
}

/** Forum.tsx não reordena: a ordem é a da API. */
export function ordemComentarios<T>(lista: T[]): T[] {
  return lista.slice();
}

/**
 * Como Forum.tsx:2026-2053 e 2214-2236: raiz = sem replyTo ou com pai fora da lista; resposta (inclusive resposta
 * de resposta) vai para a raiz, só 1 nível; raízes e respostas na ordem em que chegaram.
 */
export function respostasAninhadas(lista: ComentarioTopico[]): { raiz: ComentarioTopico; respostas: ComentarioTopico[] }[] {
  const porId = new Map(lista.map((c) => [c.id, c] as const));
  const raizDe = (c: ComentarioTopico): string => {
    let cur = c;
    const visto = new Set<string>();
    while (cur.replyTo && porId.has(cur.replyTo) && !visto.has(cur.id)) {
      visto.add(cur.id);
      cur = porId.get(cur.replyTo)!;
    }
    return cur.id;
  };
  const raizes: ComentarioTopico[] = [];
  const respostas = new Map<string, ComentarioTopico[]>();
  for (const c of lista) {
    if (!c.replyTo || !porId.has(c.replyTo)) raizes.push(c);
    else {
      const r = raizDe(c);
      if (!respostas.has(r)) respostas.set(r, []);
      respostas.get(r)!.push(c);
    }
  }
  return raizes.map((raiz) => ({ raiz, respostas: respostas.get(raiz.id) || [] }));
}

/** Respiro antes da 2ª tentativa da rota primária do tópico (falha passageira do servidor). */
export const ESPERA_NOVA_TENTATIVA_MS = 700;
export const TEMPO_LIMITE_COMENTARIOS_MS = 35_000; // Forum.tsx COMMENTS_FETCH_TIMEOUT_MS
const ABA: Record<TipoLancamento, string> = { musica: "musicas", video: "videos", album: "albuns" };

function fetchComTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TEMPO_LIMITE_COMENTARIOS_MS);
  return fetch(url, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

export type ResultadoComentarios = {
  comentarios: ComentarioTopico[];
  /** `media` da rota primária (dados do tópico), se veio. */
  media: Record<string, any> | null;
  /** "ID do tópico" real da planilha (`media.topicId`); "" se não veio. */
  topicIdReal: string;
  erro: boolean;
  /** A rota primária falhou (não 404) nas duas tentativas: os dados do tópico não vieram, mas o tópico pode existir. */
  falhaNoTopico: boolean;
  /** Uma busca mais nova começou: este resultado não deve ser aplicado. */
  descartado: boolean;
};

/**
 * Forum.tsx fetchTopicComments: rota primária `/api/empire-play/forum/<aba>/<id>` (35 s); se vier sem comentários,
 * reserva `/api/forum/comments`. `aindaVale()` = o token de corrida ainda é o desta busca.
 */
export async function carregarComentarios(ref: RefLancamento, aindaVale: () => boolean): Promise<ResultadoComentarios> {
  const vazio = { comentarios: [], media: null, topicIdReal: "", erro: false, descartado: false, falhaNoTopico: false };
  try {
    // Rota primária (dados do tópico). 404 = o tópico não existe. Qualquer outra falha (5xx, 429, rede caída) é
    // passageira: tenta mais uma vez depois de um respiro; se falhar de novo, é `falhaNoTopico` (a página mostra
    // "Não deu para carregar" com "Tentar de novo", nunca "Tópico não encontrado" — relato do dono, 08/12, Theatrical).
    // Estouro do tempo limite (35 s) não repete: a espera já foi longa.
    const urlPrimaria = `/api/empire-play/forum/${ABA[ref.tipo]}/${encodeURIComponent(ref.id)}`;
    const buscarPrimaria = () =>
      fetchComTimeout(urlPrimaria).then((r) => {
        if (r.ok) return r.json();
        if (r.status === 404) return null;
        throw new Error(`HTTP ${r.status}`);
      });
    let falhaDeRede = false;
    let resForum: any = null;
    try {
      resForum = await buscarPrimaria();
    } catch (e) {
      const estourou = (e as { name?: string } | null)?.name === "AbortError";
      if (!estourou) {
        if (!aindaVale()) return { ...vazio, descartado: true };
        await new Promise((r) => setTimeout(r, ESPERA_NOVA_TENTATIVA_MS));
        if (!aindaVale()) return { ...vazio, descartado: true };
        resForum = await buscarPrimaria().catch(() => {
          falhaDeRede = true;
          return null;
        });
      } else falhaDeRede = true;
    }
    if (!aindaVale()) return { ...vazio, descartado: true };
    const media = resForum?.data?.media ?? null;
    const titulo = String(media?.title || ref.id);
    let comentarios: ComentarioTopico[] = [];
    if (resForum && resForum.success && resForum.data && Array.isArray(resForum.data.comments)) {
      comentarios = resForum.data.comments.map((c: any, idx: number) => ({
        id: c.id || `c_${idx}`,
        data: c.data || c.timestamp || c.data_hora || "",
        titulo: c.titulo || c.title || titulo,
        jogador: c.jogador || c.player || c.nome_jogador || "Anônimo",
        jogadorId: c.jogadorId || "",
        comentario: c.comentario || c.comment || c.texto || "",
        nota: c.nota || c.rating || c.likes || "",
        rowIndex: c.rowIndex ?? null,
        sheetComments: c.sheetComments ?? null,
        reactions: c.reactions || {},
        reactedBy: c.reactedBy || {},
        replyTo: c.replyTo || "",
        foto: c.foto || "",
      }));
    }
    // `fonte: "d1"` = o servidor respondeu do espelho em dia e a lista está COMPLETA (vazia inclusive). Pedir a
    // reserva aí seria pagar a leitura de uma aba inteira da planilha pra receber a mesma lista vazia.
    const listaCompleta = resForum?.data?.fonte === "d1";
    if (comentarios.length === 0 && !listaCompleta) {
      const res = await fetchComTimeout(
        `/api/forum/comments?titulo=${encodeURIComponent(titulo)}&idTopico=${encodeURIComponent(ref.id)}&tipoMedia=${ref.tipo}`,
      );
      const json = await res.json();
      if (json && json.success && Array.isArray(json.data)) {
        comentarios = json.data.map((c: any, idx: number) => ({
          id: c.id || `c_fallback_${idx}`,
          data: c.data || c.timestamp || "",
          titulo: c.titulo || c.title || titulo,
          jogador: c.jogador || c.player || "Anônimo",
          jogadorId: "",
          comentario: c.comentario || c.comment || "",
          nota: c.nota || c.rating || "",
          rowIndex: null,
          sheetComments: null,
          reactions: {},
          reactedBy: {},
          replyTo: c.replyTo || "",
          foto: c.foto || "",
        }));
      }
    }
    if (!aindaVale()) return { ...vazio, descartado: true };
    const topicIdReal = String(media?.topicId || "");
    if (falhaDeRede && comentarios.length === 0) return { comentarios: [], media, topicIdReal, erro: true, descartado: false, falhaNoTopico: true };
    return { comentarios, media, topicIdReal, erro: false, descartado: false, falhaNoTopico: falhaDeRede };
  } catch (err) {
    console.error("Erro ao carregar comentários:", err);
    return aindaVale() ? { ...vazio, erro: true } : { ...vazio, descartado: true };
  }
}

export type NovoComentario = {
  texto: string;
  /** Faixa de nota ("45-60"…); só com avaliação. */
  intervalo?: string;
  semAvaliacao?: boolean;
  /** id do comentário-raiz respondido. */
  replyTo?: string;
};

/** Só comentário COM avaliação conta como "comentado" (resposta e sem avaliação não; dono, 06/12). */
export function contaComoComentado(c: NovoComentario): boolean {
  return !c.replyTo && !c.semAvaliacao;
}

/** Corpo de POST /api/forum/comment (CommentModal.tsx:131-142 e Forum.tsx submitReply). */
export function montarCorpoComentario(
  base: { tipo: TipoLancamento; titulo: string; topicId: string; jogadorId: string; nomeJogador: string },
  c: NovoComentario,
) {
  return {
    tipoMedia: base.tipo,
    tituloMedia: base.titulo,
    topicId: base.topicId,
    jogadorId: base.jogadorId,
    nomeJogador: base.nomeJogador.trim(),
    comentario: c.texto.trim(),
    intervalo: c.replyTo ? undefined : c.intervalo,
    replyTo: c.replyTo || undefined,
    semAvaliacao: c.replyTo ? undefined : !!c.semAvaliacao,
  };
}

/** Reação otimista (Forum.tsx handleToggleReaction): alterna `emoji` para `meuId`. */
export function aplicarReacao(c: ComentarioTopico, emoji: string, meuId: string): ComentarioTopico {
  const mineNow = (c.reactedBy[emoji] || []).includes(meuId);
  const reactedBy = { ...c.reactedBy };
  reactedBy[emoji] = mineNow ? (reactedBy[emoji] || []).filter((i) => i !== meuId) : [...(reactedBy[emoji] || []), meuId];
  if (reactedBy[emoji].length === 0) delete reactedBy[emoji];
  const reactions: Record<string, number> = {};
  Object.entries(reactedBy).forEach(([e, ids]) => (reactions[e] = ids.length));
  return { ...c, reactions, reactedBy };
}

export type AcaoAdmin = "marcar-pendente" | "excluir-topico";
export type ResultadoAcaoAdmin = { ok: boolean; mensagem: string };

/** Forum.tsx chamarAcaoAdmin: POST /api/empire-play/admin/<acao>; o servidor acha a linha pelo id/título. */
export async function executarAcaoAdmin(
  acao: AcaoAdmin,
  d: { tipo: TipoLancamento; idTopico: string; idCatalogo: string; titulo: string },
): Promise<ResultadoAcaoAdmin> {
  try {
    const res = await fetch(`/api/empire-play/admin/${acao}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify(d),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) return { ok: false, mensagem: json?.error || "Erro ao executar ação de admin." };
    return {
      ok: true,
      mensagem:
        acao === "marcar-pendente"
          ? `"${json.data?.titulo || d.titulo}" marcado como pendente — tópico desfeito.`
          : `Tópico "${json.data?.titulo || d.titulo}" excluído.`,
    };
  } catch {
    return { ok: false, mensagem: "Erro de rede ao executar ação de admin." };
  }
}
