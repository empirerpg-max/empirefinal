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

describe("versões da mesma música (mesmo título base)", () => {
  // Regra do dono: ao vivo/remix podem ter o mesmo código único, mas o chart é da versão oficial.
  const versoes = indexarCatalogoDoApp([
    { title: "nostalgic traveller (live at evergreen backyard)", artist: "TED", audioUrl: "live" },
    { title: "nostalgic traveller", artist: "TED", audioUrl: "oficial" },
    { title: "Bad Friend (Live at the Grammys)", artist: "Rina", audioUrl: "grammy" },
    { title: "Bad Friend", artist: "Rina", audioUrl: "estudio" },
    { title: "Só Ao Vivo (Live)", artist: "Zé", audioUrl: "unica" },
  ]);
  test("o chart toca a versão oficial, não a ao vivo listada antes", () => {
    expect(acharNoCatalogo(versoes, "TED - nostalgic traveller")?.audioUrl).toBe("oficial");
    expect(acharNoCatalogo(versoes, "Rina - Bad Friend")?.audioUrl).toBe("estudio");
    expect(acharNoCatalogo(versoes, "Bad Friend", "Rina")?.audioUrl).toBe("estudio");
  });
  test("a versão ao vivo continua achável pelo título exato", () => {
    expect(acharNoCatalogo(versoes, "TED - nostalgic traveller (live at evergreen backyard)")?.audioUrl).toBe("live");
  });
  test("se só existe a versão com parênteses, ela ainda é achada", () => {
    expect(acharNoCatalogo(versoes, "Zé - Só Ao Vivo")?.audioUrl).toBe("unica");
  });
});

describe("nunca troca o artista para achar o título exato", () => {
  const cat2 = indexarCatalogoDoApp([
    { title: "Home", artist: "X", audioUrl: "x" },
    { title: "Home (Live)", artist: "TED", audioUrl: "ted-live" },
  ]);
  test("TED - Home acha a música do TED, mesmo sendo só a ao vivo", () => {
    expect(acharNoCatalogo(cat2, "TED - Home")?.audioUrl).toBe("ted-live");
    expect(acharNoCatalogo(cat2, "Home", "TED")?.audioUrl).toBe("ted-live");
  });
  test("artista sem música no catálogo ainda cai no título (comportamento de antes)", () => {
    expect(acharNoCatalogo(cat2, "Outro - Home")?.audioUrl).toBe("x");
  });
});

