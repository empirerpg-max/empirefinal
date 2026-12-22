// Job do cron dos comentários de NPC (parte B): pega os posts da fila `ia_fila`, sorteia o elenco,
// chama a IA uma vez por post e grava tudo num único batch (comentários com hora de liberação, meta
// recalculada, relações novas e fila "feito"). NPC nunca conta para seguidores, prestígio ou
// notificação, e nada daqui entra em social_contador, analytics_json nem na fila de cópia.
import { buscarArtista } from "./artistasD1";
import { getCatalogoDb, type D1DatabaseLike } from "./catalogoDbService";
import { gerarTexto, reservarChamada, estadoDoOrcamento } from "./iaTexto";
import { garantirTabelasSocial, lerPerfilDoD1 } from "./socialDbService";
import { elencoEmCache, lerConfigNpc } from "./socialNpcDb";
import { normalizeComparison } from "./googleSheetsService";
import { metaEngajamento, taxaDeCurtidas, tetoPedido, type ConfigNpc, type ModoNpc } from "../../../src/lib/social/npc/engajamento";
import {
  agendarLiberacao,
  filtrarLinhas,
  lerSaida,
  montarPrompt,
  sortearElenco,
  PALAVRAS_PROIBIDAS,
  type LinhaNpc,
  type NpcPerfil,
  type Relacao,
} from "../../../src/lib/social/npc/geracao";

const HORA_MS = 3_600_000;
const VALIDADE_MS = 24 * HORA_MS;
const JANELA_FOLGA_BAIXA_MS = 6 * HORA_MS;
const MAX_TENTATIVAS = 3;
const MAX_DESCARTE = 0.4;
const MAX_POR_NPC = 2;

export interface DepsFilaNpc {
  gerarTexto: typeof gerarTexto;
  reservarChamada: typeof reservarChamada;
  estadoDoOrcamento: typeof estadoDoOrcamento;
  rnd: () => number;
}
const DEPS: DepsFilaNpc = { gerarTexto, reservarChamada, estadoDoOrcamento, rnd: Math.random };

interface Item {
  id: string;
  ref: string;
  criado_em_ms: number;
}
interface PostNpc {
  modo: ModoNpc;
  artista: string;
  rede: string;
  texto: string;
  autor: string;
  media_url: string;
  media_tipo: string;
}

type Resultado = "feito" | "removido" | "sem-orcamento" | "outro-ciclo";

/** Relação nova: mesma chance para todos e em qualquer modo (60% fã, 25% neutro, 15% hater). */
function relacaoNova(npcId: string, artista: string, rnd: () => number): Relacao {
  const sorte = rnd();
  const forca = rnd();
  return {
    npc_id: npcId,
    artista,
    lado: sorte < 0.6 ? "fa" : sorte < 0.85 ? "neutro" : "hater",
    intensidade: forca < 0.5 ? 1 : forca < 0.85 ? 2 : 3,
    gancho: "",
  };
}

async function descricaoDoArtista(d: D1DatabaseLike, nome: string): Promise<string> {
  try {
    const a = await buscarArtista(d, nome);
    return [a?.generoPrincipal, a?.biografia].filter(Boolean).join(", ");
  } catch {
    return ""; // o catálogo é só enfeite do prompt
  }
}

/** Nomes dos perfis de jogador (perfil de mídia fica de fora); o artista do próprio post pode ser citado. */
async function nomesDeJogadores(d: D1DatabaseLike): Promise<string[]> {
  const r = await d
    .prepare("SELECT DISTINCT artista FROM social_perfil WHERE lower(trim(telegram_id)) <> 'todos'")
    .all<{ artista: string }>();
  return (r.results ?? []).map((p) => p.artista);
}

const estiloDoNpc = (p: NpcPerfil) =>
  [p.estilo, p.humor, ["curto", "médio", "longo"][p.verbosidade - 1], `escrita ${p.escrita}/5`].filter(Boolean).join(", ");

