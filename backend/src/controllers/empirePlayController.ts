import { CATEGORIA_PERFORMANCE_FOTOS, lerFotosDaCelula } from "../../../src/lib/lancamento/performanceFotos";
import { topicoD1Incompleto } from "../services/forumD1Incompleto";
import { espelhoDeComentariosCompleto } from "../services/espelhoComentariosCompleto";
import { comPrazo } from "../services/comPrazo";
import { abaEhD1Primeiro, prepararLinhasPorChave } from "../services/espelhoAbasD1";
import { candidatosDoTopico } from "../services/topicoIds";
import { comentariosDasLinhasDoEspelho, type LinhaEspelho } from "./forumController";
import { guardarRespostaDoTopico, respostaDeTopicoPronta, respostaGuardadaDoTopico } from "../services/cacheRespostaTopico";
import { sheetsService } from "../services/sheetsService";
import { findFileByName } from "../services/googleDriveService";
import { cachedRead } from "../services/shortCache";
import { fotosPorJogadorId, fotosSeMapaQuente } from "../services/fotoPerfilPorId";
import { lerOuMontar, lerSeTiver, TTL_CACHE_COMPARTILHADO_S } from "../services/cacheKv";
import { CHAVE_CACHE_CATALOGO_MUSICAS } from "../services/musicasDbService";
import {
  googleSheetsService,
  normalizeComparison,
  normalizeHeader,
  normalizeText,
  dedupeHeaders,
  linhasParaObjetos,
  SheetRecord,
} from "../services/googleSheetsService";
import { getUserProfile } from "./userController";
import { artistaDoPrefixo } from "./videosArtistaIntegridade";
import { getCatalogoDb } from "../services/musicasDbService";
import {
  comentariosPorTopicoD1Ativo,
  forumRapidoVideosAtivo,
  linhasComentariosVideosDoTopicoD1,
  linhasDaAbaDeVideo,
  videoD1PorId,
} from "../services/videosD1Leitura";
import {
  leituraAlbunsD1Ativa,
  linhasComentariosAlbumDoTopico,
  linhasDaAbaDeAlbum,
} from "../services/albunsD1Leitura";

// Leitura do Catálogo/Fórum de MÚSICA agora vem do D1 (tabela `musicas`),
// não mais do Sheets (pivot autorizado pelo usuário, 2026-10-15) — vídeo e
// álbum continuam lendo do Sheets normalmente, fora de escopo aqui. Essa
// função devolve as linhas no MESMO shape de SheetRecord (chaves de
// cabeçalho normalizado) que buildCleanItem já espera pra aba "Musicas",
// pra reusar a função sem duplicar toda a lógica de parsing dela.
export interface MusicaD1Row {
  codigo_unico: string;
  id_topico: string | null;
  titulo: string;
  artista: string;
  artista_2: string | null;
  artista_3: string | null;
  artista_4: string | null;
  artista_5: string | null;
  artista_6: string | null;
  album: string | null;
  capa_url: string | null;
  audio_url: string | null;
  letra: string | null;
  letra_sincronizada: string | null;
  genero: string | null;
  tipo_single: string | null;
  data_lancamento: string | null;
  data_lancamento_iso: string | null;
  weeks: number | null;
  ordem: number | null;
  pendente: number;
}

export function musicaD1RowToSheetRecord(row: MusicaD1Row): SheetRecord {
  return {
    nome_da_musica: row.titulo || "",
    act_principal: row.artista || "",
    artista_2: row.artista_2 || "",
    artista_3: row.artista_3 || "",
    artista_4: row.artista_4 || "",
    artista_5: row.artista_5 || "",
    artista_6: row.artista_6 || "",
    album: row.album || "",
    capa_da_musica: row.capa_url || "",
    // Mesma coluna que o Sheets usava pra áudio (ver createSongController,
    // "C - ID do arquivo") — buildCleanItem lê essa mesma chave.
    id_do_arquivo: row.audio_url || "",
    letra: row.letra || "",
    letra_sincronizada: row.letra_sincronizada || "",
    genero: row.genero || "",
    // "Single" x "Tracklist Album" — o cruzamento dos charts (indexarCatalogo)
    // usa pra fazer o single vencer a faixa de álbum de mesmo título.
    tipo_single: row.tipo_single || "",
    data_de_lancamento: row.data_lancamento || "",
    id_do_topico: row.id_topico || "",
    ordem: row.ordem != null ? String(row.ordem) : "",
    weeks: row.weeks != null ? String(row.weeks) : "",
    codigo_unico: row.codigo_unico || "",
    // getValue(["pendente"]) compara contra "sim" (ver filtro em
    // getEmpirePlayMusicasController/getEmpirePlayHomeController) — mesmo
    // texto que o Sheets guardava na coluna X.
    pendente: row.pendente ? "Sim" : "Não",
  };
}

export async function readMusicasFromD1(): Promise<SheetRecord[] | null> {
  const db = getCatalogoDb();
  if (!db) return null;
  try {
    const result = await db.prepare("SELECT * FROM musicas").all<MusicaD1Row>();
    return (result?.results || []).map(musicaD1RowToSheetRecord);
  } catch (err) {
    console.warn("[empirePlayController] Falha ao ler `musicas` do D1:", err);
    return null;
  }
}

/**
 * Músicas do espelho no D1 e, só se ele não servir, da aba `Musicas` inteira.
 *
 * Fase D, D-II: três rotas liam a aba inteira (`/api/empire-play/musicas`,
 * `/albuns`, `/playlists`) mesmo com o espelho pronto. "Não servir" inclui
 * **zero linha**: tabela vazia não prova "não tem música" (pode ser espelho
 * ainda não migrado), e sem essa guarda o catálogo apareceria VAZIO em vez de
 * cair na planilha — a regra que o resto do app já segue ("0 linhas no D1 não
 * prova; cai pro caminho antigo, lento mas sempre correto").
 */
export async function musicasDoD1OuPlanilha(): Promise<SheetRecord[]> {
  // Cache de 60 s por isolate. Motivo: `SELECT * FROM musicas` lê a tabela
  // INTEIRA (~1.000 linhas) e é a consulta que mais pesa no orçamento do D1
  // (ver `docs/superpowers/specs/2026-11-27-orcamento-d1-e-requisicoes.md`).
  // Sem o cache, trocar a planilha pelo espelho em três rotas TRIPLICARIA essas
  // linhas lidas — trocaria lento por caro, que a fase não aceita. Com ele, um
  // jogador que abre o Catálogo, os álbuns e as playlists paga uma vez.
  // Quem grava música esquece a chave na hora (`buildMusicaUpsertStatement`).
  return cachedRead(CHAVE_CACHE_CATALOGO_MUSICAS, 60_000, async () => {
    const doD1 = await readMusicasFromD1();
    if (doD1 && doD1.length > 0) return doD1;
    return sheetsService.readSheetObjects("Musicas");
  });
}

function levenshtein(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array(b.length + 1).fill(0),
  );
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[a.length][b.length];
}

// Corrige erro de digitação no nome do artista vindo das abas de chart
// (ex: "Abigal" na planilha, "Abigail" cadastrada de verdade em ARTISTAS) —
// só corrige quando existe exatamente UM nome cadastrado muito próximo
// (distância de edição <= 2), pra nunca trocar o nome de um artista
// diferente por engano.
function correctArtistName(rawName: string, knownNames: string[]): string {
  const normalized = normalizeComparison(rawName);
  if (!normalized) return rawName;
  const best: { name: string; dist: number }[] = [];
  for (const known of knownNames) {
    const dist = levenshtein(normalized, normalizeComparison(known));
    if (dist === 0) return known;
    if (dist <= 2) best.push({ name: known, dist });
  }
  if (best.length === 0) return rawName;
  best.sort((a, b) => a.dist - b.dist);
  if (best.length > 1 && best[0].dist === best[1].dist) return rawName;
  return best[0].name;
}

// Tira o prefixo "Artista - " de um valor JÁ normalizado (normalizeComparison)
// — usado pra casar título de álbum com "Album" de uma faixa mesmo quando só
// um dos dois lados foi digitado com o prefixo do artista (convenção manual,
// não garantida). Se não tiver o prefixo, devolve o valor como veio.
function stripArtistPrefixNormalized(normalizedValue: string): string {
  const match = normalizedValue.match(/^.+?\s[-–—]\s(.+)$/);
  return match ? match[1].trim() : normalizedValue;
}

/**
 * Igual a sheetsService.readSheetObjects, mas preserva o número real da
 * linha na planilha (1-based) em cada registro — necessário pra depois
 * conseguir escrever de volta na célula certa (ex: reações de comentário),
 * já que readSheetObjects descarta essa informação.
 */
/**
 * Largura que as abas de comentário realmente usam: A tópico, B jogadorId,
 * C jogador, D comentário/nota, E/F reações (ver REACTION_COLUMN no
 * forumController), G reply_to (coluna_7) e H a marca "sem avaliação".
 *
 * Fase D (pedido do dono, 08/12 — esta rota deu 503 em produção): a leitura
 * era sem faixa, ou seja A:ZZ, trazendo a largura inteira da aba a cada tópico
 * aberto. `montarComentarioDoForum` não lê nada além de H, e o comparador em
 * `scripts/forum-topico-faixa.test.ts` prova que o comentário montado sai
 * idêntico com A:H e com a largura inteira.
 */
const FAIXA_ABAS_COMENTARIO = "A:H";

async function readSheetObjectsWithRowIndex(
  sheetName: string,
  faixa: string = FAIXA_ABAS_COMENTARIO,
): Promise<{ rec: SheetRecord; rowIndex: number }[]> {
  // Comentarios_MV pode vir do D1 (chave "videos:leitura-d1", ver
  // videosD1Leitura.ts) — mesmas linhas, nas mesmas posições.
  const rawRows =
    sheetName === "Comentarios_MV"
      ? await linhasDaAbaDeVideo(sheetName).catch(() => [])
      : await sheetsService.readValues(sheetName, faixa).catch(() => []);
  return objetosComRowIndex(sheetName, rawRows);
}

/** Parte pura de readSheetObjectsWithRowIndex (exportada pra comparação planilha x D1). */
export function objetosComRowIndex(
  sheetName: string,
  rawRows: string[][],
): { rec: SheetRecord; rowIndex: number }[] {
  if (!rawRows || rawRows.length < 2) return [];
  const headers = dedupeHeaders(
    sheetName,
    rawRows[0].map((h, i) => normalizeHeader(h) || `coluna_${i + 1}`),
  );
  const out: { rec: SheetRecord; rowIndex: number }[] = [];
  rawRows.slice(1).forEach((row, i) => {
    if (!row.some((cell) => normalizeText(cell))) return;
    const rec: SheetRecord = {};
    headers.forEach((h, hi) => {
      rec[h] = normalizeText(row[hi]);
    });
    out.push({ rec, rowIndex: i + 2 });
  });
  return out;
}

/**
 * Um registro de comentário pertence ao tópico aberto? — extraído SEM
 * MUDANÇA de getEmpirePlayForumTopicController (era o .filter inline), pra
 * poder ser reaproveitado na comparação "aba inteira x só o tópico" da
 * leitura pelo D1 (ver adminCompararComentariosPorTopicoD1Controller).
 */
export function comentarioPertenceAoTopico(
  rec: SheetRecord,
  normMediaTopicId: string,
  normTopicSearch: string,
  normMediaTitle: string,
): boolean {
  const topicoVal =
    getValue(rec, [
      "id_do_topico",
      "id_topico",
      "topico_id",
      "id_media",
      "id_do_item",
      "id",
      "topico",
      "comentarios_para",
      "message_thread_id",
    ]) || "";
  const titleVal = getValue(rec, ["titulo", "title", "titulo_media", "nome", "info"]) || "";

  const normTopicoVal = topicoVal ? normalizeComparison(topicoVal) : "";
  const normTitle = titleVal ? normalizeComparison(titleVal) : "";

  // 1. Match por ID do Tópico (Coluna A)
  if (
    normTopicoVal &&
    (normTopicoVal === normMediaTopicId || normTopicoVal === normTopicSearch)
  ) {
    return true;
  }

  // 2. Match por Título da Mídia
  if (
    normMediaTitle &&
    normTitle &&
    (normTitle.includes(normMediaTitle) || normMediaTitle.includes(normTitle))
  ) {
    return true;
  }

  // 3. Fallback: Verifica se qualquer valor no registro bate com o ID
  //
  // BUG REAL encontrado em 2026-11-10 (comentário do Daniel em FOLLIA
  // "não aparecia"): esse fallback rodava normalizeComparison (NFD +
  // regex) em CADA valor de CADA comentário de CADA álbum/música do
  // jogo inteiro, pra CADA comentário sendo filtrado — incluindo o
  // próprio texto do comentário, que pode ter vários KB (reviews
  // longos de jogadores). Com comentários grandes o bastante (Daniel,
  // Justino e Chris em FOLLIA passam de 3-5 mil caracteres cada), essa
  // varredura estourava o limite de CPU do Worker (erro 1102) e a
  // request inteira falhava sem resposta — não um 404 "normal", o
  // tópico simplesmente nunca carregava. Como só interessa achar um ID
  // curto (nunca o texto do comentário em si), ignora valores longos
  // antes de normalizar.
  //
  // BUG corrigido em 2026-11-13: __rowIndex (número da LINHA do comentário
  // na planilha, adicionado pelo próprio controller pra permitir reação)
  // entrava nessa comparação — em todo tópico com ID numérico (os antigos,
  // da era Telegram) aparecia de brinde o comentário que estava naquela
  // linha, mesmo sendo de outro vídeo/música (medido: 141 dos 282 vídeos).
  // O número da linha não é dado do comentário; fica de fora.
  if (normMediaTopicId || normTopicSearch) {
    const vals = Object.entries(rec)
      .filter(([chave]) => chave !== "__rowIndex")
      .map(([, v]) => v)
      .filter((v) => typeof v === "string" && v.length > 0 && v.length <= 100)
      .map((v) => normalizeComparison(v));
    if (vals.includes(normMediaTopicId) || vals.includes(normTopicSearch)) {
      return true;
    }
  }

  return false;
}

/**
 * Registro de comentário -> objeto que o Fórum devolve — extraído SEM
 * MUDANÇA de getEmpirePlayForumTopicController (era o .map inline), pra o
 * caminho rápido de vídeo (topicoVideoRapido) montar exatamente o mesmo
 * formato.
 */
export function montarComentarioDoForum(
  rec: SheetRecord,
  idx: number,
  ctx: {
    mediaItem: EmpirePlayCleanItem | null;
    fotoPorJogadorId: Map<string, string>;
    sheetComments: string;
    replyToColumnKey: string;
  },
) {
  const { mediaItem, fotoPorJogadorId, sheetComments, replyToColumnKey } = ctx;
  // "coluna_6" cobre Comentarios_Musicas!F — tem dado (Data/Hora) mas
  // nunca teve cabeçalho próprio na planilha, então readSheetObjects
  // nunca expõe como "data" pra essa aba especificamente; sem esse
  // fallback a data do comentário de música sempre vinha vazia aqui.
  const dataVal = getValue(rec, ["timestamp", "data_hora", "data", "date", "coluna_6"]) || "";
  const titleVal =
    getValue(rec, ["titulo", "title", "info"]) || (mediaItem ? mediaItem.title : "");
  let playerVal =
    getValue(rec, [
      "nome_do_jogador",
      "nome_jogador",
      "nome",
      "jogador",
      "player",
      "off",
      "autor",
    ]) || "";
  if (!playerVal) playerVal = "Anônimo";

  // ID do jogador que comentou (coluna B nas abas Comentarios_*) — usado
  // pra saber se o usuário logado pode editar esse comentário.
  const jogadorIdVal =
    getValue(rec, [
      "id_do_jogador",
      "id_jogador",
      "jogador_id",
      "jogadorid",
      "telegram_id",
    ]) || "";

  // "comentarios_para" NUNCA deve virar texto do comentário — é a
  // coluna de referência ao ID do tópico (usada só pra achar o
  // registro certo, no topicoVal acima). Um bug antigo aqui a
  // reaproveitava como fallback de texto quando o registro vinha de
  // uma aba legada sem coluna de comentário de verdade, fazendo o
  // próprio ID do tópico (ex: "46", "815") aparecer como se fosse o
  // comentário de um jogador "Anônimo".
  const commentVal =
    getValue(rec, ["comentario", "comment", "texto", "mensagem", "conteudo"]) || "";
  const ratingVal = getValue(rec, ["nota_likes", "nota", "rating", "likes"]) || "";

  // Reações (emoji → lista de jogadorIds que reagiram), gravadas como
  // JSON numa coluna própria da aba de comentários. Só existe pra
  // comentários vindos da aba principal (que carregam __rowIndex).
  const rowIndexVal = (rec as SheetRecord).__rowIndex
    ? parseInt((rec as SheetRecord).__rowIndex, 10)
    : null;
  const reactionsRaw = getValue(rec, ["reacoes", "reactions"]) || "";
  let reactionsMap: Record<string, string[]> = {};
  if (reactionsRaw) {
    try {
      const parsed = JSON.parse(reactionsRaw);
      if (parsed && typeof parsed === "object") reactionsMap = parsed;
    } catch {
      // ignora JSON inválido/legado
    }
  }
  const reactions: Record<string, number> = {};
  Object.entries(reactionsMap).forEach(([emoji, jogadorIds]) => {
    if (Array.isArray(jogadorIds) && jogadorIds.length > 0)
      reactions[emoji] = jogadorIds.length;
  });

  // Só os registros da aba principal (com __rowIndex) têm essa coluna
  // de verdade — abas de fallback legadas nunca tiveram resposta
  // aninhada, então ficam sempre como comentário raiz (replyTo vazio).
  const replyToVal = rowIndexVal ? getValue(rec, [replyToColumnKey]) || "" : "";
  const fotoVal = jogadorIdVal ? fotoPorJogadorId.get(jogadorIdVal) || "" : "";

  return {
    // Antes era só `comment_${idx+1}` (posição na lista filtrada
    // daquela resposta específica) — usado tanto como id do próprio
    // comentário quanto como valor de "replyTo" gravado quando
    // alguém responde. Se a posição mudar entre o clique em
    // "Responder" e a releitura seguinte (outro comentário chegando
    // no meio, por exemplo), o replyTo salvo aponta pra um id que já
    // não existe mais ali — a resposta vira órfã e aparece solta,
    // "lá embaixo", em vez de aninhada dentro do comentário-pai.
    // Agora usa o número real da linha na planilha (rowIndexVal, já
    // estável) sempre que existe — só cai pra posição nos registros
    // de fallback legados, que nunca suportaram resposta aninhada
    // mesmo (replyTo sempre vazio pra eles, ver replyToVal acima).
    id: rowIndexVal ? `comment_row${rowIndexVal}` : `comment_${idx + 1}`,
    data: dataVal,
    timestamp: dataVal,
    titulo: titleVal,
    title: titleVal,
    jogador: playerVal,
    player: playerVal,
    jogadorId: jogadorIdVal,
    foto: fotoVal,
    comentario: commentVal,
    comment: commentVal,
    nota: ratingVal,
    rating: ratingVal,
    rowIndex: rowIndexVal,
    sheetComments: rowIndexVal ? sheetComments : null,
    reactions,
    reactedBy: rowIndexVal ? reactionsMap : {},
    replyTo: replyToVal,
  };
}

