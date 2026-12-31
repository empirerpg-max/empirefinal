import type { ModoNpc } from "../../../src/lib/social/npc/engajamento";
import { postTemConteudo } from "../services/socialValidacao";
import {
  googleSheetsService,
  normalizeText,
  normalizeComparison,
  normalizeHeader,
  dedupeHeaders,
  ensureSheetTab,
} from "../services/googleSheetsService";
import { somarPrestigio } from "../services/prestigioService";
import { donoDaRequisicao } from "../services/donoDaRequisicao";
import { MENSAGEM_MANUTENCAO } from "../services/porteiroD1";
import {
  celulasDoPost,
  comentarNoD1,
  curtirNoD1,
  repostar as repostarNoD1,
  seguir as seguirNoD1,
  deixarDeSeguir as deixarDeSeguirNoD1,
  jaSegue,
  listarSeguidos,
  perfilParaAgir,
  ehPerfilDeMidia,
  daLinhaDaNews,
  editarBannerNoD1,
  excluirBannerNoD1,
  gravarBannerNoD1,
  lerBannerCruDoD1,
  lerBannersDoD1,
  daLinhaDoPost,
  destinoDaEscrita,
  editarComentarioNoD1,
  editarNewsNoD1,
  editarPostNoD1,
  excluirNewsNoD1,
  excluirPostNoD1,
  gravarNewsNoD1,
  gravarPostNoD1,
  postEstaTrancado,
  lerComentarioPorLinhaDoD1,
  lerNewsCruaDoD1,
  lerPostCruDoD1,
  proximaLinhaSocial,
  salvarPerfilNoD1,
  storiesExpiradosNoD1,
  parseNumeroBR,
  parseAnalytics,
  parseMaterial,
  parseExtraMedia,
  parseAudio,
  leituraSocialNoD1,
  lerPostsDoD1,
  lerComentariosDoD1,
  lerPerfisDoD1,
  lerPerfilDoD1,
  listarCurtidasDoPerfil,
  listarRespostasDoPerfil,
  lerNewsDoD1,
  tabelaSocialVazia,
  type PostMaterial,
  type PostAudio,
  type AnalyticsJson,
  type PostSocialApi,
} from "../services/socialDbService";
import { lerConfigNpc, registrarNpcDoPost, lerComentarioNpc, ehDonoDoArtista, ocultarComentarioNpc, denunciarComentarioNpc, curtirComentarioNpc, enfileirarTreplica, type ComentarioNpcComDono } from "../services/socialNpcDb";

// Os tipos e leitores das colunas JSON moraram aqui; agora vêm do serviço (um mapa por informação).
export type { PostMaterial, PostAudio };
import { ADMIN_TG_ID, requestProvesAdmin, verifySessionToken, extractBearerToken } from "../services/sessionService";
import { DRIVE_FOLDERS, trashDriveFileIfInFolders } from "../services/googleDriveService";
import { registrarNotificacao } from "./notificacoesController";

type WaitUntilCtx = { waitUntil: (promise: Promise<unknown>) => void };

/**
 * Notifica o dono do post (coluna I — telegram_id) de uma curtida ou
 * comentário. Roda em segundo plano (ctx.waitUntil) quando dá, pra gravar
 * no sininho + mandar o push sem atrasar a resposta da curtida/comentário.
 * registrarNotificacao já ignora ação do próprio dono e nunca lança.
 */
function notificarDonoDoPost(
  ctx: WaitUntilCtx | undefined,
  params: {
    evento: "curtida_social" | "comentario_social" | "repost_social";
    postRow: string[] | undefined;
    postId: string;
    autorId: string;
    autorNome: string;
    comentario?: string;
  },
): Promise<void> {
  const ownerId = normalizeText(params.postRow?.[8] || "");
  if (!params.postRow || !ownerId || !params.autorId) return Promise.resolve();
  const textoPost = normalizeText(params.postRow[4] || "");
  const tarefa = registrarNotificacao({
    evento: params.evento,
    ownerId,
    autorId: params.autorId,
    autorNome: params.autorNome || "Alguém",
    tipoMedia: "social",
    tituloMedia: textoPost,
    topicId: params.postId,
    comentario: params.comentario || "",
  }).then(() => undefined, (err) => console.warn("[Social] Erro ao notificar dono do post:", err));
  if (ctx) {
    ctx.waitUntil(tarefa);
    return Promise.resolve();
  }
  return tarefa;
}

/**
 * requestProvesAdmin (sessionService) só libera pro ADMIN_TG_ID hardcoded —
 * um telegram_id específico. Mas o admin "de verdade" do banner (quem loga
 * com usuário/senha normal, sem ser dono daquele telegram_id) é identificado
 * pela coluna tipo_de_perfil = "Admin" na aba Usuários. Essa função aceita
 * os dois casos.
 */
async function requestProvesBannerAdmin(request: Request): Promise<boolean> {
  if (await requestProvesAdmin(request)) return true;

  const token = extractBearerToken(request);
  const payload = await verifySessionToken(token);
  if (!payload?.usuario) return false;

  const rawRows = await googleSheetsService.usuarios.readValues("Usuários").catch(() => []);
  if (!rawRows || rawRows.length < 2) return false;
  const headers = dedupeHeaders("Usuários", rawRows[0].map((h, i) => normalizeHeader(h) || `coluna_${i + 1}`));
  const usuarioIdx = headers.indexOf("usuario");
  const tipoIdx = headers.indexOf("tipo_de_perfil");
  if (usuarioIdx === -1 || tipoIdx === -1) return false;

  const match = rawRows
    .slice(1)
    .find((row) => normalizeComparison(row[usuarioIdx] || "") === normalizeComparison(payload.usuario));

  return normalizeComparison(match?.[tipoIdx] || "") === normalizeComparison("Admin");
}

// Dados sociais (posts, perfis, comentários e news) vivem na planilha
// "usuarios" (a mesma de Usuários/ARTISTAS), em abas próprias: SOCIAL_POSTS,
// SOCIAL_PERFIS, SOCIAL_COMMENTS, SOCIAL_NEWS. Layout de colunas confirmado
// ao vivo (não normalizamos os headers aqui — a aba SOCIAL_POSTS tem
// cabeçalhos numerados tipo "1. ID", então indexamos por posição, que é
// robusto pros dois casos):
//
// SOCIAL_POSTS:   A id | B tipo | C subtipo | D autor | E texto | F media_url | G analytics(json) | H data | I telegram_id | J media_tipo ("imagem"/"video", coluna nova — linhas antigas ficam vazias e continuam tratadas como imagem) | K material_json (coluna nova — música/álbum do catálogo anexado ao post, ver tipo PostMaterial; vazia quando o post não compartilha material nenhum) | L extra_media_json (coluna nova — array de URLs extras, carrossel de até 10 fotos no feed do Instagram; media_url/F guarda sempre a primeira) | M audio_json (coluna nova — trecho de música tocando por cima da publicação, ver tipo PostAudio)
// SOCIAL_PERFIS:  A artista | B rede | C handle | D bio | E avatar_url | F telegram_id | G seguidores | H seguindo
// SOCIAL_COMMENTS:A postid | B autor | C texto | D data | E telegram_id
// SOCIAL_NEWS:    A id | B titulo | C conteudo | D imagem | E autor | F data | G telegram_id | H origem_tipo ("tour" quando a notícia veio de uma ação de turnê, vazio quando é matéria normal) | I origem_id (id_unico da turnê) | J origem_show (número do show)
// SOCIAL_BANNERS: A id | B imagem_url | C link_destino | D ativo ("1"/"") | E ordem (número, menor primeiro) | F data_criacao | G telegram_id (quem cadastrou) | H legenda (texto curto exibido fora da imagem, opcional)

const SHEETS = {
  posts: "SOCIAL_POSTS",
  perfis: "SOCIAL_PERFIS",
  comments: "SOCIAL_COMMENTS",
  news: "SOCIAL_NEWS",
  banners: "SOCIAL_BANNERS",
} as const;

