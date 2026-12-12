import { test, expect } from "bun:test";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
// Teto de pedidos do Social (fase 4, E1): o arquivo de tetos é coerente, e o roteiro REPROVA quando a
// tela passa do teto e APROVA quando cabe (os dois sentidos; senão "tudo verde" não prova nada).
// A parte do mecanismo abre o navegador contra o app em :8799 (APP), como as etapas de navegador do
// conferir-tv.sh; por isso a etapa fica dentro do bloco do navegador.
// Uso: bun test scripts/tetos-4.test.ts
const NAV = new URL("./navegador/", import.meta.url).pathname;
const tetos = JSON.parse(readFileSync(NAV + "tetos-4.json", "utf8")) as Record<string, any>;
const progresso = JSON.parse(readFileSync(NAV + "progresso-4.json", "utf8")) as { taskEntregue: number };
const cenarios = Object.entries(tetos).filter(([k]) => !k.startsWith("_"));

test("os 3 cenários da E1 existem, com base medida e teto = base + 2 (+ páginas)", () => {
  expect(cenarios.map(([k]) => k)).toEqual(["/social", "/social#rolar-3-paginas", "/social/perfil/<artista>"]);
  for (const [nome, t] of cenarios) {
    expect(typeof t.url, nome).toBe("string");
    expect(Number.isInteger(t.pedidosBase) && t.pedidosBase > 0, `${nome}: pedidosBase medido`).toBe(true);
    expect(t.teto, nome).toBe(t.pedidosBase + 2 + (t.paginas || 0));
  }
  expect(tetos["/social#rolar-3-paginas"].paginas).toBe(3);
});

test("nenhum cenário fica de fora da conferência por engano (desdeTask <= taskEntregue)", () => {
  for (const [nome, t] of cenarios) expect(t.desdeTask <= progresso.taskEntregue, nome).toBe(true);
});

function rodar(arq: string) {
  return spawnSync("node", [NAV + "tetos-4.mjs"], { env: { ...process.env, TETOS_4_ARQ: arq }, encoding: "utf8", timeout: 240_000 });
}
function arquivoCom(mudar: (t: Record<string, any>) => void): string {
  const copia = JSON.parse(JSON.stringify(tetos));
  mudar(copia);
  const dir = mkdtempSync(join(tmpdir(), "tetos4-"));
  const arq = join(dir, "tetos-4.json");
  writeFileSync(arq, JSON.stringify(copia));
  return arq;
}

test("mecanismo: teto abaixo do medido REPROVA (saída 1, FALHA); teto de verdade APROVA (saída 0)", () => {
  const baixo = rodar(arquivoCom((t) => { t["/social"].teto = 1; }));
  expect(baixo.stdout).toContain("FALHA /social:");
  expect(baixo.status).toBe(1);
  const ok = rodar(arquivoCom(() => {}));
  expect(ok.stdout).not.toContain("FALHA");
  expect(ok.status).toBe(0);
}, 480_000);
