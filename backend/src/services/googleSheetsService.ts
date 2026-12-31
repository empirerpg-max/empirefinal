import { getGoogleAccessToken } from "../google/service-account";
import { registrarChamadaExterna } from "./orcamentoChamadas";
import { invalidarDerivadosDaAba } from "./cacheKv";
import { reaproveitar } from "./promessaCompartilhada";
import {
  MENSAGEM_MANUTENCAO,
  type EstadoAba,
  abaDoPorteiro,
  appendD1,
  estadoAba,
  gravarD1,
  lerD1,
  lerUltimasD1,
  limparD1,
  removerD1,
} from "./porteiroD1";

export type GoogleSheetCellValue = string | number | boolean | null;
export type GoogleSheetRow = GoogleSheetCellValue[];
export type GoogleSheetMatrix = GoogleSheetRow[];
export type SheetRecord = Record<string, string>;

export const SPREADSHEETS = {
  principal: "1XYa6Pzd-lou3fzqaZgjhBYNb3Je2PB9Slu7ozzOghUo",
  registrosCharts: "1wNbtP78MrtrOc2Jb1ejXcHVjqndR2Vm4-3EIVqa8aOg",
  edicaoCharts: "1GPajSCp1TkJDEDOGZIrXxgZuNuRs7545buFntyDlpL8",
  // Materiais (músicas/álbuns) que já SAÍRAM dos charts — planilha
  // separada, usada na migração dos álbuns legados pra dar organização e
  // tópico de verdade a cada um.
  saidosCharts: "1GPQ17NvdhST3boTf3sJ0esJMtwWjhdaUNKSiAGLnPQ0",
  usuarios: "1lFw9l76tYZYCDXhZsoiftIEzCvKcjCrI_oBpvUdwAlo",
  agendaTV: "1onh3JyLiMWozurKqg10O2_0gNm_pia_Cm9vemiIStwk",
  // Charts — antes servidas por um Apps Script separado (SpreadsheetApp,
  // sem cache real além de 10min no CacheService), migradas pra ler direto
  // via Sheets API igual o resto do app. 7 planilhas próprias, nada a ver
  // com registrosCharts/edicaoCharts.
  chartsBase: "1ThRhljmAS41JmVBPkPtYwe0JQHRx9Pih2PQAPT2ebyA",
  chartsCountries: "1c-6Xr1zYSagAF56jPM7d952cWZzfLtbFDjthArWkrLg",
  chartsAlbums: "1wUoCpi7_VSbXBhu7XGsqs2ZAJBwcPrx_TFmTS0OMyhY",
  chartsMonthly: "1D48KkHvFNLdLaEt9TooLch1RurTBWQ6D5P9kza9XCyU",
  chartsRealtime: "1w-3ptf4uZ2lggNCW9PvZmKRZ59r85fkqObleuzTL3U0",
  chartsTop50: "1TMT7apUIA9Dt_yyVzIkXhx5iwQzNH9mjy1OGX8Ojjvk",
  chartsReleases: "1nQKujAE2C23s9gt4zV9eNU1xuAvAHzPXgBUoFIrIY-0",
  // Categorias de premiações (Grammy, Billboard, VMA, AMA, EMA, BRIT, Latin
  // Grammy, MAMA, People's Choice) — os jogadores preenchem Título/Artista
  // de cada categoria que ganharam via botão "Premiações" em Perfil.
  premiacoes: "1CMJnKRw6RMRX0IG4EzQQABrSGsLbzeWXfYkF6wgzWlI",
  // Log didático do sistema — planilha própria, separada de tudo,
  // pensada pra ser lida por gente não-técnica: toda falha de escrita
  // silenciosa em qualquer aba (ex: proteção de intervalo bloqueando a
  // service account), erro de app e ação importante concluída caem aqui
  // já traduzidos, com passo a passo de como resolver quando aplicável.
  logsSistema: "1gvlaU0-8EIX6PWMf5eB2nQGKeh7N8lNHtgsBPwZomZo",
} as const;

export type SpreadsheetKey = keyof typeof SPREADSHEETS;

const GOOGLE_SHEETS_API_BASE = "https://sheets.googleapis.com/v4/spreadsheets";
const SHEETS_READONLY_SCOPE = "https://www.googleapis.com/auth/spreadsheets.readonly";
const SHEETS_READWRITE_SCOPE = "https://www.googleapis.com/auth/spreadsheets";

