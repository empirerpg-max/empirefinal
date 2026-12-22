import { test, expect, beforeEach, mock } from "bun:test";
// Premiações no cache do KV (fase D, D-II, grupo 1): `/api/awards/todos` era a
// rota mais CARA do caminho de jogador — 1 leitura da aba índice + 1 por
// premiação cadastrada (9 hoje, mais a cada premiação nova), e o cache de 10 min
// era por isolate, que o Worker troca o tempo todo.
//
// Uso: scripts/rodar-testes-isolados.sh scripts/awards-cache-kv.test.ts
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
mock.module(R + "services/logSistemaService.ts", () => ({
  registrarLogSistema: async () => {},
  traduzirErroEscrita: () => ({ causaProvavel: "", comoResolver: "" }),
}));

// A planilha é trocada no nível do módulo (readValues é export, não dá para
// reatribuir): carrega o módulo de verdade, espalha e troca só `readValues`.
const Greal = await import(R + "services/googleSheetsService.ts");
let lerFalso: (k: string, aba: string, faixa?: string) => Promise<string[][]> = async () => [];
mock.module(R + "services/googleSheetsService.ts", () => ({
  ...Greal,
  readValues: (k: string, aba: string, faixa?: string) => lerFalso(k, aba, faixa),
}));
const { invalidateCache } = await import(R + "services/shortCache.ts");
const { invalidarNoKv } = await import(R + "services/cacheKv.ts");
const { getAwardsFlatController, CHAVE_CACHE_AWARDS } = await import(R + "controllers/awardsController.ts");

// --------------------------------------------------------------- planilha falsa
// Três premiações na aba índice: o custo antigo é 1 + 3 leituras.
const INDICE = [["Award", "Ano"], ["Grammy Awards", "2026"], ["VMA", "2026"], ["Empire Awards", "2026"]];
const LINHAS: Record<string, string[][]> = {
  "Grammy Awards": [
    ["Ano", "x", "Categoria", "Status", "Título", "Artista"],
    ["2026", "", "Record of the Year", "Vencedor", "Bad Behavior", "Jessica Johnson"],
    ["2026", "", "Song of the Year", "Indicado", "Follia", "SA5M & Moon Girls"],
    // linha sem artista não entra na resposta (regra de hoje)
    ["2026", "", "Sem resultado", "", "", ""],
  ],
  VMA: [
    ["Ano", "x", "Categoria", "Status", "Título", "Artista"],
    // status vazio conta como vencedor (regra de hoje)
    ["2025", "", "Video of the Year", "", "Clipe", "Rayna"],
  ],
  "Empire Awards": [["Ano", "x", "Categoria", "Status", "Título", "Artista"]],
};

let leituras: string[] = [];
function instalarPlanilha() {
  leituras = [];
  lerFalso = async (_k: string, aba: string, faixa?: string) => {
    leituras.push(`${aba}!${faixa || "(inteira)"}`);
    if (aba === "AWARDS" || aba === "Awards" || faixa === "A:B") return INDICE;
    return LINHAS[aba] || [];
  };
}

// --------------------------------------------------------------------- KV falso
let kvMapa = new Map<string, string>();
let kvFalha = false;
let puts: { chave: string; valor: string; ttl?: number }[] = [];
function instalarKv() {
  kvMapa = new Map();
  puts = [];
  kvFalha = false;
  (globalThis as Record<string, unknown>).__FLAGS_KV__ = {
    get: async (k: string) => {
      if (kvFalha) throw new Error("KV fora do ar");
      return kvMapa.get(k) ?? null;
    },
    put: async (k: string, v: string, o?: { expirationTtl?: number }) => {
      if (kvFalha) throw new Error("KV fora do ar");
      puts.push({ chave: k, valor: v, ttl: o?.expirationTtl });
      kvMapa.set(k, v);
    },
    delete: async (k: string) => {
      kvMapa.delete(k);
    },
  };
}

const pedir = async () => {
  const r = await getAwardsFlatController();
  return (await r.json()) as any;
};
/** Simula isolate NOVO: o cache em memória morre, o KV sobrevive. */
const isolateNovo = () => invalidateCache(CHAVE_CACHE_AWARDS);

beforeEach(async () => {
  instalarPlanilha();
  instalarKv();
  await invalidarNoKv(CHAVE_CACHE_AWARDS);
  instalarPlanilha();
});

test("comparador: isolate novo com o KV quente devolve o MESMO JSON, sem ler a planilha", async () => {
  const primeiro = await pedir();
  expect(primeiro.success).toBe(true);
  // o caminho frio paga 1 (índice) + 3 (uma por premiação)
  expect(leituras.length).toBe(4);
  expect(primeiro.data.length).toBe(3);

  isolateNovo();
  leituras = [];
  const segundo = await pedir();
  expect(JSON.stringify(segundo.data)).toBe(JSON.stringify(primeiro.data));
  expect(leituras).toEqual([]); // nenhuma leitura do Google
});

test("o segundo pedido do MESMO isolate não gasta nem o get do KV", async () => {
  await pedir();
  const antes = kvMapa.size;
  leituras = [];
  let gets = 0;
  const kv = (globalThis as Record<string, unknown>).__FLAGS_KV__ as any;
  const getOriginal = kv.get;
  kv.get = async (k: string) => { gets++; return getOriginal(k); };
  await pedir();
  expect(gets).toBe(0);
  expect(leituras).toEqual([]);
  expect(kvMapa.size).toBe(antes);
  kv.get = getOriginal;
});

