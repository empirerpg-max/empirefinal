// Toda rota que a tela do Wrapped chama precisa ser atendida pelo servidor.
// Caso real (24/12/2026): /api/wrapped/artistas e /artista tinham o controller
// ligado, mas faltavam em `supportedPaths`, e o app recebia a página 404.
// Uso: bun test ./scripts/wrapped-rotas.test.ts
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { handleEmpireApiRoutes } from "../backend/src/routes/api";

const tela = readFileSync(new URL("../src/lib/wrapped.ts", import.meta.url), "utf8");
const rotas = [...new Set([...tela.matchAll(/["`](\/api\/wrapped[a-z/-]*)/g)].map((m) => m[1]!))];

test("a tela chama as seis rotas do Wrapped", () => {
  expect(rotas.sort()).toEqual([
    "/api/wrapped",
    "/api/wrapped/admin/apurar",
    "/api/wrapped/admin/liberar",
    "/api/wrapped/artista",
    "/api/wrapped/artistas",
    "/api/wrapped/categoria",
  ]);
});

for (const rota of rotas) {
  test(`o servidor atende ${rota}`, async () => {
    const pedido = new Request(`https://app.teste${rota}?ano=2026&chave=X`, { method: rota.includes("/admin/") ? "POST" : "GET" });
    // null = "não é minha": o app cai na página 404 em HTML.
    const resposta = await handleEmpireApiRoutes(pedido).catch((e: unknown) => e);
    expect(resposta).not.toBeNull();
    expect(resposta).not.toBeUndefined();
  });
}
