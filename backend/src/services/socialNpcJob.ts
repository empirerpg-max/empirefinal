// Job do cron dos comentários de NPC (parte B): pega os itens da fila `ia_fila` (primeiro o lote de
// tréplicas, depois os posts), sorteia o elenco,
// chama a IA uma vez por post e grava tudo num único batch (comentários com hora de liberação, meta
// recalculada e fila "feito"). Quem é fã ou hater de quem vem do mapa fixo de torcidas (`npc_relacao`,
// gravado pela carga do elenco); artista que ainda não tem torcida ganha a dele aqui, no primeiro post. NPC nunca conta para seguidores, prestígio ou
// notificação, e nada daqui entra em social_contador, analytics_json nem na fila de cópia.
import { buscarArtista } from "./artistasD1";
import { CHARTS } from "./chartsD1/tipos";
import { getCatalogoDb, type D1DatabaseLike } from "./catalogoDbService";
import { gerarTexto, reservarChamada, estadoDoOrcamento } from "./iaTexto";
import { imagemDoPost } from "./imagemDoPost";
import {
  executarLote,
  garantirTabelasSocial,
  gravarAgendaNpc,
  lerPerfilDoD1,
  parseAudio,
  parseMaterial,
} from "./socialDbService";
import { elencoEmCache, inserirRelacoes, lerConfigNpc, reguaDosArtistas } from "./socialNpcDb";
import { normalizeComparison } from "./googleSheetsService";
import { escolherExemplos, limparReferencia } from "../../../src/lib/social/npc/exemplos";
import {
  alvoComentarios,
  LOTE_COMENTARIOS,
  metaEngajamento,
  sorteDoPost,
  taxaDeCurtidas,
  tetoComentarios,
  type ConfigNpc,
  type ModoNpc,
} from "../../../src/lib/social/npc/engajamento";
import {
  agendarLiberacao,
  filtrarLinhas,
  lerSaida,
  lerSaidaTreplicas,
  limitarHaters,
  manterLinhas,
  ehRepeticao,
  memoriaComLembranca,
  MAX_MEMORIA,
  copiaOEstilo,
  montarPrompt,
  montarPromptTreplicas,
  sortearElenco,
  PALAVRAS_PROIBIDAS,
  type LinhaNpc,
  type NpcPerfil,
  type Relacao,
} from "../../../src/lib/social/npc/geracao";
import {
  fatosDeComparacao,
  fatosDoArtista,
  vizinhosDe,
  type LinhaDoChart,
  type LinhaDoChartNaSemana,
} from "../../../src/lib/social/npc/fatos";
import {
  SEMENTE_TORCIDAS,
  tendenciaDoHumor,
  torcidaParaNovoArtista,
  type NpcElenco,
  type TomNpc,
} from "../../../src/lib/social/npc/torcidas";

const HORA_MS = 3_600_000;
const VALIDADE_MS = 24 * HORA_MS;
const JANELA_FOLGA_BAIXA_MS = 6 * HORA_MS;
const MAX_TENTATIVAS = 3;
/** Um lote que gravou menos que isto não continua sozinho (evita rodadas de 1 comentário cada). */
const MIN_LOTE_UTIL = 3;
/** Parte das linhas que leva o estilo próprio do NPC; o resto comenta curto, como a maioria real. */
const FATIA_COM_ESTILO = 0.35;
const MAX_DESCARTE = 0.4;
const MAX_POR_NPC = 2;
// O plano grátis dá 50 consultas D1 por invocação, e o cron divide essa cota com os outros jobs.
const MAX_POSTS_POR_RODADA = 2; // o lote de tréplicas ocupa uma dessas vagas
const MAX_TREPLICAS_POR_LOTE = 30;
const MAX_NPC_POR_POST = 100;
const MIN_TREPLICA_MS = 5 * 60_000;
const JANELA_TREPLICA_MS = 85 * 60_000; // liberada 5 a 90 min depois da resposta do artista
// Worker morto no meio deixa o item em "processando": depois disso, outra rodada o retoma.
const PRAZO_DA_TRAVA_MS = 30 * 60_000;
// O item ainda é desta rodada: o instante gravado na trava é o token.
const AINDA_MEU = "id = ? AND status = 'processando' AND processando_em_ms = ?";

export interface DepsFilaNpc {
  gerarTexto: typeof gerarTexto;
  reservarChamada: typeof reservarChamada;
  estadoDoOrcamento: typeof estadoDoOrcamento;
  rnd: () => number;
  /** Imagem do post para a IA; ausente (testes antigos) = sem imagem. */
  imagem?: typeof imagemDoPost;
}
const DEPS: DepsFilaNpc = { gerarTexto, reservarChamada, estadoDoOrcamento, rnd: Math.random, imagem: imagemDoPost };

interface Item {
  id: string;
  ref: string;
  criado_em_ms: number;
  /** Rodadas que já falharam neste item (a última aceita o que vier, para o post não ficar sem nada). */
  tentativas?: number;
}

/**
 * Pouco demais para aceitar: com 10+ NPCs pedidos, menos de 40% viraram comentário aproveitável. Caso
 * Louise (22/12): pediu 100, a resposta veio quebrada e sobraram 3, um deles só "-".
 */
export const pouco = (validas: number, pedidos: number) => pedidos >= 10 && validas < Math.ceil(pedidos * 0.4);
interface PostNpc {
  modo: ModoNpc;
  artista: string;
  rede: string;
  texto: string;
  autor: string;
  gerado_em_ms: number;
  media_url: string;
  media_tipo: string;
  material_json: string;
  audio_json: string;
  /** Nota da IA gravada na primeira rodada (null antes dela): fixa o alvo de comentários do post. */
  impacto: number | null;
}

