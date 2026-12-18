import { expect, test } from "bun:test";
import {
  TIPOS_ALBUM,
  TIPOS_ALBUM_MULTIDISCO,
  ajustarQuantidade,
  aoTrocarAlbum,
  aoTrocarTipoAlbum,
  faixaExigeFoco,
  montarPayloadAlbum,
  linhaFaixasHoje,
  montarPayloadSubstituir,
  recalcularOrdemPorDisco,
  rotuloNovaFaixa,
  validarNovoAlbum,
  validarSubstituir,
  type FaixaAlbum,
  type FormularioAlbum,
  type FormularioSubstituir,
} from "./novoAlbum";

const jogador = { nome: "Ana", id: "42" };
const ined = (num: number, extra: Partial<FaixaAlbum> = {}): FaixaAlbum => ({
  num,
  titulo: `Faixa ${num}`,
  inedita: true,
  mediaUrl: `https://drive/${num}`,
  ...extra,
});

const albumBase: FormularioAlbum = {
  artista: "Taylor Swift",
  titulo: "Folklore",
  tipo: "Álbum",
  capaUrl: "https://capa",
  encartesUrls: ["https://enc1"],
  retroativo: false,
  dataRetroativo: "",
  faixas: [ined(1), ined(2)],
};

const substBase: FormularioSubstituir = {
  album: { topicId: "T9", artist: "Taylor Swift", title: "Folklore" },
  novaCapaUrl: "https://nova",
  novosEncartesUrls: ["https://enc1"],
  faixas: [ined(1)],
};

test("TIPOS_ALBUM e os multidisco são os mesmos da tela de hoje", () => {
  // Gestao.tsx:147-150
  expect(TIPOS_ALBUM).toEqual(["EP", "Álbum", "Deluxe", "Edição Especial"]);
  expect(TIPOS_ALBUM_MULTIDISCO).toEqual(["Deluxe", "Edição Especial"]);
});

test("faixaExigeFoco: só faixa inédita, com tópico e tipo ≠ TRACKLIST ALBUM", () => {
  // Gestao.tsx:98-110
  expect(faixaExigeFoco(ined(1, { abrirTopico: true, tipoSingle: "SINGLE" }))).toBe(true);
  expect(faixaExigeFoco(ined(1, { abrirTopico: true }))).toBe(false); // vazio = TRACKLIST ALBUM
  expect(faixaExigeFoco(ined(1, { abrirTopico: true, tipoSingle: "TRACKLIST ALBUM" }))).toBe(false);
  expect(faixaExigeFoco(ined(1, { abrirTopico: false, tipoSingle: "SINGLE" }))).toBe(false);
  expect(faixaExigeFoco(ined(1, { inedita: false, abrirTopico: true, tipoSingle: "SINGLE" }))).toBe(false);
});

test("retroativo desliga o foco de todas as faixas", () => {
  const f = ined(1, { abrirTopico: true, tipoSingle: "SINGLE" });
  expect(faixaExigeFoco(f, true)).toBe(false);
  expect(validarNovoAlbum({ ...albumBase, retroativo: true, dataRetroativo: "2020-01-01", faixas: [f] })).toBeNull();
});

test("recalcularOrdemPorDisco reinicia a posição em 1 a cada disco", () => {
  const r = recalcularOrdemPorDisco([
    ined(1, { disco: 1 }),
    ined(2, { disco: 2 }),
    ined(3, { disco: 1 }),
    ined(4, { disco: 2 }),
    ined(5), // sem disco = disco 1
    ined(6, { disco: 0 }), // inválido = disco 1
  ]);
  expect(r.map((f) => [f.disco, f.num])).toEqual([[1, 1], [2, 1], [1, 2], [2, 2], [1, 3], [1, 4]]);
});

