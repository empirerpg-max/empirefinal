import { erroDeLinha, identidadeDaMusica, respostaLinhaErrada } from "../services/linhaCerta";
import { ehPerformanceEmFotos, erroDaPerformanceEmFotos } from "../../../src/lib/lancamento/performanceFotos";
import { registrarLancamentoNoRegistro } from "../services/registroDeLancamento";
import {
  googleSheetsService,
  normalizeComparison,
  normalizeText,
  type GoogleSheetRow,
} from "../services/googleSheetsService";
import { withWriteLock } from "../services/writeLockService";
import { codigoDaFormulaParaLinha } from "../services/codigoUnicoEdicaoCharts";
import { DRIVE_FOLDERS, uploadFileToDrive } from "../services/googleDriveService";
import { somarPrestigio } from "../services/prestigioService";
import { erroVideoDoDrive, marcarVideoclipeNaPontos, resolverLinhaEdicaoCharts } from "../services/vinculoVideo";
import { registrarLogSistema } from "../services/logSistemaService";
import { getOwnerIdForArtist } from "./artistasController";
import { upsertMidiaD1 } from "../services/catalogoDbService";
import { mesclarTracklist, parsearTracklist, planejarReordenacao } from "./albumTracklist";
import {
  resumoDasFaixas,
  motivoIncompleta,
  faixaEstaCompleta,
  type FaixaGravada,
} from "./faixasDoAlbumIntegridade";
import {
  getCatalogoDb,
  buildMusicaUpsertStatement,
  type MusicaUpsert,
} from "../services/musicasDbService";

// Espelho best-effort pra tabela D1 dedicada `musicas` (ver
// musicasDbService.ts) — ADITIVO ao upsertMidiaD1 (tabela `midia` antiga,
// que continua intacta): essa é a 2ª escrita, non-blocking, que alimenta a
// leitura do Catálogo/Fórum vindo do D1 (ver empirePlayController.ts). Nunca
// lança — qualquer erro (binding indisponível, SQL, rede) é só logado.
function upsertMusicaD1(m: MusicaUpsert): void {
  const db = getCatalogoDb();
  if (!db) return;
  buildMusicaUpsertStatement(db, m)
    .run()
    .catch((err: unknown) =>
      console.warn("[gestaoController] Falha ao gravar em `musicas` D1 (ignorado):", err),
    );
}

// BUG REAL de produção (2026-10-27): um admin colou, no campo de link
// manual ("Drive ou YouTube"), o link de COMPARTILHAMENTO DA PASTA do
// Drive (drive.google.com/drive/folders/...) em vez do link do ARQUIVO —
// fácil de confundir ao copiar do próprio Drive. Isso nunca é reproduzível
// como vídeo/áudio (é uma página de listagem, não um stream), mas era
// salvo sem nenhuma validação: o upload "dava certo" e só quebrava depois,
// na hora de tocar — exigindo reenviar tudo de novo e deixando uma linha
// duplicada pra trás. Barra ANTES de gravar, com uma mensagem que diz
// exatamente o que fazer (abrir o arquivo em si e copiar o link dele).
function erroSeLinkDePastaDrive(url: string, campo: string): string | null {
  if (!url) return null;
  if (/drive\.google\.com\/drive\/(u\/\d+\/)?folders\//i.test(url)) {
    return `${campo}: esse é um link de PASTA do Drive, não de um arquivo — abra o arquivo dentro da pasta e copie o link dele (ou use o botão de upload em vez de colar o link).`;
  }
  return null;
}

function parseDataBRParaIso(dataBR: string): string | null {
  const m = dataBR.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

// Relê a linha INTEIRA de Musicas (A:AE) e espelha pro D1 — usado por
// qualquer endpoint que grava um campo isolado direto no Sheets (letra,
// letra sincronizada) sem passar pelos fluxos de criação/publicação que já
// espelham sozinhos. BUG REAL corrigido aqui (reportado em produção,
// 2026-10): updateFaixaLetraController/updateFaixaLetraSincronizadaController
// só escreviam no Sheets — o D1 (fonte real do Fórum desde o pivot) nunca
// recebia a letra/sincronização, então sumia pro jogador mesmo gravada com
// sucesso. Best-effort pros chamadores que já existiam (nunca lança) — mas
// agora DEVOLVE se conseguiu de verdade ou não (true/false), pra quem
// precisa ter certeza que Sheets e D1 ficaram sincronizados (ver
// marcarPendenteController) poder checar e reportar falha de verdade em
// vez de assumir sucesso silenciosamente. BUG REAL #2 encontrado em
// produção em 2026-10-26 (álbum "Hayley Wonderwall - Overhated"): uma
// leitura de range estreito (só essa linha) logo em seguida de um
// updateValuesBatch na mesma linha podia voltar sem o código único —
// por isso agora tenta de novo uma vez com um pequeno atraso antes de
// desistir, mesmo padrão já usado em lerCodigoUnicoGerado.
export async function mirrorMusicaRowParaD1(rowIndex: number): Promise<boolean> {
  const db = getCatalogoDb();
  if (!db) return false;
  try {
    let row = (await googleSheetsService.principal.readValuesFresh("Musicas", `A${rowIndex}:AE${rowIndex}`))[0];
    let codigoUnico = normalizeText(row?.[25]);
    if ((!row || !codigoUnico)) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      row = (await googleSheetsService.principal.readValuesFresh("Musicas", `A${rowIndex}:AE${rowIndex}`))[0];
      codigoUnico = normalizeText(row?.[25]);
    }
    // Sem código único (linha ainda sem nenhum lançamento, ou a leitura
    // estreita realmente não achou nada mesmo depois do retry) não tem PK
    // pra upsert — não é erro, só não tem o que espelhar ainda.
    if (!row || !codigoUnico) return false;
    const dataLancamento = normalizeText(row[0]);
    await buildMusicaUpsertStatement(db, {
      codigoUnico,
      idTopico: normalizeText(row[1]) || null,
      titulo: normalizeText(row[7]) || "",
      artista: normalizeText(row[13]) || "",
      artista2: normalizeText(row[14]) || null,
      artista3: normalizeText(row[15]) || null,
      artista4: normalizeText(row[16]) || null,
      artista5: normalizeText(row[17]) || null,
      artista6: normalizeText(row[18]) || null,
      album: normalizeText(row[10]) || null,
      capaUrl: normalizeText(row[3]) || null,
      audioUrl: normalizeText(row[2]) || null,
      letra: normalizeText(row[4]) || null,
      letraSincronizada: normalizeText(row[30]) || null,
      genero: normalizeText(row[19]) || null,
      tipoSingle: normalizeText(row[8]) || null,
      tipoMusica: normalizeText(row[9]) || null,
      dataLancamento: dataLancamento || null,
      dataLancamentoIso: dataLancamento ? parseDataBRParaIso(dataLancamento) : null,
      ordem: row[20] ? Number(row[20]) || null : null,
      comentariosPara: normalizeText(row[5]) || null,
      pendente: normalizeComparison(normalizeText(row[23])) === "sim",
    }).run();
    return true;
  } catch (err) {
    console.warn("[mirrorMusicaRowParaD1] Falha ao espelhar linha pro D1 (ignorado):", err);
    return false;
  }
}

// Coluna H de Musicas sempre guarda "Artista - Título" junto — se algum
// texto de entrada já vier com esse prefixo (autopreenchimento, busca de
// faixa existente, o jogador digitando o artista de novo), colapsa
// repetições consecutivas de volta pra uma única vez em vez de empilhar o
// prefixo a cada gravação ("Artista - Artista - Música").
export function dedupeArtistPrefix(texto: string, artista: string): string {
  if (!artista) return texto;
  const prefixLen = artista.length + 3; // "Artista - "
  const prefixLower = `${artista.toLowerCase()} - `;
  let t = texto;
  // Precisa remover TODA repetição do prefixo, inclusive quando só aparece
  // uma vez (o caso mais comum: título já vem como "Artista - Música" e vai
  // ser prefixado de novo por quem chama). A versão antiga só entrava no
  // loop se o prefixo aparecesse duas vezes seguidas — com uma única
  // ocorrência ela não tirava nada, e o prefixo era duplicado por cima
  // ("Artista - Artista - Música").
  while (t.toLowerCase().startsWith(prefixLower)) {
    t = t.slice(prefixLen);
  }
  return t;
}

// Gera o próximo "Código único" (padrão EMPALBM001 pra álbum, EMP001 pra
// música) — acha a coluna "Código único" pelo cabeçalho (não por letra
// fixa, porque cada aba tem ela numa posição diferente), pega o maior
// número já usado com esse prefixo e devolve o próximo, com o mesmo
// zero-padding. Nunca reaproveita número: mesmo que uma linha seja
// apagada, o próximo código continua a partir do maior já visto.
async function gerarProximoCodigoUnico(
  sheetName: string,
  prefixo: string,
  digitos: number,
): Promise<string> {
  // Leitura que falha LANÇA (antes virava [] e gerava o código nº 1, que já
  // existe — código duplicado). Só uma aba realmente vazia começa do 1.
  const rows = await googleSheetsService.edicaoCharts.readValuesFresh(sheetName, "A1:BZ5000");
  if (!rows || rows.length < 1) return `${prefixo}${"1".padStart(digitos, "0")}`;
  const headers = rows[0].map((h) => normalizeComparison(h));
  const col = headers.findIndex((h) => h.startsWith("codigo unico"));
  let maior = 0;
  if (col >= 0) {
    const re = new RegExp(`^${prefixo}(\\d+)$`, "i");
    for (let i = 1; i < rows.length; i++) {
      const val = (rows[i][col] || "").trim();
      const m = val.match(re);
      if (m) maior = Math.max(maior, parseInt(m[1], 10));
    }
  }
  return `${prefixo}${String(maior + 1).padStart(digitos, "0")}`;
}

// Registra a música lançada em "EDIÇÃO CHARTS" (edicaoCharts) — a aba real
// de cálculo semanal dos charts, confirmada com o usuário. Só escreve A-Q;
// nunca toca na coluna G ("não mexer") nem em nada depois de Q — a coluna
// "Código único" (lá longe, na BD) tem uma ARRAYFORMULA própria na planilha
// que já preenche sozinha ("=ARRAYFORMULA(IF(B2:B=\"\";\"\";\"EMP\"&TEXT(ROW(B2:B)-1;\"000\")))")
// assim que a coluna B (título) é preenchida — escrever nela por cima
// quebraria a fórmula.
export async function registrarNaEdicaoCharts(params: {
  dataFormatada: string;
  fullTitle: string; // "Artista - Título"
  tipoSingle: string;
  tipoMusica: string;
  album?: string;
  artistaPrincipal: string;
  participantes?: string[]; // até 5 (ARTISTA 2-6)
  albunsExtras?: string[]; // até 4 (ALBUM 2-5) — música em mais de um álbum
  // Só pra álbum retroativo: WEEKS (F) começa já no número de semanas do
  // álbum (calcularSemanasRetroativas) em vez de "1" — sem isso a faixa
  // aparecia "estreando" enquanto o álbum já mostrava várias semanas de
  // chart. Lançamento normal nunca passa isso, continua sempre "1".
  weeksOverride?: string;
  // Lançamento avulso (createSongController): se uma tentativa anterior
  // dessa MESMA música já gravou a linha mas ficou sem Código único (BD
  // vazio), reaproveita essa linha em vez de criar outra — senão cada
  // reenvio do jogador vira uma música duplicada nos charts.
  reaproveitarOrfa?: boolean;
}): Promise<number | null> {
  const participantesLimpos = (params.participantes || []).filter(Boolean).slice(0, 5);
  const albunsExtrasLimpos = (params.albunsExtras || []).filter(Boolean).slice(0, 4);
  // Trava de concorrência (ver writeLockService.ts, "bug da Rayna") — sem
  // isso, duas faixas registradas quase ao mesmo tempo (ex: lançamento
  // normal + migração de álbuns legados rodando junto) podiam calcular a
  // MESMA "próxima linha livre" e colidir.
  return withWriteLock("gestao:edicao-charts", () => registrarNaEdicaoChartsSemTrava(params));
}

async function registrarNaEdicaoChartsSemTrava(params: {
  dataFormatada: string;
  fullTitle: string;
  tipoSingle: string;
  tipoMusica: string;
  album?: string;
  artistaPrincipal: string;
  participantes?: string[];
  albunsExtras?: string[];
  weeksOverride?: string;
  reaproveitarOrfa?: boolean;
}): Promise<number | null> {
  const participantesLimpos = (params.participantes || []).filter(Boolean).slice(0, 5);
  const albunsExtrasLimpos = (params.albunsExtras || []).filter(Boolean).slice(0, 4);
  try {
    // NÃO usa appendRow/:append aqui — mesmo com faixa explícita (A:Q),
    // confirmado ao vivo que o Sheets continua achando a "próxima linha
    // livre" olhando a linha mais alta ocupada em QUALQUER coluna da
    // planilha inteira, não só nas colunas pedidas. Como as colunas de
    // cálculo semanal (streams/vendas, bem à direita) têm fórmula
    // preenchida em milhares de linhas, isso sempre jogava a música pra
    // longe da faixa de dados real (ex: linha 3254 quando a última música
    // de verdade estava na 655) — fora do alcance de qualquer
    // fórmula/cálculo de chart limitado a um intervalo de linhas comum.
    // Em vez disso, acha a última linha com título de verdade na coluna B
    // e escreve direto na linha seguinte via updateValues — mesmo padrão
    // já usado (e confirmado funcionando) pra corrigir REGISTRO.
    // Com reaproveitarOrfa, lê até BD (col. 55, Código único) pra achar
    // uma linha da mesma música que ficou sem código.
    const rows = await googleSheetsService.edicaoCharts.readValuesFresh(
      "EDIÇÃO CHARTS",
      params.reaproveitarOrfa ? "A2:BD20000" : "A2:B20000",
    );
    let ultimaLinhaComTitulo = 1; // linha 1 = cabeçalho
    let linhaOrfa = -1;
    const tituloNorm = normalizeComparison(params.fullTitle);
    for (let i = 0; i < rows.length; i++) {
      const titulo = (rows[i]?.[1] || "").trim();
      if (!titulo) continue;
      ultimaLinhaComTitulo = i + 2;
      if (
        params.reaproveitarOrfa &&
        !(rows[i]?.[55] || "").trim() &&
        normalizeComparison(titulo) === tituloNorm
      ) {
        linhaOrfa = i + 2;
      }
    }
    const linhaAlvo = linhaOrfa > 0 ? linhaOrfa : ultimaLinhaComTitulo + 1;

    // updateValues NÃO lança quando as 3 tentativas falham — devolve false.
    // Antes isso era ignorado e a função devolvia a linha como se tivesse
    // gravado (a música "sumia" sem ninguém saber).
    const gravou = await googleSheetsService.edicaoCharts.updateValues(
      "EDIÇÃO CHARTS",
      `A${linhaAlvo}:Q${linhaAlvo}`,
      [
        [
          params.dataFormatada, // A - Data de lançamento
          params.fullTitle, // B - Nome (Artista - Título)
          params.tipoSingle || "", // C - TIPO DE SINGLE
          params.tipoMusica || "", // D - TIPO DE MÚSICA
          params.album || "", // E - ALBUM
          params.weeksOverride || "1", // F - WEEKS
          "", // G - não mexer
          params.artistaPrincipal, // H - ACT PRINCIPAL
          participantesLimpos[0] || "", // I - ARTISTA 2
          participantesLimpos[1] || "", // J - ARTISTA 3
          participantesLimpos[2] || "", // K - ARTISTA 4
          participantesLimpos[3] || "", // L - ARTISTA 5
          participantesLimpos[4] || "", // M - ARTISTA 6
          albunsExtrasLimpos[0] || "", // N - ALBUM 2
          albunsExtrasLimpos[1] || "", // O - ALBUM 3
          albunsExtrasLimpos[2] || "", // P - ALBUM 4
          albunsExtrasLimpos[3] || "", // Q - ALBUM 5
        ],
      ],
    );
    if (!gravou) {
      console.warn(`[registrarNaEdicaoCharts] Gravação em EDIÇÃO CHARTS!A${linhaAlvo} falhou ("${params.fullTitle}").`);
      return null;
    }
    return linhaAlvo;
  } catch (err) {
    console.warn("[registrarNaEdicaoCharts] Erro ao gravar em EDIÇÃO CHARTS:", err);
    return null;
  }
}