function genId(prefix: string): string {
  const rand = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  return `${prefix}-${rand}`;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * Quem está agindo: SEMPRE o id da sessão (Bearer). O `tgId` do corpo só vale se for o da sessão
 * ou se a sessão for de admin ("Ver como"); sem sessão é 401. Antes, o `tgId` do corpo bastava —
 * qualquer um agia como qualquer jogador (fase 4, restrição 9).
 */
async function quemAge(request: Request, tgIdDoCorpo: unknown): Promise<{ tgId: string } | Response> {
  const dono = await donoDaRequisicao(request, typeof tgIdDoCorpo === "string" ? tgIdDoCorpo : null);
  if (dono.ok) return { tgId: dono.tgId };
  return jsonResponse(
    {
      ok: false,
      error: dono.status === 401 ? "Entre de novo para fazer isso." : "Você não pode agir como outra pessoa.",
    },
    dono.status,
  );
}

/** O que `notificarDonoDoPost` lê de uma linha de SOCIAL_POSTS (E = texto, I = dono), a partir do post do D1. */
function linhaDoPostParaNotificar(p: { texto: string; telegram_id: string }): string[] {
  const r: string[] = [];
  r[4] = p.texto;
  r[8] = p.telegram_id;
  return r;
}

async function readRows(sheet: string): Promise<string[][]> {
  const rows = await googleSheetsService.usuarios.readValues(sheet);
  return rows.slice(1).filter((row) => row.some((cell) => normalizeText(cell)));
}

// -------------------- POSTS --------------------

/** Os parâmetros que ligam a paginação: com qualquer um deles a resposta vira `{ itens, proximoCursor }`. */
const PARAMETROS_DE_PAGINA = ["limite", "cursor", "ordem", "autor", "rede", "subtipo", "id", "desde", "redes", "semSubtipo", "comMidia", "semPerfis"] as const;
const LIMITE_MAXIMO_POR_PAGINA = 100;

interface PedidoDePagina {
  limite: number; // 0 = sem limite (a lista inteira, só filtrada)
  cursor: string | null;
  ordem: "atividade" | "data";
  autor: string;
  rede: string;
  /** "Story" etc.: só os posts desse subtipo ('' = todos). */
  subtipo: string;
  /** Um post só, por id ('' = todos). */
  id: string;
  /** Só posts com data >= este instante em ms (0 = sem corte). */
  desde: number;
  /** Várias redes (Explorar); vazio = sem filtro de rede. Com `rede` também, valem as duas. */
  redes: string[];
  /** Exclui este subtipo (ex.: "Story"); '' = não exclui. */
  semSubtipo: string;
  /** Só posts com mídia. */
  comMidia: boolean;
  /** Não preenche handle/avatar (o cliente já tem os perfis). */
  semPerfis: boolean;
}

/** "1"/"true" ligam; qualquer outra coisa (ou ausência) deixa desligado. */
const ligado = (v: string | null) => v === "1" || v === "true";

/** `null` = o pedido não pede página (resposta é o array de sempre). `string` = parâmetro torto (400). */
function lerPedidoDePagina(request: Request | undefined): PedidoDePagina | string | null {
  if (!request) return null;
  const q = new URL(request.url).searchParams;
  if (!PARAMETROS_DE_PAGINA.some((k) => q.has(k))) return null;
  const cursor = q.get("cursor") || null;
  if (cursor && !/^\d+:\d+$/.test(cursor)) return "Cursor inválido.";
  const bruto = Number(q.get("limite"));
  const limite = q.has("limite") && Number.isFinite(bruto) && bruto >= 1 ? Math.min(Math.floor(bruto), LIMITE_MAXIMO_POR_PAGINA) : 0;
  return {
    limite,
    cursor,
    ordem: q.get("ordem") === "atividade" ? "atividade" : "data",
    autor: normalizeText(q.get("autor") || ""),
    rede: normalizeText(q.get("rede") || ""),
    subtipo: normalizeText(q.get("subtipo") || ""),
    id: normalizeText(q.get("id") || ""),
    desde: Number.isFinite(Number(q.get("desde"))) && Number(q.get("desde")) > 0 ? Math.floor(Number(q.get("desde"))) : 0,
    redes: (q.get("redes") || "").split(",").map((r) => normalizeText(r)).filter(Boolean),
    semSubtipo: normalizeText(q.get("semSubtipo") || ""),
    comMidia: ligado(q.get("comMidia")),
    semPerfis: ligado(q.get("semPerfis")),
  };
}

type PostDaPlanilha = { post: PostSocialApi; linha: number };

/** Os posts do jeito que a planilha os entrega hoje (mesmo mapeamento de sempre), com a linha de cada um. */
function montarPostsDaPlanilha(postsAba: string[][], perfisRows: string[][]): PostDaPlanilha[] {
  return postsAba
    .slice(1)
    .map((row, i) => ({ row, linha: i + 2 }))
    .filter(({ row }) => row.some((cell) => normalizeText(cell)))
    .map(({ row, linha }) => {
      const id = normalizeText(row[0]);
      const tipo = normalizeText(row[1]);
      const autor = normalizeText(row[3]);
      const perfil = perfisRows.find(
        (p) =>
          normalizeComparison(p[0]) === normalizeComparison(autor) && normalizeComparison(p[1]) === normalizeComparison(tipo),
      );
      return {
        linha,
        post: {
          id,
          tipo,
          subtipo: normalizeText(row[2]) || undefined,
          autor,
          handle: perfil ? normalizeText(perfil[2]) : undefined,
          avatar: perfil ? normalizeText(perfil[4]) : undefined,
          texto: normalizeText(row[4]),
          media_url: normalizeText(row[5]) || undefined,
          analytics: parseAnalytics(row[6]),
          data: normalizeText(row[7]),
          telegram_id: normalizeText(row[8]) || undefined,
          media_tipo: normalizeText(row[9]) || undefined,
          material: parseMaterial(row[10]),
          extra_media: parseExtraMedia(row[11]),
          audio: parseAudio(row[12]),
        },
      };
    })
    .filter((x) => x.post.id);
}

/**
 * Uma página dos posts da planilha, com as MESMAS regras do D1 (`lerPostsDoD1`): chave desc
 * (data; a planilha não tem repost, então a atividade é a data), desempate pela linha crescente
 * e cursor `"<ms>:<linha>"`. É o caminho de quando a leitura ainda não virou para o D1.
 */
function paginarPostsDaPlanilha(lista: PostDaPlanilha[], pedido: PedidoDePagina): { itens: PostSocialApi[]; proximoCursor: string | null } {
  const ms = (x: PostDaPlanilha) => {
    const t = Date.parse(x.post.data);
    return Number.isFinite(t) ? t : 0;
  };
  let l = lista;
  if (pedido.autor) l = l.filter((x) => normalizeComparison(x.post.autor) === normalizeComparison(pedido.autor));
  if (pedido.rede) l = l.filter((x) => x.post.tipo.toLowerCase() === pedido.rede.toLowerCase());
  if (pedido.redes.length) {
    const aceitas = pedido.redes.map((r) => r.toLowerCase());
    l = l.filter((x) => aceitas.includes(x.post.tipo.toLowerCase()));
  }
  if (pedido.subtipo) l = l.filter((x) => (x.post.subtipo ?? "").toLowerCase() === pedido.subtipo.toLowerCase());
  if (pedido.semSubtipo) l = l.filter((x) => (x.post.subtipo ?? "").toLowerCase() !== pedido.semSubtipo.toLowerCase());
  if (pedido.comMidia) l = l.filter((x) => (x.post.media_url ?? "").trim() !== "");
  if (pedido.id) l = l.filter((x) => x.post.id === pedido.id);
  if (pedido.desde) l = l.filter((x) => ms(x) >= pedido.desde);
  l = [...l].sort((a, b) => ms(b) - ms(a) || a.linha - b.linha);
  if (pedido.cursor) {
    const k = pedido.cursor.indexOf(":");
    const cMs = Number(pedido.cursor.slice(0, k));
    const cLinha = Number(pedido.cursor.slice(k + 1));
    l = l.filter((x) => ms(x) < cMs || (ms(x) === cMs && x.linha > cLinha));
  }
  let proximoCursor: string | null = null;
  if (pedido.limite && l.length > pedido.limite) {
    l = l.slice(0, pedido.limite);
    const u = l[l.length - 1];
    proximoCursor = `${ms(u)}:${u.linha}`;
  }
  const itens = l.map((x) => x.post);
  // semPerfis: mesma resposta do D1, sem handle/avatar (o cliente preenche com os perfis que já tem).
  return { itens: pedido.semPerfis ? itens.map((p) => ({ ...p, handle: undefined, avatar: undefined })) : itens, proximoCursor };
}

export async function getSocialPostsController(request?: Request): Promise<Response> {
  const pedido = lerPedidoDePagina(request);
  if (typeof pedido === "string") return jsonResponse({ error: pedido }, 400);
  // Fase 4: com a virada ligada, os posts saem do D1 (mesma resposta). D1 vazio ou com
  // erro cai na planilha, que continua sendo o código de sempre logo abaixo.
  if (await leituraSocialNoD1()) {
    try {
      const pagina = await lerPostsDoD1(pedido ?? {});
      if (pagina.itens.length || !(await tabelaSocialVazia("social_post"))) return jsonResponse(pedido ? pagina : pagina.itens);
    } catch (err) {
      console.warn("[getSocialPostsController] Falha ao ler do D1 (usando a planilha):", err);
    }
  }
  let postsAba: string[][];
  let perfisRows: string[][];
  try {
    const [p, perfis] = await Promise.all([
      googleSheetsService.usuarios.readValues(SHEETS.posts, "A:M"),
      googleSheetsService.usuarios.readValues(SHEETS.perfis, "A:H"),
    ]);
    postsAba = p;
    perfisRows = perfis.slice(1).filter((row) => row.some((cell) => normalizeText(cell)));
  } catch (err) {
    // Sem isso, uma falha de leitura (ex: pico de chamadas na API do Sheets)
    // vazava como exceção não tratada até o topo do Worker, e o frontend via
    // isso como "sem posts" em vez de um erro real pra tentar de novo.
    console.error("[getSocialPostsController] Erro:", err);
    return jsonResponse({ error: "Falha ao carregar publicações." }, 500);
  }

  const lista = montarPostsDaPlanilha(postsAba, perfisRows);
  if (pedido) return jsonResponse(paginarPostsDaPlanilha(lista, pedido));

  const posts = lista.map((x) => x.post);
  posts.sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());

  return jsonResponse(posts);
}

// Largura fixa de SOCIAL_POSTS: A id | B tipo | C subtipo | D autor |
// E texto | F media_url | G analytics | H data | I telegram_id |
// J media_tipo | K material | L extra_media | M audio.
const SOCIAL_POSTS_LARGURA_NOVOPOST = 13;

/**
 * Causa raiz definitiva do "colunas empurradas" (3º incidente, 2026-10-02):
 * appendRow (createSocialPostController) delegava pro endpoint `:append`
 * do Sheets a tarefa de ACHAR a próxima linha E a coluna de início — esse
 * endpoint "adivinha" onde a tabela começa olhando o bounding box de
 * células não-vazias dentro do range. Se UMA linha qualquer ficar com a
 * primeira célula preenchida fora da coluna A (por qualquer motivo —
 * corrida entre posts concorrentes, por exemplo), o endpoint passa a achar
 * que "a tabela" começa naquela coluna, e todo post seguinte é ancorado no
 * mesmo lugar errado — foi exatamente isso que aconteceu de novo nas
 * linhas 239/240 (post inteiro gravado a partir da coluna D, 3 colunas
 * deslocado, A:C ficou vazio).
 *
 * Travar o range em "A:M" (fix anterior) limitou até onde o desvio podia
 * "andar", mas não impede o desvio em si — o endpoint ainda escolhe a
 * coluna sozinho. A correção de verdade é parar de delegar essa decisão:
 * agora o backend lê a coluna A inteira, acha a primeira linha
 * REALMENTE vazia (checando A:M inteiro, não só A — uma linha órfã com
 * lixo em alguma coluna do meio não pode ser reaproveitada) e escreve com
 * updateValues num intervalo FIXO A{linha}:M{linha}, sem nenhuma adivinhação
 * de posição. Mesmo padrão já comprovado em REGISTRO (gravarLinhaRegistro)
 * e no leilão (postLeilaoLanceController): escreve, relê pra confirmar que
 * ninguém colidiu, tenta de novo se colidiu.
 */
async function acharProximaLinhaVaziaSocialPosts(): Promise<number> {
  const rows = await googleSheetsService.usuarios.readValues(SHEETS.posts, "A:M");
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i] || [];
    const vazia = !row.slice(0, SOCIAL_POSTS_LARGURA_NOVOPOST).some((c) => normalizeText(c));
    if (vazia) return i + 1;
  }
  return rows.length + 1;
}

async function gravarPostSocial(valores: (string | number)[]): Promise<number | null> {
  const MAX_TENTATIVAS = 3;
  for (let tentativa = 1; tentativa <= MAX_TENTATIVAS; tentativa++) {
    const linha = await acharProximaLinhaVaziaSocialPosts();
    await googleSheetsService.usuarios.updateValues(SHEETS.posts, `A${linha}:M${linha}`, [valores]);

    const confirmacao = await googleSheetsService.usuarios.readValues(SHEETS.posts, `A${linha}`);
    if (normalizeText(confirmacao?.[0]?.[0]) === normalizeText(String(valores[0]))) {
      return linha;
    }
    console.warn(
      `[Social] Colisão ao gravar post na linha ${linha} (tentativa ${tentativa}/${MAX_TENTATIVAS}) — tentando de novo.`,
    );
  }
  console.warn("[Social] Não foi possível gravar o post após retries — colisão persistente.");
  return null;
}

/** Só o que o compositor precisa saber: a funcionalidade está ligada? (curva e modelo ficam no servidor) */
export async function getNpcConfigPublicaController(): Promise<Response> {
  const { ligado } = await lerConfigNpc();
  return jsonResponse({ ligado });
}

/**
 * Decide o artista do NPC e grava a meta. Perfil de mídia (telegram_id "Todos") só participa com `npc_artista`
 * (o artista de quem a imprensa fala), e as curtidas saem dos seguidores do próprio perfil de mídia.
 */
async function registrarNpcDaCriacao(a: { postId: string; tipo: string; autor: string; npcModo?: string; npcArtista?: string }): Promise<void> {
  const modo: ModoNpc = a.npcModo === "fa" || a.npcModo === "fa_hater" || a.npcModo === "trancado" ? a.npcModo : "nenhum";
  const cfg = await lerConfigNpc(); // lida uma vez por post e repassada
  const querComentarios = cfg.ligado && (modo === "fa" || modo === "fa_hater");
  if (!querComentarios && !cfg.curtidasLigado) return; // nada a gravar: nenhuma leitura de perfil
  const perfil = await lerPerfilDoD1(a.autor, a.tipo);
  const midia = (perfil?.perfil.telegramId || "").trim().toLowerCase() === "todos";
  const artista = midia ? normalizeText(a.npcArtista).slice(0, 100) : a.autor;
  if (!artista) return;
  await registrarNpcDoPost({
    postId: a.postId,
    modo,
    artista,
    rede: a.tipo,
    agoraMs: Date.now(),
    cfg,
    seguidores: perfil?.contagens.seguidores ?? 0,
  });
}

