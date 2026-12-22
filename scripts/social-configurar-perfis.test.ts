import { test, expect, mock, beforeEach } from "bun:test";
// Configurar meus perfis (fase 4, Task 15): lógica da tela e o "seguindo" digitado.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-configurar-perfis.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
const notificacoes: { evento: string; ownerId: string; autorId: string; autorNome: string }[] = [];
const origNotif = await import(R + "controllers/notificacoesController.ts");
mock.module(R + "controllers/notificacoesController.ts", () => ({
  ...origNotif,
  registrarNotificacao: async (p: { evento: string; ownerId: string; autorId: string; autorNome: string }) => {
    notificacoes.push(p);
    return true;
  },
}));
const { googleSheetsService } = await import(R + "services/googleSheetsService.ts");
const { issueSessionToken } = await import(R + "services/sessionService.ts");
const C = await import(R + "controllers/socialController.ts");
const S = await import(R + "services/socialDbService.ts");

type Aba = string[][];
let abas: Record<string, Aba>;
let escritasNaPlanilha: string[];
const ANALYTICS = JSON.stringify({ likes: 0, comments: 0, shares: 0, likedBy: [] });
const post = (id: string, tipo: string, autor: string, data: string, dono: string): string[] => [id, tipo, "Feed", autor, "texto " + id, "", ANALYTICS, data, dono, "", "", "", ""];
const AGORA = Date.now();
const iso = (msAtras: number) => new Date(AGORA - msAtras).toISOString();
const H = 3_600_000;
const abasIniciais = (): Record<string, Aba> => ({
  SOCIAL_POSTS: [
    ["1. ID", "tipo", "subtipo", "autor", "texto", "media", "analytics", "data", "tg", "mt", "mat", "extra", "audio"],
    post("p-novo", "Instagram", "Dona Valente", iso(1 * H), "77"), // linha 2, o mais novo
    post("p-meio", "Instagram", "Dona Valente", iso(5 * H), "77"), // linha 3
    post("p-velho", "Twitter", "Dona Valente", iso(9 * H), "77"), // linha 4, o mais antigo
  ],
  SOCIAL_COMMENTS: [["postId", "autor", "texto", "data", "tg"]],
  SOCIAL_PERFIS: [
    ["artista", "rede", "handle", "bio", "avatar", "tg", "seguidores", "seguindo"],
    ["Dona Valente", "Instagram", "@dona", "bio", "d.jpg", "77", "0", "10"], // 77 é a dona dos posts
    ["Artista A", "Instagram", "@a", "", "", "55555", "0", "0"],
    ["Artista B", "Instagram", "@b", "", "", "55555", "0", "0"],
    ["Artista C", "Twitter", "@c", "", "", "55555", "0", "0"],
    ["Pitchfork", "Twitter", "@pf", "música", "pf.jpg", "Todos", "10.000.000", "1.234"],
    ["TMZ", "Instagram", "@tmz", "", "", "Todos", "1.000", "0"],
  ],
  SOCIAL_NEWS: [["id", "titulo", "conteudo", "imagem", "autor", "data", "tg", "ot", "oi", "os"]],
  // prestígio de verdade (sem mock): a regra `repost` entra/sai de acordo com o teste
  "Prestígio": [
    ["Chave", "Ação", "Valor", "Ativo?"],
    ["curtida", "Curtir", "1", "sim"],
  ],
  "Usuários": [
    ["ID", "Usuario", "Prestigio"],
    ["55555", "jogadora", "10"],
    ["77", "dona", "0"],
  ],
});

const originais = {
  readValues: googleSheetsService.usuarios.readValues,
  updateValues: googleSheetsService.usuarios.updateValues,
  appendRow: googleSheetsService.usuarios.appendRow,
};
let sqlite: ReturnType<typeof instalarFakeD1>;
let tokenJogador: string;
let tokenDono: string;

beforeEach(async () => {
  abas = abasIniciais();
  escritasNaPlanilha = [];
  notificacoes.length = 0;
  googleSheetsService.usuarios.readValues = (async (aba: string) => (abas[aba] ?? []).map((l) => [...l])) as typeof originais.readValues;
  googleSheetsService.usuarios.updateValues = (async (aba: string, faixa: string, valores: unknown[][]) => {
    escritasNaPlanilha.push(`update ${aba}!${faixa}`);
    if (aba === "Usuários") {
      const m = faixa.match(/^([A-Z]+)(\d+)$/)!;
      abas[aba][Number(m[2]) - 1][2] = String(valores[0][0]);
    }
    return true;
  }) as typeof originais.updateValues;
  googleSheetsService.usuarios.appendRow = (async () => 1) as typeof originais.appendRow;
  sqlite = instalarFakeD1();
  S._zerarCacheSocialParaTeste();
  tokenJogador = await issueSessionToken("jogadora", "55555");
  tokenDono = await issueSessionToken("dona", "77");
  const r = await S.migrarSocialDasAbas({ posts: abas.SOCIAL_POSTS, comentarios: abas.SOCIAL_COMMENTS, perfis: abas.SOCIAL_PERFIS, news: abas.SOCIAL_NEWS });
  expect(r.conferido).toBe(true);
  await S.definirLeituraSocialNoD1(true);
  S._zerarCacheSocialParaTeste();
});

import { chaveLigadaPorPadrao, copiarFotoEBioParaTodas, naoConfigurado, rascunhoDoPerfil, type RascunhoRede } from "../src/lib/social/configurarPerfis";

