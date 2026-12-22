import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { conferir, normalizar } from "./schema-vs-servico";
import { SOCIAL_CREATE_STATEMENTS } from "../backend/src/services/socialDbService";
import { NOTIFICACAO_CREATE_STATEMENTS } from "../backend/src/services/notificacoesDbService";

const FONTES = { SOCIAL_CREATE_STATEMENTS, NOTIFICACAO_CREATE_STATEMENTS };
const schema = readFileSync(new URL("../d1/schema.sql", import.meta.url).pathname, "utf8");

test("o schema.sql de verdade bate com os serviços", () => {
  expect(conferir(FONTES, schema)).toEqual([]);
});

test("índice desalinhado reprova e diz qual", () => {
  const velho = schema.replace("ON social_post(data_ms DESC, linha ASC)", "ON social_post(data_ms DESC, id DESC)");
  expect(velho).not.toBe(schema); // a mutação entrou
  const p = conferir(FONTES, velho);
  expect(p).toHaveLength(1);
  expect(p[0]).toContain("idx_social_post_data");
});

test("tabela faltando reprova", () => {
  const sem = schema.replace(/CREATE TABLE IF NOT EXISTS social_repost \([\s\S]*?\) WITHOUT ROWID;\n/, "");
  expect(sem).not.toBe(schema);
  expect(conferir(FONTES, sem).join("|")).toContain("social_repost");
});

test("linhas soltas (artista; rede;) reprovam", () => {
  const sujo = schema.replace("\nCREATE TABLE IF NOT EXISTS social_curtida", "\nartista;\nrede;\nCREATE TABLE IF NOT EXISTS social_curtida");
  expect(sujo).not.toBe(schema);
  expect(conferir(FONTES, sujo).join("|")).toContain("não é SQL");
});

test("formatação (espaço, quebra de linha) não conta como diferença", () => {
  expect(normalizar("CREATE INDEX  IF NOT EXISTS a ON t( x DESC ,\n y )")).toBe(normalizar("CREATE INDEX IF NOT EXISTS a ON t(x DESC, y);"));
});