test("grava no KV com envelope de formato e o TTL padrão, e a chave não tem id de ninguém", async () => {
  await pedir();
  expect(puts.length).toBe(1);
  expect(puts[0].chave).toBe("awards:flat-all");
  // 30 min: TTL curto demais estoura o limite de GRAVAÇÕES do KV no plano
  // gratuito (1.000/dia) — ver TTL_CACHE_COMPARTILHADO_S.
  const { TTL_CACHE_COMPARTILHADO_S } = await import(R + "services/cacheKv.ts");
  expect(puts[0].ttl).toBe(TTL_CACHE_COMPARTILHADO_S);
  expect(TTL_CACHE_COMPARTILHADO_S).toBe(1800);
  const env = JSON.parse(puts[0].valor);
  expect(env.v).toBe(1);
  expect(Array.isArray(env.dados)).toBe(true);
  // nada por jogador no cache compartilhado
  expect(puts[0].chave).not.toMatch(/\d{5,}/);
});

test("KV fora do ar: a resposta sai igual, lendo a planilha (cache não pode virar tela vazia)", async () => {
  const bom = await pedir();
  isolateNovo();
  kvFalha = true;
  instalarPlanilha();
  const comFalha = await pedir();
  expect(comFalha.success).toBe(true);
  expect(JSON.stringify(comFalha.data)).toBe(JSON.stringify(bom.data));
  expect(leituras.length).toBe(4); // leu da planilha, como antes do cache
});

test("valor estragado ou de formato antigo no KV é ignorado, não servido torto", async () => {
  const bom = await pedir();
  for (const ruim of ["{nao e json", JSON.stringify({ v: 0, dados: [] }), JSON.stringify({ dados: "x" })]) {
    isolateNovo();
    kvMapa.set(CHAVE_CACHE_AWARDS, ruim);
    instalarPlanilha();
    const d = await pedir();
    expect(JSON.stringify(d.data)).toBe(JSON.stringify(bom.data));
    expect(leituras.length).toBe(4);
  }
});

test("invalidar apaga nos dois lugares: o isolate e o KV", async () => {
  await pedir();
  expect(kvMapa.has(CHAVE_CACHE_AWARDS)).toBe(true);
  await invalidarNoKv(CHAVE_CACHE_AWARDS);
  expect(kvMapa.has(CHAVE_CACHE_AWARDS)).toBe(false);
  instalarPlanilha();
  await pedir();
  expect(leituras.length).toBe(4); // releu a planilha
});

test("sem KV nenhum (ambiente antigo), funciona igual a hoje", async () => {
  delete (globalThis as Record<string, unknown>).__FLAGS_KV__;
  isolateNovo();
  instalarPlanilha();
  const d = await pedir();
  expect(d.success).toBe(true);
  expect(d.data.length).toBe(3);
  expect(leituras.length).toBe(4);
  instalarKv();
});

// --------------------------------------------------- a peça em si (`cacheKv`)
// Usada também pelas 3 abas LEGADAS do tópico do Fórum (`Comentarios`,
// `Comentarios_EmpirePlay`, `Topicos_EmpirePlay`), que nada no backend escreve e
// que eram lidas a cada tópico aberto em todo isolate novo.
const CK = await import(R + "services/cacheKv.ts");

test("valor acima do limite não vai para o KV, mas a resposta é a mesma", async () => {
  const grande = { texto: "x".repeat(CK.LIMITE_BYTES + 10) };
  let montagens = 0;
  const pega = () =>
    CK.lerOuMontar("teste:grande", 600, async () => {
      montagens++;
      return grande;
    });
  expect(await pega()).toEqual(grande);
  expect(puts.find((p) => p.chave === "teste:grande")).toBeUndefined();
  expect(kvMapa.has("teste:grande")).toBe(false);
  // o cache de isolate continua valendo (não montou de novo)
  expect(await pega()).toEqual(grande);
  expect(montagens).toBe(1);
  // e num isolate novo monta de novo, em vez de servir vazio
  invalidateCache("teste:grande");
  expect(await pega()).toEqual(grande);
  expect(montagens).toBe(2);
});

test("valor abaixo do limite: isolate novo pega do KV sem montar", async () => {
  let montagens = 0;
  const pega = () =>
    CK.lerOuMontar("teste:pequeno", 600, async () => {
      montagens++;
      return [{ a: 1 }, { a: 2 }];
    });
  expect(await pega()).toEqual([{ a: 1 }, { a: 2 }]);
  expect(montagens).toBe(1);
  invalidateCache("teste:pequeno");
  expect(await pega()).toEqual([{ a: 1 }, { a: 2 }]);
  expect(montagens).toBe(1); // veio do KV
  await CK.invalidarNoKv("teste:pequeno");
  expect(await pega()).toEqual([{ a: 1 }, { a: 2 }]);
  expect(montagens).toBe(2); // invalidado nos dois lugares
});

test("TTL mínimo de 60 s: um TTL curto demais não vira gravação a cada pedido", async () => {
  await CK.lerOuMontar("teste:ttl", 1, async () => ({ ok: true }));
  expect(puts.find((p) => p.chave === "teste:ttl")?.ttl).toBe(60);
});
