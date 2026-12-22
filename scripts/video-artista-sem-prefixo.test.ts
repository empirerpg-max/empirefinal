// "Artista Independente" no lugar do artista de verdade (clipe "thorns", da Clara Kant,
// publicado pelo Junior em 17/12/2026).
//
// A aba "Music Videos" NÃO tem coluna de artista: o nome mora no prefixo do título
// (coluna B, "Artista - Título"). Até 21/12/2026 salvar uma edição de clipe gravava em B
// o título JÁ SEM esse prefixo (editController.ts chamava `dedupeArtistPrefix` e nunca
// recolocava o artista) — a linha 312 virou só "thorns" e o catálogo passou a mostrar
// "Artista Independente". A gravação foi consertada (`tituloDeVideoComArtista`), mas o
// LEITOR continuava com uma única fonte de artista: se o prefixo some, o nome some junto,
// mesmo com a coluna P ("Nome original nos charts") da MESMA linha dizendo
// "Clara Kant - thorns".
//
// Aqui trava as duas pontas: o leitor acha o artista na segunda fonte, e quem grava nunca
// deixa B sem prefixo quando a linha sabe o artista.
//
// Uso: bun test scripts/video-artista-sem-prefixo.test.ts
import { expect, test } from "bun:test";

const R = new URL("../backend/src/", import.meta.url).pathname;

const { linhasParaObjetos } = await import(R + "services/googleSheetsService.ts");
const { buildCleanItem } = await import(R + "controllers/empirePlayController.ts");
const { tituloDeVideoComArtista } = await import(R + "controllers/editController.ts");

// Cabeçalho real da aba (lido ao vivo da planilha principal em 22/12/2026).
const CABECALHO = [
  "ID do usuário", "Título do tópico", "ID da mensagem", "chat_id", "chat_id_interno",
  "message_thread_id", "Link direto (t.me)", "Tipo de vídeo", "Descrição", "Data do envio",
  "fonte", "ID da mensagem", "Link do vídeo", "Likes por jogador", "Média Likes",
  "Nome original nos charts", "ID da mensagem (reconvertido)", "Status da reconversão",
  "Reportado em", "Thumb", "Código único",
];

/** Monta a linha com só o que importa pro artista: B (título) e P (nome nos charts). */
function linhaDeVideo(tituloB: string, nomeNosChartsP: string): string[] {
  const linha = Array(CABECALHO.length).fill("");
  linha[1] = tituloB;
  linha[5] = "video_1797512009605_9u1dyr";
  linha[7] = "Music Video";
  linha[9] = "17/12/2026";
  linha[15] = nomeNosChartsP;
  return linha;
}

function itemDoVideo(tituloB: string, nomeNosChartsP: string) {
  const [registro] = linhasParaObjetos("Music Videos", [CABECALHO, linhaDeVideo(tituloB, nomeNosChartsP)]);
  return buildCleanItem("Music Videos", registro, 0);
}

test("clipe com o título sem 'Artista - ' acha o artista em 'Nome original nos charts'", () => {
  // A linha 312 de produção, exatamente como ficou depois da edição de 18/12.
  const item = itemDoVideo("thorns", "Clara Kant - thorns");
  expect(item.artist).toBe("Clara Kant");
  expect(item.title).toBe("thorns");
});

test("o sufixo do título do clipe é preservado ao achar o artista pela coluna P", () => {
  // Mesmo caso do "Fuori Rotta (Acustico)": P tem a música, B tem a versão.
  const item = itemDoVideo("Fuori Rotta (Acustico)", "Max Gorghan - Fuori Rotta");
  expect(item.artist).toBe("Max Gorghan");
  expect(item.title).toBe("Fuori Rotta (Acustico)");
});

test("clipe com o prefixo certo continua lendo o artista do próprio título", () => {
  const item = itemDoVideo("Clara Kant - hunger", "Clara Kant - hunger");
  expect(item.artist).toBe("Clara Kant");
  expect(item.title).toBe("hunger");
});

test('sem nenhuma fonte de artista, o último recurso continua sendo "Artista Independente"', () => {
  const item = itemDoVideo("thorns", "");
  expect(item.artist).toBe("Artista Independente");
});

test("salvar a edição de um clipe nunca grava o título sem o artista", () => {
  // O caso que quebrou: o jogador tira o "Clara Kant - " do campo de título ao editar.
  expect(tituloDeVideoComArtista("thorns", "Clara Kant - thorns", "Clara Kant", "Clara Kant - thorns"))
    .toBe("Clara Kant - thorns");
  // A linha JÁ está sem prefixo e o front não mandou artista: a coluna P salva o nome.
  expect(tituloDeVideoComArtista("thorns", "thorns", "", "Clara Kant - thorns"))
    .toBe("Clara Kant - thorns");
  // Leitura do título atual falhou (o `.catch(() => [])` devolve vazio) e sem artista no corpo.
  expect(tituloDeVideoComArtista("thorns", "", "", "Clara Kant - thorns"))
    .toBe("Clara Kant - thorns");
  // Nada sabe o artista: grava o que o jogador digitou, sem inventar prefixo.
  expect(tituloDeVideoComArtista("thorns", "", "", "")).toBe("thorns");
});

// ---- A catraca: a conferência que acha o caso novo sozinha ------------------------------

const { clipesSemArtista, tituloDoClipeReparado, artistaDoClipe } = await import(
  R + "controllers/videosArtistaIntegridade.ts"
);

