import { registrarLinhaCategoriaAlbum } from "../services/registroAlbumFaixas";
import {
  googleSheetsService,
  normalizeComparison,
  normalizeHeader,
  normalizeText,
  dedupeHeaders,
} from "../services/googleSheetsService";
import { registrarAuditLog } from "./registroLogController";
import { somarPrestigio } from "../services/prestigioService";
import { getOwnerIdForArtist } from "./artistasController";
import { registrarNotificacaoComentario } from "./notificacoesController";
import { fotosPorJogadorId } from "../services/fotoPerfilPorId";
import { esquecerRespostaDoTopico } from "../services/cacheRespostaTopico";
import { abaEhD1Primeiro, ehAbaEspelhada, linhasPorChaveD1, linhasPorChaveD1Cru, type AbaEspelhada } from "../services/espelhoAbasD1";
import { titulosMusicasPorTopico } from "../services/musicasDbService";
import { processarComentarioParaBanner } from "./bannerController";
import { getPreSaveLockParaTopico } from "./preSaveController";
import { insertComentarioD1 } from "../services/catalogoDbService";
import { marcarTopicoD1Incompleto } from "../services/forumD1Incompleto";
import { espelhoDeComentariosCompleto } from "../services/espelhoComentariosCompleto";
import { obterResumoForum } from "../services/forumResumo";
import { titulosVideosPorTopico } from "../services/videosD1Leitura";
import {
  getCatalogoDb,
  buildComentarioMusicaInsertStatement,
} from "../services/comentariosMusicasDbService";
import { buildComentarioAlbumInsertStatement } from "../services/comentariosAlbunsDbService";

const USUARIOS_SHEET = "Usuários";

// Cache em memória (por isolate) da lista processada de TODOS os
// comentários (música+vídeo+álbum, com foto do jogador já resolvida) —
// sem isso, getCommentsController relia só no cache de 15s do
// readValues (que só evita reler o Sheets, não refaz o trabalho de
// montar ~2000+ objetos + o mapa de fotos a cada chamada). Confirmado ao
// vivo em 2026-10-07: "Worker exceeded resource limits" (erro 1102)
// batendo em vários jogadores ao abrir pra comentar — esse reprocessamento
// cresce junto com o histórico de comentários e, sob uso concorrente,
// estourava o limite de CPU do Worker. TTL curto (igual ao de leitura)
// pra parecer "ao vivo"; invalidado na hora certa logo após qualquer
// escrita (novo comentário, edição, reação) pra quem acabou de agir ver
// o resultado na mesma hora.
const COMENTARIOS_CACHE_TTL_MS = 15_000;
// Um cache POR ABA (09/12): a reserva do Fórum só quer os comentários de UM tópico, que é de um tipo só — ler as três
// abas pra jogar duas fora era o grosso do custo dessa rota.
const comentariosProcessadosCache = new Map<TipoComentarioAba, { data: ComentarioProcessado[]; expiresAt: number }>();

export function invalidarCacheComentariosForum(): void {
  comentariosProcessadosCache.clear();
}

/**
 * A listagem do Fórum dá a cada item um id SINTÉTICO = nome da aba + id
 * real do tópico (buildCleanItem: "musicas_musica_123_abc",
 * "music_videos_1638"). Esse id não existe em planilha nenhuma; se chegar
 * aqui (tópico ainda carregando no app), devolve o id real que está dentro.
 * Não mexe em ids reais ("musica_…", "video_…", "album_…", numéricos).
 */
export function tirarPrefixoSintetico(topicId: string): string {
  const m = topicId.match(/^(?:musicas|music_videos|videos)_(.+)$/i);
  return m ? m[1] : topicId;
}

/**
 * Ids (normalizados) que podem estar na coluna de ID da linha da mídia pra
 * esse topicId. Álbum: a listagem usa "album_<id>" mesmo quando a linha
 * guarda só "<id>" (ids antigos) — aceita as duas formas.
 */
export function idsCandidatosDoTopico(topicId: string, tipoMedia: string): string[] {
  const base = tirarPrefixoSintetico((topicId || "").trim());
  if (!base) return [];
  const ids = new Set([normalizeComparison(base)]);
  if (tipoMedia === "album" && /^album_/i.test(base)) ids.add(normalizeComparison(base.slice(6)));
  return [...ids].filter(Boolean);
}

/**
 * Resposta a um comentário que veio do caminho rápido (D1): o app manda o
 * pai como "d1_comment_<id>". Devolve esse id pra gravar em reply_to — sem
 * isso a resposta entrava no D1 sem pai e aparecia solta no tópico, como
 * comentário novo, longe do comentário que ela responde.
 */
export function idRespostaD1(replyTo: string | undefined | null): number | null {
  const m = (replyTo || "").trim().match(/^d1_comment_(\d+)$/);
  return m ? Number(m[1]) : null;
}

/** "Artista - Título" → "Título" (só o primeiro prefixo). */
function semPrefixoArtista(titulo: string): string {
  const m = titulo.match(/^(.+?)\s[-–—]\s(.+)$/);
  return m ? m[2] : titulo;
}

/**
 * Reserva quando o id do tópico não bate com nenhuma linha: acha a linha
 * pelo título EXATO da coluna de título (com ou sem "Artista - " dos dois
 * lados), nunca por pedaço de texto. Com mais de uma linha candidata, fica
 * com as que já têm tópico e, em Musicas, com as publicadas (pendente ≠
 * "Sim"); se ainda sobrar mais de uma, devolve -1 (ambíguo — melhor recusar
 * do que gravar o comentário no tópico errado). Devolve o nº da linha (A1).
 */
export function acharLinhaPorTituloExato(
  rows: string[][],
  titulo: string,
  colTitulo: number,
  colTopicId: number,
  sheetName: string,
): number {
  const alvoCheio = normalizeComparison(titulo);
  const alvoCurto = normalizeComparison(semPrefixoArtista(titulo));
  if (!alvoCheio) return -1;
  let candidatas: number[] = [];
  for (let i = 1; i < rows.length; i++) {
    const t = rows[i]?.[colTitulo] || "";
    if (!t.trim()) continue;
    const cheio = normalizeComparison(t);
    const curto = normalizeComparison(semPrefixoArtista(t));
    if (cheio === alvoCheio || curto === alvoCheio || cheio === alvoCurto || curto === alvoCurto) {
      candidatas.push(i);
    }
  }
  if (candidatas.length > 1) {
    const comTopico = candidatas.filter((i) => (rows[i]?.[colTopicId] || "").trim());
    if (comTopico.length > 0) candidatas = comTopico;
  }
  if (candidatas.length > 1 && sheetName === "Musicas") {
    const publicadas = candidatas.filter((i) => normalizeComparison(rows[i]?.[23] || "") !== "sim"); // X = Pendente?
    if (publicadas.length > 0) candidatas = publicadas;
  }
  if (candidatas.length > 1) {
    const exatas = candidatas.filter(
      (i) => normalizeComparison(rows[i]?.[colTitulo] || "") === alvoCheio,
    );
    if (exatas.length > 0) candidatas = exatas;
  }
  return candidatas.length === 1 ? candidatas[0] + 1 : -1;
}

interface ComentarioProcessado {
  id: string;
  tipo: string;
  topicId: string;
  jogadorId: string;
  jogador: string;
  comentario: string;
  data: string;
  replyTo: string;
  foto: string;
  /** Linha REAL do comentário na aba (1-based) — é por ela que reagir e editar acham a linha. Só o espelho sabe. */
  rowIndex?: number;
  /** Aba onde o comentário mora, par do rowIndex. */
  sheetComments?: string;
  /** Mapa emoji -> ids de quem reagiu, como está na coluna "Reações" da aba. */
  reactions?: Record<string, string[]>;
  reactedBy?: Record<string, string[]>;
}

/**
 * Resolve o nome "oficial" do jogador — coluna A ("Nome") da aba Usuários,
 * o nome padrão de registro — a partir do ID (jogadorId) ou, se não achar,
 * do login (Usuário, coluna C). Usado só pra gravar comentários/audit log
 * com o nome correto; nunca falha o comentário se a busca der errado, cai
 * pro nome que o cliente mandou.
 */
export async function resolveNomeOficial(jogadorId: string, fallback: string): Promise<string> {
  try {
    const rows = await googleSheetsService.usuarios.readValues(USUARIOS_SHEET);
    if (!rows || rows.length < 2) return fallback;
    const headers = dedupeHeaders(
      USUARIOS_SHEET,
      rows[0].map((h, i) => normalizeHeader(h) || `coluna_${i + 1}`),
    );
    const nomeCol = headers.indexOf("nome");
    const idCol = headers.indexOf("id");
    const usuarioCol = headers.indexOf("usuario");
    if (nomeCol === -1) return fallback;

    const normId = normalizeComparison(jogadorId);
    const normFallback = normalizeComparison(fallback);
    const match = rows.slice(1).find((r) => {
      const matchId = !!normId && idCol !== -1 && normalizeComparison(r[idCol]) === normId;
      const matchUsuario =
        !matchId &&
        !!normFallback &&
        usuarioCol !== -1 &&
        normalizeComparison(r[usuarioCol]) === normFallback;
      return matchId || matchUsuario;
    });
    const nome = match ? normalizeText(match[nomeCol]) : "";
    return nome || fallback;
  } catch (err) {
    console.warn("[forumController] Falha ao resolver nome oficial:", err);
    return fallback;
  }
}

/**
 * Resolve o título "canônico" de uma música a partir do Código único —
 * fazendo o caminho inverso do que EDIÇÃO CHARTS!BD faz (título → código).
 * É essa busca que faz "conta pra outra música" (opção c na criação) e
 * vídeos vinculados a uma música (musicaVinculada) carregarem o título
 * exato da música referenciada no REGISTRO, em vez do título da própria
 * linha — sem depender de comparação de texto, que quebra com qualquer
 * diferença mínima (acento, espaço, feat. adicionado depois etc.).
 */
export async function resolverTituloPorCodigoUnico(codigoUnico: string): Promise<string | null> {
  if (!codigoUnico) return null;
  try {
    const rows = await googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS");
    const alvo = normalizeComparison(codigoUnico);
    const linha = rows.slice(1).find((r) => normalizeComparison(r[55]) === alvo); // BD
    const titulo = linha ? normalizeText(linha[1]) : ""; // B
    return titulo || null;
  } catch (err) {
    console.warn("[forumController] Falha ao resolver título por Código único:", err);
    return null;
  }
}

