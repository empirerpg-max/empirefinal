import { test, expect } from "bun:test";
// Busca da aba Perfis e o corte Tá na Mídia × Perfis (fase 4, Task 14).
// Uso: bun test scripts/social-perfis-busca.test.ts
import { buscarPerfis, ehPerfilDeMidia, type PerfilSocialApi } from "../src/lib/social/perfil";

const p = (artista: string, rede: string, handle: string, telegramId = "77"): PerfilSocialApi => ({ artista, rede, handle, bio: "", telegramId, seguidores: 0, seguindo: 0 });
const perfis = [
  p("Íris Sol", "Instagram", "@irissol"),
  p("Íris Sol", "Twitter", "@iris_sol"),
  p("Nova Valente", "Instagram", "@novavalente"),
  p("Kai Moreau", "TikTok", "@kai.moreau"),
  p("Pitchfork", "Twitter", "@pitchfork", "Todos"),
];

test("busca casa nome e @, sem acento e sem caixa", () => {
  expect(buscarPerfis("iris", perfis).map((x) => x.artista)).toEqual(["Íris Sol"]);
  expect(buscarPerfis("ÍRIS", perfis).map((x) => x.artista)).toEqual(["Íris Sol"]);
  expect(buscarPerfis("@NOVA", perfis).map((x) => x.artista)).toEqual(["Nova Valente"]);
  expect(buscarPerfis("kai.mor", perfis).map((x) => x.artista)).toEqual(["Kai Moreau"]);
  expect(buscarPerfis("@iris_", perfis).map((x) => x.artista)).toEqual(["Íris Sol"]); // o @ de OUTRA rede também vale
  expect(buscarPerfis("zzz", perfis)).toEqual([]);
});

test("termo vazio devolve a lista inteira, uma linha por artista (não por rede)", () => {
  expect(buscarPerfis("", perfis).length).toBe(3);
  expect(buscarPerfis("   ", perfis).length).toBe(3);
  expect(buscarPerfis("", perfis).map((x) => x.artista)).toEqual(["Íris Sol", "Nova Valente", "Kai Moreau"]); // a ordem da lista
});

test("Tá na Mídia só traz perfil de mídia; Perfis só traz artista", () => {
  expect(perfis.filter(ehPerfilDeMidia).map((x) => x.artista)).toEqual(["Pitchfork"]);
  expect(buscarPerfis("", perfis).some((x) => ehPerfilDeMidia(x))).toBe(false);
  expect(buscarPerfis("pitch", perfis)).toEqual([]);
});

test("artista do catálogo sem nenhuma rede (rede vazia) continua na lista e na busca", () => {
  const todos = [...perfis, p("Sem Rede", "", "")];
  expect(buscarPerfis("", todos).map((x) => x.artista)).toContain("Sem Rede");
  expect(buscarPerfis("sem rede", todos).map((x) => x.artista)).toEqual(["Sem Rede"]);
  expect(buscarPerfis("@", todos).length).toBe(3); // só o @ não casa quem não tem handle
});
