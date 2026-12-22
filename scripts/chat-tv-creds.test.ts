import { describe, expect, test } from "bun:test";
import { escolherCredsChat } from "../backend/src/services/supabaseCreds";

describe("credenciais do chat da TV", () => {
  test("usa a chave de serviço quando o Worker tem", () => {
    expect(escolherCredsChat({ url: "https://a", key: "srv" }, { url: "https://b", key: "pub" })).toEqual({
      url: "https://a", key: "srv", modo: "servico",
    });
  });
  test("sem chave de serviço, cai para a chave pública do app (mesmo projeto)", () => {
    expect(escolherCredsChat({ url: "", key: "" }, { url: "https://b", key: "pub" })).toEqual({
      url: "https://b", key: "pub", modo: "publica",
    });
  });
  test("URL do Worker vale mesmo com a chave pública", () => {
    expect(escolherCredsChat({ url: "https://a", key: "" }, { url: "https://b", key: "pub" })).toEqual({
      url: "https://a", key: "pub", modo: "publica",
    });
  });
  test("sem nenhuma chave: vazio", () => {
    expect(escolherCredsChat({ url: "", key: "" }, { url: "", key: "" }).key).toBe("");
  });
});
