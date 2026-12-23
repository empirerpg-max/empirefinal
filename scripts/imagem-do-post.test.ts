import { test, expect, afterEach } from "bun:test";
// Miniatura do post para a IA dos comentários de NPC (caso TMZ, 23/12). Uso: bun test scripts/imagem-do-post.test.ts
import { idDoDrive, miniaturaNoTamanho, imagemDoPost } from "../backend/src/services/imagemDoPost";

const fetchOriginal = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = fetchOriginal;
});

test("id do Drive nos formatos de link do app; fora do Drive, nada", () => {
  expect(idDoDrive("https://drive.google.com/file/d/1lfAqxXJ51UFBDFW0L9Cfb1YUUX11dJU8/view?usp=drivesdk")).toBe(
    "1lfAqxXJ51UFBDFW0L9Cfb1YUUX11dJU8",
  );
  expect(idDoDrive("https://drive.google.com/open?id=1lfAqxXJ51UFBDFW0L9Cfb1YUUX11dJU8")).toBe(
    "1lfAqxXJ51UFBDFW0L9Cfb1YUUX11dJU8",
  );
  expect(idDoDrive("https://exemplo.com/1lfAqxXJ51UFBDFW0L9Cfb1YUUX11dJU8.jpg")).toBeNull();
});

test("miniatura pedida a 768 px", () => {
  expect(miniaturaNoTamanho("https://lh3.googleusercontent.com/drive-storage/abc=s220")).toBe(
    "https://lh3.googleusercontent.com/drive-storage/abc=s768",
  );
  expect(miniaturaNoTamanho("https://lh3.googleusercontent.com/abc")).toBe("https://lh3.googleusercontent.com/abc=s768");
});

test("sem mídia, áudio ou link fora do Drive: null sem chamar a rede", async () => {
  let chamadas = 0;
  globalThis.fetch = (async () => {
    chamadas++;
    return new Response("");
  }) as unknown as typeof fetch;
  expect(await imagemDoPost("", "imagem")).toBeNull();
  expect(await imagemDoPost("https://drive.google.com/file/d/1lfAqxXJ51UFBDFW0L9Cfb1YUUX11dJU8/view", "audio")).toBeNull();
  expect(await imagemDoPost("https://exemplo.com/foto.jpg", "imagem")).toBeNull();
  expect(chamadas).toBe(0);
});
