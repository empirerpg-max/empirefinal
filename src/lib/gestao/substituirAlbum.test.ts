import { expect, test } from "bun:test";
import {
  FAIXAS_MAX,
  FAIXAS_SUBST_INICIAL,
  FAIXAS_SUBST_MIN,
  encartesFinais,
  focosDasNovasFaixas,
  mensagemSucessoSubstituicao,
  montarPayloadSubstituicao,
  montarResumoSubstituicao,
  numeroNovaFaixa,
  rotuloNovaFaixa,
  validarSubstituicao,
  type AlbumLancado,
  type FormularioSubstituicao,
} from "./substituirAlbum";
import type { FaixaAlbum } from "./novoAlbum";

const faixa = (o: Partial<FaixaAlbum> = {}): FaixaAlbum => ({
  num: 1,
  titulo: "Faixa",
  inedita: true,
  mediaUrl: "https://audio",
  ...o,
});

const album: AlbumLancado = {
  topicId: "42",
  label: "Ana - Álbum X",
  artist: "Ana",
  title: "Álbum X",
  capaUrl: "https://capa",
  encarte: ["https://e1", "https://e2"],
};

function form(o: Partial<FormularioSubstituicao> = {}): FormularioSubstituicao {
  return {
    album,
    faixas: [],
    capaUrl: "",
    capaFile: null,
    encarteAtual: ["https://e1", "https://e2"],
    encartesFiles: [],
    encarteMexido: false,
    ...o,
  };
}

const jogador = { playerName: "Zé", jogadorId: "7" };

test("constantes: faixa nova é opcional (começa e vai a 0) e o máximo é 30", () => {
  expect([FAIXAS_SUBST_INICIAL, FAIXAS_SUBST_MIN, FAIXAS_MAX]).toEqual([0, 0, 30]);
});

test("encartesFinais: não mexeu em nada devolve undefined (servidor não mexe no encarte)", () => {
  expect(encartesFinais(form(), [])).toBeUndefined();
});

test("encartesFinais: removeu tudo devolve [] (servidor limpa a coluna), diferente de undefined", () => {
  const r = encartesFinais(form({ encarteAtual: [], encarteMexido: true }), []);
  expect(r).toEqual([]);
  expect(r).not.toBeUndefined();
});

test("encartesFinais: sobra das miniaturas + enviadas, nesta ordem", () => {
  const f = form({ encarteAtual: ["https://e2"], encarteMexido: true });
  expect(encartesFinais(f, ["https://n1"])).toEqual(["https://e2", "https://n1"]);
});

test("encartesFinais: só imagem nova (sem remover) acrescenta ao que já existia", () => {
  expect(encartesFinais(form(), ["https://n1"])).toEqual(["https://e1", "https://e2", "https://n1"]);
});

test("encartesFinais: álbum sem encarte e jogador não mexeu continua undefined, não []", () => {
  expect(encartesFinais(form({ encarteAtual: [] }), [])).toBeUndefined();
});

test("validar: sem álbum escolhido pede o álbum primeiro", () => {
  expect(validarSubstituicao(form({ album: null, faixas: [faixa({ titulo: "" })] }))).toBe(
    "Selecione qual álbum você quer substituir.",
  );
});

test("validar: zero faixas novas é válido (só capa/encarte mudam)", () => {
  expect(validarSubstituicao(form())).toBeNull();
});

test("validar: faixa inédita sem título", () => {
  expect(validarSubstituicao(form({ faixas: [faixa({ num: 2, titulo: " " })] }))).toBe(
    "Informe o título da nova faixa #2.",
  );
});

test("validar: faixa existente sem música selecionada", () => {
  expect(validarSubstituicao(form({ faixas: [faixa({ num: 3, titulo: "", inedita: false })] }))).toBe(
    "Selecione a música existente da nova faixa #3.",
  );
});

test("validar: inédita sem link nem arquivo de áudio", () => {
  expect(validarSubstituicao(form({ faixas: [faixa({ mediaUrl: " " })] }))).toBe(
    "Informe o link do áudio (Drive ou YouTube) ou envie um arquivo pra nova faixa #1.",
  );
});

