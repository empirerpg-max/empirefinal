import {
  googleSheetsService,
  normalizeComparison,
  normalizeText,
} from "../services/googleSheetsService";
import {
  DRIVE_FOLDERS,
  uploadFileToDrive,
} from "../services/googleDriveService";
import { getCatalogoDb, buildMusicaUpsertStatement } from "../services/musicasDbService";
import { extractBearerToken, verifySessionToken } from "../services/sessionService";
import { confirmarAdmin } from "../services/donoDaRequisicao";
import { getUserProfile } from "./userController";

export type EditCategory = "musicas" | "videos" | "music-videos" | "albuns";

export interface ReleaseToEdit {
  id: string;
  rowIndex: number;
  tipo: EditCategory;
  titulo: string;
  artista: string;
  descricao?: string;
  capaUrl?: string;
  // "DD/MM/AAAA" cru da planilha — usado só pra ordenar a lista por data de
  // lançamento (mais recente primeiro), nunca exibido diretamente.
  dataLancamentoRaw?: string;
  fields: Record<string, string>;
  // Código único (Musicas!Z / Albuns!L) — chave dos botões Shop/Info/Visual
  // (ver extraMaterialController.ts). Ausente em lançamentos legados.
  codigoUnico?: string;
}

const INFOS_MUSICAS_SHEET = "INFOS MÚSICAS";

// Propaga a troca de capa de uma música pra INFOS MÚSICAS (planilha
// registrosCharts) — de onde os charts puxam a capa via fórmula própria da
// planilha, totalmente desconectada de Musicas!D até essa correção. Grava
// em F ("Caso deseje uma nova capa...", o campo de PEDIDO de troca) e G
// ("Link da Capa", a capa efetiva) — nunca em D ("IMAGEM"), que é a capa
// oficial publicada à mão pelo ADM. Cria a linha se a música ainda não
// tiver uma lá.
async function propagarCapaParaInfosMusicas(fullTitle: string, capaUrl: string): Promise<void> {
  if (!fullTitle || !capaUrl) return;
  try {
    const rows = await googleSheetsService.registrosCharts.readValues(INFOS_MUSICAS_SHEET);
    const normTitle = normalizeComparison(fullTitle);
    const rowIndex = rows.findIndex((r, i) => i > 0 && normalizeComparison(r[0]) === normTitle);
    if (rowIndex !== -1) {
      await googleSheetsService.registrosCharts.updateValues(
        INFOS_MUSICAS_SHEET,
        `F${rowIndex + 1}:G${rowIndex + 1}`,
        [[capaUrl, capaUrl]],
      );
    } else {
      await googleSheetsService.registrosCharts.appendRow(INFOS_MUSICAS_SHEET, [
        fullTitle, "", "SIM", capaUrl, "", "", capaUrl, "", "", "", "",
      ]);
    }
  } catch (err) {
    console.warn("[propagarCapaParaInfosMusicas] Erro ao gravar em INFOS MÚSICAS:", err);
  }
}

// "Videos" não existe mais como aba própria — consolidada em "Music Videos".
const SHEET_NAMES: Record<EditCategory, string> = {
  musicas: "Musicas",
  videos: "Music Videos",
  "music-videos": "Music Videos",
  albuns: "Albuns",
};

