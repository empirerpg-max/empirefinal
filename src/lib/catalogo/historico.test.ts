import { test, expect, beforeEach } from "bun:test";
import { lerHistorico, registrarTocado } from "./historico";

// localStorage falso (o bun test não tem DOM).
function instalarArmazenamento(): Map<string, string> {
  const m = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => (m.has(k) ? (m.get(k) as string) : null),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
  };
  return m;
}
let mem: Map<string, string>;
beforeEach(() => {
  mem = instalarArmazenamento();
});

const alb = (id: string, titulo = `Álbum ${id}`) => ({ tipo: "album" as const, id, titulo, capa: null });

test("vazio ou sem localStorage → []", () => {
  expect(lerHistorico()).toEqual([]);
  delete (globalThis as { localStorage?: unknown }).localStorage;
  expect(lerHistorico()).toEqual([]);
  expect(() => registrarTocado(alb("1"))).not.toThrow();
});

test("o mais recente primeiro e guarda o horário", () => {
  registrarTocado(alb("1"), 100);
  registrarTocado(alb("2"), 200);
  expect(lerHistorico().map((i) => i.id)).toEqual(["2", "1"]);
  expect(lerHistorico()[0].em).toBe(200);
});

test("sem repetição por tipo:id: tocar de novo sobe para o topo", () => {
  registrarTocado(alb("1"), 100);
  registrarTocado(alb("2"), 200);
  registrarTocado(alb("1"), 300);
  expect(lerHistorico().map((i) => i.id)).toEqual(["1", "2"]);
  // mesmo id em outro tipo é outro item
  registrarTocado({ tipo: "playlist", id: "1", titulo: "P", capa: "x" }, 400);
  expect(lerHistorico().map((i) => `${i.tipo}:${i.id}`)).toEqual(["playlist:1", "album:1", "album:2"]);
});

test("no máximo 20 itens (os mais antigos saem)", () => {
  for (let i = 0; i < 25; i++) registrarTocado(alb(String(i)), i);
  const l = lerHistorico();
  expect(l).toHaveLength(20);
  expect(l[0].id).toBe("24");
  expect(l[19].id).toBe("5");
});

test("JSON corrompido ou de outro formato → []", () => {
  mem.set("empire:catalogo:historico", "{quebrado");
  expect(lerHistorico()).toEqual([]);
  mem.set("empire:catalogo:historico", JSON.stringify({ a: 1 }));
  expect(lerHistorico()).toEqual([]);
  mem.set("empire:catalogo:historico", JSON.stringify([{ tipo: "album", id: "1", titulo: "ok", capa: null, em: 1 }, { lixo: true }, null, 3]));
  expect(lerHistorico().map((i) => i.id)).toEqual(["1"]);
  // e registrar por cima de um valor ruim recomeça limpo
  mem.set("empire:catalogo:historico", "{quebrado");
  registrarTocado(alb("9"), 5);
  expect(lerHistorico().map((i) => i.id)).toEqual(["9"]);
});

test("registrar ignora item sem id ou sem título", () => {
  registrarTocado({ tipo: "album", id: "", titulo: "x", capa: null });
  registrarTocado({ tipo: "album", id: "1", titulo: "  ", capa: null });
  expect(lerHistorico()).toEqual([]);
});