test("diminuir a quantidade mantém título, áudio, letra e participantes das faixas que ficam", () => {
  // REVIEW FOCUS 1 — Gestao.tsx:845-852
  const arquivo = new File(["x"], "a.mp3");
  const cheias: FaixaAlbum[] = [
    ined(1, { mediaFile: arquivo, letra: "la la", participantes: ["Fulano"], mediaUrl: undefined }),
    ined(2, { letra: "dois", participantes: ["Beltrano"] }),
    ined(3, { letra: "três" }),
  ];
  const r = ajustarQuantidade(cheias, 2);
  expect(r).toHaveLength(2);
  expect(r[0].titulo).toBe("Faixa 1");
  expect(r[0].mediaFile).toBe(arquivo);
  expect(r[0].letra).toBe("la la");
  expect(r[0].participantes).toEqual(["Fulano"]);
  expect(r[1].mediaUrl).toBe("https://drive/2");
  expect(r[1].letra).toBe("dois");
  expect(r[1].participantes).toEqual(["Beltrano"]);
});

test("aumentar a quantidade acrescenta faixas vazias só no fim", () => {
  const antes = [ined(1, { letra: "um" }), ined(2)];
  const r = ajustarQuantidade(antes, 4);
  expect(r).toHaveLength(4);
  expect(r[0]).toEqual(antes[0]);
  expect(r[1]).toEqual(antes[1]);
  expect(r[2]).toEqual({ num: 3, titulo: "", inedita: true });
  expect(r[3]).toEqual({ num: 4, titulo: "", inedita: true });
});

test("ajustarQuantidade renumera a faixa existente pela posição", () => {
  const r = ajustarQuantidade([ined(7), ined(9)], 2);
  expect(r.map((f) => f.num)).toEqual([1, 2]);
});

test("sair de Deluxe para EP volta à lista corrida, disco 1", () => {
  // REVIEW FOCUS 4
  const emDeluxe = recalcularOrdemPorDisco([
    ined(1, { disco: 1 }),
    ined(2, { disco: 2 }),
    ined(3, { disco: 2 }),
  ]);
  // 1) a função que a tela chama ao trocar o tipo
  const trocadas = aoTrocarTipoAlbum(emDeluxe, "EP");
  expect(trocadas.map((f) => [f.disco, f.num])).toEqual([[1, 1], [1, 2], [1, 3]]);
  // 2) mesmo que a tela esqueça de chamar, o payload nunca grava disco fora do tipo
  const payload = montarPayloadAlbum({ ...albumBase, tipo: "EP", faixas: emDeluxe }, jogador) as any;
  expect(payload.faixas.map((f: any) => [f.disco, f.num])).toEqual([[1, 1], [1, 2], [1, 3]]);
});

test("trocar entre tipos multidisco mantém os discos marcados", () => {
  const f = [ined(1, { disco: 1 }), ined(2, { disco: 2 })];
  expect(aoTrocarTipoAlbum(f, "Edição Especial")).toBe(f);
  const payload = montarPayloadAlbum({ ...albumBase, tipo: "Deluxe", faixas: f }, jogador) as any;
  expect(payload.faixas.map((x: any) => [x.disco, x.num])).toEqual([[1, 1], [2, 1]]);
});

