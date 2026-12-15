import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  OPCOES_CHART,
  TIPOS_MUSICA,
  TIPOS_SINGLE,
  acharDuplicata,
  exigeFoco,
  montarPayload,
  montarResumo,
  stripArtistPrefix,
  validarNovaMusica,
} from "./novaMusica";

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

test("valida na mesma ordem e com as mesmas frases da tela de hoje", () => {
  const base = { artista: "", titulo: "", tipoSingle: "LEAD SINGLE", tipoMusica: "SOLO",
    opcaoChart: OPCOES_CHART[0].value, foco: "", referencia: null, participantes: [],
    letra: "", dataAntiga: "", capaUrl: "", mediaUrl: "" };
  expect(validarNovaMusica(base)).toBe("Selecione ou informe o Artista Responsável.");
  expect(validarNovaMusica({ ...base, artista: "T" })).toBe("Informe o Título da Música.");
  expect(validarNovaMusica({ ...base, artista: "T", titulo: "A" })).toBe("Escolha o foco do lançamento.");
  expect(validarNovaMusica({ ...base, artista: "T", titulo: "A", foco: "Global" })).toBeNull();
});

test("substituir e vincular exigem a música de referência", () => {
  const f = { artista: "T", titulo: "A", tipoSingle: "LEAD SINGLE", tipoMusica: "SOLO",
    opcaoChart: OPCOES_CHART[1].value, foco: "", referencia: null, participantes: [],
    letra: "", dataAntiga: "", capaUrl: "", mediaUrl: "" };
  expect(validarNovaMusica(f)).toBe("Selecione qual música existente essa opção se refere.");
  expect(exigeFoco(OPCOES_CHART[1].value)).toBe(false);
});

test("o payload leva o título já limpo e o nome completo", () => {
  const p = montarPayload({ artista: "Taylor Swift", titulo: "Taylor Swift - Anti-Hero",
    tipoSingle: "LEAD SINGLE", tipoMusica: "SOLO", opcaoChart: OPCOES_CHART[0].value,
    foco: "Global", referencia: null, participantes: ["", " Ed "], letra: " ",
    dataAntiga: "", capaUrl: "c", mediaUrl: "m" }, { nome: "Jogador", id: "7" });
  expect(p.nomeMusica).toBe("Anti-Hero");
  expect(p.tituloMusica).toBe("Taylor Swift - Anti-Hero");
  expect(p.participantes).toEqual(["Ed"]);
  expect(p.letra).toBe("");
  expect(p).not.toHaveProperty("dataLancamento");
});

test("material antigo manda a data; sem data, o campo nem vai", () => {
  const base = { artista: "T", titulo: "A", tipoSingle: "LEAD SINGLE", tipoMusica: "SOLO",
    opcaoChart: OPCOES_CHART[0].value, foco: "Global", referencia: null, participantes: [],
    letra: "", capaUrl: "", mediaUrl: "" };
  expect(montarPayload({ ...base, dataAntiga: "2020-01-02" }, { nome: "J", id: "1" }).dataLancamento).toBe("2020-01-02");
  expect(validarNovaMusica({ ...base, dataAntiga: "" })).toBeNull();
});

test("o resumo do duplo aviso traz os mesmos rótulos da tela de hoje", () => {
  const r = montarResumo({ artista: "Taylor Swift", titulo: "Anti-Hero", tipoSingle: "LEAD SINGLE",
    tipoMusica: "SOLO", opcaoChart: OPCOES_CHART[0].value, foco: "Global", referencia: null,
    participantes: ["Ed"], letra: "", dataAntiga: "", capaUrl: "", mediaUrl: "" });
  expect(r.map((i) => i.label)).toEqual(["Artista Responsável", "Título", "Tipo de Single",
    "Tipo de Música", "Objetivo no Chart", "Foco do lançamento", "Participantes"]);
  expect(r[1].valor).toBe("Taylor Swift - Anti-Hero");
});