/** No máximo 2 comentários por NPC, mesmo sorteado duas vezes; `respA` acompanha as posições. */
function limitarPorNpc(linhas: LinhaNpc[], ids: string[]): LinhaNpc[] {
  const usos = new Map<string, number>();
  const nova = new Map<number, number>();
  const saida: LinhaNpc[] = [];
  linhas.forEach((l, i) => {
    const id = ids[l.n - 1]!;
    if ((usos.get(id) ?? 0) >= MAX_POR_NPC) return;
    usos.set(id, (usos.get(id) ?? 0) + 1);
    saida.push({ ...l, respA: l.respA === null ? null : (nova.get(l.respA) ?? null) });
    nova.set(i + 1, saida.length);
  });
  return saida;
}

/** Comentário de fanático tende a mais curtidas; a maioria fica com poucas. */
const curtidasDoComentario = (curtidasDoPost: number, intensidade: number, rnd: () => number) =>
  Math.round(curtidasDoPost * 0.05 * intensidade * rnd() ** 3);

async function descartarItem(d: D1DatabaseLike, postId: string): Promise<void> {
  await d.batch([
    d.prepare("DELETE FROM social_comentario_npc WHERE post_id = ?").bind(postId),
    d.prepare("DELETE FROM social_npc_post WHERE post_id = ?").bind(postId),
    d.prepare("DELETE FROM ia_fila WHERE ref = ?").bind(postId),
  ]);
}

const marcar = (d: D1DatabaseLike, id: string, status: string) =>
  d.prepare("UPDATE ia_fila SET status = ? WHERE id = ? AND status = 'processando'").bind(status, id).run();

