// Bug de 13/12 (achado pelo dono): "quando mudo de artista, não consigo repostar. Só consigo repostar com o
// Matthew". Causa: a lista do "Interagindo como" traz TODOS os artistas do jogador, com perfil de rede ou sem;
// repostar e seguir exigem um perfil (o servidor procura `perfilParaAgir` em `agenteDaAcao` e recusa sem ele).
// Quem não tinha perfil caía num aviso que mandava "escolher um artista em Interagindo como" — já escolhido.
//
// Esta é a trava: quem não tem perfil é identificado por função pura, a folha marca essas opções e o aviso do
// repost passa a dizer o que resolve. Se alguém voltar a tratar "sem artista" e "sem perfil" como a mesma coisa,
// estes testes reprovam.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { interagirComoOpcoes, semPerfilDeRede, temPerfilDeRede } from "../src/lib/social/interagirComo";

const PERFIS = [
  { artista: "Matthew", rede: "Instagram", telegramId: "jog-1" },
  { artista: "Matthew", rede: "Twitter", telegramId: "jog-1" },
  { artista: "Empire News", rede: "Instagram", telegramId: "Todos" },
] as any[];
const ARTISTAS = [{ nome: "Matthew" }, { nome: "Rose Thompson" }];

describe("quem consegue repostar", () => {
  test("artista com perfil em alguma rede: sim", () => {
    expect(temPerfilDeRede(PERFIS, "Matthew")).toBe(true);
  });

  test("artista do jogador SEM perfil nenhum: não", () => {
    expect(temPerfilDeRede(PERFIS, "Rose Thompson")).toBe(false);
  });

  test("não depende de caixa alta nem de espaço sobrando", () => {
    expect(temPerfilDeRede(PERFIS, "  mAtThEw ")).toBe(true);
  });

  test("nome vazio nunca conta como perfil", () => {
    expect(temPerfilDeRede(PERFIS, "")).toBe(false);
    expect(temPerfilDeRede([{ artista: "" } as any], "")).toBe(false);
  });

  test("perfil de mídia compartilhado (telegramId Todos) conta", () => {
    expect(temPerfilDeRede(PERFIS, "Empire News")).toBe(true);
  });
});

describe("a lista do Interagindo como marca quem não pode", () => {
  const opcoes = interagirComoOpcoes(ARTISTAS, PERFIS);
  const sem = semPerfilDeRede(opcoes, PERFIS);

  test("a lista oferece os dois artistas do jogador (é assim que o bug aparecia)", () => {
    expect(opcoes.map((o) => o.nome)).toContain("Rose Thompson");
    expect(opcoes.map((o) => o.nome)).toContain("Matthew");
  });

  test("só o artista sem perfil entra no conjunto marcado", () => {
    expect([...sem]).toEqual(["Rose Thompson"]);
  });

  test("sem perfil nenhum, todo mundo da lista é marcado", () => {
    expect(semPerfilDeRede(ARTISTAS, []).size).toBe(2);
  });
});

describe("catraca: o aviso do repost separa 'sem artista' de 'sem perfil'", () => {
  const fonte = readFileSync(join(import.meta.dir, "..", "src", "components", "Social", "beta", "useRepostar.ts"), "utf8");

  test("o aviso de 'sem artista' continua existindo", () => {
    expect(fonte).toContain("Escolha um artista em “Interagindo como” para repostar.");
  });

  test("o artista escolhido sem perfil recebe um aviso PRÓPRIO, que diz o que fazer", () => {
    expect(fonte).toMatch(/ainda não tem perfil de rede\. Crie um em Social › Perfis para repostar\./);
  });

  test("dentro do alternar os dois casos são testados separadamente, nunca num if só", () => {
    // `repostou()` pode (e deve) juntar os dois numa leitura; o que não pode é a AÇÃO dar o aviso errado.
    const alternar = fonte.slice(fonte.indexOf("async function alternar"));
    expect(alternar).not.toMatch(/if \(!ctx\.ativo \|\| !rede\)/);
    expect(alternar).toMatch(/if \(!ctx\.ativo\)/);
    expect(alternar).toMatch(/if \(!rede\)/);
  });

  test("a folha do Interagindo como recebe quem está sem perfil", () => {
    const tela = readFileSync(join(import.meta.dir, "..", "src", "components", "Social", "beta", "SocialBeta.tsx"), "utf8");
    expect(tela).toContain("semPerfil={semPerfilDeRede(opcoes, profiles)}");
  });
});
