import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  CATEGORIAS_COM_PROGRAMA_EMPIRE_TV,
  CATEGORIAS_VIDEO,
  CATEGORIA_INICIAL,
  CATEGORIA_PERFORMANCE_FOTOS,
  MAX_FOTOS,
  MIN_FOTOS,
  MIN_PARAGRAFOS,
  aoTrocarCategoria,
  contarParagrafos,
  escolherEndpoint,
  limiteMusicas,
  mensagemSucesso,
  montarPayload,
  montarResumo,
  subirArquivosVideo,
  subirFotosPerformance,
  validarNovoVideo,
  type EnviarVideo,
  type FormularioVideo,
} from "./novoVideo";
import { ERRO_ENVIO_PADRAO, type Enviador, type ExistingTrack } from "./novaMusica";

const musica = (n: number): ExistingTrack => ({ id: String(n), title: `Faixa ${n}`, artist: "Ana" });

function form(o: Partial<FormularioVideo> = {}): FormularioVideo {
  return {
    artista: "Ana",
    titulo: "Clipe X",
    categoria: "Video",
    musicas: [musica(1)],
    descricao: "",
    participantes: [],
    capaUrl: "",
    mediaUrl: "",
    materialAntigo: false,
    dataAntiga: "",
    programa: false,
    dataPrograma: "",
    performanceEmFotos: false,
    fotos: [],
    ...o,
  };
}

/** Formulário de performance em fotos já válido; cada teste estraga só o campo que está provando. */
function formFotos(o: Partial<FormularioVideo> = {}): FormularioVideo {
  return form({
    performanceEmFotos: true,
    categoria: CATEGORIA_PERFORMANCE_FOTOS,
    fotos: ["u1", "u2", "u3"],
    descricao: "1\n2\n3\n4\n5",
    ...o,
  });
}

const ORDEM = [
  "Music Video", "Comercial", "Live", "Video", "Dance Video", "Lyric Video", "Visualizer",
  "Behind the Scenes", "Performance", "Alternative Video", "Alternative Version", "Trailer", "Outro",
];

test("as 13 categorias, na ordem, e a inicial é Video (não Music Video)", () => {
  expect([...CATEGORIAS_VIDEO]).toEqual(ORDEM);
  expect(CATEGORIA_INICIAL).toBe("Video");
  expect([...CATEGORIAS_COM_PROGRAMA_EMPIRE_TV]).toEqual(["Music Video", "Comercial", "Performance"]);
});

