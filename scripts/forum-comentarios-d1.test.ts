import { test, expect, beforeEach, mock } from "bun:test";
// Comparador do tópico do Fórum (fase D, Task 3): o caminho de leitura dos
// comentários (`/api/forum/comments`) depois da correção tem de devolver
// EXATAMENTE o mesmo JSON de antes — campo a campo e na mesma ordem.
//
// O que a correção mudou (achado A2 do inventário):
//   1. as 3 abas de comentários são lidas em `A:G` em vez da aba inteira;
//   2. a aba `Usuários` não é mais lida a cada tópico aberto (vira mapa
//      id -> foto em cache de 10 min, invalidado por quem troca a foto).
//
// `caminhoAntigo` abaixo é o código de ANTES, copiado: é a referência da
// comparação. Se alguém passar a usar uma coluna depois de G, o antigo (que lê
// a aba inteira) devolve o valor e o novo devolve "" — o teste reprova.
//
// Uso: scripts/rodar-testes-isolados.sh scripts/forum-comentarios-d1.test.ts
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
mock.module(R + "services/logSistemaService.ts", () => ({
  registrarLogSistema: async () => {},
  traduzirErroEscrita: () => ({ causaProvavel: "", comoResolver: "" }),
}));

const G = await import(R + "services/googleSheetsService.ts");
const { getCommentsController, invalidarCacheComentariosForum } = await import(
  R + "controllers/forumController.ts"
);
const { invalidarFotos } = await import(R + "services/fotoPerfilPorId.ts");

// ---------------------------------------------------------------- abas falsas
// Linhas COMPRIDAS de propósito (vão até K): as colunas depois de G existem na
// planilha de verdade (reações, nota, marca de "sem avaliação") e o caminho novo
// não as lê. Se um dia alguém precisar de uma delas, a comparação reprova.
const CAB = ["ID do tópico", "ID do jogador", "Jogador", "Comentário", "D", "E", "Pai", "Reações", "Nota", "Sem avaliação", "K"];
const MUSICAS = [
  CAB,
  // A: tópico, B: jogador, C: nome, D: comentário, E: reações(antigo), F: data, G: replyTo
  ["Musica_1", "111", "Ana", "gostei muito", "👍", "01/12/2026 10:00:00", "", "👍:111", "9", "", "lixo"],
  ["Musica_1", "222", "Bia", "respondendo a Ana", "", "01/12/2026 11:00:00", "musica_1", "", "", "SEM_AVALIACAO", "lixo"],
  ["musica_2", "333", "Caio", "sem nota nenhuma", "", "02/12/2026 09:00:00", "", "", "", "SEM_AVALIACAO", ""],
  // jogador sem foto cadastrada
  ["Musica_1", "999", "Zé", "sem foto", "", "03/12/2026 09:00:00", "", "", "", "", ""],
  // marca "Sim" na coluna H (COLUNA_SEM_AVALIACAO): este comentário NÃO conta
  // como "você comentou" na lista do Fórum. É o que obriga aquela rota a ler
  // até H — se estreitar demais, o comparador reprova.
  ["musica_3", "555", "Dudu", "só a nota, sem texto", "", "03/12/2026 10:00:00", "", "Sim", "", "", ""],
];
const MV = [
  CAB,
  // nas abas MV/Álbuns a data fica em E
  ["Video_1", "111", "Ana", "clipe bom", "04/12/2026 10:00:00", "", "", "", "", "", ""],
  ["Video_1", "222", "Bia", "resposta no clipe", "04/12/2026 10:30:00", "", "video_1", "", "", "", ""],
];
const ALBUNS = [
  CAB,
  ["Album_1", "333", "Caio", "álbum do ano", "05/12/2026 10:00:00", "", "", "", "", "", ""],
];
const USUARIOS = [
  ["id", "nome", "foto_do_perfil"],
  ["111", "Ana", "https://foto/ana.jpg"],
  // id com espaço na ponta: os dois caminhos usam normalizeText no id do mapa
  // e o id CRU do comentário na busca — o comportamento tem de ser o mesmo.
  [" 222 ", "Bia", "https://foto/bia.jpg"],
  ["333", "Caio", "https://foto/caio.jpg"],
  // sem foto: não entra no mapa
  ["444", "Dani", ""],
];