export interface CreateCommentBody {
  tipoMedia: "musica" | "music-video" | "video" | "album";
  tituloMedia: string;
  topicId?: string;
  jogadorId?: string;
  nomeJogador: string;
  comentario: string;
  intervalo: string; // "45 - 60" | "61 - 75" | "76 - 90" | "91 - 100"
  // ID (formato "tipo_linha", ver getCommentsController) do comentário pai —
  // presente só quando essa é uma RESPOSTA a outro comentário, não um
  // comentário raiz novo no tópico.
  replyTo?: string;
  // Comentário SEM avaliação (pedido do dono, 06/12): fica no tópico, mas não
  // sorteia nota, não mexe na média, não grava em REGISTRO, não soma
  // prestígio e não marca o tópico como "comentado". Avisa o dono do artista.
  // Marca "Sim" na coluna H da aba de comentários (ver COLUNA_SEM_AVALIACAO).
  semAvaliacao?: boolean;
}

/** Coluna H das 3 abas de comentário: "Sim" = comentário sem avaliação. */
const COLUNA_SEM_AVALIACAO = 7;
export const MARCA_SEM_AVALIACAO = "Sim";

/**
 * Conta como "comentei" (lista do Fórum: "Não comentei")? Só comentário raiz
 * COM avaliação — o que vai para o REGISTRO. Resposta (coluna G) e comentário
 * sem avaliação (coluna H) não contam (decisão do dono, 06/12).
 */
export function contaComoComentado(linha: readonly string[]): boolean {
  if ((linha[6] || "").trim()) return false;
  return (linha[COLUNA_SEM_AVALIACAO] || "").trim() !== MARCA_SEM_AVALIACAO;
}

/**
 * Monta a linha a ser gravada na aba de comentários certa — cada aba tem um
 * schema de colunas diferente (confirmado no documento oficial do Empire
 * Play), então NÃO dá pra usar a mesma ordem [data, titulo, jogador,
 * comentario, nota] para todas, como o código antigo fazia (isso corrompia
 * a planilha real a cada comentário).
 *
 * BUG CONFIRMADO (diagnóstico ao vivo, 2026-10-06): a coluna de "ID do
 * comentário-pai" (replyTo) SEMPRE caía na MESMA coluna usada por
 * toggleCommentReactionController pra gravar reações (E em
 * Comentarios_Musicas, F em Comentarios_MV/Comentarios_Albuns — ver
 * REACTION_COLUMN abaixo). Qualquer reação numa resposta sobrescrevia o ID
 * do comentário-pai dela (a resposta "soltava" do tópico certo, virando
 * órfã/achatada), e vice-versa. Agora replyTo tem coluna PRÓPRIA (G, nova,
 * igual nas 3 abas) — nunca mais colide com reações.
 */
function buildCommentRow(
  tipoMedia: CreateCommentBody["tipoMedia"],
  params: {
    topicId: string;
    jogadorId: string;
    playerClean: string;
    comentario: string;
    nowStr: string;
    replyTo: string;
    semAvaliacao?: boolean;
  },
): string[] {
  const { topicId, jogadorId, playerClean, comentario, nowStr, replyTo, semAvaliacao } = params;
  // Sem avaliação: a coluna H ganha a marca; os outros comentários continuam com 7 colunas, como sempre.
  if (semAvaliacao) return [...buildCommentRow(tipoMedia, { ...params, semAvaliacao: false }), MARCA_SEM_AVALIACAO];

  if (tipoMedia === "musica") {
    // Comentarios_Musicas: A ID do tópico, B ID do jogador, C Nome do
    // jogador, D Comentário, E Reações (deixa vazio aqui — só
    // toggleCommentReactionController escreve ali, numa linha JÁ
    // existente), F Data/Hora, G ID do comentário-pai (nova, dedicada).
    return [topicId, jogadorId, playerClean, comentario, "", nowStr, replyTo];
  }
  // Comentarios_MV (vídeos — a antiga Comentarios_Videos não existe mais,
  // Vídeos e Music Videos foram consolidados) / Comentarios_Albuns:
  // A ID do tópico, B ID do jogador, C Nome do jogador, D Comentário,
  // E Data, F Reações (idem, deixa vazio), G ID do comentário-pai (nova).
  return [topicId, jogadorId, playerClean, comentario, nowStr, "", replyTo];
}

// Largura fixa das 3 abas de comentário agora que replyTo ganhou coluna
// própria: A-G (7 colunas) nas três, sem exceção.
const COMMENT_ROW_WIDTH = 7;

/**
 * Mesmo padrão já comprovado em SOCIAL_POSTS (ver socialController.ts,
 * "colunas empurradas") — appendRow delega pro endpoint `:append` do Sheets
 * a tarefa de ACHAR a próxima linha E a coluna de início, que "adivinha"
 * onde a tabela começa pelo bounding box de células não vazias. Uma linha
 * qualquer com a primeira célula fora da coluna A (corrida entre dois
 * comentários simultâneos, por exemplo) faz todo comentário seguinte ser
 * ancorado no lugar errado — o "ID do tópico" (chave de busca do
 * comentário) fica vazio/deslocado, e o comentário nunca mais aparece pra
 * ninguém, mesmo existindo fisicamente na planilha. Em vez de delegar,
 * acha a próxima linha REALMENTE vazia (A:G inteiro, não só A) e escreve
 * num intervalo FIXO A{linha}:G{linha}, relendo pra confirmar que ninguém
 * colidiu antes de considerar salvo.
 */
// BUG REAL definitivo (2026-10-28, relatado mais de uma vez: comentários do
// catálogo "sumindo" / registro nunca existiu na planilha): a versão antiga
// aqui achava a "primeira linha vazia" numa leitura própria e gravava por
// cima dela com updateValues — sob VÁRIOS jogadores comentando ao mesmo
// tempo (pico de acesso real, catálogo/fórum movimentado), duas requisições
// podiam escolher a MESMA linha vazia antes de qualquer uma escrever; quem
// escrevia por último "vencia" a linha, e a leitura de confirmação do
// perdedor via o dado do outro jogador ali, disparando um retry (até 3x).
// Sob carga sustentada isso podia colidir nas 3 tentativas e DESISTIR —
// devolvendo null pro chamador, que (bug irmão, corrigido logo abaixo)
// reportava "sucesso" mesmo assim: o comentário nunca existiu na planilha,
// mas o jogador via a mensagem de confirmação normal. Isso também
// explicava o rating/nota às vezes sumindo junto (gravado pela mesma
// lógica de linha).
//
// Correção definitiva: usa o :append nativo da API do Sheets
// (googleSheetsService.appendRow), que o Google já serializa no lado dele
// — duas gravações concorrentes na mesma aba NUNCA colidem na mesma linha,
// sem precisar de leitura+escrita+confirmação própria nenhuma. Já vem com
// retry embutido (3x) e, se mesmo assim falhar de verdade, já grava em
// LOGS (logsSistema) sozinho — nenhuma lógica extra precisa reimplementar
// isso aqui.
async function gravarComentario(sheet: string, valores: string[]): Promise<number | null> {
  return googleSheetsService.principal.appendRow(sheet, valores, "A:G").catch((err) => {
    console.warn(`[ForumController] Falha definitiva ao gravar comentário em ${sheet}:`, err);
    return null;
  });
}

