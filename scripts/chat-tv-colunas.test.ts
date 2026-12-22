import { test, expect } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { COLUNAS_CHAT_TV, erroDeLinhaChatTv } from "../backend/src/services/chatTvInsert";
// Insert em tv_chat_messages confere com as colunas de src/integrations/supabase/types.ts (pegaria o I1 da
// fase 1d.2: `user` em vez de `user_name`). Cobre SÓ tv_chat_messages; o resto do Supabase vai na pendência
// "conferir chaves de todo insert" (docs/superpowers/proximos-passos.md).
const RAIZ = new URL("..", import.meta.url).pathname;

function colunasDoInsert(tabela: string): { obrigatorias: string[]; opcionais: string[] } {
  const tipos = readFileSync(join(RAIZ, "src/integrations/supabase/types.ts"), "utf8");
  const ini = tipos.indexOf(`      ${tabela}: {`);
  const insert = tipos.slice(tipos.indexOf("Insert: {", ini), tipos.indexOf("}", tipos.indexOf("Insert: {", ini)));
  const obrigatorias: string[] = [];
  const opcionais: string[] = [];
  for (const m of insert.matchAll(/^\s+(\w+)(\?)?:/gm)) (m[2] ? opcionais : obrigatorias).push(m[1]);
  return { obrigatorias: obrigatorias.sort(), opcionais: opcionais.sort() };
}

test("COLUNAS_CHAT_TV espelha o Insert de tv_chat_messages em types.ts", () => {
  const t = colunasDoInsert("tv_chat_messages");
  expect(t.obrigatorias.length).toBeGreaterThan(0);
  expect([...COLUNAS_CHAT_TV.obrigatorias].sort()).toEqual(t.obrigatorias);
  expect([...COLUNAS_CHAT_TV.opcionais].sort()).toEqual(t.opcionais);
});

test("linha com coluna inexistente ou sem user_name é reprovada", () => {
  const ok = { programa_id: "s", user_name: "Empire TV", text: "oi" };
  expect(erroDeLinhaChatTv(ok)).toBeNull();
  expect(erroDeLinhaChatTv({ programa_id: "s", user: "Empire TV", user_id: "x", text: "oi" })).toContain("user");
  expect(erroDeLinhaChatTv({ programa_id: "s", text: "oi" })).toContain("user_name");
  expect(erroDeLinhaChatTv({ ...ok, user_name: "  " })).toContain("user_name");
});

function arquivos(dir: string, saida: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    if (n === "node_modules" || n === "dist" || n.startsWith(".")) continue;
    const p = join(dir, n);
    if (statSync(p).isDirectory()) arquivos(p, saida);
    else if (/\.(ts|tsx)$/.test(n) && !/\.test\./.test(n)) saida.push(p);
  }
  return saida;
}

test("todo insert em tv_chat_messages passa pelo serviço chatTvInsert (nada de POST solto no servidor nem .insert no app)", () => {
  const problemas: string[] = [];
  for (const f of [...arquivos(join(RAIZ, "backend/src")), ...arquivos(join(RAIZ, "src"))]) {
    const rel = relative(RAIZ, f);
    if (rel === "backend/src/services/chatTvInsert.ts") continue;
    const txt = readFileSync(f, "utf8");
    for (const m of txt.matchAll(/rest\/v1\/tv_chat_messages/g)) {
      if (/method:\s*["']POST["']/.test(txt.slice(m.index!, m.index! + 400))) problemas.push(`${rel}: POST direto`);
    }
    for (const m of txt.matchAll(/\.from\(\s*["']tv_chat_messages["']\s*\)/g)) {
      if (/\.insert\s*\(/.test(txt.slice(m.index!, m.index! + 250))) problemas.push(`${rel}: .insert no cliente`);
    }
  }
  expect(problemas).toEqual([]);
});