// Lê de volta o "Código único" gerado por ARRAYFORMULA (EDIÇÃO CHARTS,
// coluna BD) logo após o appendRow que disparou a fórmula — o Sheets
// normalmente já recalcula na mesma escrita, mas por segurança tenta de
// novo uma vez com um pequeno atraso antes de desistir (nunca bloqueia o
// fluxo principal: se não achar, quem chama só deixa o código em branco).
export async function lerCodigoUnicoGerado(rowIndex: number): Promise<string> {
  for (let tentativa = 1; tentativa <= 2; tentativa++) {
    try {
      const rows = await googleSheetsService.edicaoCharts.readValuesFresh(
        "EDIÇÃO CHARTS",
        `BD${rowIndex}:BD${rowIndex}`,
      );
      const codigo = (rows?.[0]?.[0] || "").trim();
      if (codigo) return codigo;
    } catch (err) {
      console.warn("[lerCodigoUnicoGerado] Erro ao ler código único:", err);
    }
    if (tentativa === 1) await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return "";
}

// Código único da linha de EDIÇÃO CHARTS: o que a fórmula de BD gerou ou,
// se BD ainda está vazio (caso Sparks — a fórmula não calculou a linha), o
// código que ela dá pra essa linha ("EMP" & linha-1). NUNCA escreve em BD:
// o app só escreve até Q nessa aba (ver codigoUnicoEdicaoCharts.ts).
export async function garantirCodigoUnicoNaEdicaoCharts(rowIndex: number): Promise<string> {
  const gerado = await lerCodigoUnicoGerado(rowIndex);
  if (gerado) return gerado;
  const codigo = codigoDaFormulaParaLinha(rowIndex);
  console.warn(
    `[garantirCodigoUnico] EDIÇÃO CHARTS!BD${rowIndex} vazio (fórmula não calculou a linha) — usando ${codigo}.`,
  );
  return codigo;
}

const INFOS_MUSICAS_SHEET = "INFOS MÚSICAS";

// INFOS MÚSICAS (planilha registrosCharts) é a aba de onde os CHARTS puxam
// a capa de cada música (via fórmula própria da planilha) — totalmente
// desconectada de "Musicas!D" (nosso catálogo) até agora. Cria a linha já
// na criação da música, pra ela nascer pronta pro chart puxar uma capa:
// D "IMAGEM" (capa oficial) e G "Link da Capa" (efetiva) começam iguais à
// capa escolhida pelo artista — o ADM pode sobrescrever D à mão quando
// quiser. F ("nova capa solicitada") fica em branco, reservada pro fluxo
// de troca de capa (ver propagarCapaParaInfosMusicas em editController.ts).
export async function registrarInfosMusicas(params: {
  fullTitle: string; // "Artista - Título"
  capaUrl: string;
  genero?: string;
}): Promise<void> {
  if (!params.capaUrl) return;
  try {
    // Reenvio de lançamento que falhou: a linha já pode ter sido criada.
    const existentes = await googleSheetsService.registrosCharts
      .readValues(INFOS_MUSICAS_SHEET, "A:A")
      .catch(() => [] as string[][]);
    const alvo = normalizeComparison(params.fullTitle);
    if (existentes.some((r, i) => i > 0 && normalizeComparison(r?.[0] || "") === alvo)) return;
    await googleSheetsService.registrosCharts.appendRow(INFOS_MUSICAS_SHEET, [
      params.fullTitle, // A - MÚSICA
      "", // B
      "SIM", // C - CAPA TEM LINK PUBLICADO PELA ADM?
      params.capaUrl, // D - IMAGEM
      "", // E
      "", // F - Caso deseje uma nova capa...
      params.capaUrl, // G - Link da Capa
      params.genero || "", // H - GÊNERO DA MÚSICA
      "", // I
      "", // J
      "", // K - Código único (não mexer — formula/curadoria própria)
    ]);
  } catch (err) {
    console.warn("[registrarInfosMusicas] Erro ao gravar em INFOS MÚSICAS:", err);
  }
}

export interface CreateSongPayload {
  opcaoChart: string; // "a) Registrar essa música em chart" | "b) Substituir música no chart" | "c) Os comentários desse tópico devem valer para uma música já lançada"
  tituloMusica: string;
  nomeMusica: string;
  artistaPrincipal: string;
  participantes?: string[]; // Artistas 2 a 6
  tipoSingle: string;
  tipoMusica: string;
  capaUrl: string;
  mediaUrl?: string;
  letra?: string;
  nomeJogador: string;
  jogadorId?: string;
  pendente?: string; // "Sim" | "Não"
  // "Artista - Título" da música existente referenciada, obrigatório quando
  // opcaoChart é (b) substituir ou (c) vincular comentários.
  musicaReferencia?: string;
  // "Material Antigo" (Gestão): data real de lançamento (formato
  // "YYYY-MM-DD", de um <input type="date">) — usada no lugar de hoje pra
  // Data de lançamento e pro NÚMERO DE SEMANAS já "correndo" no chart em
  // vez de estrear na semana 1, mesma lógica do álbum retroativo (ver
  // calcularSemanasRetroativas).
  dataLancamento?: string;
}

export interface CreateVideoPayload {
  tituloVideo: string;
  artistaResponsavel: string;
  // Tag do vídeo (coluna "Tipo de vídeo" da aba Music Videos) — Live, Video,
  // Dance Video, Behind the Scenes, Lyric Video, Visualizer, Performance,
  // Trailer etc. "categoriaVideo" é o nome antigo do mesmo campo, mantido
  // por compatibilidade com o formulário existente.
  tipoVideo?: string;
  categoriaVideo?: string;
  participantes?: string[];
  capaUrl: string;
  mediaUrl?: string;
  // Música(s) vinculada(s) — sempre obrigatório pelo menos uma, pra nunca
  // mais cair no caso WISDOM/CURSED BLESSED (vídeo cadastrado sem vínculo
  // nenhum com a música, código único e caixinha de PONTOS ficando soltos).
  // "Music Video" só aceita 1 (é o clipe oficial de uma música só); outros
  // tipos (Live, Behind the Scenes etc) aceitam até 3, já que podem cobrir
  // mais de uma faixa. Mantém `musicaVinculada` (string única) por
  // compatibilidade com chamadores antigos — o controller aceita qualquer
  // um dos dois.
  musicaVinculada?: string;
  musicasVinculadas?: string[];
  nomeJogador: string;
  // "Performance em fotos" (Fórum › Vídeos): o texto do lançamento (coluna I,
  // Descrição) e as URLs das fotos no Drive, na ordem da galeria (coluna V,
  // em JSON). Vídeo comum não manda nenhum dos dois — a Descrição dele
  // continua vazia, como sempre foi.
  descricao?: string;
  fotos?: string[];
  // "Material Antigo" (Gestão): data real de lançamento (formato
  // "YYYY-MM-DD", de um <input type="date">) — usada no lugar de hoje pra
  // Data do envio (coluna J de Music Videos) e pra data que marca o
  // videoclipe na aba Pontos, quando "Music Video".
  dataLancamento?: string;
}

export interface TrackItemPayload {
  num: number;
  inedita: boolean;
  // Faixa existente: "Artista - Título" selecionado na busca da aba Pontos
  // (charts). Faixa inédita: título digitado pelo jogador.
  titulo: string;
  tipoSingle?: string;
  tipoMusica?: string;
  participantes?: string[]; // Artistas 2 a 6 — só se aplica a faixas inéditas
  mediaUrl?: string; // link do Drive/YouTube — só se aplica a faixas inéditas
  letra?: string; // só se aplica a faixas inéditas
  // Só pra faixas inéditas: se true, a faixa vira tópico próprio no fórum
  // (Pendente? = "Não"); se false, fica invisível até o jogador decidir
  // abrir (Pendente? = "Sim").
  abrirTopico?: boolean;
  // Número do disco dentro do álbum (1, 2, 3...) — só relevante pra álbum
  // "Deluxe"/"Edição Especial" multi-disco; ausente/undefined/0 = disco 1.
  // Resolve o bug da ordem global: a faixa pode pertencer a mais de um
  // álbum, então a posição não pode mais viver só em Musicas!U (coluna
  // "Ordem", única por MÚSICA) — cada álbum guarda sua própria
  // disco+ordem por faixa em Albuns!M, ver construirTracklistEntries /
  // lerTracklistAlbum abaixo.
  disco?: number;
}

export interface CreateAlbumPayload {
  tituloAlbum: string;
  artistaAlbum: string;
  tipoAlbum?: string; // "EP" | "Álbum" | "Deluxe" | "Edição Especial"
  capaUrl: string;
  encartesUrls?: string[];
  nomeJogador: string;
  jogadorId?: string;
  faixas: TrackItemPayload[];
  // Álbum retroativo ("Postar álbum retroativo" em Gestão, substitui o
  // antigo cadastro de "álbum legado"): dataLancamento é a data real de
  // lançamento (formato "YYYY-MM-DD", de um <input type="date">), usada no
  // lugar de hoje pra Data de lançamento e pro NÚMERO DE SEMANAS já
  // "correndo" no chart em vez de estrear na semana 1 — ver
  // calcularSemanasRetroativas. Toda faixa entra pendente (nunca abre
  // tópico próprio na hora), mesmo que o payload mande abrirTopico=true.
  dataLancamento?: string;
}

// Tracklist de um álbum (disco + ordem por faixa), guardada como JSON em
// Albuns!M — campo ÚNICO por ÁLBUM (ao contrário de Musicas!U, que é único
// por MÚSICA e quebra quando a mesma faixa pertence a mais de um álbum).
export interface TracklistEntry {
  titulo: string; // sempre "Artista - Título", mesmo formato de Musicas!H
  disco: number; // 1, 2, 3... (multi-disco só em Deluxe/Edição Especial)
  ordem: number; // posição dentro do disco, recomeça em 1 a cada disco
}

// Resolve o título final de cada faixa (mesma regra de songTitle em
// processarFaixasDoAlbum) e monta as entradas de tracklist a partir do
// payload recebido do front — reutilizado por publicarAlbum e
// completarAlbumExistente, pra nunca duplicar essa lógica de título.
export function construirTracklistEntries(
  faixas: TrackItemPayload[],
  artistaAlbum: string,
): TracklistEntry[] {
  return faixas.map((f) => {
    const semPrefixoDuplicado = dedupeArtistPrefix(f.titulo, artistaAlbum);
    const titulo = semPrefixoDuplicado.includes(" - ")
      ? semPrefixoDuplicado
      : `${artistaAlbum} - ${semPrefixoDuplicado}`;
    return {
      titulo,
      disco: f.disco && f.disco > 0 ? f.disco : 1,
      ordem: f.num,
    };
  });
}

// Lê a tracklist já gravada em Albuns!M (coluna M = índice 12 na linha
// crua lida via readValues) — retorna [] se a coluna estiver vazia/corrupta
// (álbum antigo lançado antes desta mudança), pra quem chamar cair de
// volta no fallback (Musicas!U global, disco sempre 1).
export function lerTracklistAlbum(albumRow: GoogleSheetRow | undefined | null): TracklistEntry[] {
  return parsearTracklist(albumRow?.[12]);
}

// Semanas já "passadas" no chart pra um álbum lançado retroativamente —
// diferença em semanas cheias entre a data registrada e hoje, sempre pelo
// menos 1 (mesmo texto que um álbum lançado hoje já recebe). Não existe
// cron/job que incrementa essa coluna automaticamente no app (é ajustada
// manualmente/pela planilha) — isso só faz o álbum ENTRAR já na semana
// correta, não simula o histórico de semanas anteriores.
export function calcularSemanasRetroativas(dataLancamento: string): number {
  const [ano, mes, dia] = dataLancamento.split("-").map(Number);
  if (!ano || !mes || !dia) return 1;
  const data = new Date(ano, mes - 1, dia);
  if (Number.isNaN(data.getTime())) return 1;
  const hoje = new Date();
  const diffMs = hoje.setHours(0, 0, 0, 0) - data.setHours(0, 0, 0, 0);
  const semanas = Math.floor(diffMs / (7 * 24 * 60 * 60 * 1000)) + 1;
  return Math.max(1, semanas);
}

// "YYYY-MM-DD" (valor nativo de <input type="date">) -> "DD/MM/AAAA", mesmo
// formato que new Date().toLocaleDateString("pt-BR") já produz pra
// lançamento feito hoje — usado por "Material Antigo" (música/vídeo) pra
// gravar a Data de lançamento real escolhida em vez da data de hoje.
function formatarDataBR(dataIso: string): string {
  const [ano, mes, dia] = dataIso.split("-");
  if (!ano || !mes || !dia) return "";
  return `${dia}/${mes}/${ano}`;
}

export type UploadFolderType =
  | "musica"
  | "musicaAudio"
  | "album"
  | "video"
  | "musicVideo"
  | "socialPosts"
  | "socialStories"
  | "socialAvatars"
  | "socialNews"
  | "playerAvatars"
  | "artistPhotos"
  | "playlistTracks"
  | "tvChatGifs"
  | "turnes"
  | "redCarpet"
  | "acervo"
  | "materiaisMusica"
  | "materiaisAlbum"
  | "performanceAward";

export interface UploadPayload {
  fileName: string;
  mimeType: string;
  base64Data: string;
  folderType: UploadFolderType;
}

// Controller para Criar / Registrar Música
export async function createSongController(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as CreateSongPayload;

    const {
      opcaoChart,
      tituloMusica,
      nomeMusica,
      artistaPrincipal,
      participantes = [],
      tipoSingle,
      tipoMusica,
      capaUrl,
      mediaUrl = "",
      letra = "",
      nomeJogador,
      jogadorId = "",
      pendente = "Não",
      musicaReferencia = "",
      dataLancamento = "",
    } = body;

    if (!tituloMusica || !artistaPrincipal || !nomeJogador) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Campos obrigatórios ausentes: tituloMusica, artistaPrincipal, nomeJogador.",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }
    const erroLinkPasta = erroSeLinkDePastaDrive(mediaUrl, "Áudio") || erroSeLinkDePastaDrive(capaUrl, "Capa");
    if (erroLinkPasta) {
      return new Response(JSON.stringify({ success: false, error: erroLinkPasta }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const nowStr = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
    // "Material Antigo": usa a data real escolhida em vez de hoje, e as
    // semanas de chart já "correndo" (calcularSemanasRetroativas) em vez de
    // estrear na semana 1 — mesma lógica do álbum retroativo.
    const dataFormatada = dataLancamento
      ? formatarDataBR(dataLancamento) || new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })
      : new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
    const weeksOverrideMusica = dataLancamento ? String(calcularSemanasRetroativas(dataLancamento)) : undefined;
    // "Material Antigo": toda música entra pendente, mesmo que o front tenha
    // mandado pendente="Não" — mesma decisão já tomada pro álbum retroativo
    // (ver publicarAlbum): relançar (abrir tópico próprio) é uma ação
    // separada, feita depois via publicarFaixaPendente.
    const pendenteFinal = dataLancamento ? "Sim" : pendente;
    const participantesLimpos = participantes.filter(Boolean);
    // Rede de segurança contra "Artista - Artista - Nome" — ver
    // dedupeArtistPrefix no topo do arquivo.
    const tituloSemPrefixoDuplicado = dedupeArtistPrefix(tituloMusica, artistaPrincipal);
    const fullTitle = tituloSemPrefixoDuplicado.includes(" - ")
      ? tituloSemPrefixoDuplicado
      : `${artistaPrincipal} - ${dedupeArtistPrefix(nomeMusica || tituloSemPrefixoDuplicado, artistaPrincipal)}`;

    // ID único do tópico gerado para essa música — usado tanto como chave do
    // registro em Musicas (Coluna B) quanto como "Comentários para" (Coluna F).
    // Reenvio de um lançamento que falhou no meio (linha em Musicas sem
    // Código único — caso Sparks, "Alone" gravada 2x): reaproveita a linha
    // e o tópico da tentativa anterior em vez de criar uma duplicata.
    const orfa = await acharMusicaOrfaDoLancamento(fullTitle, jogadorId).catch(() => null);
    const topicId = orfa?.topicId || `musica_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    // 1. Gravar em Musicas na planilha principal — mapeamento exato do
    // cabeçalho oficial (Data, ID do tópico, ID do arquivo, Capa, Letra,
    // Comentários para, ID do Criador, Nome, TIPO DE SINGLE, TIPO DE MÚSICA,
    // ALBUM, WEEKS, WEEKS VIDEO, ACT PRINCIPAL, ARTISTA 2-6, GÊNERO, Ordem,
    // Metacritic por jogador, Média Metacritic, Pendente?, Referência
    // (Substituição/Vínculo) — só preenchida quando opcaoChart é (b) ou (c)).
    // BUG REAL encontrado (TED, "nostalgic traveller", EMP945, 2026-10-17):
    // esse appendRow lançou e caía no catch abaixo, que só logava um warn e
    // seguia o fluxo normalmente — EDIÇÃO CHARTS, REGISTRO DE MÚSICA, INFOS
    // MÚSICAS e o espelho em D1 (que não depende dessa linha) continuavam
    // sendo gravados incondicionalmente. Resultado: a música "existia" nos
    // charts e no D1, mas nunca teve linha em Musicas — e é essa linha que
    // tanto a tela inicial ("Lançamentos Recentes", cruza por Código único
    // lendo Musicas da planilha) quanto o tópico do Fórum (ainda lido direto
    // da planilha, nunca migrado pro D1) precisam pra achar a música. Sem
    // ela, o tópico não é encontrado (404) — por isso o comentário de um
    // jogador também parecia ter desaparecido, quando na verdade a página
    // inteira nunca carregava. Agora, se essa escrita falhar, aborta a
    // música inteira em vez de deixar um registro "pela metade" espalhado
    // por 4 abas diferentes sem ninguém notar.
    let musicaRowIndexNova: number | null = null;
    try {
      const linhaMusicas: GoogleSheetRow = [
        dataFormatada, // A - Data de lançamento
        topicId, // B - ID do tópico
        mediaUrl || "", // C - ID do arquivo (link do Drive ou YouTube)
        capaUrl || "", // D - Capa da música
        letra || "", // E - Letra
        topicId, // F - Comentários para (referente ao tópico)
        jogadorId || "", // G - ID do Criador
        fullTitle, // H - Nome da música
        tipoSingle || "LEAD SINGLE", // I - TIPO DE SINGLE
        tipoMusica || "SOLO", // J - TIPO DE MÚSICA
        "", // K - ALBUM
        "", // L - WEEKS
        "", // M - WEEKS VIDEO
        artistaPrincipal, // N - ACT PRINCIPAL
        participantesLimpos[0] || "", // O - ARTISTA 2
        participantesLimpos[1] || "", // P - ARTISTA 3
        participantesLimpos[2] || "", // Q - ARTISTA 4
        participantesLimpos[3] || "", // R - ARTISTA 5
        participantesLimpos[4] || "", // S - ARTISTA 6
        "", // T - GÊNERO
        "", // U - Ordem
        "", // V - Metacritic por jogador
        "", // W - Média Metacritic
        pendenteFinal, // X - Pendente?
        musicaReferencia || "", // Y - Referência (Substituição/Vínculo)
      ];
      musicaRowIndexNova = orfa
        ? await regravarLinhaMusicas(orfa.rowIndex, linhaMusicas)
        : await appendRowMusicasSeguro(linhaMusicas);
      // Espelha pro D1 em tempo real — combinado: toda escrita nova vai pros
      // dois lugares, não só no backfill/migração em lote.
      upsertMidiaD1({
        id: topicId,
        tipo: "musica",
        titulo: fullTitle,
        artista: artistaPrincipal,
        featArtistas: participantesLimpos.length ? participantesLimpos : undefined,
        audioUrl: mediaUrl || null,
        capaUrl: capaUrl || null,
        letra: letra || null,
        dataLancamento: dataFormatada,
        idCriador: jogadorId || null,
        comentariosPara: topicId,
        pendente: pendenteFinal === "Sim",
      }).catch(() => {});
    } catch (err) {
      console.warn("[createSongController] Erro ao gravar em Musicas (Principal):", err);
      return new Response(
        JSON.stringify({
          success: false,
          error:
            "Falha ao gravar a música na planilha. Nada foi registrado nos charts — tente lançar de novo.",
        }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }

    // Opção (c): essa música NÃO é um lançamento próprio nos charts — os
    // comentários dela devem contar pra uma música já lançada. Nesse caso
    // não registra em EDIÇÃO CHARTS/INFOS MÚSICAS (senão contaria em
    // dobro); em vez disso, busca o Código único da música referenciada e
    // copia direto pra Musicas!Z — mesmo padrão já usado por vídeos
    // vinculados (ver createVideoController). É esse código, resolvido de
    // volta pro título em forumController.ts, que faz um comentário nessa
    // música cair no REGISTRO com o nome exato da música referenciada.
    const optionIsC = (opcaoChart || "").trim().startsWith("c)");
    let codigoUnicoGerado = "";
    if (optionIsC && musicaReferencia) {
      try {
        const rows = await googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS");
        const alvo = normalizeComparison(musicaReferencia);
        const linhaReferencia = rows.slice(1).find((r) => normalizeComparison(r[1]) === alvo);
        codigoUnicoGerado = linhaReferencia ? (linhaReferencia[55] || "").trim() : "";
      } catch (err) {
        console.warn(
          "[createSongController] Erro ao buscar Código único da música referenciada:",
          err,
        );
      }
    } else {
      // 1.5 Registrar em "EDIÇÃO CHARTS" (edicaoCharts) — aba real de cálculo
      // semanal dos charts. Antes disso nenhuma música lançada pelo app
      // entrava nessa aba, então nunca ganhava o "Código único" (EMP00X, que
      // é gerado sozinho por uma ARRAYFORMULA na coluna BD assim que a
      // coluna B é preenchida).
      const edicaoChartsRowIndex = await registrarNaEdicaoCharts({
        dataFormatada,
        fullTitle,
        tipoSingle: tipoSingle || "LEAD SINGLE",
        tipoMusica: tipoMusica || "SOLO",
        artistaPrincipal,
        participantes: participantesLimpos,
        weeksOverride: weeksOverrideMusica,
        reaproveitarOrfa: true,
      });
      if (musicaRowIndexNova && edicaoChartsRowIndex) {
        codigoUnicoGerado = await garantirCodigoUnicoNaEdicaoCharts(edicaoChartsRowIndex);
      }
      // Sem Código único a música não aparece publicada nem entra nos
      // charts — antes isso passava em silêncio e o app dizia "publicado com
      // sucesso" (caso Sparks). Agora avisa: o reenvio reaproveita as linhas
      // já gravadas (Musicas e EDIÇÃO CHARTS), sem duplicar nada.
      if (!codigoUnicoGerado) {
        registrarLogSistema({
          categoria: "Falha de escrita",
          oQueAconteceu: `Música "${fullTitle}" (${nomeJogador}) ficou sem Código único — EDIÇÃO CHARTS linha ${edicaoChartsRowIndex ?? "não gravada"}.`,
          onde: "createSongController",
        }).catch(() => {});
        return new Response(
          JSON.stringify({
            success: false,
            error:
              "A música foi salva, mas não conseguiu entrar nos charts agora. Tente publicar de novo em alguns minutos (não vai duplicar). Se continuar, avise a administração.",
          }),
          { status: 500, headers: { "Content-Type": "application/json" } },
        );
      }
      if (pendenteFinal !== "Sim") {
        await registrarInfosMusicas({ fullTitle, capaUrl });
      }
    }
    // Leva o Código único de volta pro catálogo (Musicas!Z) — é essa cópia
    // que permite achar o conteúdo certo do chart a partir de um comentário
    // no fórum sem depender de comparar título como texto (ver
    // registroLogController.ts). Também devolvido na resposta — o front usa
    // pra já poder salvar Shop/Info/Visual (extraMaterialController.ts) na
    // hora da criação, se o jogador ativar algum desses botões no formulário.
    if (musicaRowIndexNova && codigoUnicoGerado) {
      await googleSheetsService.principal
        .updateValues("Musicas", `Z${musicaRowIndexNova}`, [[codigoUnicoGerado]])
        .catch((err) =>
          console.warn("[createSongController] Erro ao copiar Código único pra Musicas!Z:", err),
        );
    }

    // Espelho best-effort pra `musicas` D1 — só agora porque o Código único
    // (PK da tabela nova) só existe a partir daqui (gerado em EDIÇÃO CHARTS,
    // ou copiado da música referenciada na opção c).
    if (codigoUnicoGerado) {
      upsertMusicaD1({
        codigoUnico: codigoUnicoGerado,
        idTopico: topicId,
        titulo: fullTitle,
        artista: artistaPrincipal,
        artista2: participantesLimpos[0] || null,
        artista3: participantesLimpos[1] || null,
        artista4: participantesLimpos[2] || null,
        artista5: participantesLimpos[3] || null,
        artista6: participantesLimpos[4] || null,
        audioUrl: mediaUrl || null,
        capaUrl: capaUrl || null,
        letra: letra || null,
        tipoSingle: tipoSingle || "LEAD SINGLE",
        tipoMusica: tipoMusica || "SOLO",
        dataLancamento: dataFormatada,
        // Faltava — BUG REAL confirmado em produção (EMP945): essa chamada
        // nunca passava dataLancamentoIso, então toda música lançada por
        // aqui ficava com data_lancamento_iso NULL no D1 pra sempre
        // (nenhum outro fluxo re-grava esse campo depois). Qualquer
        // ordenação/filtro por essa coluna simplesmente não via a música.
        dataLancamentoIso: parseDataBRParaIso(dataFormatada),
        idCriador: jogadorId || null,
        comentariosPara: topicId,
        pendente: pendenteFinal === "Sim",
      });
    }

    // 2. Gravar em REGISTRO DE MÚSICA na planilha de Registros — só as
    // colunas definidas no documento oficial (B, C, D, H, I-L, N, P), na
    // primeira linha vazia (verificada pela Coluna B).
    try {
      const registroRows =
        await googleSheetsService.registrosCharts.readValues("REGISTRO DE MÚSICA");
      let targetRow = (registroRows?.length || 0) + 1;
      // Reenvio (linha reaproveitada): regrava a linha da tentativa anterior.
      const linhaJaRegistrada = orfa
        ? (registroRows || []).findIndex(
            (r, i) => i > 0 && normalizeComparison(r[1] || "") === normalizeComparison(fullTitle),
          )
        : -1;
      if (linhaJaRegistrada > 0) {
        targetRow = linhaJaRegistrada + 1;
      } else if (registroRows && registroRows.length > 1) {
        for (let i = 1; i < registroRows.length; i++) {
          if (!(registroRows[i][1] || "").trim()) {
            targetRow = i + 1;
            break;
          }
        }
      } else if (!registroRows || registroRows.length === 0) {
        targetRow = 2;
      }

      // Coluna N espera "Sim"/"Não" — antes ficava em branco quando não era
      // opção b), em vez de gravar "Não" explicitamente.
      const substituir = (opcaoChart || "").trim().startsWith("b)") ? "Sim" : "Não";

      // Cabeçalho real confirmado (linha 1 da aba): "", Título, Tipo de
      // Single, Tipo de Música, ÁLBUM, "", "", ACT PRINCIPAL, ARTISTA 2..6,
      // SUBSTITUIR NOS CHARTS?, Por qual música?, ENVIAR.
      // B, C, D, E, F, G, H, I, J, K, L, M, N, O, P
      // Aba cheia: cria linhas antes (ver registrarNoRegistroDeMusica).
      if (targetRow > (registroRows?.length || 0)) {
        await googleSheetsService.registrosCharts.ensureRowCapacity("REGISTRO DE MÚSICA", targetRow);
      }
      const registrou = await googleSheetsService.registrosCharts.updateValues(
        "REGISTRO DE MÚSICA",
        `B${targetRow}:P${targetRow}`,
        [
          [
            fullTitle, // B - Título
            tipoSingle || "LEAD SINGLE", // C - Tipo de Single
            tipoMusica || "SOLO", // D - Tipo de Música
            "", // E - ÁLBUM (não coletado neste formulário)
            "", // F
            "", // G
            artistaPrincipal, // H - ACT PRINCIPAL
            participantesLimpos[0] || "", // I - Artista 2
            participantesLimpos[1] || "", // J - Artista 3
            participantesLimpos[2] || "", // K - Artista 4
            participantesLimpos[3] || "", // L - Artista 5
            participantesLimpos[4] || "", // M - Artista 6
            substituir, // N - SUBSTITUIR NOS CHARTS?
            musicaReferencia || "", // O - Por qual música?
            "OK", // P - ENVIAR
          ],
        ],
      );
      // updateValues devolve false em vez de lançar — antes a falha sumia calada.
      if (!registrou) {
        throw new Error(`Falha ao gravar "${fullTitle}" em REGISTRO DE MÚSICA (linha ${targetRow}).`);
      }
    } catch (err) {
      console.warn("[createSongController] Erro ao gravar em REGISTRO DE MÚSICA:", err);
    }

    // REGISTRO é só pra comentários de OUTROS jogadores nesse conteúdo (ver
    // forumController.ts) — lançar a própria música não é um comentário, e
    // registrar isso aqui como se fosse um inflava indevidamente a aba.

    // Só chega aqui com Código único garantido — tentativa que falhou volta
    // antes (sem prestígio), então o reenvio que dá certo soma normalmente.
    await somarPrestigio(
      { telegramId: jogadorId, usuario: nomeJogador },
      "publicar_lancamento",
    ).catch(() => {});

    registrarLogSistema({
      categoria: "Ação concluída",
      oQueAconteceu: `Música "${fullTitle}" lançada por ${nomeJogador} (${artistaPrincipal}).`,
      onde: "createSongController",
    }).catch(() => {});

    return new Response(
      JSON.stringify({
        success: true,
        data: {
          titulo: fullTitle,
          artistaPrincipal,
          nomeJogador,
          codigoUnico: codigoUnicoGerado,
          mensagem: "Música registrada com sucesso nos charts e banco de dados!",
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (error: any) {
    console.error("[createSongController] Erro:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Erro ao processar lançamento de música.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

// Núcleo de "publicar um vídeo de verdade" (gravar em Music Videos, criar o
// tópico, copiar Código único, somar prestígio, marcar videoclipe em
// Pontos) — extraído de createVideoController pra ser reaproveitado pela
// publicação vinda da fila de pendentes da Empire TV
// (publicarVideoEmpireTvController, ver gestaoEmpireTvController.ts):
// mesma lógica exata, só adiada no tempo, sempre em nome do jogador/artista
// original guardado no payload — o Admin só aciona, nunca aparece como
// autor.
export async function criarVideoNoCatalogo(
  body: CreateVideoPayload,
): Promise<
  | { success: true; data: { titulo: string; artistaResponsavel: string; mensagem: string; warning?: string } }
  | { success: false; error: string }
> {
  try {
    const {
      tituloVideo,
      artistaResponsavel,
      tipoVideo,
      categoriaVideo,
      musicaVinculada = "",
      musicasVinculadas: musicasVinculadasRaw,
      capaUrl = "",
      mediaUrl = "",
      nomeJogador,
      dataLancamento = "",
      descricao = "",
      fotos: fotosRaw,
    } = body;

    if (!tituloVideo || !artistaResponsavel || !nomeJogador) {
      return {
        success: false,
        error: "Campos obrigatórios ausentes: tituloVideo, artistaResponsavel, nomeJogador.",
      };
    }
    const erroLinkPasta = erroSeLinkDePastaDrive(mediaUrl, "Vídeo") || erroSeLinkDePastaDrive(capaUrl, "Capa");
    if (erroLinkPasta) {
      return { success: false, error: erroLinkPasta };
    }
    const tipo = tipoVideo || categoriaVideo || "Video";
    // "Performance em fotos" não tem arquivo de vídeo nenhum: tem de 3 a 10 fotos e um texto de
    // pelo menos 5 parágrafos. As travas são as MESMAS da tela (src/lib/lancamento/
    // performanceFotos.ts) — a tela é conveniência, aqui é a trava de verdade.
    const ehFotos = ehPerformanceEmFotos(tipo);
    const fotos = (fotosRaw ?? []).map((u) => String(u ?? "").trim()).filter(Boolean);
    if (ehFotos) {
      const erroFotos = erroDaPerformanceEmFotos({ fotos, texto: descricao });
      if (erroFotos) return { success: false, error: erroFotos };
    } else {
      // Link do Drive colado à mão não passa pela conferência do envio: olha o formato aqui.
      const erroFormato = await erroVideoDoDrive(mediaUrl);
      if (erroFormato) return { success: false, error: erroFormato };
    }

    const isMusicVideoTipo = tipo.trim().toLowerCase() === "music video";

    // Música vinculada agora é sempre obrigatória — foi cadastrar um vídeo
    // sem vínculo nenhum (WISDOM) que deixou o código único e a caixinha de
    // PONTOS soltos, sem nenhum aviso. "Music Video" só aceita 1 música (é o
    // clipe oficial dela); outros tipos aceitam até 3 (podem cobrir mais de
    // uma faixa, ex: um Behind the Scenes de um EP inteiro).
    const musicasVinculadas = (
      musicasVinculadasRaw && musicasVinculadasRaw.length > 0
        ? musicasVinculadasRaw
        : musicaVinculada
          ? [musicaVinculada]
          : []
    )
      .map((m) => m.trim())
      .filter(Boolean);

    if (musicasVinculadas.length === 0) {
      return { success: false, error: "Selecione pelo menos uma música vinculada ao vídeo." };
    }
    if (isMusicVideoTipo && musicasVinculadas.length > 1) {
      return { success: false, error: "Music Video só pode vincular uma única música." };
    }
    if (musicasVinculadas.length > 3) {
      return { success: false, error: "No máximo 3 músicas vinculadas por vídeo." };
    }

    // "Material Antigo": usa a data real escolhida (vídeo não tem conceito
    // de "semanas" próprio — ele só reaproveita o Código único da música já
    // lançada, ver resolverLinhaEdicaoCharts abaixo) em vez de hoje.
    const dataFormatada = dataLancamento
      ? formatarDataBR(dataLancamento) || new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })
      : new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
    const fullTitle = tituloVideo.includes(" - ")
      ? tituloVideo
      : `${artistaResponsavel} - ${tituloVideo}`;
    const topicId = `video_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    // Sem capa própria, a primeira foto é a capa do tópico (galeria não fica sem rosto no Fórum).
    const thumbUrl = capaUrl || (ehFotos ? fotos[0] : "") || "";

    // 1. Gravar em Music Videos na planilha principal — "Videos" e "Music
    // Video" foram unificados numa única aba/formulário de Gestão; a tag
    // ("Tipo de vídeo") vinda do formulário define a categoria exibida no
    // catálogo (incluindo "Music Video" como uma das opções).
    //
    // NÃO usa appendRow aqui de propósito: o append nativo do Sheets decide
    // onde encaixar a linha olhando a última linha com QUALQUER célula
    // preenchida no range inteiro (A:ZZ) — e a coluna T (Thumb) já vem
    // pré-preenchida com uma imagem padrão em várias linhas "vazias" mais
    // acima (pra quando ninguém envia thumb própria). Isso fazia o append
    // pular todo esse bloco de linhas realmente livres e cair bem mais
    // embaixo do que devia. A linha livre de verdade é sempre a primeira em
    // que a coluna B (Título) está vazia — é isso que acha e escreve abaixo.
    const rowValues = [
      "", // A - ID do usuário
      fullTitle, // B - Título do tópico
      "", // C - ID da mensagem (grupo original)
      "", // D - chat_id
      "", // E - chat_id_interno
      topicId, // F - message_thread_id
      "", // G - Link direto (t.me)
      tipo, // H - Tipo de vídeo
      ehFotos ? descricao : "", // I - Descrição (só a performance em fotos usa)
      dataFormatada, // J - Data do envio
      "drive", // K - fonte
      "", // L - ID da mensagem (grupo de arquivo — não aplicável a upload via Drive)
      mediaUrl || "", // M - Link do vídeo
      "", // N - Likes por jogador
      "", // O - Média Likes
      musicasVinculadas.join("; "), // P - Nome original nos charts (múltiplas, separadas por "; ")
      "", // Q - ID da mensagem (reconvertido)
      "", // R - Status da reconversão
      "", // S - Reportado em
      thumbUrl, // T - Thumb (vira a capa/fundo do vídeo no catálogo)
      "", // U - Código único (copiado da música vinculada logo abaixo)
      ehFotos ? JSON.stringify(fotos) : "", // V - Fotos da performance, na ordem (JSON)
    ];
    let videoRowIndexNovo: number | null = null;
    try {
      // Trava (revisão I7, "bug da Rayna"): sem ela, dois lançamentos
      // simultâneos achavam a mesma linha livre e um apagava o outro.
      videoRowIndexNovo = await withWriteLock("linha-livre:Music Videos", async () => {
        const colunaB = await googleSheetsService.principal.readValues("Music Videos", "B2:B5000");
        const idxVazio = colunaB.findIndex((r) => !(r[0] || "").trim());
        const linhaLivre = idxVazio >= 0 ? idxVazio + 2 : colunaB.length + 2;
        const gravou = await googleSheetsService.principal.updateValues(
          "Music Videos",
          `A${linhaLivre}:V${linhaLivre}`,
          [rowValues],
        );
        if (!gravou) throw new Error("gravação recusada");
        return linhaLivre;
      });
      upsertMidiaD1({
        id: topicId,
        tipo: "video",
        titulo: fullTitle,
        artista: "",
        videoUrl: mediaUrl || null,
        categoria: tipo,
        dataLancamento: dataFormatada,
        nomeOriginalCharts: musicasVinculadas.join("; "),
        thumbUrl: thumbUrl || null,
      }).catch(() => {});
    } catch (err) {
      // Antes só registrava um aviso e seguia respondendo "publicado" mesmo
      // sem o vídeo ter sido gravado (revisão I1). Agora o jogador vê o erro.
      console.warn("[createVideoController] Erro ao gravar em Music Videos:", err);
      return {
        success: false,
        error: `Não foi possível registrar o vídeo agora (${err instanceof Error ? err.message : String(err)}). Tente de novo em instantes.`,
      };
    }

    const warnings: string[] = [];

    // Music Videos não gera Código único próprio — sempre usa o da (primeira)
    // música vinculada em EDIÇÃO CHARTS (coluna P aponta pro título de lá).
    // Acha essa linha por título e copia o código pra Music Videos!U. Antes
    // disso, sem música vinculada preenchida, caía pro título do próprio
    // vídeo — que só batia por acaso quando o título do vídeo era idêntico
    // ao da música nos charts (ex: WISDOM x "WISDOM TOOTH" nos charts não
    // batiam, então o código único ficava vazio, sem nenhum aviso). Agora
    // música vinculada é sempre obrigatória, então isso não deve mais
    // acontecer — mas o aviso continua aqui como rede de segurança.
    let linhaEdicaoCharts: { titulo: string; codigoUnico: string } | null = null;
    if (videoRowIndexNovo) {
      try {
        linhaEdicaoCharts = await resolverLinhaEdicaoCharts(musicasVinculadas[0]);
        if (linhaEdicaoCharts?.codigoUnico) {
          await googleSheetsService.principal
            .updateValues("Music Videos", `U${videoRowIndexNovo}`, [
              [linhaEdicaoCharts.codigoUnico],
            ])
            .catch((err) =>
              console.warn(
                "[createVideoController] Erro ao copiar Código único pra Music Videos!U:",
                err,
              ),
            );
        } else {
          warnings.push(
            `Vídeo cadastrado, mas não achei "${musicasVinculadas[0]}" em EDIÇÃO CHARTS — o Código único não foi copiado pra Music Videos, confira o vínculo com a música.`,
          );
        }
      } catch (err) {
        console.warn(
          "[createVideoController] Erro ao buscar Código único da música vinculada:",
          err,
        );
      }
    }

    // Ponto do LANÇAMENTO em REGISTRO: uma linha por música vinculada, com o tipo que a
    // categoria manda (23/12, pedido do dono: "vídeos deveriam registrar sim, acho que foi algo
    // que eu esqueci"). Síncrono e falha ABERTA, ao contrário do comentário: o vídeo já está
    // gravado em "Music Videos", desfazer seria pior; o que não entrou vira aviso pro jogador e
    // fica em LOGS pra reconciliação completar depois.
    if (videoRowIndexNovo) {
      try {
        const reg = await registrarLancamentoNoRegistro({
          nomeJogador,
          categoria: tipo,
          musicas: musicasVinculadas,
        });
        if (reg.faltaram.length > 0) {
          warnings.push(
            `Vídeo publicado, mas o ponto de ${reg.faltaram.map((m) => `"${m}"`).join(", ")} não entrou em REGISTRO — avise o Admin.`,
          );
        }
      } catch (err) {
        // Falha ABERTA de verdade: o vídeo já está gravado em "Music Videos". Uma batida de cota
        // na leitura de REGISTRO não pode derrubar a publicação inteira.
        console.warn("[createVideoController] Erro ao gravar o ponto em REGISTRO:", err);
        registrarLogSistema({
          categoria: "Falha de escrita",
          oQueAconteceu: `Vídeo "${fullTitle}" publicado, mas o ponto de ${musicasVinculadas.map((m) => `"${m}"`).join(", ")} não entrou em REGISTRO.`,
          onde: "createVideoController",
          detalheTecnico: err instanceof Error ? err.message : String(err),
          comoResolver: "Rodar GET /api/registro/reconciliar-lancamentos (dry-run) e depois ?confirmar=1.",
        }).catch(() => {});
        warnings.push("Vídeo publicado, mas o ponto não entrou em REGISTRO agora — avise o Admin.");
      }
    }

    await somarPrestigio({ usuario: nomeJogador }, "publicar_lancamento").catch(() => {});

    // 3. Quando o tipo selecionado for "Music Video", marcar o lançamento
    // do videoclipe na aba "Pontos" (coluna N) com a data de envio (coluna O).
    // Music Video só aceita 1 música vinculada (validado lá em cima), então
    // sempre existe exatamente uma pra marcar aqui.
    if (isMusicVideoTipo) {
      const tituloParaPontos = linhaEdicaoCharts?.titulo || musicasVinculadas[0];
      const marcou = await marcarVideoclipeNaPontos(tituloParaPontos, dataFormatada);
      if (!marcou) {
        warnings.push(
          `Vídeo cadastrado, mas não achei "${musicasVinculadas[0]}" na aba Pontos — a caixinha de lançamento não foi marcada, confira o vínculo.`,
        );
      }
    }
    const warning = warnings.length > 0 ? warnings.join(" ") : undefined;

    registrarLogSistema({
      categoria: "Ação concluída",
      oQueAconteceu: `Vídeo "${fullTitle}" lançado por ${artistaResponsavel}.`,
      onde: "createVideoController",
    }).catch(() => {});

    return {
      success: true,
      data: {
        titulo: fullTitle,
        artistaResponsavel,
        mensagem: "Vídeo cadastrado com sucesso!",
        warning,
      },
    };
  } catch (error: any) {
    console.error("[criarVideoNoCatalogo] Erro:", error);
    const mensagem = String(error?.message || "");
    const ehLimiteDaApi = /quota|rate limit|429/i.test(mensagem);
    // BUG REAL confirmado em produção (2026-11-11, Weuller): um vídeo que
    // falha aqui não deixava NENHUM rastro em LOGS (só o catch de sucesso
    // chamava registrarLogSistema) — impossível achar depois o que
    // aconteceu com a tentativa de um jogador específico.
    registrarLogSistema({
      categoria: "Erro do app",
      oQueAconteceu: `Falha ao registrar vídeo "${body?.tituloVideo || "?"}" de ${body?.nomeJogador || "?"}.`,
      onde: "criarVideoNoCatalogo",
      detalheTecnico: mensagem,
    }).catch(() => {});
    return {
      success: false,
      error: ehLimiteDaApi
        ? "O app está sobrecarregado agora (muita gente usando ao mesmo tempo). Espere um minuto e tente enviar o vídeo de novo."
        : mensagem || "Erro ao registrar vídeo.",
    };
  }
}

export async function createVideoController(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => ({}))) as CreateVideoPayload;
  const resultado = await criarVideoNoCatalogo(body);
  return new Response(JSON.stringify(resultado), {
    status: resultado.success ? 200 : 400,
    headers: { "Content-Type": "application/json" },
  });
}