export function rollRandomScore(intervaloStr: string): number {
  const match = (intervaloStr || "").match(/(\d+)\s*-\s*(\d+)/);
  let min = 45;
  let max = 100;
  if (match) {
    min = parseInt(match[1], 10);
    max = parseInt(match[2], 10);
  }
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function colIndexToA1Letter(colIndex: number): string {
  let temp = colIndex;
  let letter = "";
  while (temp >= 0) {
    letter = String.fromCharCode((temp % 26) + 65) + letter;
    temp = Math.floor(temp / 26) - 1;
  }
  return letter;
}

export function calculateAverageFromRatings(ratingsStr: string): number {
  if (!ratingsStr) return 0;
  const numbers = ratingsStr.match(/\d+/g);
  if (!numbers || numbers.length === 0) return 0;
  const sum = numbers.reduce((acc, val) => acc + parseInt(val, 10), 0);
  return Math.round(sum / numbers.length);
}

// Execution context do Worker (fetch(request, env, ctx)) — só o método que
// interessa aqui. Passado desde src/server.ts através de
// handleEmpireApiRoutes pra permitir adiar trabalho não-crítico (nota/
// média, notificação, Audit Log, prestígio) SEM travar a resposta do
// comentário nem arriscar perdê-lo: ctx.waitUntil mantém a isolate viva até
// a promise terminar, mesmo depois da Response já ter saído. Ver histórico
// no passo 3 abaixo — sem isso, um `await` removido ingenuamente derrubava
// o trabalho de fundo antes de terminar (commit 67080f5, revertido em
// ed698b8) assim que a resposta saía.
export interface WorkerExecutionContext {
  waitUntil: (promise: Promise<unknown>) => void;
}

// Roda `work` em segundo plano sem travar a resposta — via ctx.waitUntil
// quando disponível. Sem ctx (chamada sem o parâmetro, ex: algum caller
// antigo), cai pra `await` mesmo: mais lento nesse caso, mas nunca arrisca
// perder a escrita silenciosamente, que é o requisito inegociável aqui
// (zero perda de dado).
/**
 * Descobre o artista dono do tópico e registra a notificação (sininho +
 * push) pro dono dele. Pra "musica", o artista vem da coluna N (ACT
 * PRINCIPAL) da linha da planilha, do D1 (tabela musicas) quando a música
 * só existe lá, ou — em respostas, que não leem a planilha — de uma busca
 * no D1 pelo id do tópico. Álbum/vídeo usam o título "Artista - Título".
 */
async function notificarDonoDoArtistaDoTopico(params: {
  tipoMedia: string;
  rowData: string[] | null;
  artistaD1: string;
  tituloOficial: string;
  topicId: string;
  autorId: string;
  autorNome: string;
  comentario: string;
}): Promise<void> {
  const { tipoMedia, rowData, tituloOficial, topicId } = params;
  let artistaNome = "";
  if (tipoMedia === "musica") {
    artistaNome = normalizeText(rowData?.[13] || "") || params.artistaD1;
    if (!artistaNome && topicId) {
      const db = getCatalogoDb();
      const res = db
        ? await db
            .prepare("SELECT artista FROM musicas WHERE id_topico = ? LIMIT 1")
            .bind(topicId)
            .all<{ artista: string }>()
            .catch(() => null)
        : null;
      artistaNome = normalizeText(res?.results?.[0]?.artista || "");
    }
  } else {
    const sep = tituloOficial.indexOf(" - ");
    artistaNome = sep >= 0 ? tituloOficial.slice(0, sep).trim() : "";
  }
  if (!artistaNome) {
    console.warn(`[ForumController] Notificação: artista não identificado (${tipoMedia}, tópico ${topicId}).`);
    return;
  }
  const ownerId = await getOwnerIdForArtist(artistaNome).catch(() => undefined);
  if (!ownerId) return;
  await registrarNotificacaoComentario({
    ownerId,
    autorId: params.autorId,
    autorNome: params.autorNome,
    tipoMedia,
    tituloMedia: tituloOficial,
    topicId,
    comentario: params.comentario,
  });
}

async function runInBackground(
  ctx: WorkerExecutionContext | undefined,
  work: () => Promise<void>,
): Promise<void> {
  const promise = work().catch((err) => {
    console.warn("[ForumController] Erro em tarefa de fundo do comentário:", err);
  });
  if (ctx?.waitUntil) {
    ctx.waitUntil(promise);
  } else {
    await promise;
  }
}

export async function createCommentController(
  request: Request,
  ctx?: WorkerExecutionContext,
): Promise<Response> {
  try {
    const body = (await request.json()) as CreateCommentBody;

    const {
      tipoMedia,
      tituloMedia,
      topicId,
      jogadorId,
      nomeJogador,
      comentario,
      intervalo,
      replyTo,
    } = body;
    const semAvaliacaoPedido = body.semAvaliacao === true;

    if (!tipoMedia || !tituloMedia || !nomeJogador || !comentario) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Campos obrigatórios ausentes (tipoMedia, tituloMedia, nomeJogador, comentario).",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    // Resposta a outro comentário — não é "registro de ponto" (não rola
    // nota, não entra na média/ratings da mídia, não conta pra audit log/
    // prestígio); é só uma interação normal, salva na aba de comentários
    // igual qualquer uma, com o replyTo apontando pro comentário-pai.
    const isReply = !!(replyTo || "").trim();
    // Resposta já não tem avaliação; "sem avaliação" só muda o comentário raiz.
    const semAvaliacao = !isReply && semAvaliacaoPedido;
    const score = rollRandomScore(intervalo);
    const titleClean = tituloMedia.trim();
    // Precisa poder ser reatribuído: quando a linha ainda não tem "ID do
    // tópico" preenchido (ver bug estrutural abaixo, passo 1), um ID
    // estável é gerado e gravado na hora — o comentário passa a ser salvo
    // com ESSE id, não com o que o cliente mandou (que era só um fallback
    // baseado na posição da linha, instável).
    // ID sintético da listagem ("musicas_<id real>", "music_videos_<id
    // real>") nunca é gravado em lugar nenhum — tira o prefixo já aqui pra
    // que até uma resposta (que não relê a planilha) grave no tópico real.
    let topicIdClean = tirarPrefixoSintetico((topicId || "").trim());
    const jogadorIdClean = (jogadorId || "").trim();
    // Comentário/audit log sempre gravam o nome "oficial" (coluna A da aba
    // Usuários), nunca o nome de login (coluna C) — mesmo que o cliente
    // mande outro nome, ele só serve de fallback caso a busca falhe.
    const playerClean = await resolveNomeOficial(jogadorIdClean, nomeJogador.trim());

    // Configuração de abas e colunas conforme tipo da mídia
    let targetSheet = "Musicas";
    let commentSheet = "Comentarios_Musicas";
    let colTopicIdIndex = 1; // Coluna B — "ID do tópico"
    let colTituloIndex = 7; // Coluna H — "Nome da música"
    let colRatingsIndex = 21; // Coluna V (0-based 21)
    let colAvgIndex = 22; // Coluna W (0-based 22)
    let colCodigoIndex = 25; // Coluna Z — "Código único" (chave pra REGISTRO)

    if (tipoMedia === "album") {
      targetSheet = "Albuns";
      commentSheet = "Comentarios_Albuns";
      colTopicIdIndex = 1; // Coluna B — "ID do tópico"
      colTituloIndex = 6; // Coluna G — "Novo Nome"
      colRatingsIndex = 7; // Coluna H
      colAvgIndex = 8; // Coluna I
      colCodigoIndex = 11; // Coluna L — "Código único"
      // Pre-save (Gestão Pre save): o tópico do álbum é reservado/criado
      // JÁ na criação da campanha, bem antes do álbum existir de verdade
      // em "Albuns" — comentários ficam travados até o dia do lançamento
      // (regra explícita do usuário). Checa isso ANTES de gravar qualquer
      // coisa, pra nunca deixar passar um comentário num álbum que ainda
      // nem foi lançado de verdade.
      const lockPreSave = await getPreSaveLockParaTopico(topicIdClean);
      if (lockPreSave) {
        return new Response(
          JSON.stringify({
            success: false,
            error: `Comentários travados: "${lockPreSave.albumTituloFull}" ainda está em campanha de pre-save (lançamento em ${lockPreSave.dataLancamento}).`,
          }),
          { status: 403, headers: { "Content-Type": "application/json" } },
        );
      }
    } else if (tipoMedia === "video" || tipoMedia === "music-video") {
      // "Videos"/"Comentarios_Videos" não existem mais — Vídeos e Music
      // Videos foram consolidados em "Music Videos"/"Comentarios_MV". A
      // coluna B dessa aba é o TÍTULO do tópico, não o ID — o ID único de
      // verdade é a coluna F ("message_thread_id"). Colunas de nota: N =
      // Likes por jogador (13), O = Média Likes (14).
      targetSheet = "Music Videos";
      commentSheet = "Comentarios_MV";
      colTopicIdIndex = 5; // Coluna F — "message_thread_id"
      colTituloIndex = 1; // Coluna B — Título do tópico
      colRatingsIndex = 13; // Coluna N (0-based 13)
      colAvgIndex = 14; // Coluna O (0-based 14)
      colCodigoIndex = 20; // Coluna U — "Código único" (mesmos códigos de EDIÇÃO CHARTS)
    }

    // Título "oficial" pro Audit Log — resolvido pelo ID único (topicId) da
    // linha certa na planilha, não pelo título que o cliente mandou. O
    // cliente pode estar com uma versão desatualizada em cache (ex: título
    // mudou depois de um feat. ser adicionado), e nesse caso o registro em
    // REGISTRO saía com o título errado. Só cai pro título do cliente se o
    // topicId não bater com nenhuma linha (nunca bloqueia o registro).
    let tituloOficial = titleClean;
    // Código único (Z/L/U conforme a aba) — chave real pro casamento com
    // EDIÇÃO CHARTS/EDIÇÃO CHARTS ÁLBUMS em registrarAuditLog. Vazio quando a
    // linha ainda não tem código preenchido (registrarAuditLog cai pro
    // fallback por título nesse caso).
    let codigoUnico = "";
    // Dados da linha achada em `targetSheet` (se achou) — só o necessário
    // pra resolver o topicId estável ANTES de salvar o comentário (passo
    // 2). Tudo que depende disso mas NÃO precisa bloquear a resposta (nota/
    // média, notificação, título "real" por código único) foi empurrado pro
    // passo 3, em background.
    let rowDataEncontrada: string[] | null = null;
    let foundRowIndex = -1;
    let topicIdJaTinha = "";
    // Só vídeo (ver bloco "1a" abaixo): a leitura de "Music Videos" deu
    // certo? E o ID novo (linha sem F) já foi gravado e confirmado?
    let leituraVideoOk = false;
    let idVideoNovoGravado = false;
    // A leitura da aba da mídia deu certo (vale pra qualquer tipo)?
    let leituraLinhasOk = false;

    // 1. Achar a linha e resolver o topicId estável — único trecho que
    // PRECISA terminar antes de salvar o comentário (passo 2), porque o
    // comentário é gravado com esse id. Isolado num try/catch pra uma falha
    // aqui (ex: título sem match nenhum) nunca impedir o passo 2. Pulado
    // inteiro pra respostas (isReply) — não rolam nota nem mexem na média.
    if (!isReply)
      try {
        // O maior índice de coluna usado por qualquer tipo de mídia é 25 (Z,
        // "Código único" de música) — o range default (A:ZZ, 702 colunas) lia
        // MUITO mais do que qualquer código aqui usa. Medido ao vivo: o
        // comentário em vídeo (aba "Music Videos", 764+ linhas) levava ~5.7s,
        // e essa única leitura era o maior custo isolado da requisição.
        // Restringir pra A:AA corta o volume de dados da resposta em ~26x.
        const rows = await googleSheetsService.principal.readValues(targetSheet, "A:AA");

        if (rows && rows.length > 0) {
          leituraVideoOk = true;
          leituraLinhasOk = true;
          // Busca pela coluna de ID do tópico certa pra essa aba (ver acima —
          // Music Videos usa uma posição diferente de Musicas/Albuns). Só cai
          // pra busca por título (substring, menos confiável) se o topicId não
          // vier.
          const candidatosId = idsCandidatosDoTopico(topicIdClean, tipoMedia);
          if (candidatosId.length > 0) {
            for (let i = 1; i < rows.length; i++) {
              if (candidatosId.includes(normalizeComparison(rows[i][colTopicIdIndex] || ""))) {
                foundRowIndex = i + 1; // A1 row number (1-based)
                break;
              }
            }
          }

          // CORRIGIDO (2026-12-02, "recebi notificação de comentário mas não
          // vejo no fórum" — Rayna, "Dancing with a Stranger"): o fallback
          // antigo procurava o título como SUBSTRING da linha inteira e
          // ficava com a PRIMEIRA linha que batesse. O título que o app
          // manda vem sem o "Artista - " ("Dancing with a Stranger"), então
          // a faixa de álbum de mesmo nome (pendente, mais acima na planilha)
          // ganhava do single — o comentário e a notificação iam pro tópico
          // da faixa, que nem aparece na lista do Fórum. Agora só aceita
          // título EXATO na coluna de título e só quando sobra UMA linha
          // (preferindo a publicada, com tópico); senão não adivinha.
          if (foundRowIndex === -1) {
            foundRowIndex = acharLinhaPorTituloExato(
              rows,
              titleClean,
              colTituloIndex,
              colTopicIdIndex,
              targetSheet,
            );
          }

          if (foundRowIndex > 0) {
            const rowData = rows[foundRowIndex - 1] || [];
            rowDataEncontrada = rowData;
            const tituloDaLinha = normalizeText(rowData[colTituloIndex]);
            if (tituloDaLinha) tituloOficial = tituloDaLinha;
            codigoUnico = normalizeText(rowData[colCodigoIndex]);

            // BUG ESTRUTURAL confirmado em 2026-09-11 (ex: "CURSED BLESSED"):
            // quando a linha não tem "ID do tópico" preenchido, o cliente
            // manda um id sintético baseado na POSIÇÃO da linha na planilha
            // (ex: "musicas_idx416") — instável: se uma linha for inserida
            // acima depois, a posição muda e os comentários já salvos com o
            // id antigo ficam órfãos (o app não acha mais nenhum comentário
            // pra essa música, mesmo tendo vários). Corrige na raiz: assim
            // que alguém comenta uma mídia sem "ID do tópico" ainda, gera um
            // id estável de verdade AQUI (a GRAVAÇÃO na planilha acontece em
            // background no passo 3 — só precisa existir em memória a tempo
            // de salvar o comentário com ele).
            topicIdJaTinha = normalizeText(rowData[colTopicIdIndex]);
            if (!topicIdJaTinha) {
              const prefixo =
                tipoMedia === "album"
                  ? "album"
                  : tipoMedia === "video" || tipoMedia === "music-video"
                    ? "video"
                    : "musica";
              topicIdClean = `${prefixo}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            } else if (normalizeComparison(topicIdJaTinha) !== normalizeComparison(topicIdClean)) {
              // A linha foi achada (por ID batendo OU por fallback de título) e
              // JÁ tem um ID de tópico próprio — mas diferente do que o
              // cliente mandou. Sem isso, um cliente com cache velho (ex: um
              // id_do_topico sintético antigo, tipo "videos_idx215", gerado
              // antes da linha ganhar o ID real) salvava o comentário E
              // disparava a notificação com o ID ERRADO — órfão pra sempre,
              // já que a partir daqui ninguém mais casa esse id com nada.
              // A linha da planilha é a fonte da verdade: sempre usa o ID
              // real dela daqui pra frente (comentário e notificação).
              topicIdClean = topicIdJaTinha;
            }
          }
        }
      } catch (err) {
        console.warn("[ForumController] Erro ao achar linha/resolver topicId:", err);
      }

    // 1a. Vídeo: NUNCA gravar comentário com um ID de tópico que nenhuma
    // linha de "Music Videos" tem (pedido explícito do usuário em
    // 2026-11-13, "não podemos perder registros"). Investigação dos 13
    // comentários órfãos de Comentarios_MV achou 3 caminhos, todos aqui:
    //   (a) vídeo não achado (ID sintético "videos_idx215", ID da mensagem
    //       no lugar do tópico, "1638") -> comentário salvo com um ID que
    //       não pertence a nada;
    //   (b) linha sem ID (F vazia) -> o ID novo era gerado aqui mas só
    //       GRAVADO em background, sem checar se deu certo. Falhou (cota do
    //       Sheets) = comentário salvo com ID que a linha não tem, e o
    //       PRÓXIMO comentário gerava OUTRO ID — "tá comendo meus
    //       comentários" (Alchimia, 26-27/10: o ID k8usr6 nasceu no
    //       segundo exato do comentário do Daniel);
    //   (c) dois comentários simultâneos numa linha sem ID gerando IDs
    //       diferentes (o 2º sobrescrevia o 1º).
    // Agora: (a) recusa com erro claro (nada é salvo, o jogador reenvia);
    // (b)/(c) grava o ID na hora, relê a célula pra confirmar e, se outro
    // comentário chegou primeiro, usa o ID que ficou lá.
    if ((tipoMedia === "video" || tipoMedia === "music-video") && !isReply) {
      const idSintetico = !topicIdClean || /(^|_)idx\d+$/i.test(topicIdClean);
      if (foundRowIndex === -1 && (leituraVideoOk || idSintetico)) {
        return new Response(
          JSON.stringify({
            success: false,
            error:
              "Não encontrei esse vídeo no catálogo (a página pode estar desatualizada). Recarregue a página e envie o comentário de novo — ele NÃO foi salvo.",
          }),
          { status: 409, headers: { "Content-Type": "application/json" } },
        );
      }
      if (foundRowIndex > 0 && !topicIdJaTinha) {
        const celula = `${colIndexToA1Letter(colTopicIdIndex)}${foundRowIndex}`;
        const atual = normalizeText(
          (await googleSheetsService.principal.readValues(targetSheet, celula).catch(() => []))?.[0]?.[0],
        );
        if (atual) {
          topicIdClean = atual; // outro comentário gravou o ID primeiro — usa o dele
          idVideoNovoGravado = true;
        } else {
          const gravou = await googleSheetsService.principal
            .updateValues(targetSheet, celula, [[topicIdClean]])
            .catch(() => false);
          const confirmado = gravou
            ? normalizeText(
                (await googleSheetsService.principal.readValues(targetSheet, celula).catch(() => []))?.[0]?.[0],
              )
            : "";
          if (!confirmado) {
            return new Response(
              JSON.stringify({
                success: false,
                error:
                  "Não consegui registrar o tópico desse vídeo agora (falha na planilha). Tente enviar de novo em alguns segundos — o comentário NÃO foi salvo.",
              }),
              { status: 503, headers: { "Content-Type": "application/json" } },
            );
          }
          topicIdClean = confirmado;
          idVideoNovoGravado = true;
        }
      }
    }

    // 1b. Fallback pro D1 — SÓ pra música (Fórum > Músicas é a única parte
    // já migrada; vídeo/álbum continuam 100% Sheets, sem fallback aqui).
    // BUG REAL confirmado em produção (Chris comentou em "nostalgic
    // traveller" antes da correção retroativa de Musicas; TED, EMP945,
    // 2026-10-17): quando a linha de Musicas está ausente/vazia no Sheets
    // (mesma classe "escrita fantasma" já documentada), a busca acima
    // nunca encontra a linha — foundRowIndex fica -1 pra sempre, e isso
    // pulava TODO o passo 3 (nota, notificação, Audit Log em REGISTRO,
    // prestígio) em silêncio: o comentário salvava normal (passo 2, que
    // não depende disso), mas o jogador nunca recebia o registro/prestígio
    // do comentário, e a linha correspondente em REGISTRO simplesmente não
    // existia. Com o D1 confirmado confiável mesmo quando o Sheets falha
    // (ver fix do tópico do TED), busca por lá só o necessário pro Audit
    // Log/prestígio — não escreve nada no Sheets a partir daqui (nota/
    // média ficam indisponíveis sem uma linha real pra gravar; o Audit Log
    // e o prestígio não dependem de linha no Sheets).
    let usouApenasD1 = false;
    let artistaD1 = "";
    if (!isReply && tipoMedia === "musica" && foundRowIndex === -1) {
      try {
        const db = getCatalogoDb();
        if (db) {
          const result = await db
            .prepare("SELECT codigo_unico, titulo, artista FROM musicas WHERE id_topico = ?")
            .bind(topicIdClean)
            .all<{ codigo_unico: string; titulo: string; artista: string }>()
            .catch(() => null);
          const row = result?.results?.[0];
          if (row?.codigo_unico) {
            codigoUnico = row.codigo_unico;
            tituloOficial = row.titulo || tituloOficial;
            artistaD1 = normalizeText(row.artista || "");
            usouApenasD1 = true;
          }
        }
      } catch (err) {
        console.warn("[ForumController] Erro no fallback D1 (comentário em música):", err);
      }
    }

    // 1c. Música: nunca gravar comentário num tópico que não existe (nem na
    // planilha, nem no D1). Antes ele era salvo assim mesmo — e o jogador
    // dono recebia a notificação de um comentário que ninguém consegue ver
    // em tópico nenhum. Mesmo critério já usado pra vídeo (1a): recusa com
    // erro claro, nada é salvo, o jogador recarrega e reenvia.
    if (
      !isReply &&
      tipoMedia === "musica" &&
      foundRowIndex === -1 &&
      !usouApenasD1 &&
      leituraLinhasOk
    ) {
      return new Response(
        JSON.stringify({
          success: false,
          error:
            "Não consegui identificar essa música no catálogo (a página pode estar desatualizada). Recarregue a página e envie o comentário de novo — ele NÃO foi salvo.",
        }),
        { status: 409, headers: { "Content-Type": "application/json" } },
      );
    }

    // 2. Salvar comentário na aba de comentários correspondente — É O
    // CAMINHO CRÍTICO da resposta: só depende da leitura+resolução do
    // topicId acima, nunca da nota/média, notificação ou Audit Log (passo
    // 3, abaixo, roda em background). Isso existe porque a cadeia completa
    // de chamadas sequenciais ao Sheets (nota/média + Audit Log lendo
    // EDIÇÃO CHARTS/REGISTRO inteiros) já causou o Worker estourar o tempo
    // de resposta e o Cloudflare devolver sua própria página de erro (HTML)
    // no lugar do JSON — sintoma "Unexpected token '<'" confirmado ao vivo
    // mais de uma vez, com o comentário às vezes nem chegando a ser salvo.
    const nowStr = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
    // Linha real onde o comentário caiu — permite reagir com emoji
    // imediatamente após publicar, direto no fluxo do comentário, sem
    // precisar reler a aba pra descobrir a linha depois.
    const newRowIndex = await gravarComentario(
      commentSheet,
      buildCommentRow(tipoMedia, {
        topicId: topicIdClean,
        jogadorId: jogadorIdClean,
        playerClean,
        comentario: comentario.trim(),
        nowStr,
        replyTo: (replyTo || "").trim(),
        semAvaliacao,
      }),
    ).catch((err) => {
      console.warn(`[ForumController] Não foi possível salvar em ${commentSheet}:`, err);
      return null;
    });
    invalidarCacheComentariosForum();
    // A resposta pronta do tópico fica 20 s na borda: quem comenta não pode esperar esses 20 s pra ver o comentário
    // em outro aparelho (ver cacheRespostaTopico).
    void esquecerRespostaDoTopico(topicIdClean);

    // EXIGÊNCIA do usuário (regra permanente desta sessão): uma ação nunca
    // pode reportar sucesso quando a escrita real na planilha falhou — era
    // exatamente isso que fazia comentários "sumirem" (o jogador via "sucesso"
    // e seguia em frente, mas a linha nunca existiu). gravarComentario() já
    // tenta 3x via appendRow nativo (ver comentário lá); null aqui significa
    // falha definitiva de verdade, não colisão — erro real pro jogador, com
    // instrução clara de reenviar, em vez de um "sucesso" fingido.
    if (newRowIndex === null) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Não consegui salvar seu comentário agora (falha na planilha). Tente enviar de novo em alguns segundos.",
        }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }

    // Espelha no D1 (Fase 1 da migração, ver catalogoDbService.ts) — nunca
    // bloqueia nem falha o comentário (Sheets já é a resposta real acima);
    // só funciona se a mídia já tiver sido migrada pro D1 (FK), senão
    // ignora silenciosamente.
    runInBackground(ctx, () =>
      insertComentarioD1({
        midiaId: topicIdClean,
        jogadorId: jogadorIdClean,
        jogadorNome: playerClean,
        texto: comentario.trim(),
      }),
    );

    // Espelha também na tabela D1 dedicada `comentarios_musicas` (ver
    // comentariosMusicasDbService.ts) — só pra música. `musica_id` é o
    // Código único, não o ID do tópico — precisa resolver pela tabela
    // `musicas` antes do insert; sem match (música ainda não espelhada lá),
    // pula em silêncio, igual insertComentarioD1 acima.
    //
    // AGORA SÍNCRONO (2026-11-04, parte do caminho rápido de leitura em
    // getEmpirePlayForumTopicController): esse insert era "dispara e
    // esquece" (runInBackground) — o comentário podia aparecer pro autor
    // antes do D1 saber que ele existe, e se outro jogador abrisse o
    // tópico nesse meio-tempo pelo caminho rápido (que só confia no D1
    // quando ele já tem 1+ linha), via o comentário anterior mas não esse.
    // Esperar aqui garante que, assim que a resposta sai, o D1 já reflete
    // o comentário novo — nunca mais uma corrida entre "salvei" e "o
    // caminho rápido já sabe disso". Nunca lança: falha aqui vira só um
    // aviso (o comentário real já está salvo no Sheets, que é a fonte
    // certa) e o caminho rápido simplesmente cai pro Sheets pra esse
    // tópico até a próxima sincronização.
    if (tipoMedia === "musica") {
      try {
        const db = getCatalogoDb();
        if (db) {
          const result = await db
            .prepare("SELECT codigo_unico FROM musicas WHERE id_topico = ?")
            .bind(topicIdClean)
            .all<{ codigo_unico: string }>()
            .catch(() => null);
          // Primeiro comentário de uma música sem tópico: o id acabou de ser
          // gerado (passo 1) e o D1 só fica sabendo dele no passo 3 — sem o
          // Código único da própria linha aqui, esse comentário nunca
          // entrava no D1 e sumia do caminho rápido assim que o 2º chegava.
          const musicaId = result?.results?.[0]?.codigo_unico || codigoUnico;
          if (!musicaId) {
            await marcarTopicoD1Incompleto("musica", topicIdClean);
          } else {
            await buildComentarioMusicaInsertStatement(db, {
              musicaId,
              jogadorId: jogadorIdClean || null,
              jogadorNome: playerClean || null,
              comentario: comentario.trim(),
              reacoesJson: null,
              dataHora: nowStr,
              replyTo: idRespostaD1(replyTo),
              idTopico: topicIdClean,
            }).run();
          }
        }
      } catch (err) {
        console.warn("[ForumController] Falha ao espelhar comentário em comentarios_musicas (D1):", err);
        await marcarTopicoD1Incompleto("musica", topicIdClean);
      }
    }

    // Espelha também em `comentarios_albuns` (ver comentariosAlbunsDbService.ts)
    // — mesmo motivo e mesmo caráter síncrono do bloco de música acima (parte
    // do caminho rápido de leitura em getEmpirePlayForumTopicController, pra
    // álbum). Diferente de música, não precisa resolver "código único"
    // nenhum: a chave já é o próprio topicId (estável, resolvido acima no
    // passo 1). Nunca lança: falha aqui é só aviso, o comentário real já
    // está salvo no Sheets (fonte certa) e o caminho rápido cai pro Sheets
    // pra esse tópico até a próxima migração/sincronização.
    if (tipoMedia === "album") {
      try {
        const db = getCatalogoDb();
        if (db) {
          await buildComentarioAlbumInsertStatement(db, {
            albumTopicId: topicIdClean,
            jogadorId: jogadorIdClean || null,
            jogadorNome: playerClean || null,
            comentario: comentario.trim(),
            reacoesJson: null,
            dataHora: nowStr,
            replyTo: idRespostaD1(replyTo),
          }).run();
        }
      } catch (err) {
        console.warn("[ForumController] Falha ao espelhar comentário em comentarios_albuns (D1):", err);
        await marcarTopicoD1Incompleto("album", topicIdClean);
      }
    }

    // Spotlight Banner (Market): se esse comentário veio de alguém que
    // clicou num banner ligado a esse tópico, libera o bônus de playlist
    // mínima. Nunca bloqueia nem falha o comentário.
    runInBackground(ctx, () => processarComentarioParaBanner(jogadorIdClean, topicIdClean));

    // 3. EXIGÊNCIA DO USUÁRIO (2026-11-04, caso Weuller/"I Am Hollywood" +
    // Cowboy Fresh: comentou e nunca foi gravado em REGISTRO, nenhum jeito
    // de saber ou tentar de novo): o comentário só pode ser confirmado pro
    // jogador se o Audit Log em REGISTRO realmente aconteceu. Antes, essa
    // gravação inteira (topicId, nota/média, título oficial, REGISTRO,
    // prestígio) rodava em background DEPOIS da resposta "sucesso" já ter
    // saído (ctx.waitUntil) — pensado pra nunca travar a resposta do
    // comentário sob pico (ver histórico abaixo), mas isso tem o preço de
    // deixar o jogador achando que funcionou enquanto o ponto se perde em
    // silêncio se REGISTRO falhar. Decisão explícita: aceitar esse risco de
    // volta (resposta mais lenta, exposta ao mesmo limite de CPU já visto
    // antes) em troca de nunca mais confirmar um comentário que não virou
    // ponto de verdade. Se REGISTRO falhar, desfaz o comentário (apaga a
    // linha recém-criada) e devolve erro pedindo reenvio — nunca um
    // "sucesso" fingido. Pulado pra respostas (isReply), que nunca geram
    // ponto/registro mesmo.
    if (!isReply && ((foundRowIndex > 0 && rowDataEncontrada) || usouApenasD1)) {
      const rowData = rowDataEncontrada;

      // Título "real" por código único ANTES do Audit Log (precisa do nome
      // certo pra achar a linha certa em EDIÇÃO CHARTS) — só existe linha de
      // planilha pra resolver isso quando `rowData` existe; no fallback D1
      // (usouApenasD1), tituloOficial já veio certo direto do D1 acima.
      if (!semAvaliacao && rowData && tipoMedia !== "album" && codigoUnico) {
        const tituloReal = await resolverTituloPorCodigoUnico(codigoUnico);
        if (tituloReal) tituloOficial = tituloReal;
      }

      // Sem avaliação: nada vai para o REGISTRO (decisão do dono, 06/12).
      const registrouComSucesso = semAvaliacao || await registrarAuditLog({
        nomeJogador: playerClean,
        titulo: tituloOficial,
        tipo:
          tipoMedia === "album"
            ? "COMENTÁRIOS (TODOS OS TIPOS DE ÁLBUM)"
            : "COMENTÁRIOS (SINGLES, VÍDEOS, MÚSICAS)",
        isAlbum: tipoMedia === "album",
        codigoUnico,
      });

      if (!registrouComSucesso) {
        await googleSheetsService.principal.deleteRows(commentSheet, [newRowIndex]).catch((err) => {
          console.warn("[ForumController] Falha ao desfazer comentário após erro de registro:", err);
        });
        invalidarCacheComentariosForum();
        return new Response(
          JSON.stringify({ success: false, error: "A fama atrapalhou o caminho, tente novamente." }),
          { status: 500, headers: { "Content-Type": "application/json" } },
        );
      }

      // Álbum no primeiro mês (28 dias do lançamento, Albuns!A): linha extra
      // em REGISTRO com a categoria pelo nº de faixas (ver
      // registroAlbumFaixas.ts). Bônus em background: se falhar, nunca
      // desfaz o comentário — vira pendência reenviável pelo admin.
      if (!semAvaliacao && tipoMedia === "album" && rowData && codigoUnico) {
        const dataLancamento = normalizeText(rowData[0]);
        runInBackground(ctx, () =>
          registrarLinhaCategoriaAlbum({
            jogador: playerClean,
            album: tituloOficial,
            codigoUnico,
            dataLancamento,
          }),
        );
      }

      // Prestígio é bônus, não é "o registro" que travou o caso original —
      // continua best-effort em background, nunca bloqueia nem desfaz o
      // comentário (ele já está confirmado: REGISTRO, a parte que importava
      // de verdade, já aconteceu de verdade acima).
      if (!semAvaliacao)
        runInBackground(ctx, () =>
          somarPrestigio({ telegramId: jogadorIdClean, usuario: playerClean }, "comentario"),
        );

      // Resto (topicId novo, sincronização D1, nota/média, notificação do
      // dono do artista) continua em background — nunca foi a causa do
      // problema relatado e manter síncrono aqui só multiplicaria o risco
      // de CPU sem necessidade.
      runInBackground(ctx, async () => {
        if (rowData) {
          if (!topicIdJaTinha && !idVideoNovoGravado) {
            const colTopicLetter = colIndexToA1Letter(colTopicIdIndex);
            await googleSheetsService.principal
              .updateValues(targetSheet, `${colTopicLetter}${foundRowIndex}`, [[topicIdClean]])
              .catch((err) =>
                console.warn("[ForumController] Falha ao gravar novo ID do tópico:", err),
              );
            // CAUSA RAIZ REAL do "comentário some"/"0 comentários" recorrente
            // (não a staleness em geral — ESTE é o momento exato em que ela
            // nasce pra música): esse topicId novo só ia pro Sheets, nunca
            // pro D1 (`midia.id_topico`), que é de onde
            // getEmpirePlayForumTopicController lê pra abrir o tópico
            // (ver empirePlayController.ts, readMusicasFromD1 — usado por
            // performance). D1 ficava com id_topico vazio/antigo pra sempre
            // nessa linha, enquanto TODO comentário (este e os próximos)
            // salva contra o id novo — a busca de comentário pelo id do D1
            // nunca batia. A tentativa anterior de corrigir isso relendo a
            // aba Musicas inteira (ao vivo, a cada tópico aberto) causou um
            // problema pior: estourava o limite de CPU do Worker (erro
            // Cloudflare 1102), derrubando o tópico inteiro pra QUALQUER
            // música, não só as afetadas. Correção definitiva de verdade:
            // sincroniza o D1 só nesse evento raro (1x por música, na
            // primeira vez que alguém comenta nela), não numa leitura cara
            // repetida em toda visita — nunca mais os dois ficam
            // dessincronizados, e o custo é zero no caminho quente de leitura.
            // BUG REAL descoberto ao vivo em produção (2026-11-04, "Nobody's
            // Wife"/Jessica Johnson, mesmo depois do fix de ontem): esse
            // UPDATE gravava na tabela `midia` — mas getEmpirePlayForumTopicController
            // (readMusicasFromD1 acima) lê da tabela DEDICADA `musicas`
            // (musicasDbService.ts), não de `midia`. São duas tabelas D1
            // diferentes pra música (histórico: `midia` é a mais antiga,
            // genérica pra música/vídeo/álbum; `musicas` é a dedicada, criada
            // depois — ver comentário em gestaoController.ts linha ~19). O
            // sync de ontem gravava na tabela errada: continuava sem efeito
            // nenhum na leitura real do fórum, só que agora silenciosamente
            // (sem erro, porque a tabela `midia` existe e o UPDATE "funciona",
            // só que ninguém lê de lá pra música). Só "música" usa D1 nessa
            // leitura (vídeo/álbum sempre leem direto do Sheets, ver
            // readMusicasFromD1 x sheetMedia === "Musicas" em
            // empirePlayController.ts) — por isso agora só grava na tabela
            // `musicas`, não mais em `midia`.
            if (tipoMedia === "musica" && codigoUnico) {
              const db = getCatalogoDb();
              if (db) {
                await db
                  // Versões da mesma música repetem o código: só grava o
                  // tópico se houver UMA única versão desse código ainda sem
                  // tópico (senão daria o mesmo tópico a todas). A chave da
                  // linha passa a ser o tópico (ver chaveMusica).
                  .prepare(
                    `UPDATE musicas SET id_topico = ?1, chave = 't:' || ?1
                     WHERE codigo_unico = ?2 AND coalesce(trim(id_topico), '') = ''
                       AND (SELECT count(*) FROM musicas WHERE codigo_unico = ?2 AND coalesce(trim(id_topico), '') = '') = 1
                       AND NOT EXISTS (SELECT 1 FROM musicas WHERE chave = 't:' || ?1)`,
                  )
                  .bind(topicIdClean, codigoUnico)
                  .run()
                  .catch((err) =>
                    console.warn("[ForumController] Falha ao sincronizar id_topico no D1 (musicas):", err),
                  );
              }
            }
          }

          // Sem avaliação: não entra nas notas nem na média (o id do tópico acima é gravado igual).
          if (semAvaliacao) return;
          const currentRatings = rowData[colRatingsIndex] || "";
          const updatedRatings = currentRatings.trim()
            ? `${currentRatings.trim()}, ${playerClean}: ${score}`
            : `${playerClean}: ${score}`;
          const newAvg = calculateAverageFromRatings(updatedRatings);
          const ratingColLetter = colIndexToA1Letter(colRatingsIndex);
          const avgColLetter = colIndexToA1Letter(colAvgIndex);

          // Rating por jogador e média sempre ficam em colunas adjacentes
          // (N/O, H/I, V/W conforme a aba) — uma updateValues só cobrindo o
          // intervalo, em vez de duas chamadas sequenciais. Falha aqui não
          // pode mais derrubar o resto da tarefa (antes, um erro nessa
          // escrita pulava a notificação do dono, que vinha logo depois).
          await googleSheetsService.principal
            .updateValues(
              targetSheet,
              `${ratingColLetter}${foundRowIndex}:${avgColLetter}${foundRowIndex}`,
              [[updatedRatings, String(newAvg)]],
            )
            .catch((err) => console.warn("[ForumController] Falha ao gravar nota/média:", err));
        }
      });
    }

    // Notifica o dono do artista comentado (ex: "Alan comentou Marilyn
    // Monroe" pra quem é dono de Rose Thompson) — nunca a si mesmo.
    // CORRIGIDO (2026-11-17, "parou de notificar quem comenta no trabalho
    // dos outros"): a notificação ficava DENTRO do bloco de nota/média, que
    // só roda quando a música foi achada na planilha (rowData) — então
    //   - música que só existe no D1 (caminho usouApenasD1) nunca notificava;
    //   - respostas (isReply) nunca notificavam;
    //   - qualquer erro ao gravar a nota/média pulava a notificação.
    // Agora é uma tarefa própria, independente de tudo isso.
    runInBackground(ctx, () =>
      notificarDonoDoArtistaDoTopico({
        tipoMedia,
        rowData: rowDataEncontrada,
        artistaD1,
        tituloOficial: tituloOficial || titleClean,
        topicId: topicIdClean,
        autorId: jogadorIdClean,
        autorNome: playerClean,
        comentario: comentario.trim(),
      }),
    );

    return new Response(
      JSON.stringify({
        success: true,
        data: {
          tipoMedia,
          tituloMedia: titleClean,
          nomeJogador: playerClean,
          notaCalculada: semAvaliacao ? null : score,
          semAvaliacao,
          rowIndex: newRowIndex,
          sheetComments: newRowIndex ? commentSheet : null,
          mensagem: semAvaliacao ? "Comentário publicado (sem avaliação)." : "Comentário e avaliação processados com sucesso!",
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (error: any) {
    console.error("[createCommentController] Erro:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Erro interno ao processar comentário.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

/** Aba de comentários de cada tipo, com a coluna da data (as abas não usam o mesmo esquema). */
const ABA_DE_COMENTARIO = {
  musica: { aba: "Comentarios_Musicas", colunaData: 5 },  // F
  video: { aba: "Comentarios_MV", colunaData: 4 },        // E
  album: { aba: "Comentarios_Albuns", colunaData: 4 },    // E
} as const;
export type TipoComentarioAba = keyof typeof ABA_DE_COMENTARIO;
const TODAS_AS_ABAS = Object.keys(ABA_DE_COMENTARIO) as TipoComentarioAba[];

/**
 * Comentários de UMA aba, já no formato da resposta.
 *
 * Fase D, Task 3 (achado A2): a aba é lida em `A:G` (a resposta só usa A..G) e a aba `Usuários` não é lida aqui — a
 * foto de quem comentou vem do mapa em cache de 10 min (`fotoPerfilPorId.ts`), que quem troca a própria foto
 * invalida na hora.
 *
 * replyTo SEMPRE em G (índice 6, dedicada) nas 3 abas — antes colidia com a coluna de Reações (bug confirmado em
 * 2026-10-06, ver buildCommentRow).
 */
/** Linhas (sem o cabeçalho) viram comentários. `numeroDaLinha` dá o id, que precisa ser o MESMO da aba. */
function linhasViramComentarios(
  tipo: TipoComentarioAba,
  colunaData: number,
  linhas: string[][],
  fotoPorJogadorId: Map<string, string>,
  numeroDaLinha: (indice: number, linha: string[]) => number,
): ComentarioProcessado[] {
  return linhas.map((r, idx) => {
    const jogadorId = r[1] || "";
    return {
      id: `${tipo}_${numeroDaLinha(idx, r)}`,
      tipo,
      topicId: r[0] || "",
      jogadorId,
      jogador: r[2] || "",
      comentario: r[3] || "",
      data: r[colunaData] || "",
      replyTo: r[6] || "",
      foto: fotoPorJogadorId.get(jogadorId) || "",
    };
  });
}

/**
 * Os comentários de UM tópico lidos do espelho da aba (abas_espelho) — zero Google, consulta indexada.
 *
 * `null` = não dá pra usar o espelho agora (aba não espelhada, ou a marca de confiança não está de pé): quem chama
 * lê da planilha. Lista VAZIA é resposta de verdade ("este tópico não tem comentário"), e é justamente o caso que
 * antes custava mais caro de responder.
 *
 * Usado pelo caminho rápido do tópico (empirePlayController) e pela reserva aqui — os dois têm de respeitar a
 * mesma marca, senão a reserva serviria uma lista velha quando o espelho estivesse atrasado.
 */
export async function comentariosDoTopicoPeloEspelho(
  tipo: TipoComentarioAba,
  topicId: string,
  fotoPorJogadorId: Map<string, string>,
): Promise<ComentarioProcessado[] | null> {
  const { aba } = ABA_DE_COMENTARIO[tipo];
  if (!ehAbaEspelhada(aba)) return null;
  if (!(await espelhoDeComentariosCompleto(tipo))) return null;
  const linhas = await linhasCruasDoTopicoNoEspelho(aba, topicId).catch(() => null);
  return linhas ? comentariosDasLinhasDoEspelho(tipo, linhas, fotoPorJogadorId) : null;
}

/** As linhas cruas do espelho (cabeçalho + as do tópico), como o D1 as guarda. */
export async function linhasCruasDoTopicoNoEspelho(
  aba: AbaEspelhada,
  topicId: string,
): Promise<LinhaEspelho[] | null> {
  const linhas = await linhasPorChaveD1Cru(aba, [topicId]);
  return linhas && linhas.length ? linhas : null;
}

export type LinhaEspelho = { linha: number; celulas_json: string };

/**
 * Linhas cruas do espelho viram os comentários da resposta. Separado da consulta de propósito: assim o caminho
 * rápido do tópico busca estas linhas na MESMA ida ao D1 que busca a música (db.batch), em vez de numa segunda
 * viagem. Cada ida ao D1 custa ~150 ms daqui do Brasil — o banco mora numa região só.
 */
export function comentariosDasLinhasDoEspelho(
  tipo: TipoComentarioAba,
  linhasCruas: LinhaEspelho[],
  fotoPorJogadorId: Map<string, string>,
): ComentarioProcessado[] {
  const { aba, colunaData } = ABA_DE_COMENTARIO[tipo];
  const lidas = linhasCruas
    .map((l) => {
      try {
        const celulas = JSON.parse(l.celulas_json) as string[];
        return Array.isArray(celulas) ? { linha: l.linha, celulas } : null;
      } catch {
        return null;
      }
    })
    .filter((x): x is { linha: number; celulas: string[] } => !!x && x.celulas.length > 0);
  const cabecalho = lidas.find((l) => l.linha === 1)?.celulas || [];
  const doTopico = lidas.filter((l) => l.linha !== 1).sort((a, b) => a.linha - b.linha);
  const base = linhasViramComentarios(
    tipo,
    colunaData,
    doTopico.map((d) => d.celulas),
    fotoPorJogadorId,
    (idx) => doTopico[idx].linha - 1,
  );
  // A coluna "Reações" é achada pelo CABEÇALHO (linha 1, que o espelho também guarda), nunca por posição fixa: ela
  // é criada sob demanda (ver ensureReactionsColumn) e fica em letras diferentes conforme a aba.
  const colReacoes = cabecalho.findIndex((c) => normalizeComparison(String(c ?? "")) === "reacoes");
  return base.map((c, idx) => {
    let reacoes: Record<string, string[]> = {};
    if (colReacoes >= 0) {
      try {
        const cru = doTopico[idx].celulas[colReacoes];
        const parsed = cru ? JSON.parse(cru) : null;
        if (parsed && typeof parsed === "object") reacoes = parsed as Record<string, string[]>;
      } catch {
        reacoes = {};
      }
    }
    return {
      ...c,
      // O número REAL da linha na aba: é o que reagir e editar usam pra achar o comentário.
      rowIndex: doTopico[idx].linha,
      sheetComments: aba,
      reactions: reacoes,
      reactedBy: reacoes,
    };
  });
}

async function comentariosDaAba(tipo: TipoComentarioAba, fotos: () => Promise<Map<string, string>>): Promise<ComentarioProcessado[]> {
  const guardado = comentariosProcessadosCache.get(tipo);
  if (guardado && guardado.expiresAt > Date.now()) return guardado.data;

  const { aba, colunaData } = ABA_DE_COMENTARIO[tipo];
  const [linhas, fotoPorJogadorId] = await Promise.all([
    googleSheetsService.principal.readValues(aba, "A:G").catch(() => [] as string[][]),
    fotos(),
  ]);
  const data: ComentarioProcessado[] =
    !linhas || linhas.length <= 1
      ? []
      : linhasViramComentarios(tipo, colunaData, linhas.slice(1), fotoPorJogadorId, (idx) => idx + 1);

  comentariosProcessadosCache.set(tipo, { data, expiresAt: Date.now() + COMENTARIOS_CACHE_TTL_MS });
  return data;
}

/** Sem `tipos`, lê as três abas (o resumo do Fórum precisa de todas). Com um tipo só, lê UMA aba. */
async function carregarTodosComentariosProcessados(tipos: TipoComentarioAba[] = TODAS_AS_ABAS): Promise<ComentarioProcessado[]> {
  // O mapa de fotos é pedido UMA vez por pedido, não uma por aba (ele tem cache próprio de 10 min, mas duas chamadas
  // no mesmo instante ainda leriam a aba `Usuários` duas vezes).
  let pedido: Promise<Map<string, string>> | null = null;
  const fotos = () => (pedido ??= fotosPorJogadorId());
  const partes = await Promise.all(tipos.map((t) => comentariosDaAba(t, fotos)));
  return partes.flat();
}

export async function getCommentsController(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const tituloParam = url.searchParams.get("titulo") || "";
  // O Fórum manda "idTopico" (reserva de fetchTopicComments) — antes só
  // "topicId" era lido, e a reserva caía no filtro por título, que compara
  // o título com o ID e nunca acha nada.
  const topicIdParam = tirarPrefixoSintetico(
    url.searchParams.get("topicId") || url.searchParams.get("idTopico") || "",
  );

  try {
    // IDs antigos numéricos ("201") se repetem entre música e vídeo — com o
    // tipo informado, só devolve comentários da aba certa. E, sabendo o tipo, lê SÓ a aba dele: ler as três pra
    // descartar duas era o grosso do custo desta rota (09/12).
    const tipoParam = (url.searchParams.get("tipoMedia") || "").trim().toLowerCase();
    const tipoAba = tipoParam === "music-video" ? "video" : tipoParam;
    const umTipo = tipoAba === "musica" || tipoAba === "video" || tipoAba === "album" ? (tipoAba as TipoComentarioAba) : null;

    // Caminho curto: tipo + tópico conhecidos e aba espelhada = só as linhas daquele tópico, direto do D1.
    if (umTipo && topicIdParam) {
      const doEspelho = await comentariosDoTopicoPeloEspelho(umTipo, topicIdParam, await fotosPorJogadorId()).catch(() => null);
      if (doEspelho) {
        return new Response(JSON.stringify({ success: true, data: doEspelho }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
    }

    let allComments = await carregarTodosComentariosProcessados(umTipo ? [umTipo] : undefined);

    if (topicIdParam) {
      const norm = normalizeComparison(topicIdParam);
      allComments = allComments.filter((c) => normalizeComparison(c.topicId) === norm);
    } else if (tituloParam) {
      const norm = normalizeComparison(tituloParam);
      allComments = allComments.filter((c) => normalizeComparison(c.topicId).includes(norm));
    }

    return new Response(
      JSON.stringify({
        success: true,
        data: allComments,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err.message || "Erro ao buscar comentários." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

/**
 * GET /api/forum/meus-comentarios?tgId=...
 * Devolve só os IDs de tópico (coluna "ID do tópico"/message_thread_id, o
 * mesmo valor exposto como `telegramTopicId` pelos endpoints de listagem do
 * fórum) em que o jogador já comentou — usado pra marcar um "✓ você
 * comentou" na listagem, sem precisar carregar o comentário inteiro de cada
 * tópico.
 */
export async function getMeusComentariosController(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const tgId = (url.searchParams.get("tgId") || "").trim();
    if (!tgId) {
      return new Response(JSON.stringify({ success: false, error: "tgId é obrigatório." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Fase D, Task 3: `A:H` em vez da aba inteira. Esta rota só olha A (tópico),
    // B (jogador) e, dentro de `contaComoComentado`, G (resposta) e H (marca de
    // "sem avaliação") — nada depois de H. Mesmo número de chamadas, uma fração
    // dos dados nas três abas mais compridas do app.
    const [musicaComments, mvComments, albumComments] = await Promise.all([
      googleSheetsService.principal.readValues("Comentarios_Musicas", "A:H").catch(() => []),
      googleSheetsService.principal.readValues("Comentarios_MV", "A:H").catch(() => []),
      googleSheetsService.principal.readValues("Comentarios_Albuns", "A:H").catch(() => []),
    ]);

    const normTg = normalizeComparison(tgId);
    const topicIds = new Set<string>();
    for (const rows of [musicaComments, mvComments, albumComments]) {
      if (!rows || rows.length <= 1) continue;
      for (const r of rows.slice(1)) {
        const topicId = (r[0] || "").trim();
        const jogadorId = (r[1] || "").trim();
        if (topicId && normalizeComparison(jogadorId) === normTg && contaComoComentado(r)) topicIds.add(topicId);
      }
    }

    return new Response(JSON.stringify({ success: true, data: Array.from(topicIds) }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[getMeusComentariosController] Erro:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Erro ao buscar seus comentários.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

export interface EditCommentBody {
  sheetComments: string;
  rowIndex: number;
  jogadorId: string;
  novoTexto: string;
}

// Coluna do texto do comentário — igual nas três abas (ver buildCommentRow
// acima: A-D pra Comentarios_Musicas, A-E pras outras, mas o comentário
// sempre cai na D).
const COMMENT_TEXT_COLUMN: Record<string, string> = {
  Comentarios_Musicas: "D",
  Comentarios_MV: "D",
  Comentarios_Albuns: "D",
};

/**
 * POST /api/forum/comment-edit
 * Só quem escreveu o comentário (coluna B — ID do jogador) pode editá-lo.
 */
export async function editCommentController(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as EditCommentBody;
    const { sheetComments, rowIndex, jogadorId, novoTexto } = body;

    const col = COMMENT_TEXT_COLUMN[sheetComments];
    if (!col || !rowIndex || rowIndex < 2 || !jogadorId || !novoTexto?.trim()) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Parâmetros inválidos pra editar este comentário.",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    const ownerRows = await googleSheetsService.principal.readValues(
      sheetComments,
      `B${rowIndex}:B${rowIndex}`,
    );
    const ownerId = (ownerRows?.[0]?.[0] || "").trim();
    if (!ownerId || ownerId !== jogadorId.trim()) {
      return new Response(
        JSON.stringify({ success: false, error: "Você só pode editar seus próprios comentários." }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      );
    }

    await googleSheetsService.principal.updateValues(sheetComments, `${col}${rowIndex}`, [
      [novoTexto.trim()],
    ]);
    invalidarCacheComentariosForum();

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[editCommentController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao editar comentário." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

export interface ToggleReactionBody {
  // Nome exato da aba de comentários e a linha real nela — ambos vêm do
  // próprio comentário retornado por getEmpirePlayForumTopicController
  // (campos rowIndex/sheetComments), nunca inventados pelo cliente.
  sheetComments: string;
  rowIndex: number;
  emoji: string;
  jogadorId: string;
}

// Colunas de reação por aba — logo após as colunas já mapeadas de cada uma
// (Comentarios_Musicas tem A-D; Comentarios_MV e Comentarios_Albuns têm A-E).
const REACTION_COLUMN: Record<string, string> = {
  Comentarios_Musicas: "E",
  Comentarios_MV: "F",
  Comentarios_Albuns: "F",
};

/**
 * POST /api/forum/comment-reaction
 * Alterna (adiciona/remove) a reação de um emoji num comentário. Guarda um
 * JSON { emoji: [jogadorId, ...] } na coluna de reação da aba de
 * comentários, criando o cabeçalho "Reações" na primeira vez que a coluna é
 * usada (nenhuma aba de comentários tinha essa coluna originalmente).
 */
export async function toggleCommentReactionController(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as ToggleReactionBody;
    const { sheetComments, rowIndex, emoji, jogadorId } = body;

    const col = REACTION_COLUMN[sheetComments];
    if (!col || !rowIndex || rowIndex < 2 || !emoji || !jogadorId) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Parâmetros inválidos pra reagir a este comentário.",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    // Garante o cabeçalho da coluna de reação (self-healing — a coluna não
    // existia antes desta feature).
    const headerRow = await googleSheetsService.principal.readValues(sheetComments, "1:1");
    const currentHeader = (headerRow?.[0]?.[col.charCodeAt(0) - 65] || "").trim();
    if (normalizeComparison(currentHeader) !== "reacoes") {
      await googleSheetsService.principal.updateValues(sheetComments, `${col}1`, [["Reações"]]);
    }

    const cellRows = await googleSheetsService.principal.readValues(
      sheetComments,
      `${col}${rowIndex}:${col}${rowIndex}`,
    );
    const currentRaw = cellRows?.[0]?.[0] || "";

    let reactionsMap: Record<string, string[]> = {};
    if (currentRaw) {
      try {
        const parsed = JSON.parse(currentRaw);
        if (parsed && typeof parsed === "object") reactionsMap = parsed;
      } catch {
        // JSON inválido/legado — trata como se não houvesse reações ainda.
      }
    }

    const current = reactionsMap[emoji] || [];
    const alreadyReacted = current.includes(jogadorId);
    reactionsMap[emoji] = alreadyReacted
      ? current.filter((id) => id !== jogadorId)
      : [...current, jogadorId];
    if (reactionsMap[emoji].length === 0) delete reactionsMap[emoji];

    await googleSheetsService.principal.updateValues(sheetComments, `${col}${rowIndex}`, [
      [JSON.stringify(reactionsMap)],
    ]);

    if (!alreadyReacted) {
      await somarPrestigio({ telegramId: jogadorId }, "curtida").catch(() => {});
    }

    const reactions: Record<string, number> = {};
    Object.entries(reactionsMap).forEach(([e, ids]) => {
      reactions[e] = ids.length;
    });

    return new Response(
      JSON.stringify({ success: true, data: { reactions, reactedBy: reactionsMap } }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (error: any) {
    console.error("[toggleCommentReactionController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao reagir ao comentário." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

/**
 * GET /api/forum/atividade-recente
 * Últimos comentários feitos no Fórum (música/vídeo/álbum), pro ticker de
 * "fulano comentou em tal coisa" na home. Lê direto de Comentarios_Musicas/
 * Comentarios_MV/Comentarios_Albuns (nunca são resetadas) em vez de REGISTRO
 * (aba zerada toda semana pro recálculo dos charts — não serviria como
 * histórico). As abas de comentário só guardam o ID do tópico, então
 * resolve o título de volta consultando a aba de catálogo correspondente
 * (mesmas colunas já usadas em createCommentController).
 */
export async function getAtividadeRecenteController(): Promise<Response> {
  const POR_TIPO = 8;
  try {
    // Comentarios_MV está no D1 ("D1 primeiro"): lê só os últimos
    // comentários e resolve o título só desses vídeos pela PK de `videos`,
    // em vez de ler as duas abas inteiras a cada 60 s por tela aberta
    // (~1.170 linhas por chamada — spec 2026-11-26-d1-rows-read-reducao).
    // 11/12: música e álbum seguem a mesma receita do vídeo. Antes estas quatro
    // abas vinham INTEIRAS (~2.500 linhas, ~1,9 MB, um JSON.parse por linha) a
    // cada 60 s POR TELA ABERTA — de graça enquanto moravam no Google, caro
    // desde que viraram "D1 primeiro": gasta CPU do Worker (a requisição morre
    // ao passar do limite) e queima a cota diária de linhas lidas do D1.
    const [musicaUltimos, mvUltimos, albumUltimos] = await Promise.all([
      googleSheetsService.principal.readUltimasLinhas("Comentarios_Musicas", POR_TIPO).catch(() => [] as string[][]),
      googleSheetsService.principal.readUltimasLinhas("Comentarios_MV", POR_TIPO).catch(() => [] as string[][]),
      googleSheetsService.principal.readUltimasLinhas("Comentarios_Albuns", POR_TIPO).catch(() => [] as string[][]),
    ]);

    // topicId → título, uma vez por catálogo (evita varrer a aba de novo
    // pra cada comentário).
    const mapaTitulos = (rows: string[][], colId: number, colTitulo: number) => {
      const mapa = new Map<string, string>();
      for (let i = 1; i < rows.length; i++) {
        const id = normalizeComparison(rows[i]?.[colId]);
        const titulo = normalizeText(rows[i]?.[colTitulo]);
        if (id && titulo) mapa.set(id, titulo);
      }
      return mapa;
    };
    // Título só dos tópicos que aparecem no ticker. Cada um cai pra leitura
    // antiga da aba inteira se o D1 não souber responder (sem banco, erro, ou
    // tabela/espelho ainda sem aquelas linhas) — nunca mostra item sem título.
    const idsMusicas = musicaUltimos.map((r) => r?.[0] ?? "").filter((id) => String(id).trim());
    const porTopicoMusicas = await titulosMusicasPorTopico(idsMusicas);
    const titulosMusicas =
      porTopicoMusicas && (porTopicoMusicas.size > 0 || idsMusicas.length === 0)
        ? porTopicoMusicas
        : mapaTitulos(await googleSheetsService.principal.readValues("Musicas").catch(() => []), 1, 7); // B ID do tópico, H Nome
    // Sem D1, falha ou espelho `videos` sem nenhum dos vídeos pedidos (ex.:
    // tabela vazia): volta à leitura antiga da aba inteira.
    const idsVideos = mvUltimos.map((r) => r?.[0] ?? "").filter((id) => String(id).trim());
    const doEspelho = await titulosVideosPorTopico(idsVideos);
    const titulosVideos =
      doEspelho && (doEspelho.size > 0 || idsVideos.length === 0)
        ? doEspelho
        : mapaTitulos(await googleSheetsService.principal.readValues("Music Videos").catch(() => []), 5, 1); // F message_thread_id, B Título
    const idsAlbuns = albumUltimos.map((r) => r?.[0] ?? "").filter((id) => String(id).trim());
    // "Albuns" não tem tabela própria: vai pela coluna-chave indexada (B, o ID
    // do tópico), que lê só as linhas desses tópicos em vez da aba inteira.
    const linhasAlbuns = await linhasPorChaveD1("Albuns", idsAlbuns.map(String)).catch(() => null);
    const titulosAlbuns =
      linhasAlbuns && (linhasAlbuns.length > 1 || idsAlbuns.length === 0)
        ? mapaTitulos(linhasAlbuns, 1, 6)
        : mapaTitulos(await googleSheetsService.principal.readValues("Albuns").catch(() => []), 1, 6); // B ID do tópico, G Novo Nome

    // `dados` = só linhas de dados (sem cabeçalho).
    const ultimos = (
      dados: string[][],
      tipo: "musica" | "video" | "album",
      mapa: Map<string, string>,
      n: number,
    ) => {
      if (!dados || dados.length === 0) return [];
      return dados
        .slice(-n)
        .reverse()
        .map((r) => ({
          jogador: normalizeText(r[2]),
          titulo: mapa.get(normalizeComparison(r[0])) || "",
          tipo,
        }))
        .filter((c) => c.jogador && c.titulo);
    };

    const atividades = [
      ...ultimos(musicaUltimos, "musica", titulosMusicas, POR_TIPO),
      ...ultimos(mvUltimos, "video", titulosVideos, POR_TIPO),
      ...ultimos(albumUltimos, "album", titulosAlbuns, POR_TIPO),
    ].slice(0, 20);

    return new Response(JSON.stringify({ success: true, data: atividades }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[getAtividadeRecenteController] Erro:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Erro ao buscar atividade recente.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

export interface RechaveamentoResultado {
  modo: "simulacao" | "aplicado";
  sheet: string;
  linhasEncontradas: number[];
}

const COMENTARIOS_SHEET_POR_TIPO: Record<string, string> = {
  musica: "Comentarios_Musicas",
  album: "Comentarios_Albuns",
  video: "Comentarios_MV",
  "music-video": "Comentarios_MV",
};

/**
 * Correção pontual: re-vincula comentários órfãos gravados sob um "ID do
 * tópico" antigo/instável (ex: fallback baseado na posição da linha, tipo
 * "musicas_195", de antes da mídia ter um ID de verdade — ver bug
 * estrutural corrigido em createCommentController) pro ID atual da mídia.
 * Sem isso, comentários reais continuam existindo na planilha mas nunca
 * aparecem no Catálogo pra ninguém, porque a busca de comentários é sempre
 * por ID exato. Sempre simulação a menos que `confirmar` seja true.
 */
export async function rechavearComentarios(
  tipoMedia: string,
  topicIdAntigo: string,
  topicIdNovo: string,
  confirmar: boolean,
): Promise<RechaveamentoResultado> {
  const sheet = COMENTARIOS_SHEET_POR_TIPO[tipoMedia] || "Comentarios_Musicas";
  const rows = await googleSheetsService.principal.readValues(sheet).catch(() => []);
  const antigoNorm = normalizeComparison(topicIdAntigo);
  const linhasEncontradas: number[] = [];

  for (let i = 1; i < rows.length; i++) {
    if (normalizeComparison(rows[i][0] || "") === antigoNorm) {
      const linha = i + 1;
      linhasEncontradas.push(linha);
      if (confirmar) {
        await googleSheetsService.principal.updateValues(sheet, `A${linha}`, [[topicIdNovo]]);
      }
    }
  }

  return { modo: confirmar ? "aplicado" : "simulacao", sheet, linhasEncontradas };
}

/**
 * GET /api/forum/resumo — total, total dos últimos 7 dias e último comentário
 * de cada tópico, guardado no D1 e reconstruído no máximo a cada 10 min para
 * todos (ver services/forumResumo.ts). D1 fora → 503 sem quebrar a lista.
 */
export async function getForumResumoController(): Promise<Response> {
  try {
    // Quais abas de comentário já são "D1 primeiro": é delas que a reconstrução
    // lê linha do D1, e é isso que decide de quanto em quanto tempo ela pode
    // rodar sem passar do teto diário (ver forumResumo.intervaloPara).
    const tiposNoD1: TipoComentarioAba[] = [];
    for (const tipo of TODAS_AS_ABAS) {
      if (await abaEhD1Primeiro(ABA_DE_COMENTARIO[tipo].aba).catch(() => false)) tiposNoD1.push(tipo);
    }
    const { dados, geradoEm } = await obterResumoForum(
      carregarTodosComentariosProcessados,
      Date.now(),
      tiposNoD1.length ? tiposNoD1 : ["video"],
    );
    return new Response(JSON.stringify({ success: true, data: dados, geradoEm }), {
      status: 200,
      headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=60" },
    });
  } catch (error: any) {
    console.error("[getForumResumoController] Erro:", error);
    return new Response(JSON.stringify({ success: false, error: "Resumo do Fórum indisponível." }), {
      status: 503,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }
}
