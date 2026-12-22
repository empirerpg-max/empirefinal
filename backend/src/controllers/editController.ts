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
import { parsearTracklist, renomearNaTracklist } from "./albumTracklist";
import { artistaDoPrefixo, PREFIXO_ARTISTA } from "./videosArtistaIntegridade";
import {
  albumEhDaFaixa,
  albunsDaFaixa,
  linhaEdicaoChartsDaMusica,
  renomearEmInfosMusicas,
  renomearMusicaNosChartsD1,
  renomearNosClipes,
  statementsRenomearMusicaD1,
  tituloAntigoCompartilhado,
  titulosAntigosDistintos,
} from "../services/renomearMusica";
import { podeTrocarTitulo, textoPrazoTituloEncerrado } from "../../../src/lib/lancamento/prazoTitulo";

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

// Propaga a troca de título de uma faixa pras tracklists de álbum
// (Albuns!M), que guardam o título como TEXTO puro.
//
// BUG REAL (2026-12-18, álbum "Clara Kant - pré-flourish"): renomear uma
// faixa atualizava Musicas!H, EDIÇÃO CHARTS!B e INFOS MÚSICAS, mas nunca a
// tracklist do álbum — a entrada ficava com o nome velho e a faixa sumia da
// lista do álbum ("Kryptonite" -> "Kryptonite (feat. Paul Carter)" e "Last
// Days of Our Lives" -> "Last Day of Our Lives (feat. Sophie Williams)").
// A pertinência da faixa ao álbum já não depende mais só da tracklist (virou
// união com as colunas ALBUM/ALBUM 2-5 da faixa, ver montarAlbumDoCatalogo),
// então uma falha aqui não some com a faixa de novo — mas sem isto a ORDEM
// dela no álbum se perderia. Só grava álbum que realmente tem a faixa.
async function propagarTituloParaTracklists(
  antigos: string[],
  tituloNovoComArtista: string,
  // Álbuns da própria faixa (Musicas!K + ALBUM 2-5). Com "Track 1" em dois
  // álbuns do mesmo artista, renomear a de um álbum não pode renomear a do
  // outro — então, quando a faixa diz em que álbuns está, só esses mudam.
  albunsDaPropriaFaixa: Set<string>,
  // Outra linha de Musicas tem o mesmo título antigo: sem álbum pra
  // restringir, não dá pra saber qual entrada é desta faixa — não mexe.
  tituloCompartilhado: boolean,
): Promise<void> {
  const novo = (tituloNovoComArtista || "").trim();
  if (antigos.length === 0 || !novo) return;
  if (albunsDaPropriaFaixa.size === 0 && tituloCompartilhado) return;
  try {
    // G (nome do álbum) e M (tracklist) — índices 0 e 6 da faixa G:M. Ler a
    // aba inteira sem faixa de células é dívida que a catraca
    // scripts/leituras-sem-faixa.ts cobra.
    const colunas = await googleSheetsService.principal.readValues("Albuns", "G1:M20000");
    for (let i = 1; i < colunas.length; i++) {
      if (albunsDaPropriaFaixa.size > 0 && !albumEhDaFaixa(colunas[i]?.[0] ?? "", albunsDaPropriaFaixa)) continue;
      let atual = parsearTracklist(colunas[i]?.[6]);
      if (atual.length === 0) continue;
      let mudou = false;
      for (const antigo of antigos) {
        const nova = renomearNaTracklist(atual, antigo, novo);
        if (!nova) continue;
        atual = nova;
        mudou = true;
      }
      if (!mudou) continue;
      await googleSheetsService.principal.updateValues("Albuns", `M${i + 1}`, [
        [JSON.stringify(atual)],
      ]);
    }
  } catch (err) {
    // Nunca derruba a edição do jogador por causa disso: a faixa continua
    // no álbum pelas colunas de álbum dela; só a ordem pode sair do lugar.
    console.warn("[propagarTituloParaTracklists] Erro ao atualizar Albuns!M:", err);
  }
}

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