/** Resolve `p`, ou devolve `fallback` se demorar mais que `ms` (nunca rejeita). */
function comTempoLimite<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(fallback), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      () => {
        clearTimeout(t);
        resolve(fallback);
      },
    );
  });
}


/**
 * Semanas no chart de um VÍDEO — mesma regra do caminho normal (música
 * vinculada achada pelo nome em "Nome original nos charts" -> Código único
 * -> EDIÇÃO CHARTS!F; fallback WEEKS VIDEO), só que lendo a música do D1
 * (`musicas`, espelho de "Musicas") em vez de reler a aba inteira do Sheets
 * a cada tópico aberto — essa releitura era uma das causas do erro 1102.
 */
let musicasPorNomeCache: { ate: number; lista: { nome: string; codigo: string; weeksVideo: number | null }[] } | null =
  null;
export async function semanasDoVideo(rec: SheetRecord): Promise<number | null> {
  const nomeOriginal = getValue(rec, ["nome_original_nos_charts"]);
  if (!nomeOriginal) return null;
  const alvo = normalizeComparison(nomeOriginal.split(";")[0] || "");
  if (!alvo) return null;
  if (!musicasPorNomeCache || musicasPorNomeCache.ate < Date.now()) {
    const db = getCatalogoDb();
    if (!db) return null;
    const r = await db
      .prepare("SELECT titulo, codigo_unico, weeks_video FROM musicas")
      .all<{ titulo: string; codigo_unico: string; weeks_video: number | null }>();
    musicasPorNomeCache = {
      ate: Date.now() + 60_000,
      lista: (r.results || []).map((m) => ({
        nome: normalizeComparison(m.titulo || ""),
        codigo: normalizeComparison(m.codigo_unico || ""),
        weeksVideo: m.weeks_video ?? null,
      })),
    };
  }
  const musica = musicasPorNomeCache.lista.find((m) => m.nome === alvo);
  if (!musica) {
    // Música não achada pelo nome (ex.: versão com outro nome no D1): usa o
    // Código único do próprio vídeo (coluna U), que referencia a música que
    // ele divulga. Pelo nome vem primeiro porque é o que o caminho normal
    // faz (e um código digitado errado no vídeo não muda as semanas).
    const codigoDoVideo = normalizeComparison(getValue(rec, ["codigo_unico"]) || "");
    return codigoDoVideo ? getSemanasPorCodigoUnicoEdicaoCharts(codigoDoVideo) : null;
  }
  if (musica.codigo) {
    const semanas = await getSemanasPorCodigoUnicoEdicaoCharts(musica.codigo);
    if (semanas !== null) return semanas;
  }
  return musica.weeksVideo;
}

/**
 * CAMINHO RÁPIDO — VÍDEO (2026-11-13), mesma ideia do de música: vídeo e
 * comentários direto do D1 (busca indexada só do tópico), mesmo filtro
 * (comentarioPertenceAoTopico) e mesma montagem (montarComentarioDoForum)
 * do caminho normal. Fica de fora só o que deixava o tópico lento e às
 * vezes vazio (erro 1102): as 3 abas LEGADAS do Sheets (Comentarios,
 * Comentarios_EmpirePlay, Topicos_EmpirePlay — verificado antes de ligar
 * que não têm comentário de vídeo) e a releitura de "Musicas". Foto e
 * semanas têm tempo-limite: se o Sheets demorar, o tópico abre sem elas
 * nessa vez, em vez de travar. null = não deu (vídeo não está no D1, busca
 * por tópico indisponível) -> caminho normal.
 */
export async function topicoVideoRapido(
  topicIdParam: string,
  replyToColumnKey: string,
): Promise<{ media: EmpirePlayCleanItem; comments: ReturnType<typeof montarComentarioDoForum>[] } | null> {
  const candidatos = [topicIdParam];
  if (topicIdParam.startsWith("videos_")) candidatos.push(topicIdParam.slice("videos_".length));
  const achado = await videoD1PorId(candidatos);
  if (!achado) return null;
  const rec = linhasParaObjetos("Music Videos", achado.linhas)[0];
  if (!rec) return null;
  const mediaItem = buildCleanItem("Videos", rec, Math.max(0, achado.linhaPlanilha - 2));

  const realTopicId = mediaItem.telegramTopicId || "";
  if (realTopicId) mediaItem.topicId = realTopicId;
  const normMediaTopicId = normalizeComparison(realTopicId || mediaItem.id);
  const normTopicSearch = normalizeComparison(topicIdParam);
  const normMediaTitle = normalizeComparison(mediaItem.title);

  const [linhasComentarios, fotos, semanas] = await Promise.all([
    linhasComentariosVideosDoTopicoD1([normTopicSearch, normMediaTopicId]),
    comTempoLimite(fotosPorJogadorId(), 1500, new Map<string, string>()),
    comTempoLimite(semanasDoVideo(rec), 1500, null),
  ]);
  if (!linhasComentarios) return null;
  if (semanas !== null) mediaItem.semanasNoChart = semanas;

  const comments = objetosComRowIndex("Comentarios_MV", linhasComentarios)
    .map(({ rec: r, rowIndex }) => ({ ...r, __rowIndex: String(rowIndex) }) as SheetRecord)
    .filter((r) => comentarioPertenceAoTopico(r, normMediaTopicId, normTopicSearch, normMediaTitle))
    .map((r, idx) =>
      montarComentarioDoForum(r, idx, {
        mediaItem,
        fotoPorJogadorId: fotos,
        sheetComments: "Comentarios_MV",
        replyToColumnKey,
      }),
    )
    .filter((c) => c.comentario && c.comentario.trim());
  return { media: mediaItem, comments };
}

/**
 * Comentários de vídeo pra UM tópico: com a chave
 * "videos:comentarios-por-topico-d1" ligada, só os candidatos daquele
 * tópico, direto do D1 (ver linhasComentariosVideosDoTopicoD1 —
 * superconjunto exato do que comentarioPertenceAoTopico aceita, então o
 * resultado final é o mesmo); senão, a aba inteira como sempre.
 */
async function comentariosDeVideoParaTopico(
  idsNormalizados: string[],
  estado: { porTopico: boolean },
): Promise<{ rec: SheetRecord; rowIndex: number }[]> {
  if (await comentariosPorTopicoD1Ativo()) {
    try {
      const linhas = await linhasComentariosVideosDoTopicoD1(idsNormalizados);
      if (linhas) {
        estado.porTopico = true;
        return objetosComRowIndex("Comentarios_MV", linhas);
      }
    } catch (err) {
      console.warn("[empirePlayController] Busca de comentários por tópico no D1 falhou, lendo a aba inteira:", err);
    }
  }
  return readSheetObjectsWithRowIndex("Comentarios_MV");
}

/**
 * "Music Videos" como objetos — do D1 quando a chave "videos:leitura-d1"
 * está ligada (ver videosD1Leitura.ts), senão da planilha. Passa pelo MESMO
 * linhasParaObjetos da planilha, então o resultado é idêntico.
 */
export async function lerAlbunsComoObjetos(): Promise<SheetRecord[]> {
  // "Albuns" do D1 com a chave "albuns:leitura-d1" ligada (ver
  // albunsD1Leitura.ts), senão da planilha — mesmo linhasParaObjetos.
  return linhasParaObjetos("Albuns", await linhasDaAbaDeAlbum("Albuns"));
}

/** Comentários de álbum pra UM tópico: só os candidatos, do D1, com a chave ligada; senão a aba inteira. */
async function comentariosDeAlbumParaTopico(
  idsNormalizados: string[],
  estado: { porTopico: boolean },
): Promise<{ rec: SheetRecord; rowIndex: number }[]> {
  const linhas = await linhasComentariosAlbumDoTopico(idsNormalizados);
  if (linhas) {
    estado.porTopico = true;
    return objetosComRowIndex("Comentarios_Albuns", linhas);
  }
  return readSheetObjectsWithRowIndex("Comentarios_Albuns");
}

export async function lerMusicVideosComoObjetos(): Promise<SheetRecord[]> {
  return linhasParaObjetos("Music Videos", await linhasDaAbaDeVideo("Music Videos"));
}

export interface EmpirePlayCleanItem {
  id: string;
  type: string;
  title: string;
  artist: string;
  // Artistas participantes/feat (ARTISTA 2-6), além do "artist" principal.
  featArtists?: string[];
  // "Artista Principal, Feat 1, Feat 2" já pronto pro padrão de exibição
  // Spotify — só existe quando há pelo menos um feat.
  displayArtists?: string;
  album?: string | null;
  coverUrl?: string | null;
  audioUrl?: string | null;
  videoUrl?: string | null;
  videoSource?: "youtube" | "vimeo" | "drive" | "telegram" | null;
  // ID da mensagem no grupo de arquivo do Telegram (já resolvido com a
  // prioridade certa por resolveVideoUrlAndSource — inclui a versão
  // reconvertida quando existir). Usado pelo botão "Reportar problema".
  telegramMessageId?: string | null;
  // true enquanto o vídeo está com reprocessamento em andamento (coluna
  // "Reportado em" preenchida há menos de 6h) — desabilita o botão no app.
  reportPending?: boolean;
  telegramTopicId?: string | null;
  topicId?: string | null;
  releaseDate?: string | null;
  releaseDateIso?: string | null;
  releaseMonth?: string | null;
  position?: number | null;
  metacriticAvg?: number | string | null;
  lyrics?: string | null;
  // Letra sincronizada (formato LRC: "[mm:ss.cc]texto" por linha) — cadastrada
  // pelo próprio dono do artista na tela de sincronização. Ausente/vazia
  // significa que a faixa continua mostrando só a letra estática (lyrics).
  syncedLyrics?: string | null;
  description?: string | null;
  category?: string | null;
  // Galeria da "Performance em fotos" (coluna V de "Music Videos", em JSON). Só existe quando a
  // linha tem fotos legíveis — vídeo comum nunca ganha o campo.
  fotos?: string[];
  genero?: string | null;
  trackOrder?: number | null;
  // Foto de perfil do artista (aba ARTISTAS, planilha "usuarios") — distinta
  // de coverUrl, que é a capa da música/vídeo. Usada nas capas dinâmicas de
  // Catálogo > Início (nº1 de cada chart com o rosto do artista).
  artistPhotoUrl?: string | null;
  // Código único (Musicas!Z / Albuns!L) — usado pros botões Shop/Info/Visual
  // (ver extraMaterialController.ts). Ausente em conteúdo legado sem código.
  codigoUnico?: string | null;
  // Tipo do lançamento (musicas.tipo_single: "Single", "Tracklist Album"...).
  // Usado pelas playlists pra repetir o cruzamento dos charts, em que o
  // single vence a faixa de álbum de mesmo título.
  tipoSingle?: string | null;
  // Quantidade de semanas no chart. Pra música vem direto da própria linha
  // (Musicas!L, "WEEKS"); pra vídeo e álbum não existe coluna própria —
  // é cruzado depois de buildCleanItem (ver getEmpirePlayForumTopicController):
  // vídeo usa Musicas!M ("WEEKS VIDEO") da música vinculada via "Nome
  // original nos charts"; álbum usa "EDIÇÃO CHARTS ÁLBUMS"!C casado pelo
  // título do álbum.
  semanasNoChart?: number | null;
}

export interface EmpirePlayCleanAlbumTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  trackOrder: number;
  disco?: number;
  coverUrl?: string | null;
  audioUrl?: string | null;
  releaseDate?: string | null;
  lyrics?: string | null;
  syncedLyrics?: string | null;
  telegramTopicId?: string | null;
}

export interface EmpirePlayCleanAlbum {
  id: string;
  title: string;
  artist: string;
  coverUrl?: string | null;
  releaseDate?: string | null;
  releaseDateIso?: string | null;
  metacriticAvg?: number | string | null;
  // Imagens do encarte (coluna "Encarte" da aba Albuns, URLs separadas por
  // ", " no cadastro) — exibidas na página do álbum junto com as faixas.
  encarte: string[];
  // Código único (Albuns!L) — usado pros botões Shop/Info/Visual (ver
  // extraMaterialController.ts). Ausente em álbuns legados sem código.
  codigoUnico?: string | null;
  tracks: EmpirePlayCleanAlbumTrack[];
}

export interface ForumComment {
  id?: string;
  timestamp: string;
  title: string;
  player: string;
  comment: string;
  rating: number | string | null;
}

function getValue(record: SheetRecord, aliases: string[]): string | null {
  for (const alias of aliases) {
    const normalizedAlias = normalizeHeader(alias);
    const value = record[normalizedAlias];
    if (normalizeText(value)) {
      return normalizeText(value);
    }
  }
  return null;
}

function itemMatchesArtist(item: EmpirePlayCleanItem, filterArtist: string): boolean {
  if (normalizeComparison(item.artist).includes(filterArtist)) return true;
  return (item.featArtists || []).some((a) => normalizeComparison(a).includes(filterArtist));
}

function getValueWithAlias(
  record: SheetRecord,
  aliases: string[],
): { value: string; alias: string } | null {
  for (const alias of aliases) {
    const normalizedAlias = normalizeHeader(alias);
    const value = record[normalizedAlias];
    if (normalizeText(value)) {
      return { value: normalizeText(value) as string, alias };
    }
  }
  return null;
}

/**
 * Determina a fonte real do vídeo (youtube/drive/telegram) a partir do valor
 * bruto e de qual coluna da planilha ele veio. Usado apenas como fallback
 * quando a linha não tem a coluna "arquivo_fonte" preenchida.
 */