function quoteSheetName(sheetName: string): string {
  const escaped = sheetName.replace(/'/g, "''");
  return `'${escaped}'`;
}

function buildA1Range(sheetName: string, range = "A:ZZ"): string {
  return `${quoteSheetName(sheetName)}!${range}`;
}

function resolveSpreadsheetId(keyOrId: SpreadsheetKey | string): string {
  if (keyOrId in SPREADSHEETS) {
    return SPREADSHEETS[keyOrId as SpreadsheetKey];
  }
  return keyOrId;
}

export function normalizeText(value: unknown): string {
  return String(value ?? "").trim();
}

export function normalizeComparison(value: unknown): string {
  return (
    normalizeText(value)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      // Edi\u00e7\u00e3o manual na planilha (copiar/colar de outro app, autocorretor do
      // celular etc.) \u00e0s vezes deixa caracteres invis\u00edveis (zero-width,
      // espa\u00e7o n\u00e3o-quebr\u00e1vel) ou espa\u00e7o duplo no meio do valor \u2014 sem isso, um
      // "usuario"/"id" que parece id\u00eantico visualmente falhava em bater no
      // match por igualdade estrita, fazendo telas como o heartbeat de perfil
      // n\u00e3o encontrarem a linha certa (ou nenhuma) pro usu\u00e1rio.
      .replace(/[\u200b-\u200d\ufeff]/g, "")
      .replace(/\s+/g, " ")
  );
}

export function normalizeHeader(value: unknown): string {
  return normalizeComparison(value)
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function parseCsv(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentVal = "";
  let insideQuotes = false;

  for (let i = 0; i < csvText.length; i += 1) {
    const char = csvText[i];
    const nextChar = csvText[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentVal += '"';
        i += 1;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === "," && !insideQuotes) {
      currentRow.push(currentVal);
      currentVal = "";
    } else if ((char === "\r" || char === "\n") && !insideQuotes) {
      if (char === "\r" && nextChar === "\n") {
        i += 1;
      }
      currentRow.push(currentVal);
      rows.push(currentRow);
      currentRow = [];
      currentVal = "";
    } else {
      currentVal += char;
    }
  }

  if (currentVal || currentRow.length > 0) {
    currentRow.push(currentVal);
    rows.push(currentRow);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

export async function fetchGVizCsv(spreadsheetId: string, sheetName: string): Promise<string[][]> {
  const gvizUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(
    sheetName,
  )}`;

  registrarChamadaExterna();
  // Limite de tempo (28/11: uma leitura pendurada prendeu a aba inteira no
  // isolate via `readInFlight`). Cobre também a leitura do corpo.
  const sinal = AbortSignal.timeout(limitesDeTempo.gvizMs);
  try {
    const res = await fetch(gvizUrl, { signal: sinal });
    if (!res.ok) {
      throw new Error(`GViz CSV export retornou HTTP ${res.status}`);
    }

    const csvText = await res.text();
    return parseCsv(csvText);
  } catch (err) {
    if (sinal.aborted) throw new Error("GViz CSV não respondeu em 10 s");
    throw err;
  }
}

// Limites de tempo das LEITURAS no Google (28/11: a leitura da aba
// `usuarios` ficou pendurada ~45 min e, como `readValuesGoogle` junta
// pedidos iguais em andamento, prendeu login/heartbeat, Gestão de usuários e
// conferência de admin até o isolate morrer). Escritas NUNCA têm limite:
// abortar uma escrita que o Google já aplicou levaria a reenvio duplicado.
const limitesDeTempo = { leituraSheetsMs: 20_000, gvizMs: 10_000 };

/** Só para teste: encurta os limites (produção continua 20 s / 10 s). */
export function __definirLimitesDeTempoParaTeste(novos: {
  leituraSheetsMs?: number;
  gvizMs?: number;
}): void {
  Object.assign(limitesDeTempo, novos);
}

async function sheetsRequest<T>(path: string, init: RequestInit, scopes: string[]): Promise<T> {
  const accessToken = await getGoogleAccessToken(scopes);
  registrarChamadaExterna();
  // Limite de tempo SÓ em leitura (GET) — nunca em POST/PUT/escrita (ver
  // `limitesDeTempo`). Respeita um `signal` que já venha em `init`.
  const ehLeitura = (init.method ?? "").toUpperCase() === "GET";
  const sinalTempo = ehLeitura ? AbortSignal.timeout(limitesDeTempo.leituraSheetsMs) : undefined;
  let signal = init.signal ?? undefined;
  if (sinalTempo) {
    if (!signal) signal = sinalTempo;
    else if (typeof AbortSignal.any === "function") signal = AbortSignal.any([signal, sinalTempo]);
  }

  let response: Response;
  let payload: T & {
    error?: {
      code?: number;
      message?: string;
      status?: string;
    };
  };
  try {
    response = await fetch(`${GOOGLE_SHEETS_API_BASE}${path}`, {
      ...init,
      ...(signal ? { signal } : {}),
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });

    payload = (await response.json()) as typeof payload;
  } catch (err) {
    // Mensagem que não casa com o padrão de cota (não dispara as esperas de 429).
    if (sinalTempo?.aborted) throw new Error("Google Sheets não respondeu em 20 s");
    throw err;
  }

  if (!response.ok) {
    const message =
      payload.error?.message || `Google Sheets API respondeu com HTTP ${response.status}.`;
    throw new Error(message);
  }

  return payload;
}

interface GoogleSheetsValuesResponse {
  range?: string;
  majorDimension?: string;
  values?: string[][];
}

export interface SheetTabInfo {
  title: string;
  sheetId: number;
}

// Lista as abas (nome + gid) de uma planilha — usado pra resolver um gid de
// URL (ex: .../edit?gid=1234#gid=1234) pro nome real da aba, sem chutar.
export async function listSheetTabs(
  spreadsheetKeyOrId: SpreadsheetKey | string,
): Promise<SheetTabInfo[]> {
  const spreadsheetId = resolveSpreadsheetId(spreadsheetKeyOrId);
  const response = await sheetsRequest<{
    sheets?: Array<{ properties?: { title?: string; sheetId?: number } }>;
  }>(
    `/${spreadsheetId}?fields=sheets.properties.title,sheets.properties.sheetId`,
    { method: "GET" },
    [SHEETS_READONLY_SCOPE],
  );
  return (response.sheets || []).map((s) => ({
    title: s.properties?.title || "",
    sheetId: s.properties?.sheetId ?? -1,
  }));
}

// Lê o locale configurado na planilha (ex: "pt_BR", "en_US") — determina
// se fórmulas usam "," ou ";" como separador de argumento de função. Usado
// pra diagnosticar "Erro de análise de fórmula" quando o texto de uma
// fórmula colada usa o separador errado pro locale real da planilha.
export async function getSpreadsheetLocale(spreadsheetKeyOrId: SpreadsheetKey | string): Promise<string> {
  const spreadsheetId = resolveSpreadsheetId(spreadsheetKeyOrId);
  const response = await sheetsRequest<{ properties?: { locale?: string } }>(
    `/${spreadsheetId}?fields=properties.locale`,
    { method: "GET" },
    [SHEETS_READONLY_SCOPE],
  );
  return response.properties?.locale || "";
}


// Cria uma aba nova numa planilha, se ainda não existir (idempotente —
// usado pra abas auxiliares de importação em lote).
async function ensureSheetTabGoogle(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
): Promise<void> {
  const spreadsheetId = resolveSpreadsheetId(spreadsheetKeyOrId);
  const tabs = await listSheetTabs(spreadsheetId);
  if (tabs.some((t) => t.title === sheetName)) return;
  await sheetsRequest(
    `/${spreadsheetId}:batchUpdate`,
    {
      method: "POST",
      body: JSON.stringify({
        requests: [{ addSheet: { properties: { title: sheetName } } }],
      }),
    },
    [SHEETS_READWRITE_SCOPE],
  );
}

// Wrapper genérico pro `spreadsheets.batchUpdate` cru da API — usado por
// qualquer request de formatação (cor de fundo, negrito etc.) que não
// mexe em VALORES de célula (isso já é coberto por updateValues/appendRow).
// `requests` é o array de requests do batchUpdate, exatamente como a API
// do Sheets espera (ex: `{ repeatCell: { ... } }`).
export async function spreadsheetBatchUpdate(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  requests: unknown[],
): Promise<void> {
  const spreadsheetId = resolveSpreadsheetId(spreadsheetKeyOrId);
  await sheetsRequest(
    `/${spreadsheetId}:batchUpdate`,
    { method: "POST", body: JSON.stringify({ requests }) },
    [SHEETS_READWRITE_SCOPE],
  );
}

// Cache curto em memória (por isolate do Worker) + coalescing de chamadas
// simultâneas — adicionado em 2026-09-16 durante um evento ao vivo
// (Grammys) que estourou a cota "Read requests per minute" mesmo depois de
// cortar leituras redundantes ponto a ponto: com muita gente concorrente,
// CADA leitura de tela (feed, ranking, lista de programas...) virava uma
// chamada própria à API do Sheets. Só reduzir chamada por chamada não
// segura um pico de verdade — o que resolve é várias pessoas lendo a MESMA
// aba/range dentro de uma janela curta compartilharem UMA leitura só.
// TTL de 15s: rápido o bastante pra parecer "ao vivo" (mesmo padrão que o
// Social já tinha, via cache do lado do cliente), mas já corta a maior
// parte da duplicação de leituras simultâneas. Escritas (appendRow/
// updateValues) invalidam a entrada correspondente na hora, então um post
// novo não fica escondido até o TTL vencer.
const READ_CACHE_TTL_MS = 15_000;
const readCache = new Map<string, { data: string[][]; expiresAt: number }>();
const readInFlight = new Map<string, Promise<string[][]>>();

/**
 * Só para teste e medição: esvazia o cache de leitura de 15 s. O medidor de
 * custo da fase D (`scripts/medir-custo-servidor.ts`) chama isto entre rotas,
 * senão a rota medida depois herdaria as leituras da anterior e o número sairia
 * mais barato do que o jogador paga de verdade (o isolate do Worker é trocado
 * o tempo todo, então na prática quase toda leitura é fria).
 */
export function __zerarCacheDeLeituraParaTeste(): void {
  readCache.clear();
  readInFlight.clear();
}

function readCacheKeyPrefix(spreadsheetId: string, sheetName: string): string {
  return `${spreadsheetId}::${sheetName}::`;
}

function invalidateReadCache(spreadsheetId: string, sheetName: string): void {
  const prefix = readCacheKeyPrefix(spreadsheetId, sheetName);
  for (const key of readCache.keys()) {
    if (key.startsWith(prefix)) readCache.delete(key);
  }
  // Fase D, D-II: além do cache de 15 s desta função, esquece também o cache
  // de VALOR PRONTO no KV que deriva desta aba (índice em cacheKv.ts). Fica
  // aqui porque esta é a função por onde TODA escrita passa (updateValues,
  // updateValuesBatch, appendRow, appendRows, clearValues) — nenhum caminho de
  // gravação precisa lembrar de invalidar nada.
  //
  // Sem `await` de propósito: invalidar é melhoria, não pode atrasar nem
  // derrubar a gravação. Se o Worker encerrar antes do delete, a chave ainda
  // vence pelo TTL (30 min), então o pior caso é dado derivado velho por isso,
  // nunca gravação perdida.
  void invalidarDerivadosDaAba(sheetName).catch(() => {});
}

// valueRenderOption: a API do Sheets, quando não especificado, usa
// FORMATTED_VALUE por padrão — devolve o valor JÁ FORMATADO (aplicando o
// FORMATO DA CÉLULA e o locale da planilha), não o número/valor real
// guardado nela. Esse comportamento é o que o resto do app sempre quis
// (datas vêm como "DD/MM/AAAA" já formatadas, por exemplo) — por isso o
// default aqui continua FORMATTED_VALUE, pra não mudar nada em nenhum
// outro lugar que já depende disso. MAS causou um bug real confirmado em
// produção: a coluna TetoFinal de "PreSave_Album" tinha (provavelmente
// por herança de formatação de uma célula vizinha, ou algum formato
// numérico customizado aplicado em algum momento) um FORMATO DE CÉLULA
// que exibia 1804278 como "2" (formato tipo "0,," do Sheets, que divide
// o valor por 1.000.000 e arredonda pra exibição em "milhões") — mesmo
// com o valor real gravado corretamente (de verdade, como número), toda
// LEITURA devolvia o "2" formatado, não o 1804278 real. Isso faz qualquer
// controller que lê-modifica-escreve a linha inteira (ex:
// vincularFaixaExistentePreSaveController, que só queria alterar uma
// faixa) acabar REGRAVANDO esse "2" errado por cima do valor real — o bug
// não é do código de escrita, é da leitura trazendo um valor formatado em
// vez do valor de verdade. UNFORMATTED_VALUE pede o valor real da célula,
// sem nenhuma formatação/locale aplicada — usado onde um número precisa
// ser lido com garantia de ser o valor de verdade (ver
// googleSheetsService.principal.readValuesRaw, usado por
// preSaveController.ts/readAllCampanhas).
type ValueRenderOption = "FORMATTED_VALUE" | "UNFORMATTED_VALUE" | "FORMULA";

async function readValuesGoogle(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
  range = "A:ZZ",
  valueRenderOption: ValueRenderOption = "FORMATTED_VALUE",
): Promise<string[][]> {
  const spreadsheetId = resolveSpreadsheetId(spreadsheetKeyOrId);
  const cacheKey = `${readCacheKeyPrefix(spreadsheetId, sheetName)}${range}::${valueRenderOption}`;

  const cached = readCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.data;

  const emAndamento = readInFlight.get(cacheKey);
  if (emAndamento) {
    return reaproveitar(emAndamento, () => {
      if (readInFlight.get(cacheKey) === emAndamento) readInFlight.delete(cacheKey);
    }, () => readValuesGoogle(spreadsheetKeyOrId, sheetName, range, valueRenderOption));
  }

  const promise = readValuesUncached(spreadsheetKeyOrId, sheetName, range, valueRenderOption)
    .then((data) => {
      readCache.set(cacheKey, { data, expiresAt: Date.now() + READ_CACHE_TTL_MS });
      return data;
    })
    .finally(() => {
      readInFlight.delete(cacheKey);
    });
  readInFlight.set(cacheKey, promise);
  return promise;
}

// Leitura SEM cache e SEM fallback GViz — só a API v4 (com o mesmo retry
// de cota). Usada onde o resultado decide ONDE gravar (ex: próxima linha
// livre de "Musicas") ou confirma uma escrita: o cache de 15s pode estar
// desatualizado por uma escrita feita em OUTRA instância do Worker, e o
// fallback GViz ignora o range pedido (devolve a aba inteira), o que faria
// uma releitura de "H123:H123" comparar com a célula A1 e acusar falha
// numa escrita que na verdade deu certo.
async function readValuesFreshGoogle(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
  range = "A:ZZ",
): Promise<string[][]> {
  return readValuesUncached(spreadsheetKeyOrId, sheetName, range, "FORMATTED_VALUE", false);
}

// Garante que a aba tenha pelo menos `minRows` linhas no grid — updateValues
// num range explícito além do fim do grid falha ("exceeds grid limits"),
// diferente do :append, que inseria linhas sozinho.
async function ensureRowCapacityGoogle(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
  minRows: number,
): Promise<void> {
  const spreadsheetId = resolveSpreadsheetId(spreadsheetKeyOrId);
  const response = await sheetsRequest<{
    sheets?: Array<{
      properties?: { title?: string; sheetId?: number; gridProperties?: { rowCount?: number } };
    }>;
  }>(
    `/${spreadsheetId}?fields=sheets.properties(title,sheetId,gridProperties.rowCount)`,
    { method: "GET" },
    [SHEETS_READONLY_SCOPE],
  );
  const tab = (response.sheets || []).find((s) => s.properties?.title === sheetName)?.properties;
  if (!tab || tab.sheetId === undefined) {
    throw new Error(`Aba "${sheetName}" não encontrada em ${spreadsheetId}.`);
  }
  const rowCount = tab.gridProperties?.rowCount ?? 0;
  if (rowCount >= minRows) return;
  await sheetsRequest(
    `/${spreadsheetId}:batchUpdate`,
    {
      method: "POST",
      body: JSON.stringify({
        requests: [
          {
            appendDimension: {
              sheetId: tab.sheetId,
              dimension: "ROWS",
              // Folga extra pra não precisar disso a cada lançamento.
              length: minRows - rowCount + 200,
            },
          },
        ],
      }),
    },
    [SHEETS_READWRITE_SCOPE],
  );
}

async function readValuesUncached(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
  range = "A:ZZ",
  valueRenderOption: ValueRenderOption = "FORMATTED_VALUE",
  allowGvizFallback = true,
): Promise<string[][]> {
  const spreadsheetId = resolveSpreadsheetId(spreadsheetKeyOrId);

  // Tenta a Google Sheets API v4, com retry curto em erro de limite de
  // requisição (429/quota) — sem isso, um pico passageiro de tráfego (vários
  // jogadores abrindo o app ao mesmo tempo, cada um disparando várias
  // leituras em paralelo) derrubava a leitura na hora, e a maioria dos
  // controllers engole esse erro (.catch(() => [])), fazendo a tela parecer
  // "sem dados" pro jogador mesmo os dados existindo. Escritas já tinham
  // esse retry (appendRow); leituras não tinham nenhum.
  // "Quota exceeded... Read requests per minute" é um limite por MINUTO —
  // um backoff curto (400ms/800ms) quase nunca sobrevive a isso, sobra pro
  // fallback GViz (que tem cota própria, separada, mas mais lenta/instável
  // sob pico). Detectado esse padrão específico (vs. um 429 genérico de
  // pico passageiro), espera bem mais e tenta mais vezes — em evento ao
  // vivo (ex: Grammys) com muita gente lendo/escrevendo ao mesmo tempo, dar
  // mais alguns segundos de chance aqui evita cair pro GViz (ou pro erro cru
  // que o jogador via) toda vez que o minuto de cota aperta.
  const attempts = 3;
  let ultimoErroV4: Error | null = null;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const a1Range = encodeURIComponent(buildA1Range(sheetName, range));
      const response = await sheetsRequest<GoogleSheetsValuesResponse>(
        `/${spreadsheetId}/values/${a1Range}?majorDimension=ROWS&valueRenderOption=${valueRenderOption}`,
        { method: "GET" },
        [SHEETS_READONLY_SCOPE],
      );
      return response.values || [];
    } catch (err) {
      ultimoErroV4 = err instanceof Error ? err : new Error(String(err));
      const ehCotaPorMinuto = /quota exceeded|requests per minute/i.test(ultimoErroV4.message);
      const ehLimiteDeRequisicao =
        ehCotaPorMinuto || /rate limit|429|resource_exhausted/i.test(ultimoErroV4.message);
      const isLastAttempt = attempt === attempts;
      // Só vale a pena tentar de novo em erro de limite passageiro — um 404
      // (aba não existe) ou 403 (sem permissão) nunca vai se resolver
      // tentando de novo, é desperdício de tempo antes do fallback GViz.
      if (!ehLimiteDeRequisicao || isLastAttempt) break;
      await sleep(ehCotaPorMinuto ? attempt * 1500 : attempt * 400);
    }
  }
  if (ultimoErroV4 && !allowGvizFallback) throw ultimoErroV4;
  if (ultimoErroV4) {
    console.warn(
      `[googleSheetsService] Falha na API v4 (${ultimoErroV4.message}). Usando fallback GViz CSV para "${sheetName}"...`,
    );
  }

  // Fallback transparente para exportação pública GViz CSV
  try {
    return await fetchGVizCsv(spreadsheetId, sheetName);
  } catch (err) {
    const erroFinal = err instanceof Error ? err : new Error(String(err));
    console.error(`[googleSheetsService] Erro ao ler "${sheetName}" via GViz CSV:`, erroFinal);
    // Registra no log didático (mesmo mecanismo já usado por appendRow) —
    // sem isso, uma leitura falhando de vez em quando não deixava rastro
    // nenhum além de um console.warn perdido nos logs do Worker, tornando
    // impossível confirmar se o problema é mesmo limite de API ou outra
    // coisa. Import dinâmico pra evitar dependência circular estática
    // (logSistemaService importa este arquivo).
    if (spreadsheetKeyOrId !== "logsSistema") {
      import("./logSistemaService")
        .then(({ registrarLogSistema, traduzirErroEscrita }) => {
          const mensagem = `API v4: ${ultimoErroV4?.message || "?"} | GViz: ${erroFinal.message}`;
          const { causaProvavel, comoResolver } = traduzirErroEscrita(mensagem);
          return registrarLogSistema({
            categoria: "Erro do app",
            oQueAconteceu: `Não consegui ler a aba "${sheetName}" (planilha "${String(spreadsheetKeyOrId)}") — falhou tanto pela API oficial quanto pelo fallback público.`,
            onde: `googleSheetsService.readValues("${String(spreadsheetKeyOrId)}", "${sheetName}")`,
            causaProvavel,
            comoResolver,
            detalheTecnico: mensagem,
          });
        })
        .catch(() => {});
    }
    // Antes devolvia [] em silêncio aqui — indistinguível de "a aba está
    // vazia mesmo", fazendo qualquer tela do app parecer "sem dados" quando
    // na real as duas formas de ler a planilha falharam (ex: pico de
    // chamadas na API do Sheets ao atualizar/voltar demais em pouco tempo).
    // Propaga o erro de verdade — quem chama decide se quer .catch(()=>[])
    // (tolerante) ou deixar subir pra virar um erro real na resposta.
    throw erroFinal;
  }
}

export async function readSheetObjects(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
  range = "A:ZZ",
): Promise<SheetRecord[]> {
  const rows = await readValues(spreadsheetKeyOrId, sheetName, range);
  return linhasParaObjetos(sheetName, rows);
}

/**
 * Parte pura de readSheetObjects (linhas cruas -> objetos por cabeçalho) —
 * separada pra que a leitura vinda do D1 (videosD1Leitura.ts) passe pelo
 * MESMO código e produza exatamente os mesmos objetos.
 */
export function linhasParaObjetos(sheetName: string, rows: string[][]): SheetRecord[] {
  if (rows.length < 2) return [];

  const rawHeaders = rows[0].map((header, index) => {
    const normalized = normalizeHeader(header);
    return normalized || `coluna_${index + 1}`;
  });
  const headers = dedupeHeaders(sheetName, rawHeaders);

  return rows
    .slice(1)
    .filter((row) => row.some((cell) => normalizeText(cell)))
    .map((row) => {
      const record: SheetRecord = {};
      headers.forEach((header, index) => {
        record[header] = normalizeText(row[index]);
      });
      return record;
    });
}

/**
 * Duas colunas podem ter o mesmo cabeçalho (ex.: a aba "Music Videos" tem
 * "ID da mensagem" duas vezes — uma para o grupo original do Telegram, outra
 * para o grupo de arquivo, que é o que o app realmente lê). Em vez de
 * descartar a segunda em silêncio, sufixamos com _2, _3... para preservar
 * as duas; quem consome decide explicitamente qual das colunas usar.
 */
export function dedupeHeaders(sheetName: string, headers: string[]): string[] {
  const seen = new Map<string, number>();
  return headers.map((header, index) => {
    const count = seen.get(header) ?? 0;
    seen.set(header, count + 1);
    if (count === 0) return header;
    const suffixed = `${header}_${count + 1}`;
    console.warn(
      `[googleSheetsService] Cabeçalhos duplicados na aba "${sheetName}": coluna ${index + 1} (chave "${header}") virou "${suffixed}" para não colidir com uma coluna anterior.`,
    );
    return suffixed;
  });
}

export async function findRows(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
  predicate: (row: string[], rowIndex: number) => boolean,
  range = "A:ZZ",
): Promise<{ rowIndex: number; row: string[] }[]> {
  const rows = await readValues(spreadsheetKeyOrId, sheetName, range);
  const matches: { rowIndex: number; row: string[] }[] = [];

  rows.forEach((row, index) => {
    if (predicate(row, index)) {
      matches.push({ rowIndex: index + 1, row });
    }
  });

  return matches;
}

// Retorna se a escrita realmente aconteceu (true) — ANTES só engolia erro
// com console.warn e nunca contava pro caller, o que fazia loops como o
// backfill de IDs (adminBackfillTopicIdsController) contarem uma linha como
// "atualizada" mesmo quando a chamada à API falhou (rate limit em rajada de
// escritas sequenciais sem espaçamento, confirmado ao vivo em 2026-10-06: só
// uma fração das linhas "atualizadas" reportadas realmente persistiu). 2
// tentativas extras com backoff curto, mesmo padrão já usado em appendRow.
// Espelho em tempo real pro D1 das abas de vídeo ("Music Videos" e
// "Comentarios_MV", planilha principal) — ver videosD1Sync.ts. Chamado
// DEPOIS de toda escrita bem-sucedida aqui embaixo, então nenhum controller
// precisa lembrar de espelhar. Import dinâmico (videosD1Sync importa este
// arquivo) e nunca lança: falha de espelho não derruba a escrita real.
async function espelharNoD1SeAplicavel(
  spreadsheetId: string,
  sheetName: string,
  params: { tipo: "update" | "append" | "delete"; range?: string; linhas?: number[] },
): Promise<void> {
  if (spreadsheetId !== SPREADSHEETS.principal) return;
  // QUALQUER aba espelhada, não só as de álbum: desde 10/12 o tópico do Fórum LÊ os comentários do espelho
  // (abas_espelho), então uma aba de comentário que só ressincronizasse na virada da hora deixaria o comentário
  // recém-escrito invisível por até uma hora — exatamente o defeito relatado em 02/12.
  try {
    const { aposEscritaEmAbaEspelhada } = await import("./espelhoAbasD1");
    await aposEscritaEmAbaEspelhada(sheetName);
  } catch (err) {
    console.warn(`[googleSheetsService] Espelho D1 de "${sheetName}" falhou (ignorado):`, err);
  }
  if (sheetName !== "Music Videos" && sheetName !== "Comentarios_MV") return;
  try {
    const { aposEscritaNaPlanilha } = await import("./videosD1Sync");
    await aposEscritaNaPlanilha({ sheetName, ...params });
  } catch (err) {
    console.warn(`[googleSheetsService] Espelho D1 de "${sheetName}" falhou (ignorado):`, err);
  }
}

async function updateValuesGoogle(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
  range: string,
  values: GoogleSheetMatrix,
): Promise<boolean> {
  const spreadsheetId = resolveSpreadsheetId(spreadsheetKeyOrId);
  const a1Range = encodeURIComponent(buildA1Range(sheetName, range));
  const attempts = 3;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      await sheetsRequest(
        `/${spreadsheetId}/values/${a1Range}?valueInputOption=USER_ENTERED`,
        {
          method: "PUT",
          body: JSON.stringify({
            majorDimension: "ROWS",
            values,
          }),
        },
        [SHEETS_READWRITE_SCOPE],
      );
      invalidateReadCache(spreadsheetId, sheetName);
      await espelharNoD1SeAplicavel(spreadsheetId, sheetName, { tipo: "update", range });
      return true;
    } catch (err) {
      const isLastAttempt = attempt === attempts;
      const mensagem = (err as Error).message;
      console.warn(
        `[googleSheetsService] Falha ao atualizar valores (tentativa ${attempt}/${attempts}, ${sheetName}!${range}): ${mensagem}`,
      );
      if (isLastAttempt) return false;
      await sleep(300 * attempt);
    }
  }
  return false;
}

/**
 * Atualiza várias células/ranges de uma vez (uma viagem de rede só, via
 * values:batchUpdate) — usado quando é preciso gravar N linhas isoladas
 * (ex.: um ID estável por linha) sem cair no problema de N chamadas
 * sequenciais a updateValues: além de lento, ultrapassa os 45s do
 * admin-call.yml bem antes de terminar (confirmado ao vivo, 2026-10-06, com
 * ~460 linhas). Retorna quantas das entradas foram de fato confirmadas
 * (todas, se a chamada única teve sucesso; nenhuma, caso contrário — o
 * batchUpdate do Sheets é atômico por requisição).
 */
async function updateValuesBatchGoogle(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  entries: { sheetName: string; range: string; values: GoogleSheetMatrix }[],
): Promise<boolean> {
  if (entries.length === 0) return true;
  const spreadsheetId = resolveSpreadsheetId(spreadsheetKeyOrId);
  const attempts = 3;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      await sheetsRequest(
        `/${spreadsheetId}/values:batchUpdate`,
        {
          method: "POST",
          body: JSON.stringify({
            valueInputOption: "USER_ENTERED",
            data: entries.map((e) => ({
              range: buildA1Range(e.sheetName, e.range),
              majorDimension: "ROWS",
              values: e.values,
            })),
          }),
        },
        [SHEETS_READWRITE_SCOPE],
      );
      for (const sheetName of new Set(entries.map((e) => e.sheetName))) {
        invalidateReadCache(spreadsheetId, sheetName);
      }
      for (const e of entries) {
        await espelharNoD1SeAplicavel(spreadsheetId, e.sheetName, { tipo: "update", range: e.range });
      }
      return true;
    } catch (err) {
      const isLastAttempt = attempt === attempts;
      const mensagem = (err as Error).message;
      console.warn(
        `[googleSheetsService] Falha no batchUpdate (tentativa ${attempt}/${attempts}, ${entries.length} entradas): ${mensagem}`,
      );
      if (isLastAttempt) return false;
      await sleep(300 * attempt);
    }
  }
  return false;
}

interface GoogleSheetsAppendResponse {
  updates?: {
    updatedRange?: string;
  };
}

// Anexa várias linhas de uma vez (uma chamada só à API) — usado por
// importações em lote, onde appendRow linha-a-linha seria lento demais.
async function appendRowsGoogle(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
  rows: GoogleSheetMatrix,
  range = "A:ZZ",
): Promise<void> {
  const spreadsheetId = resolveSpreadsheetId(spreadsheetKeyOrId);
  const a1Range = encodeURIComponent(buildA1Range(sheetName, range));
  await sheetsRequest(
    `/${spreadsheetId}/values/${a1Range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: "POST",
      body: JSON.stringify({ majorDimension: "ROWS", values: rows }),
    },
    [SHEETS_READWRITE_SCOPE],
  );
  invalidateReadCache(spreadsheetId, sheetName);
  // Sem número de linha na resposta usada aqui: ressincroniza a aba inteira.
  await espelharNoD1SeAplicavel(spreadsheetId, sheetName, { tipo: "update" });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Apaga linhas específicas (1-based, como aparecem em readValues) de uma
// aba — usado pra remover duplicatas/spam (ex: comentário repetido por
// falha de rede no client, jogador achando que não enviou e reenviando).
// Uma única chamada batchUpdate com um deleteDimension por linha, em
// ORDEM DECRESCENTE (apagar de baixo pra cima evita que remover uma linha
// desloque o índice das próximas antes delas serem apagadas).
async function deleteRowsGoogle(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
  rowIndexes1Based: number[],
  espelhar = true,
): Promise<void> {
  if (rowIndexes1Based.length === 0) return;
  const spreadsheetId = resolveSpreadsheetId(spreadsheetKeyOrId);
  const tabs = await listSheetTabs(spreadsheetId);
  const tab = tabs.find((t) => t.title === sheetName);
  if (!tab || tab.sheetId < 0) {
    throw new Error(`Aba "${sheetName}" não encontrada (sem sheetId) em ${spreadsheetId}.`);
  }
  const ordenadoDesc = [...new Set(rowIndexes1Based)].sort((a, b) => b - a);
  await sheetsRequest(
    `/${spreadsheetId}:batchUpdate`,
    {
      method: "POST",
      body: JSON.stringify({
        requests: ordenadoDesc.map((linha1Based) => ({
          deleteDimension: {
            range: {
              sheetId: tab.sheetId,
              dimension: "ROWS",
              // deleteDimension é 0-based e exclusivo no fim — linha 1-based
              // N vira o índice [N-1, N).
              startIndex: linha1Based - 1,
              endIndex: linha1Based,
            },
          },
        })),
      }),
    },
    [SHEETS_READWRITE_SCOPE],
  );
  invalidateReadCache(spreadsheetId, sheetName);
  if (espelhar) await espelharNoD1SeAplicavel(spreadsheetId, sheetName, { tipo: "delete", linhas: ordenadoDesc });
}

/**
 * Anexa uma linha e devolve o número da linha real onde ela caiu (1-based,
 * igual A1) — usado pra permitir reagir com emoji imediatamente após postar
 * um comentário, sem precisar reler a aba inteira pra achar a linha.
 * `null` quando a gravação falha mesmo após retry (comportamento silencioso
 * já existente).
 *
 * 2 tentativas extras com backoff curto — sem isso, gravações concorrentes
 * na mesma planilha (ex: vários comentários seguidos rápido) podiam esbarrar
 * num erro passageiro (rate limit) da API do Sheets e sumir sem deixar
 * rastro nenhum (nem no comentário salvo, nem no audit log REGISTRO).
 */
async function appendRowGoogle(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
  values: GoogleSheetRow,
  range = "A:ZZ",
  insertDataOption: "INSERT_ROWS" | "OVERWRITE" = "INSERT_ROWS",
): Promise<number | null> {
  const spreadsheetId = resolveSpreadsheetId(spreadsheetKeyOrId);
  const a1Range = encodeURIComponent(buildA1Range(sheetName, range));
  const attempts = 3;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const result = await sheetsRequest<GoogleSheetsAppendResponse>(
        `/${spreadsheetId}/values/${a1Range}:append?valueInputOption=USER_ENTERED&insertDataOption=${insertDataOption}`,
        {
          method: "POST",
          body: JSON.stringify({
            majorDimension: "ROWS",
            values: [values],
          }),
        },
        [SHEETS_READWRITE_SCOPE],
      );
      invalidateReadCache(spreadsheetId, sheetName);
      const updatedRange = result.updates?.updatedRange || "";
      // updatedRange vem tipo "'Comentarios_Musicas'!A123:D123" — extrai o 123.
      const match = updatedRange.match(/![A-Z]+(\d+)/);
      const linhaGravada = match ? parseInt(match[1], 10) : null;
      await espelharNoD1SeAplicavel(
        spreadsheetId,
        sheetName,
        linhaGravada ? { tipo: "append", linhas: [linhaGravada] } : { tipo: "update" },
      );
      return linhaGravada;
    } catch (err) {
      const isLastAttempt = attempt === attempts;
      const mensagem = (err as Error).message;
      console.warn(
        `[googleSheetsService] Falha ao anexar linha em "${sheetName}" (tentativa ${attempt}/${attempts}): ${mensagem}`,
      );
      if (isLastAttempt) {
        // Log didático — carregado via import dinâmico pra evitar dependência
        // circular estática (logSistemaService importa este arquivo). Nunca
        // grava log de si mesmo (evitaria loop se o log do log também falhar).
        if (spreadsheetKeyOrId !== "logsSistema") {
          import("./logSistemaService")
            .then(({ registrarLogSistema, traduzirErroEscrita }) => {
              const { causaProvavel, comoResolver } = traduzirErroEscrita(mensagem);
              return registrarLogSistema({
                categoria: "Falha de escrita",
                oQueAconteceu: `Não consegui gravar uma linha na aba "${sheetName}" (planilha "${String(spreadsheetKeyOrId)}") depois de ${attempts} tentativas.`,
                onde: `googleSheetsService.appendRow("${String(spreadsheetKeyOrId)}", "${sheetName}")`,
                causaProvavel,
                comoResolver,
                detalheTecnico: mensagem,
              });
            })
            .catch(() => {});
        }
        return null;
      }
      await sleep(attempt * 400);
    }
  }
  return null;
}

// Limpa células de VERDADE (API values:clear) — diferente de updateValues
// com "" (que GRAVA uma string vazia, ocupando a célula). BUG REAL
// confirmado em produção (2026-11-12, álbum da Amanda Brokne): escrever ""
// numa célula dentro do range de spill de um ARRAYFORMULA (ex: EDIÇÃO
// CHARTS!BD, onde o "Código único" das músicas é calculado por fórmula, não
// pelo app) BLOQUEIA o spill ali pra sempre — mesmo limpando de novo depois
// com updateValues([[""]]), a célula continua "ocupada" por uma string
// vazia, nunca genuinamente vazia, então a fórmula nunca volta a cobrir
// aquela linha (nem as de baixo). Só values:clear devolve a célula ao
// estado realmente vazio que permite o ARRAYFORMULA voltar a se espalhar
// até ali. Usado só pra REPARAR o estrago desse bug — nenhum fluxo normal
// deve gravar em cima de uma coluna de fórmula; ver fix em
// adminForumActionsController.ts/limparLinhaEdicaoCharts.
async function clearValuesGoogle(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
  range: string,
): Promise<boolean> {
  const spreadsheetId = resolveSpreadsheetId(spreadsheetKeyOrId);
  const a1Range = encodeURIComponent(buildA1Range(sheetName, range));
  try {
    await sheetsRequest(
      `/${spreadsheetId}/values/${a1Range}:clear`,
      { method: "POST", body: JSON.stringify({}) },
      [SHEETS_READWRITE_SCOPE],
    );
    invalidateReadCache(spreadsheetId, sheetName);
    return true;
  } catch (err) {
    console.warn(`[googleSheetsService] Falha ao limpar células (${sheetName}!${range}):`, err);
    return false;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PORTEIRO "D1 primeiro" (2026-11-18, ver porteiroD1.ts): as funções públicas
// abaixo decidem, aba por aba, se a operação vai para a planilha real (as
// implementações *Google acima, comportamento de sempre) ou para a planilha
// virtual no D1 + fila de backup. Abas fora do catálogo nunca consultam o KV.
// ─────────────────────────────────────────────────────────────────────────────

// Leitura no D1 quando a aba está "on" ou "pausado".
const leNoD1 = (e: EstadoAba) => e === "on" || e === "pausado";

/** Gravação em aba do porteiro: "carregando"/"pausado" recusam LANÇANDO (nunca fingem sucesso — revisão I1). */
function recusarSeEmTransicao(e: EstadoAba): void {
  if (e === "carregando" || e === "pausado") throw new Error(MENSAGEM_MANUTENCAO);
}

export async function readValues(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
  range = "A:ZZ",
  valueRenderOption: ValueRenderOption = "FORMATTED_VALUE",
): Promise<string[][]> {
  const id = resolveSpreadsheetId(spreadsheetKeyOrId);
  if (leNoD1(await estadoAba(id, sheetName))) return lerD1(id, sheetName, range);
  return readValuesGoogle(spreadsheetKeyOrId, sheetName, range, valueRenderOption);
}

/**
 * Só as últimas `n` linhas de dados (sem cabeçalho), em ordem de planilha.
 * Aba do porteiro lendo no D1: lê só a faixa final (não a aba inteira).
 * Outras abas: mesma leitura de sempre (com o cache de 15 s), cortada.
 */
export async function readUltimasLinhas(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
  n: number,
): Promise<string[][]> {
  const id = resolveSpreadsheetId(spreadsheetKeyOrId);
  if (leNoD1(await estadoAba(id, sheetName))) return lerUltimasD1(id, sheetName, n);
  if (n <= 0) return [];
  return (await readValuesGoogle(spreadsheetKeyOrId, sheetName)).slice(1).slice(-n);
}

export async function readValuesFresh(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
  range = "A:ZZ",
): Promise<string[][]> {
  const id = resolveSpreadsheetId(spreadsheetKeyOrId);
  if (leNoD1(await estadoAba(id, sheetName))) return lerD1(id, sheetName, range);
  return readValuesFreshGoogle(spreadsheetKeyOrId, sheetName, range);
}

export async function updateValues(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
  range: string,
  values: GoogleSheetMatrix,
): Promise<boolean> {
  const id = resolveSpreadsheetId(spreadsheetKeyOrId);
  const estado = await estadoAba(id, sheetName);
  if (estado === "off") return updateValuesGoogle(spreadsheetKeyOrId, sheetName, range, values);
  recusarSeEmTransicao(estado);
  await gravarD1(id, sheetName, range, values);
  await espelharNoD1SeAplicavel(id, sheetName, { tipo: "update", range });
  return true;
}

export async function updateValuesBatch(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  entries: { sheetName: string; range: string; values: GoogleSheetMatrix }[],
): Promise<boolean> {
  if (entries.length === 0) return true;
  const id = resolveSpreadsheetId(spreadsheetKeyOrId);
  const estados = await Promise.all(entries.map((e) => estadoAba(id, e.sheetName)));
  estados.forEach(recusarSeEmTransicao);
  const noD1 = entries.filter((_, i) => estados[i] === "on");
  const noGoogle = entries.filter((_, i) => estados[i] === "off");
  for (const e of noD1) {
    await gravarD1(id, e.sheetName, e.range, e.values);
    await espelharNoD1SeAplicavel(id, e.sheetName, { tipo: "update", range: e.range });
  }
  return noGoogle.length ? updateValuesBatchGoogle(spreadsheetKeyOrId, noGoogle) : true;
}

export async function appendRows(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
  rows: GoogleSheetMatrix,
  range = "A:ZZ",
): Promise<void> {
  const id = resolveSpreadsheetId(spreadsheetKeyOrId);
  const estado = await estadoAba(id, sheetName);
  if (estado === "off") return appendRowsGoogle(spreadsheetKeyOrId, sheetName, rows, range);
  recusarSeEmTransicao(estado);
  const linhas: number[] = [];
  for (const r of rows) linhas.push(await appendD1(id, sheetName, r, range));
  await espelharNoD1SeAplicavel(id, sheetName, { tipo: "append", linhas });
}

export async function deleteRows(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
  rowIndexes1Based: number[],
): Promise<void> {
  if (rowIndexes1Based.length === 0) return;
  const id = resolveSpreadsheetId(spreadsheetKeyOrId);
  const estado = await estadoAba(id, sheetName);
  if (estado === "off") return deleteRowsGoogle(spreadsheetKeyOrId, sheetName, rowIndexes1Based);
  recusarSeEmTransicao(estado);
  const ordenadoDesc = [...new Set(rowIndexes1Based)].sort((a, b) => b - a);
  await removerD1(id, sheetName, ordenadoDesc);
  await espelharNoD1SeAplicavel(id, sheetName, { tipo: "delete", linhas: ordenadoDesc });
}

/** Em aba do porteiro ligada, devolve a linha gravada; falha LANÇA (nunca null). */
export async function appendRow(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
  values: GoogleSheetRow,
  range = "A:ZZ",
  insertDataOption: "INSERT_ROWS" | "OVERWRITE" = "INSERT_ROWS",
): Promise<number | null> {
  const id = resolveSpreadsheetId(spreadsheetKeyOrId);
  const estado = await estadoAba(id, sheetName);
  if (estado === "off") return appendRowGoogle(spreadsheetKeyOrId, sheetName, values, range, insertDataOption);
  recusarSeEmTransicao(estado);
  const linha = await appendD1(id, sheetName, values, range);
  await espelharNoD1SeAplicavel(id, sheetName, { tipo: "append", linhas: [linha] });
  return linha;
}

export async function clearValues(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
  range: string,
): Promise<boolean> {
  const id = resolveSpreadsheetId(spreadsheetKeyOrId);
  const estado = await estadoAba(id, sheetName);
  if (estado === "off") return clearValuesGoogle(spreadsheetKeyOrId, sheetName, range);
  recusarSeEmTransicao(estado);
  await limparD1(id, sheetName, range);
  await espelharNoD1SeAplicavel(id, sheetName, { tipo: "update", range });
  return true;
}

export async function ensureSheetTab(spreadsheetKeyOrId: SpreadsheetKey | string, sheetName: string): Promise<void> {
  const id = resolveSpreadsheetId(spreadsheetKeyOrId);
  if (abaDoPorteiro(id, sheetName) && (await estadoAba(id, sheetName)) !== "off") return;
  return ensureSheetTabGoogle(spreadsheetKeyOrId, sheetName);
}

export async function ensureRowCapacity(
  spreadsheetKeyOrId: SpreadsheetKey | string,
  sheetName: string,
  minRows: number,
): Promise<void> {
  const id = resolveSpreadsheetId(spreadsheetKeyOrId);
  if (leNoD1(await estadoAba(id, sheetName))) return;
  return ensureRowCapacityGoogle(spreadsheetKeyOrId, sheetName, minRows);
}

/** values:batchUpdate na planilha real, LANÇANDO o erro original (sem retry) — só para o despachante. */
async function loteLancando(
  spreadsheetId: string,
  entries: { sheetName: string; range: string; values: GoogleSheetMatrix }[],
): Promise<void> {
  await sheetsRequest(
    `/${spreadsheetId}/values:batchUpdate`,
    {
      method: "POST",
      body: JSON.stringify({
        valueInputOption: "USER_ENTERED",
        data: entries.map((e) => ({ range: buildA1Range(e.sheetName, e.range), majorDimension: "ROWS", values: e.values })),
      }),
    },
    [SHEETS_READWRITE_SCOPE],
  );
  for (const sheetName of new Set(entries.map((e) => e.sheetName))) invalidateReadCache(spreadsheetId, sheetName);
}

/**
 * deleteRows na planilha real (já lança erro), SEM disparar o espelho — só
 * para o despachante: ele copia o que já está no D1, não há o que espelhar.
 */
export const deleteRowsDireto = (spreadsheetId: string, sheetName: string, linhas: number[]) =>
  deleteRowsGoogle(spreadsheetId, sheetName, linhas, false);

/** values:clear na planilha real, LANÇANDO o erro original — só para o despachante. */
async function limparLancando(spreadsheetId: string, sheetName: string, range: string): Promise<void> {
  await sheetsRequest(
    `/${spreadsheetId}/values/${encodeURIComponent(buildA1Range(sheetName, range))}:clear`,
    { method: "POST", body: JSON.stringify({}) },
    [SHEETS_READWRITE_SCOPE],
  );
  invalidateReadCache(spreadsheetId, sheetName);
}

/**
 * Acesso DIRETO à planilha real, sem passar pelo porteiro — só para o
 * despachante da fila de backup e para a carga inicial / integridade.
 */
export const googleDireto = {
  readValues: readValuesGoogle,
  readValuesFresh: readValuesFreshGoogle,
  updateValues: updateValuesGoogle,
  updateValuesBatch: updateValuesBatchGoogle,
  appendRow: appendRowGoogle,
  deleteRows: deleteRowsGoogle,
  clearValues: clearValuesGoogle,
  loteLancando,
  limparLancando,
  /** Fórmulas cruas (FORMULA), sem cache e sem GViz — lança em erro. */
  lerFormulas: (spreadsheetKeyOrId: SpreadsheetKey | string, sheetName: string) =>
    readValuesUncached(spreadsheetKeyOrId, sheetName, "A:ZZ", "FORMULA", false),
  ensureSheetTab: ensureSheetTabGoogle,
  ensureRowCapacity: ensureRowCapacityGoogle,
};

export const googleSheetsService = {
  SPREADSHEETS,
  readValues,
  readUltimasLinhas,
  readSheetObjects,
  findRows,
  updateValues,
  updateValuesBatch,
  appendRow,
  deleteRows,
  principal: {
    readValues: (sheetName: string, range?: string) => readValues("principal", sheetName, range),
    readUltimasLinhas: (sheetName: string, n: number) => readUltimasLinhas("principal", sheetName, n),
    // Lê o valor REAL da célula, sem aplicar formatação/locale (ver
    // comentário em cima de ValueRenderOption) — usar sempre que o número
    // lido vai ser usado em cálculo (nunca só exibido), pra nunca
    // confundir o formato de exibição de uma célula com o valor de
    // verdade guardado nela.
    readValuesRaw: (sheetName: string, range?: string) =>
      readValues("principal", sheetName, range, "UNFORMATTED_VALUE"),
    readValuesFresh: (sheetName: string, range?: string) =>
      readValuesFresh("principal", sheetName, range),
    ensureRowCapacity: (sheetName: string, minRows: number) =>
      ensureRowCapacity("principal", sheetName, minRows),
    readSheetObjects: (sheetName: string, range?: string) =>
      readSheetObjects("principal", sheetName, range),
    findRows: (
      sheetName: string,
      predicate: (row: string[], index: number) => boolean,
      range?: string,
    ) => findRows("principal", sheetName, predicate, range),
    updateValues: (sheetName: string, range: string, values: GoogleSheetMatrix) =>
      updateValues("principal", sheetName, range, values),
    updateValuesBatch: (
      entries: { sheetName: string; range: string; values: GoogleSheetMatrix }[],
    ) => updateValuesBatch("principal", entries),
    appendRow: (sheetName: string, values: GoogleSheetRow, range?: string) =>
      appendRow("principal", sheetName, values, range),
    deleteRows: (sheetName: string, rowIndexes1Based: number[]) =>
      deleteRows("principal", sheetName, rowIndexes1Based),
  },
  registrosCharts: {
    readValues: (sheetName: string, range?: string) =>
      readValues("registrosCharts", sheetName, range),
    readValuesFresh: (sheetName: string, range?: string) =>
      readValuesFresh("registrosCharts", sheetName, range),
    ensureRowCapacity: (sheetName: string, minRows: number) =>
      ensureRowCapacity("registrosCharts", sheetName, minRows),
    readSheetObjects: (sheetName: string, range?: string) =>
      readSheetObjects("registrosCharts", sheetName, range),
    findRows: (
      sheetName: string,
      predicate: (row: string[], index: number) => boolean,
      range?: string,
    ) => findRows("registrosCharts", sheetName, predicate, range),
    updateValues: (sheetName: string, range: string, values: GoogleSheetMatrix) =>
      updateValues("registrosCharts", sheetName, range, values),
    updateValuesBatch: (
      entries: { sheetName: string; range: string; values: GoogleSheetMatrix }[],
    ) => updateValuesBatch("registrosCharts", entries),
    appendRow: (
      sheetName: string,
      values: GoogleSheetRow,
      range?: string,
      insertDataOption?: "INSERT_ROWS" | "OVERWRITE",
    ) => appendRow("registrosCharts", sheetName, values, range, insertDataOption),
  },
  edicaoCharts: {
    readValues: (sheetName: string, range?: string) => readValues("edicaoCharts", sheetName, range),
    readValuesFresh: (sheetName: string, range?: string) =>
      readValuesFresh("edicaoCharts", sheetName, range),
    readValuesRaw: (sheetName: string, range?: string) =>
      readValues("edicaoCharts", sheetName, range, "UNFORMATTED_VALUE"),
    readValuesFormula: (sheetName: string, range?: string) =>
      readValues("edicaoCharts", sheetName, range, "FORMULA"),
    readSheetObjects: (sheetName: string, range?: string) =>
      readSheetObjects("edicaoCharts", sheetName, range),
    findRows: (
      sheetName: string,
      predicate: (row: string[], index: number) => boolean,
      range?: string,
    ) => findRows("edicaoCharts", sheetName, predicate, range),
    updateValues: (sheetName: string, range: string, values: GoogleSheetMatrix) =>
      updateValues("edicaoCharts", sheetName, range, values),
    clearValues: (sheetName: string, range: string) => clearValues("edicaoCharts", sheetName, range),
    appendRow: (sheetName: string, values: GoogleSheetRow, range?: string) =>
      appendRow("edicaoCharts", sheetName, values, range),
    deleteRows: (sheetName: string, rowIndexes1Based: number[]) =>
      deleteRows("edicaoCharts", sheetName, rowIndexes1Based),
  },
  saidosCharts: {
    readValues: (sheetName: string, range?: string) => readValues("saidosCharts", sheetName, range),
    readSheetObjects: (sheetName: string, range?: string) =>
      readSheetObjects("saidosCharts", sheetName, range),
    findRows: (
      sheetName: string,
      predicate: (row: string[], index: number) => boolean,
      range?: string,
    ) => findRows("saidosCharts", sheetName, predicate, range),
    updateValues: (sheetName: string, range: string, values: GoogleSheetMatrix) =>
      updateValues("saidosCharts", sheetName, range, values),
    appendRow: (sheetName: string, values: GoogleSheetRow, range?: string) =>
      appendRow("saidosCharts", sheetName, values, range),
  },
  usuarios: {
    readValues: (sheetName: string, range?: string) => readValues("usuarios", sheetName, range),
    readValuesFresh: (sheetName: string, range?: string) => readValuesFresh("usuarios", sheetName, range),
    readSheetObjects: (sheetName: string, range?: string) =>
      readSheetObjects("usuarios", sheetName, range),
    findRows: (
      sheetName: string,
      predicate: (row: string[], index: number) => boolean,
      range?: string,
    ) => findRows("usuarios", sheetName, predicate, range),
    updateValues: (sheetName: string, range: string, values: GoogleSheetMatrix) =>
      updateValues("usuarios", sheetName, range, values),
    appendRow: (
      sheetName: string,
      values: GoogleSheetRow,
      range?: string,
      insertDataOption?: "INSERT_ROWS" | "OVERWRITE",
    ) => appendRow("usuarios", sheetName, values, range, insertDataOption),
  },
  agendaTV: {
    readValues: (sheetName: string, range?: string) => readValues("agendaTV", sheetName, range),
    readSheetObjects: (sheetName: string, range?: string) =>
      readSheetObjects("agendaTV", sheetName, range),
    findRows: (
      sheetName: string,
      predicate: (row: string[], index: number) => boolean,
      range?: string,
    ) => findRows("agendaTV", sheetName, predicate, range),
    updateValues: (sheetName: string, range: string, values: GoogleSheetMatrix) =>
      updateValues("agendaTV", sheetName, range, values),
    appendRow: (sheetName: string, values: GoogleSheetRow, range?: string) =>
      appendRow("agendaTV", sheetName, values, range),
  },
  // Charts — só leitura, planilhas editoriais mantidas fora do app.
  chartsBase: {
    readValues: (sheetName: string, range?: string, valueRenderOption?: "FORMATTED_VALUE" | "UNFORMATTED_VALUE" | "FORMULA") =>
      readValues("chartsBase", sheetName, range, valueRenderOption),
    updateValues: (sheetName: string, range: string, values: GoogleSheetMatrix) =>
      updateValues("chartsBase", sheetName, range, values),
  },
  chartsCountries: {
    readValues: (sheetName: string, range?: string) =>
      readValues("chartsCountries", sheetName, range),
  },
  chartsAlbums: {
    readValues: (sheetName: string, range?: string) => readValues("chartsAlbums", sheetName, range),
  },
  chartsMonthly: {
    readValues: (sheetName: string, range?: string) =>
      readValues("chartsMonthly", sheetName, range),
  },
  chartsRealtime: {
    readValues: (sheetName: string, range?: string) =>
      readValues("chartsRealtime", sheetName, range),
  },
  chartsTop50: {
    readValues: (sheetName: string, range?: string) => readValues("chartsTop50", sheetName, range),
    findRows: (
      sheetName: string,
      predicate: (row: string[], index: number) => boolean,
      range?: string,
    ) => findRows("chartsTop50", sheetName, predicate, range),
    updateValues: (sheetName: string, range: string, values: GoogleSheetMatrix) =>
      updateValues("chartsTop50", sheetName, range, values),
    appendRow: (sheetName: string, values: GoogleSheetRow, range?: string) =>
      appendRow("chartsTop50", sheetName, values, range),
  },
  chartsReleases: {
    readValues: (sheetName: string, range?: string) =>
      readValues("chartsReleases", sheetName, range),
  },
  logsSistema: {
    readValues: (sheetName: string, range?: string) => readValues("logsSistema", sheetName, range),
    appendRow: (sheetName: string, values: GoogleSheetRow, range?: string) =>
      appendRow("logsSistema", sheetName, values, range),
    updateValues: (sheetName: string, range: string, values: GoogleSheetMatrix) =>
      updateValues("logsSistema", sheetName, range, values),
    updateValuesBatch: (entries: { sheetName: string; range: string; values: GoogleSheetMatrix }[]) =>
      updateValuesBatch("logsSistema", entries),
  },
};
