import { test, expect } from "bun:test";
import {
  daLinhaDoPost,
  daLinhaDoComentario,
  daLinhaDoPerfil,
  daLinhaDaNews,
  curtidasAntigas,
  ehPerfilDeMidia,
  parseNumeroBR,
  SOCIAL_CREATE_STATEMENTS,
} from "../backend/src/services/socialDbService";

test("daLinhaDoPost lê as 13 colunas e deriva data_ms e ultima_atividade_ms", () => {
  const r = ["p-1", "Instagram", "Feed", "Nova Valente", "oi", "u.jpg",
    '{"likes":3,"comments":1,"likedBy":["77","88"]}', "2026-12-01T10:00:00.000Z", "77", "image", "", "", ""];
  const p = daLinhaDoPost(r, 42);
  expect(p.id).toBe("p-1");
  expect(p.autor).toBe("Nova Valente");
  expect(p.linha).toBe(42);
  expect(p.data_ms).toBe(Date.parse("2026-12-01T10:00:00.000Z"));
  expect(p.ultima_atividade_ms).toBe(p.data_ms); // sem repost ainda
  expect(p.analytics_json).toBe('{"likes":3,"comments":1,"likedBy":["77","88"]}');
});

test("daLinhaDoPost com data vazia não vira NaN", () => {
  const p = daLinhaDoPost(["p-2", "Twitter", "", "Kai", "t", "", "", "", "", "", "", "", ""], 7);
  expect(p.data_ms).toBe(0);
  expect(p.ultima_atividade_ms).toBe(0);
});

test("daLinhaDoPost com linha curta (menos de 13 colunas) completa com vazio", () => {
  const p = daLinhaDoPost(["p-3", "Instagram", "", "Kai", "t"], 9);
  expect(p.media_url).toBe("");
  expect(p.audio_json).toBe("");
});

test("curtidasAntigas vira uma linha por jogador, sem artista nem rede", () => {
  const cs = curtidasAntigas('{"likes":9,"likedBy":["77","88","77"]}', "p-1");
  expect(cs).toEqual([{ post_id: "p-1", jogador_id: "77" }, { post_id: "p-1", jogador_id: "88" }]);
});

test("curtidasAntigas com analytics ruim ou sem likedBy devolve vazio", () => {
  expect(curtidasAntigas("", "p")).toEqual([]);
  expect(curtidasAntigas("{lixo", "p")).toEqual([]);
  expect(curtidasAntigas('{"likes":2}', "p")).toEqual([]);
});

test("daLinhaDoPerfil entende o número no formato da planilha (ponto de milhar)", () => {
  const p = daLinhaDoPerfil(["Pitchfork", "Twitter", "@pf", "bio", "a.jpg", "Todos", "10.000.000", "1.234"], 3);
  expect(p.seguidores_fixo).toBe(10_000_000);
  expect(p.seguindo_digitado).toBe(1234);
  expect(ehPerfilDeMidia(p)).toBe(true);
  expect(ehPerfilDeMidia({ ...p, telegram_id: "77" })).toBe(false);
});

test("parseNumeroBR: vírgula decimal e lixo", () => {
  expect(parseNumeroBR("1,5")).toBe(1.5);
  expect(parseNumeroBR("abc")).toBe(0);
  expect(parseNumeroBR("")).toBe(0);
});

test("daLinhaDoComentario lê A..E e deriva data_ms e id estável pela linha", () => {
  const c = daLinhaDoComentario(["p-1", "Kai", "legal", "2026-12-02T10:00:00.000Z", "77"], 5);
  expect(c.post_id).toBe("p-1");
  expect(c.telegram_id).toBe("77");
  expect(c.linha).toBe(5);
  expect(c.data_ms).toBe(Date.parse("2026-12-02T10:00:00.000Z"));
  expect(c.id).toBe(daLinhaDoComentario(["p-1", "Kai", "legal", "x", "77"], 5).id);
});

test("daLinhaDaNews segue as colunas de hoje: D imagem, E autor, F data, G..J origem", () => {
  const n = daLinhaDaNews(["n1", "Título", "Texto", "i.jpg", "Pitchfork", "2026-12-03T00:00:00.000Z", "9", "tour", "t-1", "2"], 4);
  expect(n.imagem).toBe("i.jpg");
  expect(n.autor).toBe("Pitchfork");
  expect(n.telegram_id).toBe("9");
  expect(n.origem_tipo).toBe("tour");
  expect(n.data_ms).toBe(Date.parse("2026-12-03T00:00:00.000Z"));
});

test("as 7 tabelas do spec mais social_news e social_banner são declaradas com IF NOT EXISTS", () => {
  const tabelas = SOCIAL_CREATE_STATEMENTS.filter((s) => /CREATE TABLE/.test(s));
  expect(tabelas).toHaveLength(18); // + social_post_trava, social_repost_marca (Task 11), social_npc_post, 4 de NPC (elenco, relação, fila, comentário) social_npc_curtida e social_npc_agenda
  for (const s of SOCIAL_CREATE_STATEMENTS) expect(s).toMatch(/IF NOT EXISTS/);
});
