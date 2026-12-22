import { test, expect } from "bun:test";
// Lógica pura da página de perfil única por artista (fase 4, Task 13; spec 5.6.2).
// Uso: bun test scripts/social-perfil.test.ts
import { postsDaAba, mencionaHandle, redeInicial, abasDaRede, ehPerfilDeMidia, type PerfilSocialApi } from "../src/lib/social/perfil";
import type { Post } from "../src/lib/social/tipos";

const perfil = (o: Partial<PerfilSocialApi> = {}): PerfilSocialApi => ({
  artista: "Nova Valente", rede: "Instagram", handle: "@nova", bio: "", avatar_url: "", avatar: "", foto: "", telegramId: "77", seguidores: 0, seguindo: 0, ...o,
});
const post = (id: string, o: Partial<Post> = {}): Post => ({
  id, tipo: "Instagram", subtipo: "Feed", autor: "Nova Valente", handle: "nova", texto: "", analytics: { likes: 0, comments: 0, shares: 0 }, data: "2026-12-01T10:00:00Z", ...o,
});

test("Reels: só Instagram com media_tipo video", () => {
  const posts = [
    post("a", { media_tipo: "video", media_url: "v.mp4" }),
    post("b", { media_tipo: "imagem", media_url: "i.jpg" }),
    post("c", { tipo: "TikTok", media_tipo: "video", media_url: "v2.mp4" }),
    post("d", { media_tipo: "video", media_url: "v3.mp4", autor: "Outra Pessoa" }),
  ];
  expect(postsDaAba("Reels", posts, perfil()).map((p) => p.id)).toEqual(["a"]);
});

test("Posts: do artista na rede, sem Story", () => {
  const posts = [post("a"), post("s", { subtipo: "Story" }), post("t", { tipo: "Twitter" }), post("o", { autor: "Outra" })];
  expect(postsDaAba("Posts", posts, perfil()).map((p) => p.id)).toEqual(["a"]);
});

test("Marcados: cita @handle em QUALQUER rede, e não casa @handle2", () => {
  const posts = [
    post("ig", { autor: "Kai", texto: "Show lindo com @nova ontem" }),
    post("tw", { autor: "Íris", tipo: "Twitter", texto: "@nova arrasou!" }),
    post("tt", { autor: "Bia", tipo: "TikTok", texto: "dueto com @Nova." }),
    post("longo", { autor: "Kai", texto: "olha o @novavalente" }),
    post("ponto", { autor: "Kai", texto: "olha o @nova.valente" }),
    post("email", { autor: "Kai", texto: "fale em contato@nova" }),
    post("proprio", { texto: "meu @nova" }), // o próprio artista não se marca
    post("sem", { autor: "Kai", texto: "nada a ver" }),
  ];
  expect(postsDaAba("Marcados", posts, perfil()).map((p) => p.id)).toEqual(["ig", "tw", "tt"]);
  expect(mencionaHandle("oi @nova", "nova")).toBe(true); // com ou sem o @ no handle
  expect(mencionaHandle("oi @nova", "")).toBe(false);
});

test("Mídia (TW): só Twitter com mídia", () => {
  const p = perfil({ rede: "Twitter", handle: "@nova_tw" });
  const posts = [
    post("a", { tipo: "Twitter", media_url: "i.jpg", media_tipo: "imagem" }),
    post("b", { tipo: "Twitter", texto: "só texto" }), // ignora post sem media_url
    post("c", { tipo: "Instagram", media_url: "i.jpg" }),
  ];
  expect(postsDaAba("Midia", posts, p).map((x) => x.id)).toEqual(["a"]);
});

test("Curtidas e Curtidos: o que o servidor mandou (já por artista+rede), sem Story, na ordem recebida", () => {
  const vindos = [post("z", { tipo: "Twitter", autor: "Outra" }), post("y", { tipo: "Twitter", autor: "Kai" }), post("s", { tipo: "Twitter", subtipo: "Story" })];
  expect(postsDaAba("Curtidas", vindos, perfil({ rede: "Twitter" })).map((p) => p.id)).toEqual(["z", "y"]);
  expect(postsDaAba("Curtidos", vindos, perfil({ rede: "TikTok" })).map((p) => p.id)).toEqual(["z", "y"]);
});