const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
/** "terça-feira, 22/12" no horário de Brasília (UTC-3), para a IA não citar o dia errado. */
export function hojeEmBrasilia(agoraMs: number): string {
  const d = new Date(agoraMs - 3 * 3_600_000);
  return `${DIAS[d.getUTCDay()]}, ${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

const lerMemoria = (cru: string): string[] => {
  try {
    const v: unknown = JSON.parse(cru);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, MAX_MEMORIA) : [];
  } catch {
    return [];
  }
};

/** Música atrelada ao post (áudio tocando ou música/álbum divulgado), em uma linha para o prompt. */
function musicaDoPost(post: Pick<PostNpc, "material_json" | "audio_json">): string {
  const audio = parseAudio(post.audio_json || "");
  if (audio) return `"${audio.titulo}"${audio.artista ? ` de ${audio.artista}` : ""} tocando no post`;
  const material = parseMaterial(post.material_json || "");
  if (material) return `${material.tipo === "album" ? "álbum" : "música"} "${material.titulo}"${material.artista ? ` de ${material.artista}` : ""} divulgado no post`;
  return "";
}

type Resultado = "feito" | "complemento" | "removido" | "sem-orcamento" | "outro-ciclo";

/** O NPC do D1 como o mapa de torcidas o vê: a tendência sai do `humor` ("<tom>; crítica N/5"). */
const comoTorcedor = (p: NpcPerfil): NpcElenco => ({
  id: p.id,
  nome: p.nome,
  handle: p.handle,
  bio: p.bio,
  estilo: p.estilo,
  escrita: p.escrita,
  tom: (p.humor.split(";")[0] ?? "").trim() as TomNpc, // o mapa não usa o tom
  tendencia: tendenciaDoHumor(p.humor),
  verbosidade: p.verbosidade,
  atividade: p.atividade,
  gosto_generos: p.gosto_generos,
  foto: p.foto_url,
});

/**
 * Torcida e oposição de um artista que ainda não tem fã no mapa (perfil criado depois da carga, ou
 * artista marcado num post de mídia), na mesma régua dos artistas que já estão lá. Grava na hora (o
 * mapa vale para além deste post) e devolve as linhas. Quatro consultas, só no primeiro post do artista.
 */
async function torcidaDoArtistaNovo(
  d: D1DatabaseLike,
  artista: string,
  elenco: NpcPerfil[],
  agoraMs: number,
): Promise<Relacao[]> {
  const mapa =
    (
      await d
        .prepare("SELECT npc_id, artista, lado, intensidade, gancho FROM npc_relacao")
        .all<Relacao>()
    ).results ?? [];
  const { seguidores, generos } = await reguaDosArtistas(d);
  const naRegua = (nome: string) => {
    const k = normalizeComparison(nome);
    return { nome, genero: generos.get(k) ?? "", seguidores: seguidores.get(k) ?? 0 };
  };
  const novas = torcidaParaNovoArtista({
    elenco: elenco.map(comoTorcedor),
    relacoes: mapa,
    artista: naRegua(artista),
    artistas: [...new Set(mapa.map((r) => r.artista))].map(naRegua),
    semente: SEMENTE_TORCIDAS,
  });
  if (novas.length) await inserirRelacoes(d, novas, agoraMs, false).run();
  return novas;
}

async function descricaoDoArtista(d: D1DatabaseLike, nome: string): Promise<string> {
  try {
    const a = await buscarArtista(d, nome);
    return [a?.generoPrincipal, a?.biografia].filter(Boolean).join(", ");
  } catch {
    return ""; // o catálogo é só enfeite do prompt
  }
}

const SEMANAS_DE_HISTORICO = 4;
/** Em cerca de 1 a cada 3 posts os NPCs recebem um fato de chart do próprio artista. */
const CHANCE_FATO_PROPRIO = 0.35;

interface DadosDosCharts {
  semana: LinhaDoChart[];
  /** As últimas 4 semanas (inclui a desta), mais nova primeiro em \`datas\`. */
  historico: LinhaDoChartNaSemana[];
  datas: string[];
  seguidores: Record<string, number>;
}

const lerArtistas = (cru: string | null): string[] => {
  try {
    const v: unknown = JSON.parse(cru || "[]");
    return Array.isArray(v) ? v.filter((n): n is string => typeof n === "string") : [];
  } catch {
    return [];
  }
};

/**
 * A semana mais nova dos charts de música e a base de seguidores do Instagram: duas consultas por rodada,
 * só quando algum post é de artista com rival ou amigo. Banco sem essas tabelas: post sem fatos.
 */
async function lerDadosDosCharts(d: D1DatabaseLike): Promise<DadosDosCharts> {
  const ler = async <T>(sql: string, ...v: unknown[]): Promise<T[]> => {
    try {
      return (
        (
          await d
            .prepare(sql)
            .bind(...v)
            .all<T>()
        ).results ?? []
      );
    } catch (err) {
      console.warn("[npc] Sem fatos para comparar:", err instanceof Error ? err.message : err);
      return [];
    }
  };
  const linhas = await ler<{
    data: string;
    chart: string;
    pos: number;
    titulo: string | null;
    artistas: string | null;
  }>(
    `SELECT data, chart, pos, titulo, artistas FROM chart_semana
      WHERE chart IN (${CHARTS.map(() => "?").join(", ")})
        AND data IN (SELECT data FROM chart_datas WHERE chart = 'SPOTIFY' ORDER BY data DESC LIMIT ${SEMANAS_DE_HISTORICO})`,
    ...CHARTS,
  );
  const base = await ler<{ artista_norm: string; base: number }>(
    "SELECT artista_norm, base FROM social_seguidores_base WHERE rede_norm = 'instagram'",
  );
  const historico = linhas.map((l) => ({
    data: l.data,
    chart: l.chart,
    pos: l.pos,
    titulo: l.titulo ?? "",
    artistas: lerArtistas(l.artistas),
  }));
  const datas = [...new Set(historico.map((l) => l.data))].sort().reverse();
  return {
    semana: historico.filter((l) => l.data === datas[0]),
    historico,
    datas,
    seguidores: Object.fromEntries(base.map((b) => [b.artista_norm, b.base])),
  };
}

// A leitura varre os comentários e a sala da TV: vale por 1 h no KV.
const CHAVE_NOMES = "npc-nomes-jogadores";
const VALIDADE_NOMES_S = 3600;

/**
 * Nomes conhecidos do Social numa leitura só: quem comentou e quem esteve na sala da TV (`perfil: 0`,
 * jogadores) e os perfis de artista ou mídia (`perfil: 1`). O admin do elenco usa a mesma fonte.
 */
export async function lerNomesDoSocial(
  d: D1DatabaseLike,
): Promise<{ nome: string; perfil: number }[]> {
  const cache = (globalThis as Record<string, unknown>).__FLAGS_KV__ as
    | {
        get(k: string): Promise<string | null>;
        put?(k: string, v: string, o?: { expirationTtl?: number }): Promise<void>;
      }
    | undefined;
  try {
    const cru = await cache?.get(CHAVE_NOMES);
    const lista = cru ? JSON.parse(cru) : null;
    if (Array.isArray(lista)) return lista as { nome: string; perfil: number }[];
  } catch {
    // cache ilegível: lê do banco
  }
  const autores =
    "SELECT DISTINCT autor AS nome, 0 AS perfil FROM social_comentario WHERE autor <> ''";
  const perfis = "SELECT artista AS nome, 1 AS perfil FROM social_perfil";
  const daTv = "SELECT DISTINCT nome, 0 AS perfil FROM tv_presenca WHERE nome <> ''";
  const ler = async (sql: string) =>
    (await d.prepare(sql).all<{ nome: string; perfil: number }>()).results ?? [];
  let linhas: { nome: string; perfil: number }[];
  try {
    linhas = await ler(`${autores} UNION ALL ${daTv} UNION ALL ${perfis}`);
  } catch (err) {
    // tv_presenca nasce no primeiro uso da sala da TV.
    if (!/no such table: tv_presenca/i.test(err instanceof Error ? err.message : String(err)))
      throw err;
    linhas = await ler(`${autores} UNION ALL ${perfis}`);
  }
  await cache
    ?.put?.(CHAVE_NOMES, JSON.stringify(linhas), { expirationTtl: VALIDADE_NOMES_S })
    .catch(() => {});
  return linhas;
}

/** Nomes de jogadores reais, que o filtro barra. Nome de perfil (artista ou mídia) é liberado (spec §14). */
async function nomesDeJogadores(d: D1DatabaseLike): Promise<string[]> {
  const linhas = await lerNomesDoSocial(d);
  const liberados = new Set(linhas.filter((l) => l.perfil).map((l) => normalizeComparison(l.nome)));
  return linhas
    .filter((l) => !l.perfil && !liberados.has(normalizeComparison(l.nome)))
    .map((l) => l.nome);
}

/**
 * Referências de tom para o prompt numa leitura só: comentários recentes de jogadores (tipo 'j'), o
 * que o dono ocultou ('o') e o último comentário de cada NPC sorteado ('m'). Falha não impede a geração.
 */
async function referenciasDoPrompt(
  d: D1DatabaseLike,
  ids: string[],
  rnd: () => number,
): Promise<{
  referencias: { exemplos: string[]; jogadores: string[]; evitar: string[]; licoes: string[] };
  jaDisse: Map<string, string>;
  historico: Map<string, string[]>;
}> {
  const exemplos = escolherExemplos(rnd, 8);
  const jaDisse = new Map<string, string>();
  const historico = new Map<string, string[]>(); // tudo o que cada NPC já disse (até 300 no total), para barrar repetição
  try {
    const linhas =
      (
        await d
          .prepare(
            `SELECT * FROM (SELECT 'j' AS tipo, '' AS npc_id, texto FROM social_comentario
               WHERE length(trim(texto)) BETWEEN 2 AND 140 ORDER BY data_ms DESC LIMIT 40)
             UNION ALL SELECT * FROM (SELECT 'o', '', texto FROM social_comentario_npc WHERE oculto = 1
               ORDER BY libera_em_ms DESC LIMIT 5)
             UNION ALL SELECT * FROM (SELECT 'l', '', '"' || ruim || '" → ' || motivo FROM npc_licao
               ORDER BY criado_em_ms DESC LIMIT 25)
             UNION ALL SELECT * FROM (SELECT 'm', npc_id, texto FROM social_comentario_npc
               WHERE npc_id IN (SELECT value FROM json_each(?)) ORDER BY libera_em_ms DESC LIMIT 300)`,
          )
          .bind(JSON.stringify(ids))
          .all<{ tipo: string; npc_id: string; texto: string }>()
      ).results ?? [];
    const limpos = [
      ...new Set(linhas.filter((r) => r.tipo === "j").map((r) => limparReferencia(r.texto)).filter(Boolean)),
    ];
    for (let i = limpos.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [limpos[i], limpos[j]] = [limpos[j]!, limpos[i]!];
    }
    for (const r of linhas) {
      if (r.tipo !== "m") continue;
      if (!jaDisse.has(r.npc_id)) jaDisse.set(r.npc_id, r.texto);
      historico.set(r.npc_id, [...(historico.get(r.npc_id) ?? []), r.texto]);
    }
    const evitar = linhas.filter((r) => r.tipo === "o").map((r) => limparReferencia(r.texto, 140)).filter(Boolean);
    const licoes = linhas.filter((r) => r.tipo === "l").map((r) => r.texto);
    return { referencias: { exemplos, jogadores: limpos.slice(0, 8), evitar, licoes }, jaDisse, historico };
  } catch (err) {
    console.warn("[npc] Sem referências para o prompt:", err instanceof Error ? err.message : err);
    return { referencias: { exemplos, jogadores: [], evitar: [], licoes: [] }, jaDisse, historico };
  }
}

const tamanhoDoNpc = (p: NpcPerfil) => ["curto", "médio", "longo"][p.verbosidade - 1];

/** Jeito do NPC nas tréplicas, num campo só; o que é curto vem antes para o corte do prompt não levar. */
const estiloDoNpc = (p: NpcPerfil) =>
  [`escrita ${p.escrita}/5`, p.humor, tamanhoDoNpc(p), p.estilo].filter(Boolean).join(", ");

/** No máximo 2 comentários por NPC, mesmo sorteado duas vezes. */
function limitarPorNpc(linhas: LinhaNpc[], ids: string[]): LinhaNpc[] {
  const usos = new Map<string, number>();
  return manterLinhas(linhas, (l) => {
    const id = ids[l.n - 1]!;
    const usados = usos.get(id) ?? 0;
    usos.set(id, usados + 1);
    return usados < MAX_POR_NPC;
  });
}

/** Tira a linha que repete o que o mesmo NPC já disse (em qualquer post) ou outra linha deste lote. */
function semRepeticao(linhas: LinhaNpc[], ids: string[], historico: Map<string, string[]>): LinhaNpc[] {
  const doLote: string[] = [];
  return manterLinhas(linhas, (l) => {
    if (ehRepeticao(l.texto, [...(historico.get(ids[l.n - 1]!) ?? []), ...doLote])) return false;
    doLote.push(l.texto);
    return true;
  });
}

/** Comentário de fanático tende a mais curtidas; a maioria fica com poucas. */
const curtidasDoComentario = (curtidasDoPost: number, intensidade: number, rnd: () => number) =>
  Math.round(curtidasDoPost * 0.05 * intensidade * rnd() ** 3);

async function descartarItem(d: D1DatabaseLike, postId: string): Promise<void> {
  await d.batch([
    d
      .prepare(
        "DELETE FROM social_npc_curtida WHERE comentario_id IN (SELECT id FROM social_comentario_npc WHERE post_id = ?)",
      )
      .bind(postId),
    d.prepare("DELETE FROM social_comentario_npc WHERE post_id = ?").bind(postId),
    d.prepare("DELETE FROM social_npc_post WHERE post_id = ?").bind(postId),
    d.prepare("DELETE FROM social_npc_agenda WHERE post_id = ?").bind(postId),
    d.prepare("DELETE FROM ia_fila WHERE ref = ?").bind(postId),
    d
      .prepare("DELETE FROM ia_fila WHERE id >= ? AND id < ?")
      .bind(`treplica:${postId}:`, `treplica:${postId};`),
  ]);
}

// O tipo D1Result do app não declara `meta`, mas o D1 o devolve em toda escrita.
const linhasAlteradas = (r: object): number =>
  (r as { meta?: { changes?: number } }).meta?.changes ?? 0;

const marcar = (d: D1DatabaseLike, id: string, status: string, token: number) =>
  d.prepare(`UPDATE ia_fila SET status = ? WHERE ${AINDA_MEU}`).bind(status, id, token).run();

async function processarPost(
  d: D1DatabaseLike,
  item: Item,
  a: {
    agoraMs: number;
    cfg: ConfigNpc;
    elenco: NpcPerfil[];
    nomes: string[];
    charts: () => Promise<DadosDosCharts>;
    deps: DepsFilaNpc;
  },
): Promise<Resultado> {
  const { agoraMs, cfg, elenco, deps } = a;
  const { rnd } = deps;
  const post = (
    await d
      .prepare(
        `SELECT n.modo, n.artista, n.rede, n.gerado_em_ms, p.texto, p.autor, p.media_url, p.media_tipo,
                p.material_json, p.audio_json, n.impacto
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

  // Relações e memória do artista numa consulta só (a memória vale também para quem não tem relação).
  const existentes = await d
    .prepare(
      `SELECT npc_id, artista, lado, intensidade, gancho, NULL AS memoria FROM npc_relacao WHERE artista = ?
       UNION ALL SELECT npc_id, artista, NULL, NULL, NULL, memoria FROM npc_memoria WHERE artista = ?`,
    )
    .bind(post.artista, post.artista)
    .all<Relacao & { memoria: string | null }>();
  const relacoes = new Map<string, Relacao>();
  const memorias = new Map<string, string[]>();
  for (const r of existentes.results ?? []) {
    if (r.memoria === null) relacoes.set(r.npc_id, { npc_id: r.npc_id, artista: r.artista, lado: r.lado, intensidade: r.intensidade, gancho: r.gancho });
    else memorias.set(r.npc_id, lerMemoria(r.memoria));
  }
  if (![...relacoes.values()].some((r) => r.lado === "fa"))
    for (const r of await torcidaDoArtistaNovo(d, post.artista, elenco, agoraMs))
      relacoes.set(r.npc_id, r);
  // Sem linha no mapa = indiferente: entra no sorteio como neutro morno, sem gravar nada.
  for (const p of elenco)
    if (p.ativo && !relacoes.has(p.id))
      relacoes.set(p.id, {
        npc_id: p.id,
        artista: post.artista,
        lado: "neutro",
        intensidade: 1,
        gancho: "",
      });
  // Quem comentou o post anterior do artista vai para o fim da fila do sorteio. Na mesma consulta, quem
  // já comentou ESTE post: é o complemento de uma rodada que veio com pouco (ver `pouco`).
  const recentes = await d
    .prepare(
      `SELECT npc_id, 0 AS deste, '' AS id FROM social_comentario_npc WHERE post_id =
         (SELECT post_id FROM social_npc_post WHERE artista = ? AND post_id <> ? AND modo IN ('fa', 'fa_hater') ORDER BY gerado_em_ms DESC LIMIT 1)
       UNION ALL SELECT npc_id, 1, id FROM social_comentario_npc WHERE post_id = ?`,
    )
    .bind(post.artista, item.ref, item.ref)
    .all<{ npc_id: string; deste: number; id: string }>();
  const desteJa = (recentes.results ?? []).filter((r) => r.deste === 1);
  const jaComentou = new Set(desteJa.map((r) => r.npc_id));
  // Posição do último comentário gravado (ids `<post>:npc:<n>`): o complemento continua dali.
  const jaGravados = desteJa.reduce((m, r) => Math.max(m, Number(/:npc:(\d+)$/.exec(r.id)?.[1]) || 0), 0);
  const complemento = jaGravados > 0;
  // Alvo pelo porte do artista. Na primeira rodada só se sabe o teto (a nota vem com a resposta); no
  // complemento o alvo já está fixado pela nota gravada e pela sorte estável do post.
  const alvoFixado =
    complemento && post.impacto !== null
      ? alvoComentarios({ seguidores, curva: cfg.curvaComentarios, impacto: post.impacto, sorte: sorteDoPost(item.ref) })
      : null;
  const faltam = (alvoFixado ?? tetoComentarios(seguidores, cfg.curvaComentarios)) - desteJa.length;

  const ids = sortearElenco({
    modo: post.modo,
    polemicoEsperado: true, // só se sabe depois da resposta: sorteia o máximo de haters e corta se não for
    // Em lotes: pedir 100 de uma vez voltava quebrado. O resto vem nas próximas rodadas (ver `continuar`).
    quantos: Math.max(0, Math.min(LOTE_COMENTARIOS, faltam)),
    elenco: complemento ? elenco.filter((p) => !jaComentou.has(p.id)) : elenco,
    relacoes,
    recentes: new Set((recentes.results ?? []).filter((r) => r.deste === 0).map((r) => r.npc_id)),
    rnd,
  });
  if (ids.length === 0 && complemento) {
    await executarLote(d, [d.prepare(`UPDATE ia_fila SET status = 'feito' WHERE ${AINDA_MEU}`).bind(item.id, agoraMs)]);
    return "feito";
  }
  if (ids.length === 0) {
    // ninguém a pedir (sem seguidores ou sem gente do lado certo): não haverá comentário
    await executarLote(d, [
      d
        .prepare(
          `UPDATE social_npc_post SET comentarios_total = 0 WHERE post_id = ? AND EXISTS (SELECT 1 FROM ia_fila WHERE ${AINDA_MEU})`,
        )
        .bind(item.ref, item.id, agoraMs),
      d.prepare(`UPDATE ia_fila SET status = 'feito' WHERE ${AINDA_MEU}`).bind(item.id, agoraMs),
    ]);
    return "feito";
  }

  const porId = new Map(elenco.map((p) => [p.id, p]));
  const imprensa = normalizeComparison(post.autor) !== normalizeComparison(post.artista);
  const { rivais, amigos } = vizinhosDe(post.artista);
  // Fato de chart do próprio artista só em alguns posts (pedido do dono: não pode virar regra).
  const fatoProprio = !imprensa && rnd() < CHANCE_FATO_PROPRIO;
  const dados = rivais.length || amigos.length || fatoProprio ? await a.charts() : null;
  const fatos = dados
    ? [
        ...(fatoProprio ? fatosDoArtista({ artista: post.artista, ...dados }) : []),
        ...(rivais.length || amigos.length ? fatosDeComparacao({ artista: post.artista, rivais, amigos, ...dados }) : []),
      ].slice(0, 3)
    : [];
  const { referencias, jaDisse, historico } = await referenciasDoPrompt(d, ids, rnd);
  const imagem = post.media_url ? ((await deps.imagem?.(post.media_url, post.media_tipo)) ?? null) : null;
  const linhasNpc = ids.map((id, i) => {
    const r = relacoes.get(id)!;
    const p = porId.get(id)!;
    // Realismo: a maioria comenta como todo mundo (curto, sem o tempero do estilo); só uns 35% usam
    // o estilo próprio. Fã não recebe a tendência de crítica (o lado manda).
    const comEstilo = rnd() < FATIA_COM_ESTILO;
    const estilo = comEstilo ? [tamanhoDoNpc(p), p.estilo].filter(Boolean).join(", ") : "curto";
    const humor = r.lado === "fa" ? p.humor.replace(/;?\s*crítica \d\/5/i, "").trim() : p.humor;
    return {
      n: i + 1,
      lado: r.lado,
      intensidade: r.intensidade,
      escrita: p.escrita,
      humor,
      estilo,
      gancho: r.gancho,
      jaDisse: jaDisse.get(id),
      memoria: memorias.get(id),
    };
  });
  const descricaoArtista = await descricaoDoArtista(d, post.artista);
  // Os dois prompts usam o mesmo sorteio de estilo: o da reserva só troca a regra da imagem.
  const montar = (veImagem: boolean) => montarPrompt({
    referencias,
    post: {
      rede: post.rede,
      artista: post.artista,
      descricaoArtista,
      texto: post.texto,
      midia: post.media_url ? post.media_tipo || "imagem" : "",
      veImagem,
      musica: musicaDoPost(post),
      hoje: hojeEmBrasilia(agoraMs),
      imprensa,
      rivais,
      amigos,
      fatos,
    },
    linhas: linhasNpc,
  });
  const prompt = montar(!!imagem);
  const promptSemImagem = imagem ? montar(false) : undefined;

  const doArtista = normalizeComparison(post.artista);
  const nomesJogadores = a.nomes.filter((n) => normalizeComparison(n) !== doArtista);
  const hoje = new Date(agoraMs).toISOString().slice(0, 10);
  const maxTokens = Math.min(8000, 300 + ids.length * 80);
  const ehHater = (l: LinhaNpc) => relacoes.get(ids[l.n - 1]!)!.lado === "hater";
  const cortarHaters = (linhas: LinhaNpc[], polemico: boolean) =>
    post.modo === "fa_hater" && !polemico ? limitarHaters(linhas, ehHater) : linhas;
  const pedir = async () => {
    const { texto } = await deps.gerarTexto(prompt, { maxTokens, ...(imagem ? { imagem, promptSemImagem } : {}) });
    const saida = lerSaida(texto, ids.length);
    const { aceitas, descartadas } = filtrarLinhas(saida.linhas, {
      proibidas: PALAVRAS_PROIBIDAS,
      nomesJogadores,
    });
    const ruim = saida.linhas.length === 0 || descartadas > saida.linhas.length * MAX_DESCARTE;
    const proprias = manterLinhas(aceitas, (l) => !copiaOEstilo(l.texto, porId.get(ids[l.n - 1]!)?.estilo ?? ""));
    const validas = semRepeticao(limitarPorNpc(proprias, ids), ids, historico);
    return {
      nota: saida.nota,
      polemico: saida.polemico,
      linhas: cortarHaters(validas, saida.polemico),
      validas: validas.length,
      vazia: validas.length === 0,
      ruim: ruim || pouco(validas.length, ids.length),
    };
  };

  if ((await deps.reservarChamada(hoje)) === "esgotado") return "sem-orcamento";
  let melhor = await pedir();
  if (melhor.ruim && (await deps.reservarChamada(hoje)) !== "esgotado") {
    try {
      const segunda = await pedir();
      if (segunda.linhas.length > melhor.linhas.length) melhor = segunda;
    } catch (err) {
      if (melhor.vazia) throw err;
    }
  }
  // Só haters num post não polêmico não é falha: o corte zera e o post fica sem comentários.
  if (melhor.vazia) {
    if (complemento) {
      // o post já tem os comentários da rodada anterior: complemento vazio não é falha
      await executarLote(d, [d.prepare(`UPDATE ia_fila SET status = 'feito' WHERE ${AINDA_MEU}`).bind(item.id, agoraMs)]);
      return "feito";
    }
    throw new Error("A IA não devolveu nenhum comentário aproveitável.");
  }
  // Resposta quebrada nas duas chamadas e pouco aproveitável: grava o que veio (o post nunca fica vazio) e o
  // item volta para a fila como complemento, que pede só o que falta a quem ainda não comentou.
  // Conta antes do corte de haters: o corte em post não polêmico não é falha.
  const alvo =
    alvoFixado ??
    alvoComentarios({ seguidores, curva: cfg.curvaComentarios, impacto: melhor.nota, sorte: sorteDoPost(item.ref) });
  const pedirComplemento =
    melhor.ruim && pouco(melhor.validas, ids.length) && (item.tentativas ?? 0) < MAX_TENTATIVAS - 1;

  const meta = metaEngajamento({
    seguidores,
    taxa,
    impacto: melhor.nota,
    sorte: 0.7 + rnd() * 0.6,
    razaoComentarios: 8 + rnd() * 17,
  });
  // O corte na meta muda a proporção: confere os haters de novo.
  const linhas = cortarHaters(melhor.linhas.slice(0, Math.max(0, alvo - desteJa.length)), melhor.polemico);
  // Post grande que não coube num lote (queria mais que LOTE_COMENTARIOS): volta para a fila sem
  // gastar tentativa e o próximo lote pede só o que falta. Resposta curta num lote que não foi cortado não
  // continua (é o `pedirComplemento`): cada lote a mais custa uma chamada de IA e as leituras da rodada.
  // Cada volta grava pelo menos MIN_LOTE_UTIL, então termina (o alvo é finito).
  const continuar =
    !pedirComplemento &&
    faltam > LOTE_COMENTARIOS &&
    linhas.length >= MIN_LOTE_UTIL &&
    desteJa.length + linhas.length < alvo;
  const voltaParaFila = pedirComplemento || continuar;
  // Conta da hora do post: se o cron atrasou, o que já passou aparece na hora.
  const horarios = agendarLiberacao(linhas.length, post.gerado_em_ms, rnd);
  const idDe = (posicao: number) => `${item.ref}:npc:${jaGravados + posicao}`;
  // Tudo condicionado à fila ainda estar com esta rodada: se o post foi apagado durante a chamada
  // (o item sai junto) ou outra rodada retomou o item, nada é gravado.
  const seAindaMeu = `WHERE EXISTS (SELECT 1 FROM ia_fila WHERE ${AINDA_MEU})`;
  const aprendido = new Map<string, string[]>();
  for (const l of linhas) {
    if (!l.lembranca) continue;
    const id = ids[l.n - 1]!;
    aprendido.set(id, memoriaComLembranca(aprendido.get(id) ?? memorias.get(id) ?? [], l.lembranca));
  }
  const novasMemorias = [...aprendido].map(([id, m]) => ({ id, m: JSON.stringify(m) }));

  await executarLote(d, [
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
          agoraMs,
        ),
    ),
    d
      .prepare(
        // Post de mídia: as curtidas gravadas ao postar são as do perfil de mídia e ficam como estão.
        `UPDATE social_npc_post SET curtidas_total = COALESCE(?, curtidas_total), comentarios_total = ? + ?, impacto = ?
         WHERE post_id = ? AND EXISTS (SELECT 1 FROM ia_fila WHERE ${AINDA_MEU})`,
      )
      .bind(
        // no complemento as curtidas já foram mostradas: ficam como estão
        imprensa || complemento ? null : meta.curtidas,
        desteJa.length,
        linhas.length,
        // o complemento não muda a nota: ela fixa o alvo do post
        alvoFixado !== null ? post.impacto : melhor.nota,
        item.ref,
        item.id,
        agoraMs,
      ),
    gravarAgendaNpc(
      d,
      `n.post_id = ? AND EXISTS (SELECT 1 FROM ia_fila WHERE ${AINDA_MEU})`,
      item.ref,
      item.id,
      agoraMs,
    ),
    // Memória: o que cada NPC aprendeu deste post entra na frente (até 3), num comando só.
    ...(novasMemorias.length
      ? [
          d
            .prepare(
              `INSERT INTO npc_memoria (npc_id, artista, memoria, atualizado_em_ms)
               SELECT json_extract(j.value, '$.id'), ?, json_extract(j.value, '$.m'), ? FROM json_each(?) j
               WHERE EXISTS (SELECT 1 FROM ia_fila WHERE ${AINDA_MEU})
               ON CONFLICT(npc_id, artista) DO UPDATE SET memoria = excluded.memoria, atualizado_em_ms = excluded.atualizado_em_ms`,
            )
            .bind(post.artista, agoraMs, JSON.stringify(novasMemorias), item.id, agoraMs),
        ]
      : []),
    voltaParaFila
      ? d
          .prepare(
            `UPDATE ia_fila SET status = 'pendente', tentativas = tentativas + ? WHERE ${AINDA_MEU}`,
          )
          .bind(pedirComplemento ? 1 : 0, item.id, agoraMs)
      : d.prepare(`UPDATE ia_fila SET status = 'feito' WHERE ${AINDA_MEU}`).bind(item.id, agoraMs),
  ]);
  return voltaParaFila ? "complemento" : "feito";
}