test("valida na mesma ordem e com as mesmas frases da tela de hoje", () => {
  // Gestao.tsx:1344-1380
  expect(validarNovoAlbum(albumBase)).toBeNull();
  expect(validarNovoAlbum({ ...albumBase, artista: "  ", titulo: "" })).toBe(
    "Selecione ou informe o Artista do Álbum.",
  );
  expect(validarNovoAlbum({ ...albumBase, titulo: " " })).toBe("Informe o Título do Álbum.");
  expect(validarNovoAlbum({ ...albumBase, retroativo: true, dataRetroativo: "" })).toBe(
    "Informe a data de lançamento do álbum retroativo.",
  );
  expect(validarNovoAlbum({ ...albumBase, faixas: [ined(1), ined(2, { titulo: " " })] })).toBe(
    "Informe o título da Faixa #2.",
  );
  expect(
    validarNovoAlbum({ ...albumBase, faixas: [ined(1, { inedita: false, titulo: "" })] }),
  ).toBe("Selecione a música existente da Faixa #1.");
  expect(
    validarNovoAlbum({ ...albumBase, faixas: [ined(1, { mediaUrl: " " })] }),
  ).toBe("Informe o link do áudio (Drive ou YouTube) ou envie um arquivo pra Faixa #1.");
  expect(
    validarNovoAlbum({
      ...albumBase,
      faixas: [ined(1, { mediaUrl: undefined, mediaFile: new File(["x"], "a.mp3") })],
    }),
  ).toBeNull();
  expect(
    validarNovoAlbum({
      ...albumBase,
      faixas: [ined(1), ined(2, { abrirTopico: true, tipoSingle: "SINGLE" })],
    }),
  ).toBe("Escolha o foco do lançamento da Faixa #2.");
  // faixa existente (não inédita) não exige áudio
  expect(validarNovoAlbum({ ...albumBase, faixas: [ined(1, { inedita: false, mediaUrl: undefined })] })).toBeNull();
  // a ordem dentro da faixa: título antes de áudio antes de foco
  expect(
    validarNovoAlbum({
      ...albumBase,
      faixas: [ined(1, { titulo: "", mediaUrl: "", abrirTopico: true, tipoSingle: "SINGLE" })],
    }),
  ).toBe("Informe o título da Faixa #1.");
});

test("validarSubstituir exige o álbum escolhido e usa 'nova faixa #N' nas frases", () => {
  // Gestao.tsx:1537-1560
  expect(validarSubstituir(substBase)).toBeNull();
  expect(validarSubstituir({ ...substBase, album: null })).toBe("Selecione qual álbum você quer substituir.");
  expect(validarSubstituir({ ...substBase, faixas: [ined(1, { titulo: "" })] })).toBe(
    "Informe o título da nova faixa #1.",
  );
  expect(validarSubstituir({ ...substBase, faixas: [ined(1, { inedita: false, titulo: "" })] })).toBe(
    "Selecione a música existente da nova faixa #1.",
  );
  expect(validarSubstituir({ ...substBase, faixas: [ined(1, { mediaUrl: "" })] })).toBe(
    "Informe o link do áudio (Drive ou YouTube) ou envie um arquivo pra nova faixa #1.",
  );
  expect(
    validarSubstituir({ ...substBase, faixas: [ined(1, { abrirTopico: true, tipoSingle: "SINGLE" })] }),
  ).toBe("Escolha o foco do lançamento da nova faixa #1.");
  // sem faixas novas é válido (só troca capa/encarte)
  expect(validarSubstituir({ ...substBase, faixas: [] })).toBeNull();
});

test("o payload do álbum leva num por disco, faixas na ordem e a data só quando retroativo", () => {
  // Gestao.tsx:1434-1463
  const f: FormularioAlbum = {
    ...albumBase,
    tipo: "Deluxe",
    faixas: [
      ined(1, { disco: 1, tipoSingle: "SINGLE", tipoMusica: "SOLO", participantes: ["A", "  ", "B"], letra: "l", abrirTopico: true }),
      ined(2, { disco: 2 }),
      ined(3, { disco: 1, inedita: false, mediaUrl: undefined }),
    ],
  };
  const p = montarPayloadAlbum(f, jogador) as any;
  expect(Object.keys(p)).toEqual([
    "tituloAlbum", "artistaAlbum", "tipoAlbum", "capaUrl", "encartesUrls", "nomeJogador", "jogadorId", "faixas",
  ]);
  expect(p).toMatchObject({
    tituloAlbum: "Folklore",
    artistaAlbum: "Taylor Swift",
    tipoAlbum: "Deluxe",
    capaUrl: "https://capa",
    encartesUrls: ["https://enc1"],
    nomeJogador: "Ana",
    jogadorId: "42",
  });
  expect(p.faixas.map((x: any) => [x.num, x.disco, x.titulo])).toEqual([
    [1, 1, "Faixa 1"],
    [1, 2, "Faixa 2"],
    [2, 1, "Faixa 3"],
  ]);
  expect(Object.keys(p.faixas[0])).toEqual([
    "num", "disco", "inedita", "titulo", "tipoSingle", "tipoMusica", "participantes", "mediaUrl", "letra", "abrirTopico",
  ]);
  expect(p.faixas[0].participantes).toEqual(["A", "B"]);
  expect(p.faixas[1].participantes).toEqual([]);
  expect("dataLancamento" in p).toBe(false);
  const retro = montarPayloadAlbum({ ...f, retroativo: true, dataRetroativo: "2019-05-01" }, jogador) as any;
  expect(retro.dataLancamento).toBe("2019-05-01");
  expect(montarPayloadAlbum({ ...f, retroativo: false, dataRetroativo: "2019-05-01" }, jogador)).not.toHaveProperty("dataLancamento");
});