/**
 * `confiarNoCorpo`: só para quem chama de DENTRO do servidor, sem sessão de jogador (a missão do
 * pre-save publica o post em nome do jogador). Pela rota HTTP é sempre falso: o dono é a sessão.
 */
export async function createSocialPostController(
  request: Request,
  opcoes: { confiarNoCorpo?: boolean } = {},
): Promise<Response> {
  const body = (await request.json().catch(() => ({}))) as {
    payload?: string;
    tgId?: string;
  };
  let tgId = body.tgId || "";
  if (!opcoes.confiarNoCorpo) {
    const quem = await quemAge(request, body.tgId);
    if (quem instanceof Response) return quem;
    tgId = quem.tgId;
  }
  const payload = JSON.parse(body.payload || "{}") as {
    tipo?: string;
    subtipo?: string;
    autor?: string;
    texto?: string;
    media_url?: string;
    media_tipo?: string;
    analytics?: AnalyticsJson;
    material?: PostMaterial;
    extra_media?: string[];
    audio?: PostAudio;
    npc_modo?: string;
    npc_artista?: string;
    npc_blackout?: boolean;
  };

  // Post de Twitter compartilhando material do catálogo não precisa de
  // legenda — o card do material já é o conteúdo (igual compartilhar um
  // link de música/álbum de verdade, a pessoa pode só soltar o link).
  // Legenda opcional quando há mídia (Story/Feed/TikTok) ou material.
  if (!payload.tipo || !payload.autor || !postTemConteudo(payload)) {
    return jsonResponse({ ok: false, error: "Dados incompletos para o post." }, 400);
  }

  const destino = await destinoDaEscrita();
  if (destino.recusa) return destino.recusa;

  // Postar numa rede exige ter perfil NELA (pedido do dono, 31/12/2026).
  //
  // O caso: apareceu um post do TED no TikTok sem @, porque ele só tem perfil
  // de Instagram. Perfil quem cria é o artista, então em vez de remendar a
  // leitura, o app pede o perfil ANTES de deixar postar e manda criar. O que
  // já foi postado fica como está — "o que passou, passou".
  //
  // A ORDEM importa, e custou um teste para aparecer: isto vem DEPOIS de
  // `destinoDaEscrita()`. Antes dele, quem postasse durante uma migração
  // (estado `carregando`/`pausado`) receberia "crie seu perfil" em vez de
  // "tente mais tarde" — conselho errado, porque o post não seria aceito de
  // jeito nenhum. Quem recusa por estar fora do ar fala primeiro.
  //
  // Duas ressalvas, e só duas:
  //  - `confiarNoCorpo` é o pre-save, que publica por este MESMO controller
  //    (preSaveController.ts). Sem isto, um anúncio de lançamento morreria
  //    calado por falta de um perfil — é a lição de "publicar pela fila é
  //    publicar", agora ao contrário: caminho único, regra nova acerta a
  //    automação junto.
  //  - O admin posta por qualquer um (legado, conserto).
  //  - Blackout (`npc_blackout`) é postar sob PSEUDÔNIMO de propósito: o
  //    jogador esconde o próprio artista atrás de um apelido que nunca teve
  //    perfil (ver SocialPostComposer e socialNpcDb, que já diz "autor sem
  //    perfil na rede (inclui o Blackout antigo, que usa pseudônimo)"). Barrar
  //    isso quebraria um recurso do jogo. Não é brecha: o portão existe para
  //    post ATRIBUÍDO a um artista, e um post de Blackout não é atribuído a
  //    ninguém — aparece como o apelido, sem @ de artista nenhum.
  //
  // NPC não precisa de ressalva: NPC não é jogador e já tem perfil, então
  // passa por aqui como qualquer outro. Se um dia não tiver, ser barrado é o
  // comportamento certo, não um bug.
  //
  // `perfilParaAgir` usa a MESMA normalização da leitura (artista_norm +
  // rede_norm, pelo índice, LIMIT 1 = uma linha). Comparação crua recusaria
  // quem TEM perfil escrito com caixa ou acento diferente, e trocar "post sem
  // @" por "jogador que não posta" seria pior que o buraco.
  if (!opcoes.confiarNoCorpo && !payload.npc_blackout && tgId.trim() !== ADMIN_TG_ID) {
    if (!(await perfilParaAgir(payload.autor, payload.tipo))) {
      return jsonResponse(
        {
          ok: false,
          error: `Crie o perfil de ${payload.autor} no ${payload.tipo} antes de postar nessa rede.`,
          precisaCriarPerfil: { artista: payload.autor, rede: payload.tipo },
        },
        409,
      );
    }
  }

  const id = genId("POST");
  const analytics = payload.analytics || { likes: 0, comments: 0, shares: 0 };
  const extraMedia = (payload.extra_media || []).filter(Boolean).slice(0, 9);

  // A auto-limpeza de linhas órfãs (limparLinhasOrfasSocialPosts) rodava
  // aqui, ANTES de cada post — tirado em 2026-09-16 depois de um evento ao
  // vivo (Grammys) estourar a cota de leitura da API do Sheets ("Read
  // requests per minute per user"): com muita gente postando ao mesmo
  // tempo, cada post disparava uma leitura extra da planilha inteira
  // (A:CZ) só pra limpeza, multiplicando a carga bem na hora de pico. A
  // limpeza continua 100% automática pelo cron (server.ts scheduled, a
  // cada 10 min) — só não roda mais em cima de cada publicação individual.

  // gravarPostSocial calcula a linha sozinho (sem depender do "adivinhador"
  // de coluna do endpoint :append do Sheets — ver comentário na função) e
  // confere com uma releitura que ninguém colidiu, tentando de novo se
  // colidiu. Nunca lança — devolve null só se as 3 tentativas colidirem.
  // Sem conferir esse retorno, o post podia "falhar" de verdade (linha
  // nunca gravada em SOCIAL_POSTS) e mesmo assim a resposta dizer
  // {ok:true}: quem publicou via com sucesso na hora (a UI já tinha
  // inserido o post localmente), mas ele nunca existiu de fato — sumia no
  // próximo recarregamento. Era exatamente isso que fazia um Story de
  // música "nunca ir ao ar" sem erro nenhum aparecer.
  const valores = [
    id,
    payload.tipo,
    payload.subtipo || "",
    payload.autor,
    payload.texto || "",
    payload.media_url || "",
    JSON.stringify(analytics),
    new Date().toISOString(),
    tgId,
    payload.media_url ? payload.media_tipo || "imagem" : "",
    payload.material ? JSON.stringify(payload.material) : "",
    extraMedia.length ? JSON.stringify(extraMedia) : "",
    payload.audio ? JSON.stringify(payload.audio) : "",
  ];

  if (destino.noD1) {
    // Com a leitura no D1: o post entra no D1 e na fila de cópia num batch só (sem ler a aba).
    try {
      const post = daLinhaDoPost(valores, await proximaLinhaSocial("SOCIAL_POSTS"));
      await gravarPostNoD1(post, { trancado: payload.npc_modo === "trancado" });
    } catch (err) {
      console.error("[createSocialPostController] Falha ao gravar no D1:", err);
      return jsonResponse({ ok: false, error: "Não foi possível salvar o post. Tenta de novo." }, 500);
    }
    // Curtidas/comentários de NPC (perfis inventados): falha aqui nunca derruba o post.
    // Story e Blackout ficam de fora: nenhuma curtida, comentário ou linha de NPC.
    if (payload.subtipo !== "Story" && !payload.npc_blackout)
      await registrarNpcDaCriacao({ postId: id, tipo: payload.tipo, autor: payload.autor, npcModo: payload.npc_modo, npcArtista: payload.npc_artista }).catch((err) =>
        console.error("[createSocialPostController] NPC não registrado:", err),
      );
    await somarPrestigio({ telegramId: tgId, usuario: payload.autor }, "post_social").catch(() => {});
    return jsonResponse({ ok: true, id });
  }

  const linhaGravada = await gravarPostSocial(valores);

  if (linhaGravada === null) {
    return jsonResponse(
      { ok: false, error: "Não foi possível salvar o post (falha ao gravar na planilha). Tenta de novo." },
      500,
    );
  }

  await somarPrestigio({ telegramId: tgId, usuario: payload.autor }, "post_social").catch(() => {});

  return jsonResponse({ ok: true, id });
}

export async function curtirSocialPostController(request: Request, ctx?: WaitUntilCtx): Promise<Response> {
  const body = (await request.json().catch(() => ({}))) as {
    postId?: string;
    tgId?: string;
    autor?: string;
  };
  const quem = await quemAge(request, body.tgId);
  if (quem instanceof Response) return quem;
  if (!body.postId) return jsonResponse({ ok: false, error: "postId obrigatório." }, 400);
  const tgId = normalizeText(quem.tgId);

  const destino = await destinoDaEscrita();
  if (destino.recusa) return destino.recusa;

  if (destino.noD1) {
    // Sem ler aba nenhuma: a chave primária de social_curtida (post + jogador) é a trava de 1 por
    // jogador por post, qualquer que seja o artista com que ele joga. O artista e a rede da curtida (aba Curtidas do
    // perfil) o serviço resolve: rede = a do post; artista = perfil do jogador da sessão achado pelo `autor` (o @).
    const r = await curtirNoD1({
      postId: body.postId,
      jogadorId: tgId,
      autor: normalizeText(body.autor || ""),
    });
    if (!r) return jsonResponse({ ok: false, error: "Post não encontrado." }, 404);
    if (!r.jaCurtiu) {
      await somarPrestigio({ telegramId: tgId }, "curtida").catch(() => {});
      await notificarDonoDoPost(ctx, {
        evento: "curtida_social",
        postRow: linhaDoPostParaNotificar(r.post),
        postId: body.postId,
        autorId: tgId,
        autorNome: normalizeText(body.autor || ""),
      });
    }
    return jsonResponse({ ok: true, likes: r.likes });
  }

  const rows = await googleSheetsService.usuarios.readValues(SHEETS.posts);
  const rowIndex = rows.findIndex((row, i) => i > 0 && normalizeText(row[0]) === body.postId);
  if (rowIndex === -1) return jsonResponse({ ok: false, error: "Post não encontrado." }, 404);

  const analytics = parseAnalytics(rows[rowIndex][6]);
  const likedBy = analytics.likedBy || [];
  // Sem nenhum controle de "quem já curtiu", o botão de curtir clicado
  // várias vezes somava curtida + prestígio sem limite nenhum — bastava
  // martelar o coração pra inflar prestígio de graça. Cada jogador só conta
  // 1x por post agora, guardado dentro do próprio JSON de analytics (sem
  // precisar de aba/coluna nova).
  const jaCurtiu = !!tgId && likedBy.includes(tgId);
  if (!jaCurtiu) {
    analytics.likes += 1;
    if (tgId) analytics.likedBy = [...likedBy, tgId];
  }

  await googleSheetsService.usuarios.updateValues(SHEETS.posts, `G${rowIndex + 1}`, [[JSON.stringify(analytics)]]);

  if (tgId && !jaCurtiu) {
    await somarPrestigio({ telegramId: tgId }, "curtida").catch(() => {});
    await notificarDonoDoPost(ctx, {
      evento: "curtida_social",
      postRow: rows[rowIndex],
      postId: body.postId,
      autorId: tgId,
      autorNome: normalizeText(body.autor || ""),
    });
  }

  return jsonResponse({ ok: true, likes: analytics.likes });
}

