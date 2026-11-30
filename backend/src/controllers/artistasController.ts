import {
  googleSheetsService,
  normalizeHeader,
  normalizeText,
  normalizeComparison,
  dedupeHeaders,
} from "../services/googleSheetsService";
import { registrarLogSistema } from "../services/logSistemaService";
import { existeSoundtrack } from "../services/soundtracksService";
import { cachedRead } from "../services/shortCache";
import { withWriteLock } from "../services/writeLockService";
import { getCatalogoDb, type D1DatabaseLike } from "../services/catalogoDbService";
import {
  buscarArtista,
  carregarArtistas,
  gravarPerfil,
  importacaoFeitaEmCache,
  registrarArtistaNovo,
  type CamposEditaveis,
} from "../services/artistasD1";
import { semAcentoMaiusculo } from "../services/chartsD1/artistas";
import { copiaEmSegundoPlano, ERRO_SO_DONO, permissaoDeEdicao } from "./artistasPerfilController";

type Ctx = { waitUntil: (promise: Promise<unknown>) => void };

/**
 * Espelho D1 de artistas pronto (importação única já feita; marca em cache
 * de 5 min, sem CREATE TABLE por requisição)? Só então os
 * endpoints antigos de perfil passam por ele; antes disso (estreia, ou sem
 * D1 no ambiente) seguem o caminho anterior. Depois da importação, nada
 * aqui lê a INFOS ACTS.
 */
async function espelhoPronto(): Promise<D1DatabaseLike | null> {
  const db = getCatalogoDb();
  if (!db) return null;
  try {
    return (await importacaoFeitaEmCache(db)) ? db : null;
  } catch (e) {
    console.warn("[artistasController] Não deu para conferir o espelho D1 de artistas:", e);
    return null;
  }
}

const JSON_UTF8 = { "Content-Type": "application/json; charset=utf-8" };

/** Endpoints antigos de foto/bio/capa pelo espelho: dono/admin, mesmo formato de resposta ({ success, error? }). */
async function gravarPeloEspelho(
  db: D1DatabaseLike,
  request: Request,
  nome: string,
  campos: CamposEditaveis,
  ctx?: Ctx,
): Promise<Response> {
  const artista = await buscarArtista(db, nome);
  if (!artista) {
    return new Response(JSON.stringify({ success: false, error: "Artista não encontrado." }), { status: 404, headers: JSON_UTF8 });
  }
  const permissao = await permissaoDeEdicao(request, artista);
  if (!permissao.ok) {
    return new Response(JSON.stringify({ success: false, error: ERRO_SO_DONO }), { status: 403, headers: JSON_UTF8 });
  }
  const r = await gravarPerfil(db, artista.idUnico, campos, permissao.ehAdmin, copiaEmSegundoPlano(db, ctx));
  if (!r.ok) {
    return new Response(JSON.stringify({ success: false, error: r.erro }), { status: r.status, headers: JSON_UTF8 });
  }
  return new Response(JSON.stringify({ success: true }), { status: 200, headers: JSON_UTF8 });
}

const ARTISTAS_SHEET = "ARTISTAS";
const USUARIOS_SHEET = "Usuários";

// Planilha usa "2.019.325,96" (ponto como separador de milhar) — mesmo
// parser usado no resto do backend pra números em formato BR.
function parseNumeroBR(v: string): number {
  const cleaned = normalizeText(v).replace(/\./g, "").replace(",", ".");
  return parseFloat(cleaned) || 0;
}

/**
 * Resolve um "usuario" (login) pro ID (telegram_id histórico), via a aba
 * Usuários — usado só quando a chamada vem com `usuario` em vez de
 * `telegramId` direto.
 */
async function resolveIdByUsuario(usuario: string): Promise<string> {
  const rawRows = await googleSheetsService.usuarios.readValues(USUARIOS_SHEET).catch(() => []);
  if (!rawRows || rawRows.length < 2) return "";
  const headers = dedupeHeaders(
    USUARIOS_SHEET,
    rawRows[0].map((h, i) => normalizeHeader(h) || `coluna_${i + 1}`),
  );
  const usuarioCol = headers.indexOf("usuario");
  const nomeCol = headers.indexOf("nome");
  const idCol = headers.indexOf("id");
  if (idCol === -1 || (usuarioCol === -1 && nomeCol === -1)) return "";
  const normUsuario = normalizeComparison(usuario);
  const row = rawRows
    .slice(1)
    .find(
      (r) =>
        (usuarioCol !== -1 && normalizeComparison(r[usuarioCol]) === normUsuario) ||
        (nomeCol !== -1 && normalizeComparison(r[nomeCol]) === normUsuario),
    );
  return row ? normalizeText(row[idCol]) : "";
}

/**
 * Lê a aba "ARTISTAS" da planilha "Usuários" (nova fonte de verdade da
 * associação artista↔dono, substituindo o Apps Script legado que lê de
 * outra planilha e estava com dados incorretos/desatualizados). O dono de
 * cada artista é a coluna "ID Usuário" (telegram_id) — direto, sem precisar
 * de nome. Devolve pares [nomeDoArtista, idDoDono].
 */
async function readArtistOwnerPairs(): Promise<[string, string][]> {
  const rawRows = await googleSheetsService.usuarios.readValues(ARTISTAS_SHEET).catch(() => []);
  if (!rawRows || rawRows.length < 2) return [];

  const headers = dedupeHeaders(
    ARTISTAS_SHEET,
    rawRows[0].map((h, i) => normalizeHeader(h) || `coluna_${i + 1}`),
  );
  const artCol = headers.indexOf("nome");
  const ownerCol = headers.indexOf("id_usuario");
  if (artCol === -1 || ownerCol === -1) return [];

  const pairs: [string, string][] = [];
  for (const row of rawRows.slice(1)) {
    const artista = normalizeText(row[artCol]);
    const dono = normalizeText(row[ownerCol]);
    if (artista && dono) pairs.push([artista, dono]);
  }
  return pairs;
}

