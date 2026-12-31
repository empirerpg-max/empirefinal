// Painel de admin dos NPCs (parte B): elenco (listar, salvar, gerar em lote), fila da IA, denúncias e a
// configuração viva. Toda escrita no elenco apaga o cache `npc-elenco`. Nada aqui lê ou mostra o secret
// GEMINI_API_KEY.
import { getCatalogoDb } from "./catalogoDbService";
import { normalizeComparison } from "./googleSheetsService";
import { chamadasDoDia, gerarTexto, reservarChamada } from "./iaTexto";
import { copiarParaHistoricoNpc, executarLote, garantirTabelasSocial, gravarAgendaNpc } from "./socialDbService";
import { montarRelatorioNpc, type LinhaHistoricoNpc } from "../../../src/lib/social/npc/historico";
import {
  aplicarCurtidasRetroativas,
  CHAVE_CONFIG,
  curvaValida,
  MAX_COMENTARIOS_CURVA,
  generos,
  inserirRelacoes,
  invalidarElenco,
  lerConfigNpc,
} from "./socialNpcDb";
import { lerNomesDoSocial } from "./socialNpcJob";
import type { ConfigNpc } from "../../../src/lib/social/npc/engajamento";
import { temPalavraProibida, type NpcPerfil } from "../../../src/lib/social/npc/geracao";
import { ELENCO } from "../../../src/lib/social/npc/elenco";
import { MAPA_TORCIDAS } from "../../../src/lib/social/npc/elenco/mapa";
import { humorDoNpc } from "../../../src/lib/social/npc/torcidas";

export const NPCS_POR_LOTE = 25;
// O lote sai em pedaços que cabem no maxTokens de uma resposta; cada pedaço é uma chamada do orçamento.
const NPCS_POR_CHAMADA = 10;

/** Pedido recusado, com a mensagem que o admin lê e o status HTTP. */
export class ErroAdminNpc extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

async function banco() {
  await garantirTabelasSocial();
  const d = getCatalogoDb();
  if (!d) throw new ErroAdminNpc("Banco indisponível.", 503);
  return d;
}

const COLUNAS = "id, nome, handle, foto_url, estilo, escrita, humor, verbosidade, atividade, gosto_generos, ativo, bio";
type Linha = Omit<NpcPerfil, "gosto_generos" | "ativo"> & { gosto_generos: string; ativo: number };

export async function listarNpcs(): Promise<NpcPerfil[]> {
  const r = await (await banco()).prepare(`SELECT ${COLUNAS} FROM npc_perfil ORDER BY nome`).all<Linha>();
  return (r.results ?? []).map((p) => ({ ...p, gosto_generos: generos(p.gosto_generos), ativo: p.ativo === 1 }));
}

// ------------------------------------------------------------ nomes que um NPC não pode usar

const chaveNome = (t: string) => normalizeComparison(t).replace(/[@\s]+/g, "");

/** O que já está tomado: jogadores e perfis de artista (a fonte que o job usa) e o próprio elenco. */
async function nomesTomados(d: Awaited<ReturnType<typeof banco>>) {
  const social = await lerNomesDoSocial(d);
  const arrobas = (await d.prepare("SELECT handle AS nome FROM social_perfil WHERE handle <> ''").all<{ nome: string }>()).results ?? [];
  const elenco = (await d.prepare("SELECT id, nome, handle FROM npc_perfil").all<{ id: string; nome: string; handle: string }>()).results ?? [];
  return {
    jogadores: new Set(social.filter((l) => !l.perfil).map((l) => chaveNome(l.nome))),
    perfis: new Set([...social.filter((l) => l.perfil), ...arrobas].map((l) => chaveNome(l.nome))),
    elenco,
  };
}
type Tomados = Awaited<ReturnType<typeof nomesTomados>>;

