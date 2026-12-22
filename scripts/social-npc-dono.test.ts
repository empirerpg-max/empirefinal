import { test, expect } from "bun:test";
// Quem vê o botão de curtir num comentário de NPC (o servidor confere de novo): dono do post ou do artista do post,
// que no post de imprensa é o artista marcado. Uso: bun test scripts/social-npc-dono.test.ts
import { podeCurtirNpc } from "../src/lib/social/npc/dono";

const perfis = [
  { artista: "Nova Valénte", telegramId: "77" },
  { artista: "Empire News", telegramId: "Todos" },
];
const press = { telegram_id: "Todos", npc: { artista: "nova valente " } };

test("dono do post pode, mesmo sem perfil do artista", () => {
  expect(podeCurtirNpc({ telegram_id: "55", npc: undefined }, "55", [])).toBe(true);
});
test("dono do artista marcado no post de imprensa pode (sem acento nem caixa)", () => {
  expect(podeCurtirNpc(press, "77", perfis)).toBe(true);
});
test("outro jogador, id vazio e perfil de mídia não podem", () => {
  expect(podeCurtirNpc(press, "55", perfis)).toBe(false);
  expect(podeCurtirNpc(press, "", perfis)).toBe(false);
  expect(podeCurtirNpc(press, "Todos", [{ artista: "Nova Valente", telegramId: "Todos" }])).toBe(false);
});
test("post sem artista conhecido só vale para o dono do post", () => {
  expect(podeCurtirNpc({ telegram_id: "Todos", npc: {} }, "77", perfis)).toBe(false);
});
