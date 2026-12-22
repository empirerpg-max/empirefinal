import { test, expect } from "bun:test";
import { anoDe, dataMs, juntarAlbuns, ordenarAlbuns, type AlbumAntigoEntrada, type AlbumAtualEntrada } from "./unico";

const atual = (id: string, titulo: string, data: string | null, extra: Partial<AlbumAtualEntrada> = {}): AlbumAtualEntrada => ({
  id, titulo, artista: "Nova Valente", capa: null, data, faixas: 3, ...extra,
});
const antigo = (id: string, titulo: string, data?: string, extra: Partial<AlbumAntigoEntrada> = {}): AlbumAntigoEntrada => ({
  id, titulo, artista: "Íris Sol", capa_url: "", data, totalFaixas: 2, ...extra,
});

test("anoDe / dataMs: ISO, dd/mm/aaaa, só o ano e lixo", () => {
  expect(anoDe("2025-05-10")).toBe(2025);
  expect(anoDe("10/05/2019")).toBe(2019);
  expect(anoDe("2016")).toBe(2016);
  expect(anoDe("em breve")).toBeNull();
  expect(anoDe(null)).toBeNull();
  expect(anoDe("0042")).toBeNull();
  expect(dataMs("2025-05-10")).toBe(Date.UTC(2025, 4, 10));
  expect(dataMs("10/05/2019")).toBe(Date.UTC(2019, 4, 10));
  expect(dataMs("2016")).toBe(Date.UTC(2016, 0, 1));
  expect(dataMs("nada")).toBeNull();
});

test("juntarAlbuns: ids iguais em fontes diferentes não colidem e a rota de cada um é a certa", () => {
  const l = juntarAlbuns([atual("7", "Prisma", "2026-11-01")], [antigo("7", "Sessões 2019", "2019-03-02")]);
  expect(l.map((a) => a.id)).toEqual(["7", "antigo-7"]);
  expect(l[0].rota).toBe("/empire-play/album/7");
  expect(l[1].rota).toBe("/empire-play/album/antigo-7");
  expect(l[0].origem).toBe("atual");
  expect(l[1].origem).toBe("antigo");
});

test("juntarAlbuns usa o ano REAL de lançamento e não carrega selo de 'antigo' no texto", () => {
  const [a, b] = juntarAlbuns([atual("1", "Ruído Branco", "2026-11-30")], [antigo("9", "Primeiras Demos", "10/05/2014")]);
  expect(a.ano).toBe(2026);
  expect(b.ano).toBe(2014);
  expect(JSON.stringify([a, b]).toLowerCase()).not.toContain("legado");
  expect(`${a.titulo} ${a.artista} ${b.titulo} ${b.artista}`.toLowerCase()).not.toContain("antigo");
});

test("juntarAlbuns: capa vazia vira null, ano ausente vira null e faixas são mantidas", () => {
  const [b] = juntarAlbuns([], [antigo("9", "Sem ano", undefined, { capa_url: "" })]);
  expect(b.capa).toBeNull();
  expect(b.ano).toBeNull();
  expect(b.faixas).toBe(2);
});

test("ordenarAlbuns 'recentes': data de lançamento desc, sem data no fim; não muda a entrada", () => {
  const todos = juntarAlbuns(
    [atual("1", "A", "2026-01-10"), atual("2", "B", "2026-11-30"), atual("3", "C", null)],
    [antigo("4", "D", "2019-03-02")],
  );
  const antes = todos.map((a) => a.id);
  expect(ordenarAlbuns(todos, "recentes").map((a) => a.id)).toEqual(["2", "1", "antigo-4", "3"]);
  expect(todos.map((a) => a.id)).toEqual(antes);
});

test("ordenarAlbuns 'ano': ano real desc (empate pela data), sem ano no fim", () => {
  const todos = juntarAlbuns(
    [atual("1", "A", "2019-12-01"), atual("2", "B", "2026-11-30"), atual("3", "C", "lixo")],
    [antigo("4", "D", "2019-03-02"), antigo("5", "E", "2016")],
  );
  expect(ordenarAlbuns(todos, "ano").map((a) => a.id)).toEqual(["2", "1", "antigo-4", "antigo-5", "3"]);
});
