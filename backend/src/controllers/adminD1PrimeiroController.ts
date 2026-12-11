// Admin do catálogo "D1 primeiro" (spec docs/superpowers/specs/2026-11-18-catalogo-d1-primeiro-design.md):
// carga inicial (planilha real -> planilha virtual, conferida célula a
// célula), ligar/desligar cada aba, status e verificação de integridade.
// Nunca copia a planilha para o D1 de uma aba já ligada.
import { getCatalogoDb } from "../services/catalogoDbService";
import { googleDireto } from "../services/googleSheetsService";
import { registrarLogSistema } from "../services/logSistemaService";
import { substituirAba, indiceParaColuna } from "../services/planilhaVirtualD1";
import {
  ABAS_D1_PRIMEIRO,
  PLANILHA_PRINCIPAL_ID as P,
  definirEstadoAba,
  estadoAba,
  estadoAbaSemCache,
  garantirTabelas,
  lerD1,
  type EstadoAba,
} from "../services/porteiroD1";
import { despacharFila } from "../services/despachanteFilaBackup";
import { requestProvesAdmin } from "../services/sessionService";

type Aba = (typeof ABAS_D1_PRIMEIRO)[number];
const ehAba = (a: string): a is Aba => (ABAS_D1_PRIMEIRO as readonly string[]).includes(a);

function db() {
  const d = getCatalogoDb();
  if (!d) throw new Error("Banco do catálogo (D1) indisponível.");
  return d;
}

async function pendentesDaAba(aba: string): Promise<number> {
  await garantirTabelas();
  const r = await db().prepare("SELECT count(*) AS n FROM fila_backup_planilha WHERE planilha = ? AND aba = ?").bind(P, aba).all<{ n: number }>();
  return r.results?.[0]?.n ?? 0;
}

async function linhasNoD1(aba: string): Promise<number> {
  await garantirTabelas();
  const r = await db().prepare("SELECT count(*) AS n FROM planilha_virtual WHERE planilha = ? AND aba = ?").bind(P, aba).all<{ n: number }>();
  return r.results?.[0]?.n ?? 0;
}

const abaInexistente = (err: unknown) => /unable to parse range/i.test(err instanceof Error ? err.message : String(err));

async function lerPlanilhaReal(aba: string, formulas = false): Promise<string[][]> {
  try {
    return formulas ? await googleDireto.lerFormulas(P, aba) : await googleDireto.readValuesFresh(P, aba);
  } catch (err) {
    if (abaInexistente(err)) return [];
    throw err;
  }
}

const aparar = (rows: string[][]) => {
  const out = rows.map((r) => {
    const c = r.map((v) => (v == null ? "" : String(v)));
    while (c.length && c[c.length - 1] === "") c.pop();
    return c;
  });
  while (out.length && out[out.length - 1].length === 0) out.pop();
  return out;
};

function linhasDiferentes(a: string[][], b: string[][]): number[] {
  const x = aparar(a);
  const y = aparar(b);
  const out: number[] = [];
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if (JSON.stringify(x[i] ?? []) !== JSON.stringify(y[i] ?? [])) out.push(i + 1);
  }
  return out;
}

export type ResultadoCarga =
  | { ok: true; linhas: number }
  | {
      ok: false;
      motivo: "aba-invalida" | "ja-ligada" | "fila-pendente" | "formula" | "divergencia" | "erro";
      celulas?: string[];
      linhas?: number[];
      erro?: string;
    };

// Espera padrão das transições: o estado de cada aba fica em cache por 30 s
// em cada servidor; esperando 31 s todos já viram a mudança (o estado mora
// no D1, consistente na hora — sem o atraso de propagação do KV).
const ESPERA_TRANSICAO_MS = 31_000;

/** Statements por batch na carga inicial (ver carregarAba). */
const PEDACO_CARGA = 150;