// Lista as músicas disponíveis nos charts pra busca por faixa no cadastro de
// álbum — fonte principal é "REGISTRO DE MÚSICA" (registrosCharts), a mesma
// aba onde registrarFaixaNosCharts grava toda música lançada (B = Título
// "Artista - Título", H = ACT PRINCIPAL). Antes lia a aba "Pontos" coluna D
// (comentário dizia "confirmado via dump ao vivo", mas isso ficou
// desatualizado — hoje "Pontos" é usada só por marcarVideoclipeNaPontos,
// pros cadastros de videoclipe, não tem nada de busca de faixa; e existe
// uma aba SEPARADA "PONTOS" em maiúsculas, usada pelo módulo de distribuir
// pontos aos jogadores, com nomes de JOGADOR — foi essa planilha errada
// que a busca de "Música Existente" acabava mostrando, nunca achando
// nenhuma música de verdade).
//
// SEGUNDA FONTE (chartsBase/"SPOTIFY") adicionada depois de um bug real
// reportado pelo usuário: o jogador Wesley (artista Max Gorghan) buscou
// "Follia" e não achou nada, mesmo ela estando ativa no chart SPOTIFY
// (07/10/2026: art="Max Gorghan", capa e style vazios/"Não encontrado" —
// sinal de registro incompleto em REGISTRO DE MÚSICA). Uma faixa recém-
// lançada/migrada pode legitimamente ainda não ter uma linha lá — mescla
// também toda faixa do chart SPOTIFY ativo agora, usando a coluna "art"
// (já vem separada do título, sem precisar depender de split por " - ",
// que quebra em títulos com hífen no meio do nome).
export async function getMusicasEmChartController(): Promise<Response> {
  try {
    // Nenhuma dessas abas é lida com range de cap fixo (ex: "A1:ZZ5000") —
    // bug real confirmado em produção: SPOTIFY (chartsBase) acumula o
    // histórico INTEIRO desde 2020 numa lista só (230+ datas × ~100
    // posições = 20.000+ linhas cronológicas, mais antiga primeiro — um
    // cap fixo corta antes de chegar nas semanas recentes, e só cresce
    // mais a cada semana). EDIÇÃO CHARTS tem o mesmo risco (942+ linhas
    // confirmadas, também crescendo toda semana). Lê sem range (mesmo
    // padrão de chartsController.ts/readSheet) — pega a aba inteira de
    // verdade, sem depender de nenhum número que quebra de novo depois.
    const [edicaoChartsRows, registroRows, spotifyRows] = await Promise.all([
      googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS").catch(() => []),
      googleSheetsService.registrosCharts.readValues("REGISTRO DE MÚSICA").catch(() => []),
      googleSheetsService.chartsBase.readValues("SPOTIFY").catch(() => []),
    ]);
    const seen = new Set<string>();
    const musicas: { label: string; artist: string; title: string }[] = [];
    // `artistHint`: as duas fontes abaixo TÊM uma coluna própria de artista
    // (REGISTRO DE MÚSICA!H, SPOTIFY!H) — usa ela como fonte de verdade do
    // artista em vez de derivar cortando a string no " - ". Bug real
    // encontrado (Max Gorghan - "Follia" não aparecia na busca, mesmo
    // "Fuori Rotta" do mesmo artista aparecendo): derivar o artista só
    // cortando o título no primeiro " - " quebra silenciosamente se o
    // separador real vier diferente (en dash, espaço duplo, sem espaço
    // antes/depois etc.) OU se o próprio título da música tiver um " - "
    // no meio (ex: "Artista - Nome - Extra") — o corte pega só até o
    // primeiro, e o restante bagunça artist/title. Com a coluna de artista
    // dedicada, isso deixa de depender de qualquer formatação do título.
    const push = (label: string, artistHint?: string) => {
      label = label.trim();
      const key = normalizeComparison(label);
      if (!label || seen.has(key)) return;
      seen.add(key);
      const artistoLimpo = (artistHint || "").trim();
      if (artistoLimpo) {
        // Título vem sempre como "Artista - Título" (confirmado nas
        // fontes usadas) — corta só o prefixo exato do artista real
        // (coluna própria), nunca o primeiro " - " que aparecer.
        const prefixo = `${artistoLimpo} - `;
        const title = label.toLowerCase().startsWith(prefixo.toLowerCase())
          ? label.slice(prefixo.length).trim()
          : label;
        musicas.push({ label, artist: artistoLimpo, title });
        return;
      }
      const sepIdx = label.indexOf(" - ");
      musicas.push({
        label,
        artist: sepIdx >= 0 ? label.slice(0, sepIdx).trim() : label,
        title: sepIdx >= 0 ? label.slice(sepIdx + 3).trim() : "",
      });
    };
    // FONTE PRIMÁRIA: "EDIÇÃO CHARTS" (edicaoCharts) — registro PERSISTENTE
    // de toda música que já entrou em chart alguma vez (qualquer semana,
    // não só a atual), escrita por registrarNaEdicaoCharts sempre que
    // qualquer faixa é registrada. Bug real confirmado com dado de
    // produção: a busca não lia essa aba, e uma leitura com cap fixo na
    // SPOTIFY também truncava antes de achar faixas recentes (linha 931
    // de EDIÇÃO CHARTS: B="Max Gorghan - Follia", H="Max Gorghan"). B =
    // Nome (índice 1), H = ACT PRINCIPAL (índice 7) — mesmo layout de
    // registrarNaEdicaoCharts.
    for (const row of edicaoChartsRows) push(row[1] || "", row[7] || "");
    // Complementar: "REGISTRO DE MÚSICA" (registrosCharts) — mesma aba
    // onde registrarFaixaNosCharts grava toda música lançada, cobre
    // qualquer lacuna que "EDIÇÃO CHARTS" não tenha.
    for (let i = 1; i < registroRows.length; i++) {
      push(registroRows[i][1] || "", registroRows[i][7] || ""); // B - Título, H - ACT PRINCIPAL
    }
    // SPOTIFY (chartsBase): tit = coluna D (índice 3), art = coluna H
    // (índice 7) — layout confirmado em chartsController.ts (fetchC). Pula
    // o cabeçalho (linha 1).
    for (let i = 1; i < spotifyRows.length; i++) {
      push(spotifyRows[i]?.[3] || "", spotifyRows[i]?.[7] || "");
    }
    return new Response(JSON.stringify({ success: true, data: musicas }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[getMusicasEmChartController] Erro:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Erro ao buscar músicas em chart.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

// Lista os álbuns disponíveis nos charts pro picker de Album Boost —
// fonte é "EDIÇÃO CHARTS ÁLBUMS" (edicaoCharts): A = artista, D = nome
// do álbum (já é o nome CANÔNICO, mesma coluna que buscarNomeCanonico
// usa pra resolver título de álbum em registroLogController.ts, então
// não precisa nenhuma resolução extra por Código único aqui).
export async function getAlbunsEmChartController(): Promise<Response> {
  try {
    const rows = await googleSheetsService.edicaoCharts.readValues(
      "EDIÇÃO CHARTS ÁLBUMS",
      "A2:D5000",
    );
    const seen = new Set<string>();
    const albuns: { label: string; artist: string; title: string }[] = [];
    for (const row of rows) {
      const artist = (row[0] || "").trim();
      const title = (row[3] || "").trim();
      if (!artist || !title) continue;
      const label = `${artist} - ${title}`;
      if (seen.has(label)) continue;
      seen.add(label);
      albuns.push({ label, artist, title });
    }
    return new Response(JSON.stringify({ success: true, data: albuns }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[getAlbunsEmChartController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao buscar álbuns em chart." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

// Lista faixas do artista prontas pra vincular a um álbum: precisam ter um
// tópico de verdade no fórum (Musicas!B não vazio — senão não tem o que
// "vincular", a música ainda nem existe como conteúdo publicado) e ainda
// não pertencer a nenhum álbum (Musicas!K vazio — senão a gente "roubaria"
// silenciosamente a faixa de outro álbum). Faixas "Pendente" (sem tópico
// ainda, aguardando serem publicadas) ficam de fora de propósito — hoje
// isso só é possível fora deste app; quando existir um fluxo de "publicar
// faixa pendente" aqui dentro, aí sim elas passam a aparecer aqui.
export async function getFaixasSemAlbumController(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const artista = (url.searchParams.get("artista") || "").trim();
    if (!artista) {
      return new Response(
        JSON.stringify({ success: false, error: "Parâmetro 'artista' é obrigatório." }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    const rows = await googleSheetsService.principal.readValues("Musicas");
    const normArtista = normalizeComparison(artista);
    const faixas: { label: string; title: string }[] = [];

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const topicId = (row[1] || "").trim(); // B - ID do tópico
      const albumAtual = (row[10] || "").trim(); // K - ALBUM
      const actPrincipal = (row[13] || "").trim(); // N - ACT PRINCIPAL
      const titulo = (row[7] || "").trim(); // H - Nome da música

      if (!topicId || albumAtual || !titulo) continue;
      if (normalizeComparison(actPrincipal) !== normArtista) continue;

      faixas.push({ label: titulo, title: titulo });
    }

    return new Response(JSON.stringify({ success: true, data: faixas }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[getFaixasSemAlbumController] Erro:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Erro ao buscar faixas sem álbum.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

// Vincula uma faixa já lançada (selecionada nos charts) ao álbum: grava o
// nome do álbum e a ordem na aba Musicas (colunas K e U, buscando a música
// pelo título na coluna H) e o nome do álbum na aba "EDIÇÃO CHARTS" da
// planilha edicaoCharts (coluna E, buscando pela coluna B) — mapeamento
// confirmado via dump ao vivo, não adivinhado. Usa normalizeComparison (tira
// acento/caixa) em vez de comparação exata, pra não falhar por diferença
// boba de formatação entre o título mostrado na busca e o gravado na
// planilha. Devolve o que NÃO foi encontrado em cada aba, pra quem chamou
// poder avisar o jogador em vez de deixar a faixa "meio vinculada" sem
// ninguém perceber.
export async function vincularFaixaExistenteAoAlbum(
  musicaSelecionada: string,
  albumFullTitle: string,
  ordem: number,
  artistaAlbum: string,
  jogadorId: string,
  dataFormatada: string,
): Promise<{ musicasOk: boolean; edicaoChartsOk: boolean; criada: boolean }> {
  const alvoNorm = normalizeComparison(musicaSelecionada);
  let musicasOk = false;
  let edicaoChartsOk = false;
  let criada = false;

  try {
    const musicasMatches = await googleSheetsService.principal.findRows(
      "Musicas",
      (row) => normalizeComparison(row[7] || "") === alvoNorm,
    );
    // Regra de negócio confirmada (e reafirmada pelo usuário no incidente
    // FOLLIA): uma faixa já lançada pode pertencer a MÚLTIPLOS álbuns (ex:
    // single que depois entra numa coletânea/deluxe) — selecioná-la como
    // "Música Existente" NUNCA deve ser tratada como erro/duplicata/
    // pulada, e NUNCA deve criar uma linha nova pra ela. "Musicas" já tem
    // colunas próprias pra isso — ALBUM 2 a ALBUM 5 (AA-AD, índices
    // 26-29, mesmo padrão já usado em EDIÇÃO CHARTS!N-Q, ver
    // registrarNaEdicaoChartsSemTrava) — nunca utilizadas aqui antes.
    // BUG REAL corrigido aqui: quando a linha encontrada já pertencia a
    // um álbum DIFERENTE, o código antigo desistia de vincular e caía no
    // ramo de "não encontrada" abaixo, que cria uma linha NOVA pendente
    // pra essa faixa — duplicando a música inteira em vez de só anotar o
    // segundo álbum na linha já existente (confirmado ao vivo: "Follia"
    // e "Fuori Rotta" do Max Gorghan viraram duplicatas fantasma assim).
    // Agora: K vazio ou já = álbum novo → escreve ali (como antes); K
    // ocupado por álbum diferente → procura o primeiro slot livre entre
    // ALBUM 2-5 na MESMA linha e escreve lá; só cria linha nova se os 4
    // slots extras também já estiverem todos ocupados (não deveria
    // acontecer na prática).
    const COLUNAS_ALBUM_EXTRA = ["AA", "AB", "AC", "AD"]; // ALBUM 2-5
    let atualizouLinhaLivre = false;
    for (const { rowIndex, row } of musicasMatches) {
      const albumAtual = normalizeComparison(row[10] || ""); // K
      const albumNovoNorm = normalizeComparison(albumFullTitle);
      if (!albumAtual || albumAtual === albumNovoNorm) {
        await googleSheetsService.principal.updateValues("Musicas", `K${rowIndex}`, [[albumFullTitle]]);
        await googleSheetsService.principal.updateValues("Musicas", `U${rowIndex}`, [[String(ordem)]]);
        atualizouLinhaLivre = true;
        continue;
      }
      // Já pertence a outro álbum — procura slot livre em ALBUM 2-5 (ou
      // já igual ao novo álbum, pra idempotência num re-run).
      const albunsExtrasAtuais = [row[26], row[27], row[28], row[29]].map((v) => normalizeComparison(v || ""));
      const jaTemComoExtra = albunsExtrasAtuais.includes(albumNovoNorm);
      const slotLivre = albunsExtrasAtuais.indexOf("");
      if (jaTemComoExtra) {
        atualizouLinhaLivre = true;
      } else if (slotLivre >= 0) {
        await googleSheetsService.principal.updateValues(
          "Musicas",
          `${COLUNAS_ALBUM_EXTRA[slotLivre]}${rowIndex}`,
          [[albumFullTitle]],
        );
        atualizouLinhaLivre = true;
      }
      // Nenhum slot livre (raríssimo, faixa já em 5 álbuns) — segue sem
      // marcar atualizouLinhaLivre, cai no fallback de linha nova abaixo.
    }
    musicasOk = atualizouLinhaLivre;
    // Migração antiga: algumas faixas de álbum contabilizavam vendas/streams
    // pro total do álbum nos charts, mas nunca tiveram linha própria em
    // "Musicas" (só existiam como tópico do álbum, sem tópico individual).
    // Selecionar essa faixa como "existente" não tem o que vincular — sem
    // isso, a ação falhava calada e a UI dizia "sucesso" mesmo sem
    // acontecer nada. Agora cria a linha faltante como faixa PENDENTE (sem
    // tópico ainda, mesmo estado de quem lança faixa nova sem publicar) —
    // dali em diante ela aparece na lista de faixas do álbum, pronta pra
    // "Publicar" quando alguém quiser abrir o tópico dela de verdade.
    if (!musicasOk) {
      try {
        await appendRowMusicasSeguro([
          dataFormatada, // A - Data
          "", // B - ID do tópico (pendente)
          "", // C - ID do arquivo
          "", // D - Capa
          "", // E - Letra
          "", // F - Comentários para
          jogadorId || "", // G - ID do Criador
          musicaSelecionada, // H - Nome da música
          "", // I - TIPO DE SINGLE
          "", // J - TIPO DE MÚSICA
          albumFullTitle, // K - ALBUM
          "", // L - WEEKS
          "", // M - WEEKS VIDEO
          artistaAlbum, // N - ACT PRINCIPAL
          "",
          "",
          "",
          "",
          "", // O-S - ARTISTA 2-6
          "", // T - GÊNERO
          String(ordem), // U - Ordem
          "", // V - Metacritic por jogador
          "", // W - Média Metacritic
          "Sim", // X - Pendente?
          "", // Y - Referência
        ]);
        musicasOk = true;
        criada = true;
      } catch (err) {
        console.warn(
          `[vincularFaixaExistenteAoAlbum] Erro ao criar linha pendente pra "${musicaSelecionada}":`,
          err,
        );
      }
    }
  } catch (err) {
    console.warn("[vincularFaixaExistenteAoAlbum] Erro ao atualizar Musicas:", err);
  }

  try {
    const edicaoMatches = await googleSheetsService.edicaoCharts.findRows(
      "EDIÇÃO CHARTS",
      (row) => normalizeComparison(row[1] || "") === alvoNorm,
    );
    for (const { rowIndex } of edicaoMatches) {
      await googleSheetsService.edicaoCharts.updateValues("EDIÇÃO CHARTS", `E${rowIndex}`, [
        [albumFullTitle],
      ]);
    }
    edicaoChartsOk = edicaoMatches.length > 0;
    // Faixa "selecionada como existente" que, na real, nunca tinha sido
    // cadastrada antes (`criada` = true, ramo logo acima que cria a linha
    // pendente em Musicas do zero) também nunca teve linha em EDIÇÃO
    // CHARTS — e sem isso ela nunca aparece nos charts, mesmo já estando
    // no catálogo (achado investigando "Rayna - Vernissage": entrou em
    // Musicas como pendente, mas ficou pra sempre de fora de EDIÇÃO
    // CHARTS, porque esse caminho só TENTAVA achar uma linha já existente,
    // nunca criava uma). Mesmo tratamento do caminho de faixa inédita
    // (processarFaixasDoAlbum): cria a linha aqui também.
    if (!edicaoChartsOk && criada) {
      const novaLinha = await registrarNaEdicaoCharts({
        dataFormatada,
        fullTitle: musicaSelecionada,
        tipoSingle: "TRACKLIST ALBUM",
        tipoMusica: "SOLO",
        album: albumFullTitle,
        artistaPrincipal: artistaAlbum,
      });
      edicaoChartsOk = novaLinha !== null;
    }
    if (!edicaoChartsOk) {
      console.warn(
        `[vincularFaixaExistenteAoAlbum] Música não encontrada em EDIÇÃO CHARTS: ${musicaSelecionada}`,
      );
    }
  } catch (err) {
    console.warn("[vincularFaixaExistenteAoAlbum] Erro ao atualizar EDIÇÃO CHARTS:", err);
  }

  return { musicasOk, edicaoChartsOk, criada };
}

// Registra uma faixa (avulsa ou de álbum) em EDIÇÃO CHARTS + REGISTRO DE
// MÚSICA — essas duas entram SEMPRE, mesmo faixa pendente sem tópico ainda,
// porque são os dados que alimentam a fórmula de vendas do álbum. Já INFOS
// MÚSICAS (capa pro chart puxar) só entra quando a faixa já é lançamento de
// verdade (tem tópico) — controlado por `pendente`. Extraído de
// processarFaixasDoAlbum pra ser reaproveitado ali (na criação do álbum,
// pra toda faixa inédita) e em publicarFaixaPendenteController (que agora
// só precisa acionar a parte de INFOS MÚSICAS, ver
// atualizarFaixaNosChartsAoPublicar).
// Linha em "REGISTRO DE MÚSICA" (registrosCharts) — extraída de
// registrarFaixaNosCharts para o pre-save em passos. LANÇA em falha (quem
// chama decide se engole: registrarFaixaNosCharts engole, como sempre fez).
export async function registrarNoRegistroDeMusica(p: {
  songTitle: string;
  tipoSingle: string;
  tipoMusica: string;
  album: string;
  artistaPrincipal: string;
  participantes: string[];
}): Promise<void> {
  const { songTitle, tipoSingle, tipoMusica, album, artistaPrincipal, participantes } = p;
  await withWriteLock("gestao:registro-de-musica", async () => {
    const registroRows =
      await googleSheetsService.registrosCharts.readValuesFresh("REGISTRO DE MÚSICA");
    let targetRow = (registroRows?.length || 0) + 1;
    if (registroRows && registroRows.length > 1) {
      for (let i = 1; i < registroRows.length; i++) {
        if (!(registroRows[i][1] || "").trim()) {
          targetRow = i + 1;
          break;
        }
      }
    } else if (!registroRows || registroRows.length === 0) {
      targetRow = 2;
    }

    // Aba cheia: sem linha sobrando na grade, gravar depois da última linha
    // falha sempre ("TED - end of route", 15/12: 39 linhas, todas ocupadas).
    if (targetRow > (registroRows?.length || 0)) {
      await googleSheetsService.registrosCharts.ensureRowCapacity("REGISTRO DE MÚSICA", targetRow);
    }

    const ok = await googleSheetsService.registrosCharts.updateValues(
      "REGISTRO DE MÚSICA",
      `B${targetRow}:P${targetRow}`,
      [
        [
          songTitle, // B - Título
          tipoSingle, // C - Tipo de Single
          tipoMusica, // D - Tipo de Música
          album, // E - ÁLBUM
          "", // F
          "", // G
          artistaPrincipal, // H - ACT PRINCIPAL
          participantes[0] || "", // I - Artista 2
          participantes[1] || "", // J - Artista 3
          participantes[2] || "", // K - Artista 4
          participantes[3] || "", // L - Artista 5
          participantes[4] || "", // M - Artista 6
          "Não", // N - SUBSTITUIR NOS CHARTS?
          "", // O - Por qual música?
          "OK", // P - ENVIAR
        ],
      ],
    );
    if (!ok) throw new Error(`Falha ao gravar "${songTitle}" em REGISTRO DE MÚSICA (linha ${targetRow}).`);
  });
}

async function registrarFaixaNosCharts(params: {
  dataFormatada: string;
  songTitle: string;
  tipoSingle: string;
  tipoMusica: string;
  album: string;
  artistaPrincipal: string;
  participantes: string[];
  capaUrl: string;
  pendente?: boolean;
  weeksOverride?: string;
}): Promise<number | null> {
  const {
    dataFormatada,
    songTitle,
    tipoSingle,
    tipoMusica,
    album,
    artistaPrincipal,
    participantes,
    capaUrl,
    pendente,
    weeksOverride,
  } = params;

  const edicaoChartsRowIndex = await registrarNaEdicaoCharts({
    dataFormatada,
    fullTitle: songTitle,
    tipoSingle,
    tipoMusica,
    album,
    artistaPrincipal,
    weeksOverride,
    participantes,
  });

  if (!pendente) {
    await registrarInfosMusicas({ fullTitle: songTitle, capaUrl });
  }

  try {
    await registrarNoRegistroDeMusica({
      songTitle,
      tipoSingle,
      tipoMusica,
      album,
      artistaPrincipal,
      participantes,
    });
  } catch (err) {
    console.warn("[registrarFaixaNosCharts] Erro ao gravar em REGISTRO DE MÚSICA:", err);
  }

  return edicaoChartsRowIndex;
}

// Faixa de álbum que nasceu pendente já tem uma linha em EDIÇÃO CHARTS
// (gravada na criação do álbum, ver processarFaixasDoAlbum) — publicar não
// cria uma linha nova, só acha essa linha (pelo título, coluna B) e
// atualiza tipo (C/D) e data (A) pra agora, que é quando ela de fato passa
// a valer como lançamento. Varre de baixo pra cima pra pegar a ocorrência
// mais recente em caso de título repetido.
async function atualizarFaixaNosChartsAoPublicar(params: {
  fullTitle: string;
  tipoSingle: string;
  tipoMusica: string;
  dataFormatada: string;
  // Chave estável pra achar a linha certa — preferida sobre o título.
  // BUG REAL corrigido aqui (reportado em produção, 2026-10, "I Am
  // Hollywood" da Rayna): essa busca comparava só por título EXATO contra
  // Musicas!H, mas H podia ter perdido o prefixo "Artista - " em algum
  // momento (ex: editada antes via Fórum > Músicas > Editar, bug irmão já
  // corrigido em editController.ts) — a faixa publicava normal (tópico
  // criado, Pendente? vira "Não"), mas EDIÇÃO CHARTS nunca atualizava
  // data/tipo pra essa falha silenciosa de match, e o retorno pro front
  // continuava "success: true" sem avisar nada.
  codigoUnico?: string;
}): Promise<number | null> {
  const { fullTitle, tipoSingle, tipoMusica, dataFormatada, codigoUnico } = params;
  try {
    const rows = await googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS", "B2:BD20000");
    let linhaAlvo: number | null = null;
    if (codigoUnico) {
      const alvoCodigo = codigoUnico.trim();
      for (let i = rows.length - 1; i >= 0; i--) {
        if ((rows[i]?.[54] || "").trim() === alvoCodigo) {
          // BD é a coluna 55 (índice 54) contando a partir de B (índice 0)
          linhaAlvo = i + 2;
          break;
        }
      }
    }
    if (!linhaAlvo) {
      for (let i = rows.length - 1; i >= 0; i--) {
        if ((rows[i]?.[0] || "").trim() === fullTitle.trim()) {
          linhaAlvo = i + 2;
          break;
        }
      }
    }
    if (!linhaAlvo) {
      console.warn(
        "[atualizarFaixaNosChartsAoPublicar] Linha não encontrada em EDIÇÃO CHARTS pra:",
        fullTitle,
        "código único:",
        codigoUnico,
      );
      return null;
    }
    await googleSheetsService.edicaoCharts.updateValues("EDIÇÃO CHARTS", `A${linhaAlvo}`, [
      [dataFormatada],
    ]);
    await googleSheetsService.edicaoCharts.updateValues(
      "EDIÇÃO CHARTS",
      `C${linhaAlvo}:D${linhaAlvo}`,
      [[tipoSingle, tipoMusica]],
    );
    // WEEKS (F) sempre volta pra 1 ao publicar — é esse o momento em que a
    // faixa de fato passa a contar semana nos charts de verdade (igual uma
    // faixa inédita nova já nasce com WEEKS=1, ver registrarFaixaNosCharts);
    // uma faixa de álbum pendente fica meses "parada" até alguém publicar,
    // e sem esse reset ela entraria nos charts já com o WEEKS acumulado
    // (ou vazio) de quando só existia dentro do álbum, nunca contado de
    // verdade como lançamento próprio.
    await googleSheetsService.edicaoCharts.updateValues("EDIÇÃO CHARTS", `F${linhaAlvo}`, [["1"]]);
    return linhaAlvo;
  } catch (err) {
    console.warn("[atualizarFaixaNosChartsAoPublicar] Erro ao atualizar EDIÇÃO CHARTS:", err);
    return null;
  }
}

// BUG REAL confirmado em produção (faixas do pre-save do FOLLIA caindo
// "colunas e colunas à frente" a partir da linha ~777 de "Musicas"):
// appendRow usa o :append da API do Sheets com range default "A:ZZ" —
// mesmo problema já documentado e corrigido pra "Albuns"/"EDIÇÃO CHARTS
// ÁLBUMS" (ver publicarAlbum/registrarAlbumNaEdicaoChartsAlbuns): o
// algoritmo de detecção de "tabela" do :append escaneia a LINHA INTEIRA
// pra achar a próxima livre, não só as colunas que a gente de fato
// escreve — se alguma coluna bem à direita (cálculo/código auto-gerado
// de uma linha mais antiga) tiver conteúdo, ele conclui que a linha
// "já tem dado" e passa pra próxima, ou pior, começa a escrever a partir
// da primeira coluna livre que encontrar NAQUELA linha, deslocando tudo
// pra direita.
//
// BUG REAL corrigido de novo (DERBY/Cowboy Fresh, "Nosotros" sumiu,
// 2026-10-29/30): o fix anterior (ler H2:H50000 pra achar a "última
// linha com música" e escrever com updateValues num range calculado à
// mão) tirou a proteção do :append nativo contra sobrescrita — updateValues
// SEMPRE escreve por cima do que estiver naquele endereço, não importa o
// que já exista lá. Se o cálculo de "última linha" errar por QUALQUER
// motivo (leitura vendo um "buraco" como vazio, condição de corrida entre
// duas chamadas fora da mesma trava, etc.), a escrita apaga dado real sem
// nenhum aviso. Fix definitivo: volta a usar o :append nativo (que a
// própria API do Sheets garante nunca escrever em cima de uma linha com
// conteúdo), mas restrito ao range "A:Y" — exatamente as colunas que essa
// escrita usa (A a Y, 25 colunas) — em vez do "A:ZZ" default, que alcançava
// Z (Código único) e AA-AD (ALBUM 2-5), colunas preenchidas DEPOIS por
// outras escritas e que confundiam a detecção de "linha livre" do próprio
// Sheets. A trava (gestao:musicas-append) segue serializando chamadas
// concorrentes, mas agora é só uma camada extra — não a única proteção
// contra sobrescrita.
//
// BUG REAL (Peter Johnson, "Road of Fallin'", 2026-11-13): o :append, mesmo
// restrito a "A:Y", continuou caindo fora de posição também no lançamento
// de música avulsa (mesmo problema já visto e corrigido no álbum, ver
// appendRowMusicasComCursor em processarFaixasDoAlbum) — a releitura de
// confirmação pegava a coluna H vazia e o jogador via "Falha ao gravar a
// música na planilha" toda vez, deixando de brinde uma linha deslocada a
// cada tentativa. Pior: uma linha deslocada faz a "tabela" detectada pelo
// :append seguinte também começar deslocada, então o erro se repete pra
// TODO mundo a partir daí. Agora nunca usa :append em Musicas: calcula a
// próxima linha livre com uma leitura SEM cache (readValuesFresh — o cache
// de 15s pode não ver uma escrita feita por outra instância do Worker),
// confere que a linha está vazia de verdade antes de escrever (a proteção
// contra sobrescrita que o :append dava, ver "Nosotros"), e grava com
// updateValues num range A{n}:Y{n} explícito, que nunca desloca coluna.
async function gravarLinhaMusicasNaPosicao(
  linhaAlvo: number,
  values: GoogleSheetRow,
): Promise<void> {
  const linhaAtual = await googleSheetsService.principal.readValuesFresh(
    "Musicas",
    `A${linhaAlvo}:ZZ${linhaAlvo}`,
  );
  if ((linhaAtual?.[0] || []).some((c) => String(c ?? "").trim() !== "")) {
    throw new Error(
      `Linha ${linhaAlvo} de Musicas não está vazia — escrita abortada pra não sobrescrever dado real.`,
    );
  }
  await googleSheetsService.principal.ensureRowCapacity("Musicas", linhaAlvo);
  const ok = await googleSheetsService.principal.updateValues(
    "Musicas",
    `A${linhaAlvo}:Y${linhaAlvo}`,
    [values],
  );
  if (!ok) {
    throw new Error(
      `Falha ao gravar a linha ${linhaAlvo} de Musicas (updateValues falhou após as tentativas).`,
    );
  }
  // Confirma lendo a linha de volta antes de seguir pros charts/D1 (ver
  // "IT'S OVER", EMP999) — leitura sem cache e sem fallback GViz (que
  // ignora o range e compararia com a célula A1, acusando falha falsa).
  const confirmacao = await googleSheetsService.principal.readValuesFresh(
    "Musicas",
    `H${linhaAlvo}:H${linhaAlvo}`,
  );
  const tituloGravado = (confirmacao?.[0]?.[0] || "").trim();
  const tituloEsperado = String(values[7] || "").trim();
  if (!tituloGravado || tituloGravado !== tituloEsperado) {
    throw new Error(
      `Gravou na linha ${linhaAlvo} de Musicas, mas a releitura não confirma (esperado "${tituloEsperado}", achado "${tituloGravado}").`,
    );
  }
}

async function proximaLinhaLivreMusicas(): Promise<number> {
  // A:ZZ inteiro (não só H): uma linha deslocada por bug antigo do :append
  // tem H vazio mas conteúdo mais à direita — conta como ocupada.
  const rows = await googleSheetsService.principal.readValuesFresh("Musicas");
  return rows.length + 1;
}

// Linha de "Musicas" de um lançamento avulso que falhou no meio: mesmo
// título, mesmo criador, sem Código único (Z) e sem referência (Y — opção
// c copia o código de outra música). Devolve a ÚLTIMA (a mais recente).
export async function acharMusicaOrfaDoLancamento(
  fullTitle: string,
  jogadorId: string,
): Promise<{ rowIndex: number; topicId: string } | null> {
  const rows = await googleSheetsService.principal.readValuesFresh("Musicas", "A1:Z20000");
  const alvo = normalizeComparison(fullTitle);
  const criador = (jogadorId || "").trim();
  for (let i = rows.length - 1; i >= 1; i--) {
    const r = rows[i] || [];
    if (normalizeComparison(r[7] || "") !== alvo) continue;
    if ((r[25] || "").trim() || (r[24] || "").trim()) continue;
    if (normalizeComparison(r[23] || "") === "sim") continue;
    if ((r[6] || "").trim() !== criador) continue;
    const topicId = (r[1] || "").trim();
    if (!topicId) continue;
    return { rowIndex: i + 1, topicId };
  }
  return null;
}

// Regrava A:Y de uma linha que JÁ é deste lançamento (ver
// acharMusicaOrfaDoLancamento) — nunca usar pra linha de outra música.
async function regravarLinhaMusicas(linha: number, values: GoogleSheetRow): Promise<number> {
  const ok = await googleSheetsService.principal.updateValues("Musicas", `A${linha}:Y${linha}`, [values]);
  if (!ok) throw new Error(`Falha ao regravar a linha ${linha} de Musicas.`);
  return linha;
}

export async function appendRowMusicasSeguro(values: GoogleSheetRow): Promise<number> {
  return withWriteLock("gestao:musicas-append", async () => {
    const linhaAlvo = await proximaLinhaLivreMusicas();
    await gravarLinhaMusicasNaPosicao(linhaAlvo, values);
    return linhaAlvo;
  });
}

// Linha A:X de "Musicas" para uma faixa INÉDITA de álbum — extraída de
// processarFaixasDoAlbum para o pre-save em passos (presaveLancamento/)
// gravar exatamente a mesma linha, uma faixa por vez. Pura (sem I/O).
export function montarLinhaMusicasFaixaInedita(p: {
  dataFormatada: string;
  faixa: TrackItemPayload;
  artistaAlbum: string;
  albumFullTitle: string;
  capaUrl: string;
  jogadorId: string;
  trackTopicId: string;
  weeksOverride?: string;
}): { songTitle: string; linha: GoogleSheetRow; pendente: boolean } {
  const { dataFormatada, faixa, artistaAlbum, albumFullTitle, capaUrl, jogadorId, trackTopicId, weeksOverride } = p;
  const participantesLimpos = (faixa.participantes || []).filter(Boolean);
  const tituloFaixaSemPrefixoDuplicado = dedupeArtistPrefix(faixa.titulo, artistaAlbum);
  const songTitle = tituloFaixaSemPrefixoDuplicado.includes(" - ")
    ? tituloFaixaSemPrefixoDuplicado
    : `${artistaAlbum} - ${tituloFaixaSemPrefixoDuplicado}`;
  const pendente = !faixa.abrirTopico;
  const linha: GoogleSheetRow = [
    dataFormatada, // A - Data de lançamento
    trackTopicId, // B - ID do tópico (só se abrir tópico próprio)
    faixa.mediaUrl || "", // C - ID do arquivo (link do Drive ou YouTube)
    capaUrl || "", // D - Capa da música
    faixa.letra || "", // E - Letra
    trackTopicId, // F - Comentários para
    jogadorId || "", // G - ID do Criador
    songTitle, // H - Nome da música
    faixa.tipoSingle || "TRACKLIST ALBUM", // I - TIPO DE SINGLE
    faixa.tipoMusica || "SOLO", // J - TIPO DE MÚSICA
    albumFullTitle, // K - ALBUM
    weeksOverride || "", // L - WEEKS
    "", // M - WEEKS VIDEO
    artistaAlbum, // N - ACT PRINCIPAL
    participantesLimpos[0] || "", // O - ARTISTA 2
    participantesLimpos[1] || "", // P - ARTISTA 3
    participantesLimpos[2] || "", // Q - ARTISTA 4
    participantesLimpos[3] || "", // R - ARTISTA 5
    participantesLimpos[4] || "", // S - ARTISTA 6
    "", // T - GÊNERO
    String(faixa.num || ""), // U - Ordem
    "", // V - Metacritic por jogador
    "", // W - Média Metacritic
    pendente ? "Sim" : "Não", // X - Pendente?
  ];
  return { songTitle, linha, pendente };
}

// Processa a lista de faixas de um álbum (criação ou substituição): faixa
// existente vincula na aba Musicas/EDIÇÃO CHARTS; faixa inédita registra do
// zero em Musicas + REGISTRO DE MÚSICA, pendente até virar tópico próprio.
export async function processarFaixasDoAlbum(
  faixas: TrackItemPayload[],
  albumFullTitle: string,
  artistaAlbum: string,
  capaUrl: string,
  jogadorId: string,
  dataFormatada: string,
  // Só pra álbum retroativo: WEEKS (EDIÇÃO CHARTS!F) de cada faixa nova
  // começa igual ao NÚMERO DE SEMANAS do álbum, em vez de "1". Lançamento
  // normal nunca passa isso.
  weeksOverride?: string,
  // "ID do tópico" do álbum (já no formato que o D1 usa como id) — pra
  // linkar album_id na faixa espelhada, já na criação.
  albumId?: string,
) {
  const resultadosFaixasExistentes: { titulo: string; ok: boolean; criada: boolean }[] = [];
  let faixasIneditasEsperadas = 0;
  let faixasIneditasGravadas = 0;
  // Uma entrada por faixa inédita, com as três gravações que a tornam real.
  // Quem chama usa isso pra NUNCA mais dizer "sucesso" com faixa fantasma.
  const estadoFaixas: FaixaGravada[] = [];
  // Código único de cada faixa inédita (com num/disco/título como vieram do
  // front) — devolvido pro front salvar o foco das faixas lançadas como single.
  const codigosFaixasIneditas: {
    num: number;
    disco: number;
    titulo: string;
    codigoUnico: string;
  }[] = [];

  // BUG REAL encontrado (álbum retroativo de 12 faixas publicando só 5):
  // a versão antiga lia H2:H50000 (quase 50 mil células) TODA VEZ que era
  // chamada, pra achar a próxima linha livre — um álbum de N faixas
  // inéditas disparava N leituras gigantes seguidas, estourando o limite
  // de requisições por minuto da API do Sheets. Trocado por appendRow
  // nativo (:append, range restrito a "A:Y" — ver appendRowMusicasSeguro
  // acima pro motivo do range restrito) — cada chamada é UMA requisição
  // só (sem leitura prévia nenhuma), mais barata que o esquema de cursor
  // antigo E sem o risco de sobrescrita que motivou a troca de volta pro
  // :append (ver "Nosotros" sumiu, DERBY/Cowboy Fresh, 2026-10-29/30).
  //
  // BUG REAL confirmado de novo em produção (migração retroativa do álbum
  // "Marco - NeuroDance", 2026-11-06, 4 faixas pendentes seguidas): mesmo
  // restrito a "A:Y", o :append nativo às vezes AINDA escreve fora de
  // posição — as 4 linhas vieram com os dados espalhados bem além da
  // coluna Y (nome da música em branco na H, texto da faixa aparecendo em
  // colunas tipo AB/AC), igual ao bug já visto e corrigido em "INFOS
  // ACTS" no mesmo dia: a heurística de "tabela" do Sheets erra em abas
  // com dados esparsos mais à direita, mesmo com o range explícito. A
  // releitura de confirmação pegou certo (abortou, não deixou passar
  // batido), mas a causa raiz só se resolve nunca mais usando :append
  // aqui — calcula a linha alvo UMA VEZ antes do loop (nextRow) e grava
  // com updateValues num range A{linha}:Y{linha} explícito, que nunca
  // deixa o Sheets adivinhar coluna nenhuma; o cursor avança só em
  // memória entre as faixas do mesmo álbum, sem reler o "fim da planilha"
  // de novo a cada chamada (evitaria também qualquer atraso de
  // consistência entre uma escrita e a leitura seguinte).
  let proximaLinhaMusicas: number | null = null;
  async function appendRowMusicasComCursor(values: GoogleSheetRow): Promise<number> {
    return withWriteLock("gestao:musicas-append", async () => {
      if (proximaLinhaMusicas === null) {
        proximaLinhaMusicas = await proximaLinhaLivreMusicas();
      }
      const linhaAlvo = proximaLinhaMusicas;
      // Mesma blindagem de appendRowMusicasSeguro (ver comentário lá):
      // confere linha vazia, grava em range explícito e relê sem cache.
      await gravarLinhaMusicasNaPosicao(linhaAlvo, values);
      proximaLinhaMusicas = linhaAlvo + 1;
      return linhaAlvo;
    });
  }

  for (const faixa of faixas) {
    if (!faixa.inedita) {
      // Faixa existente, selecionada na busca da aba Pontos.
      try {
        const resultado = await vincularFaixaExistenteAoAlbum(
          faixa.titulo,
          albumFullTitle,
          faixa.num,
          artistaAlbum,
          jogadorId,
          dataFormatada,
        );
        resultadosFaixasExistentes.push({
          titulo: faixa.titulo,
          ok: resultado.musicasOk,
          criada: resultado.criada,
        });
        // Segunda saída MUDA do mesmo bug: vincularFaixaExistenteAoAlbum
        // devolve musicasOk:false SEM lançar (faixa já em 5 álbuns, ou a
        // linha nova de fallback também falhou) e publicarAlbum nem olhava
        // esse resultado — o álbum dizia "sucesso" e ainda logava o total
        // PEDIDO de faixas. É o caminho das faixas de repertório antigo, que
        // é como o "Clara Kant - pré-flourish" juntava 9 das 13 faixas.
        if (!resultado.musicasOk) {
          registrarLogSistema({
            categoria: "Falha de escrita",
            oQueAconteceu: `Faixa existente #${faixa.num} ("${faixa.titulo}") não foi vinculada ao álbum "${albumFullTitle}" — ela não aparece na tracklist nem conta pro álbum.`,
            onde: "processarFaixasDoAlbum",
            causaProvavel:
              "Título não bateu com nenhuma linha de Musicas, a faixa já pertence a 5 álbuns (K + ALBUM 2-5 cheios) ou a gravação falhou por quota/timeout do Google Sheets.",
            comoResolver:
              "Confira o título exato em Musicas!H e vincule de novo por Gestão → Editar Lançamentos (ou escreva o álbum num slot livre de ALBUM 2-5 na linha da faixa).",
          }).catch(() => {});
        }
      } catch (faixaErr) {
        console.warn("[processarFaixasDoAlbum] Erro ao vincular faixa existente:", faixaErr);
        resultadosFaixasExistentes.push({ titulo: faixa.titulo, ok: false, criada: false });
        registrarLogSistema({
          categoria: "Falha de escrita",
          oQueAconteceu: `Faixa existente #${faixa.num} ("${faixa.titulo}") deu erro ao ser vinculada ao álbum "${albumFullTitle}" — ela não entrou na tracklist.`,
          onde: "processarFaixasDoAlbum",
          causaProvavel: "Erro transiente do Google Sheets (quota/timeout) durante o lançamento.",
          comoResolver:
            "Vincule a faixa de novo por Gestão → Editar Lançamentos depois que a planilha voltar ao normal.",
          detalheTecnico: faixaErr instanceof Error ? faixaErr.message : String(faixaErr),
        }).catch(() => {});
      }
      continue;
    }

    // Faixa inédita.
    const participantesLimpos = (faixa.participantes || []).filter(Boolean);
    const abrirTopico = !!faixa.abrirTopico;
    const trackTopicId = abrirTopico
      ? `musica_${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${faixa.num}`
      : "";
    const { songTitle, linha: linhaMusicas, pendente: faixaPendente } = montarLinhaMusicasFaixaInedita({
      dataFormatada,
      faixa,
      artistaAlbum,
      albumFullTitle,
      capaUrl,
      jogadorId,
      trackTopicId,
      weeksOverride,
    });
    const pendente = faixaPendente ? "Sim" : "Não";

    faixasIneditasEsperadas++;
    // Estado desta faixa nas TRÊS gravações que a tornam real (Musicas +
    // EDIÇÃO CHARTS + Código único) — ver faixasDoAlbumIntegridade.ts.
    const estadoFaixa: FaixaGravada = {
      num: faixa.num,
      titulo: songTitle,
      musicasOk: false,
      edicaoChartsOk: false,
      codigoUnico: "",
    };
    estadoFaixas.push(estadoFaixa);
    let faixaRowIndex: number | null = null;
    try {
      faixaRowIndex = await appendRowMusicasComCursor(linhaMusicas);
      estadoFaixa.musicasOk = true;
      faixasIneditasGravadas++;
      if (trackTopicId) {
        upsertMidiaD1({
          id: trackTopicId,
          tipo: "musica",
          titulo: songTitle,
          artista: artistaAlbum,
          featArtistas: participantesLimpos.length ? participantesLimpos : undefined,
          audioUrl: faixa.mediaUrl || null,
          capaUrl: capaUrl || null,
          letra: faixa.letra || null,
          dataLancamento: dataFormatada,
          idCriador: jogadorId || null,
          comentariosPara: trackTopicId,
          albumId: albumId || null,
          trackOrder: faixa.num || null,
          pendente: pendente === "Sim",
        }).catch(() => {});
      }
    } catch (faixaErr) {
      console.warn(
        "[processarFaixasDoAlbum] Erro ao registrar faixa inédita em Musicas:",
        faixaErr,
      );
      // Antes essa falha só existia num console.warn — invisível pra
      // qualquer um aqui fora. Faixa #N de um álbum simplesmente sumia sem
      // deixar rastro nenhum (nem aba LOGS, nem resposta pro jogador que o
      // frontend de fato mostrasse).
      registrarLogSistema({
        categoria: "Falha de escrita",
        oQueAconteceu: `Faixa #${faixa.num} ("${faixa.titulo}") do álbum "${albumFullTitle}" não foi gravada em Musicas.`,
        onde: "processarFaixasDoAlbum",
        causaProvavel:
          "Provavelmente limite de requisições da API do Google Sheets (álbum com muitas faixas inéditas seguidas).",
        comoResolver: "Relance essa faixa manualmente depois, ou publique o álbum de novo com menos faixas por vez.",
        detalheTecnico: faixaErr instanceof Error ? faixaErr.message : String(faixaErr),
      }).catch(() => {});
      continue;
    }

    // Toda faixa inédita de álbum entra em EDIÇÃO CHARTS já na criação do
    // álbum, pendente ou não — são esses dados que alimentam a fórmula de
    // vendas do álbum. O que muda quando a faixa está pendente é só que
    // INFOS MÚSICAS (capa pro chart puxar) fica de fora até ela virar
    // lançamento de verdade (ver publicarFaixaPendenteController, que
    // atualiza tipo e data na MESMA linha em vez de criar uma nova).
    //
    // BUG REAL confirmado em produção (2026-11-11, álbum "Samantha Cooper -
    // WELL, IT'S OVER" lançado via pre-save com só 3 das 11 faixas
    // cadastradas, SEM nenhum log de falha): esse trecho inteiro (daqui até
    // o fim do bloco, chamada a registrarFaixaNosCharts + cópia do Código
    // único + espelho D1) ficava FORA do try/catch da faixa (que só cobria
    // o appendRow em Musicas, acima). A mesma janela de horário tinha uma
    // enxurrada de "Quota exceeded"/erro 524 nos LOGS (Google Sheets sob
    // rate-limit) — exatamente o tipo de falha transiente que esse
    // registrarFaixaNosCharts (uma escrita em EDIÇÃO CHARTS) também sofre.
    // Uma exceção aqui saía do try/catch de cima, atravessava inteiro o
    // `for` de processarFaixasDoAlbum sem ser pega em lugar nenhum — as
    // faixas seguintes nunca chegavam nem a tentar, e nada disso virava
    // log, porque não existe catch no caminho pra registrar. A faixa já
    // escrita em Musicas (appendRow já tinha rodado com sucesso) ficava sem
    // Código único/entrada em EDIÇÃO CHARTS, mas isso é MUITO melhor que a
    // faixa (e todas as seguintes) sumirem inteiramente sem rastro. Agora
    // cada faixa tem seu próprio try/catch completo — uma falha aqui loga
    // e segue pra próxima faixa, nunca aborta o álbum inteiro.
    try {
      const edicaoChartsRowIndex = await registrarFaixaNosCharts({
        dataFormatada,
        songTitle,
        tipoSingle: faixa.tipoSingle || "TRACKLIST ALBUM",
        tipoMusica: faixa.tipoMusica || "SOLO",
        album: albumFullTitle,
        artistaPrincipal: artistaAlbum,
        participantes: participantesLimpos,
        capaUrl,
        pendente: pendente === "Sim",
        weeksOverride,
      });
      // Mesma cópia de Código único feita em createSongController — sem
      // isso, faixa inédita de álbum nunca tinha o código pra cruzar com
      // comentários/REGISTRO/Shop-Info-Visual.
      //
      // registrarFaixaNosCharts devolve null em falha SEM lançar (ver
      // registrarNaEdicaoCharts), então este `if` era uma saída MUDA: a
      // faixa ficava só em Musicas, sem linha de chart e sem código, e
      // ainda era contada como gravada. Foi o que aconteceu com a faixa 4
      // ("Clara Kant - Huntress") do álbum "Clara Kant - pré-flourish"
      // (25/11/2026) — três semanas sem ninguém ver. Agora toda saída
      // anota o estado da faixa (ver faixasDoAlbumIntegridade.ts) e o
      // caminho sem código usa garantirCodigoUnicoNaEdicaoCharts, que cai
      // pro código que a fórmula dá pra linha quando BD vem vazio (caso
      // Sparks) em vez de desistir calado.
      if (faixaRowIndex && edicaoChartsRowIndex) {
        const codigoGerado = await garantirCodigoUnicoNaEdicaoCharts(edicaoChartsRowIndex);
        estadoFaixa.edicaoChartsOk = true;
        estadoFaixa.codigoUnico = codigoGerado;
        if (codigoGerado) {
          codigosFaixasIneditas.push({
            num: faixa.num,
            disco: faixa.disco || 1,
            titulo: faixa.titulo,
            codigoUnico: codigoGerado,
          });
          await googleSheetsService.principal
            .updateValues("Musicas", `Z${faixaRowIndex}`, [[codigoGerado]])
            .catch((err) =>
              console.warn("[processarFaixasDoAlbum] Erro ao copiar Código único:", err),
            );

          // Espelho best-effort pra `musicas` D1 — igual createSongController,
          // só depois do Código único (PK) existir. Cobre também a faixa
          // PENDENTE (sem trackTopicId/tópico ainda): ela já tem código único
          // de verdade aqui, então entra no D1 com idTopico null (preenchido
          // depois por publicarFaixaPendenteController).
          upsertMusicaD1({
            codigoUnico: codigoGerado,
            idTopico: trackTopicId || null,
            titulo: songTitle,
            artista: artistaAlbum,
            artista2: participantesLimpos[0] || null,
            artista3: participantesLimpos[1] || null,
            artista4: participantesLimpos[2] || null,
            artista5: participantesLimpos[3] || null,
            artista6: participantesLimpos[4] || null,
            album: albumFullTitle,
            audioUrl: faixa.mediaUrl || null,
            capaUrl: capaUrl || null,
            letra: faixa.letra || null,
            tipoSingle: faixa.tipoSingle || "TRACKLIST ALBUM",
            tipoMusica: faixa.tipoMusica || "SOLO",
            dataLancamento: dataFormatada,
            weeks: weeksOverride ? Number(weeksOverride) || null : null,
            ordem: faixa.num || null,
            idCriador: jogadorId || null,
            comentariosPara: trackTopicId || null,
            pendente: pendente === "Sim",
          });
        }
      }
    } catch (chartsErr) {
      console.warn(
        "[processarFaixasDoAlbum] Erro ao registrar faixa inédita em EDIÇÃO CHARTS:",
        chartsErr,
      );
      registrarLogSistema({
        categoria: "Falha de escrita",
        oQueAconteceu: `Faixa #${faixa.num} ("${songTitle}") do álbum "${albumFullTitle}" foi gravada em Musicas, mas NÃO entrou em EDIÇÃO CHARTS (sem Código único) — provavelmente por um erro transiente do Google Sheets durante o lançamento.`,
        onde: "processarFaixasDoAlbum",
        causaProvavel:
          "Provavelmente limite de requisições da API do Google Sheets (quota) ou timeout temporário, na mesma janela de outras faixas/leituras.",
        comoResolver:
          "Confira a faixa em Musicas e, se faltando mesmo, relance a entrada em EDIÇÃO CHARTS manualmente ou peça pro Claude investigar.",
        detalheTecnico: chartsErr instanceof Error ? chartsErr.message : String(chartsErr),
      }).catch(() => {});
    }

    // Saída MUDA que deixou a faixa "Clara Kant - Huntress" fantasma por
    // três semanas: registrarFaixaNosCharts pode devolver null sem lançar
    // (então o catch acima nem roda) e lerCodigoUnicoGerado podia voltar
    // vazio. Nos dois casos a faixa já estava em Musicas e nada era dito.
    // Agora qualquer faixa incompleta vira log explícito, sempre.
    if (estadoFaixa.musicasOk && !faixaEstaCompleta(estadoFaixa)) {
      registrarLogSistema({
        categoria: "Falha de escrita",
        oQueAconteceu: `Faixa #${faixa.num} ("${songTitle}") do álbum "${albumFullTitle}" ${motivoIncompleta(estadoFaixa)} — ela existe em Musicas mas NÃO está publicada de verdade (fora dos charts e sem cruzar comentários).`,
        onde: "processarFaixasDoAlbum",
        causaProvavel:
          "Gravação em EDIÇÃO CHARTS devolveu falha sem exceção (quota/timeout do Google Sheets) ou a fórmula de BD não calculou a linha.",
        comoResolver:
          "Rode /api/gestao/admin/conferir-albuns pra ver o estado e repare a faixa (linha em EDIÇÃO CHARTS + Código único em Musicas!Z) antes de publicá-la.",
      }).catch(() => {});
    }
  }

  // Faixa incompleta NUNCA conta como gravada — era isso que fazia o álbum
  // responder "sucesso" com uma faixa a menos do que ele diz ter.
  const resumo = resumoDasFaixas(estadoFaixas);
  return {
    resultadosFaixasExistentes,
    faixasIneditasEsperadas,
    faixasIneditasGravadas: resumo.completas,
    faixasIncompletas: resumo.incompletas,
    avisoFaixas: resumo.mensagem,
    codigosFaixasIneditas,
  };
}

// Lista os álbuns já lançados na aba Albuns (planilha principal) — usado na
// busca de "qual álbum substituir". Coluna G = "Artista - Título", B = ID do
// tópico (chave), C = Capa, J = Encarte (URLs separadas por ", ").
// Monta a lista de `meus-albuns` a partir das linhas cruas da aba Albuns (cabeçalho na 0).
// `faixas` = quantas faixas a tracklist própria do álbum (M) tem, ou `null` quando ela não existe
// (álbum antigo): "não sei" nunca vira 0, que se confundiria com "álbum vazio". A tela de
// "Substituir nos Charts" usa isso pra mostrar "N faixas hoje" e numerar as novas a partir de N+1.
// A coluna M já vinha nesta mesma leitura da aba Albuns, que traz a linha inteira: o número não
// custa NENHUMA leitura de planilha a mais. (A frase não cita a chamada entre crases de propósito:
// a catraca `leituras-sem-faixa` conta o texto, comentário incluído, e a contaria como leitura nova.)
export function montarMeusAlbuns(rows: string[][]) {
  const albuns: {
    topicId: string;
    label: string;
    artist: string;
    title: string;
    capaUrl: string;
    encarte: string[];
    faixas: number | null;
  }[] = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const label = (row[6] || "").trim(); // G
    const topicId = (row[1] || "").trim(); // B
    if (!label || !topicId) continue;
    const sepIdx = label.indexOf(" - ");
    const naTracklist = lerTracklistAlbum(row).length;
    albuns.push({
      topicId,
      label,
      artist: sepIdx >= 0 ? label.slice(0, sepIdx).trim() : label,
      title: sepIdx >= 0 ? label.slice(sepIdx + 3).trim() : "",
      capaUrl: (row[2] || "").trim(), // C
      // Pra jogador poder ver/remover encarte já cadastrado antes de
      // trocar — sem isso, "Substituir Álbum" só sabia UPLOADAR encarte
      // novo, cego (nunca mostrava o que já existia nem dava pra tirar
      // uma imagem específica sem trocar todas).
      encarte: (row[9] || "")
        .split(",")
        .map((u: string) => u.trim())
        .filter(Boolean), // J
      faixas: naTracklist > 0 ? naTracklist : null, // M
    });
  }
  return albuns;
}

export async function getMeusAlbunsController(): Promise<Response> {
  try {
    const rows = await googleSheetsService.principal.readValues("Albuns");
    const albuns = montarMeusAlbuns(rows);
    return new Response(JSON.stringify({ success: true, data: albuns }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[getMeusAlbunsController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao buscar álbuns." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

// Lista as faixas de um álbum específico, em ordem — usado na tela de
// edição (Editar Lançamentos) pra permitir reordenar ou conferir o que já
// está vinculado antes de adicionar novas faixas. Resolve o título completo
// do álbum pelo ID do tópico (Albuns!B) e busca em Musicas por K igual.
export async function getAlbumFaixasController(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const topicId = (url.searchParams.get("topicId") || "").trim();
    if (!topicId) {
      return new Response(
        JSON.stringify({ success: false, error: "Parâmetro 'topicId' é obrigatório." }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    const albumRows = await googleSheetsService.principal.readValues("Albuns");
    const albumRow = albumRows.slice(1).find((r) => (r[1] || "").trim() === topicId);
    if (!albumRow) {
      return new Response(JSON.stringify({ success: false, error: "Álbum não encontrado." }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }
    const albumFullTitle = (albumRow[6] || "").trim();
    const albumNorm = normalizeComparison(albumFullTitle);

    // Tracklist própria do álbum (Albuns!M) — guarda a ORDEM (disco +
    // posição) de cada faixa, inclusive de faixa que pertence a mais de
    // um álbum ao mesmo tempo (ex: faixa do TRAINWRECK original que
    // também entra na Edição de Aniversário como Disco 1), o que a
    // coluna Musicas!K sozinha ("ALBUM", uma por faixa) não permitiria.
    //
    // A tracklist NÃO é mais a lista exclusiva de faixas: a pertinência
    // é a UNIÃO (tracklist OU colunas de álbum da faixa). Bug real de
    // 2026-12-18, álbum "Clara Kant - pré-flourish": o jogador renomeou
    // duas faixas e elas sumiram da lista do álbum, porque o título
    // guardado aqui é só texto e ninguém o sincronizava com o novo nome
    // (ver o mesmo comentário em montarAlbumDoCatalogo). Faixa fora da
    // tracklist entra pela coluna de álbum e é ordenada pela coluna
    // Ordem global de Musicas (U).
    const tracklist = lerTracklistAlbum(albumRow);
    const tracklistPorTitulo = new Map<string, { disco: number; ordem: number }>();
    for (const entry of tracklist) {
      tracklistPorTitulo.set(normalizeComparison(entry.titulo), {
        disco: entry.disco,
        ordem: entry.ordem,
      });
    }

    const musicasMatches = await googleSheetsService.principal.findRows("Musicas", (row) => {
      const tituloNorm = normalizeComparison(row[7]);
      if (tituloNorm && tracklistPorTitulo.has(tituloNorm)) return true;
      // Colunas de álbum da própria faixa: K (ALBUM) e AA-AD (ALBUM 2-5),
      // que é onde fica o vínculo quando a faixa já pertence a outro
      // álbum por K (ex: "Clara Kant - Huntress", de um Greatest Hits).
      return [row[10], row[26], row[27], row[28], row[29]].some(
        (celula) => normalizeComparison(celula) === albumNorm,
      );
    });

    const faixas = musicasMatches
      .map(({ rowIndex, row }) => {
        const tituloFaixa = row[7] || "";
        const daTracklist = tracklistPorTitulo.get(normalizeComparison(tituloFaixa));
        return {
          musicaRowIndex: rowIndex,
          titulo: tituloFaixa,
          ordem: daTracklist ? daTracklist.ordem : parseInt(row[20] || "999", 10) || 999,
          disco: daTracklist ? daTracklist.disco : 1,
          audioUrl: row[2] || "",
          letra: row[4] || "",
          letraSincronizada: row[30] || "",
          pendente: !(row[1] || "").trim(), // sem tópico (coluna B vazia) = pendente
          codigoUnico: (row[25] || "").trim(), // Z - Código único (o front lê o foco travado dele)
        };
      })
      .sort((a, b) => (a.disco - b.disco) || (a.ordem - b.ordem));

    return new Response(JSON.stringify({ success: true, data: { albumFullTitle, faixas } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[getAlbumFaixasController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao buscar faixas do álbum." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

// Grava/edita a letra (Musicas!E) de uma faixa já lançada — tanto pra uma
// música avulsa quanto pra uma faixa dentro de um álbum (mesma aba, mesma
// coluna, só muda de onde a tela chama).
export async function updateFaixaLetraController(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as {
      musicaRowIndex?: number;
      letra?: string;
      codigoUnico?: string;
      titulo?: string;
    };
    const musicaRowIndex = Number(body.musicaRowIndex);
    if (!musicaRowIndex || musicaRowIndex < 2) {
      return new Response(
        JSON.stringify({ success: false, error: "musicaRowIndex é obrigatório." }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }
    // A linha tem de ser a da faixa que a tela mostrou (caso "Troublemaker", ver linhaCerta.ts).
    const linha = (
      await googleSheetsService.principal
        .readValues("Musicas", `A${musicaRowIndex}:AE${musicaRowIndex}`)
        .catch(() => [])
    )[0];
    const erroLinha = erroDeLinha(body, identidadeDaMusica(linha));
    if (erroLinha) return respostaLinhaErrada(erroLinha);
    await googleSheetsService.principal.updateValues("Musicas", `E${musicaRowIndex}`, [
      [body.letra || ""],
    ]);
    await mirrorMusicaRowParaD1(musicaRowIndex);
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[updateFaixaLetraController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao gravar letra." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

// Grava a letra SINCRONIZADA (Musicas!AE, formato LRC "[mm:ss.cc]texto" por
// linha) de uma faixa — só o dono do artista da faixa pode fazer isso.
// Localiza a linha pelo ID do tópico (Musicas!B) em vez de exigir rowIndex
// do chamador, porque a tela de sincronização só tem acesso ao item do
// catálogo (que carrega telegramTopicId), não ao índice bruto da planilha.
export async function updateFaixaLetraSincronizadaController(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as {
      topicId?: string;
      musicaRowIndex?: number;
      telegramId?: string;
      lrc?: string;
      codigoUnico?: string;
      titulo?: string;
    };
    const topicId = normalizeText(body.topicId);
    const telegramId = normalizeText(body.telegramId);
    const rowIndexFromBody = Number(body.musicaRowIndex) || 0;
    if ((!topicId && rowIndexFromBody < 2) || !telegramId) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "musicaRowIndex ou topicId, e telegramId, são obrigatórios.",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    const rows = await googleSheetsService.principal.readValues("Musicas");
    // Preferimos o rowIndex direto quando informado (Estúdio de Sincronização
    // na Gestão) — funciona mesmo pra faixa de álbum sem tópico publicado
    // ainda (coluna B vazia), onde não existe topicId pra buscar por ele.
    const rowIndex =
      rowIndexFromBody >= 2
        ? rowIndexFromBody
        : rows.findIndex((r, i) => i > 0 && normalizeText(r[1]) === topicId) + 1;
    if (rowIndex < 2) {
      return new Response(JSON.stringify({ success: false, error: "Faixa não encontrada." }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Pelo tópico a linha já é a certa; pelo número, confere de quem ela é.
    if (rowIndexFromBody >= 2) {
      const erroLinha = erroDeLinha(
        { titulo: body.titulo, codigoUnico: body.codigoUnico, topicId },
        identidadeDaMusica(rows[rowIndex - 1]),
      );
      if (erroLinha) return respostaLinhaErrada(erroLinha);
    }

    // Coluna N (index 13) = ACT PRINCIPAL — mesmo mapeamento usado no resto
    // do arquivo pra achar o dono do artista da faixa.
    const artista = normalizeText(rows[rowIndex - 1][13]);
    const donoId = artista ? await getOwnerIdForArtist(artista) : "";
    if (!donoId || donoId !== telegramId) {
      return new Response(
        JSON.stringify({ success: false, error: "Só o dono do artista pode sincronizar a letra." }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      );
    }

    await googleSheetsService.principal.updateValues("Musicas", `AE${rowIndex}`, [
      [body.lrc || ""],
    ]);
    await mirrorMusicaRowParaD1(rowIndex);
    // +2 de prestígio pra quem sincroniza a letra da própria música — só na
    // gravação de verdade (LRC não vazio), pra não premiar quem só limpou a
    // sincronização.
    if (body.lrc) {
      await somarPrestigio({ telegramId }, "sincronizar_letra").catch(() => {});
    }
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[updateFaixaLetraSincronizadaController] Erro:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Erro ao gravar letra sincronizada.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

// Publica o tópico de uma faixa pendente (adicionada a um álbum sem "abrir
// tópico" no momento) — gera o topicId, grava nas colunas B e F de Musicas
// (mesmo par que createSongController usa pra faixa avulsa) e vira
// "Pendente? = Não". Só a partir daqui a faixa pode receber comentário.
// Mesma regra da faixa avulsa: soma prestígio e grava Audit Log em
// REGISTRO nesse momento — é aqui que ela vira conteúdo publicado de
// verdade, mesmo já estando no chart desde que foi adicionada ao álbum.
// GET /api/gestao/faixas-pendentes?artista=...
// Lista TODAS as faixas de álbum pendentes (sem tópico publicado ainda) de
// um artista, cruzando TODOS os álbuns dele de uma vez — antes, pra achar
// uma faixa pendente e publicar, era preciso abrir Editar > Álbuns > achar
// o álbum certo > rolar até a faixa. Botão próprio "Lançar Faixa de Álbum"
// em Gestão usa isso pra listar direto, sem precisar navegar álbum por
// álbum.
export async function getFaixasPendentesController(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const artista = (url.searchParams.get("artista") || "").trim();
    if (!artista) {
      return new Response(
        JSON.stringify({ success: false, error: "Parâmetro 'artista' é obrigatório." }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    const rows = await googleSheetsService.principal.readValues("Musicas");
    const normArtista = normalizeComparison(artista);
    const faixas: {
      musicaRowIndex: number;
      titulo: string;
      album: string;
      tipoSingleAtual: string;
      tipoMusicaAtual: string;
      audioUrl: string;
      capaUrl: string;
      letra: string;
      participantes: string[];
      codigoUnico: string;
    }[] = [];

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const titulo = (row[7] || "").trim(); // H - Nome da música
      const actPrincipal = (row[13] || "").trim(); // N - ACT PRINCIPAL
      const pendente = (row[23] || "").trim(); // X - Pendente?
      const album = (row[10] || "").trim(); // K - ALBUM

      if (!titulo || !album) continue; // só faixa de álbum, não single avulso
      if (normalizeComparison(pendente) !== "sim") continue;
      if (normalizeComparison(actPrincipal) !== normArtista) continue;

      faixas.push({
        musicaRowIndex: i + 1,
        titulo,
        album,
        tipoSingleAtual: (row[8] || "").trim(),
        tipoMusicaAtual: (row[9] || "").trim(),
        audioUrl: (row[2] || "").trim(), // C - ID do arquivo
        capaUrl: (row[3] || "").trim(), // D - Capa
        letra: (row[4] || "").trim(), // E - Letra
        // O-S - ARTISTA 2-6
        participantes: [row[14], row[15], row[16], row[17], row[18]]
          .map((v) => (v || "").trim())
          .filter(Boolean),
        codigoUnico: (row[25] || "").trim(), // Z - Código único
      });
    }

    return new Response(JSON.stringify({ success: true, data: faixas }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[getFaixasPendentesController] Erro:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Erro ao buscar faixas pendentes.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

export async function publicarFaixaPendenteController(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as {
      musicaRowIndex?: number;
      // Identidade da faixa que a tela mostrou (ver linhaCerta.ts).
      codigoUnico?: string;
      titulo?: string;
      nomeJogador?: string;
      jogadorId?: string;
      tipoSingle?: string;
      // Mesmas opções que um lançamento de música normal permite ajustar —
      // antes só dava pra escolher o tipo de single aqui; pedido explícito
      // pra ter paridade com a tela de "Nova Música" na hora de publicar
      // uma faixa de álbum pendente. Todos opcionais: undefined mantém o
      // que a faixa já tinha desde a criação do álbum.
      tipoMusica?: string;
      audioUrl?: string;
      capaUrl?: string;
      letra?: string;
      participantes?: string[];
    };
    const musicaRowIndex = Number(body.musicaRowIndex);
    const nomeJogador = (body.nomeJogador || "").trim();
    const jogadorId = (body.jogadorId || "").trim();
    const tipoSingleEscolhido = (body.tipoSingle || "").trim();
    const tipoMusicaEscolhido = (body.tipoMusica || "").trim();
    const audioUrlEscolhido = (body.audioUrl || "").trim();
    const capaUrlEscolhida = (body.capaUrl || "").trim();
    const letraEscolhida = typeof body.letra === "string" ? body.letra : undefined;
    const participantesEscolhidos = Array.isArray(body.participantes)
      ? body.participantes
          .map((p) => (p || "").trim())
          .filter(Boolean)
          .slice(0, 5)
      : undefined;

    if (!musicaRowIndex || musicaRowIndex < 2 || !nomeJogador) {
      return new Response(
        JSON.stringify({ success: false, error: "musicaRowIndex e nomeJogador são obrigatórios." }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    // BUG REAL corrigido aqui (reportado em produção, 2026-10 — letra
    // sincronizada de "I Am Hollywood" sumindo ao publicar): esse range só
    // ia até Y (índice 24), mas o código logo abaixo lê row[25] (Código
    // único), row[26-29] (ALBUM 2-5) e row[30] (Letra Sincronizada) — todos
    // SEMPRE undefined/vazio com esse range, não importa o que estivesse
    // de verdade na planilha. Código único "funcionava" por acaso (tinha
    // um fallback via EDIÇÃO CHARTS que mascarava o problema); letra
    // sincronizada não tinha fallback nenhum e era sempre perdida.
    const rows = await googleSheetsService.principal.readValues(
      "Musicas",
      `A${musicaRowIndex}:AE${musicaRowIndex}`,
    );
    const row = rows?.[0];
    if (!row) {
      return new Response(JSON.stringify({ success: false, error: "Faixa não encontrada." }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }
    // Trava de segurança: visto ao vivo (2026-10-16) um readValues de UMA
    // linha só devolver o texto do CABEÇALHO ("Código único") em vez do
    // valor real da linha pedida — causa não totalmente isolada (possível
    // particularidade da API do Sheets com range de linha única). Publicar
    // com esse dado corrompido gravaria "Código único" como se fosse o
    // código de verdade, quebrando EDIÇÃO CHARTS pra essa faixa igual o
    // bug que estamos corrigindo. Aborta alto e claro em vez de continuar
    // com dado óbviamente errado.
    if (normalizeComparison(row[25] || "") === "codigo unico") {
      console.error(
        "[publicarFaixaPendenteController] readValues devolveu texto de cabeçalho pra linha",
        musicaRowIndex,
        "— abortando.",
      );
      return new Response(
        JSON.stringify({
          success: false,
          error: "Falha ao ler os dados da faixa (tenta de novo em alguns segundos).",
        }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }
    const erroLinha = erroDeLinha(
      { titulo: body.titulo, codigoUnico: body.codigoUnico },
      identidadeDaMusica(row),
    );
    if (erroLinha) return respostaLinhaErrada(erroLinha);
    // "Já publicada" precisa ser decidido pela coluna X ("Pendente?"), não
    // pela B ("ID do tópico") — desde que createCommentController passou a
    // gerar um ID provisório pra permitir comentar numa faixa ainda
    // pendente (backfill na primeira interação, ver forumController.ts),
    // B pode estar preenchida SEM a faixa ter passado por aqui ainda. Se
    // esse guard continuasse olhando só a B, comentar numa faixa pendente
    // travava o "Publicar" de verdade pra sempre (recusava achando que já
    // tinha sido publicada, e código único/charts/INFOS MÚSICAS nunca
    // rodavam). Reaproveita o ID já gravado (se veio de um comentário
    // antes de publicar) em vez de gerar outro e reabrir o mesmo problema
    // de "dois códigos pra mesma faixa" que já aconteceu.
    const pendenteAtual = (row[23] || "").trim();
    if (normalizeComparison(pendenteAtual) !== "sim") {
      return new Response(
        JSON.stringify({ success: false, error: "Essa faixa já tem tópico publicado." }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    // BUG REAL corrigido aqui (mesma classe do fix em editController.ts):
    // Musicas!H podia ter perdido o prefixo "Artista - " (ex: editada antes
    // da publicação) — reconstrói sempre com o prefixo certo em vez de
    // confiar cegamente no que está salvo, pra não quebrar o match com
    // EDIÇÃO CHARTS por um dado historicamente corrompido.
    const artistaPrincipalRow = row[13] || "";
    const tituloSemPrefixo = dedupeArtistPrefix(row[7] || "", artistaPrincipalRow);
    const fullTitle = artistaPrincipalRow
      ? `${artistaPrincipalRow.trim()} - ${tituloSemPrefixo.trim()}`
      : tituloSemPrefixo;
    const topicId =
      (row[1] || "").trim() || `musica_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    await googleSheetsService.principal.updateValues("Musicas", `B${musicaRowIndex}`, [[topicId]]);
    await googleSheetsService.principal.updateValues("Musicas", `F${musicaRowIndex}`, [[topicId]]);
    await googleSheetsService.principal.updateValues("Musicas", `X${musicaRowIndex}`, [["Não"]]);
    // Auto-corrige H se o título salvo tinha perdido o prefixo (ver
    // comentário acima) — publicar é um bom momento pra consertar isso de
    // vez, já que a partir daqui o título precisa bater com EDIÇÃO CHARTS
    // pra sempre.
    if (fullTitle && fullTitle !== (row[7] || "")) {
      await googleSheetsService.principal
        .updateValues("Musicas", `H${musicaRowIndex}`, [[fullTitle]])
        .catch((err) =>
          console.warn("[publicarFaixaPendenteController] Erro ao corrigir título em Musicas:", err),
        );
    }

    // A linha em EDIÇÃO CHARTS já existe desde a criação do álbum (ver
    // processarFaixasDoAlbum) — publicar só atualiza tipo e data pra agora,
    // que é quando a faixa de fato passa a valer como lançamento, e libera
    // INFOS MÚSICAS (capa pro chart puxar), que até aqui ficava de fora.
    const dataFormatada = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
    // Tipo escolhido na hora de publicar (ex: virou "LEAD SINGLE") tem
    // prioridade — sem isso, publicar sempre reescrevia o mesmo tipo que a
    // faixa já tinha desde a criação do álbum ("TRACKLIST ALBUM"), o que não
    // refletia a intenção real de lançar aquela faixa como single.
    const tipoSingle = tipoSingleEscolhido || row[8] || "TRACKLIST ALBUM";
    const tipoMusica = tipoMusicaEscolhido || row[9] || "SOLO";
    if (tipoSingleEscolhido && tipoSingleEscolhido !== row[8]) {
      await googleSheetsService.principal
        .updateValues("Musicas", `I${musicaRowIndex}`, [[tipoSingle]])
        .catch((err) =>
          console.warn("[publicarFaixaPendenteController] Erro ao atualizar tipo em Musicas:", err),
        );
    }
    if (tipoMusicaEscolhido && tipoMusicaEscolhido !== row[9]) {
      await googleSheetsService.principal
        .updateValues("Musicas", `J${musicaRowIndex}`, [[tipoMusica]])
        .catch((err) =>
          console.warn("[publicarFaixaPendenteController] Erro ao atualizar tipo de música:", err),
        );
    }
    const audioFinal = audioUrlEscolhido || row[2] || "";
    if (audioUrlEscolhido && audioUrlEscolhido !== row[2]) {
      await googleSheetsService.principal
        .updateValues("Musicas", `C${musicaRowIndex}`, [[audioFinal]])
        .catch((err) =>
          console.warn("[publicarFaixaPendenteController] Erro ao atualizar áudio:", err),
        );
    }
    const capaFinal = capaUrlEscolhida || row[3] || "";
    if (capaUrlEscolhida && capaUrlEscolhida !== row[3]) {
      await googleSheetsService.principal
        .updateValues("Musicas", `D${musicaRowIndex}`, [[capaFinal]])
        .catch((err) =>
          console.warn("[publicarFaixaPendenteController] Erro ao atualizar capa:", err),
        );
    }
    if (letraEscolhida !== undefined && letraEscolhida !== row[4]) {
      await googleSheetsService.principal
        .updateValues("Musicas", `E${musicaRowIndex}`, [[letraEscolhida]])
        .catch((err) =>
          console.warn("[publicarFaixaPendenteController] Erro ao atualizar letra:", err),
        );
    }
    if (participantesEscolhidos !== undefined) {
      const padded = [0, 1, 2, 3, 4].map((i) => participantesEscolhidos[i] || "");
      await googleSheetsService.principal
        .updateValues("Musicas", `O${musicaRowIndex}:S${musicaRowIndex}`, [padded])
        .catch((err) =>
          console.warn("[publicarFaixaPendenteController] Erro ao atualizar participantes:", err),
        );
    }
    const edicaoChartsRowIndex = await atualizarFaixaNosChartsAoPublicar({
      fullTitle,
      tipoSingle,
      tipoMusica,
      dataFormatada,
      codigoUnico: (row[25] || "").trim() || undefined,
    });
    // BUG REAL corrigido aqui: antes, não achar a linha em EDIÇÃO CHARTS só
    // gerava um console.warn (nunca visível pra ninguém) e a resposta
    // continuava "success: true" — o tópico era criado normal, mas a faixa
    // ficava de fora dos charts pra sempre, sem ninguém saber até notar a
    // ausência dias depois (caso real: "I Am Hollywood" da Rayna). Agora
    // avisa explicitamente no retorno pro front mostrar, sem bloquear o
    // tópico que já foi criado de verdade (não dá pra desfazer isso, e o
    // tópico publicado é mais importante que travar a resposta).
    let avisoCharts = !edicaoChartsRowIndex
      ? "Tópico publicado, mas não achei a linha dessa faixa em EDIÇÃO CHARTS — fala com o suporte pra conferir os charts dela."
      : undefined;
    await registrarInfosMusicas({ fullTitle, capaUrl: capaFinal });
    // Mesma cópia de Código único feita na criação normal (createSongController)
    // — sem isso, uma faixa que nasceu pendente nunca teria o código pra
    // cruzar com comentários/REGISTRO/Shop-Info-Visual depois de publicada.
    let codigoUnicoFinal = (row[25] || "").trim();
    if (edicaoChartsRowIndex) {
      // garantirCodigoUnicoNaEdicaoCharts (e não lerCodigoUnicoGerado): quando
      // a ARRAYFORMULA de BD não calculou aquela linha (caso Sparks), cai pro
      // código que a fórmula daria em vez de voltar vazio.
      const codigoGerado = await garantirCodigoUnicoNaEdicaoCharts(edicaoChartsRowIndex);
      if (codigoGerado) {
        codigoUnicoFinal = codigoGerado;
        await googleSheetsService.principal
          .updateValues("Musicas", `Z${musicaRowIndex}`, [[codigoGerado]])
          .catch((err) =>
            console.warn("[publicarFaixaPendenteController] Erro ao copiar Código único:", err),
          );
      }
    }
    // Último `if` mudo desta família: sem Código único a faixa publicada não
    // entra nos charts, não cruza comentários/REGISTRO e nem sequer é
    // espelhada no D1 (o upsert abaixo é condicionado a ele). Antes isso
    // passava batido com "success: true".
    if (!codigoUnicoFinal) {
      registrarLogSistema({
        categoria: "Falha de escrita",
        oQueAconteceu: `Faixa "${fullTitle}" foi publicada (tópico criado) mas ficou SEM Código único — EDIÇÃO CHARTS linha ${edicaoChartsRowIndex ?? "não encontrada"}.`,
        onde: "publicarFaixaPendenteController",
        causaProvavel:
          "A linha da faixa em EDIÇÃO CHARTS não foi encontrada, ou a fórmula de BD não calculou naquela linha.",
        comoResolver:
          "Rode /api/gestao/admin/conferir-albuns e /api/gestao/admin/reparar-musicas-sem-codigo; confira a linha da faixa em EDIÇÃO CHARTS.",
      }).catch(() => {});
      avisoCharts =
        avisoCharts ||
        "Tópico publicado, mas essa faixa ficou sem Código único — fala com o suporte pra conferir os charts dela.";
    }

    // Espelho best-effort pra `musicas` D1 — essa faixa já existia lá desde
    // processarFaixasDoAlbum (pendente, idTopico null); aqui é um upsert de
    // verdade sobre a MESMA PK (codigoUnicoFinal), atualizando idTopico,
    // pendente=false e os campos que podem ter mudado na hora de publicar.
    if (codigoUnicoFinal) {
      upsertMusicaD1({
        codigoUnico: codigoUnicoFinal,
        idTopico: topicId,
        titulo: fullTitle,
        artista: row[13] || "",
        artista2: row[14] || null,
        artista3: row[15] || null,
        artista4: row[16] || null,
        artista5: row[17] || null,
        artista6: row[18] || null,
        album: row[10] || null,
        audioUrl: audioFinal || null,
        capaUrl: capaFinal || null,
        letra: letraEscolhida !== undefined ? letraEscolhida : row[4] || null,
        // BUG REAL corrigido aqui (reportado em produção, 2026-10): esse
        // upsert não passava letraSincronizada — como o UPDATE sobrescreve
        // TODAS as colunas sempre (ver buildMusicaUpsertStatement), isso
        // zerava no D1 qualquer sincronização de letra já feita durante a
        // edição do álbum (coluna AE do Sheets fica intacta, só o D1
        // perdia o dado). Preserva o que já estava em row[30].
        letraSincronizada: row[30] || null,
        tipoSingle,
        tipoMusica,
        dataLancamento: dataFormatada,
        weeks: 1, // mesma regra do reset em EDIÇÃO CHARTS!F ao publicar
        ordem: row[20] ? Number(row[20]) || null : null,
        idCriador: jogadorId || null,
        comentariosPara: topicId,
        pendente: false,
      });
    }

    // REGISTRO é só pra comentários de OUTROS jogadores (ver
    // forumController.ts) — publicar a própria faixa não é comentário.

    await somarPrestigio(
      { telegramId: jogadorId, usuario: nomeJogador },
      "publicar_lancamento",
    ).catch(() => {});

    // codigoUnico devolvido pro front conseguir salvar Shop/Info/Visual
    // (material extra) na hora de publicar, igual já faz "Nova Música" —
    // sem isso o front não tinha como saber qual código usar aqui.
    return new Response(
      JSON.stringify({
        success: true,
        data: { topicId, titulo: fullTitle, codigoUnico: codigoUnicoFinal },
        ...(avisoCharts ? { aviso: avisoCharts } : {}),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    );
  } catch (error: any) {
    console.error("[publicarFaixaPendenteController] Erro:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Erro ao publicar faixa pendente.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

export interface ReordenarFaixasPayload {
  // ID do tópico do álbum (Albuns!B) — com ele a ordem também é gravada na
  // tracklist do álbum (Albuns!M), que é de onde a tela de edição e a
  // página pública leem a ordem. Sem ele (chamador antigo) só Musicas!U.
  topicId?: string;
  // `titulo` = o que a tela mostrou naquela linha: a tracklist é regravada com o título da LINHA, então linha
  // trocada poria a música de outro artista no álbum (ver linhaCerta.ts).
  ordens: { musicaRowIndex: number; ordem: number; titulo?: string }[];
}

// Grava a nova ordem da tracklist de um álbum, vinda da tela de edição.
// Antes gravava SÓ Musicas!U — mas desde a tracklist por álbum (Albuns!M)
// a leitura vem de M, então a ordem nova "voltava" ao reabrir (caso Johny
// Slaver — Utopia, 2026-11-24). Agora:
// - Musicas!U continua sendo gravada (só as faixas que mudaram, em lote) e
//   espelhada no D1 — é a fonte da ordem de álbum antigo sem tracklist;
// - se o álbum TEM tracklist, Albuns!M é regravada inteira na ordem da tela
//   (planejarReordenacao/reordenarTracklist: deduplica títulos, mantém o
//   disco, preserva entradas órfãs no fim). Álbum sem tracklist continua
//   sem — ver PlanoReordenacao. A escrita em Albuns já é espelhada no D1.
export async function reordenarAlbumFaixasController(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as ReordenarFaixasPayload;
    const ordens = (body.ordens || [])
      .filter(({ musicaRowIndex }) => musicaRowIndex && musicaRowIndex >= 2)
      .sort((a, b) => a.ordem - b.ordem);
    const topicId = (body.topicId || "").trim();

    if (ordens.length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: "Nenhuma faixa informada para reordenar." }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    // Tudo que decide O QUE gravar é lido SEM cache e SEM fallback GViz
    // (readValuesFresh): o cache de 15s pode estar velho por escrita feita
    // em outra instância (ex.: faixa recém-adicionada sumiria da tracklist),
    // e o GViz ignora o range (devolveria a coluna A no lugar dos títulos).
    // A trava por álbum serializa com o "adicionar faixas", que também
    // regrava Albuns!M (ver substituirAlbumController).
    const executar = async (): Promise<Response | null> => {
      let albumRowIndex = -1;
      let tracklistAtual: TracklistEntry[] = [];
      if (topicId) {
        const colunasAlbum = await googleSheetsService.principal.readValuesFresh("Albuns", "A:M");
        for (let i = 1; i < colunasAlbum.length; i++) {
          if ((colunasAlbum[i][1] || "").trim() === topicId) {
            albumRowIndex = i + 1;
            tracklistAtual = lerTracklistAlbum(colunasAlbum[i]);
            break;
          }
        }
        if (albumRowIndex === -1) {
          return new Response(JSON.stringify({ success: false, error: "Álbum não encontrado." }), {
            status: 404,
            headers: { "Content-Type": "application/json" },
          });
        }
      }

      const maiorLinha = Math.max(...ordens.map((o) => o.musicaRowIndex));
      const linhasMusicas = await googleSheetsService.principal.readValuesFresh(
        "Musicas",
        `H1:U${maiorLinha}`,
      );
      for (const o of ordens) {
        const erroLinha = erroDeLinha(
          { titulo: o.titulo },
          { titulo: linhasMusicas[o.musicaRowIndex - 1]?.[0] },
        );
        if (erroLinha) return respostaLinhaErrada(erroLinha);
      }
      const plano = planejarReordenacao(ordens, linhasMusicas, tracklistAtual);

      if (plano.escritasU.length > 0) {
        await googleSheetsService.principal.updateValuesBatch(
          plano.escritasU.map(({ musicaRowIndex, ordem }) => ({
            sheetName: "Musicas",
            range: `U${musicaRowIndex}`,
            values: [[String(ordem)]],
          })),
        );
        for (const { musicaRowIndex } of plano.escritasU) await mirrorMusicaRowParaD1(musicaRowIndex);
      }
      if (plano.tracklistNova) {
        await googleSheetsService.principal.updateValues("Albuns", `M${albumRowIndex}`, [
          [JSON.stringify(plano.tracklistNova)],
        ]);
      }
      return null;
    };

    const erro = topicId
      ? await withWriteLock(`album-tracklist:${topicId}`, executar)
      : await executar();
    if (erro) return erro;

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[reordenarAlbumFaixasController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao reordenar faixas." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

export interface SubstituirAlbumPayload {
  albumTopicId: string;
  novaCapaUrl?: string;
  novosEncartesUrls?: string[];
  novasFaixas?: TrackItemPayload[];
  nomeJogador: string;
  jogadorId?: string;
  // Só usado por migrarAlbunsLegadosController, ao completar faixas que
  // faltaram numa migração anterior — data original do álbum legado, em
  // vez de hoje (padrão pra "Substituir álbum" de verdade, usado por
  // jogadores adicionando bônus a um álbum já lançado). Mesma regra pro
  // WEEKS de cada faixa nova.
  dataLancamento?: string;
  weeksOverride?: string;
}

// Núcleo de "Substituir álbum" (troca capa/encarte e/ou adiciona faixas a
// um álbum existente, sem duplicar o registro em Albuns nem em EDIÇÃO
// CHARTS ÁLBUNS) — extraído pra ser reaproveitado por
// migrarAlbunsLegadosController quando um álbum legado já foi migrado mas
// ficou incompleto (algumas faixas não entraram, geralmente por ter
// estourado o tempo de execução de uma migração com álbum grande demais).
export async function completarAlbumExistente(body: SubstituirAlbumPayload) {
  const {
    albumTopicId,
    novaCapaUrl = "",
    novosEncartesUrls,
    novasFaixas = [],
    nomeJogador,
    jogadorId = "",
    dataLancamento = "",
    weeksOverride,
  } = body;

  if (!albumTopicId || !nomeJogador) {
    throw new Error("Campos obrigatórios ausentes: albumTopicId, nomeJogador.");
  }

  const rows = await googleSheetsService.principal.readValues("Albuns");
  let rowIndex = -1;
  let albumFullTitle = "";
  for (let i = 1; i < rows.length; i++) {
    if ((rows[i][1] || "").trim() === albumTopicId.trim()) {
      rowIndex = i + 1;
      albumFullTitle = (rows[i][6] || "").trim();
      break;
    }
  }

  if (rowIndex === -1 || !albumFullTitle) {
    throw new Error("Álbum não encontrado.");
  }

  // Álbum de pre-save ainda sendo completado pelo lançamento em passos:
  // gravar faixa à mão agora duplicaria o que o cron ainda vai gravar (foi
  // assim que a Jessica Johnson ficou com 3 "Pretty Woman"). Se o D1 estiver
  // fora, não bloqueia (nunca trava a Gestão por infraestrutura).
  const { bloqueioPresave } = await import("./presaveLancamento/protecoes");
  const bloqueio = await bloqueioPresave(albumFullTitle).catch(() => null);
  if (bloqueio) {
    throw Object.assign(new Error(bloqueio), { status: 409 });
  }

  // Faixa inédita cujo título já existe neste álbum em Musicas: recusa em vez
  // de criar uma cópia (porta das 3 "Pretty Woman" da Jessica Johnson).
  // Leitura fresca: com cache/GViz uma faixa recém-gravada passaria batido.
  const ineditasNovas = novasFaixas.filter((f) => f.inedita !== false);
  if (ineditasNovas.length > 0) {
    const artistaDoAlbum = albumFullTitle.includes(" - ")
      ? albumFullTitle.slice(0, albumFullTitle.indexOf(" - ")).trim()
      : albumFullTitle;
    const albumNorm = normalizeComparison(albumFullTitle);
    const musicasRows = await googleSheetsService.principal.readValuesFresh("Musicas", "A1:AD50000");
    const titulosNoAlbum = new Set(
      musicasRows
        .slice(1)
        .filter((r) => [r[10], r[26], r[27], r[28], r[29]].some((a) => normalizeComparison(a || "") === albumNorm))
        .map((r) => normalizeComparison(r[7] || "")),
    );
    const repetidas = ineditasNovas
      .map((f) => {
        const semPrefixo = dedupeArtistPrefix(f.titulo, artistaDoAlbum);
        return semPrefixo.includes(" - ") ? semPrefixo : `${artistaDoAlbum} - ${semPrefixo}`;
      })
      .filter((t) => titulosNoAlbum.has(normalizeComparison(t)));
    if (repetidas.length > 0) {
      throw Object.assign(
        new Error(`Essas faixas já existem neste álbum (não criei cópias): ${repetidas.join(", ")}.`),
        { status: 409 },
      );
    }
  }

  const artistaAlbum = albumFullTitle.includes(" - ")
    ? albumFullTitle.slice(0, albumFullTitle.indexOf(" - ")).trim()
    : albumFullTitle;
  const nowStr = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const dataFormatada = /^\d{4}-\d{2}-\d{2}$/.test(dataLancamento)
    ? (() => {
        const [ano, mes, dia] = dataLancamento.split("-");
        return `${dia}/${mes}/${ano}`;
      })()
    : new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

  if (novaCapaUrl) {
    try {
      await googleSheetsService.principal.updateValues("Albuns", `C${rowIndex}`, [[novaCapaUrl]]);
    } catch (err) {
      console.warn("[substituirAlbumController] Erro ao atualizar capa:", err);
    }
  }

  // undefined = campo nem foi enviado (não mexe no encarte); [] enviado
  // de propósito = jogador removeu todo o encarte que tinha, precisa
  // conseguir limpar a coluna. Antes só gravava com length > 0, então
  // não tinha como esvaziar o encarte pela tela.
  if (novosEncartesUrls !== undefined) {
    try {
      await googleSheetsService.principal.updateValues("Albuns", `J${rowIndex}`, [
        [novosEncartesUrls.join(", ")],
      ]);
    } catch (err) {
      console.warn("[substituirAlbumController] Erro ao atualizar encarte:", err);
    }
  }

  let resultadosFaixasExistentes: { titulo: string; ok: boolean; criada: boolean }[] = [];
  let codigosFaixasIneditas: { num: number; disco: number; titulo: string; codigoUnico: string }[] =
    [];
  // Mesma porta do bug do pré-flourish, pelo outro lado: "adicionar faixa a
  // álbum já lançado" também joga fora o estado das faixas inéditas. Sem
  // isso, uma faixa que não entrou em EDIÇÃO CHARTS some calada DE NOVO e a
  // coluna E ainda é somada pelo número PEDIDO de faixas (não pelo gravado),
  // deixando o álbum dizendo ter mais faixas do que tem.
  let avisoFaixas: string | null = null;
  let faixasIneditasGravadas = 0;
  if (novasFaixas.length > 0) {
    ({ resultadosFaixasExistentes, codigosFaixasIneditas, avisoFaixas, faixasIneditasGravadas } =
      await processarFaixasDoAlbum(
        novasFaixas,
        albumFullTitle,
        artistaAlbum,
        novaCapaUrl,
        jogadorId,
        dataFormatada,
        weeksOverride,
        albumTopicId,
      ));
    // Só conta o que FICOU gravado de verdade.
    const existentesOk = resultadosFaixasExistentes.filter((f) => f.ok).length;
    const faixasGravadas = faixasIneditasGravadas + existentesOk;

    // Soma a quantidade de faixas novas ao total já registrado em
    // "EDIÇÃO CHARTS ÁLBUMS" (coluna E), em vez de sobrescrever.
    try {
      const edicaoMatches = await googleSheetsService.edicaoCharts.findRows(
        "EDIÇÃO CHARTS ÁLBUMS",
        (row) => (row[3] || "").trim().toLowerCase() === albumFullTitle.toLowerCase(),
      );
      for (const { rowIndex: edicaoRowIndex, row } of edicaoMatches) {
        const totalAtual = parseInt((row[4] || "0").replace(/\D/g, ""), 10) || 0;
        await googleSheetsService.edicaoCharts.updateValues(
          "EDIÇÃO CHARTS ÁLBUMS",
          `E${edicaoRowIndex}`,
          [[String(totalAtual + faixasGravadas)]],
        );
      }
    } catch (err) {
      console.warn("[substituirAlbumController] Erro ao atualizar EDIÇÃO CHARTS ÁLBUMS:", err);
    }

    // Mescla as faixas novas na tracklist JSON já existente em Albuns!M
    // (em vez de sobrescrever) — álbum antigo sem tracklist ainda (lido
    // como []) começa uma nova só com as faixas recém-adicionadas. Título
    // que já está na tracklist não entra de novo e faixa nova vai pro fim
    // do disco (mesclarTracklist) — antes concatenava e duplicava entradas.
    try {
      // Mesma trava e leitura sem cache do reordenar (ver
      // reordenarAlbumFaixasController): os dois regravam Albuns!M inteira.
      await withWriteLock(`album-tracklist:${albumTopicId.trim()}`, async () => {
        const [linhaAlbum] = await googleSheetsService.principal.readValuesFresh(
          "Albuns",
          `A${rowIndex}:M${rowIndex}`,
        );
        const tracklistAtual = lerTracklistAlbum(linhaAlbum);
        const novasEntries = construirTracklistEntries(novasFaixas, artistaAlbum);
        const tracklistFinal = mesclarTracklist(tracklistAtual, novasEntries);
        await googleSheetsService.principal.updateValues("Albuns", `M${rowIndex}`, [
          [JSON.stringify(tracklistFinal)],
        ]);
      });
    } catch (err) {
      console.warn("[substituirAlbumController] Erro ao mesclar tracklist (Albuns!M):", err);
    }
  }

  // REGISTRO é só pra comentários de OUTROS jogadores (ver
  // forumController.ts) — adicionar faixa/lançar conteúdo não é
  // comentário, então não gera mais registro aqui (correção de um
  // desenho anterior que tratava lançamento como se fosse comentário).

  const faixasCriadas = resultadosFaixasExistentes.filter((f) => f.criada).map((f) => f.titulo);
  const faixasFalhas = resultadosFaixasExistentes.filter((f) => !f.ok).map((f) => f.titulo);
  let mensagem = "Álbum atualizado com sucesso!";
  if (faixasCriadas.length > 0) {
    mensagem += ` Atenção: "${faixasCriadas.join('", "')}" não tinha registro individual (migração antiga) — foi criada como faixa pendente, sem tópico ainda; publique quando quiser abrir o tópico dela.`;
  }
  if (faixasFalhas.length > 0) {
    mensagem += ` Falha ao vincular: "${faixasFalhas.join('", "')}".`;
  }
  if (avisoFaixas) {
    mensagem += ` ${avisoFaixas}`;
  }

  return { titulo: albumFullTitle, mensagem, faixasCriadas, faixasFalhas, codigosFaixasIneditas };
}

// Controller para Substituir álbum já lançado — fina camada HTTP em cima
// de completarAlbumExistente.
export async function substituirAlbumController(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as SubstituirAlbumPayload;
    const data = await completarAlbumExistente(body);
    return new Response(JSON.stringify({ success: true, data }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[substituirAlbumController] Erro:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Erro ao substituir álbum.",
      }),
      { status: error?.status === 409 ? 409 : 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

// Escreve a linha do álbum em "EDIÇÃO CHARTS ÁLBUMS" (gera o Código único e
// copia pra Albuns!L) — extraído de publicarAlbum pra também ser chamado
// por migrarAlbunsLegadosController quando acha um álbum que já existe em
// "Albuns" mas ficou SEM entrada aqui (ex: essa escrita falhou/foi
// interrompida numa migração anterior, antes dessa proteção existir).
// Nunca lança erro — falha aqui não deve derrubar o resto do fluxo, só
// devolve "" de código.
export async function registrarAlbumNaEdicaoChartsAlbuns(params: {
  artistaAlbum: string;
  albumFullTitle: string;
  tipoAlbum: string;
  dataFormatada: string;
  numeroSemanas: number;
  numeroFaixas: number;
  albumRowIndexEmAlbuns?: number | null;
}): Promise<string> {
  const {
    artistaAlbum,
    albumFullTitle,
    tipoAlbum,
    dataFormatada,
    numeroSemanas,
    numeroFaixas,
    albumRowIndexEmAlbuns,
  } = params;
  // Trava de concorrência (ver writeLockService.ts, "bug da Rayna") — esta
  // função inteira (gerar Código único + achar linha livre + escrever +
  // copiar pra Albuns!L) precisa ser uma seção crítica única: foi
  // exatamente aqui (lançamento normal de álbum vs. migração de álbuns
  // legados rodando em paralelo, ambas via publicarAlbum) que a corrupção
  // real da linha 100 de "Albuns" aconteceu — o Código único de uma
  // chamada foi parar na coluna errada de uma linha que pertencia à
  // escrita concorrente.
  return withWriteLock("gestao:edicao-charts-albuns", async () => {
    try {
      const tipoNum = tipoAlbum.trim().toUpperCase() === "EP" ? "1" : "2";
      const codigoUnico = await gerarProximoCodigoUnico("EDIÇÃO CHARTS ÁLBUMS", "EMPALBM", 3);
      // NÃO usa appendRow/:append (confirmado ao vivo: faixa de coluna
      // explícita não impede o Sheets de pular pra longe por causa das
      // colunas de cálculo à direita). Acha a última linha com NOME DO ALBUM
      // de verdade (coluna D) e escreve direto na seguinte via updateValues.
      const albunsRows = await googleSheetsService.edicaoCharts.readValuesFresh(
        "EDIÇÃO CHARTS ÁLBUMS",
        "A2:D20000",
      );
      let ultimaLinhaComAlbum = 1;
      for (let i = 0; i < albunsRows.length; i++) {
        if ((albunsRows[i]?.[3] || "").trim()) ultimaLinhaComAlbum = i + 2;
      }
      const linhaAlvoAlbum = ultimaLinhaComAlbum + 1;
      const gravou = await googleSheetsService.edicaoCharts.updateValues(
        "EDIÇÃO CHARTS ÁLBUMS",
        `A${linhaAlvoAlbum}:R${linhaAlvoAlbum}`,
        [
          [
            artistaAlbum, // A - ARTISTA
            dataFormatada, // B - DATA DE LANÇAMENTO
            String(numeroSemanas), // C - NÚMERO DE SEMANAS
            albumFullTitle, // D - NOME DO ALBUM
            String(numeroFaixas), // E - NÚMERO DE FAIXAS
            tipoNum, // F - TIPO DE ÁLBUM (2 = Álbum/Deluxe, 1 = EP)
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "", // G-P (streams/vendas/certificação/multiplicador — calculados à parte)
            "", // Q - CÁLCULO 1
            codigoUnico, // R - Código único
          ],
        ],
      );
      // NÃO escreve a coluna S ("PRE-SAVE") aqui — isso é feito só pelo
      // chamador pre-save (processarLancamentosPreSaveScheduled, modo
      // "missao"), que já tem a fórmula real combinada (acumulado de fãs
      // da campanha) e escreve o valor numérico depois que o código único
      // existe. Lançamento manual via Gestão nunca toca essa coluna.
      // Como esse código é gerado pelo próprio app (não por fórmula), já
      // temos o valor em mãos — leva a mesma cópia pro catálogo (Albuns!L),
      // sem precisar reler nada.
      // updateValues devolve false (nunca lança) quando as tentativas falham:
      // sem a linha aqui o álbum não existe nos charts — não devolve código
      // nem copia para Albuns!L (senão quem chama acha que deu certo).
      if (!gravou) {
        console.warn(`[registrarAlbumNaEdicaoChartsAlbuns] Falha ao gravar "${albumFullTitle}" (linha ${linhaAlvoAlbum}).`);
        return "";
      }
      if (albumRowIndexEmAlbuns) {
        await googleSheetsService.principal
          .updateValues("Albuns", `L${albumRowIndexEmAlbuns}`, [[codigoUnico]])
          .catch((err) =>
            console.warn(
              "[registrarAlbumNaEdicaoChartsAlbuns] Erro ao copiar Código único pra Albuns!L:",
              err,
            ),
          );
      }
      return codigoUnico;
    } catch (err) {
      console.warn(
        "[registrarAlbumNaEdicaoChartsAlbuns] Erro ao gravar em EDIÇÃO CHARTS ÁLBUMS:",
        err,
      );
      return "";
    }
  });
}

// Núcleo do lançamento de álbum (normal ou retroativo) — extraído de
// createAlbumController pra ser reaproveitado por
// migrarAlbunsLegadosController (cada álbum legado antigo vira um álbum
// retroativo de verdade, com tópico no fórum e entrada nos charts). Lança
// erro em caso de validação/falha; quem chama decide como responder.
// Linha A:K de "Albuns" (acha a última linha com "Novo Nome" e escreve na
// seguinte, dentro da trava "gestao:edicao-charts-albuns" — ver o porquê em
// publicarAlbum). Extraída de publicarAlbum para o pre-save em passos.
// LANÇA se a escrita falhar: sem essa linha o álbum não existe de verdade.
export async function gravarLinhaAlbumEmAlbuns(p: {
  dataFormatada: string;
  albumTopicId: string;
  capaUrl: string;
  jogadorId: string;
  nomeJogador: string;
  albumFullTitle: string;
  encartesStr: string;
  tipoAlbum: string;
}): Promise<number> {
  return withWriteLock("gestao:edicao-charts-albuns", async () => {
    const albunsRowsAtuais = await googleSheetsService.principal.readValuesFresh("Albuns", "A2:G20000");
    let ultimaLinhaComAlbum = 1; // linha 1 = cabeçalho
    for (let i = 0; i < albunsRowsAtuais.length; i++) {
      if ((albunsRowsAtuais[i]?.[6] || "").trim()) ultimaLinhaComAlbum = i + 2;
    }
    const linhaAlvo = ultimaLinhaComAlbum + 1;
    const ok = await googleSheetsService.principal.updateValues("Albuns", `A${linhaAlvo}:K${linhaAlvo}`, [
      [
        p.dataFormatada, // A - Data de lançamento
        p.albumTopicId, // B - ID do tópico
        p.capaUrl || "", // C - Capa
        p.albumTopicId, // D - Comentários para / Referente ao tópico
        p.jogadorId || "", // E - ID do Criador
        p.nomeJogador, // F - Nome do criador
        p.albumFullTitle, // G - Novo Nome
        "", // H - Metacritic por jogador
        "", // I - Média Metacritic
        p.encartesStr, // J - Encarte
        p.tipoAlbum, // K - Tipo (EP/Álbum/Deluxe)
      ],
    ]);
    if (!ok) throw new Error(`Falha ao gravar o álbum "${p.albumFullTitle}" em Albuns (linha ${linhaAlvo}).`);
    return linhaAlvo;
  });
}

export async function publicarAlbum(body: CreateAlbumPayload) {
  const {
    tituloAlbum,
    artistaAlbum,
    tipoAlbum = "Álbum",
    capaUrl,
    encartesUrls = [],
    nomeJogador,
    jogadorId = "",
    faixas = [],
    dataLancamento = "",
  } = body;

  if (!tituloAlbum || !artistaAlbum || !nomeJogador) {
    throw new Error("Campos obrigatórios ausentes: tituloAlbum, artistaAlbum, nomeJogador.");
  }

  const retroativo = /^\d{4}-\d{2}-\d{2}$/.test(dataLancamento);
  const nowStr = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const dataFormatada = retroativo
    ? (() => {
        const [ano, mes, dia] = dataLancamento.split("-");
        return `${dia}/${mes}/${ano}`;
      })()
    : new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const numeroSemanas = retroativo ? calcularSemanasRetroativas(dataLancamento) : 1;
  // Álbum retroativo: toda faixa entra pendente, mesmo que o front tenha
  // mandado abrirTopico=true — decisão do usuário: relançar (abrir tópico
  // próprio) é uma ação separada, feita depois via publicarFaixaPendente.
  const faixasFinal = retroativo ? faixas.map((f) => ({ ...f, abrirTopico: false })) : faixas;
  // Mesma rede de segurança contra "Artista - Artista - Título" das
  // demais categorias.
  const albumArtistPrefix = `${artistaAlbum} - `;
  const tituloAlbumLimpo = tituloAlbum.toLowerCase().startsWith(albumArtistPrefix.toLowerCase())
    ? tituloAlbum.slice(albumArtistPrefix.length).trim()
    : tituloAlbum;
  const albumFullTitle = `${artistaAlbum} - ${tituloAlbumLimpo}`;
  const encartesStr = encartesUrls.join(", ");
  const albumTopicId = `album_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  // 1. Gravar Álbum na planilha principal PRIMEIRO — antes de processar
  // qualquer faixa. Ordem invertida de propósito: antes o álbum era
  // gravado só DEPOIS das faixas, então uma falha aqui (SEM engolir
  // erro — se isso falhar, o álbum não existe de verdade no app) deixava
  // pra trás faixas "órfãs" em Musicas/EDIÇÃO CHARTS, associadas a um
  // álbum que nunca chegou a existir de fato (foi exatamente o que
  // aconteceu com o álbum "SANTISSIMA" da Emma — as faixas gravaram,
  // essa gravação falhou, e o álbum nunca apareceu no catálogo). Com o
  // álbum gravado primeiro, se ISSO falhar não sobra faixa nenhuma pra
  // trás; se o que falhar for uma faixa individual depois, o álbum já
  // existe e só fica com menos faixas (degradação já tratada abaixo via
  // faixasIneditasFalharam), never o inverso.
  // NÃO usa appendRow/:append aqui — mesmo problema real já visto e
  // corrigido pra "EDIÇÃO CHARTS ÁLBUMS" (ver comentário em
  // registrarAlbumNaEdicaoChartsAlbuns abaixo: "confirmado ao vivo: faixa
  // de coluna explícita não impede o Sheets de pular pra longe por causa
  // das colunas de cálculo à direita") e a causa raiz CONFIRMADA das
  // corrupções reais de "Albuns" linha 100 (Rayna) e linha 101 (Max
  // Gorghan/FOLLIA, via pre-save): o algoritmo de detecção de "tabela" do
  // :append da API do Sheets escaneia a linha INTEIRA (não só A:K) pra
  // achar a próxima linha livre — colunas à direita de K (ex: L em
  // diante, preenchidas por cópia do Código único ou por alguma fórmula
  // auto-calculada) fazem o Sheets achar que a linha candidata "já tem
  // dado" e começar a escrever os 11 valores a partir da PRIMEIRA coluna
  // livre que ele encontra (ex: J), deslocando a linha inteira 9 posições
  // pra direita — não é uma corrida entre duas chamadas, é o próprio
  // :append tomando a decisão errada de onde começar a escrever, mesmo
  // com um range explícito "A:K". Fix: acha a última linha com "Novo
  // Nome" de verdade (coluna G, índice 6) e escreve direto nessa linha+1
  // via updateValues (range fixo A:K, nunca deslocável) — mesmo padrão já
  // usado em registrarAlbumNaEdicaoChartsAlbuns.
  //
  // Trava de concorrência (ver writeLockService.ts, "bug da Rayna") —
  // continua necessária: duas chamadas quase simultâneas (lançamento
  // normal de álbum concorrendo com migrarAlbunsLegadosController/pre-save
  // automático, que também chamam publicarAlbum) ainda podiam calcular a
  // MESMA "última linha livre" e escrever uma por cima da outra. Usa a
  // MESMA chave de registrarAlbumNaEdicaoChartsAlbuns porque os dois
  // escrevem na mesma linha em sequência (aqui, depois Albuns!L lá) —
  // tem que ser uma seção crítica única, não duas travas separadas que
  // ainda deixariam a janela entre elas desprotegida.
  const albumRowIndexNovo = await gravarLinhaAlbumEmAlbuns({
    dataFormatada,
    albumTopicId,
    capaUrl,
    jogadorId,
    nomeJogador,
    albumFullTitle,
    encartesStr,
    tipoAlbum,
  });
  upsertMidiaD1({
    id: albumTopicId,
    tipo: "album",
    titulo: albumFullTitle,
    artista: artistaAlbum,
    capaUrl: capaUrl || null,
    dataLancamento: dataFormatada,
    idCriador: jogadorId || null,
    comentariosPara: albumTopicId,
    encarteUrl: encartesStr || null,
    tipoAlbum,
  }).catch(() => {});

  // 2. Gravar em "EDIÇÃO CHARTS ÁLBUMS" (edicaoCharts) — aba separada da
  // "EDIÇÃO CHARTS" usada pelas faixas, confirmada via dump ao vivo. Já
  // inclui o "Código único" (coluna R, padrão EMPALBM001, EMPALBM002...)
  // — antes essa coluna ficava sempre em branco pra álbum lançado pelo
  // app, só os legados/manuais tinham código.
  const codigoUnicoAlbum = await registrarAlbumNaEdicaoChartsAlbuns({
    artistaAlbum,
    albumFullTitle,
    tipoAlbum,
    dataFormatada,
    numeroSemanas,
    numeroFaixas: faixasFinal.length,
    albumRowIndexEmAlbuns: albumRowIndexNovo,
  });

  // 3. Processar cada faixa (existente ou inédita) — só depois do álbum
  // já existir de verdade em "Albuns".
  const resultadoFaixas = await processarFaixasDoAlbum(
    faixasFinal,
    albumFullTitle,
    artistaAlbum,
    capaUrl,
    jogadorId,
    dataFormatada,
    retroativo ? String(numeroSemanas) : undefined,
    albumTopicId,
  );
  const {
    faixasIneditasEsperadas,
    faixasIneditasGravadas,
    codigosFaixasIneditas,
    avisoFaixas,
    resultadosFaixasExistentes: resultadosExistentes,
  } = resultadoFaixas;
  // publicarAlbum IGNORAVA resultadosFaixasExistentes por completo: faixa de
  // repertório antigo que não vinculava sumia sem aviso nenhum, e o log de
  // "Ação concluída" ainda anunciava o total PEDIDO de faixas. Era por isso
  // que os LOGS de 25/11 (pré-flourish, 13 pedidas x 4 reais) pareciam
  // tranquilos.
  const existentesFalharam = resultadosExistentes.filter((f) => !f.ok).map((f) => f.titulo);

  // Grava a tracklist (disco+ordem por faixa, dentro DESTE álbum) em
  // Albuns!M — ver TracklistEntry. Não bloqueia o lançamento se falhar
  // (o álbum já existe de verdade nesse ponto); getAlbumFaixasController
  // cai de volta pro fallback (Musicas!U) se a coluna ficar vazia.
  try {
    const tracklist = construirTracklistEntries(faixasFinal, artistaAlbum);
    await googleSheetsService.principal.updateValues("Albuns", `M${albumRowIndexNovo}`, [
      [JSON.stringify(tracklist)],
    ]);
  } catch (err) {
    console.warn("[publicarAlbum] Erro ao gravar tracklist (Albuns!M):", err);
  }

  // REGISTRO é só pra comentários de OUTROS jogadores (ver
  // forumController.ts) — lançar o próprio álbum não é comentário.

  await somarPrestigio(
    { telegramId: jogadorId, usuario: nomeJogador },
    "publicar_lancamento",
  ).catch(() => {});

  // Se alguma faixa inédita falhou ao gravar, o álbum FOI registrado (ele
  // existe), mas com menos faixas do que o pedido — avisa isso na
  // resposta em vez de dizer "sucesso" sem ressalva, pra não esconder
  // faixa que sumiu silenciosamente.
  const faixasIneditasFalharam = faixasIneditasEsperadas - faixasIneditasGravadas;

  // Conta o que de fato ficou gravado, não o que foi pedido.
  const faixasGravadas =
    faixasIneditasGravadas + (resultadosExistentes.length - existentesFalharam.length);
  registrarLogSistema({
    categoria: "Ação concluída",
    oQueAconteceu: `Álbum "${albumFullTitle}" lançado por ${artistaAlbum} (${faixasGravadas} de ${faixasFinal.length} faixa(s) gravada(s)${retroativo ? ", retroativo" : ""}).`,
    onde: "createAlbumController",
  }).catch(() => {});
  if (faixasGravadas < faixasFinal.length) {
    registrarLogSistema({
      categoria: "Falha de escrita",
      oQueAconteceu: `Álbum "${albumFullTitle}" ficou com ${faixasGravadas} de ${faixasFinal.length} faixa(s): ${[
        faixasIneditasFalharam > 0 ? `${faixasIneditasFalharam} inédita(s)` : "",
        existentesFalharam.length ? `existentes "${existentesFalharam.join('", "')}"` : "",
      ]
        .filter(Boolean)
        .join(" e ")} não entraram.`,
      onde: "publicarAlbum",
      causaProvavel:
        "Falha transiente do Google Sheets (quota/timeout) durante o lançamento, ou título de faixa existente que não bate com Musicas!H.",
      comoResolver:
        "Rode /api/gestao/admin/conferir-albuns e recadastre as faixas que faltam por Gestão → Editar Lançamentos.",
    }).catch(() => {});
  }

  return {
    titulo: albumFullTitle,
    artista: artistaAlbum,
    totalFaixas: faixasFinal.length,
    faixasIneditasGravadas,
    faixasIneditasEsperadas,
    codigoUnico: codigoUnicoAlbum,
    codigosFaixasIneditas,
    faixasGravadas,
    faixasExistentesFalharam: existentesFalharam,
    mensagem:
      faixasGravadas < faixasFinal.length
        ? `Álbum registrado com ${faixasGravadas} de ${faixasFinal.length} faixa(s) — confira e adicione de novo as que faltam.${
            existentesFalharam.length
              ? ` Não vinculou: "${existentesFalharam.join('", "')}".`
              : ""
          }${avisoFaixas ? ` ${avisoFaixas}` : ""}`
        : "Álbum e faixas registrados com sucesso!",
  };
}

// Controller para Criar / Registrar Álbum
export async function createAlbumController(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as CreateAlbumPayload;
    const data = await publicarAlbum(body);
    return new Response(JSON.stringify({ success: true, data }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[createAlbumController] Erro:", error);
    // Sem isso, um álbum que falha aqui não deixa rastro nenhum no LOGS
    // didático — só um console.error que ninguém vê depois do fato. Foi
    // assim que um álbum sumiu sem explicação nenhuma pra investigar.
    registrarLogSistema({
      categoria: "Falha de escrita",
      oQueAconteceu: `Falha ao lançar álbum: ${error.message || "erro desconhecido"}.`,
      onde: "createAlbumController",
      detalheTecnico: error.stack || error.message || String(error),
    }).catch(() => {});
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Erro ao processar lançamento de álbum.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

// Controller para Upload de Capa / Encartes no Google Drive
export async function uploadDriveController(request: Request): Promise<Response> {
  try {
    let fileName = "";
    let mimeType = "image/jpeg";
    let base64Data = "";
    let folderType: UploadFolderType = "musica";

    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file") as File | null;
      fileName = String(formData.get("fileName") || file?.name || `file_${Date.now()}.jpg`);
      folderType = (formData.get("folderType") as any) || "musica";
      mimeType = file?.type || "image/jpeg";

      // Defesa em profundidade — o front já barra vídeo grande demais antes
      // de tentar o upload (ver MAX_VIDEO_SIZE_MB em social.tsx, mesmo
      // teto), mas um arquivo gigante aqui (base64 já fica uns 33% maior, e
      // tudo isso vira uma única string gigante na memória do Worker antes
      // de ir pro Drive) pode travar sem erro nenhum voltar pro navegador.
      // Rejeitar com uma mensagem clara é melhor que deixar a requisição
      // morrer no meio do caminho. 95MB fica logo abaixo do teto de 100MB
      // de corpo de requisição do Cloudflare Workers, com folga pro
      // overhead do multipart.
      const MAX_UPLOAD_BYTES = 95 * 1024 * 1024; // 95MB
      if (file && file.size > MAX_UPLOAD_BYTES) {
        return new Response(
          JSON.stringify({
            success: false,
            error: `Arquivo de ${(file.size / (1024 * 1024)).toFixed(0)}MB é grande demais (máximo 95MB). Envie um arquivo menor.`,
          }),
          { status: 413, headers: { "Content-Type": "application/json" } },
        );
      }

      if (file && file.size > 0) {
        const arrayBuffer = await file.arrayBuffer();
        base64Data = Buffer.from(arrayBuffer).toString("base64");
      }
    } else {
      const body = (await request.json().catch(() => ({}))) as UploadPayload;
      fileName = body.fileName || "";
      mimeType = body.mimeType || "image/jpeg";
      base64Data = body.base64Data || "";
      folderType = body.folderType || "musica";
    }

    if (!fileName && !base64Data) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Arquivo ou dados do upload são obrigatórios.",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    const folderId =
      folderType === "album"
        ? DRIVE_FOLDERS.albuns
        : folderType === "musicVideo"
          ? DRIVE_FOLDERS.musicVideos
          : folderType === "video"
            ? DRIVE_FOLDERS.videos
            : folderType === "musicaAudio"
              ? DRIVE_FOLDERS.musicasAudio
              : folderType === "socialPosts"
                ? DRIVE_FOLDERS.socialPosts
                : folderType === "socialStories"
                  ? DRIVE_FOLDERS.socialStories
                  : folderType === "socialAvatars"
                    ? DRIVE_FOLDERS.socialAvatars
                    : folderType === "socialNews"
                      ? DRIVE_FOLDERS.socialNews
                      : folderType === "playerAvatars"
                        ? DRIVE_FOLDERS.playerAvatars
                        : folderType === "artistPhotos"
                          ? DRIVE_FOLDERS.artistPhotos
                          : folderType === "playlistTracks"
                            ? DRIVE_FOLDERS.playlistTracks
                            : folderType === "tvChatGifs"
                              ? DRIVE_FOLDERS.tvChatGifs
                              : folderType === "turnes" || folderType === "redCarpet"
                                ? // Sem pasta própria ainda — reaproveita a de
                                  // posts sociais (mesmo padrão do artistPhotos
                                  // acima) até existir uma pasta dedicada.
                                  DRIVE_FOLDERS.socialPosts
                                : folderType === "acervo"
                                  ? DRIVE_FOLDERS.acervo
                                  : folderType === "materiaisMusica"
                                    ? DRIVE_FOLDERS.materiaisMusica
                                    : folderType === "materiaisAlbum"
                                      ? DRIVE_FOLDERS.materiaisAlbum
                                      : folderType === "performanceAward"
                                        ? // Sem pasta própria ainda — reaproveita a de
                                          // Music Videos (mesmo padrão do "videos" acima).
                                          DRIVE_FOLDERS.musicVideos
                                        : DRIVE_FOLDERS.musicas;

    // BUG REAL corrigido aqui (reportado em produção — TED/"nostalgic
    // traveller" e outros antes dela, mesmo padrão sempre): quando
    // base64Data chegava vazio (arquivo não foi lido de verdade no
    // navegador, FormData sem o campo "file", etc.), esse endpoint
    // devolvia `success: true` com um LINK DA PASTA inteira do Drive no
    // lugar do arquivo — a pessoa via "sucesso" no upload, mas o que
    // ficava salvo como URL da faixa era a pasta, não o arquivo, e a
    // reprodução sempre falhava depois, sem nenhuma mensagem clara
    // explicando o que deu errado. Agora isso é um erro explícito, nunca
    // mais um "sucesso" fingido.
    if (!base64Data) {
      // Esse branch nunca gravava em LOGS (categoria "Falha de escrita") —
      // era um ponto cego de verdade: se isso continuasse acontecendo (ex:
      // FileReader falhando num arquivo de vídeo grande, ou o campo "file"
      // vindo vazio do FormData em alguns navegadores/condições de rede),
      // não tinha nenhum rastro acessível além do 400 que o jogador via na
      // hora — impossível confirmar se é raro ou recorrente sem isso.
      registrarLogSistema({
        categoria: "Falha de escrita",
        oQueAconteceu: `Upload de "${fileName || "(sem nome)"}" (folderType=${folderType}) chegou vazio — nenhum arquivo de verdade foi enviado pro Drive.`,
        onde: "gestaoController.uploadMidiaController",
        causaProvavel:
          "O navegador não conseguiu ler o arquivo de verdade antes de enviar (FileReader falhou, ou o campo 'file' do FormData chegou vazio) — comum em arquivos grandes de vídeo numa conexão instável.",
        comoResolver: "Tente selecionar o arquivo de novo; se persistir, teste noutra rede/navegador e avise com o tamanho do arquivo.",
        detalheTecnico: `fileName=${fileName} mimeType=${mimeType} folderType=${folderType}`,
      }).catch(() => {});
      return new Response(
        JSON.stringify({
          success: false,
          error:
            "Nenhum arquivo foi recebido de verdade (upload vazio) — tente selecionar o arquivo de novo.",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }
    const fileUrl = await uploadFileToDrive(fileName, folderId, mimeType, base64Data);

    return new Response(
      JSON.stringify({
        success: true,
        data: {
          fileName,
          fileUrl,
          folderType,
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (error: any) {
    console.error("[uploadDriveController] Erro:", error);
    // Registro didático — cobre falhas ANTES de chegar em uploadFileToDrive
    // (parse de FormData/JSON, arquivo grande demais, exceção inesperada no
    // próprio controller) que o log de dentro de uploadFileToDrive não
    // alcança. Reportado: upload de álbum falhando com "tentativas
    // esgotadas" sem log nenhum — se a falha é aqui em cima, é porque nunca
    // chegou nem a tentar o Drive de fato.
    registrarLogSistema({
      categoria: "Erro do app",
      oQueAconteceu: "Falha no upload de arquivo (/api/gestao/upload) antes de tentar enviar pro Drive.",
      onde: "uploadDriveController",
      causaProvavel:
        "Erro ao processar a requisição (parse de FormData/JSON, arquivo grande demais, ou exceção inesperada) — ver detalhe técnico.",
      comoResolver: "Copie o detalhe técnico e mande pro Claude investigar a causa exata.",
      detalheTecnico: error?.message || String(error),
    }).catch(() => {});
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Falha ao enviar o arquivo para o Google Drive.",
      }),
      { status: 502, headers: { "Content-Type": "application/json" } },
    );
  }
}

// GET /api/gestao/admin/diagnostico-musica?titulo=... — one-off de
// diagnóstico: procura por título (contém, case/acento-insensível) em
// Musicas (catálogo) e em EDIÇÃO CHARTS (aba real de cálculo dos charts),
// pra descobrir por que uma música cadastrada não aparece nos charts —
// caso mais comum: entrou em Musicas mas nunca foi registrada em EDIÇÃO
// CHARTS (silenciosamente, se registrarNaEdicaoCharts falhar) ou foi
// cadastrada como opção (c) "não é lançamento próprio" (referência a
// outra música, nunca ganha linha própria em EDIÇÃO CHARTS de propósito).
export async function diagnosticoMusicaController(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const titulo = normalizeText(url.searchParams.get("titulo") || "");
  if (!titulo) {
    return new Response(JSON.stringify({ success: false, error: "titulo é obrigatório." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  const alvo = normalizeComparison(titulo);

  const [musicasRows, edicaoChartsRows] = await Promise.all([
    googleSheetsService.principal.readValues("Musicas").catch(() => []),
    googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS").catch(() => []),
  ]);

  const emMusicas = musicasRows
    .slice(1)
    .map((r, i) => ({ linha: i + 2, row: r }))
    .filter(({ row }) => normalizeComparison(row[7] || "").includes(alvo))
    .map(({ linha, row }) => ({
      linha,
      titulo: row[7] || "",
      tipoSingle: row[8] || "",
      tipoMusica: row[9] || "",
      album: row[10] || "",
      pendente: row[23] || "",
      referencia: row[24] || "",
      codigoUnico: row[25] || "",
    }));

  const emEdicaoCharts = edicaoChartsRows
    .slice(1)
    .map((r, i) => ({ linha: i + 2, row: r }))
    .filter(({ row }) => normalizeComparison(row[1] || "").includes(alvo))
    .map(({ linha, row }) => ({
      linha,
      titulo: row[1] || "",
      tipoSingle: row[2] || "",
      tipoMusica: row[3] || "",
      album: row[4] || "",
      weeks: row[5] || "",
      codigoUnico: row[55] || "",
    }));

  return new Response(JSON.stringify({ success: true, data: { emMusicas, emEdicaoCharts } }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

// GET /api/gestao/admin/backfill-vinculo-video?musicaVinculada=...&data=DD/MM/AAAA
// — conserta retroativamente um vídeo já publicado ANTES da correção em
// resolverLinhaEdicaoCharts: acha a linha mais recente em "Music Videos"
// cuja coluna P (música vinculada) contenha o nome dado, e repete os
// mesmos dois passos que createVideoController faz na hora de publicar
// (copiar Código único pra Music Videos!U, marcar a caixinha em "Pontos")
// — só quando ainda estiverem faltando, nunca sobrescreve o que já existe.
export async function backfillVinculoVideoController(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const musicaVinculada = (url.searchParams.get("musicaVinculada") || "").trim();
  const dataFormatada = (url.searchParams.get("data") || "").trim();
  if (!musicaVinculada || !dataFormatada) {
    return new Response(
      JSON.stringify({ success: false, error: "musicaVinculada e data são obrigatórios." }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  const alvo = normalizeComparison(musicaVinculada);
  const musicVideosRows = await googleSheetsService.principal.readValues("Music Videos");
  const candidatos = musicVideosRows
    .slice(1)
    .map((r, i) => ({ linha: i + 2, row: r }))
    .filter(({ row }) => normalizeComparison(row[15] || "").includes(alvo));

  if (candidatos.length === 0) {
    return new Response(
      JSON.stringify({
        success: false,
        error: `Nenhuma linha em Music Videos com "${musicaVinculada}" na coluna de música vinculada.`,
      }),
      { status: 404, headers: { "Content-Type": "application/json" } },
    );
  }
  const { linha } = candidatos[candidatos.length - 1];

  const resultado: {
    linhaMusicVideos: number;
    codigoUnicoCopiado: boolean;
    pontosMarcado: boolean;
    aviso?: string;
  } = {
    linhaMusicVideos: linha,
    codigoUnicoCopiado: false,
    pontosMarcado: false,
  };

  try {
    const linhaEdicaoCharts = await resolverLinhaEdicaoCharts(musicaVinculada);
    if (!linhaEdicaoCharts?.codigoUnico) {
      resultado.aviso = `Não achei "${musicaVinculada}" em EDIÇÃO CHARTS (nem por Código único) — nada foi gravado.`;
      return new Response(JSON.stringify({ success: true, data: resultado }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const uAtual = (musicVideosRows[linha - 1]?.[20] || "").trim();
    if (!uAtual) {
      await googleSheetsService.principal.updateValues("Music Videos", `U${linha}`, [
        [linhaEdicaoCharts.codigoUnico],
      ]);
      resultado.codigoUnicoCopiado = true;
    } else {
      resultado.aviso = `Music Videos!U${linha} já tinha valor ("${uAtual}") — não sobrescrevi.`;
    }

    resultado.pontosMarcado = await marcarVideoclipeNaPontos(
      linhaEdicaoCharts.titulo,
      dataFormatada,
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err.message || "Falha no backfill." }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    );
  }

  return new Response(JSON.stringify({ success: true, data: resultado }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

// GET /api/gestao/admin/fix-vernissage-edicao-charts — one-off: "Rayna -
// Vernissage" entrou em Musicas (linha 453, pendente) quando foi
// selecionada como faixa "existente" pro álbum sem nunca ter sido
// cadastrada antes — esse caminho (vincularFaixaExistenteAoAlbum) nunca
// criava a linha correspondente em EDIÇÃO CHARTS (bug corrigido nesse
// mesmo commit), então a música nunca apareceu nos charts mesmo estando
// no catálogo. Cria a linha faltante agora e copia o Código único gerado
// de volta pra Musicas!Z, mesmo padrão usado na criação normal.
export async function adminFixVernissageEdicaoChartsController(): Promise<Response> {
  const musicasRows = await googleSheetsService.principal.readValues("Musicas");
  const rowIndex = musicasRows.findIndex(
    (r, i) =>
      i > 0 && normalizeComparison(r[7] || "") === normalizeComparison("Rayna - Vernissage"),
  );
  if (rowIndex === -1) {
    return new Response(
      JSON.stringify({ success: false, error: '"Rayna - Vernissage" não encontrada em Musicas.' }),
      {
        status: 404,
        headers: { "Content-Type": "application/json" },
      },
    );
  }
  const row = musicasRows[rowIndex];
  const dataFormatada = (row[0] || "").trim();
  const fullTitle = (row[7] || "").trim();
  const tipoSingle = (row[8] || "").trim() || "TRACKLIST ALBUM";
  const tipoMusica = (row[9] || "").trim() || "SOLO";
  const album = (row[10] || "").trim();
  const artistaPrincipal = (row[13] || "").trim();

  // Já corrigido / já existe — não duplica se rodar de novo.
  const jaExiste = await googleSheetsService.edicaoCharts.findRows(
    "EDIÇÃO CHARTS",
    (r) => normalizeComparison(r[1] || "") === normalizeComparison(fullTitle),
  );
  if (jaExiste.length > 0) {
    return new Response(JSON.stringify({ success: true, data: { jaExistia: true } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  const edicaoChartsRowIndex = await registrarNaEdicaoCharts({
    dataFormatada,
    fullTitle,
    tipoSingle,
    tipoMusica,
    album,
    artistaPrincipal,
  });
  if (!edicaoChartsRowIndex) {
    return new Response(
      JSON.stringify({ success: false, error: "Falha ao gravar em EDIÇÃO CHARTS." }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    );
  }

  const codigoUnico = await lerCodigoUnicoGerado(edicaoChartsRowIndex);
  if (codigoUnico) {
    await googleSheetsService.principal.updateValues("Musicas", `Z${rowIndex + 1}`, [
      [codigoUnico],
    ]);
  }

  return new Response(
    JSON.stringify({ success: true, data: { edicaoChartsRowIndex, codigoUnico } }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}
