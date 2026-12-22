// Fase 4b, Task 1: lógica pura do cartão da fusão (densidade, curtida de jogador de verdade, anexo).
import { describe, expect, test } from "bun:test";
import { curtidasDeJogador, curtidasExibidas, densidadeDoPost, quemCurtiuDeVerdade, temAnexo } from "../src/lib/social/cartao";
import type { PerfilSocialApi } from "../src/lib/social/perfil";

const analytics = (likes: number, likedBy?: string[]) => ({ likes, comments: 0, shares: 0, ...(likedBy ? { likedBy } : {}) });

const perfis: PerfilSocialApi[] = [
  { artista: "Kai Moreau", rede: "Instagram", handle: "kaimoreau", bio: "", telegramId: "j1" },
  { artista: "Kai Moreau", rede: "Twitter", handle: "kai_moreau", bio: "", telegramId: "j1" },
  { artista: "Íris Sol", rede: "Instagram", handle: "irissol", bio: "", telegramId: "J2 " },
  { artista: "Empire News", rede: "Instagram", handle: "empirenews", bio: "", telegramId: "Todos" },
];

describe("densidade do cartão", () => {
  test("mídia manda: com mídia é alta, sem mídia é rente", () => {
    expect(densidadeDoPost({ media_url: "https://drive.google.com/file/d/X/view" })).toBe("alta");
    expect(densidadeDoPost({ media_url: "" })).toBe("rente");
    expect(densidadeDoPost({ media_url: "   " })).toBe("rente");
    expect(densidadeDoPost({})).toBe("rente");
  });
});

describe("curtida de jogador de verdade", () => {
  test("conta jogadores distintos, nunca o público", () => {
    expect(curtidasDeJogador({ analytics: analytics(4182, ["a", "b", "a"]) })).toBe(2);
    expect(curtidasDeJogador({ analytics: analytics(734) })).toBe(0);
    expect(curtidasDeJogador({ analytics: analytics(0, []) })).toBe(0);
  });
  test("id vazio ou só espaço não é jogador", () => {
    expect(curtidasDeJogador({ analytics: analytics(9, ["j1", "", "   ", "j1 "]) })).toBe(1);
  });
});

describe("quem curtiu de verdade", () => {
  test("nomeia quem tem perfil e conta o resto", () => {
    const r = quemCurtiuDeVerdade({ tipo: "Instagram", analytics: analytics(9, ["j1", "j2", "j1", "sem-perfil"]) }, perfis);
    expect(r.nomes).toEqual([
      { artista: "Kai Moreau", handle: "kaimoreau" },
      { artista: "Íris Sol", handle: "irissol" },
    ]);
    expect(r.semPerfil).toBe(1);
  });
  test("prefere o @ da rede do post e cai em outra rede do mesmo artista", () => {
    const noTwitter = quemCurtiuDeVerdade({ tipo: "Twitter", analytics: analytics(2, ["j1"]) }, perfis);
    expect(noTwitter.nomes).toEqual([{ artista: "Kai Moreau", handle: "kai_moreau" }]);
    const noTikTok = quemCurtiuDeVerdade({ tipo: "TikTok", analytics: analytics(2, ["j1"]) }, perfis);
    expect(noTikTok.nomes).toEqual([{ artista: "Kai Moreau", handle: "kaimoreau" }]);
  });
  test("perfil de mídia (telegramId Todos) não identifica jogador nenhum", () => {
    const r = quemCurtiuDeVerdade({ tipo: "Instagram", analytics: analytics(5, ["Todos"]) }, perfis);
    expect(r.nomes).toEqual([]);
    expect(r.semPerfil).toBe(1);
  });
  test("sem curtida de jogador, nada a mostrar", () => {
    expect(quemCurtiuDeVerdade({ tipo: "Instagram", analytics: analytics(734) }, perfis)).toEqual({ nomes: [], semPerfil: 0 });
  });
});

describe("anexo do post", () => {
  test("música, álbum ou áudio contam; post pelado não", () => {
    expect(temAnexo({ material: { tipo: "musica", titulo: "Coroa de Papel", artista: "Kai", topicId: "t1" } })).toBe(true);
    expect(temAnexo({ audio: { titulo: "x", artista: "y", url: "u", topicId: "t", startSec: 0, durationSec: 10 } })).toBe(true);
    expect(temAnexo({})).toBe(false);
  });
});

describe("curtidas exibidas (real + NPC)", () => {
  const npc = { modo: "fa" as const, curtidasTotal: 100, comentariosTotal: 0, geradoEmMs: 1_000_000 };
  test("sem npc o número é o likes real", () => {
    expect(curtidasExibidas({ analytics: analytics(42) }, 5_000_000)).toBe(42);
  });
  test("com npc soma as visíveis e o selo continua só com as reais", () => {
    const post = { analytics: analytics(10, ["a", "b"]), npc };
    expect(curtidasExibidas(post, npc.geradoEmMs)).toBe(10);
    expect(curtidasExibidas(post, npc.geradoEmMs + 25 * 3_600_000)).toBe(110);
    expect(curtidasDeJogador(post)).toBe(2);
  });
});
