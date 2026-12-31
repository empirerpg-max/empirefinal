// A tela precisa LEVAR o jogador à criação do perfil, não só avisar.
// A decisão mora numa função pura (o mesmo padrão de `precisaDeConviteDeSom`):
// o componente só navega.
// Uso: bun test scripts/social-perfil-faltando.test.ts
import { test, expect, describe } from "bun:test";
import { destinoDeCriarPerfil, temPerfilNaRede } from "../src/lib/social/perfilFaltando";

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

describe("marcar a rede sem perfil já na ESCOLHA, antes de escrever", () => {
  // O portão do servidor continua sendo a garantia; isto evita a pessoa
  // escrever o post inteiro para só então levar um "não".
  const PERFIS = [
    { artista: "TED", rede: "Instagram", handle: "@ted", bio: "" },
    { artista: "Outra", rede: "Twitter", handle: "@outra", bio: "" },
  ];

  test("rede com perfil do artista ativo: tem", () => {
    expect(temPerfilNaRede(PERFIS, "TED", "Instagram")).toBe(true);
  });

  test("rede sem perfil do artista ativo: não tem (é o caso do TED no Twitter)", () => {
    expect(temPerfilNaRede(PERFIS, "TED", "Twitter")).toBe(false);
  });

  test("perfil de OUTRO artista naquela rede não conta", () => {
    expect(temPerfilNaRede(PERFIS, "TED", "Twitter")).toBe(false);
  });

  test("caixa e acento não derrubam ninguém (mesma chave do resto da tela)", () => {
    expect(temPerfilNaRede(PERFIS, "ted", "INSTAGRAM")).toBe(true);
  });

  test("sem artista ativo ou sem lista: não marca nada como faltando", () => {
    // Marcar tudo como "sem perfil" enquanto a lista ainda carrega assustaria
    // o jogador à toa; na dúvida, deixa passar (o servidor ainda barra).
    expect(temPerfilNaRede(PERFIS, "", "Twitter")).toBe(true);
    expect(temPerfilNaRede([], "TED", "Twitter")).toBe(true);
  });
});