test("categorias e programa são os mesmos da tela de hoje (Gestao.tsx)", () => {
  const fonte = readFileSync("src/components/EmpirePlay/Gestao.tsx", "utf8");
  const bloco = fonte.match(/const CATEGORIAS_VIDEO = \[([\s\S]*?)\];/)?.[1] ?? "";
  expect([...bloco.matchAll(/"([^"]+)"/g)].map((m) => m[1])).toEqual([...CATEGORIAS_VIDEO]);
  const prog = fonte.match(/const CATEGORIAS_COM_PROGRAMA_EMPIRE_TV = \[([^\]]*)\]/)?.[1] ?? "";
  expect([...prog.matchAll(/"([^"]+)"/g)].map((m) => m[1])).toEqual([...CATEGORIAS_COM_PROGRAMA_EMPIRE_TV]);
  expect(fonte).toContain('useState<string>("Video")');
});

test("limite de músicas: 1 em Music Video, 3 nas outras", () => {
  expect(limiteMusicas("Music Video")).toBe(1);
  for (const c of ORDEM.filter((c) => c !== "Music Video")) expect(limiteMusicas(c)).toBe(3);
});

test("aoTrocarCategoria: Music Video corta a lista para a primeira", () => {
  const r = aoTrocarCategoria("Music Video", { musicas: [musica(1), musica(2), musica(3)], programa: false, dataPrograma: "" });
  expect(r.musicas.map((m) => m.id)).toEqual(["1"]);
});

test("aoTrocarCategoria: categoria sem programa desliga o interruptor e limpa a data", () => {
  const r = aoTrocarCategoria("Live", { musicas: [musica(1)], programa: true, dataPrograma: "2026-12-20" });
  expect(r.programa).toBe(false);
  expect(r.dataPrograma).toBe("");
});

test("aoTrocarCategoria: Comercial com o interruptor ligado mantém tudo", () => {
  const r = aoTrocarCategoria("Comercial", { musicas: [musica(1), musica(2)], programa: true, dataPrograma: "2026-12-20" });
  expect(r.programa).toBe(true);
  expect(r.dataPrograma).toBe("2026-12-20");
  expect(r.musicas).toHaveLength(2);
});

test("aoTrocarCategoria: Music Video com programa corta a lista e mantém o interruptor", () => {
  const r = aoTrocarCategoria("Music Video", { musicas: [musica(1), musica(2)], programa: true, dataPrograma: "2026-12-20" });
  expect(r.musicas).toHaveLength(1);
  expect(r.programa).toBe(true);
});

test("validarNovoVideo: mensagens e ordem da tela de hoje", () => {
  expect(validarNovoVideo(form({ artista: " " }))).toBe("Selecione ou informe o Artista Responsável.");
  expect(validarNovoVideo(form({ titulo: " " }))).toBe("Informe o Título do Vídeo.");
  expect(validarNovoVideo(form({ musicas: [] }))).toBe("Selecione pelo menos uma Música Vinculada.");
  expect(validarNovoVideo(form({ categoria: "Music Video", musicas: [musica(1), musica(2)] }))).toBe(
    "Music Video só pode ter uma única Música Vinculada.",
  );
  expect(validarNovoVideo(form({ materialAntigo: true }))).toBe("Informe a data real de lançamento do material antigo.");
  expect(validarNovoVideo(form({ categoria: "Comercial", programa: true }))).toBe("Informe a data do programa da Empire TV.");
  expect(validarNovoVideo(form())).toBeNull();
});

test("validarNovoVideo: com o interruptor marcado NENHUMA trava de música vale", () => {
  // As duas travas moram dentro do mesmo `if (!lancarNoProgramaEmpireTv)` na tela de hoje.
  const base = { programa: true, dataPrograma: "2026-12-20" };
  expect(validarNovoVideo(form({ ...base, categoria: "Music Video", musicas: [musica(1), musica(2)] }))).toBeNull();
  expect(validarNovoVideo(form({ ...base, categoria: "Comercial", musicas: [] }))).toBeNull();
});

test("montarResumo: itens na ordem de hoje, sem participantes nem programa quando não há", () => {
  const r = montarResumo(form({ musicas: [musica(1), musica(2)] }));
  expect(r.itens).toEqual([
    { label: "Artista Responsável", valor: "Ana" },
    { label: "Título", valor: "Clipe X" },
    { label: "Categoria", valor: "Video" },
    { label: "Músicas Vinculadas", valor: "Ana - Faixa 1, Ana - Faixa 2" },
  ]);
});

test("montarResumo: participantes e programa aparecem quando existem; músicas vazias têm texto próprio", () => {
  const r = montarResumo(
    form({ categoria: "Comercial", musicas: [], participantes: [" Bia ", "", "Caio"], programa: true, dataPrograma: "2026-12-20" }),
  );
  expect(r.itens).toEqual([
    { label: "Artista Responsável", valor: "Ana" },
    { label: "Título", valor: "Clipe X" },
    { label: "Categoria", valor: "Comercial" },
    { label: "Músicas Vinculadas", valor: "Nenhuma ainda — o Admin precisa escolher antes de publicar" },
    { label: "Participantes", valor: " Bia , Caio" },
    { label: "Programa Empire TV", valor: "20/12/2026" },
  ]);
});

test("montarResumo: os dois avisos, e nenhum em Music Video sem programa", () => {
  expect(montarResumo(form({ categoria: "Comercial", programa: true, dataPrograma: "2026-12-20" })).aviso).toBe(
    "Esse vídeo NÃO será publicado agora — fica pendente de aprovação até o Admin da Empire TV liberar o tópico, mantendo sua autoria.",
  );
  expect(montarResumo(form({ categoria: "Live" })).aviso).toBe(
    'Categoria "Live" NÃO conta pontos no chart do YouTube — só a categoria "Music Video" dá esse impulso. Se a intenção é pontuar no YouTube, volte e troque a categoria.',
  );
  expect(montarResumo(form({ categoria: "Music Video" })).aviso).toBeUndefined();
});

test("montarPayload: campos exatos da tela de hoje, sem jogadorId", () => {
  const p = montarPayload(
    form({
      categoria: "Live",
      musicas: [musica(1), musica(2)],
      descricao: "  texto  ",
      participantes: ["Bia", " ", "Caio"],
      capaUrl: "capa",
      mediaUrl: "midia",
    }),
    { playerName: "Zé" },
  );
  expect(p).toEqual({
    tituloVideo: "Clipe X",
    artistaResponsavel: "Ana",
    categoriaVideo: "Live",
    musicasVinculadas: ["Ana - Faixa 1", "Ana - Faixa 2"],
    descricao: "texto",
    participantes: ["Bia", "Caio"],
    capaUrl: "capa",
    mediaUrl: "midia",
    nomeJogador: "Zé",
  });
  expect("jogadorId" in p).toBe(false);
});

test("montarPayload: dataLancamento só com material antigo, dataPrograma só com o interruptor", () => {
  const p = montarPayload(
    form({ categoria: "Comercial", materialAntigo: true, dataAntiga: "2020-01-02", programa: true, dataPrograma: "2026-12-20" }),
    { playerName: "Zé" },
  );
  expect(p.dataLancamento).toBe("2020-01-02");
  expect(p.dataPrograma).toBe("2026-12-20");
  const q = montarPayload(form({ dataAntiga: "2020-01-02", dataPrograma: "2026-12-20" }), { playerName: "Zé" });
  expect("dataLancamento" in q).toBe(false);
  expect("dataPrograma" in q).toBe(false);
});

test("montarPayload: nomeJogador encadeia playerName, nome do Telegram e 'Jogador'", () => {
  expect(montarPayload(form(), { playerName: "", nomeTelegram: "Tg" }).nomeJogador).toBe("Tg");
  expect(montarPayload(form(), {}).nomeJogador).toBe("Jogador");
});

// DE PROPÓSITO: o título do vídeo vai CRU ao servidor. A música passa por stripArtistPrefix, o
// vídeo NÃO (Gestao.tsx hoje manda `tituloVideo` sem limpar). Está registrado como pendência
// na seção 7 do desenho; só muda se o dono pedir. Não "conserte" este teste.
test("o título do vídeo vai cru, sem tirar o prefixo do artista", () => {
  const f = form({ artista: "Ana", titulo: "Ana - Clipe X" });
  expect(montarPayload(f, {}).tituloVideo).toBe("Ana - Clipe X");
  expect(montarResumo(f).itens[1].valor).toBe("Ana - Clipe X");
});

test("escolherEndpoint: os dois caminhos", () => {
  expect(escolherEndpoint(true)).toBe("/api/gestao/video-empire-tv-pendente");
  expect(escolherEndpoint(false)).toBe("/api/gestao/video");
});

test("mensagemSucesso: as três variantes, com o warning do servidor junto", () => {
  expect(mensagemSucesso(true, "Live")).toBe("Vídeo enviado! Fica pendente até o Admin da Empire TV liberar o tópico.");
  expect(mensagemSucesso(false, "Music Video")).toBe("Music Video publicado com sucesso!");
  expect(mensagemSucesso(false, "Live")).toBe("Vídeo publicado com sucesso!");
  expect(mensagemSucesso(false, "Live", "cuidado")).toBe("Vídeo publicado com sucesso! ⚠️ cuidado");
});

// ---- Tarefa 2: envio ------------------------------------------------------------------------
const arq = (n: string) => new File(["x"], n);

function enviadores(opts: { capaErro?: string | null; videoErro?: boolean } = {}) {
  const chamadas: { pasta: string; nome: string }[] = [];
  const videos: { nome: string }[] = [];
  const enviar: Enviador = async (_f, pasta, nome, aoAndar) => {
    chamadas.push({ pasta, nome });
    aoAndar({ pct: 100, gravando: false });
    if (opts.capaErro !== undefined) return { url: null, erro: opts.capaErro };
    return { url: "https://capa", erro: null };
  };
  const enviarVideo: EnviarVideo = async (_f, nome, aoPct) => {
    videos.push({ nome });
    aoPct(100);
    if (opts.videoErro) throw new Error("O Google recusou o envio (HTTP 500).");
    return "https://video";
  };
  return { enviar, enviarVideo, chamadas, videos };
}

const base = { capa: null, media: null, linkMedia: "", artista: "Ana", titulo: "Clipe X" };

test("capa vai para a pasta video com CAPA_VIDEO_…jpg; vídeo por uploadVideoDireto com VIDEO_…", async () => {
  const e = enviadores();
  const r = await subirArquivosVideo({ ...base, capa: arq("c.png"), media: arq("v.mp4") }, e.enviar, e.enviarVideo);
  expect(r).toEqual({ capaUrl: "https://capa", mediaUrl: "https://video", videoEnviadoAgora: "https://video" });
  expect(e.chamadas[0].pasta).toBe("video");
  expect(e.chamadas[0].nome).toMatch(/^CAPA_VIDEO_Ana_Clipe X_\d+\.jpg$/);
  expect(e.videos[0].nome).toMatch(/^VIDEO_Ana_Clipe X_\d+$/);
});

test("só link colado: nenhum upload, mediaUrl é o link, videoEnviadoAgora é null", async () => {
  const e = enviadores();
  const r = await subirArquivosVideo({ ...base, linkMedia: "  https://youtu.be/x " }, e.enviar, e.enviarVideo);
  expect(r).toEqual({ capaUrl: "", mediaUrl: "https://youtu.be/x", videoEnviadoAgora: null });
  expect(e.chamadas).toHaveLength(0);
  expect(e.videos).toHaveLength(0);
});

test("arquivo de vídeo vence o link colado", async () => {
  const e = enviadores();
  const r = await subirArquivosVideo({ ...base, media: arq("v.mp4"), linkMedia: "https://youtu.be/x" }, e.enviar, e.enviarVideo);
  expect("erro" in r).toBe(false);
  if (!("erro" in r)) expect(r.mediaUrl).toBe("https://video");
});

test("capa falha: erro e o vídeo NÃO é enviado", async () => {
  const e = enviadores({ capaErro: "sem espaço" });
  const r = await subirArquivosVideo({ ...base, capa: arq("c.png"), media: arq("v.mp4") }, e.enviar, e.enviarVideo);
  expect(r).toEqual({ erro: "sem espaço" });
  expect(e.videos).toHaveLength(0);
});

test("erro de capa sem mensagem usa o texto padrão", async () => {
  const e = enviadores({ capaErro: null });
  expect(await subirArquivosVideo({ ...base, capa: arq("c.png") }, e.enviar, e.enviarVideo)).toEqual({ erro: ERRO_ENVIO_PADRAO });
});

test("vídeo falha: erro com a mensagem, e videoEnviadoAgora volta null", async () => {
  const e = enviadores({ videoErro: true });
  const r = await subirArquivosVideo({ ...base, capa: arq("c.png"), media: arq("v.mp4") }, e.enviar, e.enviarVideo);
  expect(r).toEqual({ erro: "O Google recusou o envio (HTTP 500).", videoEnviadoAgora: null });
});

test("vídeo falha sem mensagem usa o texto padrão", async () => {
  const enviarVideo: EnviarVideo = async () => {
    throw new Error("");
  };
  const r = await subirArquivosVideo({ ...base, media: arq("v.mp4") }, enviadores().enviar, enviarVideo);
  expect(r).toEqual({ erro: ERRO_ENVIO_PADRAO, videoEnviadoAgora: null });
});

test("a barra vai até 50% na capa e nunca diminui", async () => {
  const e = enviadores();
  const vistos: number[] = [];
  const enviar: Enviador = async (f, p, n, aoAndar) => {
    aoAndar({ pct: 50, gravando: false });
    aoAndar({ pct: 100, gravando: true });
    return e.enviar(f, p, n, aoAndar);
  };
  const enviarVideo: EnviarVideo = async (_f, _n, aoPct) => {
    aoPct(0);
    aoPct(60);
    aoPct(30); // regrediu: a barra não pode acompanhar
    aoPct(100);
    return "https://video";
  };
  await subirArquivosVideo({ ...base, capa: arq("c.png"), media: arq("v.mp4") }, enviar, enviarVideo, (a) => vistos.push(a.pct));
  expect(Math.max(...vistos.slice(0, 3))).toBe(50);
  for (let i = 1; i < vistos.length; i++) expect(vistos[i]).toBeGreaterThanOrEqual(vistos[i - 1]);
  expect(vistos.at(-1)).toBe(100);
});

// ---- Performance em fotos (23/12: caixinha nova, 3 a 10 fotos e texto de 5 parágrafos) -----

test("as constantes da performance em fotos são as do desenho", () => {
  expect(CATEGORIA_PERFORMANCE_FOTOS).toBe("Performance em fotos");
  expect([MIN_FOTOS, MAX_FOTOS, MIN_PARAGRAFOS]).toEqual([3, 10, 5]);
});

test("a categoria nova fica FORA da lista de categorias e fora do programa da TV", () => {
  // A caixinha é que define a categoria; ela não pode aparecer no seletor nem na Empire TV.
  expect([...CATEGORIAS_VIDEO]).not.toContain(CATEGORIA_PERFORMANCE_FOTOS);
  expect([...CATEGORIAS_COM_PROGRAMA_EMPIRE_TV]).not.toContain(CATEGORIA_PERFORMANCE_FOTOS);
});

test("contarParagrafos ignora linha vazia e linha só de espaço", () => {
  expect(contarParagrafos("a\n\nb\n   \nc")).toBe(3);
  expect(contarParagrafos("\n\n\n\n\n")).toBe(0);
  expect(contarParagrafos("")).toBe(0);
});

test("performance em fotos exige 3 fotos", () => {
  expect(validarNovoVideo(formFotos({ fotos: ["a", "b"] }))).toBe("Envie pelo menos 3 fotos da performance.");
});

test("performance em fotos não aceita mais de 10 fotos", () => {
  expect(validarNovoVideo(formFotos({ fotos: Array(11).fill("a") }))).toBe("No máximo 10 fotos por performance.");
});

test("performance em fotos exige 5 parágrafos — 5 linhas vazias não valem", () => {
  expect(validarNovoVideo(formFotos({ descricao: "um\n\n \n\n" }))).toBe(
    "O texto da performance precisa de pelo menos 5 parágrafos.",
  );
});

test("performance em fotos não exige arquivo de vídeo", () => {
  expect(validarNovoVideo(formFotos({ mediaUrl: "" }))).toBeNull();
});

test("performance em fotos continua exigindo música vinculada", () => {
  expect(validarNovoVideo(formFotos({ musicas: [] }))).toBe("Selecione pelo menos uma Música Vinculada.");
});

test("vídeo comum não ganhou trava nenhuma", () => {
  expect(validarNovoVideo(form())).toBeNull();
  expect(validarNovoVideo(form({ descricao: "" }))).toBeNull();
  expect(validarNovoVideo(form({ fotos: [] }))).toBeNull();
});

test("montarPayload leva as fotos e a descrição", () => {
  const p = montarPayload(formFotos(), { playerName: "Ana" });
  expect(p.fotos).toEqual(["u1", "u2", "u3"]);
  expect(p.descricao).toBe("1\n2\n3\n4\n5");
  expect(p.categoriaVideo).toBe("Performance em fotos");
});

test("montarPayload de vídeo comum não manda fotos", () => {
  expect(montarPayload(form(), { playerName: "Ana" }).fotos).toBeUndefined();
});

test("resumo mostra quantas fotos e quantos parágrafos", () => {
  const r = montarResumo(formFotos());
  expect(r.itens).toContainEqual({ label: "Fotos", valor: "3" });
  expect(r.itens).toContainEqual({ label: "Texto", valor: "5 parágrafos" });
});

test("marcar performance em fotos desliga o programa da Empire TV", () => {
  expect(
    aoTrocarCategoria(CATEGORIA_PERFORMANCE_FOTOS, { musicas: [musica(1)], programa: true, dataPrograma: "2026-12-31" }),
  ).toEqual({ musicas: [musica(1)], programa: false, dataPrograma: "" });
});

// ---- Envio das fotos da performance --------------------------------------------------------

/** Enviador falso: devolve `https://arquivo-<n>` por chamada e pode falhar numa delas. */
function enviadorFotos(opts: { falhaNaChamada?: number } = {}) {
  const chamadas: { pasta: string; nome: string }[] = [];
  const enviar: Enviador = async (_f, pasta, nome, aoAndar) => {
    const n = chamadas.length;
    chamadas.push({ pasta, nome });
    aoAndar({ pct: 50, gravando: false });
    aoAndar({ pct: 100, gravando: false });
    if (opts.falhaNaChamada === n) return { url: null, erro: "O Google recusou o envio (HTTP 500)." };
    return { url: `https://arquivo-${n}`, erro: null };
  };
  return { enviar, chamadas };
}

test("sobe capa e fotos na ordem, com uma barra só", async () => {
  const e = enviadorFotos();
  const vistos: number[] = [];
  const r = await subirFotosPerformance(
    { fotos: [arq("1.jpg"), arq("2.jpg"), arq("3.jpg")], capa: arq("c.jpg"), artista: "Ana", titulo: "Show X" },
    e.enviar,
    (a) => vistos.push(a.pct),
  );
  expect(r).toEqual({
    capaUrl: "https://arquivo-0",
    fotosUrls: ["https://arquivo-1", "https://arquivo-2", "https://arquivo-3"],
  });
  expect(e.chamadas.map((c) => c.pasta)).toEqual(["video", "video", "video", "video"]);
  expect(e.chamadas[0].nome).toMatch(/^CAPA_VIDEO_Ana_Show X_\d+\.jpg$/);
  expect(e.chamadas[1].nome).toMatch(/^FOTO_PERF_Ana_Show X_1_\d+\.jpg$/);
  expect(e.chamadas[3].nome).toMatch(/^FOTO_PERF_Ana_Show X_3_\d+\.jpg$/);
  for (let i = 1; i < vistos.length; i++) expect(vistos[i]).toBeGreaterThanOrEqual(vistos[i - 1]);
  expect(vistos.at(-1)).toBe(100);
});

test("sem capa própria, capaUrl fica vazio (quem põe a primeira foto no lugar é o servidor)", async () => {
  const e = enviadorFotos();
  const r = await subirFotosPerformance(
    { fotos: [arq("1.jpg"), arq("2.jpg"), arq("3.jpg")], capa: null, artista: "Ana", titulo: "X" },
    e.enviar,
  );
  expect(r).toEqual({ capaUrl: "", fotosUrls: ["https://arquivo-0", "https://arquivo-1", "https://arquivo-2"] });
});

test("foto que falha no meio aborta e devolve as que já subiram", async () => {
  const e = enviadorFotos({ falhaNaChamada: 1 });
  const r = await subirFotosPerformance(
    { fotos: [arq("1.jpg"), arq("2.jpg"), arq("3.jpg")], capa: null, artista: "Ana", titulo: "X" },
    e.enviar,
  );
  expect("erro" in r ? r.erro : null).toBe("O Google recusou o envio (HTTP 500).");
  expect("erro" in r ? r.enviadasAgora : null).toEqual(["https://arquivo-0"]);
  expect(e.chamadas).toHaveLength(2); // não tentou a terceira
});

test("capa que falha não envia foto nenhuma", async () => {
  const e = enviadorFotos({ falhaNaChamada: 0 });
  const r = await subirFotosPerformance(
    { fotos: [arq("1.jpg"), arq("2.jpg"), arq("3.jpg")], capa: arq("c.jpg"), artista: "Ana", titulo: "X" },
    e.enviar,
  );
  expect("erro" in r ? r.enviadasAgora : null).toEqual([]);
  expect(e.chamadas).toHaveLength(1);
});

test("capa que subiu também entra no descarte quando uma foto falha depois", async () => {
  const e = enviadorFotos({ falhaNaChamada: 2 });
  const r = await subirFotosPerformance(
    { fotos: [arq("1.jpg"), arq("2.jpg"), arq("3.jpg")], capa: arq("c.jpg"), artista: "Ana", titulo: "X" },
    e.enviar,
  );
  // Tudo que subiu NESTA tentativa é lixo: a capa também.
  expect("erro" in r ? r.enviadasAgora : null).toEqual(["https://arquivo-0", "https://arquivo-1"]);
});
