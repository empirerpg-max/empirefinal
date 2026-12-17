import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  CATEGORIAS_COM_PROGRAMA_EMPIRE_TV,
  CATEGORIAS_VIDEO,
  CATEGORIA_INICIAL,
  aoTrocarCategoria,
  escolherEndpoint,
  limiteMusicas,
  mensagemSucesso,
  montarPayload,
  montarResumo,
  validarNovoVideo,
  type FormularioVideo,
} from "./novoVideo";
import { type ExistingTrack } from "./novaMusica";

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
