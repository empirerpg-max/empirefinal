// A tela precisa LEVAR o jogador à criação do perfil, não só avisar.
// A decisão mora numa função pura (o mesmo padrão de `precisaDeConviteDeSom`):
// o componente só navega.
// Uso: bun test scripts/social-perfil-faltando.test.ts
import { test, expect, describe } from "bun:test";
import { destinoDeCriarPerfil } from "../src/lib/social/perfilFaltando";

describe("para onde mandar quando falta o perfil da rede", () => {
  test("resposta do portão vira destino com artista e rede", () => {
    expect(destinoDeCriarPerfil({ ok: false, precisaCriarPerfil: { artista: "TED", rede: "TikTok" } })).toEqual({
      artista: "TED",
      rede: "TikTok",
    });
  });

  test("erro comum de publicação não manda ninguém para lugar nenhum", () => {
    expect(destinoDeCriarPerfil({ ok: false, error: "Dados incompletos para o post." })).toBeNull();
  });

  test("sucesso não manda ninguém para lugar nenhum", () => {
    expect(destinoDeCriarPerfil({ ok: true })).toBeNull();
  });

  test("resposta estranha não quebra a tela", () => {
    expect(destinoDeCriarPerfil(null)).toBeNull();
    expect(destinoDeCriarPerfil(undefined)).toBeNull();
    expect(destinoDeCriarPerfil({ precisaCriarPerfil: { artista: "", rede: "TikTok" } })).toBeNull();
    expect(destinoDeCriarPerfil({ precisaCriarPerfil: "sim" })).toBeNull();
  });
});