let lidas: { aba: string; faixa: string }[] = [];
let usuariosFalha = false;
const colunasAte = (linha: string[], ultima: number) => linha.slice(0, ultima + 1);

function instalarPlanilha() {
  lidas = [];
  (G.googleSheetsService.principal as any).readValues = async (aba: string, faixa?: string) => {
    lidas.push({ aba, faixa: faixa || "(inteira)" });
    const todas = aba === "Comentarios_Musicas" ? MUSICAS : aba === "Comentarios_MV" ? MV : aba === "Comentarios_Albuns" ? ALBUNS : [];
    // Uma faixa "A:G" devolve só 7 colunas, como a API do Google faz.
    if (faixa === "A:G") return todas.map((l) => colunasAte(l, 6));
    if (faixa === "A:H") return todas.map((l) => colunasAte(l, 7));
    return todas;
  };
  (G.googleSheetsService.usuarios as any).readValues = async (aba: string, faixa?: string) => {
    lidas.push({ aba, faixa: faixa || "(inteira)" });
    if (usuariosFalha) throw new Error("quota");
    return USUARIOS;
  };
}

// ------------------------------------------------- caminho ANTIGO (referência)
// Cópia do código de antes da fase D: 4 leituras de aba INTEIRA, mapa de fotos
// montado na hora, a cada tópico aberto.
async function caminhoAntigo(): Promise<any[]> {
  const [musicaComments, mvComments, albumComments, usuariosRows] = await Promise.all([
    G.googleSheetsService.principal.readValues("Comentarios_Musicas").catch(() => []),
    G.googleSheetsService.principal.readValues("Comentarios_MV").catch(() => []),
    G.googleSheetsService.principal.readValues("Comentarios_Albuns").catch(() => []),
    G.googleSheetsService.usuarios.readValues("Usuários").catch(() => []),
  ]);
  const usuariosHeaders = usuariosRows[0] || [];
  const idColIdx = usuariosHeaders.findIndex((h: string) => G.normalizeHeader(h) === "id");
  const fotoColIdx = usuariosHeaders.findIndex((h: string) => G.normalizeHeader(h) === "foto_do_perfil");
  const fotoPorJogadorId = new Map<string, string>();
  if (idColIdx !== -1 && fotoColIdx !== -1) {
    for (const r of usuariosRows.slice(1)) {
      const id = G.normalizeText(r[idColIdx]);
      const foto = G.normalizeText(r[fotoColIdx]);
      if (id && foto) fotoPorJogadorId.set(id, foto);
    }
  }
  const formata = (rows: string[][], tipo: string, dataIndex: number) => {
    if (!rows || rows.length <= 1) return [];
    return rows.slice(1).map((r, idx) => {
      const jogadorId = r[1] || "";
      return {
        id: `${tipo}_${idx + 1}`,
        tipo,
        topicId: r[0] || "",
        jogadorId,
        jogador: r[2] || "",
        comentario: r[3] || "",
        data: r[dataIndex] || "",
        replyTo: r[6] || "",
        foto: fotoPorJogadorId.get(jogadorId) || "",
      };
    });
  };
  return [
    ...formata(musicaComments, "musica", 5),
    ...formata(mvComments, "video", 4),
    ...formata(albumComments, "album", 4),
  ];
}

const novo = async (query = "") => {
  const r = await getCommentsController(new Request("https://x/api/forum/comments" + query));
  return (await r.json()) as any;
};

beforeEach(() => {
  usuariosFalha = false;
  instalarPlanilha();
  invalidarCacheComentariosForum();
  invalidarFotos();
});

// ------------------------------------------------------------------ comparador
test("comparador: JSON igual ao caminho antigo, campo a campo e na mesma ordem", async () => {
  const antes = await caminhoAntigo();
  instalarPlanilha();
  const depois = await novo();
  expect(depois.success).toBe(true);
  // Igualdade profunda E na ordem (JSON.stringify compara as duas coisas).
  expect(JSON.stringify(depois.data)).toBe(JSON.stringify(antes));
  // E o comparador não está comparando vazio com vazio.
  expect(depois.data.length).toBe(8);
});