function resolveVideoSource(
  value: string,
  matchedAlias: string,
): "youtube" | "vimeo" | "drive" | "telegram" | null {
  if (/youtube\.com|youtu\.be/i.test(value)) return "youtube";
  if (/vimeo\.com/i.test(value)) return "vimeo";
  if (/drive\.google\.com/i.test(value)) return "drive";
  if (/^(https?:\/\/)?t\.me\//i.test(value)) return "telegram";

  const alias = matchedAlias.toLowerCase();
  if (alias.includes("telegram")) return "telegram";
  if (alias.includes("drive")) return "drive";
  if (alias.includes("vimeo")) return "vimeo";
  if (alias.includes("youtube")) return "youtube";

  return null;
}

/**
 * Resolve o link/token de reprodução do vídeo e sua fonte.
 *
 * Conforme o mapeamento oficial da planilha: a coluna "arquivo_fonte" é o
 * sinal AUTORITATIVO de qual coluna contém o dado certo — nunca deve ser
 * adivinhado por conteúdo. Na aba "Music Videos" cada fonte tem sua própria
 * coluna (telegram_file_id / drive_url / youtube_url); na aba "Videos" as
 * três fontes compartilham uma única coluna genérica ("ID do arquivo").
 */
function resolveVideoUrlAndSource(record: SheetRecord): {
  videoUrl: string | null;
  videoSource: "youtube" | "vimeo" | "drive" | "telegram" | null;
} {
  const explicitFonte = normalizeComparison(getValue(record, ["arquivo_fonte", "fonte"]) || "");

  if (
    explicitFonte === "telegram" ||
    explicitFonte === "drive" ||
    explicitFonte === "youtube" ||
    explicitFonte === "vimeo"
  ) {
    const specificAliases: Record<string, string[]> = {
      // "ID da mensagem (reconvertido)" é preenchida pelo script de
      // reconversão (telegram-media/scripts/retranscode-videos.ts): aponta
      // pra uma cópia leve/compatível do mesmo vídeo, já reenviada ao grupo
      // de arquivo. Tem prioridade máxima — assim que um vídeo é
      // reconvertido, o app passa a servir a cópia leve automaticamente.
      //
      // A aba "Music Videos" também tem DUAS colunas "ID da mensagem": a
      // primeira (logo após o título) é o ID no grupo ORIGINAL do Telegram;
      // a segunda (logo após "fonte", sufixada "id_da_mensagem_2" pelo
      // dedupeHeaders) é o ID no grupo de ARQUIVO — o único que o serviço
      // de streaming (telegram-media) realmente lê, já que o proxy do
      // Worker nunca envia um chatId alternativo. Por isso ela tem
      // prioridade sobre a primeira; a primeira coluna não serve pra tocar
      // o vídeo.
      telegram: [
        "id_da_mensagem_reconvertido",
        "id_da_mensagem_2",
        "message_id",
        "id_mensagem",
        "id_da_mensagem",
        "telegram_file_id",
        "id_do_arquivo",
      ],
      // "link_do_video" (coluna "Link do vídeo" da aba Music Videos) é onde
      // o Gestão grava o link de vídeos enviados direto pelo app ao Drive —
      // não há uma coluna "drive_url" dedicada nessa aba.
      drive: ["drive_url", "link_do_video", "id_do_arquivo"],
      youtube: ["youtube_url", "link_do_video", "id_do_arquivo"],
      vimeo: ["vimeo_url", "link_do_video", "id_do_arquivo"],
    };
    const value = getValue(record, specificAliases[explicitFonte]);
    return {
      videoUrl: value,
      videoSource: value ? (explicitFonte as "youtube" | "vimeo" | "drive" | "telegram") : null,
    };
  }

  // Sem "arquivo_fonte" preenchido: cai para a heurística por conteúdo/coluna
  const videoUrlAliases = [
    "id_do_arquivo",
    "youtube_url",
    "drive_url",
    "telegram_file_id",
    "video_url",
    "link_do_video",
    "link_video",
    "link",
  ];
  const match = getValueWithAlias(record, videoUrlAliases);
  if (!match) return { videoUrl: null, videoSource: null };
  return { videoUrl: match.value, videoSource: resolveVideoSource(match.value, match.alias) };
}

export function parseDateToIso(value: string | null): string | null {
  if (!value) return null;

  const ddmmyyyy = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (ddmmyyyy) {
    const [, day, month, year] = ddmmyyyy;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }

  const yyyymmdd = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (yyyymmdd) {
    return `${yyyymmdd[1]}-${yyyymmdd[2]}-${yyyymmdd[3]}`;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toISOString().slice(0, 10);
}

const REPORT_PENDING_WINDOW_MS = 6 * 60 * 60 * 1000;

/**
 * A coluna "Reportado em" (ISO, gravada por reportVideoController) marca um
 * reprocessamento em andamento. O script de reconversão a limpa assim que
 * termina; a janela de 6h aqui é só uma rede de segurança caso o workflow
 * nunca rode ou falhe silenciosamente, pra o botão não travar pra sempre.
 */
function isReportPending(reportedAtRaw: string | null): boolean {
  if (!reportedAtRaw) return false;
  const reportedAt = new Date(reportedAtRaw);
  if (Number.isNaN(reportedAt.getTime())) return false;
  return Date.now() - reportedAt.getTime() < REPORT_PENDING_WINDOW_MS;
}

function extractReleaseMonth(isoDate: string | null): string | null {
  if (!isoDate) return null;
  const [year, month] = isoDate.split("-");
  return `${month}/${year}`;
}

function matchesMonth(isoDate: string | null, requestedMonth?: string): boolean {
  if (!requestedMonth) return true;
  if (!isoDate) return false;

  const filter = requestedMonth.trim();
  const [year, month] = isoDate.split("-");
  const mmYyyy = `${month}/${year}`;
  const yyyyMm = `${year}-${month}`;

  return (
    filter === mmYyyy || filter === yyyyMm || filter === `${month}-${year}` || filter === month
  );
}

/**
 * Converte um registro bruto da planilha em objeto de domínio limpo do produto (camelCase)
 * sem metadados internos (telegram_file_id, drive_folder_id, etc)
 */
export function buildCleanItem(
  sheetName: string,
  record: SheetRecord,
  index: number,
): EmpirePlayCleanItem {
  let title = getValue(record, [
    "nome_da_musica",
    "nome_do_video",
    "nome_do_album",
    "nome",
    "titulo",
    "titulo_do_video",
    "titulo_do_album",
    "musica",
  ]);

  let artist = getValue(record, [
    "act_principal",
    "artista",
    "nome_do_criador",
    "nome_do_artista",
    "act",
    "enviado_por",
    "id_do_criador",
  ]);

  // As abas de chart (Top_50_Spotify/Top_Songs_Apple_Music/Top_Videos_YT)
  // não têm coluna própria de artista — o fallback de "artist" acima ou vem
  // vazio, ou cai no id_do_criador (um ID numérico do Telegram, não um
  // nome), e sem essa checagem esse valor vazava como se fosse o nome do
  // artista (ou virava "Artista Independente" perdendo o dado de verdade).
  // O "Título" da própria aba já vem como "Artista - Música" nesses casos,
  // então reusa o mesmo split abaixo.
  // A aba "Albuns" não tem coluna própria de artista — "nome_do_criador"
  // guarda o jogador que publicou (ou nem isso), então usá-la como "artist"
  // faz o Fórum/widgets mostrarem "Jogador" genérico em vez do nome real do
  // artista. O título do álbum SEMPRE vem como "Artista - Título" (mesma
  // convenção usada em createAlbumController), então pra Albuns o split do
  // título é sempre mais confiável que qualquer coluna de "criador".
  if (sheetName === "Albuns" && title) {
    const albumDashMatch = title.match(/^(.+?)\s[-–—]\s(.+)$/);
    if (albumDashMatch) {
      artist = albumDashMatch[1].trim();
      title = albumDashMatch[2].trim();
    }
  }

  const looksLikeRawId = (v: string | null | undefined) => !!v && /^\d+$/.test(v.trim());
  if (title && (!artist || looksLikeRawId(artist))) {
    const dashMatch = title.match(/^(.+?)\s[-–—]\s(.+)$/);
    if (dashMatch) {
      artist = dashMatch[1].trim();
      title = dashMatch[2].trim();
    }
  }

  // A aba "Music Videos" (Vídeos + Music Videos consolidados) não tem
  // colunas dedicadas de título/artista — o jogador nomeia o tópico do
  // Telegram como "Artista - Nome do vídeo" e é esse texto (coluna "Título
  // do tópico") que carrega os dois dados. Checa a presença da própria
  // coluna em vez do nome do sheetName (que agora também pode ser "Videos",
  // já que os dois catálogos foram unificados na mesma aba real).
  if (!title || !artist) {
    const topicTitle = getValue(record, ["titulo_do_topico"]);
    const dashMatch = topicTitle?.match(/^(.+?)\s[-–—]\s(.+)$/);
    if (dashMatch) {
      if (!artist) artist = dashMatch[1].trim();
      if (!title) title = dashMatch[2].trim();
    } else if (!title && topicTitle) {
      title = topicTitle;
    }
  }

  // SEGUNDA FONTE DE ARTISTA (bug real, clipe "thorns" da Clara Kant publicado pelo
  // Junior em 17/12/2026): "Music Videos" não tem coluna de artista — o nome mora no
  // prefixo do título (coluna B). Quando esse prefixo some, o artista sumia junto e a
  // linha virava "Artista Independente" no catálogo inteiro, mesmo com a coluna P ("Nome
  // original nos charts") da MESMA linha dizendo "Clara Kant - thorns". Era o que
  // acontecia com ~10 linhas da aba (os 16 clipes legados da Jessica, "Fuori Rotta
  // (Acustico)", "CURSED BLESSED"...), cada uma consertada à mão num controller próprio.
  // getReleasesForEditController já usava essa mesma segunda fonte ("senão o clipe sumia
  // da lista de edição do próprio dono"); aqui o leitor que o catálogo/Fórum/playlists
  // usam continuava com fonte única. NÃO mexe no título: P serve só pra achar o artista
  // (o título em B pode ter sufixo que P não tem, ex: "(Acustico)", "@VMAs").
  if (!artist) {
    const artistaDosCharts = artistaDoPrefixo(getValue(record, ["nome_original_nos_charts"]));
    if (artistaDosCharts) artist = artistaDosCharts;
  }

  title = title || `Item ${index + 1}`;
  artist = artist || "Artista Independente";

  // A coluna "Nome da música"/título do tópico sempre chega como
  // "Artista - Título" (é o texto digitado pelo jogador). Antes só se fazia
  // esse split quando "artist" vinha vazio (fallback) — como o act_principal
  // normalmente já existe, o título nunca era limpo e a UI mostrava
  // "Artista - Título" inteiro repetido junto do nome do artista. Agora
  // sempre remove esse prefixo do título, independente de já ter "artist".
  // Corrige de passagem títulos que ficaram gravados com o prefixo
  // duplicado (bug antigo de dedupeArtistPrefix em gestaoController.ts/
  // editController.ts: "Hyun - Hyun - Backstreetboys" em vez de "Hyun -
  // Backstreetboys") — remove QUALQUER quantidade de repetições consecutivas
  // do prefixo "Artista - ", não só uma.
  let cleanDashMatch = title.match(/^(.+?)\s[-–—]\s(.+)$/);
  while (cleanDashMatch) {
    const rest = cleanDashMatch[2].trim();
    const nextMatch = rest.match(/^(.+?)\s[-–—]\s(.+)$/);
    if (nextMatch && normalizeComparison(nextMatch[1]) === normalizeComparison(cleanDashMatch[1])) {
      title = rest;
      cleanDashMatch = nextMatch;
    } else {
      title = rest;
      break;
    }
  }

  // ARTISTA 2-6 (colunas O-S em Musicas, I-M em faixas de álbum) — artistas
  // participantes/feat. além do ACT PRINCIPAL. Precisa aparecer no perfil de
  // TODOS os artistas envolvidos, não só do principal, e formar o
  // "Artista, Feat 1, Feat 2" padrão Spotify na exibição.
  const featArtists = [
    getValue(record, ["artista_2"]),
    getValue(record, ["artista_3"]),
    getValue(record, ["artista_4"]),
    getValue(record, ["artista_5"]),
    getValue(record, ["artista_6"]),
  ].filter((v): v is string => !!v && v.trim().length > 0);

  const album = getValue(record, ["album", "nome_do_album", "album_nome"]);
  const coverUrl = getValue(record, [
    "capa_da_musica",
    "capa_do_album",
    "thumb",
    "capa",
    "thumbnail_url",
    "imagem",
    "cover_url",
  ]);
  // "id_do_topico" NÃO deve entrar aqui: é um índice de referência interno,
  // nunca um link reproduzível. Usá-lo como fallback fazia linhas sem áudio/
  // vídeo preenchido (ex: aba Top_Videos_YT) tocarem o número do tópico como
  // se fosse uma URL — causa raiz de vídeos "quebrados" tipo "/28", "/30".
  const audioUrl = getValue(record, [
    "id_do_arquivo",
    "link_do_audio",
    "link_audio",
    "audio_url",
    "link",
    "drive_url",
    "youtube_url",
    "telegram_file_url",
  ]);
  const { videoUrl, videoSource } = resolveVideoUrlAndSource(record);
  const telegramMessageId = videoSource === "telegram" ? videoUrl : null;
  const reportPending = isReportPending(getValue(record, ["reportado_em"]));
  // Mesma prioridade do empireuploadsfinal/src/utils/mediaUtils.ts (getTelegramPostPath):
  // ref_telegram_id > telegram_topic_id > id.
  const telegramTopicId = getValue(record, [
    "ref_telegram_id",
    "telegram_topic_id",
    "id_do_topico",
    "message_thread_id",
  ]);
  const releaseDate = getValue(record, [
    "data_de_lancamento",
    "data_lancamento",
    "data",
    "data_de_publicacao",
    "data_do_envio",
  ]);
  const releaseDateIso = parseDateToIso(releaseDate);

  const positionValue = getValue(record, ["posicao", "posição"]);
  const position =
    positionValue && !Number.isNaN(Number(positionValue)) ? Number(positionValue) : null;

  const metacriticAvg = getValue(record, [
    "metacritic_avg",
    "metacritic",
    "media_metacritic",
    "media_critica",
    "nota_media",
    "media_likes",
    "media_like",
  ]);
  const lyrics = getValue(record, ["letra", "lyrics", "letra_da_musica"]);
  const syncedLyrics = getValue(record, ["letra_sincronizada"]);
  const description = getValue(record, ["descricao", "descrição", "description"]);
  // "Fotos" é a coluna V, acrescentada depois da U. Enquanto a linha 1 da planilha não tiver esse
  // cabeçalho escrito, o leitor chama a coluna de "coluna_22" (índice 21) — ler as duas chaves é o
  // que faz a galeria aparecer sem depender de ninguém editar o cabeçalho à mão.
  const fotos = lerFotosDaCelula(getValue(record, ["fotos", "coluna_22"]));
  const category = getValue(record, [
    "tipo_de_video",
    "categoria",
    "tipo_video",
    "categoria_video",
    "tipo",
  ]);
  // Gênero musical (coluna própria em Musicas/Albuns, distinta de
  // "categoria" que é sobre TIPO de vídeo) — usado pra agrupar por estilo
  // no ranking do Metacritic (Acervo).
  const genero = getValue(record, ["genero", "gênero", "genero_da_musica", "genero_do_album"]);

  const trackOrderValue = getValue(record, [
    "ordem",
    "ordem_da_faixa",
    "ordem_faixa",
    "track_number",
  ]);
  const trackOrder =
    trackOrderValue && !Number.isNaN(Number(trackOrderValue)) ? Number(trackOrderValue) : null;

  // "Código único" (Musicas!Z/Albuns!L, mesma coluna usada em EDIÇÃO CHARTS)
  // é a única outra coisa gravada na linha que não muda de posição — ao
  // contrário do índice de leitura, que muda sozinho toda vez que uma linha
  // é inserida/removida/reordenada antes dela.
  const codigoUnicoParaId = getValue(record, ["codigo_unico"]);

  // Semanas no chart — só existe de graça aqui pra música (Musicas!L,
  // "WEEKS"), já que é a própria linha lida. Vídeo/álbum não têm essa
  // coluna na própria aba e são cruzados depois (ver
  // getEmpirePlayForumTopicController).
  const weeksValue = sheetName === "Musicas" ? getValue(record, ["weeks"]) : null;
  const semanasNoChart =
    weeksValue && !Number.isNaN(Number(weeksValue)) ? Number(weeksValue) : null;

  const item: EmpirePlayCleanItem = {
    // Antes era só `${sheetName}_${index+1}` (posição na leitura da planilha
    // naquele instante) — um ID fantasma que MUDA sozinho toda vez que uma
    // linha é inserida/removida/reordenada antes dela. Um link salvo (ou só
    // a navegação entre telas) podia então abrir o tópico de OUTRA música
    // completamente, misturando comentários — causa raiz confirmada (ex:
    // "musicas_198"/"videos_idx215" abrindo/comentando em cima de uma música
    // totalmente diferente, sem bater com nada na planilha — comentários de
    // "Bad Friend" do Anníbal ficando presos num id fantasma que hoje aponta
    // pra "Boulangerie" é exatamente esse caso).
    // Agora usa o ID real e estável do tópico (message_thread_id/
    // id_do_topico/ref_telegram_id) sempre que existe; se não existir, cai
    // pro "Código único" da linha (também estável, não depende de posição);
    // só usa o índice de leitura como ÚLTIMO recurso, pra linhas que nunca
    // tiveram nem tópico nem código (ex: algumas entradas de chart puramente
    // numéricas) — sabendo que esse último caso ainda pode ficar instável.
    // Álbuns usam um esquema de ID diferente das outras abas: o backfill de
    // topicId em forumController.ts já grava o ID de álbum COM o prefixo
    // "album_" (ex: "album_1789526186644_d1fj53"), e é esse mesmo formato
    // (sem prefixo "albuns_" duplicado) que getEmpirePlayAlbunsController usa
    // e que o deep-link de "Lançamentos Recentes" precisa bater exatamente
    // pra abrir o tópico certo (ver Forum.tsx, matcher de pendingDeepLinkId).
    id:
      sheetName === "Albuns"
        ? telegramTopicId?.startsWith("album_")
          ? telegramTopicId
          : `album_${telegramTopicId || codigoUnicoParaId || `idx${index + 1}`}`
        : `${sheetName.toLowerCase().replace(/\s+/g, "_")}_${
            telegramTopicId || codigoUnicoParaId || `idx${index + 1}`
          }`,
    type: sheetName.toLowerCase().replace(/\s+/g, "-"),
    title,
    artist,
  };

  if (featArtists.length > 0) {
    item.featArtists = featArtists;
    item.displayArtists = [artist, ...featArtists].join(", ");
  }

  if (album) item.album = album;
  if (coverUrl) item.coverUrl = coverUrl;
  if (audioUrl) item.audioUrl = audioUrl;
  if (videoUrl) item.videoUrl = videoUrl;
  if (videoSource) item.videoSource = videoSource;
  if (telegramMessageId) item.telegramMessageId = telegramMessageId;
  if (reportPending) item.reportPending = true;
  if (telegramTopicId) item.telegramTopicId = telegramTopicId;
  if (releaseDate) item.releaseDate = releaseDate;
  if (releaseDateIso) {
    item.releaseDateIso = releaseDateIso;
    item.releaseMonth = extractReleaseMonth(releaseDateIso);
  }
  if (position !== null) item.position = position;
  if (metacriticAvg) item.metacriticAvg = metacriticAvg;
  if (lyrics) item.lyrics = lyrics;
  if (syncedLyrics) item.syncedLyrics = syncedLyrics;
  if (description) item.description = description;
  if (fotos.length > 0) item.fotos = fotos;
  if (category) item.category = category;
  if (genero) item.genero = genero;
  if (trackOrder !== null) item.trackOrder = trackOrder;
  if (semanasNoChart !== null) item.semanasNoChart = semanasNoChart;

  // Código único (Musicas!Z / Albuns!L) — chave de cruzamento com
  // EDIÇÃO CHARTS/EDIÇÃO CHARTS ÁLBUMS e agora também com Extra_Musicas/
  // Extra_Albuns (botões Shop/Info/Visual, ver extraMaterialController.ts).
  const codigoUnico = getValue(record, ["codigo_unico"]);
  if (codigoUnico) item.codigoUnico = codigoUnico;
  const tipoSingle = getValue(record, ["tipo_single"]);
  if (tipoSingle) item.tipoSingle = tipoSingle;

  return item;
}

/**
 * GET /api/empire-play/user
 * Lê o Telegram_ID do usuário autenticado no Empire Hub, faz a busca na Coluna B
 * da aba Jogadores e retorna apenas os dados do perfil (Nome do OFF e lista de Artistas).
 */
export async function getEmpirePlayUserController(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const fromQuery = url.searchParams.get("telegram_id") || url.searchParams.get("tgId");
  const fromHeader = request.headers.get("x-telegram-id");
  const telegramId = String(fromQuery || fromHeader || "").trim();

  try {
    const profile = await getUserProfile(telegramId);
    return new Response(
      JSON.stringify({
        success: true,
        data: {
          playerName: profile.playerName,
          telegramId: profile.telegramId,
          artistName: profile.artistName,
          associatedArtists: profile.associatedArtists,
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  } catch (error: any) {
    return new Response(
      JSON.stringify({
        success: true,
        data: {
          playerName: "Jogador",
          telegramId: telegramId || "guest",
          artistName: "Artista Independente",
          associatedArtists: ["Artista Independente"],
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}

/**
 * GET /api/empire-play/home
 * Lê as abas Top_50_Spotify, Top_Songs_Apple_Music, Top_Videos_YT e os 30 lançamentos mais recentes
 * da aba Musicas (ordenados por data de lançamento).
 */
// Pasta "Capa Playlist" no Drive (dentro de Empire Hub) — guarda os moldes
// das capas dinâmicas e a foto "Substituta" usada quando o artista não tem
// foto cadastrada na aba ARTISTAS. Resolvido por nome (não ID fixo), porque
// apagar+subir de novo no Drive gera um ID novo mesmo com o mesmo nome.
const CAPA_PLAYLIST_FOLDER_ID = "1KgGwing62UB9bf6MqhNlbi9mREs70sUJ";

export async function getEmpirePlayHomeController(): Promise<Response> {
  try {
    const [
      spotifyRecords,
      appleRecords,
      youtubeRecords,
      musicaRecords,
      videoRecords,
      artistRecords,
      fallbackPhotoFile,
    ] = await Promise.all([
      // Cache curto (2min) nas 4 leituras mais repetidas dessa tela — eram
      // as que apareciam batendo no limite de requisições/minuto da API do
      // Sheets no log real (logsSistema!LOGS), e cachedRead também serve o
      // último dado bom em vez de vazio quando a leitura falha mesmo assim.
      cachedRead("home:Top_50_Spotify", 120_000, () =>
        sheetsService.readSheetObjects("Top_50_Spotify"),
      ).catch(() => []),
      cachedRead("home:Top_Songs_Apple_Music", 120_000, () =>
        sheetsService.readSheetObjects("Top_Songs_Apple_Music"),
      ).catch(() => []),
      cachedRead("home:Top_Videos_YT", 120_000, () =>
        sheetsService.readSheetObjects("Top_Videos_YT"),
      ).catch(() => []),
      musicasDoD1OuPlanilha().catch(() => []),
      lerMusicVideosComoObjetos().catch(() => []),
      // ARTISTAS vive na planilha "usuarios" (diferente da "principal" usada
      // acima) — é de lá que vem a foto de perfil de verdade do artista,
      // pra distinguir da capa da música/vídeo. Era a leitura que mais
      // aparecia falhando por limite de API nos logs — o cache aqui é o que
      // resolve o "abro a tela e a foto do artista virou a padrão".
      cachedRead("home:ARTISTAS", 120_000, () =>
        googleSheetsService.usuarios.readSheetObjects("ARTISTAS"),
      ).catch(() => []),
      findFileByName(CAPA_PLAYLIST_FOLDER_ID, "substituta").catch(() => null),
    ]);
    const fallbackPhotoUrl = fallbackPhotoFile
      ? `https://drive.google.com/uc?export=view&id=${fallbackPhotoFile.id}`
      : null;

    // Nunca mostra faixa Pendente (sem tópico ainda) na playlist Hot — ela
    // não é conteúdo publicado de verdade, só existe internamente até
    // alguém decidir abrir o tópico.
    const recentMusicas = musicaRecords
      .filter((rec) => (getValue(rec, ["pendente"]) || "").trim().toLowerCase() !== "sim")
      .map((rec, idx) => buildCleanItem("Musicas", rec, idx))
      .sort((a, b) => {
        if (a.releaseDateIso && b.releaseDateIso) {
          return b.releaseDateIso.localeCompare(a.releaseDateIso);
        }
        return b.id.localeCompare(a.id);
      })
      .slice(0, 100);

    // Nomes cadastrados de verdade em ARTISTAS — usados abaixo pra corrigir
    // erro de digitação no nome do artista vindo das abas de chart (elas não
    // têm coluna própria de artista, então herdam o texto livre do Título,
    // que às vezes tem erro, ex: "Abigal" em vez de "Abigail"). Corrigir
    // ANTES de qualquer cruzamento é essencial: sem isso nem a capa do
    // catálogo nem a foto do artista são encontradas, porque o nome errado
    // não bate com o cadastro.
    const knownArtistNames: string[] = [];
    for (const rec of artistRecords) {
      const nomeRaw = normalizeText(rec["nome"]);
      if (nomeRaw) knownArtistNames.push(nomeRaw);
    }
    const correctArtistNames = (items: EmpirePlayCleanItem[]): EmpirePlayCleanItem[] =>
      items.map((item) => ({ ...item, artist: correctArtistName(item.artist, knownArtistNames) }));

    // As abas de chart (Top_50_Spotify/Top_Songs_Apple_Music/Top_Videos_YT)
    // só guardam posição/título — não têm coluna própria de nota Metacritic
    // nem de likes, então esse dado nunca aparecia nos cards de destaque.
    // Cruza cada entrada do chart com o catálogo real (Musicas/Music Videos)
    // por artista+título pra herdar a nota/likes já calculados lá.
    const musicaAllItems = correctArtistNames(
      musicaRecords.map((rec, idx) => buildCleanItem("Musicas", rec, idx)),
    );
    const videoAllItems = correctArtistNames(
      videoRecords.map((rec, idx) => buildCleanItem("Videos", rec, idx)),
    );

    const buildScoreIndex = (items: EmpirePlayCleanItem[]) => {
      const map = new Map<string, string>();
      for (const it of items) {
        if (!it.metacriticAvg) continue;
        const key = `${normalizeComparison(it.artist)}::${normalizeComparison(it.title)}`;
        if (!map.has(key)) map.set(key, String(it.metacriticAvg));
      }
      return map;
    };
    const musicaScoreIndex = buildScoreIndex(musicaAllItems);
    const videoScoreIndex = buildScoreIndex(videoAllItems);

    const enrichWithScore = (
      chartItems: EmpirePlayCleanItem[],
      scoreIndex: Map<string, string>,
    ): EmpirePlayCleanItem[] =>
      chartItems.map((item) => {
        if (item.metacriticAvg) return item;
        const key = `${normalizeComparison(item.artist)}::${normalizeComparison(item.title)}`;
        const score = scoreIndex.get(key);
        return score ? { ...item, metacriticAvg: score } : item;
      });

    // Top_Songs_Apple_Music/Top_Videos_YT também não têm coluna própria de
    // capa — mesmo cruzamento por artista+título com o catálogo real, agora
    // pra herdar coverUrl (capa do single/vídeo), usada nos quadrados
    // laterais da capa dinâmica do Apple Music.
    const buildCoverIndex = (items: EmpirePlayCleanItem[]) => {
      const map = new Map<string, string>();
      for (const it of items) {
        if (!it.coverUrl) continue;
        const key = `${normalizeComparison(it.artist)}::${normalizeComparison(it.title)}`;
        if (!map.has(key)) map.set(key, it.coverUrl);
      }
      return map;
    };
    const musicaCoverIndex = buildCoverIndex(musicaAllItems);
    const videoCoverIndex = buildCoverIndex(videoAllItems);

    const enrichWithCover = (
      chartItems: EmpirePlayCleanItem[],
      coverIndex: Map<string, string>,
    ): EmpirePlayCleanItem[] =>
      chartItems.map((item) => {
        if (item.coverUrl) return item;
        const key = `${normalizeComparison(item.artist)}::${normalizeComparison(item.title)}`;
        const cover = coverIndex.get(key);
        return cover ? { ...item, coverUrl: cover } : item;
      });

    // Foto de PERFIL do artista (aba ARTISTAS) — cruzada por nome normalizado,
    // diferente de coverUrl (capa da música/vídeo). Usada nas capas dinâmicas
    // de Catálogo > Início.
    const artistPhotoIndex = new Map<string, string>();
    for (const rec of artistRecords) {
      const nome = normalizeComparison(rec["nome"]);
      const foto = normalizeText(rec["foto"]);
      if (nome && foto && !artistPhotoIndex.has(nome)) artistPhotoIndex.set(nome, foto);
    }
    const enrichWithArtistPhoto = (items: EmpirePlayCleanItem[]): EmpirePlayCleanItem[] =>
      items.map((item) => {
        const foto = artistPhotoIndex.get(normalizeComparison(item.artist)) || fallbackPhotoUrl;
        return foto ? { ...item, artistPhotoUrl: foto } : item;
      });

    const topSpotify = enrichWithArtistPhoto(
      enrichWithCover(
        enrichWithScore(
          correctArtistNames(
            spotifyRecords.map((rec, idx) => buildCleanItem("Top_50_Spotify", rec, idx)),
          ),
          musicaScoreIndex,
        ),
        musicaCoverIndex,
      ),
    );
    const topAppleMusic = enrichWithArtistPhoto(
      enrichWithCover(
        enrichWithScore(
          correctArtistNames(
            appleRecords.map((rec, idx) => buildCleanItem("Top_Songs_Apple_Music", rec, idx)),
          ),
          musicaScoreIndex,
        ),
        musicaCoverIndex,
      ),
    );
    const topYoutube = enrichWithArtistPhoto(
      enrichWithCover(
        enrichWithScore(
          correctArtistNames(
            youtubeRecords.map((rec, idx) => buildCleanItem("Top_Videos_YT", rec, idx)),
          ),
          videoScoreIndex,
        ),
        videoCoverIndex,
      ),
    );
    const recentMusicasWithPhoto = enrichWithArtistPhoto(recentMusicas);

    return new Response(
      JSON.stringify({
        success: true,
        data: {
          topSpotify,
          topAppleMusic,
          topYoutube,
          recentMusicas: recentMusicasWithPhoto,
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  } catch (error: any) {
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Erro ao carregar dados da Home do Empire Play.",
      }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}

/**
 * GET /api/empire-play/musicas
 * Lê a aba Musicas com suporte a busca textual e filtro por artista/mês.
 *
 * `?pendentes=1` inclui as músicas pendentes — só para ESCOLHER a música de um
 * clipe. "Material Antigo" nasce sempre pendente, então sem isto o jogador não
 * achava a própria música e vinculava o clipe numa errada (caso "Obsession",
 * 12/2026). A pendente vai só com id, título, artista e capa: nada de áudio ou
 * letra do que ainda não foi lançado. Sem o parâmetro, nada muda (Fórum etc.).
 */
export async function getEmpirePlayMusicasController(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const filterArtist = normalizeComparison(
    url.searchParams.get("artist") || url.searchParams.get("artista") || "",
  );
  const filterMonth = url.searchParams.get("month") || url.searchParams.get("mes") || "";
  const filterQuery = normalizeComparison(
    url.searchParams.get("q") ||
      url.searchParams.get("search") ||
      url.searchParams.get("busca") ||
      "",
  );

  try {
    // Catálogo de música agora lê do D1 (ver readMusicasFromD1 acima) — cai
    // pro Sheets só se o binding D1 não estiver disponível no ambiente
    // (ex: local sem CATALOGO_DB), nunca em produção.
    const records = await musicasDoD1OuPlanilha();
    // Faixa "Pendente" (Sim) nunca aparece no Fórum — só existe internamente
    // até alguém decidir lançar oficialmente nos charts (mesma regra já
    // aplicada na playlist Hot, ver getEmpirePlayHomeController).
    const ehPendente = (rec: SheetRecord) => (getValue(rec, ["pendente"]) || "").trim().toLowerCase() === "sim";
    let items = records
      .filter((rec) => !ehPendente(rec))
      .map((rec, idx) => buildCleanItem("Musicas", rec, idx));

    if (url.searchParams.get("pendentes") === "1") {
      items = items.concat(
        records.filter(ehPendente).map((rec, idx) => {
          const { id, title, artist, coverUrl } = buildCleanItem("Musicas", rec, idx);
          return { id: `pendente_${id}`, title, artist, coverUrl, pendente: true } as unknown as EmpirePlayCleanItem;
        }),
      );
    }

    if (filterArtist) {
      items = items.filter((item) => itemMatchesArtist(item, filterArtist));
    }

    if (filterMonth) {
      items = items.filter((item) => matchesMonth(item.releaseDateIso ?? null, filterMonth));
    }

    if (filterQuery) {
      items = items.filter((item) => {
        const haystack = normalizeComparison(
          [item.title, item.artist, item.album, item.lyrics, item.description]
            .filter(Boolean)
            .join(" "),
        );
        return haystack.includes(filterQuery);
      });
    }

    // Ordenar por data de lançamento (mais recente primeiro) — itens sem
    // data ficam por último, na ordem em que já vieram da planilha, em vez
    // de espalhados aleatoriamente entre os datados (bug antigo: retornar 0
    // pra qualquer par onde um dos dois não tinha data deixava o array
    // praticamente na ordem crua da planilha).
    items.sort((a, b) => {
      if (a.releaseDateIso && b.releaseDateIso)
        return b.releaseDateIso.localeCompare(a.releaseDateIso);
      if (a.releaseDateIso) return -1;
      if (b.releaseDateIso) return 1;
      return 0;
    });

    return new Response(
      JSON.stringify({
        success: true,
        data: items,
      }),
      { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  } catch (error: any) {
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Erro ao buscar músicas.",
      }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}

/**
 * GET /api/empire-play/videos
 * Lê a aba "Music Videos" — que, apesar do nome, hoje guarda TODOS os tipos
 * de vídeo (Music Video, Live, Video, Dance Video, Behind the Scenes,
 * Lyric Video, Visualizer, Trailer etc), diferenciados pela coluna "Tipo de
 * vídeo". As abas "Videos" e "Comentarios_Videos" que a spec original
 * previa não existem mais na planilha — foram todas consolidadas aqui. O
 * app trata isso como um catálogo único "Vídeos", filtrável por tag no
 * frontend (ou via ?category= aqui no backend).
 */
export async function getEmpirePlayVideosController(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const filterArtist = normalizeComparison(
    url.searchParams.get("artist") || url.searchParams.get("artista") || "",
  );
  const filterQuery = normalizeComparison(
    url.searchParams.get("q") || url.searchParams.get("search") || "",
  );
  const filterCategory = normalizeComparison(
    url.searchParams.get("category") || url.searchParams.get("tipo_video") || "",
  );

  try {
    const records = await lerMusicVideosComoObjetos();
    let items = records.map((rec, idx) => buildCleanItem("Videos", rec, idx));

    // "Performance em fotos" não tem vídeo nenhum: quem não sabe mostrar a galeria abriria o
    // tópico num player vazio. Só vê quem pede (o Fórum e "Meus Lançamentos" do Beta) — a versão
    // anterior do app não manda nada e, por isso, segue exatamente como estava.
    if (url.searchParams.get("incluirFotos") !== "1") {
      items = items.filter(
        (item) => normalizeComparison(item.category || "") !== normalizeComparison(CATEGORIA_PERFORMANCE_FOTOS),
      );
    }

    if (filterArtist) {
      items = items.filter((item) => itemMatchesArtist(item, filterArtist));
    }
    if (filterCategory) {
      items = items.filter((item) => normalizeComparison(item.category || "") === filterCategory);
    }
    if (filterQuery) {
      items = items.filter((item) => {
        const haystack = normalizeComparison(
          [item.title, item.artist, item.description].filter(Boolean).join(" "),
        );
        return haystack.includes(filterQuery);
      });
    }

    // Mais recente primeiro (Data do envio) — itens sem data ficam por
    // último, na ordem em que já vieram da planilha.
    items.sort((a, b) => {
      if (a.releaseDateIso && b.releaseDateIso)
        return b.releaseDateIso.localeCompare(a.releaseDateIso);
      if (a.releaseDateIso) return -1;
      if (b.releaseDateIso) return 1;
      return 0;
    });

    return new Response(JSON.stringify({ success: true, data: items }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error: any) {
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao buscar vídeos." }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}

/**
 * GET /api/empire-play/lancamentos-recentes
 * Usado no widget "Lançamentos Recentes" do Início: lê a coluna A (Data de
 * lançamento) da aba "EDIÇÃO CHARTS" (músicas) e a coluna B da aba "EDIÇÃO
 * CHARTS ÁLBUMS" (álbuns) — as duas fontes confirmadas pelo usuário como a
 * data real de lançamento nos charts — e junta as mais recentes das duas,
 * cruzando cada título com o catálogo (Musicas/Albuns) pra pegar capa e id.
 *
 * Existia um bug de verdade que corrompia essa data: editar o título de uma
 * música gravava o texto do novo título por cima da coluna A de EDIÇÃO
 * CHARTS (era pra ser a coluna B — ver o fix em editController.ts), fazendo
 * a data de lançamento virar lixo. Corrigido; esta função volta a confiar
 * na coluna A/B como fonte real de "quando foi lançado".
 */
export async function getEmpirePlayLancamentosRecentesController(): Promise<Response> {
  try {
    const [edicaoMusicasRows, edicaoAlbunsRows, musicaRecordsD1, albumRecords] = await Promise.all([
      // BD = coluna 56 (índice 55) — "Código único" gerado por fórmula.
      googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS", "A2:BD5000"),
      // R = coluna 18 (índice 17) — "Código único".
      googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS ÁLBUMS", "A2:R5000"),
      musicasDoD1OuPlanilha(),
      lerAlbunsComoObjetos(),
    ]);
    // BUG REAL encontrado (reportado: "Follia" single aparecendo em
    // Lançamentos Recentes sem existir no Fórum > Músicas): este endpoint
    // lia Musicas direto da planilha (sheetsService.readSheetObjects),
    // enquanto getEmpirePlayMusicasController (o Fórum de verdade) já lê do
    // D1 (readMusicasFromD1) — as duas fontes podem divergir (D1 é mirror,
    // Sheets é a fonte "ao vivo"), fazendo um item existir numa mas não na
    // outra. Usa a MESMA fonte do Fórum agora, com o mesmo fallback pra
    // Sheets só quando o D1 não está disponível.
    // `musicasDoD1OuPlanilha` já decide a fonte (espelho, e planilha quando ele
    // não serve — inclusive quando vem vazio, fase D).
    const musicaRecords = musicaRecordsD1;

    const musicaItems = musicaRecords
      .filter((rec) => (getValue(rec, ["pendente"]) || "").trim().toLowerCase() !== "sim")
      .map((rec, idx) => buildCleanItem("Musicas", rec, idx));
    const albumItems = albumRecords.map((rec, idx) => buildCleanItem("Albuns", rec, idx));

    // Código único é a chave real de cruzamento entre EDIÇÃO CHARTS/EDIÇÃO
    // CHARTS ÁLBUMS e o catálogo — mesma lógica de buscarNomeCanonico em
    // registroLogController.ts. Muito mais confiável que casar por texto de
    // título (que quebra com qualquer diferença de acento/"feat."/espaço).
    //
    // BUG REAL encontrado (reportado: vários lançamentos recentes de Rayna/
    // LOREENA/TED/Brida sumindo de Lançamentos Recentes, deixando um single
    // antigo "Follia" de 30/09 aparecer no lugar deles): este mapa era
    // montado casando `musicaItems[i]`/`albumItems[i]` por POSIÇÃO com
    // `musicasRawRows`/`albunsRawRows` (índice `i` do forEach) — mas
    // `musicaItems` já tinha passado pelo filtro de pendente (remove linhas
    // do meio do array, desalinhando todo índice posterior ao primeiro
    // filtrado) e `albumItems`/`musicaItems` vêm de `readSheetObjects`, que
    // pode pular linhas sem dar no mesmo passo que uma leitura crua mantém.
    // Qualquer uma dessas diferenças faz o código único bater com o item
    // ERRADO (ou com nenhum) a partir daí. Lê o código direto de cada
    // próprio record (coluna "codigo_unico" já normalizada por
    // readSheetObjects) em vez de depender de alinhamento posicional entre
    // dois arrays diferentes — nunca mais desalinha.
    const codigoParaMusica = new Map<string, EmpirePlayCleanItem>();
    musicaRecords.forEach((rec, idx) => {
      if ((getValue(rec, ["pendente"]) || "").trim().toLowerCase() === "sim") return;
      const codigo = normalizeComparison(getValue(rec, ["codigo_unico"]) || "");
      if (codigo) codigoParaMusica.set(codigo, buildCleanItem("Musicas", rec, idx));
    });
    const codigoParaAlbum = new Map<string, EmpirePlayCleanItem>();
    albumRecords.forEach((rec, idx) => {
      const codigo = normalizeComparison(getValue(rec, ["codigo_unico"]) || "");
      if (codigo) codigoParaAlbum.set(codigo, buildCleanItem("Albuns", rec, idx));
    });

    type Candidato = { dataIso: string; titulo: string; codigoUnico: string; isAlbum: boolean };

    const candidatosMusicas: Candidato[] = edicaoMusicasRows
      .map((row) => ({
        dataIso: parseDateToIso(row[0] || null),
        titulo: (row[1] || "").trim(),
        codigoUnico: normalizeComparison(row[55] || ""),
        isAlbum: false,
      }))
      .filter((c): c is Candidato => !!c.dataIso && !!c.titulo);

    // EDIÇÃO CHARTS ÁLBUMS: A = artista, B = data de lançamento, D = nome do
    // álbum — remonta "Artista - Álbum" pra casar com o mesmo formato usado
    // em EDIÇÃO CHARTS e no catálogo (só usado no fallback por título).
    const candidatosAlbuns: Candidato[] = edicaoAlbunsRows
      .map((row) => {
        const artista = (row[0] || "").trim();
        const nomeAlbum = (row[3] || "").trim();
        const titulo =
          artista && nomeAlbum && !nomeAlbum.includes(" - ")
            ? `${artista} - ${nomeAlbum}`
            : nomeAlbum;
        return {
          dataIso: parseDateToIso(row[1] || null),
          titulo,
          codigoUnico: normalizeComparison(row[17] || ""),
          isAlbum: true,
        };
      })
      .filter((c): c is Candidato => !!c.dataIso && !!c.titulo);

    const matchByTituloCompleto = (m: EmpirePlayCleanItem, tituloCompleto: string) =>
      normalizeComparison(`${m.artist} - ${m.title}`) === normalizeComparison(tituloCompleto) ||
      normalizeComparison(tituloCompleto).endsWith(normalizeComparison(m.title));

    // Dedup pelo ID real do item casado no catálogo (tab+id), não pelo texto
    // do título — BUG REAL confirmado (FOLLIA/Max Gorghan aparecendo 2x em
    // Lançamentos Recentes): mais de uma linha em EDIÇÃO CHARTS/EDIÇÃO
    // CHARTS ÁLBUMS pode resolver pro MESMO item do catálogo (resíduo de
    // linha duplicada, ou pequena diferença de texto que normalizeComparison
    // não pega) — dedup por texto de título deixava as duas passarem.
    const idsVistos = new Set<string>();

    // BUG REAL encontrado (reportado: single "Follia" aparecendo como
    // lançamento recente com data 21/10, mas a data REAL de lançamento
    // dessa faixa — a que o Fórum mostra — é 30/09): a data usada aqui
    // vinha da linha de EDIÇÃO CHARTS (coluna A), que pode ficar
    // desatualizada/reaproveitada (ex: reentrada no chart, linha duplicada)
    // sem refletir a data real do lançamento. A data de verdade é a do
    // próprio catálogo (Musicas/Albuns, "releaseDateIso" — a mesma usada
    // pelo Fórum pra ordenar e exibir). Resolve o match de cada candidato
    // ANTES de decidir a data/ordem, usa a data do catálogo quando existir
    // (só cai pra data do chart se o item não tiver data própria), e só
    // DEPOIS ordena pela data real — nunca mais confia cegamente na data
    // da linha de chart pra decidir o que é "recente".
    type Resolvido = {
      match: EmpirePlayCleanItem;
      dataIso: string;
      isAlbum: boolean;
    };
    const candidatosResolvidos: Resolvido[] = [];
    for (const c of [...candidatosMusicas, ...candidatosAlbuns]) {
      const catalogo = c.isAlbum ? albumItems : musicaItems;
      const mapaCodigo = c.isAlbum ? codigoParaAlbum : codigoParaMusica;
      const match =
        (c.codigoUnico && mapaCodigo.get(c.codigoUnico)) ||
        catalogo.find((m) => matchByTituloCompleto(m, c.titulo));
      if (!match) continue;
      candidatosResolvidos.push({
        match,
        dataIso: match.releaseDateIso || c.dataIso,
        isAlbum: c.isAlbum,
      });
    }
    candidatosResolvidos.sort((a, b) => b.dataIso.localeCompare(a.dataIso));

    // BUG REAL encontrado (reportado: "AFTERPARTY" e outros álbuns no Home
    // não levavam pro tópico certo): a flag `isAlbum`/`c.isAlbum` que
    // distingue música de álbum era calculada aqui mas NUNCA chegava na
    // resposta — o front sempre assumia tab="musicas" pra todo item, então
    // clicar num álbum procurava o id errado na aba errada do Fórum (não
    // achava nada, parecia "não aconteceu nada"). Agora devolve `tipo`
    // ("album" | "musica") pro front escolher a aba certa.
    const lancamentos: {
      id: string;
      titulo: string;
      artista: string;
      coverUrl: string | null;
      dataIso: string;
      tipo: "album" | "musica";
    }[] = [];
    for (const { match, dataIso, isAlbum } of candidatosResolvidos) {
      if (lancamentos.length >= 3) break;
      const idKey = `${isAlbum ? "album" : "musica"}:${match.id}`;
      if (idsVistos.has(idKey)) continue;
      idsVistos.add(idKey);
      lancamentos.push({
        id: match.id,
        titulo: match.title,
        // "Artista, Feat 1, Feat 2" quando a faixa tem participantes — antes
        // caía sempre pro artista principal sozinho, sumindo com o feat na
        // Home mesmo quando o catálogo já tinha esse dado calculado.
        artista: match.displayArtists || match.artist,
        coverUrl: match.coverUrl || null,
        dataIso,
        tipo: isAlbum ? "album" : "musica",
      });
    }

    return new Response(JSON.stringify({ success: true, data: lancamentos }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error: any) {
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Erro ao buscar lançamentos recentes.",
      }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}

/** Título do álbum na linha da aba `Albuns`, normalizado — chave da tracklist (Albuns!M) e da junção. */
export function tituloNormalizadoDoAlbum(rec: SheetRecord, idx: number): string {
  return normalizeComparison(
    getValue(rec, ["nome_do_album", "titulo_do_album", "titulo", "album", "nome"]) ||
      `Álbum ${idx + 1}`,
  );
}

/**
 * Monta UM álbum do catálogo (faixas, encarte, artista, capa) a partir da linha da aba
 * `Albuns`, das músicas já convertidas (`buildCleanItem("Musicas", …)`) e, quando existir,
 * da tracklist crua do próprio álbum (Albuns!M).
 *
 * Mora fora de `getEmpirePlayAlbunsController` porque a ROTA DO TÓPICO
 * (`/api/empire-play/forum/albuns/:id`) precisa do MESMO álbum: montá-lo lá com
 * `buildCleanItem` devolvia um álbum sem faixas e sem encarte, e com o nome do JOGADOR que
 * cadastrou no lugar do artista (bug 2026-12-09). No Fórum de hoje isso não aparecia porque a
 * tela usa o item da LISTAGEM; a página do lançamento do Beta — e qualquer link direto — usa
 * só o que essa rota devolve. Nada aqui chama rede: quem lê as linhas é quem chama.
 */
export function montarAlbumDoCatalogo(
  rec: SheetRecord,
  idx: number,
  songs: EmpirePlayCleanItem[],
  tracklistRaw?: string,
): EmpirePlayCleanAlbum {
  const albumTitle =
    getValue(rec, ["nome_do_album", "titulo_do_album", "titulo", "album", "nome"]) ||
    `Álbum ${idx + 1}`;
  const normAlbumTitle = normalizeComparison(albumTitle);

  // BUG CONFIRMADO em 2026-09-14 (álbum do Wesley pro artista "Max
  // Gorghan" mostrando "Jogador" como artista): a aba "Albuns" NUNCA
  // teve coluna própria de artista (act_principal/artista/
  // nome_do_artista) — esses candidatos sempre falhavam e o código caía
  // pro fallback "nome_do_criador", que é o nome do JOGADOR humano que
  // cadastrou o álbum (createAlbumController grava isso em "Nome do
  // criador"), não o nome do artista fictício. Título do álbum sempre
  // vem como "Artista - Título" (albumFullTitle em createAlbumController)
  // — extrai o artista de lá primeiro, que é a fonte de verdade.
  const dashMatchAlbum = albumTitle.match(/^(.+?)\s[-–—]\s(.+)$/);
  let artist = dashMatchAlbum
    ? dashMatchAlbum[1].trim()
    : getValue(rec, ["act_principal", "artista", "nome_do_artista"]) || "";
  if (!artist) {
    artist = getValue(rec, ["nome_do_criador"]) || "";
  }
  // Título em destaque só com o nome do álbum, sem repetir o artista
  // (que já aparece embaixo) — mesmo padrão já usado em Músicas/Vídeos
  // (buildCleanItem tira o prefixo "Artista - " de lá também).
  const displayTitle = dashMatchAlbum ? dashMatchAlbum[2].trim() : albumTitle;
  const coverUrl = getValue(rec, ["capa_do_album", "capa", "thumb", "imagem", "cover_url"]);
  const releaseDate = getValue(rec, ["data_de_lancamento", "data_lancamento", "data"]);
  const releaseDateIso = parseDateToIso(releaseDate);
  const metacriticAvg = getValue(rec, [
    "metacritic_avg",
    "metacritic",
    "media_metacritic",
    "nota_media",
  ]);
  const encarteRaw = getValue(rec, ["encarte"]);
  const encarte = encarteRaw
    ? encarteRaw
        .split(",")
        .map((u) => u.trim())
        .filter(Boolean)
    : [];
  const codigoUnico = getValue(rec, ["codigo_unico"]);
  const telegramTopicId = getValue(rec, [
    "ref_telegram_id",
    "telegram_topic_id",
    "id_do_topico",
    "message_thread_id",
  ]);

  // Tracklist própria do álbum (Albuns!M) — ver nota acima sobre por
  // que é lida via leitura bruta, não via readSheetObjects. Quando
  // existe, ELA decide sozinha quais faixas pertencem a este álbum
  // (por título) — não mais só Musicas!K/"album" (que só aceita UM
  // álbum por faixa, e por isso nunca deixaria a MESMA faixa
  // pertencer a dois álbuns ao mesmo tempo — ex: faixa do TRAINWRECK
  // original que também entra na Edição de Aniversário como Disco 1).
  // Sem tracklist ainda gravada (álbum antigo), cai pro fallback de
  // sempre (K/"album" + Musicas!trackOrder).
  // `tracklistRaw` chega pronto de quem leu as linhas (Albuns!M é lida crua — ver quem chama).
  const tracklistPorTitulo = new Map<string, { disco: number; ordem: number }>();
  if (tracklistRaw) {
    try {
      const parsed = JSON.parse(tracklistRaw);
      if (Array.isArray(parsed)) {
        for (const entry of parsed) {
          const titulo = normalizeComparison(String(entry?.titulo || ""));
          if (!titulo) continue;
          const disco = Number(entry?.disco) > 0 ? Number(entry.disco) : 1;
          const ordem = Number(entry?.ordem) || 999;
          tracklistPorTitulo.set(titulo, { disco, ordem });
        }
      }
    } catch {
      // JSON corrompido/vazio — ignora e cai no fallback abaixo.
    }
  }

  // Junção com a aba Musicas — por tracklist (título) quando o álbum
  // já tem uma, senão pelo fallback antigo por K/"album".
  // BUG REAL confirmado em produção (2026-11-12, álbuns da Amanda
  // Brokne: "TRAINWRECK" padrão e "TRAINWRECK (The 13th Anniversary
  // Edition)"): o fallback `normAlbumTitle.includes(normSongAlbum)`
  // casava QUALQUER música cujo álbum fosse um PREFIXO de texto do
  // álbum sendo montado — como o título da edição de aniversário
  // literalmente começa com o título do álbum padrão ("TRAINWRECK..."),
  // as 12 faixas antigas (álbum "...TRAINWRECK") entravam de brinde na
  // tracklist da edição de aniversário também, intercaladas com as 6
  // faixas novas e duplicando a numeração (1, 1, 2, 2, 3...). Removido
  // — as duas comparações abaixo (igualdade exata, e igualdade exata
  // SEM o prefixo do artista dos dois lados, que já cobre o caso real
  // de "SANTISSIMA" citado abaixo) são suficientes e nunca casam por
  // substring parcial.
  //
  // BUG REAL confirmado em produção (2026-12-18, álbum "Clara Kant -
  // pré-flourish"): a tracklist era a lista EXCLUSIVA de faixas quando
  // existia, casada por TÍTULO. O jogador renomeou duas faixas já
  // gravadas ("Kryptonite" -> "Kryptonite (feat. Paul Carter)" e "Last
  // Days of Our Lives" -> "Last Day of Our Lives (feat. Sophie
  // Williams)") e elas SUMIRAM do tópico do álbum, mesmo com a coluna
  // ALBUM (K) da própria faixa continuando a apontar pro álbum: o
  // título guardado na tracklist (Albuns!M) é só texto e ninguém o
  // mantinha sincronizado com o novo nome (editController atualiza
  // Musicas!H, EDIÇÃO CHARTS!B e INFOS MÚSICAS — nunca Albuns!M).
  // Por isso a pertinência agora é a UNIÃO: a faixa entra se estiver na
  // tracklist OU se a coluna de álbum dela apontar pro álbum. A
  // tracklist passou a decidir só a ORDEM (quem não está nela cai na
  // coluna Ordem global de Musicas, logo abaixo). Nenhum fluxo do app
  // remove faixa de álbum pela tracklist (mesclarTracklist/
  // reordenarTracklist NUNCA apagam entrada — ver albumTracklist.ts),
  // então a união não ressuscita faixa tirada de propósito.
  const pertencePelasColunasDeAlbum = (s: EmpirePlayCleanItem) => {
          if (!s.album) return false;
          const normSongAlbum = normalizeComparison(s.album);
          if (normSongAlbum === normAlbumTitle) return true;
          // Falha silenciosa confirmada em 2026-09-18 (álbum SANTISSIMA
          // da Emma some sem capa nem faixa nenhuma vinculada): a
          // comparação acima depende de o "Nome" do álbum na aba
          // Albuns SEMPRE vir digitado como "Artista - Título", igual a
          // coluna "Album" de cada faixa — nessa linha especificamente
          // faltava o prefixo do artista (só "SANTISSIMA"), e nenhuma
          // das faixas ("Emma - SANTISSIMA") batia mais. Compara
          // também os dois lados SEM o prefixo do artista, pra nunca
          // mais depender dessa convenção manual de digitação.
          return (
            stripArtistPrefixNormalized(normSongAlbum) ===
            stripArtistPrefixNormalized(normAlbumTitle)
          );
  };

  const matchingSongs = songs.filter(
    (s) =>
      tracklistPorTitulo.has(normalizeComparison(`${s.artist} - ${s.title}`)) ||
      pertencePelasColunasDeAlbum(s),
  );

  // Ordenar faixas pela tracklist do álbum (se houver) ou, em último
  // caso, pela coluna Ordem global de Musicas.
  matchingSongs.sort((a, b) => {
    const daTracklistA = tracklistPorTitulo.get(normalizeComparison(`${a.artist} - ${a.title}`));
    const daTracklistB = tracklistPorTitulo.get(normalizeComparison(`${b.artist} - ${b.title}`));
    const orderA = daTracklistA ? daTracklistA.disco * 1000 + daTracklistA.ordem : (a.trackOrder ?? 999);
    const orderB = daTracklistB ? daTracklistB.disco * 1000 + daTracklistB.ordem : (b.trackOrder ?? 999);
    return orderA - orderB;
  });

  const tracks: EmpirePlayCleanAlbumTrack[] = matchingSongs.map((s, songIdx) => {
    const daTracklist = tracklistPorTitulo.get(normalizeComparison(`${s.artist} - ${s.title}`));
    return {
    id: s.id,
    title: s.title,
    artist: s.artist || artist,
    album: displayTitle,
    trackOrder: daTracklist ? daTracklist.ordem : s.trackOrder || songIdx + 1,
    disco: daTracklist ? daTracklist.disco : 1,
    coverUrl: s.coverUrl || coverUrl,
    audioUrl: s.audioUrl,
    releaseDate: s.releaseDate,
    lyrics: s.lyrics,
    syncedLyrics: s.syncedLyrics,
    telegramTopicId: s.telegramTopicId,
    };
  });

  // Se a própria linha do álbum não tem capa cadastrada, usa a de
  // alguma faixa vinculada em vez de deixar o álbum sem nenhuma —
  // mesmo fallback que já existe no sentido inverso (faixa sem capa
  // própria usa a do álbum).
  const resolvedCoverUrl = coverUrl || matchingSongs.find((s) => s.coverUrl)?.coverUrl;

  return {
    // Mesma correção de Musicas/Music Videos: ID real do tópico (e, se
    // faltar, o Código único — também estável) em vez da posição na
    // leitura da planilha (que muda sozinha e misturava álbum/
    // comentários errados quando uma linha era inserida/removida).
    // O backfill de topicId em forumController.ts já grava o ID de
    // álbum COM o prefixo "album_" (ex: "album_1789526186644_d1fj53")
    // — sem essa checagem, prefixava de novo aqui ("album_album_..."),
    // visível ao vivo na URL do tópico e quebrando qualquer lookup
    // exato por esse id.
    id: telegramTopicId?.startsWith("album_")
      ? telegramTopicId
      : `album_${telegramTopicId || codigoUnico || `idx${idx + 1}`}`,
    title: displayTitle,
    artist,
    coverUrl: resolvedCoverUrl,
    releaseDate,
    releaseDateIso,
    metacriticAvg,
    encarte,
    codigoUnico: codigoUnico || null,
    tracks,
  };
}

/**
 * GET /api/empire-play/albuns
 * Lê a aba Albuns e faz a junção com a aba Musicas onde a coluna ALBUM
 * for igual ao título do álbum, ordenando pela coluna Ordem.
 */
export async function getEmpirePlayAlbunsController(): Promise<Response> {
  try {
    const albunsRawRowsPromise = linhasDaAbaDeAlbum("Albuns");
    const [albumRecords, songRecords, albunsRawRows] = await Promise.all([
      albunsRawRowsPromise.then((rows) => linhasParaObjetos("Albuns", rows)),
      musicasDoD1OuPlanilha(),
      albunsRawRowsPromise,
    ]);

    const songs = songRecords.map((rec, idx) => buildCleanItem("Musicas", rec, idx));

    // BUG REAL confirmado em produção (2026-11-12, merge dos álbuns da
    // Amanda Brokne): readSheetObjects só lê até a última coluna que o
    // CABEÇALHO (linha 1) da aba tiver preenchida — como "Albuns" nunca
    // teve cabeçalho até a coluna M (nova, só usada agora pra tracklist),
    // a chave "coluna_13"/"tracklist" nunca existia no record, e a
    // tracklist NUNCA era lida por esse fluxo (caía sempre no fallback
    // antigo). Lê a coluna M direto, bruta, casando por título do álbum
    // (coluna G, índice 6 — mesmo valor usado como "nome_do_album" abaixo).
    const tracklistRawPorAlbumTitulo = new Map<string, string>();
    for (const row of albunsRawRows.slice(1)) {
      const tituloAlbum = normalizeComparison(row[6] || "");
      const tracklistCell = (row[12] || "").trim();
      if (tituloAlbum && tracklistCell) tracklistRawPorAlbumTitulo.set(tituloAlbum, tracklistCell);
    }

    const albuns: EmpirePlayCleanAlbum[] = albumRecords.map((rec, idx) =>
      montarAlbumDoCatalogo(
        rec,
        idx,
        songs,
        tracklistRawPorAlbumTitulo.get(tituloNormalizadoDoAlbum(rec, idx)),
      ),
    );

    // Álbuns não tinham NENHUMA ordenação — voltavam na ordem crua da
    // planilha. Mais recente primeiro, igual Músicas/Vídeos.
    albuns.sort((a, b) => {
      if (a.releaseDateIso && b.releaseDateIso)
        return b.releaseDateIso.localeCompare(a.releaseDateIso);
      if (a.releaseDateIso) return -1;
      if (b.releaseDateIso) return 1;
      return 0;
    });

    return new Response(JSON.stringify({ success: true, data: albuns }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error: any) {
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao buscar álbuns." }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}

// BUG REAL de produção (2026-11-04, "Bastarda [FunkItaliaRemix]" e outros —
// erro 1102/CPU excedida ao abrir tópico, confirmado ao vivo mesmo DEPOIS de
// remover a verificação ao vivo de topicId adicionada/removida em 2026-11-03):
// essa leitura de EDIÇÃO CHARTS pra achar "semanas no chart" sempre pediu
// "A2:BD5000" — 56 colunas × 5000 linhas (~280 mil células) — quando só 2
// colunas (F = WEEKS, BD = Código único) são usadas. Não era uma regressão
// recente: já existia antes de qualquer fix desta semana, só que a planilha
// cresceu o bastante (mais músicas/semanas registradas) pra esse custo virar
// o fiel da balança do limite de CPU do Worker, derrubando tópicos aleatórios
// sem relação nenhuma com os bugs já corrigidos. Lendo só as 2 colunas que
// importam (em paralelo) corta o payload em ~96%. Resultado cacheado por
// linha (Map), não só o array bruto — cálculo feito uma vez por janela de
// cache, não a cada chamada.
/** Chave do mapa "código único -> semanas no chart" (índice em cacheKv.ts). */
export const CHAVE_CACHE_SEMANAS_EDICAO_CHARTS = "edicaoCharts:semanas-por-codigo";

/** Parte pura: as duas colunas viram o mapa. Exportada pra comparação. */
export function semanasPorCodigoDeColunas(
  colF: string[][],
  colBD: string[][],
): Record<string, number> {
  const mapa: Record<string, number> = {};
  const total = Math.max(colF.length, colBD.length);
  for (let i = 0; i < total; i++) {
    const codigo = normalizeComparison(colBD[i]?.[0] || "");
    const semanas = Number(colF[i]?.[0]);
    if (codigo && !Number.isNaN(semanas) && colF[i]?.[0]) mapa[codigo] = semanas;
  }
  return mapa;
}

/**
 * Semanas no chart de um código único.
 *
 * Fase D, D-II (pedido do dono em 08/12: esta rota deu 503 em produção): o
 * mapa era remontado a cada 60 s por ISOLATE, e cada remontagem custava DUAS
 * leituras de 5.000 linhas na EDIÇÃO CHARTS. Como o isolate do Worker é
 * trocado o tempo todo, na prática quase todo tópico aberto pagava as duas.
 * Agora o mapa PRONTO fica no KV (30 min, vale pra todos os isolates) e
 * qualquer escrita na aba o esquece na hora (índice DERIVADOS_POR_ABA em
 * cacheKv.ts, chamado de dentro do googleSheetsService).
 */
/**
 * O selo "semanas no chart" SÓ quando o mapa já está pronto no cache. Montá-lo custa duas leituras de 5.000 linhas na
 * EDIÇÃO CHARTS — e isso não pode acontecer no caminho de abrir um tópico (dono, 09/12: "e quando carregou,
 * demorou"). Frio, o tópico abre sem o selo; o mapa é enchido pelas telas que vivem dele (home, lista de músicas).
 */
export async function semanasSeMapaQuente(codigoUnico: string): Promise<number | null> {
  const mapa = await lerSeTiver<Record<string, number>>(CHAVE_CACHE_SEMANAS_EDICAO_CHARTS);
  const valor = mapa?.[codigoUnico];
  return valor === undefined ? null : valor;
}

/** Chave do mapa de semanas de ÁLBUM (EDIÇÃO CHARTS ÁLBUMS), compartilhado no KV. */
export const CHAVE_CACHE_SEMANAS_ALBUNS = "forum:semanas-albuns";

export interface MapaSemanasAlbuns {
  /** [Código único normalizado, semanas] — EDIÇÃO CHARTS ÁLBUMS R x C. */
  porCodigo: [string, number][];
  /** [Nome do álbum normalizado, semanas] — coluna D, só para o cruzamento de reserva. */
  porTitulo: [string, number][];
}

/**
 * Semanas no chart de cada álbum, do jeito que o tópico precisa cruzar
 * (código único primeiro, título como reserva). Listas, e não um objeto, para
 * o cruzamento por título continuar sendo o MESMO de antes (compara com
 * `endsWith` e sem o prefixo do artista, ver o bug do SANTISSIMA).
 *
 * EDIÇÃO CHARTS ÁLBUMS fica fora do "D1 primeiro" (tem coluna calculada por
 * fórmula lá dentro — spec 2026-11-18 e CLAUDE.md), então aqui a defesa é
 * cache compartilhado + prazo em quem chama, nunca leitura no caminho do
 * pedido sem rede de proteção.
 */
export async function mapaSemanasDeAlbuns(): Promise<MapaSemanasAlbuns> {
  return lerOuMontar<MapaSemanasAlbuns>(CHAVE_CACHE_SEMANAS_ALBUNS, TTL_CACHE_COMPARTILHADO_S, async () => {
    // Só C (semanas), D (nome) e R (código único) importam — por isso duas
    // leituras estreitas em vez de "A2:R5000" (mesma economia de
    // getSemanasPorCodigoUnicoEdicaoCharts).
    const [colAD, colR] = await Promise.all([
      googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS ÁLBUMS", "A2:D5000").catch(() => [] as string[][]),
      googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS ÁLBUMS", "R2:R5000").catch(() => [] as string[][]),
    ]);
    const porCodigo: [string, number][] = [];
    const porTitulo: [string, number][] = [];
    for (let i = 0; i < Math.max(colAD.length, colR.length); i++) {
      const bruto = colAD[i]?.[2] || "";
      const semanas = Number(bruto);
      if (!bruto || Number.isNaN(semanas)) continue;
      const codigo = normalizeComparison(colR[i]?.[0] || "");
      if (codigo) porCodigo.push([codigo, semanas]);
      const titulo = normalizeComparison(colAD[i]?.[3] || "");
      if (titulo) porTitulo.push([titulo, semanas]);
    }
    return { porCodigo, porTitulo };
  }).catch(() => ({ porCodigo: [], porTitulo: [] }));
}

export async function getSemanasPorCodigoUnicoEdicaoCharts(codigoUnico: string): Promise<number | null> {
  const mapa = await lerOuMontar(
    CHAVE_CACHE_SEMANAS_EDICAO_CHARTS,
    TTL_CACHE_COMPARTILHADO_S,
    async () => {
      const [colF, colBD] = await Promise.all([
        googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS", "F2:F5000").catch(() => []),
        googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS", "BD2:BD5000").catch(() => []),
      ]);
      return semanasPorCodigoDeColunas(colF, colBD);
    },
  ).catch(() => ({}) as Record<string, number>);
  const valor = mapa[codigoUnico];
  return valor === undefined ? null : valor;
}

/** Qual tópico o pedido quer (rota, query ou caminho) — mesma leitura usada pelo cache de borda e pela montagem. */
export function alvoDoPedidoDeTopico(
  request: Request,
  routeParams?: { tipo?: string; topicId?: string },
): { tipo: string; topicId: string } {
  const url = new URL(request.url);
  let tipo = (routeParams?.tipo || url.searchParams.get("tipo") || "musicas").toLowerCase();
  let topicId = routeParams?.topicId || url.searchParams.get("topicId") || url.searchParams.get("id") || "";
  if (!topicId && url.pathname.includes("/api/empire-play/forum/")) {
    const parts = url.pathname.split("/api/empire-play/forum/")[1]?.split("/").filter(Boolean);
    if (parts && parts.length >= 2) {
      tipo = parts[0].toLowerCase();
      topicId = parts[1];
    } else if (parts && parts.length === 1) {
      topicId = parts[0];
    }
  }
  return { tipo, topicId };
}

/**
 * GET /api/empire-play/forum/:tipo/:topicId
 *
 * A resposta é igual pra todo mundo, então ela fica 20 s no cache da BORDA (ver cacheRespostaTopico): o primeiro
 * jogador que abre o tópico paga a montagem (D1, que responde de outra região), os seguintes recebem pronto.
 */
export async function getEmpirePlayForumTopicController(
  request: Request,
  routeParams?: { tipo?: string; topicId?: string },
): Promise<Response> {
  const alvo = alvoDoPedidoDeTopico(request, routeParams);
  const guardada = await respostaGuardadaDoTopico(alvo.tipo, alvo.topicId);
  if (guardada) return guardada;
  const montada = await montarRespostaDoTopico(request, routeParams);
  return guardarRespostaDoTopico(alvo.tipo, alvo.topicId, montada);
}

async function montarRespostaDoTopico(
  request: Request,
  routeParams?: { tipo?: string; topicId?: string },
): Promise<Response> {
  const url = new URL(request.url);
  let { tipo: tipoParam, topicId: topicIdParam } = alvoDoPedidoDeTopico(request, routeParams);

  let sheetMedia = "Musicas";
  let sheetComments = "Comentarios_Musicas";
  // Rótulo usado só pra gerar o `id` do item via buildCleanItem — TEM que
  // ser idêntico ao rótulo usado em getEmpirePlayVideosController
  // ("Videos", não "Music Videos"), senão o id gerado aqui nunca bate com o
  // id que veio do catálogo/link "Ver no Fórum", a busca abaixo nunca
  // encontra o tópico certo e cai no fallback (primeira linha da planilha)
  // — todo vídeo clicado abria com a mídia/comentários errados.
  let sheetIdLabel = sheetMedia;

  if (tipoParam === "albuns" || tipoParam === "album") {
    sheetMedia = "Albuns";
    sheetComments = "Comentarios_Albuns";
    // getEmpirePlayAlbunsController gera o id do álbum como "album_N"
    // (singular, hardcoded) — não "albuns_N" que buildCleanItem geraria
    // aqui usando o nome da aba ("Albuns", plural). Com o rótulo errado, o
    // id nunca batia com o item clicado no catálogo/fórum, a busca do
    // tópico caía sempre no 404 e os comentários pareciam não existir.
    sheetIdLabel = "Album";
  } else if (
    tipoParam === "videos" ||
    tipoParam === "video" ||
    tipoParam === "music-videos" ||
    tipoParam === "music-video" ||
    tipoParam === "mv"
  ) {
    // "Videos" e "Comentarios_Videos" não existem mais na planilha — Vídeos
    // e Music Videos foram consolidados em "Music Videos"/"Comentarios_MV".
    sheetMedia = "Music Videos";
    sheetComments = "Comentarios_MV";
    sheetIdLabel = "Videos";
  }

  // Coluna G, nova, sem cabeçalho na planilha (readSheetObjects expõe como
  // "coluna_7", posição 1-based) com o ID do comentário-pai — só existe pra
  // saber se um comentário é resposta a outro.
  //
  // BUG CONFIRMADO em 2026-10-06 (diagnóstico ao vivo): essa coluna antes
  // era deduzida como "coluna_5"/"coluna_6" (E/F) — exatamente a MESMA
  // coluna onde toggleCommentReactionController grava reações (ver
  // REACTION_COLUMN em forumController.ts). Como "Reações" TEM cabeçalho
  // próprio na planilha (vira a chave "reacoes", não "coluna_N"), essa
  // busca nunca achava nada — replyTo sempre vinha vazio aqui, achatando
  // toda resposta em comentário raiz nessa tela. E pior: quando alguém
  // reagia a uma resposta de verdade, a reação sobrescrevia o ID do
  // comentário-pai gravado na mesma célula, soltando a resposta do tópico
  // pra sempre. Agora replyTo tem coluna própria (G) nas 3 abas, dedicada,
  // nunca mais dividida com reações.
  const replyToColumnKey = "coluna_7";

  // CAMINHO RÁPIDO (2026-11-04): a info "rápida" do tópico (título, capa,
  // letra) já vem do D1 (indexado, instantâneo) — mas os comentários
  // continuavam sempre lidos do Google Sheets, relendo abas inteiras
  // (milhares de linhas) a cada tópico aberto só pra filtrar as poucas
  // linhas daquele tópico. Era isso que deixava os comentários lentos e
  // frágeis (503/1102 sob uso concorrente) enquanto o resto da tela abria
  // na hora — confirmado ao vivo (DevTools, "Bastarda": request
  // "(canceled)" aos ~20s). `comentarios_musicas` no D1 já é escrito (best-
  // effort) a cada comentário novo desde a migração de 2026-10-14 — usa
  // como atalho SÓ quando tem pelo menos 1 linha pra esse código único
  // (sinal de que já foi sincronizado); 0 linhas no D1 não prova "sem
  // comentário" (pode ser um comentário ainda não espelhado), então cai
  // pro caminho antigo (lento, mas sempre correto) nesse caso — nunca
  // esconde comentário real só pra ganhar velocidade.
  if (sheetIdLabel === "Musicas" && tipoParam !== "album") {
    try {
      const db = getCatalogoDb();
      if (db && topicIdParam) {
        // UMA ida e volta ao D1 pra tudo que ele sabe (a música E as linhas de comentário do tópico), e as leituras
        // de KV correndo ao lado. Antes eram SEIS idas em fila (D1, D1, KV, KV, D1, KV): o D1 mora numa região só
        // (os EUA) e cada ida custa ~150 ms daqui, ou seja, quase um segundo de espera antes do primeiro pixel —
        // era o que sobrava da lentidão depois das correções de 09/12.
        // A aba de comentário já é "D1 PRIMEIRO" (fases 2 e 3 da spec 2026-11-18)? Então o comentário é GRAVADO no
        // D1 e a planilha só recebe backup: a lista do D1 é a lista, completa por construção. Cai fora tudo que
        // existia só porque o D1 era cópia atrasada da planilha — a marca de confiança do espelho e a marca de
        // "tópico com comentário que não entrou no D1" (duas leituras de KV por tópico aberto, a menos).
        const comentariosNoD1 = await abaEhD1Primeiro("Comentarios_Musicas");
        // O app pede o tópico pelo `id` do item, que carrega o prefixo do tipo
        // ("musicas_musica_123..."); o `id_topico` guardado não tem prefixo.
        // Sem aceitar as duas formas a música não é achada, o tópico inteiro
        // cai no caminho normal (5 abas INTEIRAS) e, desde que essas abas
        // vieram para o D1, a requisição morre de CPU — 503 na tela, com a
        // prévia sem áudio e "não deu para carregar os comentários" (11/12).
        // topicoVideoRapido já fazia isso com "videos_".
        const candidatosTopico = candidatosDoTopico(topicIdParam, "musicas");
        const [doD1, confiaNoEspelho, fotos, topicoSuspeito] = await Promise.all([
          db
            .batch([
              db
                .prepare(
                  `SELECT * FROM musicas WHERE id_topico IN (${candidatosTopico.map(() => "?").join(", ")})`,
                )
                .bind(...candidatosTopico),
              prepararLinhasPorChave(db as never, "Comentarios_Musicas", candidatosTopico, comentariosNoD1),
            ] as never)
            .catch(() => null),
          comentariosNoD1 ? Promise.resolve(true) : comPrazo(espelhoDeComentariosCompleto("musica"), 500, false),
          comPrazo(fotosSeMapaQuente(), 400, new Map<string, string>()),
          // Algum comentário desse tópico não entrou no D1 (ver forumD1Incompleto.ts) — lê da planilha, que tem todos.
          comentariosNoD1 ? Promise.resolve(false) : comPrazo(topicoD1Incompleto("musica", topicIdParam), 500, true),
        ]);
        const resultados = (doD1 || []) as { results?: unknown[] }[];
        const musicaRow = resultados[0]?.results?.[0] as MusicaD1Row | undefined;
        const linhasDoEspelho = (resultados[1]?.results || []) as LinhaEspelho[];
        // Identidade no Fórum = o TÓPICO da música (cada versão tem o seu; o
        // código único se repete entre versões — Bad Friend x Bad Friend
        // (Live at Grammys), 2026-11-18). Só usa o atalho se TODO comentário
        // desse código já tem o tópico preenchido; senão, caminho normal.
        // Só é perguntado quando o espelho NÃO serve (abaixo): uma ida a menos no caminho normal.
        const contarComentariosSemTopico = async () =>
          musicaRow?.codigo_unico
            ? await comPrazo(
                db
                  .prepare("SELECT count(*) AS n FROM comentarios_musicas WHERE musica_id = ? AND coalesce(id_topico, '') = ''")
                  .bind(musicaRow.codigo_unico)
                  .all<{ n: number }>()
                  .then((r) => Number(r.results?.[0]?.n ?? 0)),
                800,
                1,
              )
            : 1;
        // A MÍDIA (título, capa, áudio, letra) sai do D1 sempre que a linha existe — ela não depende de comentário
        // nenhum. Antes, um tópico que não passasse nas condições abaixo caía inteiro no caminho da planilha (5 abas
        // INTEIRAS), e aí nem a música vinha: foi o que o dono viu em 09/12 ("tá faltando letra, áudio, comentários"
        // num lançamento do dia, sem comentário nenhum) — a abertura estourava o tempo limite e a tela ficava só com
        // a prévia da lista. Os comentários continuam com a regra conservadora de sempre: só vêm do D1 quando dá pra
        // confiar; quando não dá, a resposta sai SEM a marca `fonte` e o app busca a lista na reserva, que lê a aba
        // daquele tipo (uma só, com cache de 15 s) — nunca mais as abas legadas.
        const mediaDoD1 = !!musicaRow?.id_topico;
        if (mediaDoD1) {
          type LinhaComentarioD1 = {
            id: number;
            jogador_id: string | null;
            jogador_nome: string | null;
            comentario: string;
            reacoes_json: string | null;
            data_hora: string | null;
            reply_to: number | null;
          };
          // PRIMEIRO o espelho da aba (abas_espelho), que já veio na mesma ida ao D1: cópia fiel da planilha, linha
          // a linha, ressincronizada a cada escrita. Ele responde a lista INTEIRA do tópico — com o número da linha
          // de verdade, então reagir e editar funcionam. A tabela antiga `comentarios_musicas` (abaixo) só recebeu
          // comentários NOVOS desde 10/2026, nunca edição nem exclusão: por isso jamais bate com a planilha e nunca
          // podia se dizer completa, o que obrigava o app a fazer um SEGUNDO pedido em todo tópico aberto.
          const doEspelho =
            !topicoSuspeito && confiaNoEspelho && linhasDoEspelho.length
              ? comentariosDasLinhasDoEspelho("musica", linhasDoEspelho, fotos)
              : null;
          const comentariosDoD1 =
            !doEspelho && !!musicaRow?.codigo_unico && !topicoSuspeito && (await contarComentariosSemTopico()) === 0;
          const linhasD1: LinhaComentarioD1[] = comentariosDoD1
            ? (
                await db
                  .prepare("SELECT * FROM comentarios_musicas WHERE id_topico = ? ORDER BY id ASC")
                  .bind(musicaRow!.id_topico)
                  .all<LinhaComentarioD1>()
              ).results || []
            : [];
          // A lista só pode ser dada como COMPLETA (`fonte: "d1"`) quando tem linha, ou quando o espelho da aba está
          // em dia (contagem igual à da planilha, uma leitura de coluna A por 10 min — ver
          // espelhoComentariosCompleto). Sem isso ela vai do mesmo jeito, mas sem a marca: o app pede a reserva.
          const listaCompleta = doEspelho
            ? true
            : comentariosDoD1 && (linhasD1.length > 0 || confiaNoEspelho);
          {
            const rawMediaRapido = musicaD1RowToSheetRecord(musicaRow!);
            const mediaItemRapido = buildCleanItem("Musicas", rawMediaRapido, 0);
            // Selo de "semanas no chart": é enfeite, não pode segurar a página. Se o mapa não estiver quente no KV,
            // montá-lo custa duas leituras de 5.000 linhas na EDIÇÃO CHARTS — com 1,5 s de paciência, a música abre
            // sem o selo e o selo aparece na próxima abertura.
            const semanasRapido = musicaRow!.codigo_unico
              ? await comPrazo(semanasSeMapaQuente(normalizeComparison(musicaRow!.codigo_unico)), 400, null)
              : null;
            if (semanasRapido !== null) mediaItemRapido.semanasNoChart = semanasRapido;
            mediaItemRapido.topicId = musicaRow!.id_topico || topicIdParam;
            const commentsRapido: unknown[] = doEspelho ?? linhasD1.map((row) => {
              let reactions: Record<string, string[]> = {};
              try {
                if (row.reacoes_json) reactions = JSON.parse(row.reacoes_json);
              } catch {
                reactions = {};
              }
              return {
                id: `d1_comment_${row.id}`,
                data: row.data_hora || "",
                titulo: mediaItemRapido.title,
                jogador: row.jogador_nome || "Anônimo",
                jogadorId: row.jogador_id || "",
                comentario: row.comentario,
                nota: "",
                // Sem rowIndex/sheetComments de verdade (D1 não guarda a
                // linha do Sheets) — reagir com emoji fica indisponível
                // pra comentário servido por esse caminho, mesmo trade-off
                // já aceito no fallback /api/forum/comments (Forum.tsx).
                rowIndex: null,
                sheetComments: null,
                reactions,
                reactedBy: reactions,
                replyTo: row.reply_to ? `d1_comment_${row.reply_to}` : "",
              };
            });
            // `respostaDeTopicoPronta`: veio do D1, está inteira — só por isso pode ficar guardada na borda.
            // `fonte: "d1"` = a lista de comentários está COMPLETA, inclusive quando está vazia; o app usa isso pra
            // não pedir a reserva (/api/forum/comments).
            return respostaDeTopicoPronta({
              success: true,
              data: { media: mediaItemRapido, comments: commentsRapido, ...(listaCompleta ? { fonte: "d1" } : {}) },
            });
          }
        }
      }
    } catch (err) {
      console.warn("[getEmpirePlayForumTopicController] Falha no caminho rápido (D1), caindo pro Sheets:", err);
    }
  }

  // CAMINHO RÁPIDO — VÍDEO (2026-11-13): ver topicoVideoRapido. Chave
  // "videos:forum-rapido" (KV); qualquer falha cai no caminho normal abaixo.
  if (sheetIdLabel === "Videos" && topicIdParam && (await forumRapidoVideosAtivo())) {
    try {
      const rapido = await topicoVideoRapido(topicIdParam, replyToColumnKey);
      if (rapido) {
        return respostaDeTopicoPronta({ success: true, data: { ...rapido, fonte: "d1" } });
      }
    } catch (err) {
      console.warn("[getEmpirePlayForumTopicController] Falha no caminho rápido de vídeo (D1), caindo pro normal:", err);
    }
  }

  // CAMINHO RÁPIDO — ÁLBUM (2026-11-10): mesma ideia do caminho rápido de
  // música acima, mas sem tabela "albuns" no D1 pra servir de chave (álbum
  // nunca foi migrado) — usa o próprio topicId (já estável) como chave de
  // `comentarios_albuns`. BUG REAL reportado em produção (jogador Daniel
  // comentou no álbum FOLLIA e o comentário "não aparecia"; depois,
  // "continua em zero" mesmo com o 1102 de CPU já corrigido): o tópico do
  // álbum sempre acabava lendo Comentarios_Albuns inteiro (sem cache) + 3
  // abas legadas a cada abertura — rápido isolado, mas lento/instável o
  // bastante sob rede real (Telegram WebView) pra estourar o timeout de 35s
  // do cliente e cancelar a request, deixando "Carregando comentários..."
  // preso. Só usa esse atalho quando `comentarios_albuns` já tem 1+ linha
  // pra esse topicId (0 linhas não prova "sem comentário" — pode ser um
  // tópico ainda não sincronizado/migrado; cai pro caminho de Sheets normal
  // nesse caso, nunca esconde comentário real).
  // Com a leitura de álbuns pelo D1 ligada ("albuns:leitura-d1"), este
  // atalho (tabela antiga, só recebia comentário NOVO — edição, reação e
  // exclusão nunca chegavam) fica de fora: o caminho normal abaixo já lê
  // álbum e comentários do espelho completo no D1.
  if (
    sheetIdLabel === "Album" &&
    topicIdParam &&
    !(await leituraAlbunsD1Ativa()) &&
    // Aba "D1 primeiro": o caminho normal abaixo já lê álbum e comentários da
    // planilha virtual (a verdade). Este atalho usa a tabela antiga
    // `comentarios_albuns`, que só recebia comentário NOVO — serviria lista
    // velha.
    !(await abaEhD1Primeiro("Comentarios_Albuns")) &&
    !(await topicoD1Incompleto("album", topicIdParam))
  ) {
    try {
      const db = getCatalogoDb();
      if (db) {
        const comentariosResult = await db
          .prepare("SELECT * FROM comentarios_albuns WHERE album_topic_id = ? ORDER BY id ASC")
          .bind(topicIdParam)
          .all<{
            id: number;
            jogador_id: string | null;
            jogador_nome: string | null;
            comentario: string;
            reacoes_json: string | null;
            data_hora: string | null;
            reply_to: number | null;
          }>();
        const linhasD1 = comentariosResult.results || [];
        if (linhasD1.length > 0) {
          // Fase D: era `readSheetObjects("Albuns")`, a aba INTEIRA da planilha,
          // dentro do caminho RÁPIDO (o que já tinha os comentários no D1) —
          // justamente o caminho que não devia tocar o Google. `lerAlbunsComoObjetos`
          // usa o espelho do D1 quando a chave "albuns:leitura-d1" está ligada e
          // cai na planilha quando não está, com as MESMAS linhas.
          const albunsRecords = await lerAlbunsComoObjetos().catch(() => []);
          const targetIdx = albunsRecords.findIndex((rec, idx) => {
            const item = buildCleanItem("Album", rec, idx);
            const recTopicId =
              getValue(rec, [
                "id_do_topico",
                "id_topico",
                "id",
                "topico_id",
                "topico",
                "message_thread_id",
              ]) || "";
            return (
              item.id === topicIdParam ||
              normalizeComparison(item.title) === normalizeComparison(topicIdParam) ||
              normalizeComparison(item.id) === normalizeComparison(topicIdParam) ||
              normalizeComparison(recTopicId) === normalizeComparison(topicIdParam)
            );
          });
          if (targetIdx !== -1) {
            const mediaItemRapido = buildCleanItem("Album", albunsRecords[targetIdx], targetIdx);
            mediaItemRapido.topicId = topicIdParam;
            const commentsRapido = linhasD1.map((row) => {
              let reactions: Record<string, string[]> = {};
              try {
                if (row.reacoes_json) reactions = JSON.parse(row.reacoes_json);
              } catch {
                reactions = {};
              }
              return {
                id: `d1_comment_${row.id}`,
                data: row.data_hora || "",
                titulo: mediaItemRapido.title,
                jogador: row.jogador_nome || "Anônimo",
                jogadorId: row.jogador_id || "",
                comentario: row.comentario,
                nota: "",
                // Sem rowIndex/sheetComments de verdade (D1 não guarda a
                // linha do Sheets) — reagir com emoji fica indisponível pra
                // comentário servido por esse caminho, mesmo trade-off já
                // aceito no caminho rápido de música.
                rowIndex: null,
                sheetComments: null,
                reactions,
                reactedBy: reactions,
                replyTo: row.reply_to ? `d1_comment_${row.reply_to}` : "",
              };
            });
            return respostaDeTopicoPronta({
              success: true,
              // `fonte: "d1"` = lista de comentários COMPLETA; e, vindo do D1, a resposta pode ficar guardada.
              data: { media: mediaItemRapido, comments: commentsRapido, fonte: "d1" },
            });
          }
        }
      }
    } catch (err) {
      console.warn(
        "[getEmpirePlayForumTopicController] Falha no caminho rápido de álbum (D1), caindo pro Sheets:",
        err,
      );
    }
  }

  try {
    // Músicas lê do D1 igual ao catálogo (getEmpirePlayMusicasController) —
    // ANTES só lia direto da planilha "Musicas", nunca migrado junto com o
    // resto no pivot de 2026-10-15. BUG REAL encontrado em produção
    // (TED, "nostalgic traveller", EMP945, 2026-10-17): uma escrita
    // "fantasma" fez a linha de Musicas ficar vazia (sem título) mesmo
    // com o D1 gravado certinho — o tópico dava 404 porque essa busca
    // nunca achava a música na planilha, embora ela existisse no D1 o
    // tempo todo. Ler do D1 primeiro (com fallback pra Sheets se o
    // binding não estiver disponível) fecha essa lacuna: qualquer
    // divergência Sheets-vs-D1 futura não derruba mais o tópico inteiro.
    // Álbum: as linhas CRUAS servem pra duas coisas — virar objetos (como sempre) e achar a
    // tracklist do álbum em Albuns!M, que não tem cabeçalho e por isso não sobrevive a
    // `readSheetObjects` (é a mesma leitura bruta que a listagem faz). Uma leitura só.
    const albunsRawRowsPromise: Promise<string[][]> | null =
      sheetMedia === "Albuns" ? linhasDaAbaDeAlbum("Albuns").catch(() => [] as string[][]) : null;
    const mediaRecordsPromise =
      sheetMedia === "Musicas"
        ? readMusicasFromD1().then((d1) => d1 ?? sheetsService.readSheetObjects(sheetMedia).catch(() => []))
        : sheetMedia === "Music Videos"
          ? lerMusicVideosComoObjetos().catch(() => [])
          : albunsRawRowsPromise
            ? albunsRawRowsPromise.then((rows) => linhasParaObjetos("Albuns", rows))
            : sheetsService.readSheetObjects(sheetMedia).catch(() => []);

    // Comentarios_MV pode vir só com os candidatos do tópico (ver
    // comentariosDeVideoParaTopico) — se vier, e o ID real do vídeo
    // (achado abaixo) for diferente do pedido na URL, busca de novo pelos
    // dois antes de filtrar (o filtro aceita qualquer um dos dois).
    const estadoComentariosPorTopico = { porTopico: false };
    // Álbum com a leitura pelo D1 ligada: as 3 abas LEGADAS ficam de fora
    // (era o que deixava o tópico lento) — antes de ligar,
    // /admin/comparar-albuns-d1 prova que elas não têm comentário de álbum.
    const pularLegado =
      sheetComments === "Comentarios_Albuns" &&
      ((await leituraAlbunsD1Ativa()) || (await abaEhD1Primeiro("Comentarios_Albuns")));
    const [
      mediaRecords,
      commentRecordsWithRowInicial,
      genericComments,
      empireComments,
      topicCommentsSheet,
      fotoPorJogadorId,
    ] = await Promise.all([
      mediaRecordsPromise,
      sheetComments === "Comentarios_MV"
        ? comentariosDeVideoParaTopico([normalizeComparison(topicIdParam)], estadoComentariosPorTopico)
        : sheetComments === "Comentarios_Albuns"
          ? comentariosDeAlbumParaTopico([normalizeComparison(topicIdParam)], estadoComentariosPorTopico)
          : readSheetObjectsWithRowIndex(sheetComments),
      // Abas de fallback LEGADAS (não é onde comentário novo de verdade entra —
      // isso é sempre em sheetComments, lido ao vivo acima, sem cache).
      //
      // Fase D, D-II: NADA no backend escreve nessas três abas (conferido por
      // busca: só aparecem em leitura), então o conteúdo delas só muda se o dono
      // editar a planilha à mão. O cache era de 60 s por ISOLATE, ou seja todo
      // isolate novo pagava as três leituras de novo a cada tópico aberto.
      // Agora o valor pronto fica no KV (30 min, vale para todos os isolates).
      // Elas NÃO são puladas: um comentário antigo de verdade não pode
      // desaparecer da tela só para a tela abrir mais rápido.
      (pularLegado ? Promise.resolve([] as SheetRecord[]) : lerOuMontar("forum:comentarios-legado", TTL_CACHE_COMPARTILHADO_S, () =>
        sheetsService.readSheetObjects("Comentarios"),
      ).catch(() => [])),
      (pularLegado ? Promise.resolve([] as SheetRecord[]) : lerOuMontar("forum:comentarios-empireplay-legado", TTL_CACHE_COMPARTILHADO_S, () =>
        sheetsService.readSheetObjects("Comentarios_EmpirePlay"),
      ).catch(() => [])),
      (pularLegado ? Promise.resolve([] as SheetRecord[]) : lerOuMontar("forum:topicos-empireplay-legado", TTL_CACHE_COMPARTILHADO_S, () =>
        sheetsService.readSheetObjects("Topicos_EmpirePlay"),
      ).catch(() => [])),
      // Foto de perfil de quem comentou (config padrão de imagem da conta,
      // não a foto do artista). Fase D, Task 3: era a aba `Usuários` INTEIRA
      // lida a cada tópico aberto, com cache de 20 s próprio daqui — e havia
      // outras duas cópias do mesmo mapa em outros dois arquivos, cada uma com
      // o seu cache (ou nenhum). Agora é UM mapa só (`fotoPerfilPorId.ts`), 10
      // min, e quem troca a própria foto invalida o mapa na hora — que era
      // justamente o motivo do TTL curto aqui (ver histórico: TTL longo fazia
      // o upload parecer "não refletir"). Quem troca vê na hora; para os
      // outros jogadores a foto nova aparece em até 10 min.
      fotosPorJogadorId(),
    ]);

    // Marca cada registro da aba de comentários principal com sua linha real
    // na planilha (__rowIndex) — é isso que permite reagir com emoji direto
    // na célula certa depois. Comentários vindos das abas de fallback
    // (Comentarios/Comentarios_EmpirePlay/Topicos_EmpirePlay) não suportam
    // reação, já que praticamente não têm uso real.
    let commentRecordsWithRow = commentRecordsWithRowInicial;
    const montarTodosComentarios = () => [
      ...commentRecordsWithRow.map(({ rec, rowIndex }) => ({
        ...rec,
        __rowIndex: String(rowIndex),
      })),
      ...genericComments,
      ...empireComments,
      ...topicCommentsSheet,
    ];
    let allCommentRecords = montarTodosComentarios();

    const normTopicSearch = normalizeComparison(topicIdParam);

    const targetMediaIndex = mediaRecords.findIndex((rec, idx) => {
      const item = buildCleanItem(sheetIdLabel, rec, idx);
      const recTopicId =
        getValue(rec, [
          "id_do_topico",
          "id_topico",
          "id",
          "topico_id",
          "topico",
          "message_thread_id",
        ]) || "";
      return (
        item.id === topicIdParam ||
        normalizeComparison(item.title) === normTopicSearch ||
        normalizeComparison(item.id) === normTopicSearch ||
        normalizeComparison(recTopicId) === normTopicSearch
      );
    });

    // Nunca cair pra "primeira linha da planilha" quando o id não bate — já
    // foi causa raiz de todo vídeo/tópico clicado abrir com a mídia e os
    // comentários de OUTRO item. Sem match real, retorna 404 em vez de
    // mostrar dado errado silenciosamente.
    if (targetMediaIndex === -1) {
      return new Response(JSON.stringify({ success: false, error: "Tópico não encontrado." }), {
        status: 404,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }

    const rawMedia = mediaRecords[targetMediaIndex];
    let mediaItem: (EmpirePlayCleanItem & Partial<EmpirePlayCleanAlbum>) | null = rawMedia
      ? buildCleanItem(sheetIdLabel, rawMedia, targetMediaIndex)
      : null;

    // ÁLBUM: a página do lançamento precisa das FAIXAS, do encarte e do artista de verdade.
    // `buildCleanItem` não cruza a aba Musicas e, pra álbum, cai no "Nome do criador" (o JOGADOR
    // que cadastrou) — por isso o álbum abria sem faixa nenhuma e assinado pelo jogador no Beta
    // (relato do dono, 2026-12-09). Monta aqui o MESMO álbum da listagem. Só depois de ACHAR o
    // álbum: id que não existe já respondeu 404 acima e não paga a leitura de `musicas`.
    if (mediaItem && rawMedia && sheetIdLabel === "Album") {
      const [musicasRecords, albunsRawRows] = await Promise.all([
        musicasDoD1OuPlanilha().catch(() => [] as SheetRecord[]),
        albunsRawRowsPromise ?? Promise.resolve([] as string[][]),
      ]);
      const songs = musicasRecords.map((rec, i) => buildCleanItem("Musicas", rec, i));
      const normTitulo = tituloNormalizadoDoAlbum(rawMedia, targetMediaIndex);
      const tracklistRaw = albunsRawRows
        .slice(1)
        .find((row) => normalizeComparison(row[6] || "") === normTitulo)?.[12]
        ?.trim();
      // Espalha por cima: o que o álbum montado não tem (telegramTopicId, type…) continua
      // vindo do item de sempre, e o resto da rota (semanas, topicId) segue igual.
      mediaItem = {
        ...mediaItem,
        ...montarAlbumDoCatalogo(rawMedia, targetMediaIndex, songs, tracklistRaw || undefined),
      };
    }

    // Semanas no chart — fonte de verdade é a aba de EDIÇÃO (EDIÇÃO CHARTS/
    // EDIÇÃO CHARTS ÁLBUMS), não a cópia em Musicas!L/Albuns: é lá que a
    // contagem real de semanas é mantida, e o cruzamento certo é pelo
    // "Código único" (chave estável), não por título (título quebra com
    // qualquer diferença de acento/"feat."/espaço — mesmo problema já visto
    // no bug do álbum SANTISSIMA). Musicas!L/M só entra como fallback se o
    // código único não bater com nada.
    if (mediaItem && rawMedia && sheetIdLabel === "Musicas") {
      // EDIÇÃO CHARTS: BD (índice 55) = Código único, F (índice 5) = WEEKS.
      const codigoUnico = normalizeComparison(getValue(rawMedia, ["codigo_unico"]) || "");
      if (codigoUnico) {
        // BUG REAL de produção (2026-10-26): essa leitura de ~5000 linhas x
        // 56 colunas rodava TODA VEZ que um tópico de música era aberto, sem
        // cache nenhum — sob pico de acesso (vários jogadores abrindo
        // tópicos ao mesmo tempo), isso estourava o limite de CPU/tempo do
        // Worker e a plataforma devolvia 503 (confirmado ao vivo via
        // DevTools, aba Network: "nostalgic traveller" com comentários reais
        // existentes nunca carregava, 503 puro). Cache curto (60s) é mais
        // que suficiente — EDIÇÃO CHARTS não muda a cada segundo.
        const semanas = await getSemanasPorCodigoUnicoEdicaoCharts(codigoUnico);
        if (semanas !== null) mediaItem.semanasNoChart = semanas;
      }
    } else if (mediaItem && rawMedia && sheetIdLabel === "Videos") {
      // Vídeo não tem Código único nem WEEKS próprios — sempre usa o da
      // música vinculada (achada pela "Nome original nos charts", coluna P).
      // Acha o Código único dessa música em Musicas e cruza com EDIÇÃO
      // CHARTS!F, igual música; cai pro WEEKS VIDEO (Musicas!M) só se não
      // achar o código único de nenhum dos dois lados.
      const nomeOriginalNosCharts = getValue(rawMedia, ["nome_original_nos_charts"]);
      if (nomeOriginalNosCharts) {
        const alvo = normalizeComparison(nomeOriginalNosCharts.split(";")[0] || "");
        // Só H (nome), M (weeks video) e Z (código único) são usados aqui —
        // "A2:Z5000" em vez de um readValues sem range (que lia a largura
        // DEFAULT inteira da aba, não só essas 3 colunas) corta o payload
        // igual ao mesmo ajuste feito pra EDIÇÃO CHARTS logo abaixo (ver
        // getSemanasPorCodigoUnicoEdicaoCharts) — mesma causa de erro 1102
        // (CPU excedida), só que pela aba Musicas inteira em vez da EDIÇÃO
        // CHARTS.
        const musicasRows = await googleSheetsService.principal
          .readValues("Musicas", "A2:Z5000")
          .catch(() => []);
        let codigoUnicoMusica = "";
        let weeksVideoFallback: number | null = null;
        for (const row of musicasRows) {
          // H = Nome(fullTitle), M = WEEKS VIDEO, Z (índice 25) = Código único.
          if (alvo && normalizeComparison(row[7] || "") === alvo) {
            codigoUnicoMusica = normalizeComparison(row[25] || "");
            const weeksVideo = Number(row[12]);
            if (!Number.isNaN(weeksVideo) && row[12]) weeksVideoFallback = weeksVideo;
            break;
          }
        }
        if (codigoUnicoMusica) {
          const semanas = await getSemanasPorCodigoUnicoEdicaoCharts(codigoUnicoMusica);
          if (semanas !== null) mediaItem.semanasNoChart = semanas;
        }
        if (mediaItem.semanasNoChart == null && weeksVideoFallback !== null) {
          mediaItem.semanasNoChart = weeksVideoFallback;
        }
      }
    } else if (mediaItem && rawMedia && sheetIdLabel === "Album") {
      // EDIÇÃO CHARTS ÁLBUMS: R (índice 17) = Código único, C (índice 2) =
      // Semanas, D (índice 3) = nome do álbum (usado só de fallback). Mesmo
      // ajuste de custo que EDIÇÃO CHARTS acima (ver
      // getSemanasPorCodigoUnicoEdicaoCharts): "A2:R5000" lia 18 colunas
      // quando só 3 (C, D, R) importam — narrow pra "A2:D5000" + "R2:R5000"
      // em paralelo, remontando as colunas que o resto do bloco já espera
      // nos mesmos índices (row[2], row[3], row[17]).
      const codigoUnico = normalizeComparison(getValue(rawMedia, ["codigo_unico"]) || "");
      // O selo de semanas é ENFEITE: não pode fazer a página do álbum esperar
      // o Google (regra do comPrazo). O mapa fica 30 min no KV, compartilhado
      // por todos os servidores — antes era um cache de 60 s POR ISOLATE, ou
      // seja, servidor novo lia a EDIÇÃO CHARTS ÁLBUMS de novo no meio do
      // pedido. Sem mapa quente a tempo, o álbum abre sem o selo e o selo
      // aparece na próxima abertura.
      const mapaSemanas = await comPrazo(mapaSemanasDeAlbuns(), 1_500, null);
      if (codigoUnico && mapaSemanas) {
        for (const [cod, semanas] of mapaSemanas.porCodigo) {
          if (cod === codigoUnico) {
            mediaItem.semanasNoChart = semanas;
            break;
          }
        }
      }
      if (mediaItem.semanasNoChart == null) {
        // Bug do mesmo tipo do SANTISSIMA (ver stripArtistPrefixNormalized
        // acima): EDIÇÃO CHARTS ÁLBUMS!D guarda "Artista - Título" completo,
        // mas o título do app (mediaItem.title) já vem SEM o prefixo do
        // artista — "santissima".endsWith("emma - santissima") nunca bate.
        // Compara também os dois lados sem prefixo, igual já é feito pro
        // cruzamento de faixa/álbum.
        const alvoTitulo = normalizeComparison(mediaItem.title || "");
        const alvoTituloSemArtista = stripArtistPrefixNormalized(alvoTitulo);
        for (const [nomeAlbum, semanas] of mapaSemanas?.porTitulo || []) {
          const nomeAlbumSemArtista = stripArtistPrefixNormalized(nomeAlbum);
          if (
            nomeAlbum &&
            (nomeAlbum === alvoTitulo ||
              alvoTitulo.endsWith(nomeAlbum) ||
              nomeAlbum.endsWith(alvoTitulo) ||
              nomeAlbumSemArtista === alvoTituloSemArtista)
          ) {
            mediaItem.semanasNoChart = semanas;
            break;
          }
        }
      }
    }

    // ID do tópico REAL da planilha (não o id sintético gerado pelo app) — é
    // esse valor que deve ser usado como chave nas abas Comentarios_*.
    //
    // BUG CORRIGIDO: aqui recalculava esse valor com sua PRÓPRIA lista de
    // aliases (sem "ref_telegram_id"/"telegram_topic_id"), diferente e mais
    // estreita que a lista usada por buildCleanItem() pra montar o mesmo
    // dado (linha ~478, telegramTopicId, já exposto em mediaItem.telegramTopicId
    // logo abaixo). Numa linha com "ref_telegram_id" preenchido (valor
    // atual/correto) e também um "id_do_topico" antigo/divergente ainda na
    // planilha, buildCleanItem gerava item.id com um valor e esse bloco
    // gravava/lia os comentários com OUTRO — exatamente o "comentário some"
    // que o PR #641 devia ter fechado de vez. Reaproveita o valor já
    // calculado (mesma fonte única de verdade) em vez de recalcular.
    let realTopicId = mediaItem?.telegramTopicId || "";

    // CAUSA RAIZ REAL do "comentário some" recorrente (reportado de novo em
    // 2026-11, Dani/Amanda Brokne — mesma queixa de semanas antes): pra
    // "Musicas", mediaRecords vem do D1 (readMusicasFromD1, ver comentário
    // acima) por performance — mas TODA escrita de comentário (ver
    // createCommentController) usa o topicId da PLANILHA "Musicas", nunca
    // o do D1. D1 é só um espelho — qualquer edição que grave na planilha
    // sem espelhar pro D1 no mesmo golpe (edição manual via admin,
    // migração, qualquer correção direta na planilha) deixa o topicId (ou
    // o título, usado no fallback de match por texto) desatualizado NO
    // D1 enquanto a planilha e os comentários já se moveram — o match
    // falha silenciosamente e a tela mostra "0 comentários" num tópico que
    // tem comentário de verdade. Não dá pra confiar no D1 pra essa chave
    // específica: sempre confirma contra a planilha (fonte real de onde
    // comentário é gravado) antes de montar normMediaTopicId/normMediaTitle.
    // REMOVIDO (2026-11-04): verificação "ao vivo" do topicId contra a
    // planilha Musicas inteira, adicionada em 2026-11-03 pra resolver o D1
    // desatualizado. Reduzida duas vezes (A:AE50000 -> A:AE2000 -> só 3
    // colunas em paralelo) e AINDA ASSIM estourava o limite de CPU do
    // Worker (erro Cloudflare 1102) em parte das chamadas — confirmado ao
    // vivo de novo em 2026-11-04 ("Bad Advice", Dagny). Esse mecanismo
    // tentava consertar a staleness do lado da LEITURA (relendo tudo a
    // cada tópico aberto, caro e ainda assim instável sob pico), quando a
    // causa raiz é do lado da ESCRITA: o topicId novo gerado em
    // createCommentController (forumController.ts, bloco "if
    // (!topicIdJaTinha)") só ia pro Sheets, nunca pro D1 (`midia.id_topico`)
    // — a partir de agora esse mesmo bloco sincroniza o D1 no mesmo golpe,
    // no único momento em que esse valor muda (1x por música, não em toda
    // leitura). Backfill único rodado em 2026-11-04 (admin/migrar-musicas-d1)
    // corrigiu o atraso já acumulado em produção até aqui. Sem leitura
    // extra nenhuma no caminho quente — custo zero, sem risco de CPU.
    const mediaTopicId = realTopicId || (mediaItem ? mediaItem.id : "");
    if (mediaItem && realTopicId) {
      mediaItem.topicId = realTopicId;
    }
    const normMediaTopicId = mediaTopicId ? normalizeComparison(mediaTopicId) : "";
    const normMediaTitle = mediaItem ? normalizeComparison(mediaItem.title) : normTopicSearch;

    if (estadoComentariosPorTopico.porTopico && normMediaTopicId && normMediaTopicId !== normTopicSearch) {
      commentRecordsWithRow =
        sheetComments === "Comentarios_Albuns"
          ? await comentariosDeAlbumParaTopico([normTopicSearch, normMediaTopicId], { porTopico: false })
          : await comentariosDeVideoParaTopico([normTopicSearch, normMediaTopicId], { porTopico: false });
      allCommentRecords = montarTodosComentarios();
    }

    const comments = allCommentRecords
      .filter((rec) => comentarioPertenceAoTopico(rec, normMediaTopicId, normTopicSearch, normMediaTitle))
      .map((rec, idx) =>
        montarComentarioDoForum(rec, idx, { mediaItem, fotoPorJogadorId, sheetComments, replyToColumnKey }),
      );

    // Se o registro da mídia contiver notas registradas por jogadores (ex: Hugo: 95)
    if (rawMedia) {
      // "comentarios_para" NÃO entra aqui — na aba de mídia (Musicas/Albuns)
      // essa coluna guarda o próprio ID do tópico (igual à coluna B), nunca
      // texto de comentário. Usá-la aqui fazia o ID do tópico (ex: "46",
      // "815") aparecer como se fosse um comentário real de "Comunidade
      // Empire Play".
      const embeddedCommentsText = getValue(rawMedia, [
        "comentarios",
        "comentario_para",
        "forum_comentarios",
      ]);
      if (embeddedCommentsText && embeddedCommentsText.trim()) {
        comments.unshift({
          id: "comment_embedded_1",
          data: getValue(rawMedia, ["data", "release_date"]) || "",
          timestamp: "",
          titulo: mediaItem ? mediaItem.title : "",
          title: mediaItem ? mediaItem.title : "",
          jogador: getValue(rawMedia, ["artista", "autor"]) || "Comunidade Empire Play",
          player: getValue(rawMedia, ["artista", "autor"]) || "Comunidade Empire Play",
          jogadorId: "",
          comentario: embeddedCommentsText,
          comment: embeddedCommentsText,
          nota: "",
          rating: "",
          rowIndex: null,
          sheetComments: null,
          reactions: {},
          reactedBy: {},
          replyTo: "",
          foto: "",
        });
      }

      // Adiciona avaliações por jogador (ex: "Hugo: 90, Maria: 85") se existirem na coluna de notas/ratings
      const ratingsText = getValue(rawMedia, [
        "ratings_por_jogador",
        "avaliacoes",
        "notas_jogadores",
      ]);
      if (ratingsText && ratingsText.includes(":")) {
        const parts = ratingsText.split(",");
        parts.forEach((p, pIdx) => {
          const [jName, jScore] = p.split(":");
          if (jName && jScore) {
            comments.push({
              id: `comment_rating_${pIdx + 1}`,
              data: "",
              timestamp: "",
              titulo: mediaItem ? mediaItem.title : "",
              title: mediaItem ? mediaItem.title : "",
              jogador: jName.trim(),
              player: jName.trim(),
              jogadorId: "",
              comentario: `Avaliação do Tópico: ${jScore.trim()} pts.`,
              comment: `Avaliação do Tópico: ${jScore.trim()} pts.`,
              nota: jScore.trim(),
              rating: jScore.trim(),
              rowIndex: null,
              sheetComments: null,
              reactions: {},
              reactedBy: {},
              replyTo: "",
              foto: "",
            });
          }
        });
      }
    }

    // Nunca devolver "comentário" vazio — registros que só bateram pelo id
    // do tópico (rule 1/3 acima) mas não têm texto de comentário de verdade
    // não devem virar bolha vazia no Fórum.
    const commentsWithText = comments.filter((c) => c.comentario && c.comentario.trim());

    return new Response(
      JSON.stringify({
        success: true,
        data: {
          media: mediaItem,
          comments: commentsWithText,
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  } catch (error: any) {
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Erro ao carregar tópicos do Fórum.",
      }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}