async function processarPost(
  d: D1DatabaseLike,
  item: Item,
  a: { agoraMs: number; cfg: ConfigNpc; elenco: NpcPerfil[]; nomes: string[]; deps: DepsFilaNpc },
): Promise<Resultado> {
  const { agoraMs, cfg, elenco, deps } = a;
  const { rnd } = deps;
  const post = (
    await d
      .prepare(
        `SELECT n.modo, n.artista, n.rede, p.texto, p.autor, p.media_url, p.media_tipo
         FROM social_npc_post n JOIN social_post p ON p.id = n.post_id WHERE n.post_id = ?`,
      )
      .bind(item.ref)
      .all<PostNpc>()
  ).results?.[0];
  if (!post) {
    await descartarItem(d, item.ref);
    return "removido";
  }

  const seguidores = (await lerPerfilDoD1(post.artista, post.rede))?.contagens.seguidores ?? 0;
  const taxa = taxaDeCurtidas(seguidores, cfg.curvaTaxaCurtidas);

  const existentes = await d
    .prepare("SELECT npc_id, artista, lado, intensidade, gancho FROM npc_relacao WHERE artista = ?")
    .bind(post.artista)
    .all<Relacao>();
  const relacoes = new Map((existentes.results ?? []).map((r) => [r.npc_id, r]));
  const novas = new Map<string, Relacao>();
  for (const p of elenco) {
    if (!p.ativo || relacoes.has(p.id)) continue;
    const r = relacaoNova(p.id, post.artista, rnd);
    relacoes.set(p.id, r);
    novas.set(p.id, r);
  }
  // Quem comentou o post anterior do artista vai para o fim da fila do sorteio.
  const recentes = await d
    .prepare(
      `SELECT npc_id FROM social_comentario_npc WHERE post_id =
         (SELECT post_id FROM social_npc_post WHERE artista = ? AND post_id <> ? ORDER BY gerado_em_ms DESC LIMIT 1)`,
    )
    .bind(post.artista, item.ref)
    .all<{ npc_id: string }>();

  const ids = sortearElenco({
    modo: post.modo,
    polemicoEsperado: false, // só se sabe depois da resposta da IA
    quantos: tetoPedido(seguidores, taxa),
    elenco,
    relacoes,
    recentes: new Set((recentes.results ?? []).map((r) => r.npc_id)),
    rnd,
  });
  if (ids.length === 0) {
    await marcar(d, item.id, "feito"); // ninguém a pedir (sem seguidores ou sem gente do lado certo)
    return "feito";
  }

  const porId = new Map(elenco.map((p) => [p.id, p]));
  const prompt = montarPrompt({
    post: {
      rede: post.rede,
      artista: post.artista,
      descricaoArtista: await descricaoDoArtista(d, post.artista),
      texto: post.texto,
      midia: post.media_url ? post.media_tipo || "imagem" : "",
      imprensa: normalizeComparison(post.autor) !== normalizeComparison(post.artista),
    },
    linhas: ids.map((id, i) => {
      const r = relacoes.get(id)!;
      return { n: i + 1, lado: r.lado, intensidade: r.intensidade, estilo: estiloDoNpc(porId.get(id)!), gancho: r.gancho };
    }),
  });

  const doArtista = normalizeComparison(post.artista);
  const nomesJogadores = a.nomes.filter((n) => normalizeComparison(n) !== doArtista);
  const hoje = new Date(agoraMs).toISOString().slice(0, 10);
  const maxTokens = Math.min(8000, 300 + ids.length * 80);
  const pedir = async () => {
    const { texto } = await deps.gerarTexto(prompt, { maxTokens });
    const saida = lerSaida(texto, ids.length);
    const { aceitas, descartadas } = filtrarLinhas(saida.linhas, { proibidas: PALAVRAS_PROIBIDAS, nomesJogadores });
    const ruim = saida.linhas.length === 0 || descartadas > saida.linhas.length * MAX_DESCARTE;
    return { nota: saida.nota, linhas: limitarPorNpc(aceitas, ids), ruim };
  };

  if ((await deps.reservarChamada(hoje)) === "esgotado") return "sem-orcamento";
  let melhor = await pedir();
  if (melhor.ruim && (await deps.reservarChamada(hoje)) !== "esgotado") {
    try {
      const segunda = await pedir();
      if (segunda.linhas.length > melhor.linhas.length) melhor = segunda;
    } catch (err) {
      if (melhor.linhas.length === 0) throw err;
    }
  }
  if (melhor.linhas.length === 0) throw new Error("A IA não devolveu nenhum comentário aproveitável.");

  const meta = metaEngajamento({ seguidores, taxa, impacto: melhor.nota, sorte: 0.7 + rnd() * 0.6, razaoComentarios: 8 + rnd() * 17 });
  const linhas = melhor.linhas.slice(0, meta.comentarios);
  const horarios = agendarLiberacao(linhas.length, agoraMs, rnd);
  const idDe = (posicao: number) => `${item.ref}:npc:${posicao}`;
  const usados = new Set(linhas.map((l) => ids[l.n - 1]!));
  // Tudo condicionado à fila ainda estar com este ciclo: se o post foi apagado durante a chamada
  // (o item sai junto), nada é gravado.
  const seAindaMeu = "WHERE EXISTS (SELECT 1 FROM ia_fila WHERE id = ? AND status = 'processando')";

  await d.batch([
    ...linhas.map((l, i) =>
      d
        .prepare(
          `INSERT INTO social_comentario_npc (id, post_id, npc_id, texto, resp_a, libera_em_ms, curtidas_npc_total)
           SELECT ?, ?, ?, ?, ?, ?, ? ${seAindaMeu} ON CONFLICT(id) DO NOTHING`,
        )
        .bind(
          idDe(i + 1),
          item.ref,
          ids[l.n - 1]!,
          l.texto,
          l.respA === null ? null : idDe(l.respA),
          horarios[i]!,
          curtidasDoComentario(meta.curtidas, relacoes.get(ids[l.n - 1]!)!.intensidade, rnd),
          item.id,
        ),
    ),
    ...[...novas.values()]
      .filter((r) => usados.has(r.npc_id))
      .map((r) =>
        d
          .prepare(
            `INSERT INTO npc_relacao (npc_id, artista, lado, intensidade, gancho, atualizado_em_ms)
             SELECT ?, ?, ?, ?, ?, ? ${seAindaMeu} ON CONFLICT(npc_id, artista) DO NOTHING`,
          )
          .bind(r.npc_id, r.artista, r.lado, r.intensidade, r.gancho, agoraMs, item.id),
      ),
    d
      .prepare(
        `UPDATE social_npc_post SET curtidas_total = ?, comentarios_total = ?, impacto = ?
         WHERE post_id = ? AND EXISTS (SELECT 1 FROM ia_fila WHERE id = ? AND status = 'processando')`,
      )
      .bind(meta.curtidas, meta.comentarios, melhor.nota, item.ref, item.id),
    d.prepare("UPDATE ia_fila SET status = 'feito' WHERE id = ? AND status = 'processando'").bind(item.id),
  ]);
  return "feito";
}