test("o payload do álbum não depende do que sobrou nos campos de arquivo", () => {
  const p = montarPayloadAlbum(
    { ...albumBase, faixas: [ined(1, { mediaFile: new File(["x"], "a.mp3"), buscaQuery: "x", foco: "BR" })] },
    jogador,
  ) as any;
  expect(p.faixas[0]).not.toHaveProperty("mediaFile");
  expect(p.faixas[0]).not.toHaveProperty("foco");
  expect(p.faixas[0]).not.toHaveProperty("buscaQuery");
});

test("o payload do substituir leva o álbum escolhido e só as faixas novas", () => {
  // Gestao.tsx:1600-1640
  const p = montarPayloadSubstituir(
    {
      ...substBase,
      faixas: [ined(1, { disco: 2, tipoSingle: "SINGLE", participantes: [" ", "X"], letra: "l", abrirTopico: true, foco: "BR" })],
    },
    jogador,
  ) as any;
  expect(Object.keys(p)).toEqual([
    "albumTopicId", "novaCapaUrl", "novosEncartesUrls", "novasFaixas", "nomeJogador", "jogadorId",
  ]);
  expect(p).toMatchObject({
    albumTopicId: "T9",
    novaCapaUrl: "https://nova",
    novosEncartesUrls: ["https://enc1"],
    nomeJogador: "Ana",
    jogadorId: "42",
  });
  expect(p.novasFaixas).toHaveLength(1);
  // sem disco e sem reordenar: o backend grava sempre no disco 1 (Gestao.tsx:1648)
  expect(Object.keys(p.novasFaixas[0])).toEqual([
    "num", "inedita", "titulo", "tipoSingle", "tipoMusica", "participantes", "mediaUrl", "letra", "abrirTopico",
  ]);
  expect(p.novasFaixas[0].participantes).toEqual(["X"]);
});

test("nome do jogador vazio vira 'Jogador' como na tela de hoje", () => {
  expect((montarPayloadAlbum(albumBase, { nome: "", id: "" }) as any).nomeJogador).toBe("Jogador");
  expect((montarPayloadSubstituir(substBase, { nome: "", id: "" }) as any).nomeJogador).toBe("Jogador");
});

test("trocar o álbum escolhido mantém as faixas novas já preenchidas", () => {
  // REVIEW FOCUS 5 — o "Trocar" de hoje (Gestao.tsx:3143-3147) não mexe nas faixas novas
  const A = { topicId: "A", artist: "Art", title: "Um" };
  const B = { topicId: "B", artist: "Art", title: "Dois" };
  const antes: FormularioSubstituir = {
    ...substBase,
    album: A,
    faixas: [{ num: 1, titulo: "Nova", inedita: true, mediaUrl: "x", letra: "l", participantes: ["P"] }],
  };
  const depois = aoTrocarAlbum(antes, B);
  expect(depois.faixas).toEqual(antes.faixas); // ninguém perde o que digitou
  expect(depois.album).toBe(B); // o álbum do POST acompanha
  expect(depois.novaCapaUrl).toBe(antes.novaCapaUrl);
  expect(aoTrocarAlbum(antes, null).album).toBeNull(); // "Trocar" solta a escolha
  expect(aoTrocarAlbum(antes, null).faixas).toBe(antes.faixas);
});

