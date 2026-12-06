import { describe, expect, test } from "bun:test";
import { acharNoCatalogo, indexarCatalogoDoApp } from "./catalogo";

const itens = [
  { title: "Vidro Quebrado", artist: "Nova Valente", audioUrl: "a1" },
  { title: "Coroa de Papel (feat. Íris)", artist: "Kai Moreau", audioUrl: null },
  { title: "Ruído Branco", artist: "Dante Cruz", audioUrl: "a3" },
];
const cat = indexarCatalogoDoApp(itens);

describe("acharNoCatalogo", () => {
  test("título do chart no formato Artista - Título", () => {
    expect(acharNoCatalogo(cat, "Nova Valente - Vidro Quebrado")?.audioUrl).toBe("a1");
  });
  test("só o título, ignorando acento, caixa e feat.", () => {
    expect(acharNoCatalogo(cat, "ruido branco")?.audioUrl).toBe("a3");
    expect(acharNoCatalogo(cat, "Kai Moreau - Coroa de Papel")?.title).toContain("Coroa de Papel");
  });
  test("depois do ' - ' quando o artista do chart é outro", () => {
    expect(acharNoCatalogo(cat, "Outro Nome - Ruído Branco")?.audioUrl).toBe("a3");
  });
  test("não achou: null", () => {
    expect(acharNoCatalogo(cat, "Nada Disso - Não Existe")).toBeNull();
    expect(acharNoCatalogo(indexarCatalogoDoApp([]), "x")).toBeNull();
  });
});