/**
 * Quem age: o artista do "Interagindo como", numa rede. O perfil precisa existir e ser de quem pede (ou
 * ser público: `Todos`); senão 403. O corpo não prova quem é, a sessão prova (`quemAge`).
 */
async function agenteDaAcao(
  request: Request,
  body: { tgId?: string; artista?: string; rede?: string },
): Promise<{ tgId: string; artista: string; rede: string; midia: boolean } | Response> {
  const quem = await quemAge(request, body.tgId);
  if (quem instanceof Response) return quem;
  if (!body.artista || !body.rede) return jsonResponse({ ok: false, error: "artista e rede obrigatórios." }, 400);
  const destino = await destinoDaEscrita();
  if (destino.recusa) return destino.recusa;
  if (!destino.noD1) return jsonResponse({ ok: false, error: "Esta ação só está disponível depois da virada do Social para o novo banco." }, 409);
  const tgId = normalizeText(quem.tgId);
  const perfil = await perfilParaAgir(body.artista, body.rede);
  if (!perfil) return jsonResponse({ ok: false, error: "Perfil não encontrado." }, 404);
  const midia = ehPerfilDeMidia({ ...perfil, handle: "", bio: "", avatar_url: "", seguidores_fixo: 0, seguindo_digitado: 0, linha: 0 });
  if (!midia && normalizeText(perfil.telegram_id) !== tgId) return jsonResponse({ ok: false, error: "Você não pode agir como esse perfil." }, 403);
  return { tgId, artista: perfil.artista, rede: perfil.rede, midia };
}

/**
 * POST /api/social/repostar  { postId, artista, rede }  →  { ok, reposts, repostou }
 * Tocar de novo desfaz. Prestígio (`repost`): no máximo 1 por jogador por post e só se a regra estiver na aba Prestígio
 * (entregue DESLIGADA, R9: sem a linha nada é somado).
 */
export async function repostarSocialPostController(request: Request, ctx?: WaitUntilCtx): Promise<Response> {
  const body = (await request.json().catch(() => ({}))) as { postId?: string; tgId?: string; artista?: string; rede?: string };
  if (!body.postId) return jsonResponse({ ok: false, error: "postId obrigatório." }, 400);
  const ag = await agenteDaAcao(request, body);
  if (ag instanceof Response) return ag;
  const r = await repostarNoD1({ postId: body.postId, artista: ag.artista, rede: ag.rede, jogadorId: ag.tgId });
  if (!r) return jsonResponse({ ok: false, error: "Post não encontrado." }, 404);
  if (r.novo) {
    if (r.primeiroDoJogador) await somarPrestigio({ telegramId: ag.tgId }, "repost").catch(() => {});
    await notificarDonoDoPost(ctx, {
      evento: "repost_social",
      postRow: linhaDoPostParaNotificar(r.post),
      postId: body.postId,
      autorId: ag.tgId,
      autorNome: ag.artista,
    });
  }
  return jsonResponse({ ok: true, reposts: r.reposts, repostou: r.repostou });
}

/**
 * GET /api/social/seguindo?artista=  →  { ok, seguindo: [{ rede, seguido }] }
 * Quem o artista segue (o botão "Seguindo" sobrevive ao recarregar). Pede sessão; lê só `social_segue` pela chave primária.
 */
export async function seguindoSocialController(request: Request): Promise<Response> {
  const quem = await quemAge(request, null);
  if (quem instanceof Response) return quem;
  const artista = new URL(request.url).searchParams.get("artista") || "";
  if (!artista) return jsonResponse({ ok: false, error: "artista obrigatório." }, 400);
  const destino = await destinoDaEscrita();
  if (destino.recusa) return destino.recusa;
  if (!destino.noD1) return jsonResponse({ ok: true, seguindo: [] });
  return jsonResponse({ ok: true, seguindo: await listarSeguidos(artista) });
}

/**
 * POST /api/social/seguir  { artista, rede, artistaSeguido, seguir? }  →  { ok, seguindo }
 * Sem `seguir` o gesto alterna. Perfil de mídia não segue ninguém (5.6.5): 400.
 */
export async function seguirSocialController(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => ({}))) as { tgId?: string; artista?: string; rede?: string; artistaSeguido?: string; seguir?: boolean };
  if (!body.artistaSeguido) return jsonResponse({ ok: false, error: "artistaSeguido obrigatório." }, 400);
  const ag = await agenteDaAcao(request, body);
  if (ag instanceof Response) return ag;
  if (ag.midia) return jsonResponse({ ok: false, error: "Perfil de mídia não segue ninguém." }, 400);
  const chave = {
    artista: normalizeComparison(ag.artista),
    rede: normalizeComparison(ag.rede),
    artistaSeguido: normalizeComparison(body.artistaSeguido),
  };
  if (chave.artista === chave.artistaSeguido) return jsonResponse({ ok: false, error: "Um perfil não segue a si mesmo." }, 400);
  const querSeguir = typeof body.seguir === "boolean" ? body.seguir : !(await jaSegue(chave));
  const r = querSeguir ? await seguirNoD1(chave) : await deixarDeSeguirNoD1(chave);
  return jsonResponse({ ok: true, seguindo: r.seguindo });
}

/**
 * GET /api/social/perfil?artista=&rede=&como=  →  { ok, perfil, seguindoDigitado, contagens: { posts, seguidores, seguindo }, segue }
 * A página de perfil única por artista (Task 13, spec 5.6.2). `como` é o artista do "Interagindo como": `segue` diz se ele
 * já segue este perfil nesta rede (sem `como`, false). Pede sessão. No D1 é uma leitura do perfil + uma contagem + uma
 * chave primária do seguir; antes da virada lê só a aba de perfis (faixa A:H) e não sabe contar posts (0).
 */
export async function getSocialPerfilController(request: Request): Promise<Response> {
  const quem = await quemAge(request, null);
  if (quem instanceof Response) return quem;
  const q = new URL(request.url).searchParams;
  const artista = normalizeText(q.get("artista") || "");
  const rede = normalizeText(q.get("rede") || "");
  const como = normalizeText(q.get("como") || "");
  if (!artista || !rede) return jsonResponse({ ok: false, error: "artista e rede obrigatórios." }, 400);
  if (await leituraSocialNoD1()) {
    const achado = await lerPerfilDoD1(artista, rede);
    if (!achado) return jsonResponse({ ok: false, error: "Perfil não encontrado." }, 404);
    const segue =
      !!como &&
      normalizeComparison(como) !== normalizeComparison(artista) &&
      (await jaSegue({ artista: normalizeComparison(como), rede: normalizeComparison(rede), artistaSeguido: normalizeComparison(artista) }));
    return jsonResponse({ ok: true, perfil: achado.perfil, seguindoDigitado: achado.seguindoDigitado, contagens: achado.contagens, segue });
  }
  const linhas = await googleSheetsService.usuarios.readValues(SHEETS.perfis, "A:H");
  const row = linhas.slice(1).find((r) => normalizeComparison(r[0]) === normalizeComparison(artista) && normalizeComparison(r[1]) === normalizeComparison(rede));
  if (!row) return jsonResponse({ ok: false, error: "Perfil não encontrado." }, 404);
  const avatarUrl = normalizeText(row[4]);
  const perfil = {
    artista: normalizeText(row[0]), rede: normalizeText(row[1]), handle: normalizeText(row[2]), bio: normalizeText(row[3]),
    avatar_url: avatarUrl, avatar: avatarUrl, foto: avatarUrl, telegramId: normalizeText(row[5]),
    seguidores: parseNumeroBR(row[6]), seguindo: parseNumeroBR(row[7]),
  };
  return jsonResponse({ ok: true, perfil, seguindoDigitado: perfil.seguindo, contagens: { posts: 0, seguidores: perfil.seguidores, seguindo: perfil.seguindo }, segue: false });
}

/**
 * GET /api/social/perfil/atividade?artista=&rede=&aba=Curtidas|Curtidos|Respostas
 *   →  { ok, posts }  (Curtidas/Curtidos)  ou  { ok, respostas }  (Respostas)
 * O que as abas "que hoje não funcionam" do perfil precisam do servidor (spec 5.6.2): curtidas do artista naquela rede e
 * comentários dele em posts do Twitter. As outras abas (Reels, Marcados, Mídia) saem dos posts já carregados. Antes da
 * virada (planilha) não há de onde tirar: lista vazia.
 */
export async function getSocialPerfilAtividadeController(request: Request): Promise<Response> {
  const quem = await quemAge(request, null);
  if (quem instanceof Response) return quem;
  const q = new URL(request.url).searchParams;
  const artista = normalizeText(q.get("artista") || "");
  const rede = normalizeText(q.get("rede") || "");
  const aba = q.get("aba") || "";
  if (!artista || !rede) return jsonResponse({ ok: false, error: "artista e rede obrigatórios." }, 400);
  if (!["Curtidas", "Curtidos", "Respostas"].includes(aba)) return jsonResponse({ ok: false, error: "aba inválida." }, 400);
  if (!(await leituraSocialNoD1())) return jsonResponse(aba === "Respostas" ? { ok: true, respostas: [] } : { ok: true, posts: [] });
  const achado = await lerPerfilDoD1(artista, rede);
  if (!achado) return jsonResponse({ ok: false, error: "Perfil não encontrado." }, 404);
  // O nome e a rede como estão gravados no perfil (é assim que `curtir` o grava: perfil do jogador na rede do post).
  if (aba === "Respostas") return jsonResponse({ ok: true, respostas: await listarRespostasDoPerfil(achado.perfil.artista, achado.perfil.handle) });
  return jsonResponse({ ok: true, posts: await listarCurtidasDoPerfil(achado.perfil.artista, achado.perfil.rede) });
}

/**
 * POST /api/social/posts/editar
 * Só quem publicou o post (coluna I — telegram_id) pode editar texto e/ou
 * mídia depois de publicado.
 */
