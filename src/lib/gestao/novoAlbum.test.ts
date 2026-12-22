import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  AVISO_RETROATIVO,
  FAIXAS_INICIAL,
  FAIXAS_MAX,
  FAIXAS_MIN,
  TIPOS_ALBUM,
  TIPOS_ALBUM_MULTIDISCO,
  TIPO_INICIAL,
  ajustarQuantidade,
  casarFocosFaixas,
  faixaExigeFoco,
  mensagemSucesso,
  montarPayload,
  montarResumo,
  recalcularOrdemPorDisco,
  subirArquivosAlbum,
  validarNovoAlbum,
  type FaixaAlbum,
  type FormularioAlbum,
} from "./novoAlbum";
import { ERRO_ENVIO_PADRAO, type Enviador } from "./novaMusica";

const faixa = (o: Partial<FaixaAlbum> = {}): FaixaAlbum => ({
  num: 1,
  titulo: "Faixa",
  inedita: true,
  mediaUrl: "https://audio",
  ...o,
});

function form(o: Partial<FormularioAlbum> = {}): FormularioAlbum {
  return {
    artista: "Ana",
    titulo: "Álbum X",
    tipo: "Álbum",
    faixas: [faixa()],
    capaFile: null,
    capaUrl: "",
    encartes: [],
    retroativo: false,
    dataRetroativa: "",
    materialAntigo: false,
    dataAntiga: "",
    extra: undefined as never,
    ...o,
  };
}

// ---- Tarefa 1: regras puras -----------------------------------------------------------------
test("constantes: tipos, multidisco, inicial e limites", () => {
  expect(TIPOS_ALBUM).toEqual(["EP", "Álbum", "Deluxe", "Edição Especial"]);
  expect(TIPOS_ALBUM_MULTIDISCO).toEqual(["Deluxe", "Edição Especial"]);
  expect(TIPO_INICIAL).toBe("Álbum");
  expect([FAIXAS_INICIAL, FAIXAS_MIN, FAIXAS_MAX]).toEqual([3, 1, 30]);
});