test("0 faixas novas é válido e o payload do substituir manda num de 1 em 1 (não continua a contagem do álbum)", () => {
  expect(validarSubstituir({ ...substBase, faixas: [] })).toBeNull();
  const p = montarPayloadSubstituir({ ...substBase, faixas: ajustarQuantidade([], 2) .map((f) => ({ ...f, mediaUrl: "u" })) }, jogador) as any;
  expect(p.novasFaixas.map((x: any) => x.num)).toEqual([1, 2]);
});

test("rótulo da faixa nova soma as faixas que o álbum já tem; o num do POST continua 1, 2…", () => {
  const novas = ajustarQuantidade([], 2).map((f) => ({ ...f, mediaUrl: "u", titulo: "t" }));
  expect(novas.map((f) => rotuloNovaFaixa(f.num, 12))).toEqual(["Nova faixa #13", "Nova faixa #14"]);
  const p = montarPayloadSubstituir({ ...substBase, faixas: novas }, jogador) as any;
  expect(p.novasFaixas.map((x: any) => x.num)).toEqual([1, 2]); // rótulo é uma coisa, num é outra
});

test("contagem desconhecida: rótulo de hoje (#i) e sem a linha; zero de verdade: #1 e a linha diz 0", () => {
  expect(rotuloNovaFaixa(1, null)).toBe("Nova faixa #1");
  expect(rotuloNovaFaixa(3, null)).toBe("Nova faixa #3");
  expect(linhaFaixasHoje(null)).toBeNull();
  expect(rotuloNovaFaixa(1, 0)).toBe("Nova faixa #1");
  expect(linhaFaixasHoje(0)).toBe("0 faixas hoje");
  expect(linhaFaixasHoje(1)).toBe("1 faixa hoje");
  expect(linhaFaixasHoje(12)).toBe("12 faixas hoje");
});

test("num que MORDE: num álbum de 12 a validação chama a faixa de #13 e o POST, quando válido, manda num 1", () => {
  const vazia = ajustarQuantidade([], 1); // título vazio
  expect(validarSubstituir({ ...substBase, faixas: vazia }, 12)).toBe("Informe o título da nova faixa #13.");
  expect(validarSubstituir({ ...substBase, faixas: vazia }, null)).toBe("Informe o título da nova faixa #1."); // desconhecida: cai junto com o rótulo
  expect(validarSubstituir({ ...substBase, faixas: [{ num: 1, titulo: "", inedita: false }] }, 12)).toBe("Selecione a música existente da nova faixa #13.");
  expect(validarSubstituir({ ...substBase, faixas: [{ num: 2, titulo: "x", inedita: true }] }, 12)).toBe("Informe o link do áudio (Drive ou YouTube) ou envie um arquivo pra nova faixa #14.");
  expect(validarSubstituir({ ...substBase, faixas: [{ num: 1, titulo: "x", inedita: true, mediaUrl: "u", abrirTopico: true, tipoSingle: "SINGLE" }] }, 12)).toBe("Escolha o foco do lançamento da nova faixa #13.");
  const valida = vazia.map((f) => ({ ...f, titulo: "t", mediaUrl: "u" }));
  expect(validarSubstituir({ ...substBase, faixas: valida }, 12)).toBeNull();
  expect((montarPayloadSubstituir({ ...substBase, faixas: valida }, jogador) as any).novasFaixas[0].num).toBe(1);
  expect(rotuloNovaFaixa(valida[0].num, 12)).toBe("Nova faixa #13");
});