test("comparador: resposta (replyTo), comentário sem nota e foto de cada um continuam iguais", async () => {
  const d = await novo();
  const porId = Object.fromEntries(d.data.map((c: any) => [c.id + ":" + c.tipo, c]));
  // resposta: replyTo preenchido (coluna G, própria)
  expect(porId["musica_2:musica"].replyTo).toBe("musica_1");
  expect(porId["video_2:video"].replyTo).toBe("video_1");
  // comentário sem avaliação: a coluna J não entra na resposta (nunca entrou)
  expect(Object.keys(porId["musica_3:musica"]).sort()).toEqual(
    ["comentario", "data", "foto", "id", "jogador", "jogadorId", "replyTo", "tipo", "topicId"],
  );
  // foto vem do mapa; id da aba Usuários com espaço na ponta é aparado
  expect(porId["musica_1:musica"].foto).toBe("https://foto/ana.jpg");
  expect(porId["musica_2:musica"].foto).toBe("https://foto/bia.jpg");
  // jogador sem foto cadastrada continua com ""
  expect(porId["musica_4:musica"].foto).toBe("");
  // data: F na aba de músicas, E nas outras duas
  expect(porId["musica_1:musica"].data).toBe("01/12/2026 10:00:00");
  expect(porId["video_1:video"].data).toBe("04/12/2026 10:00:00");
  expect(porId["album_1:album"].data).toBe("05/12/2026 10:00:00");
});

test("comparador: filtro por tópico e por tipo dá o mesmo que filtrar o antigo na mão", async () => {
  const antes = await caminhoAntigo();
  instalarPlanilha();
  const d = await novo("?topicId=musica_1&tipoMedia=musica");
  const esperado = antes.filter((c) => c.tipo === "musica" && c.topicId.toLowerCase() === "musica_1");
  expect(JSON.stringify(d.data)).toBe(JSON.stringify(esperado));
  expect(d.data.length).toBe(3);
});

// ------------------------------------------------------------------ o ganho
test("as 3 abas são lidas em A:G, e a aba Usuários NÃO é lida no tópico", async () => {
  await novo();
  expect(lidas.filter((l) => l.aba.startsWith("Comentarios_")).map((l) => l.faixa)).toEqual(["A:G", "A:G", "A:G"]);
  // a aba Usuários é lida UMA vez (o mapa), não a cada tópico — ver teste abaixo
  expect(lidas.filter((l) => l.aba === "Usuários").length).toBe(1);
  expect(lidas.filter((l) => l.faixa === "(inteira)" && l.aba.startsWith("Comentarios_")).length).toBe(0);
});

test("o mapa de fotos fica em cache: o segundo tópico aberto não relê a aba Usuários", async () => {
  await novo();
  invalidarCacheComentariosForum(); // o cache de 15s dos comentários não conta
  lidas = [];
  const d = await novo();
  expect(lidas.filter((l) => l.aba === "Usuários").length).toBe(0);
  // e a foto continua lá (o cache não devolve mapa vazio)
  expect(d.data[0].foto).toBe("https://foto/ana.jpg");
});

test("quem troca a própria foto invalida o mapa: a aba é lida de novo", async () => {
  await novo();
  invalidarFotos();
  invalidarCacheComentariosForum();
  lidas = [];
  await novo();
  expect(lidas.filter((l) => l.aba === "Usuários").length).toBe(1);
});

// -------------------------------------------------------- o teste não é vazio
test("prova de que a foto vem do mapa: sem a aba Usuários, os comentários vêm sem foto (e sem erro)", async () => {
  usuariosFalha = true;
  const d = await novo();
  expect(d.success).toBe(true);
  expect(d.data.length).toBe(8);
  expect(d.data.every((c: any) => c.foto === "")).toBe(true);
});

