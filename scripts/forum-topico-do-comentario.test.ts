import { test, expect, mock } from "bun:test";
// Comentário tem que cair no tópico certo (2026-12-02, Rayna/"Dancing with a
// Stranger": comentário do single caiu na faixa de álbum de mesmo nome, a
// notificação apontou pra um tópico que o Fórum não lista).
// Uso: bun test scripts/forum-topico-do-comentario.test.ts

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

const { tirarPrefixoSintetico, idsCandidatosDoTopico, acharLinhaPorTituloExato, idRespostaD1 } = await import(
  R + "controllers/forumController.ts"
);

// Linha de Musicas: B = id do tópico (1), H = nome (7), X = pendente (23).
function linha(id: string, nome: string, pendente = "Não"): string[] {
  const r = Array(26).fill("");
  r[1] = id;
  r[7] = nome;
  r[23] = pendente;
  return r;
}

test("id sintético da listagem vira o id real", () => {
  expect(tirarPrefixoSintetico("musicas_musica_1795815078721_fssple")).toBe("musica_1795815078721_fssple");
  expect(tirarPrefixoSintetico("music_videos_1638")).toBe("1638");
  expect(tirarPrefixoSintetico("musica_1795815078721_fssple")).toBe("musica_1795815078721_fssple");
  expect(tirarPrefixoSintetico("video_123_abc")).toBe("video_123_abc");
  expect(tirarPrefixoSintetico("album_123_abc")).toBe("album_123_abc");
});

test("álbum aceita o id com e sem o prefixo album_", () => {
  expect(idsCandidatosDoTopico("album_42", "album")).toEqual(["album_42", "42"]);
  expect(idsCandidatosDoTopico("musicas_musica_1_x", "musica")).toEqual(["musica_1_x"]);
  expect(idsCandidatosDoTopico("", "musica")).toEqual([]);
});

test("caso real: título sem artista escolhe o single, não a faixa pendente do álbum", () => {
  const rows = [
    Array(26).fill("cabeçalho"),
    linha("musica_1791314625824_3gs4jg", "Dancing With A Stranger", "Sim"), // faixa do álbum
    linha("outra", "Rayna - Outra Coisa"),
    linha("musica_1795815078721_fssple", "Rayna - Dancing with a Stranger"), // single
  ];
  expect(acharLinhaPorTituloExato(rows, "Dancing with a Stranger", 7, 1, "Musicas")).toBe(4);
  expect(acharLinhaPorTituloExato(rows, "Rayna - Dancing with a Stranger", 7, 1, "Musicas")).toBe(4);
});

test("nunca casa por pedaço do texto", () => {
  const rows = [Array(26).fill("h"), linha("a", "Rayna - Dancing with a Stranger (Remix)")];
  expect(acharLinhaPorTituloExato(rows, "Dancing with a Stranger", 7, 1, "Musicas")).toBe(-1);
});

test("ambíguo de verdade (duas publicadas iguais) não adivinha", () => {
  const rows = [Array(26).fill("h"), linha("a", "TED - oliver"), linha("b", "TED - oliver")];
  expect(acharLinhaPorTituloExato(rows, "oliver", 7, 1, "Musicas")).toBe(-1);
});

test("resposta a comentário do D1 guarda o pai", () => {
  expect(idRespostaD1("d1_comment_3490")).toBe(3490);
  expect(idRespostaD1("comment_row12")).toBeNull();
  expect(idRespostaD1("")).toBeNull();
  expect(idRespostaD1(undefined)).toBeNull();
});