test("Vídeos (TT): os posts do artista no TikTok", () => {
  const posts = [post("a", { tipo: "TikTok", media_tipo: "video", media_url: "v" }), post("b", { tipo: "Instagram" })];
  expect(postsDaAba("Videos", posts, perfil({ rede: "TikTok" })).map((p) => p.id)).toEqual(["a"]);
});

test("as abas de cada rede (5.6.2) e a de Respostas, que não são posts", () => {
  expect(abasDaRede("Instagram")).toEqual(["Posts", "Reels", "Marcados"]);
  expect(abasDaRede("Twitter")).toEqual(["Posts", "Respostas", "Midia", "Curtidas"]);
  expect(abasDaRede("TikTok")).toEqual(["Videos", "Curtidos"]);
  expect(postsDaAba("Respostas", [post("a", { tipo: "Twitter" })], perfil({ rede: "Twitter" }))).toEqual([]);
});

test("rede inicial: a do post de origem; sem ela, a primeira configurada", () => {
  const ig = perfil({ rede: "Instagram" });
  const tw = perfil({ rede: "Twitter" });
  const tt = perfil({ rede: "TikTok" });
  expect(redeInicial("Twitter", [ig, tw, tt])).toBe("Twitter");
  expect(redeInicial("twitter", [ig, tw])).toBe("Twitter"); // sem caixa
  expect(redeInicial(undefined, [tt, tw])).toBe("Twitter"); // a ordem das redes, não a da lista
  expect(redeInicial("Instagram", [tw, tt])).toBe("Twitter"); // a do post não está configurada: cai na primeira
  expect(redeInicial("lixo", [tt])).toBe("TikTok");
});

test("perfil sem nenhuma rede configurada não quebra a página (Review Focus 3)", () => {
  expect(redeInicial("Instagram", [])).toBeNull();
  expect(redeInicial(undefined, [])).toBeNull();
  expect(postsDaAba("Posts", [post("a")], perfil({ handle: "" })).map((p) => p.id)).toEqual(["a"]);
  expect(postsDaAba("Marcados", [post("a", { autor: "K", texto: "@" })], perfil({ handle: "" }))).toEqual([]);
});

test("perfil de mídia: telegramId Todos, sem caixa nem espaço", () => {
  expect(ehPerfilDeMidia({ telegramId: "Todos" })).toBe(true);
  expect(ehPerfilDeMidia({ telegramId: " todos " })).toBe(true);
  expect(ehPerfilDeMidia({ telegramId: "77" })).toBe(false);
  expect(ehPerfilDeMidia({})).toBe(false);
});

import { bioDoPerfil } from "../src/lib/social/perfil";
test("bio do perfil: a do perfil, senão a descrição do artista, senão nada (como a tela antiga)", () => {
  expect(bioDoPerfil("Cantora", "Descrição do catálogo")).toBe("Cantora");
  expect(bioDoPerfil("", "Descrição do catálogo")).toBe("Descrição do catálogo");
  expect(bioDoPerfil(undefined, " Descrição do catálogo ")).toBe("Descrição do catálogo");
  expect(bioDoPerfil("   ", "Descrição do catálogo")).toBe("Descrição do catálogo");
  expect(bioDoPerfil("", "")).toBe("");
  expect(bioDoPerfil(undefined, undefined)).toBe("");
});

import { precisaDescricaoDoCatalogo } from "../src/lib/social/perfil";
test("artista sem perfil naquela rede também cai na descrição do catálogo", async () => {
  expect(precisaDescricaoDoCatalogo(undefined)).toBe(true); // sem perfil na rede
  expect(precisaDescricaoDoCatalogo({ bio: "" })).toBe(true);
  expect(precisaDescricaoDoCatalogo({ bio: "Cantora" })).toBe(false);
  expect(bioDoPerfil(undefined, "Descrição do catálogo")).toBe("Descrição do catálogo");
  // a página usa a regra (e não um `!!perfil &&` na frente)
  const src = await Bun.file(new URL("../src/components/Social/beta/PaginaPerfil.tsx", import.meta.url).pathname).text();
  expect(src).toContain("enabled: precisaDescricaoDoCatalogo(perfil)");
});
