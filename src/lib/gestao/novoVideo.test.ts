import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  CATEGORIAS_COM_PROGRAMA_EMPIRE_TV,
  CATEGORIAS_VIDEO,
  aoTrocarCategoria,
  avisoVideo,
  endpointVideo,
  maxMusicas,
  montarPayloadVideo,
  montarResumoVideo,
  rotuloMusicasVinculadas,
  subirArquivosVideo,
  validarNovoVideo,
  type FormularioVideo,
  type MusicaVinculada,
} from "./novoVideo";
import { ERRO_ENVIO_PADRAO, type Enviador } from "./novaMusica";

const m = (n: number): MusicaVinculada => ({ id: String(n), artist: `Art${n}`, title: `Tit${n}` });

const base: FormularioVideo = {
  artista: "Taylor Swift",
  titulo: "Entrevista",
  categoria: "Video",
  dataAntiga: "",
  noPrograma: false,
  dataPrograma: "",
  musicas: [m(1)],
  descricao: "",
  participantes: [],
  capaUrl: "",
  mediaUrl: "",
};

test("as 13 categorias são as mesmas da tela de hoje, na mesma ordem", () => {
  // Gestao.tsx:218-241
  expect(CATEGORIAS_VIDEO).toEqual([
    "Music Video", "Comercial", "Live", "Video", "Dance Video", "Lyric Video", "Visualizer",
    "Behind the Scenes", "Performance", "Alternative Video", "Alternative Version", "Trailer", "Outro",
  ]);
  const fonte = readFileSync("src/components/EmpirePlay/Gestao.tsx", "utf8");
  // a lista da tela de hoje, lida do fonte (inteira e na ordem): `toContain` por item passaria mesmo
  // com categoria a mais, a menos ou fora de ordem, pois cada palavra aparece em outros pontos do arquivo
  const bloco = /const CATEGORIAS_VIDEO = \[([\s\S]*?)\];/.exec(fonte);
  expect(bloco).not.toBeNull();
  expect([...(bloco as RegExpExecArray)[1].matchAll(/"([^"]+)"/g)].map((x) => x[1])).toEqual(CATEGORIAS_VIDEO);
  expect(CATEGORIAS_COM_PROGRAMA_EMPIRE_TV).toEqual(["Music Video", "Comercial", "Performance"]);
  expect(fonte).toContain(`CATEGORIAS_COM_PROGRAMA_EMPIRE_TV = ["Music Video", "Comercial", "Performance"]`);
});

test("maxMusicas: 1 em Music Video, 3 nas outras", () => {
  // Gestao.tsx:675
  expect(maxMusicas("Music Video")).toBe(1);
  expect(maxMusicas("Live")).toBe(3);
});

test("valida na mesma ordem e com as mesmas frases da tela de hoje", () => {
  // Gestao.tsx:1183-1214
  expect(validarNovoVideo({ ...base, artista: " ", titulo: "" })).toBe("Selecione ou informe o Artista Responsável.");
  expect(validarNovoVideo({ ...base, titulo: " " })).toBe("Informe o Título do Vídeo.");
  expect(validarNovoVideo({ ...base, musicas: [] })).toBe("Selecione pelo menos uma Música Vinculada.");
  expect(validarNovoVideo({ ...base, categoria: "Music Video", musicas: [m(1), m(2)] })).toBe(
    "Music Video só pode ter uma única Música Vinculada.",
  );
  expect(validarNovoVideo({ ...base, materialAntigo: true, dataAntiga: "" })).toBe(
    "Informe a data real de lançamento do material antigo.",
  );
  expect(
    validarNovoVideo({ ...base, categoria: "Comercial", noPrograma: true, dataPrograma: "" }),
  ).toBe("Informe a data do programa da Empire TV.");
  expect(validarNovoVideo(base)).toBeNull();
  // música vem antes da data antiga, e data antiga antes do programa
  expect(validarNovoVideo({ ...base, musicas: [], materialAntigo: true })).toBe("Selecione pelo menos uma Música Vinculada.");
  expect(
    validarNovoVideo({ ...base, categoria: "Comercial", noPrograma: true, materialAntigo: true }),
  ).toBe("Informe a data real de lançamento do material antigo.");
  // Gestao.tsx:1207 — com a data preenchida, passa
  expect(validarNovoVideo({ ...base, materialAntigo: true, dataAntiga: "2020-01-02" })).toBeNull();
});

test("com o programa marcado, música vinculada deixa de ser obrigatória", () => {
  // Gestao.tsx:1196 — nem a falta de música nem o excesso em Music Video barram
  const f = { ...base, categoria: "Music Video", noPrograma: true, dataPrograma: "2026-12-20" };
  expect(validarNovoVideo({ ...f, musicas: [] })).toBeNull();
  expect(validarNovoVideo({ ...f, musicas: [m(1), m(2)] })).toBeNull();
});

// REVIEW FOCUS 2
test("trocar para Music Video com 3 músicas deixa só a primeira", () => {
  const f = { ...base, categoria: "Live", musicas: [m(1), m(2), m(3)] };
  const novo = { ...f, ...aoTrocarCategoria(f, "Music Video") };
  expect(novo.categoria).toBe("Music Video");
  expect(novo.musicas).toEqual([m(1)]);
  expect(validarNovoVideo(novo)).toBeNull();
  const dois = { ...f, musicas: [m(1), m(2)], ...aoTrocarCategoria({ ...f, musicas: [m(1), m(2)] }, "Music Video") };
  expect(dois.musicas).toEqual([m(1)]);
  // e o corpo que iria no POST carrega uma música só
  expect((montarPayloadVideo(novo, { nome: "J" }).musicasVinculadas as string[]).length).toBe(1);
});

test("trocar de categoria para outra com 3 músicas não corta nada", () => {
  const f = { ...base, categoria: "Live", musicas: [m(1), m(2), m(3)] };
  const novo = { ...f, ...aoTrocarCategoria(f, "Trailer") };
  expect(novo.musicas).toHaveLength(3);
});

// REVIEW FOCUS 3
test("trocar para uma categoria sem programa limpa a caixa e a data", () => {
  const f = { ...base, categoria: "Comercial", noPrograma: true, dataPrograma: "2026-12-20" };
  const novo = { ...f, ...aoTrocarCategoria(f, "Live") };
  expect(novo.noPrograma).toBe(false);
  expect(novo.dataPrograma).toBe("");
  expect(endpointVideo(novo)).toBe("/api/gestao/video");
  expect(montarPayloadVideo(novo, { nome: "J" })).not.toHaveProperty("dataPrograma");
});

test("trocar entre categorias que aceitam programa mantém a caixa e a data", () => {
  const f = { ...base, categoria: "Comercial", noPrograma: true, dataPrograma: "2026-12-20" };
  const novo = { ...f, ...aoTrocarCategoria(f, "Performance") };
  expect(novo.noPrograma).toBe(true);
  expect(novo.dataPrograma).toBe("2026-12-20");
});

test("o rótulo da música vinculada muda com categoria e programa", () => {
  // Gestao.tsx:2518-2525
  expect(rotuloMusicasVinculadas("Comercial", true)).toBe("(opcional — o Admin preenche antes de publicar, se faltar)");
  expect(rotuloMusicasVinculadas("Music Video", false)).toBe("(1 obrigatória)");
  expect(rotuloMusicasVinculadas("Live", false)).toBe("(1 a 3 obrigatórias)");
});

test("o resumo do duplo aviso traz os mesmos rótulos da tela de hoje", () => {
  // Gestao.tsx:1222-1240
  const r = montarResumoVideo({ ...base, participantes: ["Ed", " "], musicas: [m(1), m(2)] });
  expect(r.map((i) => i.label)).toEqual(["Artista Responsável", "Título", "Categoria", "Músicas Vinculadas", "Participantes"]);
  expect(r[3].valor).toBe("Art1 - Tit1, Art2 - Tit2");
  expect(r[4].valor).toBe("Ed");
  const vazio = montarResumoVideo({ ...base, musicas: [], noPrograma: true, categoria: "Comercial", dataPrograma: "2026-12-20" });
  expect(vazio.map((i) => i.label)).toEqual(["Artista Responsável", "Título", "Categoria", "Músicas Vinculadas", "Programa Empire TV"]);
  expect(vazio[3].valor).toBe("Nenhuma ainda — o Admin precisa escolher antes de publicar");
  expect(vazio[4].valor).toBe("20/12/2026");
});

test("o aviso é o do programa quando há programa, senão o do chart do YouTube", () => {
  // Gestao.tsx:1241-1246
  expect(avisoVideo({ ...base, categoria: "Comercial", noPrograma: true, dataPrograma: "2026-12-20" })).toBe(
    "Esse vídeo NÃO será publicado agora — fica pendente de aprovação até o Admin da Empire TV liberar o tópico, mantendo sua autoria.",
  );
  expect(avisoVideo({ ...base, categoria: "Live" })).toBe(
    'Categoria "Live" NÃO conta pontos no chart do YouTube — só a categoria "Music Video" dá esse impulso. Se a intenção é pontuar no YouTube, volte e troque a categoria.',
  );
  expect(avisoVideo({ ...base, categoria: "Music Video" })).toBeUndefined();
});

test("o payload leva as músicas como 'Artista - Título' e os participantes limpos", () => {
  // Gestao.tsx:1283-1296 — campo por campo
  const p = montarPayloadVideo(
    { ...base, categoria: "Live", musicas: [m(1), m(2)], descricao: "  oi  ", participantes: ["Ed", "", "  "],
      capaUrl: "c", mediaUrl: "v" },
    { nome: "Jogador X" },
  );
  expect(p).toEqual({
    tituloVideo: "Entrevista",
    artistaResponsavel: "Taylor Swift",
    categoriaVideo: "Live",
    musicasVinculadas: ["Art1 - Tit1", "Art2 - Tit2"],
    descricao: "oi",
    participantes: ["Ed"],
    capaUrl: "c",
    mediaUrl: "v",
    nomeJogador: "Jogador X",
  });
});

test("sem data antiga, 'dataLancamento' não vai no corpo; sem programa, 'dataPrograma' não vai", () => {
  const sem = montarPayloadVideo(base, { nome: "J" });
  expect(sem).not.toHaveProperty("dataLancamento");
  expect(sem).not.toHaveProperty("dataPrograma");
  const com = montarPayloadVideo(
    { ...base, categoria: "Comercial", materialAntigo: true, dataAntiga: "2020-01-02", noPrograma: true, dataPrograma: "2026-12-20" },
    { nome: "J" },
  );
  expect(com.dataLancamento).toBe("2020-01-02");
  expect(com.dataPrograma).toBe("2026-12-20");
  // o nome do jogador cai em "Jogador" como a tela de hoje (Gestao.tsx:1292)
  expect(montarPayloadVideo(base, { nome: "" }).nomeJogador).toBe("Jogador");
});

test("o endpoint é o de pendente só com o programa marcado", () => {
  // Gestao.tsx:1298
  expect(endpointVideo(base)).toBe("/api/gestao/video");
  expect(endpointVideo({ ...base, categoria: "Comercial", noPrograma: true, dataPrograma: "2026-12-20" })).toBe(
    "/api/gestao/video-empire-tv-pendente",
  );
});

// ---- subirArquivosVideo ----------------------------------------------------------------------
const CAPA = () => new File(["x"], "a.jpg", { type: "image/jpeg" });
const VIDEO = () => new File(["x"], "a.mp4", { type: "video/mp4" });
const arq = { capa: null, media: null, linkMedia: "", artista: "Fulano", titulo: "Clipe" };

function falsos(capaFalha: string | null | false = false, videoFalha: string | false = false) {
  const chamadas: string[] = [];
  const capas: { pasta: string; nome: string }[] = [];
  const enviarCapa: Enviador = async (_f, pasta, nome, aoAndar) => {
    chamadas.push("capa");
    capas.push({ pasta, nome });
    aoAndar({ pct: 50, gravando: false });
    if (capaFalha !== false) return { url: null, erro: capaFalha };
    return { url: "https://drive/capa", erro: null };
  };
  const enviarVideo = async (_f: File, nome: string, aoPct: (n: number) => void) => {
    chamadas.push("video");
    capas.push({ pasta: "(video)", nome });
    aoPct(0);
    aoPct(50);
    if (videoFalha !== false) throw new Error(videoFalha);
    aoPct(100);
    return "https://drive/video";
  };
  return { enviarCapa, enviarVideo, chamadas, capas };
}

test("subirArquivosVideo: capa e vídeo, na ordem e com os nomes da tela de hoje", async () => {
  // Gestao.tsx:1255-1276 — capa na pasta de capas (a tela de hoje troca "video" por "musica"), depois o vídeo
  const f = falsos();
  const andamentos: { rotulo: string; pct: number }[] = [];
  const r = await subirArquivosVideo({ ...arq, capa: CAPA(), media: VIDEO() }, f.enviarCapa, f.enviarVideo, (a) =>
    andamentos.push({ rotulo: a.rotulo, pct: a.pct }),
  );
  expect(r).toEqual({ capaUrl: "https://drive/capa", mediaUrl: "https://drive/video", videoEnviadoAgora: "https://drive/video" });
  expect(f.chamadas).toEqual(["capa", "video"]);
  expect(f.capas[0].pasta).toBe("musica");
  expect(f.capas[0].nome).toMatch(/^CAPA_VIDEO_Fulano_Clipe_\d+\.jpg$/);
  expect(f.capas[1].nome).toMatch(/^VIDEO_Fulano_Clipe_\d+$/);
  // uma barra só, com 2 etapas (capa = 0–50%, vídeo = 50–100%): os valores exatos, na ordem
  // (capa a 50% → 25; vídeo a 0/50/100% → 50/75/100)
  expect(andamentos).toEqual([
    { rotulo: "Enviando a capa", pct: 25 },
    { rotulo: "Enviando o vídeo", pct: 50 },
    { rotulo: "Enviando o vídeo", pct: 75 },
    { rotulo: "Enviando o vídeo", pct: 100 },
  ]);
});

test("subirArquivosVideo: capa falha → erro e o vídeo NÃO é enviado", async () => {
  const f = falsos("sem espaço");
  const r = await subirArquivosVideo({ ...arq, capa: CAPA(), media: VIDEO() }, f.enviarCapa, f.enviarVideo);
  expect(r).toEqual({ erro: "sem espaço" });
  expect(f.chamadas).toEqual(["capa"]);
  const padrao = await subirArquivosVideo({ ...arq, capa: CAPA(), media: VIDEO() }, falsos(null).enviarCapa, f.enviarVideo);
  expect(padrao).toEqual({ erro: ERRO_ENVIO_PADRAO });
});

test("subirArquivosVideo: vídeo falha → erro, e nada fica para trás", async () => {
  const f = falsos(false, "A conexão caiu");
  const r = await subirArquivosVideo({ ...arq, capa: CAPA(), media: VIDEO() }, f.enviarCapa, f.enviarVideo);
  expect(r).toEqual({ erro: "A conexão caiu" });
  // estrito: nenhuma chave extra, nem com valor undefined (toEqual ignora undefined) — a capa já
  // enviada não vaza no resultado de erro
  expect(r).toStrictEqual({ erro: "A conexão caiu" });
  expect(f.chamadas).toEqual(["capa", "video"]);
});

test("subirArquivosVideo: só o link colado vira mediaUrl, sem enviar nada", async () => {
  const f = falsos();
  const r = await subirArquivosVideo({ ...arq, linkMedia: "  https://youtu.be/x  " }, f.enviarCapa, f.enviarVideo);
  expect(r).toEqual({ capaUrl: "", mediaUrl: "https://youtu.be/x", videoEnviadoAgora: null });
  expect(f.chamadas).toHaveLength(0);
});

test("subirArquivosVideo: arquivo de vídeo vence o link colado", async () => {
  const f = falsos();
  const r = await subirArquivosVideo({ ...arq, media: VIDEO(), linkMedia: "https://youtu.be/x" }, f.enviarCapa, f.enviarVideo);
  expect(r).toEqual({ capaUrl: "", mediaUrl: "https://drive/video", videoEnviadoAgora: "https://drive/video" });
});