test("validar: arquivo de áudio local vale no lugar do link", () => {
  const mediaFile = new File(["x"], "a.mp3");
  expect(validarSubstituicao(form({ faixas: [faixa({ mediaUrl: "", mediaFile })] }))).toBeNull();
});

test("validar: existente não exige áudio", () => {
  expect(validarSubstituicao(form({ faixas: [faixa({ inedita: false, mediaUrl: "" })] }))).toBeNull();
});

test("validar: single na hora sem foco", () => {
  const f = faixa({ abrirTopico: true, tipoSingle: "SINGLE" });
  expect(validarSubstituicao(form({ faixas: [f] }))).toBe("Escolha o foco do lançamento da nova faixa #1.");
  expect(validarSubstituicao(form({ faixas: [{ ...f, foco: "BR" }] }))).toBeNull();
});

test("validar: por faixa, título vem antes do áudio e o áudio antes do foco", () => {
  const f = faixa({ titulo: "", mediaUrl: "", abrirTopico: true, tipoSingle: "SINGLE" });
  expect(validarSubstituicao(form({ faixas: [f] }))).toBe("Informe o título da nova faixa #1.");
  expect(validarSubstituicao(form({ faixas: [{ ...f, titulo: "T" }] }))).toContain("link do áudio");
});

test("payload: sem mexer no encarte a chave novosEncartesUrls some", () => {
  const p = montarPayloadSubstituicao(form(), jogador, "");
  expect("novosEncartesUrls" in p).toBe(false);
  expect(p.albumTopicId).toBe("42");
  expect(p.novaCapaUrl).toBe("");
});

test("payload: removeu tudo manda novosEncartesUrls: []", () => {
  const p = montarPayloadSubstituicao(form({ encarteAtual: [], encarteMexido: true }), jogador, "");
  expect(p.novosEncartesUrls).toEqual([]);
});

test("payload: encarte novo vai com o que sobrou, e a capa nova em novaCapaUrl", () => {
  const p = montarPayloadSubstituicao(form(), jogador, "https://nova", ["https://n1"]);
  expect(p.novosEncartesUrls).toEqual(["https://e1", "https://e2", "https://n1"]);
  expect(p.novaCapaUrl).toBe("https://nova");
});

test("payload: novas faixas sem disco, participantes filtrados por trim", () => {
  const p = montarPayloadSubstituicao(
    form({ faixas: [faixa({ participantes: ["A", " ", ""], disco: 2, tipoSingle: "SINGLE", letra: "l" })] }),
    jogador,
    "",
  );
  const [x] = p.novasFaixas as Record<string, unknown>[];
  expect("disco" in x).toBe(false);
  expect(x.participantes).toEqual(["A"]);
  expect(x).toMatchObject({ num: 1, inedita: true, titulo: "Faixa", tipoSingle: "SINGLE", mediaUrl: "https://audio", letra: "l" });
});

test("payload: jogador com os mesmos encadeamentos do Registrar", () => {
  expect(montarPayloadSubstituicao(form(), jogador, "")).toMatchObject({ nomeJogador: "Zé", jogadorId: "7" });
  expect(montarPayloadSubstituicao(form(), { nomeTelegram: "tg" }, "")).toMatchObject({ nomeJogador: "tg", jogadorId: "" });
  expect(montarPayloadSubstituicao(form(), {}, "").nomeJogador).toBe("Jogador");
});

test("resumo: com 0 faixas deixa claro que só capa e encarte mudam", () => {
  const r = montarResumoSubstituicao(form({ capaUrl: "https://nova" }));
  // Informação, não alerta: `aviso` é desenhado com ícone de perigo e fica vazio aqui.
  expect(r.aviso).toBeUndefined();
  expect(r.itens).toContainEqual({ label: "Capa", valor: "Nova capa" });
  expect(r.itens).toContainEqual({ label: "Faixas novas", valor: "Nenhuma — só a capa e o encarte mudam" });
  expect(r.itens.some((i) => i.label.startsWith("Faixa #"))).toBe(false);
});