/** Motivo da recusa de um nome ou @, ou null. `id` = o NPC que está sendo editado. */
function recusa(campo: "nome" | "handle", valor: string, t: Tomados, id = ""): string | null {
  const k = chaveNome(valor);
  const oQue = campo === "nome" ? "Esse nome" : "Esse @";
  if (t.jogadores.has(k)) return `${oQue} é de um jogador.`;
  if (t.perfis.has(k)) return `${oQue} é de um perfil de artista.`;
  if (t.elenco.some((p) => p.id !== id && chaveNome(p[campo]) === k)) return `${oQue} já é de outro NPC.`;
  return null;
}

// ------------------------------------------------------------ salvar um NPC (criar ou editar)

const CAMPOS_NPC = ["id", "nome", "handle", "foto_url", "estilo", "escrita", "humor", "verbosidade", "atividade", "gosto_generos", "ativo", "bio"];

function texto(v: unknown, rotulo: string, max: number, obrigatorio = false): string {
  if (typeof v !== "string") throw new ErroAdminNpc(`${rotulo}: texto inválido.`);
  const t = v.replace(/\s+/g, " ").trim();
  if (t.length > max) throw new ErroAdminNpc(`${rotulo}: no máximo ${max} caracteres.`);
  if (obrigatorio && !t) throw new ErroAdminNpc(`${rotulo}: preencha o campo.`);
  if (temPalavraProibida(t)) throw new ErroAdminNpc(`${rotulo}: tem palavra proibida.`);
  return t;
}

function numero(v: unknown, rotulo: string, min: number, max: number, inteiro = true): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max || (inteiro && !Number.isInteger(v)))
    throw new ErroAdminNpc(`${rotulo}: use um número de ${min} a ${max}.`);
  return v;
}

const arroba = (t: string) => `@${t.toLowerCase().replace(/^@+/, "")}`;
const HANDLE = /^@[a-z0-9._]{2,29}$/;

function lerNpc(o: unknown): NpcPerfil {
  if (!o || typeof o !== "object" || Array.isArray(o)) throw new ErroAdminNpc("NPC inválido.");
  const c = o as Record<string, unknown>;
  const estranho = Object.keys(c).find((k) => !CAMPOS_NPC.includes(k));
  if (estranho) throw new ErroAdminNpc(`Campo desconhecido: ${estranho.slice(0, 40)}.`);
  const handle = arroba(texto(c.handle, "@", 31, true));
  if (!HANDLE.test(handle)) throw new ErroAdminNpc("@: use de 2 a 29 letras sem acento, números, ponto ou _.");
  const foto = c.foto_url === undefined ? "" : String(c.foto_url).trim();
  if (foto && (!/^https:\/\/\S+$/.test(foto) || foto.length > 500)) throw new ErroAdminNpc("Foto: use um endereço https.");
  if (!Array.isArray(c.gosto_generos) || c.gosto_generos.length > 8) throw new ErroAdminNpc("Gêneros: no máximo 8.");
  if (typeof c.ativo !== "boolean") throw new ErroAdminNpc("Ativo: inválido.");
  return {
    id: typeof c.id === "string" ? c.id : "",
    nome: texto(c.nome, "Nome", 60, true),
    handle,
    foto_url: foto,
    estilo: texto(c.estilo, "Estilo", 200),
    escrita: numero(c.escrita, "Escrita", 1, 5) as NpcPerfil["escrita"],
    humor: texto(c.humor, "Humor", 30),
    verbosidade: numero(c.verbosidade, "Tamanho do comentário", 1, 3) as NpcPerfil["verbosidade"],
    atividade: numero(c.atividade, "Atividade", 0.2, 1, false),
    gosto_generos: c.gosto_generos.map((g) => texto(g, "Gênero", 30)).filter(Boolean),
    ativo: c.ativo,
    bio: texto(c.bio, "Bio", 300),
  };
}

