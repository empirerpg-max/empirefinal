import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  CATEGORIAS_COM_PROGRAMA_EMPIRE_TV,
  ligarPrograma,
  ligarWrapped2026,
  mostrarWrapped2026,
  blocoWrapped2026Visivel,
  wrapped2026Expirado,
  CATEGORIAS_VIDEO,
  CATEGORIA_INICIAL,
  aoTrocarCategoria,
  escolherEndpoint,
  limiteMusicas,
  mensagemSucesso,
  montarPayload,
  montarResumo,
  subirArquivosVideo,
  validarNovoVideo,
  type EnviarVideo,
  type FormularioVideo,
} from "./novoVideo";
import { ERRO_ENVIO_PADRAO, type Enviador, type ExistingTrack } from "./novaMusica";
import { WRAPPED_2026_FIM_MS } from "./wrapped2026";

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
    wrapped: false,
    ...o,
  };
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

// ---- Wrapped 2026 (janela temporária, pedido do dono 23/12) --------------------------------
const ANTES = Date.parse("2026-12-24T10:00:00-03:00");
const DEPOIS = Date.parse("2026-12-28T21:00:00-03:00");

test("o bloco do Wrapped 2026 só aparece em Performance e só dentro da janela", () => {
  expect(mostrarWrapped2026("Performance", ANTES)).toBe(true);
  expect(mostrarWrapped2026("Performance", DEPOIS)).toBe(false);
  expect(mostrarWrapped2026("Music Video", ANTES)).toBe(false);
  expect(mostrarWrapped2026("Comercial", ANTES)).toBe(false);
});

test("sair de Performance desliga o Wrapped", () => {
  const r = aoTrocarCategoria("Live", { musicas: [], programa: false, dataPrograma: "", wrapped: true });
  expect(r.wrapped).toBe(false);
});

test("os dois interruptores são exclusivos", () => {
  const comPrograma = { musicas: [], programa: true, dataPrograma: "2026-12-27", wrapped: false };
  const r = ligarWrapped2026(comPrograma);
  expect([r.wrapped, r.programa, r.dataPrograma]).toEqual([true, false, ""]);
  expect(ligarPrograma({ musicas: [], programa: false, dataPrograma: "", wrapped: true }).wrapped).toBe(false);
});

test("com Wrapped marcado a música vinculada é opcional, como no programa da TV", () => {
  expect(validarNovoVideo(form({ categoria: "Performance", musicas: [], wrapped: true }))).toBeNull();
  expect(validarNovoVideo(form({ categoria: "Performance", musicas: [], wrapped: false }))).toBe(
    "Selecione pelo menos uma Música Vinculada.",
  );
});

test("endpoint e mensagem de sucesso do Wrapped", () => {
  expect(escolherEndpoint(false, true)).toBe("/api/gestao/video-wrapped-2026-pendente");
  expect(escolherEndpoint(true, true)).toBe("/api/gestao/video-wrapped-2026-pendente");
  expect(escolherEndpoint(true, false)).toBe("/api/gestao/video-empire-tv-pendente");
  expect(mensagemSucesso(false, "Performance", null, true)).toBe(
    "Vídeo guardado! Fica pendente até o Admin publicar no Wrapped 2026.",
  );
});

test("o resumo mostra o Wrapped e avisa que não publica agora", () => {
  const r = montarResumo(form({ categoria: "Performance", wrapped: true }));
  expect(r.itens).toContainEqual({ label: "Wrapped 2026", valor: "Sim — fica guardado até o Admin publicar" });
  expect(r.aviso).toContain("NÃO será publicado agora");
});

// --- Revisão de 23/12: o interruptor não pode ficar ligado e invisível ---

test("passado o prazo, quem já tinha marcado continua vendo o bloco (pra poder desmarcar)", () => {
  const depois = WRAPPED_2026_FIM_MS + 1;
  // Ninguém mais pode marcar...
  expect(mostrarWrapped2026("Performance", depois)).toBe(false);
  // ...mas quem marcou às 20:58 e só enviou às 21:02 precisa achar o botão pra
  // desligar, senão fica preso: o servidor recusa e não há como desmarcar.
  expect(blocoWrapped2026Visivel("Performance", true, depois)).toBe(true);
  expect(wrapped2026Expirado("Performance", true, depois)).toBe(true);
  // Quem não marcou não vê nada.
  expect(blocoWrapped2026Visivel("Performance", false, depois)).toBe(false);
});

test("dentro do prazo o bloco aparece normal, sem aviso de prazo vencido", () => {
  const antes = WRAPPED_2026_FIM_MS - 1000;
  expect(blocoWrapped2026Visivel("Performance", false, antes)).toBe(true);
  expect(wrapped2026Expirado("Performance", true, antes)).toBe(false);
  expect(blocoWrapped2026Visivel("Music Video", true, antes)).toBe(false);
});