// ------------------------------------------- um mapa de fotos só para o app
// O mapa id -> foto existia em TRÊS cópias: aqui (linhas cruas), no tópico do
// Fórum (`empirePlayController`, por objetos do `readSheetObjects`, cache de
// 20 s) e no Empirefork (`pitchforkController`, sem cache). As três viraram
// uma. Estes testes provam que a única sobrevivente devolve o MESMO mapa que
// cada uma das outras duas devolvia — inclusive nos casos chatos (id com
// espaço na ponta, jogador sem foto, cabeçalho em outra ordem).
test("o mapa compartilhado é igual ao que o tópico montava a partir de readSheetObjects", async () => {
  const { mapaDeFotos } = await import(R + "services/fotoPerfilPorId.ts");
  // Caminho antigo do tópico: objetos por cabeçalho + getValue (normalizeText).
  const objetos = G.linhasParaObjetos("Usuários", USUARIOS);
  const antigo = new Map<string, string>();
  for (const u of objetos) {
    const id = G.normalizeText((u as any)["id"]);
    const foto = G.normalizeText((u as any)["foto_do_perfil"]);
    if (id && foto) antigo.set(id, foto);
  }
  const novoMapa = mapaDeFotos(USUARIOS);
  expect([...novoMapa.entries()].sort()).toEqual([...antigo.entries()].sort());
  // não é mapa vazio comparado com mapa vazio
  expect(novoMapa.size).toBe(3);
  expect(novoMapa.get("222")).toBe("https://foto/bia.jpg"); // id " 222 " aparado
  expect(novoMapa.has("444")).toBe(false); // jogador sem foto não entra
});

test("o mapa compartilhado acha as colunas por cabeçalho, em qualquer ordem, e nunca lança", async () => {
  const { mapaDeFotos } = await import(R + "services/fotoPerfilPorId.ts");
  const trocado = [
    ["Foto do perfil", "Nome", "ID"],
    ["https://foto/x.jpg", "X", "777"],
  ];
  expect(mapaDeFotos(trocado).get("777")).toBe("https://foto/x.jpg");
  // aba sem as colunas (ou vazia) -> mapa vazio, não erro
  expect(mapaDeFotos([["a", "b"], ["1", "2"]]).size).toBe(0);
  expect(mapaDeFotos([]).size).toBe(0);
});

// --------------------------------------------------- "✓ você comentou" (lista)
// `/api/forum/meus-comentarios` lia as mesmas três abas INTEIRAS só para marcar
// um "✓ você comentou" na lista do Fórum. Passou a ler `A:H` — é até onde vão as
// colunas que ela olha (A tópico, B jogador, G resposta, H sem avaliação).
test("comparador: meus-comentarios dá os mesmos tópicos lendo A:H", async () => {
  const { getMeusComentariosController } = await import(R + "controllers/forumController.ts");
  const antigo = async (tgId: string) => {
    const { contaComoComentado } = await import(R + "controllers/forumController.ts");
    const abas = [
      await G.googleSheetsService.principal.readValues("Comentarios_Musicas"),
      await G.googleSheetsService.principal.readValues("Comentarios_MV"),
      await G.googleSheetsService.principal.readValues("Comentarios_Albuns"),
    ];
    const ids = new Set<string>();
    for (const rows of abas) {
      for (const r of rows.slice(1)) {
        if ((r[0] || "").trim() && G.normalizeComparison(r[1]) === G.normalizeComparison(tgId) && contaComoComentado(r)) {
          ids.add((r[0] || "").trim());
        }
      }
    }
    return [...ids];
  };
  for (const tg of ["111", "222", "333", "555", "naotem"]) {
    const esperado = await antigo(tg);
    lidas = [];
    const r = await getMeusComentariosController(new Request(`https://x/api/forum/meus-comentarios?tgId=${tg}`));
    const d = (await r.json()) as any;
    expect(JSON.stringify(d.data)).toBe(JSON.stringify(esperado));
    expect(lidas.map((l) => l.faixa)).toEqual(["A:H", "A:H", "A:H"]);
  }
  // não é lista vazia comparada com lista vazia: Ana comentou em 1 tópico de
  // música e 1 de clipe; Bia só tem resposta (G preenchido) -> não conta
  expect(await antigo("111")).toEqual(["Musica_1", "Video_1"]);
  expect(await antigo("222")).toEqual([]);
  // e o "Sim" em H exclui o Dudu, que comentou mas sem avaliação
  expect(await antigo("555")).toEqual([]);
});