test("resumo: capa igual, encarte contado e uma linha por faixa com 'sai como single'", () => {
  const r = montarResumoSubstituicao(
    form({
      encarteAtual: ["https://e1"],
      encarteMexido: true,
      encartesFiles: [new File(["x"], "a.jpg")],
      faixas: [faixa({ titulo: "Nova", abrirTopico: true, tipoSingle: "SINGLE" }), faixa({ num: 2, titulo: "Velha", inedita: false })],
    }),
  );
  expect(r.aviso).toBeUndefined();
  expect(r.itens).toContainEqual({ label: "Capa", valor: "A mesma" });
  expect(r.itens).toContainEqual({ label: "Encarte", valor: "2 imagem(ns), 1 nova(s)" });
  expect(r.itens).toContainEqual({ label: "Faixa #1", valor: "Nova (inédita) (sai como single)" });
  expect(r.itens).toContainEqual({ label: "Faixa #2", valor: "Velha (existente)" });
});

test("mensagem de sucesso é a frase exata de hoje", () => {
  expect(mensagemSucessoSubstituicao()).toBe("Álbum atualizado com sucesso!");
});

test("focos: só faixas que exigem foco e têm foco, sempre com disco 1", () => {
  const r = focosDasNovasFaixas([
    faixa({ num: 1, titulo: "A", abrirTopico: true, tipoSingle: "SINGLE", foco: "BR", disco: 2 }),
    faixa({ num: 2, titulo: "B", abrirTopico: true, tipoSingle: "SINGLE" }),
    faixa({ num: 3, titulo: "C", foco: "US" }),
  ]);
  expect(r).toEqual([{ num: 1, disco: 1, titulo: "A", foco: "BR" }]);
});

// "N faixas hoje" e "Nova faixa #N+1": o número que a pessoa vê sai de `numeroNovaFaixa`, e o
// `num` que vai ao servidor continua 1, 2, 3… (pedido do dono).
test("numeroNovaFaixa soma o que o álbum já tem; sem tracklist conta do 1", () => {
  expect(numeroNovaFaixa(1, 12)).toBe(13);
  expect(numeroNovaFaixa(3, 12)).toBe(15);
  expect(numeroNovaFaixa(1, null)).toBe(1);
  expect(numeroNovaFaixa(1, undefined)).toBe(1);
  expect(rotuloNovaFaixa(1, 12)).toBe("Nova faixa #13");
  expect(rotuloNovaFaixa(2, null)).toBe("Nova faixa #2");
});

test("as frases de erro nomeiam a faixa pelo número que a tela mostra", () => {
  const com12 = { ...album, faixas: 12 };
  const f = (o: Partial<FaixaAlbum>) => form({ album: com12, faixas: [faixa(o)] });
  expect(validarSubstituicao(f({ titulo: "" }))).toBe("Informe o título da nova faixa #13.");
  expect(validarSubstituicao(f({ titulo: "", inedita: false }))).toBe("Selecione a música existente da nova faixa #13.");
  expect(validarSubstituicao(f({ mediaUrl: "" }))).toBe(
    "Informe o link do áudio (Drive ou YouTube) ou envie um arquivo pra nova faixa #13.",
  );
  // a segunda faixa nova de um álbum de 12 é a #14
  expect(validarSubstituicao(form({ album: com12, faixas: [faixa(), faixa({ num: 2, titulo: "" })] }))).toBe(
    "Informe o título da nova faixa #14.",
  );
  // sem tracklist conhecida, o texto é o de sempre
  expect(validarSubstituicao(form({ album: { ...album, faixas: null }, faixas: [faixa({ titulo: "" })] }))).toBe(
    "Informe o título da nova faixa #1.",
  );
});

test("o número visível NÃO vaza para o payload: o servidor continua recebendo num 1, 2, 3…", () => {
  const p = montarPayloadSubstituicao(
    form({ album: { ...album, faixas: 12 }, faixas: [faixa(), faixa({ num: 2 })] }),
    jogador,
    "",
  );
  expect((p.novasFaixas as { num: number }[]).map((x) => x.num)).toEqual([1, 2]);
});