export async function editSocialPostController(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => ({}))) as {
    postId?: string;
    texto?: string;
    media_url?: string;
    media_tipo?: string;
    tgId?: string;
    autor?: string;
  };
  const { postId, texto } = body;
  const media_url = body.media_url ?? "";

  // Editar: legenda pode ficar vazia se o post tem mídia.
  if (!postId || !body.tgId || !postTemConteudo({ texto, media_url })) {
    return jsonResponse({ ok: false, error: "Dados incompletos para editar o post." }, 400);
  }
  const quem = await quemAge(request, body.tgId);
  if (quem instanceof Response) return quem;
  const tgId = quem.tgId;

  const destino = await destinoDaEscrita();
  if (destino.recusa) return destino.recusa;

  const postD1 = destino.noD1 ? await lerPostCruDoD1(postId) : null;
  const rows = destino.noD1 ? [] : await googleSheetsService.usuarios.readValues(SHEETS.posts);
  const rowIndex = destino.noD1 ? 0 : rows.findIndex((row, i) => i > 0 && normalizeText(row[0]) === postId);
  if (destino.noD1 ? !postD1 : rowIndex === -1) return jsonResponse({ ok: false, error: "Post não encontrado." }, 404);

  const ownerId = destino.noD1 ? normalizeText(postD1!.telegram_id) : normalizeText(rows[rowIndex][8]);
  // Bypass de admin só vale se o token de sessão realmente prova que quem
  // está chamando autenticou como ADMIN_TG_ID — sem isso, qualquer cliente
  // que soubesse o ID hardcoded conseguia editar post de qualquer um.
  const claimsAdmin = tgId.trim() === ADMIN_TG_ID;
  const isAdmin = claimsAdmin && (await requestProvesAdmin(request));
  if (!ownerId || (ownerId !== tgId.trim() && !isAdmin)) {
    return jsonResponse({ ok: false, error: "Você só pode editar seus próprios posts." }, 403);
  }

  // autor (coluna D) é opcional — só quando o dono está trocando entre
  // Blackout Mode (nome fictício) e Normal Mode (nome real do artista) ou
  // ajustando o nome fictício depois de já ter publicado.
  const autorTrim = body.autor?.trim();

  if (destino.noD1) {
    await editarPostNoD1({
      postId,
      linha: postD1!.linha,
      autor: autorTrim || undefined,
      texto: (texto || "").trim(),
      media_url,
      media_tipo: media_url ? body.media_tipo || "imagem" : "",
    });
    return jsonResponse({ ok: true });
  }

  if (autorTrim) {
    await googleSheetsService.usuarios.updateValues(SHEETS.posts, `D${rowIndex + 1}:F${rowIndex + 1}`, [
      [autorTrim, (texto || "").trim(), media_url],
    ]);
  } else {
    await googleSheetsService.usuarios.updateValues(SHEETS.posts, `E${rowIndex + 1}:F${rowIndex + 1}`, [
      [(texto || "").trim(), media_url],
    ]);
  }

  // media_tipo (coluna J) — só reescreve quando o dono trocou a mídia (uma
  // coluna solta, fora do range contíguo D:F acima, por isso um update
  // separado em vez de tentar encaixar no mesmo range).
  await googleSheetsService.usuarios.updateValues(SHEETS.posts, `J${rowIndex + 1}`, [
    [media_url ? body.media_tipo || "imagem" : ""],
  ]);

  return jsonResponse({ ok: true });
}

const PRAZO_EXCLUSAO_MS = 24 * 60 * 60 * 1000;

/**
 * POST /api/social/deletar
 * Apaga um post (limpa a linha inteira, mesma lógica de "linha vazia =
 * ignorada" que já existe em readRows). Só o dono do post pode apagar, e só
 * até 24h depois de publicado — depois disso, fica registrado pra sempre
 * (mesma regra usada em outras redes sociais reais). Admin (810141686)
 * ignora as duas checagens, igual editSocialPostController já fazia.
 */
export async function deleteSocialPostController(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => ({}))) as { postId?: string; tgId?: string };
  const { postId } = body;

  if (!postId || !body.tgId) {
    return jsonResponse({ ok: false, error: "Dados incompletos para excluir o post." }, 400);
  }
  const quem = await quemAge(request, body.tgId);
  if (quem instanceof Response) return quem;
  const tgId = quem.tgId;

  const destino = await destinoDaEscrita();
  if (destino.recusa) return destino.recusa;

  const postD1 = destino.noD1 ? await lerPostCruDoD1(postId) : null;
  const rows = destino.noD1 ? [] : await googleSheetsService.usuarios.readValues(SHEETS.posts);
  const rowIndex = destino.noD1 ? 0 : rows.findIndex((row, i) => i > 0 && normalizeText(row[0]) === postId);
  if (destino.noD1 ? !postD1 : rowIndex === -1) return jsonResponse({ ok: false, error: "Post não encontrado." }, 404);

  const isAdmin = tgId.trim() === ADMIN_TG_ID && (await requestProvesAdmin(request));
  const ownerId = destino.noD1 ? normalizeText(postD1!.telegram_id) : normalizeText(rows[rowIndex][8]);
  if (!isAdmin && (!ownerId || ownerId !== tgId.trim())) {
    return jsonResponse({ ok: false, error: "Você só pode excluir seus próprios posts." }, 403);
  }

  if (!isAdmin) {
    const dataPost = new Date(normalizeText(destino.noD1 ? postD1!.data : rows[rowIndex][7])).getTime();
    if (Number.isFinite(dataPost) && Date.now() - dataPost > PRAZO_EXCLUSAO_MS) {
      return jsonResponse(
        { ok: false, error: "O prazo de 24h pra excluir esse post já passou." },
        403,
      );
    }
  }

  if (destino.noD1) {
    // Tira do D1 e enfileira `clear` de A:M — nunca apaga a linha (desloca todas as de baixo).
    await excluirPostNoD1(postId, postD1!.linha);
    return jsonResponse({ ok: true });
  }

  await googleSheetsService.usuarios.updateValues(SHEETS.posts, `A${rowIndex + 1}:M${rowIndex + 1}`, [
    ["", "", "", "", "", "", "", "", "", "", "", "", ""],
  ]);

  return jsonResponse({ ok: true });
}

const STORY_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Roda pelo cron (ver server.ts "scheduled") a cada execução — varre
 * SOCIAL_POSTS por Stories (tipo Instagram, subtipo Story) publicados há
 * mais de 24h e apaga de verdade: limpa a linha na planilha (mesmo padrão de
 * soft-delete usado no resto do arquivo) e apaga o arquivo de mídia
 * correspondente do Google Drive. Diferente do delete manual do dono
 * (deleteSocialPostController), aqui não tem "dono" clicando — é limpeza
 * automática, então roda sem checagem de tgId.
 */
export async function limparStoriesExpiradosScheduled(): Promise<{ apagados: number }> {
  const destino = await destinoDaEscrita();
  // Em transição não apaga nada (e tenta de novo no próximo ciclo do cron).
  if (destino.recusa) return { apagados: 0 };

  if (destino.noD1) {
    // Com o D1 como verdade: apagar só na planilha faria o story VOLTAR na próxima leitura. Apaga a
    // linha no D1 e enfileira o `clear` do intervalo (nunca `delete` de linha, que desalinharia o espelho).
    const vencidos = await storiesExpiradosNoD1(Date.now() - STORY_TTL_MS);
    for (const s of vencidos) {
      await mandarMidiaDoStoryParaLixeira(s.media_url, s.linha);
      await excluirPostNoD1(s.id, s.linha);
    }
    return { apagados: vencidos.length };
  }

  const rows = await googleSheetsService.usuarios.readValues(SHEETS.posts);
  const agora = Date.now();

  const expirados = rows
    .map((row, i) => ({ row, rowIndex: i + 1 }))
    .filter(({ row, rowIndex }) => {
      if (rowIndex <= 1) return false;
      const tipo = normalizeText(row[1]);
      const subtipo = normalizeText(row[2]);
      const id = normalizeText(row[0]);
      if (!id || tipo !== "Instagram" || subtipo !== "Story") return false;
      const dataPost = new Date(normalizeText(row[7])).getTime();
      return Number.isFinite(dataPost) && agora - dataPost > STORY_TTL_MS;
    });

  for (const { row, rowIndex } of expirados) {
    await mandarMidiaDoStoryParaLixeira(normalizeText(row[5]), rowIndex);
    // CAUSA RAIZ do desalinhamento que voltou em 2026-09-12 (sábado):
    // essa limpeza automática de Story vencido só apagava A:J, esquecendo
    // K:L:M (material_json/extra_media_json/audio_json — colunas que só
    // passaram a existir depois que Story de música foi lançado). Toda
    // Story de música que expirava (24h) ficava com uma linha vazia em
    // A:J mas AINDA com dado em K/L/M — exatamente o padrão de "conteúdo
    // isolado bem à direita" que já tinha causado o desalinhamento em
    // cascata da vez passada (a API de append do Sheets usa a última
    // célula usada dentro do range pra decidir onde a próxima linha
    // começa). Trava em A:M igual o resto do arquivo já faz.
    await googleSheetsService.usuarios.updateValues(SHEETS.posts, `A${rowIndex}:M${rowIndex}`, [
      ["", "", "", "", "", "", "", "", "", "", "", "", ""],
    ]);
  }

  return { apagados: expirados.length };
}

/**
 * Só mídia enviada pro próprio Social (pastas de Stories/Posts) vai pra lixeira — nunca a capa de
 * música/álbum do catálogo que um Story de música usa como media_url (ver trashDriveFileIfInFolders).
 */
async function mandarMidiaDoStoryParaLixeira(mediaUrl: string, linha: number): Promise<void> {
  if (!mediaUrl) return;
  const r = await trashDriveFileIfInFolders(mediaUrl, [DRIVE_FOLDERS.socialStories, DRIVE_FOLDERS.socialPosts]);
  if (r === "error") {
    console.warn(`[limparStoriesExpiradosScheduled] Falha ao mandar mídia pra lixeira (linha ${linha}).`);
  }
}

// -------------------- COMENTÁRIOS --------------------

export async function getSocialComentariosController(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const postId = url.searchParams.get("postId") || "";

  // Só o Beta pede os comentários de NPC; a tela antiga segue igual.
  const agoraMs = url.searchParams.get("npc") === "1" ? Date.now() : undefined;

  if (await leituraSocialNoD1()) {
    try {
      const doD1 = await lerComentariosDoD1(postId, agoraMs);
      if (doD1.length || !(await tabelaSocialVazia("social_comentario"))) return jsonResponse(doD1);
    } catch (err) {
      console.warn("[getSocialComentariosController] Falha ao ler do D1 (usando a planilha):", err);
    }
  }

  const allRows = await googleSheetsService.usuarios.readValues(SHEETS.comments);
  const comments = allRows
    .map((row, i) => ({ row, rowIndex: i + 1 }))
    .filter(({ row, rowIndex }) => rowIndex > 1 && normalizeText(row[0]) === postId)
    .map(({ row, rowIndex }) => ({
      autor: normalizeText(row[1]),
      texto: normalizeText(row[2]),
      data: normalizeText(row[3]),
      telegram_id: normalizeText(row[4]) || undefined,
      rowIndex,
    }));

  return jsonResponse(comments);
}

/**
 * POST /api/social/comentario/editar
 * Só quem escreveu o comentário (coluna E — telegram_id) pode editá-lo.
 */
export async function editSocialCommentController(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => ({}))) as {
    rowIndex?: number;
    texto?: string;
    tgId?: string;
  };
  const { rowIndex, texto } = body;

  if (!rowIndex || rowIndex < 2 || !texto?.trim() || !body.tgId) {
    return jsonResponse({ ok: false, error: "Parâmetros inválidos pra editar este comentário." }, 400);
  }
  const quem = await quemAge(request, body.tgId);
  if (quem instanceof Response) return quem;
  const tgId = quem.tgId;

  const destino = await destinoDaEscrita();
  if (destino.recusa) return destino.recusa;

  const doD1 = destino.noD1 ? await lerComentarioPorLinhaDoD1(rowIndex) : null;
  const ownerRows = destino.noD1
    ? null
    : await googleSheetsService.usuarios.readValues(SHEETS.comments, `E${rowIndex}:E${rowIndex}`);
  const ownerId = destino.noD1 ? normalizeText(doD1?.telegram_id) : normalizeText(ownerRows?.[0]?.[0]);
  const claimsAdmin = tgId.trim() === ADMIN_TG_ID;
  const isAdmin = claimsAdmin && (await requestProvesAdmin(request));
  if (!ownerId || (ownerId !== tgId.trim() && !isAdmin)) {
    return jsonResponse({ ok: false, error: "Você só pode editar seus próprios comentários." }, 403);
  }

  if (destino.noD1) {
    await editarComentarioNoD1(doD1!.id, rowIndex, texto.trim());
    return jsonResponse({ ok: true });
  }

  await googleSheetsService.usuarios.updateValues(SHEETS.comments, `C${rowIndex}`, [[texto.trim()]]);

  return jsonResponse({ ok: true });
}