/**
 * Roda em todo ciclo do cron de 10 min. Fila vazia: uma consulta por índice e nada mais.
 * Dois ciclos sobrepostos: só processa o item quem o marcou como `processando` (changes = 1).
 */
export async function processarFilaNpc(
  agoraMs: number,
  outras: Partial<DepsFilaNpc> = {},
): Promise<{ feitos: number; falhas: number; expirados: number }> {
  const deps = { ...DEPS, ...outras };
  const total = { feitos: 0, falhas: 0, expirados: 0 };
  const d = getCatalogoDb();
  if (!d) return total;
  await garantirTabelasSocial();
  const haTrabalho = await d.prepare("SELECT 1 AS um FROM ia_fila WHERE status IN ('pendente', 'processando') LIMIT 1").all();
  if (!haTrabalho.results?.length) return total;

  const vencidos = await d
    .prepare("UPDATE ia_fila SET status = 'expirado' WHERE status IN ('pendente', 'processando') AND criado_em_ms < ?")
    .bind(agoraMs - VALIDADE_MS)
    .run();
  total.expirados = vencidos.meta?.changes ?? 0;

  const cfg = await lerConfigNpc();
  if (!cfg.ligado) return total;
  const estado = await deps.estadoDoOrcamento(new Date(agoraMs).toISOString().slice(0, 10));
  if (estado === "esgotado") return total;
  const elenco = await elencoEmCache();
  if (!elenco.some((p) => p.ativo)) return total; // os itens esperam o elenco (ou expiram)

  // Com o orçamento no fim, só os posts recentes, do mais novo para o mais antigo.
  const folga = estado === "folga-baixa";
  const itens =
    (
      await d
        .prepare(
          `SELECT id, ref, criado_em_ms FROM ia_fila WHERE status = 'pendente' AND tipo = 'post' AND criado_em_ms >= ?
           ORDER BY criado_em_ms ${folga ? "DESC" : "ASC"} LIMIT ?`,
        )
        .bind(folga ? agoraMs - JANELA_FOLGA_BAIXA_MS : agoraMs - VALIDADE_MS, cfg.postsPorRodada)
        .all<Item>()
    ).results ?? [];
  if (!itens.length) return total;
  const nomes = await nomesDeJogadores(d);

  for (const item of itens) {
    const trava = await d.prepare("UPDATE ia_fila SET status = 'processando' WHERE id = ? AND status = 'pendente'").bind(item.id).run();
    if (trava.meta?.changes !== 1) continue;
    try {
      const r = await processarPost(d, item, { agoraMs, cfg, elenco, nomes, deps });
      if (r === "sem-orcamento") {
        await marcar(d, item.id, "pendente");
        break;
      }
      if (r === "feito") total.feitos++;
    } catch (err) {
      console.error(`[npc] Falha ao gerar comentários do post ${item.ref}:`, err instanceof Error ? err.message : err);
      total.falhas++;
      await d
        .prepare(
          `UPDATE ia_fila SET tentativas = tentativas + 1,
             status = CASE WHEN tentativas + 1 >= ? THEN 'falhou' ELSE 'pendente' END
           WHERE id = ? AND status = 'processando'`,
        )
        .bind(MAX_TENTATIVAS, item.id)
        .run();
    }
  }
  return total;
}