/** Título de vídeo a gravar: sempre com "Artista - ", sem repetir nem trocar o que a pessoa digitou completo. */
export function tituloDeVideoComArtista(
  digitado: string,
  gravado: string,
  artistaDoBody: string,
  nomeNosCharts = "",
): string {
  // Três fontes, nesta ordem: o título JÁ gravado na linha (verdade da própria linha), o
  // artista que o front mandou, e a coluna P ("Nome original nos charts") — a mesma
  // segunda fonte que buildCleanItem e getReleasesForEditController usam. Sem a terceira,
  // bastava a linha já estar sem prefixo (ou a leitura de B falhar, ela tem
  // `.catch(() => [])`) e o corpo vir sem artista pra regravar o título pelado de novo.
  const artista = (
    artistaDoPrefixo(gravado) ||
    artistaDoBody ||
    artistaDoPrefixo(nomeNosCharts) ||
    ""
  ).trim();
  const limpo = digitado.trim();
  const base = dedupeArtistPrefix(limpo, artista);
  if (!artista || (base === limpo && PREFIXO_ARTISTA.test(limpo))) return limpo;
  return `${artista} - ${base}`;
}

/**
  GET /api/editar?artist=Taylor+Swift&tipo=musicas
  Lista os lançamentos do artista fornecido na categoria especificada.
 */