export async function comentarSocialPostController(request: Request, ctx?: WaitUntilCtx): Promise<Response> {
  const body = (await request.json().catch(() => ({}))) as { payload?: string; tgId?: string };
  const payload = JSON.parse(body.payload || "{}") as { postId?: string; autor?: string; texto?: string; respondeA?: string };
  const quem = await quemAge(request, body.tgId);
  if (quem instanceof Response) return quem;
  const tgId = quem.tgId;

  if (!payload.postId || !payload.autor || !payload.texto?.trim()) {
    return jsonResponse({ ok: false, error: "Dados incompletos para o comentário." }, 400);
  }

  const destino = await destinoDaEscrita();
  if (destino.recusa) return destino.recusa;

  // Post trancado: 1 consulta antes de qualquer gravação. No caminho antigo (planilha) a consulta é só
  // um reforço: se o D1 não responder lá, o comentário segue como antes.
  const trancado = await postEstaTrancado(payload.postId).catch((err) => {
    if (destino.noD1) throw err;
    return false;
  });
  if (trancado) return jsonResponse({ ok: false, error: "Comentários desativados neste post." }, 403);

  if (destino.noD1) {
    // Comentário + analytics.comments + as duas cópias da fila, num batch só (sem ler aba).
    const r = await comentarNoD1({
      postId: payload.postId,
      autor: payload.autor,
      texto: payload.texto,
      jogadorId: tgId,
      respA: typeof payload.respondeA === "string" && payload.respondeA.length <= 200 ? payload.respondeA : undefined,
    });
    // Resposta a um NPC: pode render uma tréplica. Falha aqui não derruba o comentário, que já foi gravado.
    if (typeof payload.respondeA === "string") {
      await enfileirarTreplica({ respondeA: payload.respondeA, postId: payload.postId, respostaId: r.id, jogadorId: tgId, agoraMs: Date.now() }).catch((err) =>
        console.warn("[comentarSocialPostController] tréplica não enfileirada:", err instanceof Error ? err.message : err),
      );
    }
    await notificarDonoDoPost(ctx, {
      evento: "comentario_social",
      postRow: r.post ? linhaDoPostParaNotificar(r.post) : undefined,
      postId: payload.postId,
      autorId: normalizeText(tgId),
      autorNome: payload.autor,
      comentario: payload.texto.trim(),
    });
    await somarPrestigio({ telegramId: tgId, usuario: payload.autor }, "comentario").catch(() => {});
    return jsonResponse({ ok: true });
  }

  // OVERWRITE (não INSERT_ROWS) — mesmo motivo do post: comentários
  // concorrentes não podem se deslocar uns aos outros.
  await googleSheetsService.usuarios.appendRow(
    SHEETS.comments,
    [payload.postId, payload.autor, payload.texto, new Date().toISOString(), tgId],
    "A:E",
    "OVERWRITE",
  );

  const rows = await googleSheetsService.usuarios.readValues(SHEETS.posts);
  const rowIndex = rows.findIndex((row, i) => i > 0 && normalizeText(row[0]) === payload.postId);
  if (rowIndex !== -1) {
    const analytics = parseAnalytics(rows[rowIndex][6]);
    analytics.comments += 1;
    await googleSheetsService.usuarios.updateValues(SHEETS.posts, `G${rowIndex + 1}`, [[JSON.stringify(analytics)]]);
  }

  await notificarDonoDoPost(ctx, {
    evento: "comentario_social",
    postRow: rowIndex !== -1 ? rows[rowIndex] : undefined,
    postId: payload.postId,
    autorId: normalizeText(tgId),
    autorNome: payload.autor,
    comentario: payload.texto.trim(),
  });

  await somarPrestigio({ telegramId: tgId, usuario: payload.autor }, "comentario").catch(() => {});

  return jsonResponse({ ok: true });
}

// -------------------- COMENTÁRIOS DE NPC --------------------

/** Sessão conferida (como no editar comentário) + o comentário de NPC pedido no corpo. */
async function pedidoSobreNpc(
  request: Request,
): Promise<Response | { tgId: string; comentario: ComentarioNpcComDono; corpo: Record<string, unknown> }> {
  const corpo = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const comentarioId = typeof corpo.comentarioId === "string" ? corpo.comentarioId : "";
  if (!comentarioId || !corpo.tgId) return jsonResponse({ ok: false, error: "Parâmetros inválidos." }, 400);
  const quem = await quemAge(request, corpo.tgId);
  if (quem instanceof Response) return quem;
  const comentario = await lerComentarioNpc(comentarioId);
  if (!comentario) return jsonResponse({ ok: false, error: "Comentário não encontrado." }, 404);
  return { tgId: quem.tgId.trim(), comentario, corpo };
}

/** POST /api/social/npc/ocultar — só o dono do post (ou o admin): o comentário some daquele post. */
export async function ocultarComentarioNpcController(request: Request): Promise<Response> {
  const p = await pedidoSobreNpc(request);
  if (p instanceof Response) return p;
  const isAdmin = p.tgId === ADMIN_TG_ID && (await requestProvesAdmin(request));
  if (normalizeText(p.comentario.donoDoPost) !== p.tgId && !isAdmin) {
    return jsonResponse({ ok: false, error: "Só o dono do post pode ocultar comentários." }, 403);
  }
  await ocultarComentarioNpc(p.comentario.id);
  return jsonResponse({ ok: true });
}

/** POST /api/social/npc/denunciar — qualquer jogador: só soma na contagem que o admin vê. */
export async function denunciarComentarioNpcController(request: Request): Promise<Response> {
  const p = await pedidoSobreNpc(request);
  if (p instanceof Response) return p;
  await denunciarComentarioNpc(p.comentario.id);
  return jsonResponse({ ok: true });
}

/** POST /api/social/npc/curtir — dono do post ou do artista. Não soma em contador, prestígio nem aviso. */
export async function curtirComentarioNpcController(request: Request): Promise<Response> {
  const p = await pedidoSobreNpc(request);
  if (p instanceof Response) return p;
  const dono = normalizeText(p.comentario.donoDoPost) === p.tgId || (await ehDonoDoArtista(p.comentario.artista, p.tgId));
  if (!dono) return jsonResponse({ ok: false, error: "Só o dono do artista pode curtir este comentário." }, 403);
  await curtirComentarioNpc(p.comentario.id, p.corpo.curtir !== false);
  return jsonResponse({ ok: true });
}

// -------------------- PERFIS --------------------

export async function getSocialPerfisController(): Promise<Response> {
  if (await leituraSocialNoD1()) {
    try {
      const doD1 = await lerPerfisDoD1();
      if (doD1.length || !(await tabelaSocialVazia("social_perfil"))) return jsonResponse(doD1);
    } catch (err) {
      console.warn("[getSocialPerfisController] Falha ao ler do D1 (usando a planilha):", err);
    }
  }
  const rows = await readRows(SHEETS.perfis);
  const perfis = rows.map((row) => {
    const avatarUrl = normalizeText(row[4]);
    return {
      artista: normalizeText(row[0]),
      rede: normalizeText(row[1]),
      handle: normalizeText(row[2]),
      bio: normalizeText(row[3]),
      avatar_url: avatarUrl,
      avatar: avatarUrl,
      foto: avatarUrl,
      // "Todos" (em vez de um telegram_id numérico) marca um perfil de uso
      // compartilhado — qualquer jogador pode postar em nome dele, não só
      // quem o cadastrou. Ver seleção "Interagir como" no front (social.tsx).
      telegramId: normalizeText(row[5]),
      seguidores: parseNumeroBR(row[6]),
      seguindo: parseNumeroBR(row[7]),
    };
  });
  return jsonResponse(perfis);
}

export async function saveSocialPerfilController(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => ({}))) as { payload?: string; tgId?: string };
  const quem = await quemAge(request, body.tgId);
  if (quem instanceof Response) return quem;
  const tgId = quem.tgId;
  const payload = JSON.parse(body.payload || "{}") as {
    artista?: string;
    rede?: string;
    handle?: string;
    avatar_url?: string;
    avatar?: string;
    foto?: string;
    bio?: string;
    seguindo?: number;
  };

  if (!payload.artista || !payload.rede) {
    return jsonResponse({ ok: false, error: "Artista e rede são obrigatórios." }, 400);
  }

  const avatarUrl = payload.avatar_url || payload.avatar || payload.foto || "";
  const handle = payload.handle || "@";
  const bio = payload.bio || "";
  // `seguindo` é opcional: na criação vale 0; na edição, sem o campo, o digitado e a coluna H ficam como estão.
  const seguindoInformado = payload.seguindo === undefined || payload.seguindo === null ? undefined : Number(payload.seguindo) || 0;
  const seguindo = seguindoInformado ?? 0;

  const destino = await destinoDaEscrita();
  if (destino.recusa) return destino.recusa;
  if (destino.noD1) {
    await salvarPerfilNoD1({
      artista: payload.artista,
      rede: payload.rede,
      handle,
      bio,
      avatar_url: avatarUrl,
      seguindo: seguindoInformado,
      jogadorId: tgId,
    });
    return jsonResponse({ ok: true });
  }

  const rows = await googleSheetsService.usuarios.readValues(SHEETS.perfis);
  const rowIndex = rows.findIndex(
    (row, i) =>
      i > 0 &&
      normalizeComparison(row[0]) === normalizeComparison(payload.artista!) &&
      normalizeComparison(row[1]) === normalizeComparison(payload.rede!),
  );

  if (rowIndex !== -1) {
    await googleSheetsService.usuarios.updateValues(SHEETS.perfis, `C${rowIndex + 1}:E${rowIndex + 1}`, [
      [handle, bio, avatarUrl],
    ]);
    if (seguindoInformado !== undefined) {
      await googleSheetsService.usuarios.updateValues(SHEETS.perfis, `H${rowIndex + 1}`, [[String(seguindoInformado)]]);
    }
  } else {
    await googleSheetsService.usuarios.appendRow(
      SHEETS.perfis,
      [payload.artista, payload.rede, handle, bio, avatarUrl, tgId, "0", String(seguindo)],
      "A:H",
      "OVERWRITE",
    );
  }

  return jsonResponse({ ok: true });
}

// -------------------- NEWS --------------------

export async function getSocialNewsController(): Promise<Response> {
  if (await leituraSocialNoD1()) {
    try {
      const doD1 = await lerNewsDoD1();
      if (doD1.length || !(await tabelaSocialVazia("social_news"))) return jsonResponse(doD1);
    } catch (err) {
      console.warn("[getSocialNewsController] Falha ao ler do D1 (usando a planilha):", err);
    }
  }
  const rows = await readRows(SHEETS.news);
  const news = rows
    .map((row) => ({
      id: normalizeText(row[0]),
      titulo: normalizeText(row[1]),
      conteudo: normalizeText(row[2]),
      imagem: normalizeText(row[3]),
      autor: normalizeText(row[4]),
      data: normalizeText(row[5]),
      telegramId: normalizeText(row[6]),
      origemTipo: normalizeText(row[7]) || undefined,
      origemId: normalizeText(row[8]) || undefined,
      origemShow: normalizeText(row[9]) || undefined,
    }))
    .filter((n) => n.id);

  news.sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());

  return jsonResponse(news);
}

