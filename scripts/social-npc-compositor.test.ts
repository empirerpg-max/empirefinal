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

import { camposNpcDoPost } from "../src/lib/social/npc/engajamento";
const base = { ligado: true, beta: true, blackout: false, story: false, perfilDeMidia: false, modo: "fa" as const, artistaMarcado: "", artistasValidos: [] as string[] };
test("camposNpcDoPost: desligado, fora do Beta, blackout, story => nenhum", () => {
  expect(camposNpcDoPost({ ...base, ligado: false })).toEqual({ npc_modo: "nenhum" });
  expect(camposNpcDoPost({ ...base, beta: false })).toEqual({ npc_modo: "nenhum" });
  expect(camposNpcDoPost({ ...base, blackout: true })).toEqual({ npc_modo: "nenhum" });
  expect(camposNpcDoPost({ ...base, story: true })).toEqual({ npc_modo: "nenhum" });
});
test("camposNpcDoPost: mídia sem artista válido => nenhum; com válido => modo + npc_artista", () => {
  expect(camposNpcDoPost({ ...base, perfilDeMidia: true, artistaMarcado: "Ninguém", artistasValidos: ["Anitta"] })).toEqual({ npc_modo: "nenhum" });
  expect(camposNpcDoPost({ ...base, perfilDeMidia: true, artistaMarcado: "", artistasValidos: ["Anitta"] })).toEqual({ npc_modo: "nenhum" });
  expect(camposNpcDoPost({ ...base, perfilDeMidia: true, modo: "fa_hater", artistaMarcado: "  anitta ", artistasValidos: ["Anitta"] })).toEqual({ npc_modo: "fa_hater", npc_artista: "Anitta" });
});
test("camposNpcDoPost: artista comum => modo sem npc_artista; modo nenhum segue nenhum", () => {
  expect(camposNpcDoPost(base)).toEqual({ npc_modo: "fa" });
  expect(camposNpcDoPost({ ...base, modo: "nenhum" })).toEqual({ npc_modo: "nenhum" });
});
