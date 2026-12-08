import { test, expect, mock } from "bun:test";
// Cabeçalho `x-custo` nas respostas de `/api/*` (fase D, Task 1 Step 2).
// A chave fica no KV `home-config` e vem DESLIGADA: desligada, nenhuma
// resposta ganha cabeçalho e nenhum pedido paga leitura de KV na ida.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/medidor-custo-rota.test.ts
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
const M = await import(R + "services/medidorCusto.ts");
const { handleEmpireApiRoutes } = await import(R + "routes/api.ts");

const chamar = (path: string) => handleEmpireApiRoutes(new Request(`https://w.exemplo${path}`, { method: "GET" }));
const comKv = (valor: string | null) => {
  (globalThis as Record<string, unknown>).__FLAGS_KV__ = { get: async () => valor };
};

test("desligada (padrão): resposta sem x-custo", async () => {
  comKv(null);
  await M.atualizarMedicaoCusto();
  expect(M.medicaoCustoLigada()).toBe(false);
  const r = await chamar("/api/notificacoes");
  expect(r).not.toBeNull();
  expect(r!.headers.get("x-custo")).toBeNull();
});

test("medicaoCusto.enabled true no home-config: resposta com x-custo", async () => {
  comKv(JSON.stringify({ medicaoCusto: { enabled: true } }));
  await M.atualizarMedicaoCusto();
  expect(M.medicaoCustoLigada()).toBe(true);
  const r = await chamar("/api/notificacoes");
  expect(r!.headers.get("x-custo")).toMatch(/^sheets=\d+;d1=\d+;ms=\d+$/);
});

test("volta a desligar e o cabeçalho sai", async () => {
  comKv(JSON.stringify({ medicaoCusto: { enabled: false } }));
  await M.atualizarMedicaoCusto();
  expect(M.medicaoCustoLigada()).toBe(false);
  const r = await chamar("/api/notificacoes");
  expect(r!.headers.get("x-custo")).toBeNull();
});

test("rota que o roteador não atende continua devolvendo null, com a medição ligada", async () => {
  comKv(JSON.stringify({ medicaoCusto: { enabled: true } }));
  await M.atualizarMedicaoCusto();
  expect(await chamar("/api/rota-que-nao-existe-mesmo")).toBeNull();
});

test("KV com lixo ou que explode não liga a medição nem derruba o pedido", async () => {
  comKv("{isso não é json");
  await M.atualizarMedicaoCusto();
  expect(M.medicaoCustoLigada()).toBe(false);
  (globalThis as Record<string, unknown>).__FLAGS_KV__ = {
    get: async () => {
      throw new Error("KV fora do ar");
    },
  };
  await M.atualizarMedicaoCusto();
  expect(M.medicaoCustoLigada()).toBe(false);
  const r = await chamar("/api/notificacoes");
  expect(r!.headers.get("x-custo")).toBeNull();
});

// A promessa desta fase: medir não pode deixar o app mais lento. Um `get` de KV
// esperado na ida de todo pedido de `/api/*` seria justamente o custo escondido
// que a fase existe para tirar. Com o KV pendurado, o pedido tem de responder
// na mesma — e no pedido seguinte a chave nova já valeu.
test("KV pendurado não atrasa o pedido (a leitura da chave não é esperada)", async () => {
  M.__zerarChaveParaTeste();
  let soltar: (v: string | null) => void = () => {};
  (globalThis as Record<string, unknown>).__FLAGS_KV__ = {
    get: () => new Promise<string | null>((ok) => (soltar = ok)),
  };
  const r = await Promise.race([
    chamar("/api/notificacoes"),
    new Promise<"pendurou">((ok) => setTimeout(() => ok("pendurou"), 1500)),
  ]);
  expect(r).not.toBe("pendurou");
  expect((r as Response).headers.get("x-custo")).toBeNull();
  soltar(JSON.stringify({ medicaoCusto: { enabled: true } }));
  await new Promise((ok) => setTimeout(ok, 10));
  expect(M.medicaoCustoLigada()).toBe(true);
  const r2 = await chamar("/api/notificacoes");
  expect((r2 as Response).headers.get("x-custo")).toMatch(/^sheets=\d+;d1=\d+;ms=\d+$/);
});
