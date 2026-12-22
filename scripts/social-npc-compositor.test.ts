import { test, expect } from "bun:test";
import { opcaoNpcPermitida } from "../src/lib/social/npc/engajamento";

test("perfil de mídia sem artista marcado não permite NPC", () => {
  expect(opcaoNpcPermitida({ perfilDeMidia: true, artistaMarcado: "" })).toBe(false);
  expect(opcaoNpcPermitida({ perfilDeMidia: true, artistaMarcado: "   " })).toBe(false);
});
test("perfil de mídia com artista marcado permite", () => {
  expect(opcaoNpcPermitida({ perfilDeMidia: true, artistaMarcado: "Anitta" })).toBe(true);
});
test("perfil de artista sempre permite", () => {
  expect(opcaoNpcPermitida({ perfilDeMidia: false, artistaMarcado: "" })).toBe(true);
});