const novoId = () => `npc_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;

type Db = Awaited<ReturnType<typeof banco>>;
const gravar = (d: Db, p: NpcPerfil) =>
  d
    .prepare(
      `INSERT INTO npc_perfil (${COLUNAS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET nome = excluded.nome, handle = excluded.handle, foto_url = excluded.foto_url,
         estilo = excluded.estilo, escrita = excluded.escrita, humor = excluded.humor, verbosidade = excluded.verbosidade,
         atividade = excluded.atividade, gosto_generos = excluded.gosto_generos, ativo = excluded.ativo, bio = excluded.bio`,
    )
    .bind(p.id, p.nome, p.handle, p.foto_url, p.estilo, p.escrita, p.humor, p.verbosidade, p.atividade, JSON.stringify(p.gosto_generos), p.ativo ? 1 : 0, p.bio);

/** Ligar ou desligar um NPC muda o que a lista mostra: a agenda do card dos posts dele vai junto. */
const agendaDoNpc = (d: Db, id: string) => gravarAgendaNpc(d, "n.post_id IN (SELECT post_id FROM social_comentario_npc WHERE npc_id = ?)", id);

/** Cria (sem `id`) ou edita um NPC. Nome e @ só são conferidos quando mudam. */
export async function salvarNpc(o: unknown): Promise<string> {
  const npc = lerNpc(o);
  const d = await banco();
  const tomados = await nomesTomados(d);
  const antes = npc.id ? tomados.elenco.find((p) => p.id === npc.id) : undefined;
  if (npc.id && !antes) throw new ErroAdminNpc("NPC não encontrado.", 404);
  for (const campo of ["nome", "handle"] as const) {
    if (antes && chaveNome(antes[campo]) === chaveNome(npc[campo])) continue;
    const motivo = recusa(campo, npc[campo], tomados, npc.id);
    if (motivo) throw new ErroAdminNpc(motivo);
  }
  const id = npc.id || novoId();
  await executarLote(d, [gravar(d, { ...npc, id }), agendaDoNpc(d, id)]);
  await invalidarElenco();
  return id;
}

export async function ativarNpc(id: unknown, ativo: unknown): Promise<void> {
  if (typeof id !== "string" || typeof ativo !== "boolean") throw new ErroAdminNpc("Pedido inválido.");
  const d = await banco();
  const [r] = await executarLote(d, [d.prepare("UPDATE npc_perfil SET ativo = ? WHERE id = ?").bind(ativo ? 1 : 0, id), agendaDoNpc(d, id)]);
  if (!(r as { meta?: { changes?: number } }).meta?.changes) throw new ErroAdminNpc("NPC não encontrado.", 404);
  await invalidarElenco();
}

/** O passo depois de revisar o lote: liga o elenco inteiro de uma vez. */
export async function ativarTodosNpcs(): Promise<{ ativados: number }> {
  const d = await banco();
  const [r] = await executarLote(d, [d.prepare("UPDATE npc_perfil SET ativo = 1 WHERE ativo = 0"), gravarAgendaNpc(d, "1")]);
  await invalidarElenco();
  return { ativados: (r as { meta?: { changes?: number } }).meta?.changes ?? 0 };
}

// ------------------------------------------------------------ carga do elenco do projeto (spec de 22/12)

/**
 * Grava o elenco fixo (`ELENCO`) em `npc_perfil` e o mapa de torcidas em `npc_relacao`. O mapa vem pronto de
 * `mapa-torcidas.json` (gerado por scripts/npc-mapa-torcidas.ts): montá-lo aqui passaria do limite de CPU.
 * Pode rodar de novo e só acrescenta o que falta: NPC que já existe fica como está (edições do admin e o
 * `ativo`), o novo nasce inativo; par NPC-artista que já existe fica como está e nada é apagado. Artista fora
 * do arquivo ganha torcida no job, no primeiro post. Duas consultas.
 */
export async function carregarElenco(agoraMs: number): Promise<{ npcs: number; relacoes: number }> {
  const d = await banco();
  const relacoes = MAPA_TORCIDAS;
  const npcs = ELENCO.map((p) => [
    p.id,
    p.nome,
    arroba(p.handle),
    p.foto,
    p.estilo,
    p.escrita,
    humorDoNpc(p),
    p.verbosidade,
    p.atividade,
    JSON.stringify(p.gosto_generos),
    p.bio,
  ]);
  await executarLote(d, [
    // `WHERE true`: o SQLite exige um WHERE para aceitar ON CONFLICT depois de um SELECT.
    d
      .prepare(
        `INSERT INTO npc_perfil (${COLUNAS})
         SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), json_extract(value, '$[3]'),
                json_extract(value, '$[4]'), json_extract(value, '$[5]'), json_extract(value, '$[6]'), json_extract(value, '$[7]'),
                json_extract(value, '$[8]'), json_extract(value, '$[9]'), 0, json_extract(value, '$[10]')
           FROM json_each(?) WHERE true
         ON CONFLICT(id) DO NOTHING`,
      )
      .bind(JSON.stringify(npcs)),
    inserirRelacoes(d, relacoes, agoraMs, false),
  ]);
  await invalidarElenco();
  return { npcs: ELENCO.length, relacoes: relacoes.length };
}

// ------------------------------------------------------------ lote pela IA (spec §5.1)

const REGIOES = ["Recife", "Salvador", "Fortaleza", "Belém", "Manaus", "Goiânia", "Belo Horizonte", "Rio de Janeiro", "São Paulo", "Curitiba", "Porto Alegre", "interior de Minas"];
const HUMORES = ["engraçado", "irônico", "sério", "dramático", "fofo", "ácido"];
const NIVEL_ESCRITA = ["muitos erros e abreviações", "informal, com alguns erros", "informal e correta", "correta e cuidada", "muito bem escrita"];

interface Vaga {
  idade: number;
  regiao: string;
  escrita: NpcPerfil["escrita"];
  humor: string;
  verbosidade: NpcPerfil["verbosidade"];
  atividade: number;
}

/** A distribuição é decidida aqui e vai explícita no pedido: 5 de cada nível de escrita por lote. */
function vagasDoLote(rnd: () => number): Vaga[] {
  const desvio = Math.floor(rnd() * 60);
  return Array.from({ length: NPCS_POR_LOTE }, (_, i) => ({
    idade: 16 + Math.floor(rnd() * 30),
    regiao: REGIOES[(i + desvio) % REGIOES.length]!,
    escrita: ((i % 5) + 1) as Vaga["escrita"],
    humor: HUMORES[(i + desvio) % HUMORES.length]!,
    verbosidade: ((Math.floor((i + desvio) / 5) % 3) + 1) as Vaga["verbosidade"],
    atividade: Math.round((0.2 + rnd() * 0.8) * 100) / 100,
  }));
}

function promptDoLote(vagas: Vaga[]): string {
  return [
    "Crie pessoas inventadas, fãs de música do Brasil, para comentar numa rede social de um jogo de artistas fictícios. Use nomes brasileiros variados, nunca de pessoas famosas, e evite os nomes mais comuns.",
    "Cada linha abaixo é o perfil pedido; devolva uma pessoa para cada número.",
    ...vagas.map(
      (v, i) => `${i + 1}) ${v.idade} anos, ${v.regiao}, escrita ${v.escrita} (${NIVEL_ESCRITA[v.escrita - 1]}), humor ${v.humor}, comentário ${["curto", "médio", "longo"][v.verbosidade - 1]}`,
    ),
    "O estilo é uma linha que descreve como a pessoa escreve (caixa, gíria da região, emojis, mania). A bio é curta, na voz dela.",
    "Responda só nas linhas abaixo, uma por pessoa, sem mais nada, sem usar | dentro dos campos:",
    "<número>|<nome e sobrenome>|<@usuario>|<estilo>|<gêneros que ouve, separados por vírgula>|<bio>",
  ].join("\n");
}

/** Um pedido à IA. Lança com a mensagem que o admin lê (sem orçamento ou sem resposta). */
async function pedirPerfis(vagas: Vaga[]): Promise<string> {
  if ((await reservarChamada(new Date().toISOString().slice(0, 10))) === "esgotado")
    throw new ErroAdminNpc("O limite de chamadas de IA de hoje acabou.", 429);
  try {
    return (await gerarTexto(promptDoLote(vagas), { maxTokens: 4000 })).texto;
  } catch (err) {
    console.error("[npc] Falha ao gerar o lote:", err instanceof Error ? err.message : err);
    throw new ErroAdminNpc("A IA não respondeu. Tente de novo daqui a pouco.", 503);
  }
}

export async function gerarLoteNpcs(rnd: () => number = Math.random): Promise<{ criados: number; rejeitados: number }> {
  const d = await banco();
  const todas = vagasDoLote(rnd);
  const pedacos: { vagas: Vaga[]; resposta: string }[] = [];
  for (let i = 0; i < todas.length; i += NPCS_POR_CHAMADA) {
    const vagas = todas.slice(i, i + NPCS_POR_CHAMADA);
    try {
      pedacos.push({ vagas, resposta: await pedirPerfis(vagas) });
    } catch (err) {
      if (!pedacos.length) throw err;
      break; // o que já veio é aproveitado
    }
  }

  const tomados = await nomesTomados(d);
  const novos: NpcPerfil[] = [];
  let rejeitados = 0;
  for (const { vagas, resposta } of pedacos) {
    const usadas = new Set<number>();
    for (const crua of resposta.split("\n")) {
      const partes = crua.trim().split("|");
      if (partes.length < 6 || !/^\d+$/.test(partes[0]!.trim())) continue;
      const n = Number(partes[0]);
      const vaga = vagas[n - 1];
      if (!vaga || usadas.has(n)) {
        rejeitados++;
        continue;
      }
      try {
        const npc = lerNpc({
          nome: partes[1],
          handle: partes[2]!.trim(),
          estilo: partes[3]!.trim().slice(0, 200),
          gosto_generos: partes[4]!.split(",").map((g) => g.trim().slice(0, 30)).filter(Boolean).slice(0, 8),
          bio: partes.slice(5).join(" ").trim().slice(0, 300),
          escrita: vaga.escrita,
          humor: vaga.humor,
          verbosidade: vaga.verbosidade,
          atividade: vaga.atividade,
          ativo: false, // o admin revisa antes de ir ao ar
        });
        if (recusa("nome", npc.nome, tomados) || recusa("handle", npc.handle, tomados)) {
          rejeitados++;
          continue;
        }
        usadas.add(n);
        const id = novoId();
        tomados.elenco.push({ id, nome: npc.nome, handle: npc.handle });
        novos.push({ ...npc, id });
      } catch {
        rejeitados++;
      }
    }
  }
  if (novos.length) {
    await d.batch(novos.map((p) => gravar(d, p)));
    await invalidarElenco();
  }
  return { criados: novos.length, rejeitados };
}

// ------------------------------------------------------------ fila e denúncias

export interface ItemDaFila {
  id: string;
  tipo: string;
  ref: string;
  status: string;
  tentativas: number;
  criado_em_ms: number;
}

export async function resumoDaFila(agoraMs = Date.now()) {
  const d = await banco();
  const contagem = (await d.prepare("SELECT status, COUNT(*) AS n FROM ia_fila GROUP BY status").all<{ status: string; n: number }>()).results ?? [];
  const itens =
    (
      await d
        .prepare(
          `SELECT id, tipo, ref, status, tentativas, criado_em_ms FROM ia_fila
            WHERE status IN ('pendente', 'processando', 'falhou', 'expirado')
            ORDER BY status IN ('falhou') DESC, criado_em_ms DESC LIMIT 40`,
        )
        .all<ItemDaFila>()
    ).results ?? [];
  return {
    contagem: Object.fromEntries(contagem.map((c) => [c.status, c.n])),
    itens,
    chamadasHoje: await chamadasDoDia(new Date(agoraMs).toISOString().slice(0, 10)),
    chamadasDiaMax: (await lerConfigNpc()).chamadasDiaMax,
  };
}

/** Só o que falhou ou expirou volta. A data é renovada, senão o cron expiraria o item na hora. */
export async function reprocessarItem(id: unknown, agoraMs = Date.now()): Promise<void> {
  if (typeof id !== "string" || !id) throw new ErroAdminNpc("Pedido inválido.");
  const r = await (await banco())
    .prepare(
      `UPDATE ia_fila SET status = 'pendente', tentativas = 0, processando_em_ms = 0, criado_em_ms = ?
        WHERE id = ? AND status IN ('falhou', 'expirado')`,
    )
    .bind(agoraMs, id)
    .run();
  if (!(r as { meta?: { changes?: number } }).meta?.changes) throw new ErroAdminNpc("Item não encontrado.", 404);
}

const DIA_MS = 86_400_000;

export type MemoriaNpc = { artista: string; lembrancas: string[]; atualizadoEmMs: number };

const lerLembrancas = (cru: string): string[] => {
  try {
    const v: unknown = JSON.parse(cru);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};

/** O que o NPC guarda de cada artista (folha do NPC no admin), o mais recente primeiro. */
export async function memoriasDoNpc(id: unknown): Promise<MemoriaNpc[]> {
  if (typeof id !== "string" || !id) throw new ErroAdminNpc("NPC inválido.", 400);
  const d = await banco();
  const r = await d
    .prepare("SELECT artista, memoria, atualizado_em_ms FROM npc_memoria WHERE npc_id = ? ORDER BY atualizado_em_ms DESC LIMIT 100")
    .bind(id)
    .all<{ artista: string; memoria: string; atualizado_em_ms: number }>();
  return (r.results ?? []).map((m) => ({ artista: m.artista, lembrancas: lerLembrancas(m.memoria), atualizadoEmMs: m.atualizado_em_ms }));
}

/** Apaga a memória do NPC sobre um artista (o admin achou que não faz sentido). */
export async function apagarMemoriaNpc(id: unknown, artista: unknown): Promise<void> {
  if (typeof id !== "string" || !id || typeof artista !== "string" || !artista) throw new ErroAdminNpc("Pedido inválido.", 400);
  const d = await banco();
  await d.prepare("DELETE FROM npc_memoria WHERE npc_id = ? AND artista = ?").bind(id, artista).run();
}

/**
 * Arquivo .md da revisão semanal: atualiza o histórico com o que já foi liberado (1 comando) e lê o período.
 * \`de\` é "AAAA-MM-DD" (início, 00h UTC); sem ele, os últimos 7 dias. O período vai até 7 dias depois do início.
 */
export async function historicoNpcDaSemana(de: unknown, agoraMs = Date.now()): Promise<{ nome: string; arquivo: string; total: number }> {
  if (de !== undefined && (typeof de !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(de) || Number.isNaN(Date.parse(de)))) {
    throw new ErroAdminNpc("Data inválida. Use AAAA-MM-DD.", 400);
  }
  const deMs = typeof de === "string" ? Date.parse(de) : agoraMs - 7 * DIA_MS;
  const ateMs = Math.min(deMs + 7 * DIA_MS, agoraMs);
  const d = await banco();
  await copiarParaHistoricoNpc(d, "c.libera_em_ms <= ?", agoraMs).run();
  const r = await d
    .prepare("SELECT * FROM npc_historico WHERE data_ms >= ? AND data_ms < ? ORDER BY data_ms")
    .bind(deMs, ateMs)
    .all<LinhaHistoricoNpc>();
  const linhas = r.results ?? [];
  const mem = await d
    .prepare(
      `SELECT p.nome AS npc_nome, m.artista, m.memoria FROM npc_memoria m LEFT JOIN npc_perfil p ON p.id = m.npc_id
        WHERE m.atualizado_em_ms >= ? AND m.atualizado_em_ms < ? ORDER BY m.artista, p.nome LIMIT 300`,
    )
    .bind(deMs, ateMs)
    .all<{ npc_nome: string | null; artista: string; memoria: string }>();
  const memorias = (mem.results ?? []).map((m) => ({ npc: m.npc_nome ?? "?", artista: m.artista, lembrancas: lerLembrancas(m.memoria) }));
  const nome = `comentarios-npc-${new Date(deMs).toISOString().slice(0, 10)}.md`;
  return { nome, arquivo: montarRelatorioNpc(linhas, { deMs, ateMs }, memorias), total: linhas.length };
}

export async function listarDenuncias() {
  const r = await (await banco())
    .prepare(
      `SELECT c.id, c.npc_id AS npcId, c.texto, c.denuncias, c.oculto, COALESCE(p.nome, c.npc_id) AS nome
         FROM social_comentario_npc c LEFT JOIN npc_perfil p ON p.id = c.npc_id
        WHERE c.denuncias > 0 ORDER BY c.denuncias DESC LIMIT 50`,
    )
    .all<{ id: string; npcId: string; texto: string; denuncias: number; oculto: number; nome: string }>();
  return (r.results ?? []).map((c) => ({ ...c, oculto: c.oculto === 1 }));
}

// ------------------------------------------------------------ configuração viva (KV `ia-social-config`)

const inteiro = (min: number, max: number) => (v: unknown) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
const VALIDOS: Record<keyof ConfigNpc, (v: unknown) => boolean> = {
  ligado: (v) => typeof v === "boolean",
  curtidasLigado: (v) => typeof v === "boolean",
  chamadasDiaMax: inteiro(0, 10_000),
  postsPorRodada: inteiro(0, 20),
  probTreplica: (v) => typeof v === "number" && v >= 0 && v <= 1,
  modelo: (v) => typeof v === "string" && /^[a-zA-Z0-9._-]{1,80}$/.test(v),
  curvaTaxaCurtidas: (v) => curvaValida(v) !== null,
  curvaComentarios: (v) => curvaValida(v, MAX_COMENTARIOS_CURVA) !== null,
};
const conhecida = (k: string): k is keyof ConfigNpc => Object.hasOwn(VALIDOS, k);

/** Valida e junta ao que já está gravado (só o que foi mexido fica no KV; o resto segue o padrão). */
export async function gravarConfigNpc(patch: unknown): Promise<ConfigNpc> {
  const entradas = patch && typeof patch === "object" && !Array.isArray(patch) ? Object.entries(patch) : [];
  if (!entradas.length || !entradas.every(([k, v]) => conhecida(k) && VALIDOS[k](v))) throw new ErroAdminNpc("Configuração inválida.");
  const kv = (globalThis as Record<string, unknown>).__FLAGS_KV__ as
    | { get(k: string): Promise<string | null>; put?(k: string, v: string): Promise<void> }
    | undefined;
  if (!kv?.put) throw new ErroAdminNpc("Armazenamento indisponível.", 503);
  let atual: Record<string, unknown> = {};
  try {
    const o = JSON.parse((await kv.get(CHAVE_CONFIG)) ?? "{}");
    if (o && typeof o === "object" && !Array.isArray(o)) atual = Object.fromEntries(Object.entries(o).filter(([k]) => conhecida(k)));
  } catch {
    // gravado ilegível: recomeça só com o que veio agora
  }
  const novo: Record<string, unknown> = { ...atual, ...Object.fromEntries(entradas) };
  await kv.put(CHAVE_CONFIG, JSON.stringify(novo));
  // Curtidas automáticas acabaram de ser ligadas: os posts antigos ganham as deles. A config já está salva.
  if (atual.curtidasLigado !== true && novo.curtidasLigado === true)
    await aplicarCurtidasRetroativas(Date.now()).catch((err) => console.warn("[gravarConfigNpc] Curtidas retroativas falharam:", err));
  return lerConfigNpc();
}