interface ItemTreplica {
  id: string;
  post_id: string | null;
  npc_id: string | null;
  original: string | null;
  resposta_id: string | null;
  resposta: string | null;
  respondido_em_ms: number | null;
  curtidas_total: number | null;
  lado: Relacao["lado"] | null;
  intensidade: number | null;
  gancho: string | null;
}

// O lote de tréplicas desta rodada (o instante da trava é o token).
const LOTE_MEU = "tipo = 'treplica' AND status = 'processando' AND processando_em_ms = ?";

/** O que sobrou do lote sem resposta conta uma tentativa. */
const devolverComTentativa = (d: D1DatabaseLike, token: number) =>
  d
    .prepare(
      `UPDATE ia_fila SET tentativas = tentativas + 1,
         status = CASE WHEN tentativas + 1 >= ? THEN 'falhou' ELSE 'pendente' END
       WHERE ${LOTE_MEU}`,
    )
    .bind(MAX_TENTATIVAS, token)
    .run();

/** Gera todas as tréplicas travadas em UMA chamada de IA. Devolve quantas saíram, ou null sem orçamento. */
async function gerarTreplicas(
  d: D1DatabaseLike,
  a: { agoraMs: number; elenco: NpcPerfil[]; nomes: string[]; deps: DepsFilaNpc },
): Promise<number | null> {
  const { agoraMs, deps } = a;
  const linhas =
    (
      await d
        .prepare(
          `SELECT f.id, c.post_id, c.npc_id, c.texto AS original, r.id AS resposta_id, r.texto AS resposta,
                  r.data_ms AS respondido_em_ms, n.curtidas_total, rel.lado, rel.intensidade, rel.gancho
             FROM ia_fila f
             LEFT JOIN social_comentario_npc c ON c.id = substr(f.ref, 1, instr(f.ref, '|') - 1) AND c.oculto = 0
             LEFT JOIN social_comentario r ON r.id = substr(f.ref, instr(f.ref, '|') + 1) AND r.post_id = c.post_id
             LEFT JOIN social_npc_post n ON n.post_id = c.post_id
             LEFT JOIN npc_relacao rel ON rel.npc_id = c.npc_id AND rel.artista = n.artista
            WHERE f.tipo = 'treplica' AND f.status = 'processando' AND f.processando_em_ms = ?
            ORDER BY f.criado_em_ms, f.id`,
        )
        .bind(agoraMs)
        .all<ItemTreplica>()
    ).results ?? [];
  const porId = new Map(a.elenco.filter((p) => p.ativo).map((p) => [p.id, p]));
  const validas = linhas.filter((l) => l.post_id && l.resposta_id && porId.has(l.npc_id!));
  // Comentário sumido ou ocultado: não há o que responder.
  const semAlvo = linhas.filter((l) => !validas.includes(l)).map((l) => l.id);
  const fechar = (ids: string[]) =>
    d
      .prepare(
        `UPDATE ia_fila SET status = 'feito' WHERE ${LOTE_MEU} AND id IN (${ids.map(() => "?").join(",")})`,
      )
      .bind(agoraMs, ...ids);
  if (!validas.length) {
    if (semAlvo.length) await fechar(semAlvo).run();
    return 0;
  }

  if ((await deps.reservarChamada(new Date(agoraMs).toISOString().slice(0, 10))) === "esgotado")
    return null;
  const prompt = montarPromptTreplicas(
    validas.map((l, i) => ({
      n: i + 1,
      estilo: estiloDoNpc(porId.get(l.npc_id!)!),
      lado: l.lado ?? "neutro",
      gancho: l.gancho ?? "",
      original: l.original!,
      resposta: l.resposta!,
    })),
  );
  const { texto } = await deps.gerarTexto(prompt, {
    maxTokens: Math.min(8000, 300 + validas.length * 80),
  });
  const lidas = lerSaidaTreplicas(texto, validas.length);
  const { aceitas } = filtrarLinhas(
    [...lidas].map(([n, t]) => ({ n, respA: null, texto: t })),
    { proibidas: PALAVRAS_PROIBIDAS, nomesJogadores: a.nomes },
  );
  if (!aceitas.length) throw new Error("A IA não devolveu nenhuma tréplica aproveitável.");

  const respondidas = aceitas.map((l) => ({ texto: l.texto, item: validas[l.n - 1]! }));
  const posts = [...new Set(respondidas.map((r) => r.item.post_id!))];
  await executarLote(d, [
    // Condicionado à fila ainda estar com esta rodada (post apagado leva o item junto) e ao teto por post.
    ...respondidas.map(({ texto: fala, item }) =>
      d
        .prepare(
          `INSERT INTO social_comentario_npc (id, post_id, npc_id, texto, resp_a, libera_em_ms, curtidas_npc_total)
           SELECT ?, ?, ?, ?, ?, ?, ?
            WHERE EXISTS (SELECT 1 FROM ia_fila WHERE ${AINDA_MEU})
              AND (SELECT COUNT(*) FROM social_comentario_npc WHERE post_id = ?) < ?
           ON CONFLICT(id) DO NOTHING`,
        )
        .bind(
          `${item.post_id}:tre:${item.npc_id}`,
          item.post_id,
          item.npc_id,
          fala,
          item.resposta_id,
          item.respondido_em_ms! + MIN_TREPLICA_MS + Math.floor(deps.rnd() * JANELA_TREPLICA_MS),
          curtidasDoComentario(item.curtidas_total ?? 0, item.intensidade ?? 1, deps.rnd),
          item.id,
          agoraMs,
          item.post_id,
          MAX_NPC_POR_POST,
        ),
    ),
    d
      .prepare(
        `UPDATE social_npc_post SET comentarios_total =
           (SELECT COUNT(*) FROM social_comentario_npc c WHERE c.post_id = social_npc_post.post_id)
         WHERE post_id IN (${posts.map(() => "?").join(",")})`,
      )
      .bind(...posts),
    gravarAgendaNpc(
      d,
      `n.post_id IN (${posts.map(() => "?").join(",")}) AND EXISTS (SELECT 1 FROM ia_fila WHERE ${LOTE_MEU})`,
      ...posts,
      agoraMs,
    ),
    fechar([...respondidas.map((r) => r.item.id), ...semAlvo]),
  ]);
  if (respondidas.length < validas.length) await devolverComTentativa(d, agoraMs);
  return respondidas.length;
}