/**
 * GET /api/artistas/meus-nomes?telegramId=... ou ?usuario=NomeOuUsuarioDoLogin
 * Devolve só os NOMES dos artistas do jogador logado — a lista completa de
 * cada artista continua vindo do Apps Script legado (/listar_todos), o
 * frontend cruza os dois. `usuario`, quando vier sem `telegramId`, é
 * resolvido pro ID via a aba Usuários antes de casar com ARTISTAS.
 */
/**
 * Nomes dos artistas de um dono, direto da aba ARTISTAS (fonte de verdade).
 * Reaproveitada por qualquer feature que precise saber "quais artistas são
 * meus" a partir de um telegram_id (ex.: Ponto).
 */
// Caminho inverso de getArtistNamesForOwner: dado o nome do artista,
// devolve o telegram_id do dono — usado pra vincular conteúdo criado
// internamente (ex: migração de álbuns legados) ao dono de verdade, senão
// ele nunca aparece como editável pro jogador certo.
/**
 * Já existe um artista (com ou sem dono) com esse nome na aba ARTISTAS?
 * Usado para soundtrack nunca virar artista controlável (ver
 * soundtracksService.ts). Lança se a aba não puder ser lida.
 */
export async function existeArtistaComNome(nome: string): Promise<boolean> {
  const alvo = normalizeComparison(nome);
  if (!alvo) return false;
  const rows = await readArtistasRows();
  return rows.some((r) => normalizeComparison(r.rec["nome"]) === alvo);
}

export async function getOwnerIdForArtist(nomeArtista: string): Promise<string> {
  if (!nomeArtista) return "";
  const normNome = normalizeComparison(nomeArtista);
  const pairs = await readArtistOwnerPairs();
  const match = pairs.find(([artista]) => normalizeComparison(artista) === normNome);
  return match?.[1] || "";
}

// Soma `valor` na coluna "Fortuna Turnês" do artista (nunca sobrescreve —
// acumula em cima do que já tiver lá, inclusive de turnês anteriores já
// creditadas). Usada quando uma turnê é finalizada, pra creditar o corte
// do jogo em cima do arrecadado. Lança erro se não achar o artista ou se
// a escrita falhar — o chamador (creditarFortunaTurnesSeNecessario, em
// tourController.ts) depende disso pra saber se é seguro marcar a turnê
// como "já creditada": engolir o erro aqui faria a turnê ser marcada como
// paga mesmo sem o dinheiro ter sido creditado de verdade.
export async function creditarFortunaTurnes(nomeArtista: string, valor: number): Promise<void> {
  if (!nomeArtista || !valor) return;
  const rows = await readArtistasRows();
  const normNome = normalizeComparison(nomeArtista);
  const row = rows.find((r) => normalizeComparison(r.rec["nome"]) === normNome);
  if (!row) throw new Error(`Artista "${nomeArtista}" não encontrado em ARTISTAS.`);
  const atual = parseNumeroBR(row.rec["fortuna_turnes"] || "0");
  const novo = atual + valor;
  const col = colIndexToA1Letter(row.headers.indexOf("fortuna_turnes"));
  const novoFormatado = novo.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  await googleSheetsService.usuarios.updateValues(ARTISTAS_SHEET, `${col}${row.rowIndex}`, [[novoFormatado]]);
}

export async function getArtistNamesForOwner(telegramId: string): Promise<string[]> {
  if (!telegramId) return [];
  const normId = normalizeComparison(telegramId);
  const pairs = await readArtistOwnerPairs();
  return Array.from(
    new Set(pairs.filter(([, dono]) => normalizeComparison(dono) === normId).map(([artista]) => artista)),
  );
}

function colIndexToA1Letter(colIndex: number): string {
  let temp = colIndex;
  let letter = "";
  while (temp >= 0) {
    letter = String.fromCharCode((temp % 26) + 65) + letter;
    temp = Math.floor(temp / 26) - 1;
  }
  return letter;
}

interface ArtistasRow {
  rec: Record<string, string>;
  rowIndex: number;
  headers: string[];
}

async function readArtistasRows(): Promise<ArtistasRow[]> {
  // BUG REAL de produção (2026-10-28, evento ao vivo VMAs): ARTISTAS é a
  // aba mais lida do app inteiro — toda tela que mostra "postando como",
  // lista de artistas do jogador, ou o catálogo completo, passa por aqui.
  // O cache embutido em readValues() já ajuda (15s), mas é por isolate —
  // sob pico real de acesso simultâneo (vários jogadores, vários isolates
  // "frios" ao mesmo tempo), isso sozinho não bastou: "Quota exceeded"
  // apareceu pro jogador tentando postar no Red Carpet. Cache mais longo
  // (45s) aqui, explícito, dá mais margem sem defasar visivelmente (saldo/
  // seguidores não mudam segundo a segundo).
  const rawRows = await cachedRead("artistas:raw-rows", 45_000, () =>
    googleSheetsService.usuarios.readValues(ARTISTAS_SHEET).catch(() => []),
  );
  if (!rawRows || rawRows.length < 2) return [];
  const headers = dedupeHeaders(
    ARTISTAS_SHEET,
    rawRows[0].map((h, i) => normalizeHeader(h) || `coluna_${i + 1}`),
  );
  const out: ArtistasRow[] = [];
  rawRows.slice(1).forEach((row, i) => {
    if (!row.some((cell) => normalizeText(cell))) return;
    const rec: Record<string, string> = {};
    headers.forEach((h, hi) => {
      rec[h] = normalizeText(row[hi]);
    });
    out.push({ rec, rowIndex: i + 2, headers });
  });
  return out;
}