test("a conferência acha o clipe sem artista e diz como consertar", () => {
  const achados = clipesSemArtista([
    CABECALHO,
    linhaDeVideo("Clara Kant - hunger", "Clara Kant - hunger"), // certo, não entra
    linhaDeVideo("thorns", "Clara Kant - thorns"), // o caso real
    linhaDeVideo("Who Would I Be Without You", ""), // legado: nada na linha sabe
    linhaDeVideo("", ""), // linha livre da aba, não é clipe
  ]);
  expect(achados.map((c) => c.linha)).toEqual([3, 4]);
  expect(achados[0]).toMatchObject({ titulo: "thorns", tituloReparado: "Clara Kant - thorns" });
  expect(achados[1]).toMatchObject({ titulo: "Who Would I Be Without You", tituloReparado: "" });
});

test("o reparo mantém o texto do título e só devolve o prefixo", () => {
  expect(tituloDoClipeReparado("thorns", "Clara Kant - thorns")).toBe("Clara Kant - thorns");
  expect(tituloDoClipeReparado("Fuori Rotta (Acustico)", "Max Gorghan - Fuori Rotta"))
    .toBe("Max Gorghan - Fuori Rotta (Acustico)");
  expect(tituloDoClipeReparado("Follia [Short Film]", "Max Gorghan - Follia"))
    .toBe("Max Gorghan - Follia [Short Film]");
  // Já está certo: não há o que reparar.
  expect(tituloDoClipeReparado("Clara Kant - hunger", "Clara Kant - hunger")).toBeNull();
  // Nenhuma fonte sabe o artista: não inventa.
  expect(tituloDoClipeReparado("thorns", "")).toBeNull();
  // Artista colado sem separador não vira prefixo duplicado.
  expect(tituloDoClipeReparado("Clara Kant thorns", "Clara Kant - thorns"))
    .toBe("Clara Kant - thorns");
});

test("artistaDoClipe é a fonte única: título primeiro, música vinculada depois", () => {
  expect(artistaDoClipe("Clara Kant - thorns", "Outra Pessoa - thorns")).toBe("Clara Kant");
  expect(artistaDoClipe("thorns", "Clara Kant - thorns")).toBe("Clara Kant");
  expect(artistaDoClipe("thorns", "")).toBe("");
});

// ---- Terceira fonte: o Código único (coluna U) ------------------------------------------

const { codigosUnicosParaResolver } = await import(R + "controllers/videosArtistaIntegridade.ts");

/** Linha com Código único (coluna U, índice 20) além de B e P. */
function linhaComCodigo(tituloB: string, nomeNosChartsP: string, codigoU: string): string[] {
  const linha = linhaDeVideo(tituloB, nomeNosChartsP);
  linha[20] = codigoU;
  return linha;
}

test("clipe com Código único e sem música vinculada ainda acha o artista", () => {
  // Caso real: clipes antigos da Rayna, linhas 166 e 205, com P vazio e U preenchido.
  const porCodigo = new Map([["EMP544", "Rayna"], ["EMP650", "Rayna"]]);
  const achados = clipesSemArtista(
    [
      CABECALHO,
      linhaComCodigo("Girls Night Out (Acoustic at BBC Radio 2)", "", "EMP544"),
      linhaComCodigo("Who Would I Be Without You", "", "EMP650"),
      linhaComCodigo("Paul Carter: Tiny Desk Concert", "", ""), // nem código tem
    ],
    porCodigo,
  );
  expect(achados.map((c) => [c.linha, c.fonteDoArtista, c.tituloReparado])).toEqual([
    [2, "codigo-unico", "Rayna - Girls Night Out (Acoustic at BBC Radio 2)"],
    [3, "codigo-unico", "Rayna - Who Would I Be Without You"],
    [4, "", ""],
  ]);
});

test("a música vinculada vence o Código único, e sem mapa só vale a coluna P", () => {
  const linhas = [CABECALHO, linhaComCodigo("thorns", "Clara Kant - thorns", "EMP1061")];
  // Com mapa divergente, P (da própria linha) continua mandando.
  expect(clipesSemArtista(linhas, new Map([["EMP1061", "Outra Pessoa"]]))[0]).toMatchObject({
    fonteDoArtista: "musica-vinculada",
    tituloReparado: "Clara Kant - thorns",
  });
  // Sem catálogo resolvido (D1 fora do ar), a conferência não para de funcionar.
  expect(clipesSemArtista(linhas)[0].tituloReparado).toBe("Clara Kant - thorns");
});

test("só pede ao catálogo os códigos que a coluna P não resolve", () => {
  const codigos = codigosUnicosParaResolver([
    CABECALHO,
    linhaComCodigo("Clara Kant - hunger", "Clara Kant - hunger", "EMP1"), // título ok, nem entra
    linhaComCodigo("thorns", "Clara Kant - thorns", "EMP2"), // P resolve, não precisa
    linhaComCodigo("Girls Night Out (Acoustic at BBC Radio 2)", "", "EMP544"), // precisa
    linhaComCodigo("Who Would I Be Without You", "", "EMP650"), // precisa
    linhaComCodigo("Who Would I Be Without You", "", "EMP650"), // repetido: uma vez só
  ]);
  expect(codigos).toEqual(["EMP544", "EMP650"]);
});

test("artistaDoClipe encaixa o Código único como terceira fonte", () => {
  expect(artistaDoClipe("thorns", "", "Rayna")).toBe("Rayna");
  expect(artistaDoClipe("thorns", "Clara Kant - thorns", "Rayna")).toBe("Clara Kant");
  expect(artistaDoClipe("thorns", "", "")).toBe("");
});