/** Trava até 30 tréplicas e gera o lote. `usouVaga` = houve lote nesta rodada. */
async function processarTreplicas(
  d: D1DatabaseLike,
  a: { agoraMs: number; elenco: NpcPerfil[]; nomes: () => Promise<string[]>; deps: DepsFilaNpc },
): Promise<{ usouVaga: boolean; semOrcamento: boolean; feitos: number; falhas: number }> {
  const nada = { usouVaga: false, semOrcamento: false, feitos: 0, falhas: 0 };
  const presoAntesDe = a.agoraMs - PRAZO_DA_TRAVA_MS;
  try {
    const trava = await d
      .prepare(
        `UPDATE ia_fila SET status = 'processando', processando_em_ms = ? WHERE id IN (
           SELECT id FROM ia_fila WHERE tipo = 'treplica' AND (status = 'pendente' OR (status = 'processando' AND processando_em_ms < ?))
           ORDER BY criado_em_ms LIMIT ?)`,
      )
      .bind(a.agoraMs, presoAntesDe, MAX_TREPLICAS_POR_LOTE)
      .run();
    if (!linhasAlteradas(trava)) return nada;
    const feitos = await gerarTreplicas(d, { ...a, nomes: await a.nomes() });
    if (feitos === null) {
      await d
        .prepare(`UPDATE ia_fila SET status = 'pendente' WHERE ${LOTE_MEU}`)
        .bind(a.agoraMs)
        .run();
      return { ...nada, semOrcamento: true };
    }
    return { ...nada, usouVaga: true, feitos };
  } catch (err) {
    console.error("[npc] Falha ao gerar tréplicas:", err instanceof Error ? err.message : err);
    let falhas = 1;
    try {
      falhas = linhasAlteradas(await devolverComTentativa(d, a.agoraMs)) || 1;
    } catch (e) {
      console.error("[npc] Não marcou a falha das tréplicas:", e instanceof Error ? e.message : e);
    }
    return { ...nada, usouVaga: true, falhas };
  }
}

