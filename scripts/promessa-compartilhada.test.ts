// 09/12: excluir tópico mostrou "This promise was created by a request that has
// since ended..." — o pedido se juntou a uma leitura em andamento de outro
// pedido que já tinha terminado. Quem se junta precisa refazer, não falhar.
import { test, expect } from "bun:test";
import { aguardarCompartilhada, ehPromessaDeOutroPedido, garantirUmaVez } from "../backend/src/services/promessaCompartilhada";
import { importacaoFeitaEmCache, limparCacheArtistas } from "../backend/src/services/artistasD1";

const ERRO_CF =
  "This promise was created by a request that has since ended, so it can never settle. With the handle_cross_request_promise_resolution compatibility flag, a promise can only settle in the request that created it, and settling it after that request ends is dropped.";

test("reconhece o erro do Workers", () => {
  expect(ehPromessaDeOutroPedido(new Error(ERRO_CF))).toBe(true);
  expect(ehPromessaDeOutroPedido(new Error("HTTP 500"))).toBe(false);
});

test("promessa morta com o pedido dono: refaz por conta própria", async () => {
  const r = await aguardarCompartilhada(Promise.reject(new Error(ERRO_CF)), async () => "refeito");
  expect(r).toBe("refeito");
});

test("outros erros continuam subindo; sucesso passa direto", async () => {
  await expect(aguardarCompartilhada(Promise.reject(new Error("quota")), async () => "x")).rejects.toThrow("quota");
  expect(await aguardarCompartilhada(Promise.resolve(1), async () => 2)).toBe(1);
});

// 24/12: a tela do Wrapped mostrou esse mesmo erro. As fotos dos artistas
// ficam 5 min num cache que guarda a PROMESSA; o dono dela saiu antes da
// resposta e todo pedido seguinte recebia a promessa morta até o cache vencer.
test("cache de artistas: promessa morta sai do cache e o pedido seguinte lê de novo", async () => {
  limparCacheArtistas();
  let leituras = 0;
  let matar: (e: Error) => void = () => {};
  const db = {
    prepare: (sql: string) => {
      const c = {
        bind: () => c,
        run: async () => ({}),
        all: () => {
          if (!sql.includes("chart_config")) return Promise.resolve({ results: [] });
          leituras++;
          return leituras === 1 ? new Promise((_, nao) => (matar = nao)) : Promise.resolve({ results: [{ valor: "1" }] });
        },
      };
      return c;
    },
    batch: async () => [],
  } as never;
  const dono = importacaoFeitaEmCache(db).catch(() => "morreu");
  const outros = [importacaoFeitaEmCache(db), importacaoFeitaEmCache(db)];
  matar(new Error(ERRO_CF));
  expect(await Promise.all(outros)).toEqual([true, true]);
  expect(await dono).toBe("morreu");
  expect(await importacaoFeitaEmCache(db)).toBe(true);
  expect(leituras).toBe(2);
  limparCacheArtistas();
});

test("garantirUmaVez: cria uma vez, e refaz se a criação morreu com o pedido dono", async () => {
  const mapa = new WeakMap<object, Promise<void>>();
  const banco = {};
  let vezes = 0;
  const criar = () => (++vezes === 1 ? Promise.reject(new Error(ERRO_CF)) : Promise.resolve());
  const morta = garantirUmaVez(mapa, banco, criar).catch(() => {});
  await garantirUmaVez(mapa, banco, criar);
  await garantirUmaVez(mapa, banco, criar);
  await morta;
  expect(vezes).toBe(2);
});

// Catraca: promessa guardada no módulo sem esta proteção derruba a tela dos outros.
test("todo cache de promessa do servidor passa pela proteção", async () => {
  const raiz = new URL("../backend/src/", import.meta.url).pathname;
  const soltos: string[] = [];
  for await (const arq of new Bun.Glob("**/*.ts").scan(raiz)) {
    const texto = await Bun.file(raiz + arq).text();
    for (const [, nome] of texto.matchAll(/^(?:const|let) (\w+)[^\n]*Promise</gm)) {
      // Só conta quem é cache: guarda entre pedidos (Map, WeakMap ou `| null`).
      const linha = texto.match(new RegExp(`^(?:const|let) ${nome}\\b[^\\n]*`, "m"))![0];
      if (!/Map<|\| null/.test(linha) || /=>\s*\{?$/.test(linha)) continue;
      if (!new RegExp(`(reaproveitar|garantirUmaVez)\\([^;]*\\b${nome}\\b`).test(texto)) soltos.push(`${arq}: ${nome}`);
    }
  }
  expect(soltos).toEqual([]);
});