export async function saveSocialNewsController(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => ({}))) as { payload?: string; tgId?: string };
  const quem = await quemAge(request, body.tgId);
  if (quem instanceof Response) return quem;
  const payload = JSON.parse(body.payload || "{}") as {
    titulo?: string;
    conteudo?: string;
    imagem?: string;
    autor?: string;
  };

  if (!payload.titulo?.trim() || !payload.conteudo?.trim() || !payload.autor) {
    return jsonResponse({ ok: false, error: "Dados incompletos para a matéria." }, 400);
  }

  const destino = await destinoDaEscrita();
  if (destino.recusa) return destino.recusa;

  const id = await publicarNewsSocial({
    titulo: payload.titulo,
    conteudo: payload.conteudo,
    imagem: payload.imagem || "",
    autor: payload.autor,
    telegramId: quem.tgId,
  });

  return jsonResponse({ ok: true, id });
}

/**
 * Publica uma notícia em SOCIAL_NEWS — usada tanto pelo formulário normal de
 * matéria (saveSocialNewsController) quanto por outros módulos que precisam
 * jogar um evento pra lá automaticamente (ex: ações de turnê, ver
 * tourController.ts). Quando `origemTipo`/`origemId` vêm preenchidos, o
 * frontend sabe que "comentar" nessa notícia deve levar pra tela original
 * (ex: comentários da turnê), em vez do comentário genérico de News.
 */
export async function publicarNewsSocial(params: {
  titulo: string;
  conteudo: string;
  imagem?: string;
  autor: string;
  telegramId?: string;
  origemTipo?: string;
  origemId?: string;
  origemShow?: string | number;
}): Promise<string> {
  const id = genId("NEWS");
  const celulas = [
    id,
    params.titulo,
    params.conteudo,
    params.imagem || "",
    params.autor,
    new Date().toISOString(),
    params.telegramId || "",
    params.origemTipo || "",
    params.origemId || "",
    params.origemShow != null ? String(params.origemShow) : "",
  ];
  const destino = await destinoDaEscrita();
  // quem chama de dentro (turnê) já trata a falha: em transição a matéria NÃO é gravada por baixo na planilha
  if (destino.recusa) throw new Error(MENSAGEM_MANUTENCAO);
  if (destino.noD1) {
    await gravarNewsNoD1(daLinhaDaNews(celulas, await proximaLinhaSocial("SOCIAL_NEWS")));
    return id;
  }
  await googleSheetsService.usuarios.appendRow(SHEETS.news, celulas, "A:J", "OVERWRITE");
  return id;
}

/**
 * POST /api/social/news/editar
 * Só quem criou a news (coluna G — telegram_id) pode editá-la, pra corrigir
 * erro de texto/imagem depois de publicada.
 */
export async function editSocialNewsController(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    titulo?: string;
    conteudo?: string;
    imagem?: string;
    tgId?: string;
  };
  const { id, titulo, conteudo, imagem } = body;

  if (!id || !titulo?.trim() || !conteudo?.trim() || !body.tgId) {
    return jsonResponse({ ok: false, error: "Parâmetros inválidos pra editar esta matéria." }, 400);
  }
  const quem = await quemAge(request, body.tgId);
  if (quem instanceof Response) return quem;
  const tgId = quem.tgId;

  const destino = await destinoDaEscrita();
  if (destino.recusa) return destino.recusa;

  const newsD1 = destino.noD1 ? await lerNewsCruaDoD1(id.trim()) : null;
  const rows = destino.noD1 ? [] : await googleSheetsService.usuarios.readValues(SHEETS.news);
  const rowIndex = destino.noD1 ? 0 : rows.findIndex((row, i) => i > 0 && normalizeText(row[0]) === id.trim());
  if (destino.noD1 ? !newsD1 : rowIndex === -1) {
    return jsonResponse({ ok: false, error: "Matéria não encontrada." }, 404);
  }

  const isAdmin = tgId.trim() === ADMIN_TG_ID && (await requestProvesAdmin(request));
  const ownerId = destino.noD1 ? normalizeText(newsD1!.telegram_id) : normalizeText(rows[rowIndex][6]);
  if (!isAdmin && (!ownerId || ownerId !== tgId.trim())) {
    return jsonResponse({ ok: false, error: "Você só pode editar suas próprias matérias." }, 403);
  }

  if (destino.noD1) {
    await editarNewsNoD1({ id: newsD1!.id, linha: newsD1!.linha, titulo: titulo.trim(), conteudo: conteudo.trim(), imagem: imagem?.trim() || "" });
    return jsonResponse({ ok: true });
  }

  const sheetRow = rowIndex + 1;
  await googleSheetsService.usuarios.updateValues(SHEETS.news, `B${sheetRow}:D${sheetRow}`, [
    [titulo.trim(), conteudo.trim(), imagem?.trim() || ""],
  ]);

  return jsonResponse({ ok: true });
}

/**
 * POST /api/social/news/deletar
 * Só quem criou a news (coluna G — telegram_id) pode excluí-la. Segue o
 * mesmo padrão de "soft delete" de deleteSocialPostController: limpa a
 * linha inteira em vez de removê-la (evita reindexar linhas), e as leituras
 * já ignoram linha com id vazio.
 */
export async function deleteSocialNewsController(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => ({}))) as { id?: string; tgId?: string };
  const { id } = body;

  if (!id || !body.tgId) {
    return jsonResponse({ ok: false, error: "Dados incompletos pra excluir esta matéria." }, 400);
  }
  const quem = await quemAge(request, body.tgId);
  if (quem instanceof Response) return quem;
  const tgId = quem.tgId;

  const destino = await destinoDaEscrita();
  if (destino.recusa) return destino.recusa;

  const newsD1 = destino.noD1 ? await lerNewsCruaDoD1(id.trim()) : null;
  const rows = destino.noD1 ? [] : await googleSheetsService.usuarios.readValues(SHEETS.news);
  const rowIndex = destino.noD1 ? 0 : rows.findIndex((row, i) => i > 0 && normalizeText(row[0]) === id.trim());
  if (destino.noD1 ? !newsD1 : rowIndex === -1) {
    return jsonResponse({ ok: false, error: "Matéria não encontrada." }, 404);
  }

  const isAdmin = tgId.trim() === ADMIN_TG_ID && (await requestProvesAdmin(request));
  const ownerId = destino.noD1 ? normalizeText(newsD1!.telegram_id) : normalizeText(rows[rowIndex][6]);
  if (!isAdmin && (!ownerId || ownerId !== tgId.trim())) {
    return jsonResponse({ ok: false, error: "Você só pode excluir suas próprias matérias." }, 403);
  }

  if (destino.noD1) {
    await excluirNewsNoD1(newsD1!.id, newsD1!.linha);
    return jsonResponse({ ok: true });
  }

  await googleSheetsService.usuarios.updateValues(SHEETS.news, `A${rowIndex + 1}:J${rowIndex + 1}`, [
    ["", "", "", "", "", "", "", "", "", ""],
  ]);

  return jsonResponse({ ok: true });
}

// -------------------- BANNERS (Catálogo) --------------------

/**
 * GET /api/social/banners
 * Só devolve banners ativos (coluna D) com imagem cadastrada, ordenados
 * pela coluna E (ordem) — usados pelo carrossel de vidro no topo do
 * Catálogo. Sem imagem = sem banner (nunca aparece card vazio).
 */
export async function getSocialBannersController(): Promise<Response> {
  if (await leituraSocialNoD1()) {
    try {
      // R15: sem a rede de "tabela vazia" (posts/perfis/news a têm). Para banner, vazio é um estado legítimo
      // (nenhum ativo) e a rede nunca soltaria; o `ligar` já barra o estado `on` sem carga conferida. Erro do D1 continua caindo.
      return jsonResponse(await lerBannersDoD1());
    } catch (err) {
      console.warn("[getSocialBannersController] Falha ao ler do D1 (usando a planilha):", err);
    }
  }
  const rows = await readRows(SHEETS.banners);
  const banners = rows
    .map((row) => ({
      id: normalizeText(row[0]),
      imagem_url: normalizeText(row[1]),
      link_destino: normalizeText(row[2]) || undefined,
      ativo: normalizeText(row[3]) === "1",
      ordem: Number(normalizeText(row[4])) || 0,
      data: normalizeText(row[5]),
      legenda: normalizeText(row[7]) || undefined,
    }))
    .filter((b) => b.id && b.imagem_url && b.ativo)
    .sort((a, b) => a.ordem - b.ordem);

  return jsonResponse(banners);
}

/**
 * POST /api/social/banners
 * Cadastra (ou atualiza, se vier `id`) um banner promocional. Usado pela
 * tela de Gestão. `ativo` fica implícito true na criação; pra desativar sem
 * apagar, reenvia o mesmo id com ativo:false.
 *
 * Só admin pode publicar banner — não é uma ação self-service dos
 * artistas/jogadores (diferente de post/news). Futuramente vira algo
 * "comprável" com prestígio; até lá, cadastro é manual only.
 */