export async function carregarAba(aba: string, opts: { esperaMs?: number } = {}): Promise<ResultadoCarga> {
  if (!ehAba(aba)) return { ok: false, motivo: "aba-invalida" };
  // Nunca recopia a planilha por cima de uma aba que já tem o D1 como
  // verdade (revisão I5) — lido sem cache.
  if ((await estadoAbaSemCache(aba)) !== "off") return { ok: false, motivo: "ja-ligada" };
  if ((await pendentesDaAba(aba)) > 0) return { ok: false, motivo: "fila-pendente" };
  await definirEstadoAba(aba, "carregando");
  try {
    // Espera todos os servidores verem "carregando" (gravações recusadas)
    // antes de copiar a planilha. As leituras do Google vão JUNTO com a
    // espera (`googleDireto` não passa pelo porteiro, então ler agora é
    // inofensivo — a cópia só acontece depois): numa aba grande como
    // "Musicas" (900 linhas com a letra inteira) são dezenas de segundos a
    // menos, e o pedido tem limite de tempo na borda.
    const espera = opts.esperaMs ?? ESPERA_TRANSICAO_MS;
    const lendoFormulas = lerPlanilhaReal(aba, true);
    const lendoValores = lerPlanilhaReal(aba);
    // Sem isto, uma falha na leitura viraria "rejeição não tratada" antes do await de baixo.
    const guardado = Promise.allSettled([lendoFormulas, lendoValores]);
    if (espera > 0) await new Promise((r) => setTimeout(r, espera));
    await guardado;

    const formulas = await lendoFormulas;
    const celulas: string[] = [];
    formulas.forEach((row, i) =>
      row.forEach((v, j) => {
        if (typeof v === "string" && v.startsWith("=")) celulas.push(`${indiceParaColuna(j)}${i + 1}`);
      }),
    );
    if (celulas.length) {
      await definirEstadoAba(aba, "off");
      return { ok: false, motivo: "formula", celulas };
    }

    const linhas = await lendoValores;
    // Em pedaços: "Musicas" tem ~900 linhas com a letra inteira dentro, e um
    // batch único passaria do tamanho que o D1 aceita num pedido. Não precisa
    // ser atômico — a aba está "carregando" (gravações recusadas) e qualquer
    // falha volta para "off"; a carga seguinte recomeça apagando a aba.
    const stmts = await substituirAba(P, aba, linhas);
    for (let i = 0; i < stmts.length; i += PEDACO_CARGA) await db().batch(stmts.slice(i, i + PEDACO_CARGA));
    const diferentes = linhasDiferentes(linhas, await lerD1(P, aba));
    if (diferentes.length) {
      await definirEstadoAba(aba, "off");
      return { ok: false, motivo: "divergencia", linhas: diferentes };
    }
    await definirEstadoAba(aba, "on");
    // A partir daqui o D1 é a verdade desta aba, então a cópia antiga
    // planilha -> D1 (`abas_espelho`, que o Fórum lia antes desta fase) não
    // tem mais função: ninguém a lê e nada a atualiza. Some com ela para não
    // deixar linha velha ocupando o banco (nem alguém servir comentário
    // desatualizado por engano).
    await db().prepare("DELETE FROM abas_espelho WHERE aba = ?").bind(aba).run().catch(() => {});
    await registrarLogSistema({
      categoria: "Ação concluída",
      oQueAconteceu: `Aba "${aba}" passou a ser lida e gravada no D1 (planilha vira backup). ${linhas.length} linha(s) copiadas.`,
      onde: "carregarAba",
    }).catch(() => {});
    return { ok: true, linhas: linhas.length };
  } catch (err) {
    await definirEstadoAba(aba, "off");
    return { ok: false, motivo: "erro", erro: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Volta a aba para a planilha real com segurança (revisão C2): pausa as
 * gravações (leituras seguem no D1), espera todos os servidores verem,
 * esvazia a fila na planilha e confere planilha x D1. Só então "off".
 * Qualquer problema volta para "on" — o D1 continua sendo a verdade.
 */
export async function desligarAba(
  aba: string,
  opts: { esperaMs?: number } = {},
): Promise<{ ok: true } | { ok: false; motivo: string; pendentes?: number; linhas?: number[]; erro?: string }> {
  if (!ehAba(aba)) return { ok: false, motivo: "aba-invalida" };
  const atual = await estadoAbaSemCache(aba);
  if (atual === "off") return { ok: true };
  if (atual === "carregando") return { ok: false, motivo: "carregando" };
  await definirEstadoAba(aba, "pausado");
  try {
    const espera = opts.esperaMs ?? ESPERA_TRANSICAO_MS;
    if (espera > 0) await new Promise((r) => setTimeout(r, espera));
    for (let i = 0; i < 5 && (await pendentesDaAba(aba)) > 0; i++) {
      const r = await despacharFila();
      if (r.parouPorLimite) break;
    }
    const pendentes = await pendentesDaAba(aba);
    if (pendentes > 0) {
      await definirEstadoAba(aba, "on");
      return { ok: false, motivo: "fila-pendente", pendentes };
    }
    const diferentes = linhasDiferentes(await lerPlanilhaReal(aba), await lerD1(P, aba));
    if (diferentes.length) {
      await definirEstadoAba(aba, "on");
      return { ok: false, motivo: "divergencia", linhas: diferentes };
    }
    await definirEstadoAba(aba, "off");
    return { ok: true };
  } catch (err) {
    await definirEstadoAba(aba, "on");
    return { ok: false, motivo: "erro", erro: err instanceof Error ? err.message : String(err) };
  }
}

export async function statusAbas(): Promise<{ aba: string; estado: EstadoAba; pendentesFila: number; linhasD1: number }[]> {
  const out = [];
  for (const aba of ABAS_D1_PRIMEIRO) {
    out.push({ aba, estado: await estadoAba(P, aba), pendentesFila: await pendentesDaAba(aba), linhasD1: await linhasNoD1(aba) });
  }
  return out;
}

/** Compara D1 x planilha real das abas ligadas com fila vazia. Nunca grava no D1. */
export async function verificarIntegridade(): Promise<{ aba: string; ok: boolean; diferentes: number[] }[]> {
  const out = [];
  for (const aba of ABAS_D1_PRIMEIRO) {
    if ((await estadoAba(P, aba)) !== "on" || (await pendentesDaAba(aba)) > 0) continue;
    const diferentes = linhasDiferentes(await lerPlanilhaReal(aba), await lerD1(P, aba));
    out.push({ aba, ok: diferentes.length === 0, diferentes });
    if (diferentes.length) {
      await registrarLogSistema({
        categoria: "Erro do app",
        oQueAconteceu: `Backup da aba "${aba}" na planilha difere do D1 (fonte de verdade) nas linhas ${diferentes.slice(0, 20).join(", ")}${diferentes.length > 20 ? "…" : ""}. O D1 NÃO foi alterado.`,
        onde: "verificarIntegridade",
      }).catch(() => {});
    }
  }
  return out;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/** Rotas /api/admin/d1primeiro/* — todas só para admin. */
export async function adminD1PrimeiroController(request: Request, acao: string): Promise<Response> {
  if (!(await requestProvesAdmin(request))) return json({ success: false, error: "Acesso restrito ao admin." }, 403);
  try {
    if (acao === "status") return json({ success: true, data: { abas: await statusAbas() } });
    if (request.method !== "POST") return json({ success: false, error: "Use POST." }, 405);
    if (acao === "verificar") return json({ success: true, data: await verificarIntegridade() });
    const { aba } = (await request.json().catch(() => ({}))) as { aba?: string };
    if (acao === "carregar") return json({ success: true, data: await carregarAba(aba || "") });
    if (acao === "desligar") return json({ success: true, data: await desligarAba(aba || "") });
    return json({ success: false, error: "Ação desconhecida." }, 404);
  } catch (err) {
    return json({ success: false, error: err instanceof Error ? err.message : String(err) }, 500);
  }
}