export async function getReleasesForEditController(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const artistParam = url.searchParams.get("artist") || url.searchParams.get("artista") || "";
  const tipoParam = (url.searchParams.get("tipo") || "musicas").toLowerCase() as EditCategory;

  if (!artistParam) {
    return new Response(
      JSON.stringify({ success: false, error: "Parâmetro 'artist' é obrigatório." }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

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
        // Título sem "Artista - " (gravado sem o prefixo antes de 12/2026): o
        // artista vem da música vinculada (P), senão o clipe sumia da lista de
        // edição do próprio dono.
        const donoDoClipe = dashMatch ?? (row[15] || "").match(/^(.+?)\s[-–—]\s(.+)$/);
        if (donoDoClipe) artist = donoDoClipe[1].trim();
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
        normArtistField.includes(normArtist) ||
        participantesDaLinha.some((p) => p.includes(normArtist)) ||
        normTituloAlbum.includes(normArtist)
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
                : {
                    topicId: normalizeText(row[5]),
                    videoUrl: normalizeText(row[12]),
                    tipoVideo: normalizeText(row[7]),
                    musicasVinculadas: normalizeText(row[15]),
                  },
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
      codigoUnico,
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
      // Linha inteira até AE (uma leitura só): N = artista, H = título
      // gravado, B = tópico, Z = código, K/AA-AD = álbuns da faixa.
      const linhaAtualRow = (
        await googleSheetsService.principal.readValues("Musicas", `A${rowIndex}:AE${rowIndex}`).catch(() => [])
      )[0] as string[] | undefined;
      const artistaReal = (linhaAtualRow?.[13] || "").trim() || String(artista || "").trim();
      const tituloMusicaComArtista = artistaReal ? `${artistaReal} - ${titulo.trim()}` : titulo.trim();
      const codigoDaFaixa = String(codigoUnico || "").trim() || normalizeText(linhaAtualRow?.[25]);

      // Trava de linha errada: a tela manda o título que ela mostrou
      // (`oldTitulo`); se a linha `rowIndex` hoje tem outro título, a lista
      // do jogador está velha — renomear aqui trocaria o nome de OUTRA música.
      const tituloGravado = normalizeText(linhaAtualRow?.[7]);
      if (
        oldTitulo &&
        tituloGravado &&
        normalizeComparison(dedupeArtistPrefix(tituloGravado, artistaReal)) !==
          normalizeComparison(dedupeArtistPrefix(String(oldTitulo), artistaReal))
      ) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Essa música mudou desde que a lista foi aberta. Feche e abra de novo para editar.",
          }),
          { status: 409, headers: { "Content-Type": "application/json" } },
        );
      }

      // Títulos antigos COM prefixo de artista, como estão gravados por trás
      // (tracklist, EDIÇÃO CHARTS, INFOS MÚSICAS, clipes, charts): o que está
      // em H agora e o que a tela mostrou. Vazio = o título não mudou.
      const titulosAntigos = titulosAntigosDistintos(
        [
          tituloGravado,
          oldTitulo ? (artistaReal ? `${artistaReal} - ${String(oldTitulo).trim()}` : String(oldTitulo).trim()) : "",
        ],
        tituloMusicaComArtista,
      );
      const mudouTitulo = titulosAntigos.length > 0;
      // Título só muda na primeira semana do lançamento (pedido do dono,
      // 20/12/2026). Recusa ANTES de gravar qualquer coisa; sem troca de
      // título (só capa, letra, áudio) a edição segue normal.
      if (mudouTitulo && !podeTrocarTitulo(linhaAtualRow?.[0])) {
        return new Response(
          JSON.stringify({ success: false, error: textoPrazoTituloEncerrado(linhaAtualRow?.[0]) }),
          { status: 403, headers: { "Content-Type": "application/json" } },
        );
      }
      // Outra música com o mesmo "Artista - Título" antigo (ex.: duas
      // "Track 1")? Então o que é casado só pelo nome é das duas, e fica.
      const tituloCompartilhado = mudouTitulo
        ? tituloAntigoCompartilhado(
            await googleSheetsService.principal.readValues("Musicas", "H1:H20000").catch(() => []),
            Number(rowIndex),
            titulosAntigos,
          )
        : false;
      const renomearPorNome = mudouTitulo && !tituloCompartilhado;

      // Alterar Título na Coluna H (Col 8) da aba Musicas na planilha principal (1XYa6Pzd-lou3fzqaZgjhBYNb3Je2PB9Slu7ozzOghUo)
      await googleSheetsService.principal.updateValues(sheetName, `H${rowIndex}`, [
        [tituloMusicaComArtista],
      ]);

      if (mudouTitulo) {
        await propagarTituloParaTracklists(
          titulosAntigos,
          tituloMusicaComArtista,
          albunsDaFaixa(linhaAtualRow ?? []),
          tituloCompartilhado,
        );
      }

      // INFOS MÚSICAS (capa dos charts) é casada pelo título: renomeia a
      // linha ANTES de gravar capa nova, senão a capa cairia numa linha nova
      // e a velha ficaria órfã.
      if (renomearPorNome) {
        await renomearEmInfosMusicas(titulosAntigos, tituloMusicaComArtista).catch((err) =>
          console.warn("[updateReleaseController] Aviso ao renomear em INFOS MÚSICAS:", err),
        );
      }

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

      // Título novo em EDIÇÃO CHARTS!B (coluna A é a data de lançamento —
      // BUG antigo escrevia o título lá). Só B: o app só escreve de A a Q
      // nessa aba (ver CLAUDE.md). A linha é achada pelo Código único
      // (BD, ou o da fórmula com BD vazio); o título antigo só serve de
      // reserva quando é de uma música só (linhaEdicaoChartsDaMusica).
      if (mudouTitulo) {
        try {
          const edicaoRows = await googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS", "A1:BD20000");
          const eRowNumber = linhaEdicaoChartsDaMusica(
            edicaoRows,
            codigoDaFaixa,
            tituloCompartilhado ? [] : titulosAntigos,
          );
          if (eRowNumber && normalizeText(edicaoRows[eRowNumber - 1]?.[1]) !== tituloMusicaComArtista) {
            // Mantém o formato "Artista - Título" já usado na coluna B —
            // sem o artista aqui, o valor gravado ficaria inconsistente
            // com o resto da aba e quebraria o cruzamento por título feito
            // em getEmpirePlayLancamentosRecentesController.
            await googleSheetsService.edicaoCharts.updateValues("EDIÇÃO CHARTS", `B${eRowNumber}`, [
              [tituloMusicaComArtista],
            ]);
          }
        } catch (errChart) {
          console.warn("[updateReleaseController] Aviso ao atualizar EDIÇÃO CHARTS:", errChart);
        }
      }

      // Clipes vinculados pelo nome ("Nome original nos charts"): sem isso
      // o clipe perde a música (e as semanas dela) ao renomear.
      if (renomearPorNome) {
        await renomearNosClipes(titulosAntigos, tituloMusicaComArtista).catch((err) =>
          console.warn("[updateReleaseController] Aviso ao renomear nos clipes:", err),
        );
      }

      // Espelha pro D1 — Fórum > Músicas lê exclusivamente de lá (ver
      // empirePlayController.ts/readMusicasFromD1), não da planilha. SEM
      // isso, editar uma música (título, letra, áudio, capa) nunca
      // aparecia no Fórum até a próxima publicação de verdade. A chave do
      // D1 vem do Código único (do body ou, sem ele, da própria linha).
      const catalogoDb = codigoDaFaixa ? getCatalogoDb() : null;
      if (catalogoDb) {
        try {
          // Faixa sem tópico: o título faz parte da chave ("c:código|título")
          // — troca a chave da linha existente ANTES do upsert, senão o
          // upsert cria outra linha e a música aparece duas vezes.
          if (mudouTitulo) {
            const renomear = statementsRenomearMusicaD1(catalogoDb, {
              idTopico: normalizeText(linhaAtualRow?.[1]) || null,
              codigoUnico: codigoDaFaixa,
              antigos: titulosAntigos,
              novo: tituloMusicaComArtista,
            });
            if (renomear.length) await catalogoDb.batch(renomear);
          }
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
              codigoUnico: codigoDaFaixa,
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

      // Histórico dos charts no D1 (semanas, pico, posição anterior, Hall
      // of Fame) segue a música pro nome novo — senão ela voltaria como
      // estreia na semana seguinte.
      const db = renomearPorNome ? getCatalogoDb() : null;
      if (db) {
        try {
          if ((await renomearMusicaNosChartsD1(db, titulosAntigos, tituloMusicaComArtista)) > 0) {
            const { limparCacheCharts } = await import("./chartsController");
            limparCacheCharts();
          }
        } catch (errCharts) {
          console.warn("[updateReleaseController] Aviso ao renomear no histórico dos charts:", errCharts);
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
      // BUG REAL corrigido aqui (12/2026): gravava o título SEM o "Artista - "
      // (o dedupe lá em cima tira) e nunca recolocava — depois de uma edição o
      // clipe virava "sem artista" e sumia da lista de edição. Mesma correção
      // já feita em música e álbum: o artista vem do que está gravado.
      // Foi essa gravação que quebrou o clipe "thorns" (Clara Kant, editado em
      // 18/12/2026, três dias antes desta correção existir): por isso lê junto a coluna
      // P ("Nome original nos charts") e passa como terceira fonte de artista — assim
      // nem linha já quebrada nem falha de leitura de B regravam o título pelado.
      const linhaAtual = (
        await googleSheetsService.principal.readValues(sheetName, `B${rowIndex}:P${rowIndex}`).catch(() => [])
      )[0] as string[] | undefined;
      const atual = linhaAtual?.[0];
      const nomeNosCharts = linhaAtual?.[14]; // P — B é o índice 0 deste intervalo
      await googleSheetsService.principal.updateValues(sheetName, `B${rowIndex}`, [
        [
          tituloDeVideoComArtista(
            String(tituloRaw),
            atual || "",
            String(artista || ""),
            nomeNosCharts || "",
          ),
        ],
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