const perfil = (rede: string, o: Record<string, unknown> = {}) => ({ artista: "Dona Valente", rede, handle: `@dona_${rede}`, bio: "bio", avatar_url: "f.jpg", telegramId: "77", seguidores: 0, seguindo: 3, ...o });
const rasc = (o: Partial<RascunhoRede> = {}): RascunhoRede => ({ handle: "@x", avatar: "", bio: "", seguindo: "0", ...o });

test("chave ligada por padrão só para quem não personalizou", () => {
  // 3 redes iguais (foto e bio) -> ligada
  expect(chaveLigadaPorPadrao([perfil("Instagram"), perfil("Twitter"), perfil("TikTok")])).toBe(true);
  // quem ainda não configurou nada ou só uma rede -> ligada
  expect(chaveLigadaPorPadrao([])).toBe(true);
  expect(chaveLigadaPorPadrao([perfil("Instagram")])).toBe(true);
  // quem personalizou (foto ou bio diferente) -> desligada, nada é sobrescrito sem pedir
  expect(chaveLigadaPorPadrao([perfil("Instagram"), perfil("Twitter", { bio: "outra bio" })])).toBe(false);
  expect(chaveLigadaPorPadrao([perfil("Instagram"), perfil("TikTok", { avatar_url: "g.jpg" })])).toBe(false);
});

test("ligar a chave copia foto e bio da rede atual para as 3", () => {
  const atual = rasc({ avatar: "nova.jpg", bio: "minha bio", handle: "@ig" });
  const r = copiarFotoEBioParaTodas({ Instagram: atual, Twitter: rasc({ handle: "@tw", avatar: "velha.jpg", bio: "velha" }), TikTok: rasc({ handle: "@tt", seguindo: "9" }) }, "Instagram");
  expect(r.Twitter).toMatchObject({ handle: "@tw", avatar: "nova.jpg", bio: "minha bio" }); // o @ e o "seguindo" de cada rede ficam
  expect(r.TikTok).toMatchObject({ handle: "@tt", avatar: "nova.jpg", bio: "minha bio", seguindo: "9" });
  expect(r.Instagram).toEqual(atual);
});

test("rede sem perfil é 'Não configurado'", () => {
  expect(naoConfigurado(undefined)).toBe(true);
  expect(naoConfigurado(perfil("Twitter", { handle: "" }))).toBe(true);
  expect(naoConfigurado(perfil("Twitter", { handle: "@" }))).toBe(true);
  expect(naoConfigurado(perfil("Twitter"))).toBe(false);
  expect(rascunhoDoPerfil(undefined)).toEqual({ handle: "@", avatar: "", bio: "", seguindo: "0" });
});

const pedido = (corpo: unknown, token: string) =>
  new Request("http://x/api/social/perfis", { method: "POST", headers: { "Content-Type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify(corpo) });
const salvar = (payload: Record<string, unknown>) => C.saveSocialPerfilController(pedido({ tgId: "55555", payload: JSON.stringify(payload) }, tokenJogador));
const lido = (artista: string, rede: string) => sqlite.query("SELECT seguindo_digitado AS s, handle FROM social_perfil WHERE artista = ? AND rede = ?").get(artista, rede) as { s: number; handle: string } | null;
const filaH = () => (sqlite.query("SELECT intervalo, valores_json FROM fila_backup_planilha WHERE aba = 'SOCIAL_PERFIS' ORDER BY rowid").all() as { intervalo: string; valores_json: string }[]);

test("seguindo digitado é pedido na criação e preservado na edição (coluna H)", async () => {
  // criação: o número pedido vai para o perfil e para a coluna H da cópia
  expect((await salvar({ artista: "Artista A", rede: "Twitter", handle: "@a_tw", bio: "b", seguindo: 42 })).status).toBe(200);
  expect(lido("Artista A", "Twitter")).toEqual({ s: 42, handle: "@a_tw" });
  const nova = filaH().find((i) => i.intervalo.startsWith("A"))!;
  expect(JSON.parse(nova.valores_json)[0][7]).toBe("42");
  // criação sem informar: começa em 0
  await salvar({ artista: "Artista B", rede: "Twitter", handle: "@b_tw" });
  expect(lido("Artista B", "Twitter")!.s).toBe(0);
  // edição sem o campo: o digitado fica (não zera) e a coluna H nem é tocada
  const antes = filaH().length;
  expect((await salvar({ artista: "Artista A", rede: "Twitter", handle: "@a_novo", bio: "b2" })).status).toBe(200);
  expect(lido("Artista A", "Twitter")).toEqual({ s: 42, handle: "@a_novo" });
  const novas = filaH().slice(antes);
  expect(novas.map((i) => i.intervalo)).toEqual(["C8:E8"]);
  // edição informando o número: ele vale (o campo continua editável, 5.6.6)
  await salvar({ artista: "Artista A", rede: "Twitter", handle: "@a_novo", seguindo: 7 });
  expect(lido("Artista A", "Twitter")!.s).toBe(7);
  expect(filaH().some((i) => i.intervalo === "H8" && JSON.parse(i.valores_json)[0][0] === "7")).toBe(true);
  // a soma que a lista de perfis mostra é digitado + real, e o perfil deixa o digitado separado
  const perfis = (await (await C.getSocialPerfisController()).json()) as { artista: string; rede: string; seguindo: number }[];
  expect(perfis.find((p) => p.artista === "Artista A" && p.rede === "Twitter")!.seguindo).toBe(7);
});