// Coluna H de Musicas (e o título de vídeos/álbuns) sempre guarda "Artista -
// Título" junto — a tela de edição mostra/edita esse texto completo, então
// quem digita de novo "Artista - " sem perceber que já estava ali duplica o
// prefixo ("Artista - Artista - Música"). Colapsa qualquer repetição
// consecutiva do prefixo do artista de volta pra uma única vez, sem exigir
// que o prefixo exista (só corrige duplicação, nunca adiciona o artista).
function dedupeArtistPrefix(titulo: string, artista: string): string {
  if (!artista) return titulo;
  const prefixLen = artista.length + 3; // "Artista - "
  const prefixLower = `${artista.toLowerCase()} - `;
  let result = titulo.trim();
  // Ver comentário na cópia dessa função em gestaoController.ts — a versão
  // antiga só removia o prefixo se ele aparecesse duas vezes seguidas,
  // deixando passar (e duplicando por cima) o caso mais comum de uma única
  // ocorrência.
  while (result.toLowerCase().startsWith(prefixLower)) {
    result = result.slice(prefixLen);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Porta de entrada (Task 21): só o dono do artista ou um admin lê/edita lançamentos.
// Identidade = a MESMA das demais rotas protegidas: sessão Bearer (verifySessionToken) e admin por
// confirmarAdmin (ADMIN_TG_ID ou "Tipo de Perfil = Admin" na planilha). Dono = o jogador cujo perfil
// (getUserProfile: abas ARTISTAS/Jogadores, a mesma fonte do front) tem o artista. O artista de uma
// linha vem SEMPRE da planilha, nunca do `artista` do corpo (que o cliente pode forjar).
// ---------------------------------------------------------------------------
export const ERRO_SEM_SESSAO_EDITAR = "Entre na sua conta para ver ou editar lançamentos.";
export const ERRO_SO_DONO_EDITAR = "Só o dono do artista (ou um administrador) pode ver ou editar este lançamento.";

const NOME_PADRAO_JOGADOR = normalizeComparison("Jogador");
const ARTISTA_GENERICO = normalizeComparison("Artista Independente");

function respostaErro(status: number, error: string): Response {
  return new Response(JSON.stringify({ success: false, error }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

type Identidade = { ok: true; id: string; ehAdmin: () => Promise<boolean> } | { ok: false; resposta: Response };

/** Quem pede. O teste de admin (pode ler a planilha) só roda quando o teste de dono falha. */
async function identificarQuemPede(request: Request): Promise<Identidade> {
  const sessao = await verifySessionToken(extractBearerToken(request));
  if (!sessao) return { ok: false, resposta: respostaErro(401, ERRO_SEM_SESSAO_EDITAR) };
  let admin: Promise<boolean> | null = null;
  return { ok: true, id: sessao.id.trim(), ehAdmin: () => (admin ??= confirmarAdmin(request, sessao, false)) };
}

type Vinculos = { artistas: Set<string>; nomeJogador: string };

/** Artistas (normalizados) e nome do jogador. Falha na leitura = vazio (nega). */
async function artistasVinculados(id: string): Promise<Vinculos> {
  try {
    const perfil = await getUserProfile(id);
    const nomes = (perfil.associatedArtists || []).map((a) => normalizeComparison(a || "")).filter(Boolean);
    return { artistas: new Set(nomes.filter((n) => n !== ARTISTA_GENERICO)), nomeJogador: normalizeComparison(perfil.playerName || "") };
  } catch {
    return { artistas: new Set(), nomeJogador: "" };
  }
}

// Créditos conjuntos: "Ana & Bia", "Ana feat. Bia", "Ana ft. Bia", "Ana, Bia", "Ana x Bia", "Ana + Bia", "Ana / Bia" (com espaços).
// Separador só conta COM espaço ao redor (sem \b, que quebra em letra acentuada: "Lúx" não vira "Lú"); "AC/DC" fica inteiro.
const SEPARADORES_DE_CREDITO = /\s+(?:&|\+|\/|feat\.?|ft\.?|featuring|x)\s+|\s*[,;]\s*/i;

/** Nomes de um campo de artista: o texto inteiro e cada nome separado. Comparação sempre exata (nunca "includes"). */
function nomesDoCredito(campo: string): string[] {
  const t = (campo || "").trim();
  if (!t) return [];
  return [t, ...t.split(SEPARADORES_DE_CREDITO)].map((n) => n.trim()).filter(Boolean);
}

const prefixoDoTitulo = (t: string) => (t.match(/^(.+?)\s[-–—]\s(.+)$/)?.[1] ?? "").trim();

/** Artistas da linha (linha inteira, A em diante), lidos da planilha (mesmas colunas que o GET usa). */
function artistasDaLinha(tipo: EditCategory, linha: string[] | undefined): string[] {
  if (!linha) return [];
  if (tipo === "musicas") return [linha[13], ...linha.slice(14, 19)].flatMap((a) => nomesDoCredito(a || ""));
  if (tipo === "albuns") return nomesDoCredito(prefixoDoTitulo(linha[6] || ""));
  return nomesDoCredito(prefixoDoTitulo(linha[1] || "")); // vídeos: "Artista - Título" na coluna B
}

/**
 * Pura: a linha (inteira, A em diante) é do jogador? Algum artista da linha está entre os vinculados a ele. Sem artista
 * reconhecível no título (álbum cujo G perdeu o "Artista - ", caso de 2026-09-21; vídeo idem), vale o criador: álbum E
 * (ID do Criador) = id ou F (Nome do criador) = nome do jogador; vídeo A (ID do usuário) = id.
 */
export function linhaEhDoJogador(tipo: EditCategory, linha: string[] | undefined, v: Vinculos, id: string): boolean {
  if (!linha) return false;
  if (artistasDaLinha(tipo, linha).some((a) => v.artistas.has(normalizeComparison(a)))) return true;
  const semArtista = tipo === "musicas" ? false : !prefixoDoTitulo(tipo === "albuns" ? linha[6] || "" : linha[1] || "");
  if (!semArtista) return false;
  const idN = normalizeComparison(id);
  if (tipo === "albuns") {
    // E (ID do Criador) manda. F (nome escolhido pelo cliente, não único, pode ser o padrão "Jogador") só vale com E vazio
    // e com nome real do jogador.
    const e = normalizeComparison(linha[4] || "");
    if (e) return !!idN && e === idN;
    const f = normalizeComparison(linha[5] || "");
    return !!f && !!v.nomeJogador && v.nomeJogador !== NOME_PADRAO_JOGADOR && f === v.nomeJogador;
  }
  return !!idN && normalizeComparison(linha[0] || "") === idN;
}

/**
  GET /api/editar?artist=Taylor+Swift&tipo=musicas
  Lista os lançamentos do artista fornecido na categoria especificada.
 */
export async function getReleasesForEditController(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const artistParam = url.searchParams.get("artist") || url.searchParams.get("artista") || "";
  const tipoParam = (url.searchParams.get("tipo") || "musicas").toLowerCase() as EditCategory;

  const quem = await identificarQuemPede(request);
  if (!quem.ok) return quem.resposta;

  if (!artistParam) {
    return new Response(
      JSON.stringify({ success: false, error: "Parâmetro 'artist' é obrigatório." }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  // Dono do artista pedido vê só o que ele mesmo pode editar; admin (só consultado se não for dono) vê como sempre.
  const vinculos = await artistasVinculados(quem.id);
  const donoDoArtista = vinculos.artistas.has(normalizeComparison(artistParam));
  // Admin sempre vê a lista inteira de antes, mesmo sendo dono do artista (admin vem do cache/ADMIN_TG_ID, barato).
  const ehAdmin = await quem.ehAdmin();
  if (!donoDoArtista && !ehAdmin) return respostaErro(403, ERRO_SO_DONO_EDITAR);
  const filtrarPorDono = !ehAdmin;

  const sheetName = SHEET_NAMES[tipoParam] || "Musicas";
  const normArtist = normalizeComparison(artistParam);

  try {
    const rawRows = await googleSheetsService.principal.readValues(sheetName);
    if (rawRows.length < 2) {
      return new Response(JSON.stringify({ success: true, data: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const headers = rawRows[0].map((h) => normalizeComparison(h));
    const items: ReleaseToEdit[] = [];

    // Iterar pelas linhas de dados (a partir da linha 2 = index 1)
    for (let i = 1; i < rawRows.length; i++) {
      const row = rawRows[i];
      const rowIndex = i + 1; // 1-based index na planilha

      // Mapear campos baseados no tipo
      let title = "";
      let artist = "";
      let description = "";
      let cover = "";
      let dataLancamentoRaw = "";

      if (tipoParam === "musicas") {
        // Coluna H = index 7 (Nome da música), Coluna D = index 3 (Capa),
        // Coluna N = index 13 (ACT PRINCIPAL), Coluna E = index 4 (Letra),
        // Coluna A = index 0 (Data de lançamento)
        title = row[7] || row[1] || "";
        artist = row[13] || "";
        cover = row[3] || "";
        dataLancamentoRaw = row[0] || "";
      } else if (tipoParam === "videos" || tipoParam === "music-videos") {
        // Aba real é "Music Videos" (vinte colunas: A=ID do usuário,
        // B=Título do tópico, C=ID da mensagem original, D=chat_id,
        // E=chat_id_interno, F=message_thread_id, G=Link direto (t.me),
        // H=Tipo de vídeo, I=Descrição, J=Data do envio, K=fonte, L=ID da
        // mensagem duplicada, M=Link do vídeo, N=Likes, O=Média Likes,
        // P=Nome original, Q=ID da mensagem reconvertido, R=Status da
        // reconversão, S=Reportado em, T=Thumb). Título = Coluna B (index
        // 1), Descrição = Coluna I (index 8), Capa/Thumb = Coluna T (index
        // 19) — vira a capa/fundo do vídeo no catálogo. O artista fica
        // embutido no título ("Artista - Música").
        title = row[1] || row[0] || "";
        description = row[8] || "";
        cover = row[19] || "";
        dataLancamentoRaw = row[9] || "";
        const dashMatch = title.match(/^(.+?)\s[-–—]\s(.+)$/);
        if (dashMatch) artist = dashMatch[1].trim();
      } else if (tipoParam === "albuns") {
        // Coluna G = index 6 (Nome), Coluna F = index 5 (Nome do criador),
        // Coluna C = index 2 (Capa), Coluna B = index 1 (ID do tópico —
        // usado pra buscar/reordenar as faixas do álbum), Coluna A = index
        // 0 (Data de lançamento).
        title = row[6] || "";
        artist = row[5] || "";
        cover = row[2] || "";
        dataLancamentoRaw = row[0] || "";
      }

      // fallback de busca por headers se disponível
      if (!artist) {
        const artIdx = headers.findIndex((h) => h.includes("artista") || h.includes("act"));
        if (artIdx >= 0) artist = row[artIdx] || "";
      }
      if (!title) {
        const titIdx = headers.findIndex((h) => h.includes("titulo") || h.includes("nome"));
        if (titIdx >= 0) title = row[titIdx] || "";
      }

      // BUG REAL corrigido aqui (reportado em produção, 2026-11-05):
      // "Amanda Brokne - Photobooth" aparecia na busca por "Samantha
      // Cooper" — o fallback `normRowText.includes(normArtist)` casava o
      // texto em QUALQUER coluna da linha (letra, referência, capa...),
      // não só no campo de artista de verdade. Pra músicas, agora também
      // aceita um match nas colunas de participantes (ARTISTA 2-6, O-S) —
      // cobre feat./parceria sem abrir mão pra qualquer texto da linha.
      const participantesDaLinha =
        tipoParam === "musicas" ? row.slice(14, 19).map((p) => normalizeComparison(p || "")) : [];
      const normArtistField = normalizeComparison(artist);

      // BUG REAL corrigido aqui (produção, 2026-11-11: "Editar Lançamentos"
      // da Samantha Cooper só mostrava "chronicles", nenhum dos outros
      // álbuns dela) — em "Albuns", a coluna F ("Nome do criador") guarda
      // quem PUBLICOU o álbum pelo app (o jogador/gerente, ex: "Justino"),
      // não necessariamente o nome do artista gravado nele (ex: "Samantha
      // Cooper", que Justino gerencia). O fix do bug da Amanda Brokne acima
      // removeu o fallback de texto da linha inteira pra TODOS os tipos,
      // não só música — sem nenhum fallback, álbum cujo criador (F) é
      // diferente do artista gravado (G) nunca mais aparecia na busca por
      // esse artista. Título de álbum é sempre "Artista - Título" (G) —
      // checar só essa coluna (não a linha inteira) é tão seguro quanto o
      // fallback de participantes de música acima, sem reabrir o bug da
      // Amanda Brokne (letra/referência/capa nunca entram nessa checagem).
      const normTituloAlbum = tipoParam === "albuns" ? normalizeComparison(title) : "";

      // Verificar se o artista bate
      if (
        (normArtistField.includes(normArtist) ||
          participantesDaLinha.some((p) => p.includes(normArtist)) ||
          normTituloAlbum.includes(normArtist)) &&
        (!filtrarPorDono || linhaEhDoJogador(tipoParam, row, vinculos, quem.id))
      ) {
        items.push({
          id: `${tipoParam}_${rowIndex}`,
          rowIndex,
          tipo: tipoParam,
          titulo: normalizeText(title),
          artista: normalizeText(artist),
          descricao: normalizeText(description),
          capaUrl: normalizeText(cover),
          dataLancamentoRaw,
          fields:
            tipoParam === "albuns"
              ? { topicId: normalizeText(row[1]), encarte: normalizeText(row[9]) }
              : tipoParam === "musicas"
                ? {
                    letra: normalizeText(row[4]),
                    topicId: normalizeText(row[1]),
                    audioUrl: normalizeText(row[2]),
                    letraSincronizada: normalizeText(row[30] || ""),
                  }
                : {},
          codigoUnico:
            tipoParam === "musicas"
              ? normalizeText(row[25])
              : tipoParam === "albuns"
                ? normalizeText(row[11])
                : "",
        });
      }
    }

    // BUG REAL corrigido aqui (reportado em produção, 2026-11-05): a lista
    // saía na ordem bruta da planilha (ordem de inserção/linha), não na
    // ordem de lançamento — "IT'S OVER" (lançada recentemente, linha
    // reparada no fim da aba) aparecia no fim da lista em vez de no topo,
    // dando a impressão de que não tinha sido corrigida. Ordena por data
    // de lançamento, mais recente primeiro; item sem data válida (raro,
    // dado legado) vai pro fim, nunca pro topo por engano.
    const parseDataBR = (raw: string | undefined): number => {
      const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec((raw || "").trim());
      if (!m) return -Infinity;
      const [, d, mo, y] = m;
      return new Date(Number(y), Number(mo) - 1, Number(d)).getTime();
    };
    items.sort((a, b) => parseDataBR(b.dataLancamentoRaw) - parseDataBR(a.dataLancamentoRaw));

    return new Response(JSON.stringify({ success: true, data: items }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err.message || "Erro ao buscar lançamentos." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

/**
  PUT /api/editar
  Atualiza um lançamento existente conforme especificações do projeto.
 */
export async function updateReleaseController(request: Request): Promise<Response> {
  const quem = await identificarQuemPede(request);
  if (!quem.ok) return quem.resposta;
  try {
    const body = await request.json();
    const {
      tipo,
      rowIndex,
      titulo: tituloRaw,
      descricao,
      artista,
      capaBase64,
      capaMimeType,
      oldCapaUrl,
      oldTitulo: oldTituloRaw,
      letra,
      audioUrl,
      encarte,
      codigoUnico: codigoUnicoBody,
    } = body;

    const tipoClean = (tipo || "musicas").toLowerCase() as EditCategory;
    const sheetName = SHEET_NAMES[tipoClean];

    if (!sheetName || !rowIndex || !tituloRaw) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Campos 'tipo', 'rowIndex' e 'titulo' são obrigatórios.",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    // Dono da LINHA (lida da planilha) ou admin; nada é gravado nem enviado ao Drive antes disto.
    // Vale o dono primeiro; admin só é consultado se o teste de dono falhar.
    let codigoUnico: unknown = codigoUnicoBody;
    {
      if (!/^\d+$/.test(String(rowIndex)) || Number(rowIndex) < 2) {
        if (!(await quem.ehAdmin())) return respostaErro(400, "rowIndex inválido.");
      } else {
        const vinculos = await artistasVinculados(quem.id);
        let lida: string[] | undefined;
        let leituraFalhou = false;
        if (vinculos.artistas.size > 0 || tipoClean !== "musicas") {
          const fim = tipoClean === "musicas" ? "Z" : tipoClean === "albuns" ? "L" : "B";
          try {
            lida = (await googleSheetsService.principal.readValues(sheetName, `A${rowIndex}:${fim}${rowIndex}`))[0] as string[] | undefined;
          } catch {
            leituraFalhou = true;
          }
        }
        const dono = !leituraFalhou && linhaEhDoJogador(tipoClean, lida, vinculos, quem.id);
        // `codigoUnico` do corpo só vale se for o da própria linha (Musicas!Z); com Z vazio nenhum código do corpo vale
        // (o código da fórmula depende da linha da EDIÇÃO CHARTS, que não é a da Musicas): senão o corpo apontaria a
        // EDIÇÃO CHARTS e o D1 de OUTRA música. O app legítimo não manda código com Z vazio (o GET devolve "").
        let codigoOk = true;
        if (dono && tipoClean === "musicas" && String(codigoUnicoBody ?? "").trim()) {
          const daLinha = normalizeComparison(lida?.[25] || "");
          codigoOk = !!daLinha && normalizeComparison(String(codigoUnicoBody)) === daLinha;
        }
        if (!dono || !codigoOk) {
          if (!(await quem.ehAdmin())) {
            if (leituraFalhou) return respostaErro(503, "Não foi possível confirmar o dono do lançamento agora. Tente de novo em instantes.");
            return respostaErro(403, ERRO_SO_DONO_EDITAR);
          }
        }
      }
    }

    const titulo = dedupeArtistPrefix(String(tituloRaw), String(artista || ""));
    const oldTitulo = oldTituloRaw ? dedupeArtistPrefix(String(oldTituloRaw), String(artista || "")) : oldTituloRaw;

    let finalCapaUrl = oldCapaUrl || "";

    // 1. Processar Upload de Nova Capa se fornecida Base64
    if (capaBase64) {
      // NÃO apaga mais a capa antiga (BUG REAL, 2026-11-18): várias músicas
      // compartilham o MESMO arquivo de capa (ex.: todos os remixes de um
      // single usam a capa do álbum de remixes). deleteFileFromDrive apaga
      // de vez (pula a lixeira), então editar a capa de UMA faixa sumia com
      // a capa de todas as outras. Uma imagem antiga sobrando no Drive custa
      // quase nada; perder a capa de várias faixas, não.

      let folderId: string = DRIVE_FOLDERS.musicas;
      if (tipoClean === "albuns") folderId = DRIVE_FOLDERS.albuns;
      if (tipoClean === "videos" || tipoClean === "music-videos") {
        folderId = DRIVE_FOLDERS.musicVideos;
      }

      const fileName = `${artista || "Artista"} - ${titulo.trim()} (EDITADO)`;
      finalCapaUrl = await uploadFileToDrive(
        fileName,
        folderId,
        capaMimeType || "image/jpeg",
        capaBase64,
      );
    }

    // 2. Atualizar Planilhas conforme Requisitos
    if (tipoClean === "musicas") {
      // Músicas:
      // BUG REAL corrigido aqui (2026-10, "I Am Hollywood" da Rayna — MESMA
      // classe do bug já corrigido pra Álbuns logo abaixo, "In Honor of
      // Music and Life Itself", 2026-09-21, nunca replicado aqui): `titulo`
      // já passou por dedupeArtistPrefix (tira "Artista - " antes de
      // editar), mas gravava de volta na coluna H SEM recolocar o artista —
      // a coluna H SEMPRE guarda "Artista - Título" em todo o resto do app
      // (createSongController, processarFaixasDoAlbum). Perder esse prefixo
      // quebra qualquer cruzamento por título exato (EDIÇÃO CHARTS, INFOS
      // MÚSICAS) silenciosamente: a música edita normal, mas nunca mais
      // atualiza data/tipo nos charts ao ser publicada, porque o título
      // armazenado para de bater com a linha correspondente em EDIÇÃO
      // CHARTS — que sempre guarda o título prefixado.
      //
      // BUG REAL corrigido aqui (2026-10-22, faixa "Alchimia" do Max
      // Gorghan/FOLLIA — reportado pelo Wesley: MV não vinculava porque a
      // busca não achava a faixa): `artista` vem cru do body (front-end),
      // nunca validado — se o front mandar um valor errado/truncado (aqui
      // veio "Alchimi" em vez de "Max Gorghan"), H vira "Alchimi - Alchimia"
      // e a coluna N ("Artista Principal", nunca tocada por essa rota)
      // continua com o nome certo, divergindo silenciosamente do título.
      // Mesmo padrão já usado em publicarFaixaPendenteController: a coluna
      // N é a fonte de verdade do artista principal — só cai pro `artista`
      // do body se N estiver vazia (linha nova ainda sem esse campo).
      const linhaAtualRow = (
        await googleSheetsService.principal.readValues("Musicas", `A${rowIndex}:N${rowIndex}`).catch(() => [])
      )[0];
      const artistaReal = (linhaAtualRow?.[13] || "").trim() || String(artista || "").trim();
      const tituloMusicaComArtista = artistaReal ? `${artistaReal} - ${titulo.trim()}` : titulo.trim();
      // Alterar Título na Coluna H (Col 8) da aba Musicas na planilha principal (1XYa6Pzd-lou3fzqaZgjhBYNb3Je2PB9Slu7ozzOghUo)
      await googleSheetsService.principal.updateValues(sheetName, `H${rowIndex}`, [
        [tituloMusicaComArtista],
      ]);

      // Capa nova — Coluna D ("Capa da música"), NUNCA a I (essa é "TIPO DE
      // SINGLE"; escrever a capa ali corrompia esse campo silenciosamente).
      // Também propaga pra INFOS MÚSICAS (planilha registrosCharts), de
      // onde os charts puxam a capa via fórmula própria — sem isso, trocar
      // a capa aqui nunca refletia lá.
      if (finalCapaUrl && finalCapaUrl !== oldCapaUrl) {
        await googleSheetsService.principal.updateValues(sheetName, `D${rowIndex}`, [
          [finalCapaUrl],
        ]);
        await propagarCapaParaInfosMusicas(tituloMusicaComArtista, finalCapaUrl);
      }

      // Letra (Coluna E) — opcional, só grava quando o campo veio no body
      // (permite editar/inserir letra sem exigir os outros campos).
      if (typeof letra === "string") {
        await googleSheetsService.principal.updateValues(sheetName, `E${rowIndex}`, [[letra]]);
      }

      // Áudio (Coluna C, "ID do arquivo") — opcional, só grava quando o
      // campo veio no body. Antes a tela de edição não tinha como inserir
      // ou trocar o áudio de um lançamento já existente.
      if (typeof audioUrl === "string" && audioUrl.trim()) {
        await googleSheetsService.principal.updateValues(sheetName, `C${rowIndex}`, [
          [audioUrl.trim()],
        ]);
      }

      // Atualizar o novo título na planilha Edição Charts (1GPajSCp1TkJDEDOGZIrXxgZuNuRs7545buFntyDlpL8), aba EDIÇÃO CHARTS.
      //
      // BUG CORRIGIDO: isso escrevia na coluna A — que na real é "Data de
      // lançamento" (confirmado em registrarNaEdicaoCharts, gestaoController.ts),
      // não o título. Editar o título de uma música sobrescrevia a data de
      // lançamento real com o texto do título, corrompendo a coluna que
      // "Lançamentos Recentes" usa pra saber o que é realmente recente. A
      // coluna certa do título é a B. Também trocado o match de "a linha
      // inteira contém esse texto" (podia acertar a linha errada por coincidência
      // em qualquer coluna) por comparação exata só contra a coluna B.
      try {
        const edicaoRows = await googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS");
        if (edicaoRows.length > 1) {
          // BUG REAL corrigido aqui: EDIÇÃO CHARTS!B sempre guarda o título
          // PREFIXADO ("Artista - Título"), mas a busca comparava contra
          // oldTitulo/titulo SEM o prefixo (já passaram por
          // dedupeArtistPrefix lá em cima) — nunca batia com nada de
          // verdade, então essa atualização nunca rodava (a linha B jamais
          // era encontrada). Reconstrói o mesmo valor prefixado pra buscar.
          const oldTituloComArtista = artistaReal
            ? `${artistaReal} - ${String(oldTitulo || titulo).trim()}`
            : String(oldTitulo || titulo).trim();
          const normTarget = normalizeComparison(oldTituloComArtista);
          // Código único (coluna BD) é a chave de verdade, nunca muda —
          // preferida sobre o título quando disponível. Título ainda fica
          // como fallback (lançamentos antigos sem código, ou se o front
          // não mandou) e nunca é a única defesa de novo: ver bug acima.
          const codigoUnicoNorm = codigoUnico ? normalizeComparison(String(codigoUnico)) : "";
          for (let eIdx = 1; eIdx < edicaoRows.length; eIdx++) {
            const bateCodigo = codigoUnicoNorm && normalizeComparison(edicaoRows[eIdx][55] || "") === codigoUnicoNorm;
            const bateTitulo = normalizeComparison(edicaoRows[eIdx][1] || "") === normTarget;
            if (bateCodigo || bateTitulo) {
              const eRowNumber = eIdx + 1;
              // Mantém o formato "Artista - Título" já usado na coluna B —
              // sem o artista aqui, o valor gravado ficaria inconsistente
              // com o resto da aba e quebraria o cruzamento por título feito
              // em getEmpirePlayLancamentosRecentesController.
              const novoValor = tituloMusicaComArtista;
              await googleSheetsService.edicaoCharts.updateValues(
                "EDIÇÃO CHARTS",
                `B${eRowNumber}`,
                [[novoValor]],
              );
              break;
            }
          }
        }
      } catch (errChart) {
        console.warn("[updateReleaseController] Aviso ao atualizar EDIÇÃO CHARTS:", errChart);
      }

      // Espelha pro D1 — Fórum > Músicas lê exclusivamente de lá (ver
      // empirePlayController.ts/readMusicasFromD1), não da planilha. SEM
      // isso, editar uma música (título, letra, áudio, capa) nunca
      // aparecia no Fórum até a próxima publicação de verdade — a edição
      // "funcionava" (Sheets atualizado), mas ficava invisível pra sempre
      // pro jogador, porque nada mais reescreve essa linha no D1 depois da
      // criação (achado junto do bug "I Am Hollywood" da Rayna). Só roda
      // se o front mandou codigoUnico (chave do D1); sem ele não dá pra
      // saber com segurança qual linha atualizar lá.
      const catalogoDb = codigoUnico ? getCatalogoDb() : null;
      if (catalogoDb) {
        try {
          const linhaAtual = (
            await googleSheetsService.principal.readValues(sheetName, `A${rowIndex}:AE${rowIndex}`)
          )[0];
          if (linhaAtual) {
            const parseDateIso = (br: string): string | null => {
              const m = (br || "").match(/^(\d{2})\/(\d{2})\/(\d{4})/);
              return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
            };
            const dataLancamento = normalizeText(linhaAtual[0]);
            await buildMusicaUpsertStatement(catalogoDb, {
              codigoUnico: String(codigoUnico).trim(),
              idTopico: normalizeText(linhaAtual[1]) || null,
              titulo: tituloMusicaComArtista,
              artista: normalizeText(linhaAtual[13]) || "",
              artista2: normalizeText(linhaAtual[14]) || null,
              artista3: normalizeText(linhaAtual[15]) || null,
              artista4: normalizeText(linhaAtual[16]) || null,
              artista5: normalizeText(linhaAtual[17]) || null,
              artista6: normalizeText(linhaAtual[18]) || null,
              album: normalizeText(linhaAtual[10]) || null,
              capaUrl: normalizeText(linhaAtual[3]) || null,
              audioUrl: normalizeText(linhaAtual[2]) || null,
              letra: normalizeText(linhaAtual[4]) || null,
              letraSincronizada: normalizeText(linhaAtual[30]) || null,
              genero: normalizeText(linhaAtual[19]) || null,
              tipoSingle: normalizeText(linhaAtual[8]) || null,
              tipoMusica: normalizeText(linhaAtual[9]) || null,
              dataLancamento: dataLancamento || null,
              dataLancamentoIso: dataLancamento ? parseDateIso(dataLancamento) : null,
              ordem: linhaAtual[20] ? Number(linhaAtual[20]) || null : null,
              comentariosPara: normalizeText(linhaAtual[5]) || null,
              pendente: normalizeComparison(normalizeText(linhaAtual[23])) === "sim",
            }).run();
          }
        } catch (errD1) {
          console.warn("[updateReleaseController] Falha ao espelhar edição pro D1 (ignorado):", errD1);
        }
      }
    } else if (tipoClean === "videos" || tipoClean === "music-videos") {
      // Aba real é "Music Videos" — cabeçalho confirmado: ID do usuário,
      // Título do tópico, ID da mensagem [ORIGINAL do Telegram — nunca
      // sobrescrever, é a chave de streaming do vídeo], chat_id,
      // chat_id_interno, message_thread_id, Link direto (t.me), Tipo de
      // vídeo, Descrição, Data do envio, fonte, ID da mensagem [duplicada],
      // Link do vídeo, Likes por jogador, Média Likes, Nome original nos
      // charts, ID da mensagem reconvertido, Status da reconversão,
      // Reportado em, Thumb (Coluna T — vira a capa/fundo do vídeo).
      await googleSheetsService.principal.updateValues(sheetName, `B${rowIndex}`, [
        [titulo.trim()],
      ]);
      if (descricao !== undefined) {
        await googleSheetsService.principal.updateValues(sheetName, `I${rowIndex}`, [
          [descricao.trim()],
        ]);
      }
      if (finalCapaUrl && finalCapaUrl !== oldCapaUrl) {
        await googleSheetsService.principal.updateValues(sheetName, `T${rowIndex}`, [
          [finalCapaUrl],
        ]);
      }
    } else if (tipoClean === "albuns") {
      // Álbuns — cabeçalho real confirmado: Data de lançamento, ID do
      // tópico, Capa, Comentários para, ID do Criador, Nome do criador,
      // Nome, Metacritic por jogador, Média Metacritic, Encarte, Tipo.
      // Alterar Título (Coluna G = Nome) e Capa (Coluna C = Capa). B é o ID
      // do tópico e D é a referência de comentários — nunca sobrescrever.
      //
      // BUG CONFIRMADO em 2026-09-21 (álbum "In Honor of Music and Life
      // Itself" da Rayna, cadastrado por Lucas B., mostrando "Lucas B."
      // como artista — mesmo caso do "Max Gorghan" nunca corrigido de
      // verdade): `titulo` aqui já passou por dedupeArtistPrefix (tira o
      // "Artista - " antes de comparar/editar), mas ao gravar de volta na
      // coluna G só ia o título puro, sem recolocar o artista — igual já
      // se corrige pra música (linha ~334, EDIÇÃO CHARTS). Toda vez que
      // alguém editava título/capa de um álbum pela tela de Editar, a
      // coluna G perdia o prefixo do artista pra sempre, e a tela do
      // catálogo caía no fallback "Nome do criador" (o JOGADOR que
      // cadastrou, não o artista fictício).
      //
      // BUG REAL corrigido aqui (2026-10-23, álbum FOLLIA do Max Gorghan —
      // reportado: card em Lançamentos Recentes mostrando artista "Max"
      // truncado): a reincidência do bug acima, mas com `artista` vindo
      // errado/truncado do front ("Max" em vez de "Max Gorghan") — Albuns
      // não tem coluna própria de artista pra validar contra (confirmado no
      // comentário acima), então confiar cegamente no `artista` do body é
      // ainda mais arriscado aqui do que era em Musicas (que tem a coluna
      // N). Fonte de verdade agora é o título JÁ GRAVADO na própria linha
      // (G{rowIndex}, antes dessa edição) — extrai o artista de lá; só cai
      // pro `artista` do body se essa linha ainda não tiver um "Artista -
      // Título" reconhecível (álbum novo, nunca editado antes).
      const tituloAtualRow = (
        await googleSheetsService.principal.readValues(sheetName, `G${rowIndex}:G${rowIndex}`).catch(() => [])
      )[0]?.[0] as string | undefined;
      const dashMatchAtual = (tituloAtualRow || "").match(/^(.+?)\s[-–—]\s(.+)$/);
      const artistaReal = dashMatchAtual ? dashMatchAtual[1].trim() : String(artista || "").trim();
      const tituloAlbumComArtista = artistaReal ? `${artistaReal} - ${titulo.trim()}` : titulo.trim();
      await googleSheetsService.principal.updateValues(sheetName, `G${rowIndex}`, [
        [tituloAlbumComArtista],
      ]);
      if (finalCapaUrl) {
        await googleSheetsService.principal.updateValues(sheetName, `C${rowIndex}`, [
          [finalCapaUrl],
        ]);
      }
      // Encarte (Coluna J) — só grava quando vier no body (undefined = tela
      // de editar não mexeu nisso). Array vazio é intencional (jogador
      // removeu tudo), então grava mesmo vazio nesse caso.
      if (Array.isArray(encarte)) {
        await googleSheetsService.principal.updateValues(sheetName, `J${rowIndex}`, [
          [encarte.filter((u: unknown) => typeof u === "string" && u.trim()).join(", ")],
        ]);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Lançamento atualizado com sucesso!",
        capaUrl: finalCapaUrl,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err.message || "Erro ao atualizar lançamento." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}
