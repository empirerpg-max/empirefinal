import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { OPCOES_CHART, TIPOS_MUSICA, TIPOS_SINGLE, acharDuplicata, stripArtistPrefix } from "./novaMusica";

test("as 3 opções de chart são as mesmas da tela de hoje, na mesma ordem", () => {
  const fonte = readFileSync("src/components/EmpirePlay/Gestao.tsx", "utf8");
  for (const o of OPCOES_CHART) expect(fonte).toContain(`value: "${o.value}"`);
  expect(OPCOES_CHART.map((o) => o.key)).toEqual(["a", "b", "c"]);
});

test("TIPOS_SINGLE e TIPOS_MUSICA são os mesmos da tela de hoje", () => {
  const fonte = readFileSync("src/components/EmpirePlay/Gestao.tsx", "utf8");
  for (const t of [...TIPOS_SINGLE, ...TIPOS_MUSICA]) expect(fonte).toContain(`"${t}"`);
  expect(TIPOS_SINGLE[0]).toBe("LEAD SINGLE");
  expect(TIPOS_MUSICA).toEqual(["SOLO", "PARCERIA", "DUETO", "CONJUNTO"]);
});

test("stripArtistPrefix tira o nome do artista colado no título", () => {
  expect(stripArtistPrefix("Taylor Swift - Anti-Hero", "Taylor Swift")).toBe("Anti-Hero");
  expect(stripArtistPrefix("Anti-Hero", "Taylor Swift")).toBe("Anti-Hero");
});

test("acharDuplicata só avisa em Lançamento Novo, e casa por título contido", () => {
  const cat = [{ id: "1", title: "Anti Hero", artist: "Taylor Swift" }];
  expect(acharDuplicata(OPCOES_CHART[0].value, "anti hero!", "Taylor Swift", cat)?.id).toBe("1");
  expect(acharDuplicata(OPCOES_CHART[0].value, "Anti Hero (Remix)", "Taylor Swift", cat)?.id).toBe("1");
  expect(acharDuplicata(OPCOES_CHART[1].value, "anti hero!", "Taylor Swift", cat)).toBeNull();
  expect(acharDuplicata(OPCOES_CHART[0].value, "an", "Taylor Swift", cat)).toBeNull();
  expect(acharDuplicata(OPCOES_CHART[0].value, "Anti Hero", "Outro Artista", cat)).toBeNull();
});

// Limite herdado da tela de hoje, de propósito: a normalização APAGA a pontuação em vez de
// trocá-la por espaço, então "Anti-Hero" e "Anti Hero" viram "antihero" e "anti hero" e não
// casam — o aviso de duplicata não aparece nesse caso. Reportado ao dono em 15/12; enquanto
// ele não decidir, a tela nova repete o comportamento da de hoje. Este teste existe para que
// a repetição seja escolha visível, e não um descuido que ninguém mais encontra.
test("limite de hoje: hífen contra espaço NÃO casa", () => {
  const cat = [{ id: "1", title: "Anti Hero", artist: "Taylor Swift" }];
  expect(acharDuplicata(OPCOES_CHART[0].value, "Anti-Hero", "Taylor Swift", cat)).toBeNull();
});