/**
 * Roda em todo ciclo do cron de 10 min. Fila vazia: uma consulta por índice e nada mais.
 * Dois ciclos sobrepostos: só processa o item quem o marcou como `processando` (changes = 1) e só
 * grava quem ainda tem o token da trava (`processando_em_ms`).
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
  // Uma consulta só diz se há trabalho e se há tréplica no meio.
  const haTrabalho = (
    await d
      .prepare(
        "SELECT COUNT(*) AS n, MAX(tipo = 'treplica') AS treplica FROM ia_fila WHERE status IN ('pendente', 'processando')",
      )
      .all<{ n: number; treplica: number | null }>()
  ).results?.[0];
  if (!haTrabalho?.n) return total;

  const vencidos = await d
    .prepare(
      "UPDATE ia_fila SET status = 'expirado' WHERE status IN ('pendente', 'processando') AND criado_em_ms < ?",
    )
    .bind(agoraMs - VALIDADE_MS)
    .run();
  total.expirados = linhasAlteradas(vencidos);

  const cfg = await lerConfigNpc();
  if (!cfg.ligado) return total;
  const estado = await deps.estadoDoOrcamento(new Date(agoraMs).toISOString().slice(0, 10));
  if (estado === "esgotado") return total;
  const elenco = await elencoEmCache();
  if (!elenco.some((p) => p.ativo)) return total; // os itens esperam o elenco (ou expiram)

  let nomesLidos: string[] | undefined;
  const lerNomes = async () => (nomesLidos ??= await nomesDeJogadores(d));
  // Primeiro as tréplicas (todas numa chamada só).
  const treplicas = haTrabalho.treplica
    ? await processarTreplicas(d, { agoraMs, elenco, nomes: lerNomes, deps })
    : { usouVaga: false, semOrcamento: false, feitos: 0, falhas: 0 };
  total.feitos += treplicas.feitos;
  total.falhas += treplicas.falhas;
  if (treplicas.semOrcamento) return total;
  const vagas = Math.min(cfg.postsPorRodada, MAX_POSTS_POR_RODADA - (treplicas.usouVaga ? 1 : 0));

  // Com o orçamento no fim, só os posts recentes, do mais novo para o mais antigo.
  const folga = estado === "folga-baixa";
  const presoAntesDe = agoraMs - PRAZO_DA_TRAVA_MS;
  const elegivel = "(status = 'pendente' OR (status = 'processando' AND processando_em_ms < ?))";
  const itens =
    (
      await d
        .prepare(
          `SELECT id, ref, criado_em_ms, tentativas FROM ia_fila WHERE ${elegivel} AND tipo = 'post' AND criado_em_ms >= ?
           ORDER BY criado_em_ms ${folga ? "DESC" : "ASC"} LIMIT ?`,
        )
        .bind(presoAntesDe, folga ? agoraMs - JANELA_FOLGA_BAIXA_MS : agoraMs - VALIDADE_MS, vagas)
        .all<Item>()
    ).results ?? [];
  if (!itens.length) return total;
  const nomes = await lerNomes();
  let chartsLidos: Promise<DadosDosCharts> | undefined;
  const charts = () => (chartsLidos ??= lerDadosDosCharts(d));

  for (const item of itens) {
    // Um try por item: erro num não aborta os outros.
    let travado = false;
    try {
      const trava = await d
        .prepare(
          `UPDATE ia_fila SET status = 'processando', processando_em_ms = ? WHERE id = ? AND ${elegivel}`,
        )
        .bind(agoraMs, item.id, presoAntesDe)
        .run();
      if (linhasAlteradas(trava) !== 1) continue;
      travado = true;
      const r = await processarPost(d, item, { agoraMs, cfg, elenco, nomes, charts, deps });
      if (r === "sem-orcamento") {
        await marcar(d, item.id, "pendente", agoraMs);
        break;
      }
      if (r === "feito") total.feitos++;
    } catch (err) {
      console.error(
        `[npc] Falha ao gerar comentários do post ${item.ref}:`,
        err instanceof Error ? err.message : err,
      );
      total.falhas++;
      if (!travado) continue;
      try {
        await d
          .prepare(
            `UPDATE ia_fila SET tentativas = tentativas + 1,
               status = CASE WHEN tentativas + 1 >= ? THEN 'falhou' ELSE 'pendente' END
             WHERE ${AINDA_MEU}`,
          )
          .bind(MAX_TENTATIVAS, item.id, agoraMs)
          .run();
      } catch (e) {
        // fica em "processando" e é retomado depois do prazo da trava
        console.error(
          `[npc] Não marcou a falha do post ${item.ref}:`,
          e instanceof Error ? e.message : e,
        );
      }
    }
  }
  return total;
}