// Trava: se a tela de hoje mudar, estas constantes precisam acompanhar.
test("constantes são as mesmas da tela de hoje (Gestao.tsx)", () => {
  const fonte = readFileSync("src/components/EmpirePlay/Gestao.tsx", "utf8");
  const lista = (nome: string) => {
    const b = fonte.match(new RegExp(`const ${nome} = \\[([^\\]]*)\\]`))?.[1] ?? "";
    return [...b.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  };
  expect(lista("TIPOS_ALBUM")).toEqual(TIPOS_ALBUM);
  expect(lista("TIPOS_ALBUM_MULTIDISCO")).toEqual(TIPOS_ALBUM_MULTIDISCO);
  expect(fonte).toContain('useState<string>("Álbum")');
  expect(fonte).toContain("useState<number>(3)");
  // Tolerante a espaço/quebra de linha (o Prettier mexe nisso): o que a trava
  // guarda são os limites 30 e 1, não a formatação da linha. Se quebrar aqui,
  // confira o limite na tela de hoje e acerte FAIXAS_MAX/FAIXAS_MIN.
  expect(fonte).toMatch(/setTotalFaixasCount\(\s*\(n\)\s*=>\s*Math\.min\(\s*30\s*,/);
  expect(fonte).toMatch(/setTotalFaixasCount\(\s*\(n\)\s*=>\s*Math\.max\(\s*1\s*,/);
});

test("faixaExigeFoco: as quatro combinações de inédita × tópico, com tipo de single", () => {
  expect(faixaExigeFoco(faixa({ abrirTopico: true, tipoSingle: "SINGLE" }))).toBe(true);
  expect(faixaExigeFoco(faixa({ abrirTopico: true, tipoSingle: "TRACKLIST ALBUM" }))).toBe(false);
  expect(faixaExigeFoco(faixa({ abrirTopico: true }))).toBe(false); // sem tipo = TRACKLIST ALBUM
  expect(faixaExigeFoco(faixa({ abrirTopico: false, tipoSingle: "SINGLE" }))).toBe(false);
  expect(faixaExigeFoco(faixa({ inedita: false, abrirTopico: true, tipoSingle: "SINGLE" }))).toBe(false);
});

test("faixaExigeFoco: retroativo nunca exige foco", () => {
  expect(faixaExigeFoco(faixa({ abrirTopico: true, tipoSingle: "SINGLE" }), true)).toBe(false);
});

test("recalcularOrdemPorDisco: um disco vira 1..N e disco ausente vira 1", () => {
  const r = recalcularOrdemPorDisco([faixa({ num: 7 }), faixa({ num: 9 }), faixa({ num: 2 })]);
  expect(r.map((f) => [f.disco, f.num])).toEqual([[1, 1], [1, 2], [1, 3]]);
});

test("recalcularOrdemPorDisco: três discos reiniciam em 1, mantendo a ordem da lista", () => {
  const r = recalcularOrdemPorDisco([
    faixa({ titulo: "a", disco: 1 }),
    faixa({ titulo: "b", disco: 2 }),
    faixa({ titulo: "c", disco: 1 }),
    faixa({ titulo: "d", disco: 3 }),
    faixa({ titulo: "e", disco: 2 }),
    faixa({ titulo: "f", disco: 0 }), // inválido = disco 1
  ]);
  expect(r.map((f) => `${f.titulo}:${f.disco}:${f.num}`)).toEqual(["a:1:1", "b:2:1", "c:1:2", "d:3:1", "e:2:2", "f:1:3"]);
});

test("ajustarQuantidade: subindo, as novas nascem inéditas e vazias", () => {
  const r = ajustarQuantidade([faixa({ titulo: "um" })], 3);
  expect(r).toHaveLength(3);
  expect(r[1]).toEqual({ num: 2, titulo: "", inedita: true });
  expect(r.map((f) => f.num)).toEqual([1, 2, 3]);
});

test("ajustarQuantidade: preserva mediaFile e letra de quem já estava preenchido (subindo e descendo)", () => {
  const audio = new File(["x"], "a.mp3");
  const base = [
    faixa({ num: 1, titulo: "um", mediaFile: audio, letra: "la la" }),
    faixa({ num: 2, titulo: "dois", letra: "lo lo" }),
    faixa({ num: 3, titulo: "três", mediaFile: audio }),
  ];
  const mais = ajustarQuantidade(base, 5);
  expect(mais[0].mediaFile).toBe(audio);
  expect(mais[0].letra).toBe("la la");
  expect(mais[1].letra).toBe("lo lo");
  expect(mais[2].mediaFile).toBe(audio);
  const menos = ajustarQuantidade(base, 2);
  expect(menos).toHaveLength(2);
  expect(menos[0].mediaFile).toBe(audio);
  expect(menos[0].letra).toBe("la la");
  expect(menos.map((f) => f.titulo)).toEqual(["um", "dois"]);
});

test("ajustarQuantidade: renumera as que já existiam", () => {
  const r = ajustarQuantidade([faixa({ num: 9 }), faixa({ num: 9 })], 2);
  expect(r.map((f) => f.num)).toEqual([1, 2]);
});

test("validarNovoAlbum: cada mensagem, string por string", () => {
  expect(validarNovoAlbum(form({ artista: " " }))).toBe("Selecione ou informe o Artista do Álbum.");
  expect(validarNovoAlbum(form({ titulo: " " }))).toBe("Informe o Título do Álbum.");
  expect(validarNovoAlbum(form({ retroativo: true }))).toBe("Informe a data de lançamento do álbum retroativo.");
  expect(validarNovoAlbum(form({ faixas: [faixa({ num: 4, titulo: " " })] }))).toBe("Informe o título da Faixa #4.");
  expect(validarNovoAlbum(form({ faixas: [faixa({ num: 4, titulo: "", inedita: false })] }))).toBe(
    "Selecione a música existente da Faixa #4.",
  );
  expect(validarNovoAlbum(form({ faixas: [faixa({ num: 2, mediaUrl: " " })] }))).toBe(
    "Informe o link do áudio (Drive ou YouTube) ou envie um arquivo pra Faixa #2.",
  );
  expect(
    validarNovoAlbum(form({ faixas: [faixa({ num: 3, abrirTopico: true, tipoSingle: "SINGLE" })] })),
  ).toBe("Escolha o foco do lançamento da Faixa #3.");
  expect(validarNovoAlbum(form())).toBeNull();
});

test("validarNovoAlbum: arquivo local de áudio basta; existente não pede áudio", () => {
  expect(validarNovoAlbum(form({ faixas: [faixa({ mediaUrl: "", mediaFile: new File(["x"], "a.mp3") })] }))).toBeNull();
  expect(validarNovoAlbum(form({ faixas: [faixa({ inedita: false, mediaUrl: "" })] }))).toBeNull();
});

test("validarNovoAlbum: ordem — artista, título, data, depois faixa a faixa", () => {
  const ruins = [faixa({ num: 1, titulo: "" }), faixa({ num: 2, mediaUrl: "" })];
  expect(validarNovoAlbum(form({ artista: "", titulo: "", retroativo: true, faixas: ruins }))).toBe(
    "Selecione ou informe o Artista do Álbum.",
  );
  expect(validarNovoAlbum(form({ titulo: "", retroativo: true, faixas: ruins }))).toBe("Informe o Título do Álbum.");
  expect(validarNovoAlbum(form({ retroativo: true, faixas: ruins }))).toBe("Informe a data de lançamento do álbum retroativo.");
  expect(validarNovoAlbum(form({ faixas: ruins }))).toBe("Informe o título da Faixa #1.");
  // Na mesma faixa: título, depois áudio, depois foco.
  const f = faixa({ num: 5, mediaUrl: "", abrirTopico: true, tipoSingle: "SINGLE" });
  expect(validarNovoAlbum(form({ faixas: [f] }))).toBe("Informe o link do áudio (Drive ou YouTube) ou envie um arquivo pra Faixa #5.");
  expect(validarNovoAlbum(form({ faixas: [{ ...f, mediaUrl: "x" }] }))).toBe("Escolha o foco do lançamento da Faixa #5.");
  // A faixa 1 boa não esconde o erro da 2.
  expect(validarNovoAlbum(form({ faixas: [faixa({ num: 1 }), faixa({ num: 2, titulo: "" })] }))).toBe("Informe o título da Faixa #2.");
});

test("validarNovoAlbum: retroativo dispensa o foco; material antigo vale como retroativo e usa a data antiga", () => {
  const f = faixa({ abrirTopico: true, tipoSingle: "SINGLE" });
  expect(validarNovoAlbum(form({ retroativo: true, dataRetroativa: "2020-01-01", faixas: [f] }))).toBeNull();
  expect(validarNovoAlbum(form({ materialAntigo: true, faixas: [f] }))).toBe("Informe a data de lançamento do álbum retroativo.");
  expect(validarNovoAlbum(form({ materialAntigo: true, dataAntiga: "2020-01-01", faixas: [f] }))).toBeNull();
  // com material antigo, a data do retroativo é ignorada
  expect(validarNovoAlbum(form({ materialAntigo: true, dataRetroativa: "2020-01-01" }))).toBe(
    "Informe a data de lançamento do álbum retroativo.",
  );
});

test("montarResumo: itens e uma linha por faixa, sem aviso no caso normal", () => {
  const r = montarResumo(
    form({
      faixas: [
        faixa({ num: 1, titulo: "Oi" }),
        faixa({ num: 2, titulo: "Ana - Velha", inedita: false }),
        faixa({ num: 3, titulo: "Hit", abrirTopico: true, tipoSingle: "SINGLE" }),
      ],
    }),
  );
  expect(r.itens).toEqual([
    { label: "Artista do Álbum", valor: "Ana" },
    { label: "Título do Álbum", valor: "Álbum X" },
    { label: "Tipo", valor: "Álbum" },
    { label: "Quantidade de faixas", valor: "3" },
    { label: "Faixa #1", valor: "Oi (inédita)" },
    { label: "Faixa #2", valor: "Ana - Velha (existente)" },
    { label: "Faixa #3", valor: "Hit (inédita) (sai como single)" },
  ]);
  expect(r.aviso).toBeUndefined();
});

test("montarResumo: multidisco mostra o disco e a posição dentro dele", () => {
  const r = montarResumo(
    form({ tipo: "Deluxe", faixas: [faixa({ titulo: "a", disco: 1 }), faixa({ titulo: "b", disco: 2 }), faixa({ titulo: "c", disco: 2 })] }),
  );
  expect(r.itens.slice(4).map((i) => i.label)).toEqual(["Disco 1 · Faixa #1", "Disco 2 · Faixa #1", "Disco 2 · Faixa #2"]);
});

test("montarResumo: retroativo e material antigo trazem o único aviso, e o foco some", () => {
  const f = faixa({ abrirTopico: true, tipoSingle: "SINGLE" });
  const a = montarResumo(form({ retroativo: true, dataRetroativa: "2020-01-01", faixas: [f] }));
  expect(a.aviso).toBe(AVISO_RETROATIVO);
  expect(a.aviso).toBe(
    "O álbum entra nos charts já na semana correspondente a essa data (em vez de estrear na semana 1), e todas as faixas entram como pendentes — você relança cada uma quando quiser.",
  );
  expect(a.itens.at(-1)?.valor).toBe("Faixa (inédita)");
  expect(montarResumo(form({ materialAntigo: true, dataAntiga: "2020-01-01" })).aviso).toBe(AVISO_RETROATIVO);
});

test("montarPayload: campo a campo, com participantes limpos e jogadorId", () => {
  const p = montarPayload(
    form({
      titulo: " Álbum X ",
      faixas: [
        faixa({ titulo: "um", tipoSingle: "SINGLE", tipoMusica: "SOLO", participantes: ["Bia", " ", "Caio"], letra: "l", abrirTopico: true, disco: 2 }),
      ],
    }),
    { playerName: "Zé", jogadorId: "42" },
    "capa",
    ["e1", "e2"],
  );
  expect(p).toEqual({
    tituloAlbum: " Álbum X ",
    artistaAlbum: "Ana",
    tipoAlbum: "Álbum",
    capaUrl: "capa",
    encartesUrls: ["e1", "e2"],
    nomeJogador: "Zé",
    jogadorId: "42",
    faixas: [
      {
        num: 1,
        disco: 2,
        inedita: true,
        titulo: "um",
        tipoSingle: "SINGLE",
        tipoMusica: "SOLO",
        participantes: ["Bia", "Caio"],
        mediaUrl: "https://audio",
        letra: "l",
        abrirTopico: true,
      },
    ],
  });
  expect("dataLancamento" in p).toBe(false);
});

test("montarPayload: num é a posição dentro do disco; foco e buscaQuery não vão", () => {
  const p = montarPayload(
    form({ faixas: [faixa({ disco: 1, foco: "BR", buscaQuery: "q" }), faixa({ disco: 2 }), faixa({ disco: 2 })] }),
    {},
  );
  const fx = p.faixas as Record<string, unknown>[];
  expect(fx.map((x) => [x.disco, x.num])).toEqual([[1, 1], [2, 1], [2, 2]]);
  expect("foco" in fx[0]).toBe(false);
  expect("buscaQuery" in fx[0]).toBe(false);
});

test("montarPayload: nomeJogador encadeia, jogadorId vazio, dataLancamento só no retroativo/material antigo", () => {
  expect(montarPayload(form(), { playerName: "", nomeTelegram: "Tg" }).nomeJogador).toBe("Tg");
  const sem = montarPayload(form(), {});
  expect(sem.nomeJogador).toBe("Jogador");
  expect(sem.jogadorId).toBe("");
  expect(montarPayload(form({ retroativo: true, dataRetroativa: "2019-05-05" }), {}).dataLancamento).toBe("2019-05-05");
  expect(montarPayload(form({ materialAntigo: true, dataAntiga: "2018-01-01", dataRetroativa: "2019-05-05" }), {}).dataLancamento).toBe("2018-01-01");
});

test("mensagemSucesso: normal, retroativo, e com faixas que faltaram", () => {
  expect(mensagemSucesso(false, 5, 5)).toBe("Álbum e faixas publicados com sucesso!");
  expect(mensagemSucesso(true, 0, 0)).toBe(
    "Álbum retroativo publicado! As faixas entraram como pendentes — relance cada uma quando quiser.",
  );
  expect(mensagemSucesso(false, 12, 5)).toBe(
    "Álbum e faixas publicados com sucesso! ATENÇÃO: 7 de 12 faixa(s) inédita(s) não foram gravadas (provável limite da API do Sheets) — confira quais faltaram e tente de novo.",
  );
  expect(mensagemSucesso(true, 3, 2)).toContain("ATENÇÃO: 1 de 3 faixa(s)");
});

// ---- Tarefa 2: envio ------------------------------------------------------------------------
const arq = (n: string) => new File(["x"], n);

function enviador(opts: { falharNaChamada?: number; erro?: string | null } = {}) {
  const chamadas: { pasta: string; nome: string }[] = [];
  const enviar: Enviador = async (_f, pasta, nome, aoAndar) => {
    chamadas.push({ pasta, nome });
    aoAndar({ pct: 100, gravando: false });
    if (opts.falharNaChamada === chamadas.length) return { url: null, erro: opts.erro ?? null };
    return { url: `https://u/${chamadas.length}`, erro: null };
  };
  return { enviar, chamadas };
}

const baseUp = { capaFile: null, capaUrl: "", encartes: [], faixas: [], artista: "Ana", titulo: "Álbum X" };

test("envio completo: capa → encartes um a um → áudios, com pasta e nome de hoje", async () => {
  const e = enviador();
  const r = await subirArquivosAlbum(
    {
      ...baseUp,
      capaFile: arq("c.png"),
      encartes: [arq("e1.png"), arq("e2.png")],
      faixas: [
        faixa({ num: 1, titulo: "Um", mediaFile: arq("1.mp3") }),
        faixa({ num: 2, titulo: "Dois" }),
        faixa({ num: 3, titulo: "Três", mediaFile: arq("3.mp3") }),
      ],
    },
    e.enviar,
  );
  expect(e.chamadas.map((c) => c.pasta)).toEqual(["musica", "album", "album", "musicaAudio", "musicaAudio"]);
  expect(e.chamadas[0].nome).toMatch(/^CAPA_ALBUM_Ana_Álbum X_\d+\.jpg$/);
  expect(e.chamadas[1].nome).toMatch(/^ENCARTE_1_Ana_Álbum X_\d+\.jpg$/);
  expect(e.chamadas[2].nome).toMatch(/^ENCARTE_2_Ana_Álbum X_\d+\.jpg$/);
  expect(e.chamadas[3].nome).toMatch(/^AUDIO_Ana_Um_\d+$/); // sem extensão, como hoje
  expect(e.chamadas[4].nome).toMatch(/^AUDIO_Ana_Três_\d+$/);
  if ("erro" in r) throw new Error(r.erro);
  expect(r.capaUrl).toBe("https://u/1");
  expect(r.encartesUrls).toEqual(["https://u/2", "https://u/3"]);
  expect(r.faixas.map((f) => f.mediaUrl)).toEqual(["https://u/4", "https://audio", "https://u/5"]);
});

test("link colado da capa tem prioridade: o arquivo não sobe", async () => {
  const e = enviador();
  const r = await subirArquivosAlbum({ ...baseUp, capaFile: arq("c.png"), capaUrl: "  https://capa  " }, e.enviar);
  expect(e.chamadas).toHaveLength(0);
  expect(r).toEqual({ capaUrl: "https://capa", encartesUrls: [], faixas: [] });
});

test("sem arquivo nenhum: nada sobe e a capa fica vazia", async () => {
  const e = enviador();
  const r = await subirArquivosAlbum({ ...baseUp, faixas: [faixa({ mediaUrl: "https://a" })] }, e.enviar);
  expect(e.chamadas).toHaveLength(0);
  if ("erro" in r) throw new Error(r.erro);
  expect(r.capaUrl).toBe("");
  expect(r.faixas[0].mediaUrl).toBe("https://a");
});

test("faixa existente com arquivo não sobe áudio", async () => {
  const e = enviador();
  await subirArquivosAlbum({ ...baseUp, faixas: [faixa({ inedita: false, mediaFile: arq("x.mp3") })] }, e.enviar);
  expect(e.chamadas).toHaveLength(0);
});

test("o arquivo local do áudio vence o link da faixa (mediaUrl vira o do Drive)", async () => {
  const e = enviador();
  const r = await subirArquivosAlbum({ ...baseUp, faixas: [faixa({ mediaUrl: "https://link", mediaFile: arq("1.mp3") })] }, e.enviar);
  if ("erro" in r) throw new Error(r.erro);
  expect(r.faixas[0].mediaUrl).toBe("https://u/1");
});

test("falha no meio: devolve o erro e NÃO tenta os seguintes", async () => {
  const e = enviador({ falharNaChamada: 2, erro: "sem espaço" });
  const r = await subirArquivosAlbum(
    { ...baseUp, capaFile: arq("c.png"), encartes: [arq("e1.png"), arq("e2.png")], faixas: [faixa({ mediaFile: arq("1.mp3") })] },
    e.enviar,
  );
  expect(r).toEqual({ erro: "sem espaço" });
  expect(e.chamadas).toHaveLength(2);
});

test("falha sem mensagem usa o texto padrão", async () => {
  const e = enviador({ falharNaChamada: 1, erro: null });
  expect(await subirArquivosAlbum({ ...baseUp, capaFile: arq("c.png") }, e.enviar)).toEqual({ erro: ERRO_ENVIO_PADRAO });
});

test("progresso: rótulos do Beta, 'encarte N de M', e a barra nunca diminui", async () => {
  const e = enviador();
  const vistos: { rotulo: string; pct: number }[] = [];
  await subirArquivosAlbum(
    { ...baseUp, capaFile: arq("c.png"), encartes: [arq("e1.png"), arq("e2.png")], faixas: [faixa({ num: 7, mediaFile: arq("1.mp3") })] },
    e.enviar,
    (a) => vistos.push({ rotulo: a.rotulo, pct: a.pct }),
  );
  const rotulos = [...new Set(vistos.map((v) => v.rotulo))];
  expect(rotulos).toEqual([
    "Enviando a capa",
    "Enviando o encarte 1 de 2",
    "Enviando o encarte 2 de 2",
    "Enviando o áudio da Faixa #7",
  ]);
  for (let i = 1; i < vistos.length; i++) expect(vistos[i].pct).toBeGreaterThanOrEqual(vistos[i - 1].pct);
  expect(vistos.at(-1)?.pct).toBe(100);
});

test("casarFocosFaixas: casa por num + disco + título, devolve o código e o foco", () => {
  const r = casarFocosFaixas(
    [{ num: 2, disco: 1, titulo: "B", foco: "BR" }],
    [
      { num: 1, disco: 1, titulo: "A", codigoUnico: "EMP001" },
      { num: 2, disco: 1, titulo: "B", codigoUnico: "EMP002" },
    ],
  );
  expect(r).toEqual({ casadas: [{ codigoUnico: "EMP002", foco: "BR" }], semCodigo: 0 });
});

test("casarFocosFaixas: disco diferente não casa; disco ausente no código vale 1", () => {
  const codigos = [
    { num: 1, disco: 2, titulo: "A", codigoUnico: "D2" },
    { num: 1, titulo: "A", codigoUnico: "D1" },
  ];
  const r = casarFocosFaixas(
    [
      { num: 1, disco: 1, titulo: "A", foco: "BR" },
      { num: 1, disco: 2, titulo: "A", foco: "US" },
      { num: 1, disco: 3, titulo: "A", foco: "JP" },
    ],
    codigos,
  );
  expect(r.casadas).toEqual([
    { codigoUnico: "D1", foco: "BR" },
    { codigoUnico: "D2", foco: "US" },
  ]);
  expect(r.semCodigo).toBe(1);
});

test("casarFocosFaixas: título diferente não casa", () => {
  const r = casarFocosFaixas([{ num: 1, disco: 1, titulo: "a", foco: "BR" }], [{ num: 1, disco: 1, titulo: "A", codigoUnico: "X" }]);
  expect(r).toEqual({ casadas: [], semCodigo: 1 });
});

test("casarFocosFaixas: lista de códigos vazia ou undefined = todas sem código", () => {
  const env = [{ num: 1, disco: 1, titulo: "A", foco: "BR" }, { num: 2, disco: 1, titulo: "B", foco: "US" }];
  expect(casarFocosFaixas(env, [])).toEqual({ casadas: [], semCodigo: 2 });
  expect(casarFocosFaixas(env, undefined)).toEqual({ casadas: [], semCodigo: 2 });
  expect(casarFocosFaixas([], undefined)).toEqual({ casadas: [], semCodigo: 0 });
});

// Trava nascida da revisão final da entrega 3a (18/12): o bloco "Botões do Tópico (Opcional)"
// (ExtraMaterialEditor) tinha sumido da tela nova. A canalização do hook continuava lá
// (`extra`, `saveExtraMaterial(..., "album", ...)`), então nada quebrava e nenhum teste
// acusava: só quem publicasse álbum com botão de loja perceberia, depois de publicado.
// Se a aba de hoje tem o editor de material extra no álbum, a tela nova precisa ter também.
test("o bloco de material extra do álbum existe na tela nova (e com a pasta certa)", () => {
  const hoje = readFileSync("src/components/EmpirePlay/Gestao.tsx", "utf8");
  // O modo Registrar saiu de TelaNovoAlbum.tsx para RegistrarAlbum.tsx na entrega 3b (a tela
  // virou hospedeira dos dois modos). Esta trava pegou a mudança no mesmo dia — era o trabalho
  // dela: avisar que o bloco não está mais onde deveria. Segue o arquivo, não o nome antigo.
  const nova = readFileSync("src/components/Gestao/beta/RegistrarAlbum.tsx", "utf8");
  // Como é hoje: o editor do álbum grava na pasta "materiaisAlbum".
  expect(hoje).toContain('folderType="materiaisAlbum"');
  expect(nova).toContain("<ExtraMaterialEditor");
  expect(nova).toContain('folderType="materiaisAlbum"');
  // E o hook precisa continuar ligando o editor ao envio.
  const hook = readFileSync("src/components/Gestao/beta/useNovoAlbum.ts", "utf8");
  expect(hook).toContain('saveExtraMaterial');
  expect(hook).toContain('"album"');
});
