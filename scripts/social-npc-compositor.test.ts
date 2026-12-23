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
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { OpcaoComentariosNpc, npcModoSalvo } from "../src/components/Social/OpcaoComentariosNpc";

const base = {
  ligado: true,
  blackout: false,
  story: false,
  perfilDeMidia: false,
  modo: "fa" as const,
  artistaMarcado: "",
  artistasValidos: [] as string[],
};
const midia = {
  ...base,
  perfilDeMidia: true,
  artistaMarcado: "Anitta",
  artistasValidos: ["Anitta"],
};

test("camposNpcDoPost: trancado vale com a chave de comentários desligada", () => {
  expect(camposNpcDoPost({ ...base, modo: "trancado", ligado: false })).toEqual({
    npc_modo: "trancado",
  });
});
test("camposNpcDoPost: fãs dependem da chave de comentários", () => {
  expect(camposNpcDoPost({ ...base, ligado: false })).toEqual({ npc_modo: "nenhum" });
  expect(camposNpcDoPost({ ...base, modo: "fa_hater", ligado: false })).toEqual({
    npc_modo: "nenhum",
  });
  expect(camposNpcDoPost(base)).toEqual({ npc_modo: "fa" });
});
test("camposNpcDoPost: perfil de mídia manda o artista marcado em qualquer modo (curtidas)", () => {
  expect(camposNpcDoPost({ ...midia, modo: "nenhum" })).toEqual({
    npc_modo: "nenhum",
    npc_artista: "Anitta",
  });
  expect(camposNpcDoPost({ ...midia, modo: "trancado" })).toEqual({
    npc_modo: "trancado",
    npc_artista: "Anitta",
  });
  expect(camposNpcDoPost({ ...midia, ligado: false })).toEqual({
    npc_modo: "nenhum",
    npc_artista: "Anitta",
  });
  expect(camposNpcDoPost({ ...midia, modo: "fa_hater", artistaMarcado: "  anitta " })).toEqual({
    npc_modo: "fa_hater",
    npc_artista: "Anitta",
  });
});
test("camposNpcDoPost: mídia sem artista válido não pede fãs, mas pode trancar", () => {
  expect(camposNpcDoPost({ ...midia, artistaMarcado: "Ninguém" })).toEqual({ npc_modo: "nenhum" });
  expect(camposNpcDoPost({ ...midia, artistaMarcado: "" })).toEqual({ npc_modo: "nenhum" });
  expect(camposNpcDoPost({ ...midia, artistaMarcado: "", modo: "trancado" })).toEqual({
    npc_modo: "trancado",
  });
});
test("camposNpcDoPost: blackout e story => nenhum, sem artista", () => {
  for (const modo of ["fa", "trancado"] as const) {
    expect(camposNpcDoPost({ ...midia, modo, blackout: true })).toEqual({ npc_modo: "nenhum", npc_blackout: true });
    expect(camposNpcDoPost({ ...midia, modo, story: true })).toEqual({ npc_modo: "nenhum" });
  }
});
test("npcModoSalvo lembra o trancado", () => {
  const antes = (globalThis as { localStorage?: unknown }).localStorage;
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => "trancado" };
  try {
    expect(npcModoSalvo()).toBe("trancado");
  } finally {
    (globalThis as { localStorage?: unknown }).localStorage = antes;
  }
});
test("perfil de mídia vê o campo Artista marcado nas quatro opções", () => {
  for (const modo of ["fa_hater", "fa", "nenhum", "trancado"] as const) {
    const html = renderToStaticMarkup(
      createElement(OpcaoComentariosNpc, {
        modo,
        onModo: () => {},
        perfilDeMidia: true,
        artistaMarcado: "",
        onArtistaMarcado: () => {},
        artistas: ["Anitta"],
      }),
    );
    expect(html).toContain("Artista marcado");
  }
});
