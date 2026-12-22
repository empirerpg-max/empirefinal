import { beforeEach, expect, test } from "bun:test";

const dados = new Map<string, string>();
(globalThis as any).window = globalThis;
(globalThis as any).localStorage = {
  getItem: (k: string) => (dados.has(k) ? dados.get(k)! : null),
  setItem: (k: string, v: string) => void dados.set(k, String(v)),
  removeItem: (k: string) => void dados.delete(k),
  clear: () => dados.clear(),
};

const { clearStoredLogin, isImpersonating, setStoredLogin, setStoredSessionToken, startImpersonating } =
  await import("../src/components/LoginScreen");

beforeEach(() => dados.clear());

test("sair da conta no meio do Vendo como apaga a marca de simulação", () => {
  setStoredLogin({ id: "1", nome: "Admin" } as any);
  setStoredSessionToken("token-admin");
  startImpersonating({ id: "2", nome: "Jogador" } as any, "token-jogador");
  expect(isImpersonating()).toBe(true);

  clearStoredLogin();

  expect(isImpersonating()).toBe(false);
  expect(dados.size).toBe(0);
});

test("sair da conta sem Vendo como continua só apagando o login", () => {
  setStoredLogin({ id: "2", nome: "Jogador" } as any);
  setStoredSessionToken("token-jogador");
  dados.set("outra-chave", "fica");

  clearStoredLogin();

  expect(isImpersonating()).toBe(false);
  expect([...dados.keys()]).toEqual(["outra-chave"]);
});