export async function saveSocialBannerController(request: Request): Promise<Response> {
  if (!(await requestProvesBannerAdmin(request))) {
    return jsonResponse({ ok: false, error: "Só a administração pode publicar banners." }, 403);
  }

  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    imagem_url?: string;
    link_destino?: string;
    legenda?: string;
    ativo?: boolean;
    ordem?: number;
    tgId?: string;
  };

  if (!body.imagem_url?.trim()) {
    return jsonResponse({ ok: false, error: "Imagem é obrigatória para o banner." }, 400);
  }

  const ativo = body.ativo === undefined ? true : !!body.ativo;
  const ordem = Number.isFinite(body.ordem) ? String(body.ordem) : "0";

  // Social no D1: grava no D1 e enfileira a cópia da planilha no MESMO batch; em transição (carregando/pausado)
  // recusa com 503 em vez de gravar por baixo na planilha. O gate de admin acima não muda.
  const destino = await destinoDaEscrita();
  if (destino.recusa) return destino.recusa;
  if (destino.noD1) {
    const campos = {
      imagem_url: body.imagem_url.trim(),
      link_destino: body.link_destino?.trim() || "",
      ativo,
      ordem: Number(ordem),
      legenda: body.legenda?.trim() || "",
    };
    if (body.id) {
      const atual = await lerBannerCruDoD1(body.id);
      if (!atual) return jsonResponse({ ok: false, error: "Banner não encontrado." }, 404);
      await editarBannerNoD1({ id: body.id, linha: atual.linha, ...campos });
      return jsonResponse({ ok: true, id: body.id });
    }
    const idNovo = genId("BANNER");
    await gravarBannerNoD1({
      id: idNovo, ...campos, data: new Date().toISOString(), telegram_id: body.tgId || "",
      linha: await proximaLinhaSocial("SOCIAL_BANNERS"),
    });
    return jsonResponse({ ok: true, id: idNovo });
  }

  // Aba SOCIAL_BANNERS não existia na planilha real — sem isso, appendRow
  // falhava silenciosamente (erro de range engolido depois de 3 tentativas,
  // ver googleSheetsService.appendRow) e a resposta ainda voltava "ok: true"
  // porque o retorno nulo não é tratado como erro. Idempotente: só cria se
  // ainda não existir.
  await ensureSheetTab("usuarios", SHEETS.banners);

  // Aba recém-criada vem 100% vazia (sem cabeçalho) — sem essa linha 1,
  // readRows() (que faz `.slice(1)` achando que a primeira linha é sempre
  // cabeçalho) descarta o próprio banner que acabou de ser gravado como se
  // fosse header. Só escreve se a aba ainda estiver vazia (idempotente).
  const existentes = await googleSheetsService.usuarios.readValues(SHEETS.banners);
  const header = ["id", "imagem_url", "link_destino", "ativo", "ordem", "data_criacao", "telegram_id", "legenda"];
  if (!existentes || existentes.length === 0) {
    await googleSheetsService.usuarios.updateValues(SHEETS.banners, "A1:H1", [header]);
  } else if (String(existentes[0]?.[0] || "").startsWith("BANNER-")) {
    // Migração pontual: um banner salvo antes desse fix caiu direto na
    // linha 1 (sem cabeçalho acima) e ficou invisível pra sempre pro
    // readRows(). Reescreve a aba com o cabeçalho na frente dele.
    const comCabecalho = [header, ...existentes];
    await googleSheetsService.usuarios.updateValues(
      SHEETS.banners,
      `A1:H${comCabecalho.length}`,
      comCabecalho,
    );
  }

  if (body.id) {
    const rows = await googleSheetsService.usuarios.readValues(SHEETS.banners);
    const rowIndex = rows.findIndex((row, i) => i > 0 && normalizeText(row[0]) === body.id);
    if (rowIndex === -1) return jsonResponse({ ok: false, error: "Banner não encontrado." }, 404);

    await googleSheetsService.usuarios.updateValues(SHEETS.banners, `B${rowIndex + 1}:E${rowIndex + 1}`, [
      [body.imagem_url.trim(), body.link_destino?.trim() || "", ativo ? "1" : "", ordem],
    ]);
    await googleSheetsService.usuarios.updateValues(SHEETS.banners, `H${rowIndex + 1}`, [
      [body.legenda?.trim() || ""],
    ]);
    return jsonResponse({ ok: true, id: body.id });
  }

  const id = genId("BANNER");
  const rowIndex = await googleSheetsService.usuarios.appendRow(
    SHEETS.banners,
    [
      id,
      body.imagem_url.trim(),
      body.link_destino?.trim() || "",
      ativo ? "1" : "",
      ordem,
      new Date().toISOString(),
      body.tgId || "",
      body.legenda?.trim() || "",
    ],
    "A:H",
    "OVERWRITE",
  );
  if (rowIndex === null) {
    return jsonResponse({ ok: false, error: "Falha ao gravar o banner na planilha. Tente de novo." }, 500);
  }

  return jsonResponse({ ok: true, id });
}

/**
 * POST /api/social/banners/deletar
 * Limpa a linha inteira (mesmo padrão soft-delete do resto do arquivo).
 * Também só admin — mesma regra do cadastro.
 */
export async function deleteSocialBannerController(request: Request): Promise<Response> {
  if (!(await requestProvesBannerAdmin(request))) {
    return jsonResponse({ ok: false, error: "Só a administração pode remover banners." }, 403);
  }

  const body = (await request.json().catch(() => ({}))) as { id?: string };
  if (!body.id) return jsonResponse({ ok: false, error: "id é obrigatório." }, 400);

  const destino = await destinoDaEscrita();
  if (destino.recusa) return destino.recusa;
  if (destino.noD1) {
    const atual = await lerBannerCruDoD1(body.id);
    if (!atual) return jsonResponse({ ok: false, error: "Banner não encontrado." }, 404);
    await excluirBannerNoD1(body.id, atual.linha);
    return jsonResponse({ ok: true });
  }

  const rows = await googleSheetsService.usuarios.readValues(SHEETS.banners);
  const rowIndex = rows.findIndex((row, i) => i > 0 && normalizeText(row[0]) === body.id);
  if (rowIndex === -1) return jsonResponse({ ok: false, error: "Banner não encontrado." }, 404);

  await googleSheetsService.usuarios.updateValues(SHEETS.banners, `A${rowIndex + 1}:H${rowIndex + 1}`, [
    ["", "", "", "", "", "", "", ""],
  ]);

  return jsonResponse({ ok: true });
}

function colIndexToA1LetterSocial(colIndex: number): string {
  let temp = colIndex;
  let letter = "";
  while (temp >= 0) {
    letter = String.fromCharCode((temp % 26) + 65) + letter;
    temp = Math.floor(temp / 26) - 1;
  }
  return letter;
}

export interface DesalinhamentoItem {
  linha: number;
  colunaOrigem: string;
  id: string;
}

export interface CorrecaoDesalinhamentoResultado {
  modo: "simulacao" | "aplicado";
  itens: DesalinhamentoItem[];
}

const SOCIAL_POSTS_LARGURA = 13; // A..M

/**
 * Correção pontual: em 2026-09-11, appendRow pra SOCIAL_POSTS usava range
 * padrão ("A:ZZ", sem limite de colunas) — depois de UM desalinhamento
 * (causa exata não confirmada, mas o efeito é claro nos dados), cada
 * publicação seguinte encadeava 12 colunas mais pra direita que a
 * anterior (L→X→AJ→AV...), porque a API de append do Sheets usa a última
 * célula usada na faixa informada pra decidir onde a "tabela" continua.
 * Já corrigido pra sempre (createSocialPostController agora trava o range
 * em "A:M") — esta função só realinha as linhas que JÁ saíram do lugar:
 * acha linhas com a coluna A vazia mas um "POST-..." mais adiante, move o
 * bloco de 13 colunas de volta pra A:M e limpa o que sobrar fora dali.
 * Sempre simulação a menos que `confirmar` seja true.
 */
export async function corrigirDesalinhamentoSocialPosts(
  confirmar: boolean,
): Promise<CorrecaoDesalinhamentoResultado> {
  const rows = await googleSheetsService.usuarios.readValues(SHEETS.posts, "A:CZ").catch(() => []);
  const itens: DesalinhamentoItem[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (normalizeText(row[0])) continue; // coluna A já tem dado — linha normal
    const idx = row.findIndex((c) => normalizeText(c).startsWith("POST-"));
    if (idx === -1) continue;

    const linha = i + 1;
    const bloco = Array.from({ length: SOCIAL_POSTS_LARGURA }, (_, k) => row[idx + k] ?? "");
    itens.push({ linha, colunaOrigem: colIndexToA1LetterSocial(idx), id: normalizeText(bloco[0]) });

    if (confirmar) {
      await googleSheetsService.usuarios.updateValues(SHEETS.posts, `A${linha}:M${linha}`, [bloco]);
      const limparDe = Math.max(SOCIAL_POSTS_LARGURA, idx);
      const limparAte = idx + SOCIAL_POSTS_LARGURA - 1;
      if (limparDe <= limparAte) {
        const colDe = colIndexToA1LetterSocial(limparDe);
        const colAte = colIndexToA1LetterSocial(limparAte);
        await googleSheetsService.usuarios.updateValues(SHEETS.posts, `${colDe}${linha}:${colAte}${linha}`, [
          Array(limparAte - limparDe + 1).fill(""),
        ]);
      }
    }
  }

  return { modo: confirmar ? "aplicado" : "simulacao", itens };
}

export interface LinhaOrfaItem {
  linha: number;
  colunasComDado: string[];
}

export interface LimpezaOrfasResultado {
  modo: "simulacao" | "aplicado";
  itens: LinhaOrfaItem[];
}

/**
 * Causa raiz do desalinhamento nº3 (2026-09-15): corrigirDesalinhamentoSocialPosts
 * (acima) só sabe realinhar linhas onde sobrou um "POST-..." em algum lugar
 * da linha — linhas verdadeiramente ÓRFÃS (sem nenhum id, mas com dado
 * isolado em alguma coluna dentro de A:M — sobra de incidentes antigos,
 * ex: só a coluna G com analytics, ou só K/M com material/audio_json de
 * Story) eram simplesmente puladas (idx === -1 → continue) e ficavam pra
 * sempre na planilha. Mesmo com createSocialPostController e
 * limparStoriesExpiradosScheduled já gravando com range travado em "A:M",
 * a API de append do Sheets usa a ÚLTIMA CÉLULA USADA dentro da faixa pra
 * decidir onde a tabela continua — uma linha "vazia" em A mas com conteúdo
 * sobrando em G ou K/M é o bastante pra ela "adivinhar" que a tabela
 * começa ali, jogando o próximo post pra M em vez de A. Essa função limpa
 * essas linhas órfãs de vez. Sempre simulação a menos que `confirmar` seja
 * true.
 */
export async function limparLinhasOrfasSocialPosts(confirmar: boolean): Promise<LimpezaOrfasResultado> {
  const rows = await googleSheetsService.usuarios.readValues(SHEETS.posts, "A:CZ").catch(() => []);
  const itens: LinhaOrfaItem[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (normalizeText(row[0])) continue; // coluna A já tem dado — linha normal
    const temPostId = row.some((c) => normalizeText(c).startsWith("POST-"));
    if (temPostId) continue; // essa é tratada por corrigirDesalinhamentoSocialPosts, não aqui

    const colunasComDado: string[] = [];
    for (let c = 0; c < SOCIAL_POSTS_LARGURA; c++) {
      if (normalizeText(row[c])) colunasComDado.push(colIndexToA1LetterSocial(c));
    }
    if (colunasComDado.length === 0) continue; // linha de verdade vazia, nada a fazer

    const linha = i + 1;
    itens.push({ linha, colunasComDado });

    if (confirmar) {
      await googleSheetsService.usuarios.updateValues(SHEETS.posts, `A${linha}:M${linha}`, [
        Array(SOCIAL_POSTS_LARGURA).fill(""),
      ]);
    }
  }

  return { modo: confirmar ? "aplicado" : "simulacao", itens };
}

// GET /api/social/admin/dump-tail-posts?n=40 — diagnóstico one-off: devolve
// as últimas N linhas cruas de SOCIAL_POSTS (A:M) tal como estão na
// planilha, pra inspecionar visualmente o tipo de desalinhamento atual —
// os dois reparos acima (corrigirDesalinhamentoSocialPosts,
// limparLinhasOrfasSocialPosts) miram o padrão antigo (coluna A vazia +
// "POST-..." mais adiante) e não acharam nada, então o problema relatado
// agora ("dados empurrados pra nova coluna") pode ser um padrão diferente.
export async function dumpTailPostsController(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const n = Math.max(1, Math.min(200, Number(url.searchParams.get("n")) || 40));
  const rows = await googleSheetsService.usuarios.readValues(SHEETS.posts, "A:M").catch(() => []);
  const total = rows.length;
  const tail = rows.slice(Math.max(1, total - n)).map((row, i) => ({
    linha: Math.max(1, total - n) + i + 1,
    id: row[0] || "",
    tipo: row[1] || "",
    subtipo: row[2] || "",
    autor: row[3] || "",
    texto: (row[4] || "").slice(0, 40),
    media_url: (row[5] || "").slice(0, 60),
    analytics: (row[6] || "").slice(0, 30),
    data: row[7] || "",
    telegram_id: row[8] || "",
    media_tipo: row[9] || "",
    material: (row[10] || "").slice(0, 30),
    extra_media: (row[11] || "").slice(0, 30),
    audio: (row[12] || "").slice(0, 30),
  }));
  return new Response(JSON.stringify({ success: true, data: { totalLinhas: total, tail } }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}
