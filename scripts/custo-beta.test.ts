import { expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const rodar = (dir: string) => Bun.spawnSync(["bash", "scripts/checar-custo-beta.sh", dir]);

test("checar-custo-beta.sh reprova o arquivo de exemplo ruim (4 regras)", () => {
  const r = rodar("scripts/fixtures");
  const saida = r.stdout.toString();
  expect(r.exitCode).toBe(1);
  expect(saida).toContain("refetchInterval sem");
  expect(saida).toContain("setInterval sem checar visibilityState");
  expect(saida).toContain("rota fora da lista permitida: /api/uso/resumo");
  expect(saida).toContain("api.resumoUso fora da lista permitida");
});

test("checar-custo-beta.sh aceita código dentro das regras", () => {
  const d = mkdtempSync(join(tmpdir(), "custo-ok-"));
  writeFileSync(
    join(d, "bom.tsx"),
    `import { api } from "@/lib/api";
useQuery({ queryKey: ["a"], queryFn: () => fetch("/api/forum/resumo"), refetchInterval: 30000, refetchIntervalInBackground: false });
useQuery({ queryKey: ["b"], queryFn: () => fetch("/api/biblioteca"), refetchInterval: 60000 }); // custo: ok (só enquanto a Biblioteca está aberta)
setInterval(() => { if (document.visibilityState === "visible") api.listarPlaylists(); }, 30000);
`,
  );
  const r = rodar(d);
  expect(r.stdout.toString()).toContain("nenhuma violação");
  expect(r.exitCode).toBe(0);
});
