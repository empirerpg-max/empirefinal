#!/usr/bin/env bun
// Catraca: os CREATE TABLE / CREATE INDEX que o app cria sob demanda (`*_CREATE_STATEMENTS`
// dos serviços) têm de existir IGUAIS em d1/schema.sql. O `IF NOT EXISTS` não recria índice:
// quem aplica o schema.sql antes do app fica com o índice velho para sempre. E todo statement
// do schema.sql tem de ser SQL de verdade (já houve "artista;" e "rede;" soltos, que quebram
// `wrangler d1 execute --file`).
//
// Uso: bun scripts/schema-vs-servico.ts        confere e reprova (exit 1) se divergir
// Para cobrir outro serviço, acrescente o `*_CREATE_STATEMENTS` em FONTES.
import { readFileSync } from "node:fs";

const RAIZ = new URL("../", import.meta.url).pathname;
const SCHEMA = RAIZ + "d1/schema.sql";

/** Espaço colapsado e sem folga ao redor de ( ) , — formatação não conta como diferença. */
export function normalizar(sql: string): string {
  return sql
    .replace(/\s+/g, " ")
    .replace(/\s*([(),])\s*/g, "$1")
    .replace(/;\s*$/, "")
    .trim();
}

/** Statements do schema.sql: tira comentários `--` e separa em `;` (fim de linha). */
export function statementsDoSchema(schemaSql: string): string[] {
  const semComentario = schemaSql
    .split("\n")
    .filter((l) => !l.trim().startsWith("--"))
    .join("\n");
  return semComentario
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function conferir(servico: Record<string, string[]>, schemaSql: string): string[] {
  const problemas: string[] = [];
  const doSchema = statementsDoSchema(schemaSql);
  const normSchema = new Set(doSchema.map(normalizar));
  for (const s of doSchema) {
    if (!/^(CREATE|ALTER|INSERT|DROP|PRAGMA)\b/i.test(s)) problemas.push(`schema.sql tem statement que não é SQL: "${s.slice(0, 60)}"`);
  }
  for (const [fonte, statements] of Object.entries(servico)) {
    for (const st of statements) {
      if (!/^CREATE\s+(TABLE|INDEX)/i.test(st.trim())) continue;
      if (!normSchema.has(normalizar(st))) {
        const nome = st.match(/IF NOT EXISTS\s+(\w+)/i)?.[1] ?? st.slice(0, 40);
        problemas.push(`${fonte}: '${nome}' está faltando ou é diferente em d1/schema.sql`);
      }
    }
  }
  return problemas;
}

if (import.meta.main) {
  const { SOCIAL_CREATE_STATEMENTS } = await import("../backend/src/services/socialDbService");
  const { NOTIFICACAO_CREATE_STATEMENTS } = await import("../backend/src/services/notificacoesDbService");
  const FONTES = { SOCIAL_CREATE_STATEMENTS, NOTIFICACAO_CREATE_STATEMENTS };
  const problemas = conferir(FONTES, readFileSync(SCHEMA, "utf8"));
  if (problemas.length) {
    console.error("REPROVOU: d1/schema.sql não bate com os serviços:\n - " + problemas.join("\n - "));
    process.exit(1);
  }
  console.log("OK: d1/schema.sql bate com os statements de criação dos serviços");
}