/**
 * GET /api/artistas/disponiveis
 * Artistas da aba ARTISTAS sem dono (coluna "ID Usuário" vazia) — candidatos
 * a vínculo. Cada artista livre já existe como linha própria na aba (não
 * precisa criar linha nova pra vincular, só preencher o dono).
 */
export async function getArtistasDisponiveisController(): Promise<Response> {
  try {
    const rows = await readArtistasRows();
    const disponiveis = rows
      .filter((r) => r.rec["nome"] && !r.rec["id_usuario"])
      .map((r) => ({
        nome: r.rec["nome"],
        foto: r.rec["foto"] || "",
        gravadora: r.rec["gravadora"] || "",
      }));
    return new Response(JSON.stringify({ success: true, data: disponiveis }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error: any) {
    console.error("[getArtistasDisponiveisController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao listar artistas disponíveis." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

export interface VincularArtistaBody {
  nome: string;
  telegramId: string;
}

/**
 * POST /api/artistas/vincular
 * Vincula um artista SEM dono (linha já existe na aba ARTISTAS) ao jogador —
 * preenche "ID Usuário" e recalcula "ID_unico" (padrão Nome+ID já usado nas
 * linhas vinculadas). Recusa se o artista já tiver dono, pra nunca roubar
 * vínculo de outro jogador.
 */
export async function vincularArtistaController(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as VincularArtistaBody;
    const nome = (body.nome || "").trim();
    const telegramId = (body.telegramId || "").trim();

    if (!nome || !telegramId) {
      return new Response(JSON.stringify({ ok: false, erro: "nome e telegramId são obrigatórios." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const rows = await readArtistasRows();
    const normNome = normalizeComparison(nome);
    const match = rows.find((r) => normalizeComparison(r.rec["nome"]) === normNome);

    if (!match) {
      return new Response(JSON.stringify({ ok: false, erro: "Artista não encontrado." }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (match.rec["id_usuario"]) {
      return new Response(JSON.stringify({ ok: false, erro: "Esse artista já tem dono." }), {
        status: 409,
        headers: { "Content-Type": "application/json" },
      });
    }

    const idUsuarioCol = match.headers.indexOf("id_usuario");
    const idUnicoCol = match.headers.indexOf("id_unico");
    if (idUsuarioCol === -1) {
      return new Response(
        JSON.stringify({ ok: false, erro: "Coluna 'ID Usuário' não encontrada na aba ARTISTAS." }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }

    await googleSheetsService.usuarios.updateValues(
      ARTISTAS_SHEET,
      `${colIndexToA1Letter(idUsuarioCol)}${match.rowIndex}`,
      [[telegramId]],
    );
    if (idUnicoCol !== -1) {
      await googleSheetsService.usuarios.updateValues(
        ARTISTAS_SHEET,
        `${colIndexToA1Letter(idUnicoCol)}${match.rowIndex}`,
        [[`${match.rec["nome"]}${telegramId}`]],
      );
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[vincularArtistaController] Erro:", error);
    return new Response(JSON.stringify({ ok: false, erro: error.message || "Erro ao vincular artista." }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}

export interface CriarArtistaBody {
  nome: string;
  foto: string;
  gravadora: string;
  telegramId: string;
}

/**
 * POST /api/artistas/criar
 * Cria um artista novo (que ainda não existe na aba ARTISTAS) já vinculado
 * ao jogador que criou. Recusa nome duplicado, pra não colidir com um
 * artista já existente (vinculado ou livre).
 */
export async function criarArtistaController(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as CriarArtistaBody;
    const nome = (body.nome || "").trim();
    const gravadora = (body.gravadora || "").trim();
    const foto = (body.foto || "").trim();
    const telegramId = (body.telegramId || "").trim();

    if (!nome || !gravadora || !telegramId) {
      return new Response(
        JSON.stringify({ ok: false, erro: "nome, gravadora e telegramId são obrigatórios." }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    const rows = await readArtistasRows();
    const normNome = normalizeComparison(nome);
    if (rows.some((r) => normalizeComparison(r.rec["nome"]) === normNome)) {
      return new Response(JSON.stringify({ ok: false, erro: "Já existe um artista com esse nome." }), {
        status: 409,
        headers: { "Content-Type": "application/json" },
      });
    }
    // Soundtrack não é artista: ninguém pode criar (e controlar) um artista
    // com o nome de uma soundtrack — os lançamentos dela ficariam com dono.
    if (await existeSoundtrack(nome)) {
      return new Response(
        JSON.stringify({ ok: false, erro: "Esse nome é de uma soundtrack — escolha outro nome para o artista." }),
        { status: 409, headers: { "Content-Type": "application/json" } },
      );
    }

    const headers =
      rows[0]?.headers ||
      [
        "nome",
        "foto",
        "status",
        "saldo",
        "gravadora",
        "fortuna_real",
        "fortuna_de_bens",
        "fortuna_total",
        "prestigio",
        "fadiga",
        "id_usuario",
        "data_contrato",
        "meses_contrato",
        "multa",
        "fortuna_calculo",
        "id_unico",
      ];
    const values: Record<string, string> = {
      nome,
      foto,
      gravadora,
      id_usuario: telegramId,
      id_unico: `${nome}${telegramId}`,
    };
    const row = headers.map((h) => values[h] ?? "");

    const linhaPlanilha = await googleSheetsService.usuarios.appendRow(ARTISTAS_SHEET, row);
    await registrarGravadoraNoBancoDeDados(nome, gravadora);
    // Todo artista criado já nasce com perfil: antes era uma linha na
    // INFOS ACTS; agora é a linha no espelho D1 (a INFOS ACTS não é mais
    // lida). Falha aqui não desfaz a criação — a reconciliação do cron cria
    // a linha que faltar.
    const db = getCatalogoDb();
    if (db) {
      await registrarArtistaNovo(db, {
        idUnico: values.id_unico,
        nome,
        idUsuario: telegramId,
        gravadora,
        fotoUrl: foto || null,
        linhaPlanilha: typeof linhaPlanilha === "number" ? linhaPlanilha : null,
      }).catch((e) => console.warn("[criarArtistaController] Falha ao criar o artista no espelho D1:", e));
    }
    registrarLogSistema({
      categoria: "Ação concluída",
      oQueAconteceu: `Artista "${nome}" criado por telegramId ${telegramId} (gravadora: ${gravadora}), já com linha no espelho D1.`,
      onde: "criarArtistaController",
    }).catch(() => {});

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[criarArtistaController] Erro:", error);
    return new Response(JSON.stringify({ ok: false, erro: error.message || "Erro ao criar artista." }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}

const BANCO_DADOS_ARTISTAS_SHEET = "Banco de Dados Artistas";

// Além da aba ARTISTAS (planilha de usuários, dono do vínculo com o
// jogador), a gravadora escolhida na criação também precisa aparecer em
// "Banco de Dados Artistas" (planilha edicaoCharts) — coluna A = nome do
// artista, coluna B = gravadora. Atualiza a linha se o artista já existir
// lá, senão cria uma nova.
async function registrarGravadoraNoBancoDeDados(nome: string, gravadora: string): Promise<void> {
  try {
    const rows = await googleSheetsService.edicaoCharts.readValues(BANCO_DADOS_ARTISTAS_SHEET, "A2:A5000");
    const normNome = normalizeComparison(nome);
    let linhaExistente = -1;
    for (let i = 0; i < rows.length; i++) {
      if (normalizeComparison(rows[i]?.[0]) === normNome) {
        linhaExistente = i + 2;
        break;
      }
    }
    if (linhaExistente !== -1) {
      await googleSheetsService.edicaoCharts.updateValues(
        BANCO_DADOS_ARTISTAS_SHEET,
        `B${linhaExistente}`,
        [[gravadora]],
      );
      return;
    }
    // Mesmo padrão de "computar a próxima linha vazia via coluna-âncora e
    // gravar com updateValues" usado em EDIÇÃO CHARTS — :append nessa
    // planilha (edicaoCharts) já se mostrou pouco confiável pra achar a
    // linha real quando há colunas distantes preenchidas por fórmula.
    let ultimaLinhaComNome = 1; // linha 1 = cabeçalho
    for (let i = 0; i < rows.length; i++) {
      if ((rows[i]?.[0] || "").trim()) ultimaLinhaComNome = i + 2;
    }
    const linhaAlvo = ultimaLinhaComNome + 1;
    await googleSheetsService.edicaoCharts.updateValues(BANCO_DADOS_ARTISTAS_SHEET, `A${linhaAlvo}:B${linhaAlvo}`, [
      [nome, gravadora],
    ]);
  } catch (err) {
    console.warn("[registrarGravadoraNoBancoDeDados] Erro ao gravar em Banco de Dados Artistas:", err);
  }
}

const INFOS_ACTS_SHEET = "INFOS ACTS";

/**
 * GET /api/artistas/infos?nome=<nome>
 * Biografia, foto e capa do perfil do artista — vive numa aba própria
 * ("INFOS ACTS", planilha registrosCharts): A nome | C Link (foto "real"
 * exibida no app) | E "ESCREVA SOBRE O SEU ARTISTA" (biografia) | G
 * "IMAGEM PERFIL" (upload mais recente do dono, via app) | R capa do
 * perfil (desktop) | S capa do perfil (mobile). Mapeamento confirmado
 * direto pelo dono do produto em 2026-10-23 — nunca mais por suposição
 * (ver histórico: versões anteriores deste comentário chutaram colunas
 * erradas, causando o bug real da Hayley Wonderwall). Foto exibida sempre
 * prioriza C; só cai pra G quando C está vazia (artista cujo dono já
 * mandou upload mas ainda não tem foto "oficial" curada em C).
 */
export async function getArtistInfoController(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const nome = normalizeText(url.searchParams.get("nome"));
    if (!nome) {
      return new Response(JSON.stringify({ success: false, error: "nome é obrigatório." }), {
        status: 400,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }

    const db = await espelhoPronto();
    if (db) {
      const a = await buscarArtista(db, nome);
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            foto: a?.fotoUrl ?? "",
            biografia: a?.biografia ?? "",
            capa: a?.capaPerfilUrl ?? "",
            capaMobile: a?.capaPerfilMobileUrl ?? "",
          },
        }),
        { status: 200, headers: JSON_UTF8 },
      );
    }

    // Antes da importação única: caminho anterior (INFOS ACTS)
    const rows = await googleSheetsService.registrosCharts.readValues(INFOS_ACTS_SHEET).catch(() => []);
    const normNome = normalizeComparison(nome);
    const row = rows.slice(1).find((r) => normalizeComparison(r[0]) === normNome);

    return new Response(
      JSON.stringify({
        success: true,
        data: {
          // C (Link, foto "real" exibida) tem prioridade; só cai pra G
          // (upload mais recente do dono) quando C está vazia.
          foto: row ? normalizeText(row[2]) || normalizeText(row[6]) : "",
          biografia: row ? normalizeText(row[4]) : "",
          capa: row ? normalizeText(row[17]) : "",
          capaMobile: row ? normalizeText(row[18]) : "",
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  } catch (error: any) {
    console.error("[getArtistInfoController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao buscar informações do artista." }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}

/**
 * POST /api/artistas/foto
 * Troca a foto do artista e ela já vale NA HORA — grava direto na coluna C
 * ("Link", a que o app de fato exibe) da aba "INFOS ACTS", e também em G
 * ("IMAGEM PERFIL") só como histórico do upload original. Decisão
 * explícita do dono do produto (2026-10-24): antes só gravava em G
 * ("pendente até virar foto oficial"), mas como a exibição sempre
 * prioriza C sobre G, a troca nunca aparecia sozinha — precisava de
 * alguém copiar manualmente G pra C na planilha. Nunca sobrescreve D/F
 * (flags de admin, não é campo de link). Cria a linha se o artista ainda
 * não tiver uma nessa aba.
 */
export async function setArtistFotoController(request: Request, ctx?: Ctx): Promise<Response> {
  try {
    const body = (await request.json().catch(() => ({}))) as { nome?: string; fotoUrl?: string };
    const nome = (body.nome || "").trim();
    const fotoUrl = (body.fotoUrl || "").trim();
    if (!nome || !fotoUrl) {
      return new Response(JSON.stringify({ success: false, error: "nome e fotoUrl são obrigatórios." }), {
        status: 400,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }

    // Depois da importação: grava no espelho D1 (+ cópia para ARTISTAS FOTO/Foto), só dono/admin
    const db = await espelhoPronto();
    if (db) return await gravarPeloEspelho(db, request, nome, { fotoUrl }, ctx);

    const normNome = normalizeComparison(nome);
    // Trava por artista: sem isso, duas chamadas quase simultâneas pro
    // MESMO artista (ex: dono mandando foto e bio quase junto, ou
    // retentativas rápidas após um "nada acontece" aparente) cada uma lia
    // "linha não existe" e criava a SUA PRÓPRIA linha nova — resultado:
    // várias linhas pro mesmo artista, cada uma só com PARTE do que foi
    // enviado, e getArtistInfoController só lê a primeira que bate,
    // perdendo o resto (caso real: Hayley Wonderwall, depois repetido em
    // Ashley Spring/Paris Godwin, 2026-11-06).
    const rowIndex = await withWriteLock(`infos-acts:${normNome}`, async () => {
      const rows = await googleSheetsService.registrosCharts.readValues(INFOS_ACTS_SHEET).catch(() => []);
      const idx = rows.findIndex((r, i) => i > 0 && normalizeComparison(r[0]) === normNome);

      // Combinado com o dono do produto (2026-10-24): trocar a foto já vale
      // NA HORA, sem fila de revisão — antes gravava só em G (upload
      // "pendente"), e a exibição sempre prioriza C sobre G, então uma troca
      // de foto nunca aparecia até alguém copiar manualmente G pra C na
      // planilha (bug real visto ao vivo: Samantha Cooper trocou a foto,
      // "Enviar" terminou sem erro, mas o perfil continuou mostrando a foto
      // antiga). Agora grava direto em C (a coluna que o app realmente
      // exibe) — e também em G, só como histórico do upload original.
      if (idx !== -1) {
        await googleSheetsService.registrosCharts.updateValuesBatch([
          { sheetName: INFOS_ACTS_SHEET, range: `C${idx + 1}`, values: [[fotoUrl]] },
          { sheetName: INFOS_ACTS_SHEET, range: `G${idx + 1}`, values: [[fotoUrl]] },
        ]);
      } else {
        // NUNCA appendRow nesta aba (ver comentário em garantirLinhaInfosActs
        // acima — a "correção de 2026-10-23" de alongar o array até G NÃO
        // resolvia de verdade: quem decide a coluna de início é a própria
        // heurística de :append, não o tamanho do array, e ela continuou
        // errando — bug real confirmado nas linhas corrompidas de Ashley
        // Spring/Paris Godwin, 2026-11-06). updateValues com range
        // explícito A:G é a única forma de garantir a coluna certa.
        const linhaAlvo = rows.length + 1;
        await googleSheetsService.registrosCharts.updateValues(INFOS_ACTS_SHEET, `A${linhaAlvo}:G${linhaAlvo}`, [
          [nome, "", fotoUrl, "", "", "", fotoUrl],
        ]);
      }
      return idx;
    });

    // Combinado com o dono do produto: upload de foto sempre grava nas DUAS
    // planilhas — INFOS ACTS!G (acima) e ARTISTAS!Foto (coluna B) — nunca só
    // numa delas. ARTISTAS!Foto alimenta a listagem geral de artistas
    // (getAllArtistasController só cai pra INFOS ACTS!C/G quando preenchida);
    // sem essa segunda escrita, o upload não refletia lá.
    const artistasRows = await googleSheetsService.usuarios.readValues(ARTISTAS_SHEET).catch(() => []);
    const artistaRowIndex = artistasRows.findIndex((r, i) => i > 0 && normalizeComparison(r[0]) === normNome);
    if (artistaRowIndex !== -1) {
      await googleSheetsService.usuarios.updateValues(ARTISTAS_SHEET, `B${artistaRowIndex + 1}`, [[fotoUrl]]);
    }

    // Registro didático (aba LOGS) — nenhuma escrita de perfil de artista
    // deixava rastro nenhum antes disso, então uma foto/bio que sumisse
    // (ex: caso real da Hayley Wonderwall) não tinha como ser investigada
    // depois: sem log, sem jeito de confirmar se o jogador enviou de
    // verdade e o quê exatamente.
    registrarLogSistema({
      categoria: "Ação concluída",
      oQueAconteceu: `Foto do artista "${nome}" atualizada, já valendo na hora (INFOS ACTS!C${rowIndex !== -1 ? "/G" : " (linha nova)"}${artistaRowIndex !== -1 ? " + ARTISTAS!B" : ""}).`,
      onde: "setArtistFotoController",
      detalheTecnico: fotoUrl,
    }).catch(() => {});

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error: any) {
    console.error("[setArtistFotoController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao gravar foto do artista." }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}

/**
 * POST /api/artistas/biografia
 * Grava o texto novo direto na coluna E ("biografia") da aba "INFOS ACTS" —
 * antes só dava pra editar essa coluna direto na planilha; agora o dono do
 * artista consegue editar pelo app. Cria a linha se o artista ainda não
 * tiver uma nessa aba (mesmo padrão de setArtistFotoController).
 */
export async function setArtistBiografiaController(request: Request, ctx?: Ctx): Promise<Response> {
  try {
    const body = (await request.json().catch(() => ({}))) as { nome?: string; biografia?: string };
    const nome = (body.nome || "").trim();
    const biografia = (body.biografia || "").trim();
    if (!nome) {
      return new Response(JSON.stringify({ success: false, error: "nome é obrigatório." }), {
        status: 400,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }

    const db = await espelhoPronto();
    if (db) return await gravarPeloEspelho(db, request, nome, { biografia }, ctx);

    const normNome = normalizeComparison(nome);
    // Trava por artista — mesmo motivo do setArtistFotoController acima
    // (caso real que gerou esta correção: Ashley Spring/Paris Godwin,
    // 2026-11-06, "mandei a biografia 5 vezes e nada aparece").
    const rowIndex = await withWriteLock(`infos-acts:${normNome}`, async () => {
      const rows = await googleSheetsService.registrosCharts.readValues(INFOS_ACTS_SHEET).catch(() => []);
      const idx = rows.findIndex((r, i) => i > 0 && normalizeComparison(r[0]) === normNome);
      if (idx !== -1) {
        await googleSheetsService.registrosCharts.updateValues(INFOS_ACTS_SHEET, `E${idx + 1}`, [[biografia]]);
      } else {
        // NUNCA appendRow nesta aba — ver comentário em garantirLinhaInfosActs.
        const linhaAlvo = rows.length + 1;
        await googleSheetsService.registrosCharts.updateValues(INFOS_ACTS_SHEET, `A${linhaAlvo}:E${linhaAlvo}`, [
          [nome, "", "", "", biografia],
        ]);
      }
      return idx;
    });
    registrarLogSistema({
      categoria: "Ação concluída",
      oQueAconteceu: `Biografia do artista "${nome}" atualizada (INFOS ACTS!${rowIndex !== -1 ? "E" : "linha nova"}).`,
      onde: "setArtistBiografiaController",
      detalheTecnico: biografia,
    }).catch(() => {});

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error: any) {
    console.error("[setArtistBiografiaController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao gravar biografia do artista." }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}

/**
 * POST /api/artistas/capa
 * Grava o link da capa (banner) do perfil nas colunas R (versão desktop) e
 * S (versão mobile) da aba "INFOS ACTS" — imagem de fundo do topo do
 * perfil, diferente da foto do artista (coluna C/I). Celular e desktop
 * mostram essa área com proporções bem diferentes (larga e baixa no
 * celular, banner bem mais largo no desktop), por isso duas versões — sem
 * a versão certa, a imagem enviada pra uma tela ficava cortada/esticada na
 * outra. Mesmo padrão de setArtistBiografiaController.
 */
export async function setArtistCapaController(request: Request, ctx?: Ctx): Promise<Response> {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      nome?: string;
      capaUrl?: string;
      capaMobileUrl?: string;
    };
    const nome = (body.nome || "").trim();
    const capaUrl = (body.capaUrl || "").trim();
    const capaMobileUrl = (body.capaMobileUrl || "").trim();
    if (!nome || (!capaUrl && !capaMobileUrl)) {
      return new Response(
        JSON.stringify({ success: false, error: "nome e ao menos uma capa (desktop ou mobile) são obrigatórios." }),
        { status: 400, headers: { "Content-Type": "application/json; charset=utf-8" } },
      );
    }

    const db = await espelhoPronto();
    if (db) {
      const campos: CamposEditaveis = {};
      if (capaUrl) campos.capaPerfilUrl = capaUrl;
      if (capaMobileUrl) campos.capaPerfilMobileUrl = capaMobileUrl;
      return await gravarPeloEspelho(db, request, nome, campos, ctx);
    }

    const normNome = normalizeComparison(nome);
    // Trava por artista — mesmo motivo de setArtistFotoController/
    // setArtistBiografiaController acima.
    const rowIndex = await withWriteLock(`infos-acts:${normNome}`, async () => {
      const rows = await googleSheetsService.registrosCharts.readValues(INFOS_ACTS_SHEET).catch(() => []);
      const idx = rows.findIndex((r, i) => i > 0 && normalizeComparison(r[0]) === normNome);
      if (idx !== -1) {
        if (capaUrl) {
          await googleSheetsService.registrosCharts.updateValues(INFOS_ACTS_SHEET, `R${idx + 1}`, [[capaUrl]]);
        }
        if (capaMobileUrl) {
          await googleSheetsService.registrosCharts.updateValues(INFOS_ACTS_SHEET, `S${idx + 1}`, [[capaMobileUrl]]);
        }
      } else {
        // NUNCA appendRow nesta aba — ver comentário em garantirLinhaInfosActs.
        const linhaAlvo = rows.length + 1;
        await googleSheetsService.registrosCharts.updateValues(INFOS_ACTS_SHEET, `A${linhaAlvo}:S${linhaAlvo}`, [
          [nome, "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", capaUrl, capaMobileUrl],
        ]);
      }
      return idx;
    });
    registrarLogSistema({
      categoria: "Ação concluída",
      oQueAconteceu: `Capa do perfil do artista "${nome}" atualizada (INFOS ACTS!${rowIndex !== -1 ? "R/S" : "linha nova"}).`,
      onde: "setArtistCapaController",
      detalheTecnico: `desktop=${capaUrl} mobile=${capaMobileUrl}`,
    }).catch(() => {});

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error: any) {
    console.error("[setArtistCapaController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao gravar capa do artista." }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}

/**
 * GET /api/artistas/listar-todos
 * Substitui o `listar_todos` do Apps Script legado — lê a aba ARTISTAS
 * (mesma fonte já usada pra posse/vínculo) e devolve todo mundo com os
 * mesmos campos que o front espera (ver `normalizeArtist` em src/lib/api.ts).
 * Colunas que não existem na aba (seguidores, vendas_total, descricao,
 * genero, pais) saem vazias/zeradas — o front já trata isso como padrão.
 */
export async function getAllArtistasController(): Promise<Response> {
  try {
    const rows = await readArtistasRows();
    // A coluna "foto" da aba costuma vir com "-" como placeholder de "vazio"
    // (em vez de célula em branco) — sem tratar isso como vazio, o fallback
    // pra INFOS ACTS logo abaixo nunca disparava.
    const fotoValida = (v: string) => (/^[-—]+$/.test(v.trim()) ? "" : v);
    const mapped = rows
      .filter((r) => r.rec["nome"])
      .map((r) => ({
        nome: r.rec["nome"],
        foto: fotoValida(r.rec["foto"] || ""),
        status: r.rec["status"] || "Livre",
        saldo: r.rec["saldo"] || "0",
        gravadora: r.rec["gravadora"] || "Independent",
        fortuna_vendas: r.rec["fortuna_vendas"] || "",
        fortuna_turnes: r.rec["fortuna_turnes"] || "",
        fortuna_total: r.rec["fortuna_total"] || "",
        prestigio: r.rec["prestigio"] || "0",
        fadiga: r.rec["fadiga"] || "0",
        seguidores: r.rec["seguidores"] || "0",
        vendas_total: r.rec["vendas_total"] || "0",
        telegram_id: r.rec["id_usuario"] || "",
        descricao: r.rec["descricao"] || "",
        genero: r.rec["genero"] || "",
        pais: r.rec["pais"] || "",
      }));

    // A aba ARTISTAS tem algumas linhas duplicadas pro mesmo artista (nome
    // repetido, geralmente uma linha "quebrada"/desatualizada ao lado da
    // linha certa) — sem isso, o mesmo artista aparecia várias vezes na
    // lista e na busca. Mantém só uma linha por nome: a que tiver o maior
    // "Fortuna Total" (a mais completa/atualizada).
    // normalizeComparison só dá trim() nas pontas — linhas duplicadas na
    // planilha continuavam contando como nomes diferentes quando tinham
    // espaço duplo, espaço não-quebrável (copiar/colar de outro lugar) ou
    // caractere invisível no meio do nome ("Jessica  Johnson" com 2
    // espaços, por exemplo). Aqui colapsa qualquer sequência de espaço em
    // branco (normal ou não) pra um espaço só, garantindo que essas
    // variações batam como o mesmo artista.
    const chaveDedupe = (nome: string) =>
      normalizeComparison(nome)
        .replace(/[\u200B-\u200D\uFEFF]/g, "") // caracteres invisiveis (zero-width)
        .replace(/\s+/g, " ")
        .trim();

    // "Mais completa" não é só quem tem mais fortuna — uma linha duplicada
    // pode ter fortuna maior só por coincidência de cálculo e ainda assim
    // estar com a foto/dono em branco (foi o caso do SA5M: a linha mantida
    // tinha mais fortuna, mas sem foto, então o perfil aparecia com imagem
    // quebrada). Prioriza ter foto e dono preenchidos antes de olhar pra
    // fortuna.
    const pontuacaoCompletude = (a: (typeof mapped)[number]) =>
      (a.foto.trim() ? 2 : 0) + (a.telegram_id.trim() ? 1 : 0);

    const porNome = new Map<string, (typeof mapped)[number]>();
    for (const artista of mapped) {
      const chave = chaveDedupe(artista.nome);
      const atual = porNome.get(chave);
      if (!atual) {
        porNome.set(chave, artista);
        continue;
      }
      const pontosNovo = pontuacaoCompletude(artista);
      const pontosAtual = pontuacaoCompletude(atual);
      if (
        pontosNovo > pontosAtual ||
        (pontosNovo === pontosAtual && parseNumeroBR(artista.fortuna_total) > parseNumeroBR(atual.fortuna_total))
      ) {
        porNome.set(chave, artista);
      }
    }
    let data = Array.from(porNome.values());

    // ARTISTAS!foto é uma cópia estática, nunca atualizada por nenhum fluxo
    // do app — quem mantém a foto "viva" do artista é INFOS ACTS (planilha
    // registrosCharts, ver getArtistInfoController): o dono troca a foto
    // pelo app (setArtistFotoController) e isso grava lá, nunca em
    // ARTISTAS!foto. Resultado: se ARTISTAS!foto já tiver QUALQUER coisa
    // (mesmo uma foto antiga de anos atrás), ela nunca é substituída pela
    // mais recente — era por isso que a lista/busca de artistas mostrava
    // foto trocada/desatualizada mesmo depois do artista atualizar pelo
    // app. Agora INFOS ACTS!C (Link, foto "real" exibida — cai pra G, o
    // upload mais recente do dono, só se C estiver vazia) tem prioridade
    // sobre ARTISTAS!foto sempre que existir — só cai pra ARTISTAS!foto
    // quando o artista não tiver nenhuma linha em INFOS ACTS.
    //
    // Depois da importação única, foto/biografia/país vêm do espelho D1
    // (dono desses campos) e a INFOS ACTS não é mais lida.
    const db = await espelhoPronto();
    if (db) {
      const espelho = await carregarArtistas(db);
      data = data.map((a) => {
        const m = espelho.get(semAcentoMaiusculo(a.nome));
        if (!m) return a;
        return { ...a, foto: m.fotoUrl || a.foto, descricao: m.biografia || a.descricao, pais: m.pais ?? "" };
      });
      return new Response(JSON.stringify({ success: true, data }), { status: 200, headers: JSON_UTF8 });
    }

    const infosRows = await googleSheetsService.registrosCharts.readValues(INFOS_ACTS_SHEET).catch(() => []);
    const fotoPorNome = new Map<string, string>();
    for (const row of infosRows.slice(1)) {
      const nome = normalizeComparison(row[0]);
      const foto = normalizeText(row[2]) || normalizeText(row[6]);
      if (nome && foto) fotoPorNome.set(nome, foto);
    }
    data = data.map((a) => {
      const fotoViva = fotoPorNome.get(normalizeComparison(a.nome));
      return fotoViva ? { ...a, foto: fotoViva } : a;
    });

    return new Response(JSON.stringify({ success: true, data }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error: any) {
    console.error("[getAllArtistasController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao listar artistas." }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}

export interface RescisaoBody {
  nome: string;
  destino: string;
}

/**
 * POST /api/artistas/rescisao
 * Substitui o `acao: "rescisao"` do Apps Script legado — rescinde o contrato
 * do artista com a gravadora atual, gravando o "destino" (nova gravadora,
 * geralmente "Independent") direto na coluna "gravadora" da aba ARTISTAS.
 */
export async function rescisaoController(request: Request): Promise<Response> {
  try {
    const body = (await request.json().catch(() => ({}))) as RescisaoBody;
    const nome = (body.nome || "").trim();
    const destino = (body.destino || "").trim();

    if (!nome || !destino) {
      return new Response(JSON.stringify({ ok: false, erro: "nome e destino são obrigatórios." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const rows = await readArtistasRows();
    const normNome = normalizeComparison(nome);
    const match = rows.find((r) => normalizeComparison(r.rec["nome"]) === normNome);
    if (!match) {
      return new Response(JSON.stringify({ ok: false, erro: "Artista não encontrado." }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    const gravadoraCol = match.headers.indexOf("gravadora");
    if (gravadoraCol === -1) {
      return new Response(
        JSON.stringify({ ok: false, erro: "Coluna 'gravadora' não encontrada na aba ARTISTAS." }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }

    await googleSheetsService.usuarios.updateValues(
      ARTISTAS_SHEET,
      `${colIndexToA1Letter(gravadoraCol)}${match.rowIndex}`,
      [[destino]],
    );

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[rescisaoController] Erro:", error);
    return new Response(JSON.stringify({ ok: false, erro: error.message || "Erro ao processar rescisão." }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}

export async function getMeusArtistasNomesController(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    let telegramId = normalizeText(url.searchParams.get("telegramId"));
    const usuario = normalizeText(url.searchParams.get("usuario") || url.searchParams.get("nome"));

    if (!telegramId && usuario) {
      telegramId = await resolveIdByUsuario(usuario);
    }

    if (!telegramId) {
      return new Response(JSON.stringify({ success: true, data: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }

    let nomes = await getArtistNamesForOwner(telegramId);
    // BUG REAL de produção (2026-10-28): fallback por `usuario` só rodava
    // quando `telegramId` vinha TOTALMENTE vazio — mas o caso real
    // encontrado foi um `telegramId` preenchido (ex: vindo de
    // getStoredLogin()/impersonação) que simplesmente não bate com o dono
    // cadastrado em ARTISTAS!id_usuario (IDs históricos divergentes,
    // sessão de login diferente da de Telegram, etc). Nesse caso a busca
    // silenciosamente devolvia lista vazia — "sumiram meus artistas" sem
    // erro nenhum, mesmo com `usuario` disponível e resolvendo certinho.
    // Tenta de novo por `usuario`/`nome` sempre que o telegramId não achar
    // nada, não só quando ele vier vazio.
    if (nomes.length === 0 && usuario) {
      const idPorUsuario = await resolveIdByUsuario(usuario);
      if (idPorUsuario && idPorUsuario !== telegramId) {
        nomes = await getArtistNamesForOwner(idPorUsuario);
      }
    }

    // DIAGNÓSTICO TEMPORÁRIO (2026-10-28): "meus artistas" devolvendo vazio
    // pro daniel/vicccky mesmo com o dado da planilha comprovadamente
    // batendo (ver diagnostico-usuario-artista) — só uma forma de ver o que
    // o NAVEGADOR de verdade manda nessa chamada, sem adivinhar mais.
    if (nomes.length === 0) {
      registrarLogSistema({
        categoria: "Erro do app",
        oQueAconteceu: `getMeusArtistasNomesController devolveu 0 artistas — telegramId="${telegramId}" usuario="${usuario}".`,
        onde: "artistasController.getMeusArtistasNomesController",
        detalheTecnico: `url=${request.url} | telegramIdParam=${url.searchParams.get("telegramId")} | usuarioParam=${url.searchParams.get("usuario")} | nomeParam=${url.searchParams.get("nome")} | userAgent=${request.headers.get("user-agent") || ""}`,
      }).catch(() => {});
    }

    return new Response(JSON.stringify({ success: true, data: nomes }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error: any) {
    console.error("[getMeusArtistasNomesController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao buscar meus artistas." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}
