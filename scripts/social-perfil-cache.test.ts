import { test, expect } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { invalidarPerfis } from "../src/lib/social/perfil";
// Ação própria (comentar, postar) tem de deixar velhos o cabeçalho do perfil e a aba Respostas (regra 8: aparece na hora).

test("ação própria invalida o cabeçalho do perfil e a aba Respostas, e só eles", () => {
  const qc = new QueryClient();
  const chaves = { cab: ["social", "perfil", "a", "twitter", "a"], resp: ["social", "perfil-respostas", "a", "twitter"], outra: ["social", "contexto", "1"] };
  for (const k of Object.values(chaves)) qc.setQueryData(k, { x: 1 });
  invalidarPerfis(qc);
  const velha = (k: string[]) => qc.getQueryState(k)!.isInvalidated;
  expect(velha(chaves.cab)).toBe(true);
  expect(velha(chaves.resp)).toBe(true);
  expect(velha(chaves.outra)).toBe(false);
});

test("os pontos de ação própria chamam invalidarPerfis", async () => {
  const dir = new URL("../src/components/Social/beta/", import.meta.url).pathname;
  for (const arq of ["FolhaComentarios.tsx", "SocialBeta.tsx", "useAcoesPost.ts", "useRepostar.ts"]) {
    expect({ arq, chama: (await Bun.file(dir + arq).text()).includes("invalidarPerfis(qc)") }).toEqual({ arq, chama: true });
  }
});
