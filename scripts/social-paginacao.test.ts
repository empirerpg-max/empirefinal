import { test, expect, beforeEach } from "bun:test";
// Paginação do feed do Social por cursor (fase 4, Task 4). O mesmo teste roda nos DOIS
// caminhos (planilha, com o estado `off`, e D1, com `on`), porque o servidor responde igual.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-paginacao.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
import { combinarPostagens, lerPostagensDoInicio } from "../src/lib/inicio/leituras";
const R = new URL("../backend/src/", import.meta.url).pathname;
const { googleSheetsService } = await import(R + "services/googleSheetsService.ts");
const C = await import(R + "controllers/socialController.ts");
const S = await import(R + "services/socialDbService.ts");

const ANALYTICS = JSON.stringify({ likes: 1, comments: 0, shares: 0 });
const post = (id: string, tipo: string, autor: string, data: string, subtipo = ""): string[] => [
  id, tipo, subtipo, autor, "texto " + id, "", ANALYTICS, data, "77", "", "", "", "",
];
const CAB_POSTS = ["1. ID", "tipo", "subtipo", "autor", "texto", "media", "analytics", "data", "tg", "mt", "mat", "extra", "audio"];
const PERFIS = [
  ["artista", "rede", "handle", "bio", "avatar", "tg", "seguidores", "seguindo"],
  ["Nova Valente", "Instagram", "@nova", "bio", "n.jpg", "77", "1.234", "10"],
];

/** 45 posts: do mais antigo ao mais novo na aba, 3 deles (p-17, p-18, p-19) com a MESMA data ao milissegundo. */
function postsDaAba(): string[][] {
  const base = Date.parse("2026-12-01T00:00:00.000Z");
  const linhas = [CAB_POSTS];
  for (let i = 0; i < 45; i++) {
    const grupo = i >= 17 && i <= 19 ? 17 : i; // empate de data
    const autor = i % 3 === 0 ? "Nova Valente" : i % 3 === 1 ? "Kai" : "Pitchfork";
    linhas.push(post(`p-${i}`, i % 2 ? "Twitter" : "Instagram", autor, new Date(base + grupo * 60_000).toISOString()));
  }
  return linhas;
}

let abas: Record<string, string[][]>;
let sqlite: ReturnType<typeof instalarFakeD1>;
const original = googleSheetsService.usuarios.readValues;
beforeEach(() => {
  abas = { SOCIAL_POSTS: postsDaAba(), SOCIAL_COMMENTS: [["postId"]], SOCIAL_PERFIS: PERFIS, SOCIAL_NEWS: [["id"]] };
  googleSheetsService.usuarios.readValues = (async (aba: string) => abas[aba] ?? []) as typeof original;
  sqlite = instalarFakeD1();
  S._zerarCacheSocialParaTeste();
});

async function ligarD1() {
  const r = await S.migrarSocialDasAbas({
    posts: abas.SOCIAL_POSTS, comentarios: abas.SOCIAL_COMMENTS, perfis: abas.SOCIAL_PERFIS, news: abas.SOCIAL_NEWS,
  });
  expect(r.conferido).toBe(true);
  await S.definirLeituraSocialNoD1(true);
  S._zerarCacheSocialParaTeste();
}

type Pagina = { itens: { id: string; autor: string; tipo: string }[]; proximoCursor: string | null };
const pedir = async (qs: string): Promise<Response> => C.getSocialPostsController(new Request(`http://x/api/social/posts${qs}`));
const pagina = async (qs: string): Promise<Pagina> => (await pedir(qs)).json();
const todos = async (): Promise<{ id: string; autor: string; tipo: string; subtipo?: string; data: string }[]> => (await pedir("")).json();

const CAMINHOS: [string, () => Promise<void>][] = [
  ["planilha (off)", async () => {}],
  ["D1 (on)", ligarD1],
];

for (const [nome, preparar] of CAMINHOS) {
  test(`[${nome}] 20 por vez, sem repetir nem pular no empate de milissegundo`, async () => {
    await preparar();
    const inteira = (await todos()).map((p) => p.id);
    expect(inteira).toHaveLength(45);
    // 20 é o da tela; 26 e 27 fazem a fronteira da página cair NO MEIO do empate (p-17/p-18/p-19)
    for (const limite of [20, 26, 27, 7]) {
      const vistos: string[] = [];
      let cursor: string | null = null;
      let paginas = 0;
      do {
        const p: Pagina = await pagina(`?limite=${limite}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
        vistos.push(...p.itens.map((x) => x.id));
        cursor = p.proximoCursor;
        paginas++;
        expect(paginas).toBeLessThan(10);
      } while (cursor);
      expect(paginas).toBe(Math.ceil(45 / limite));
      expect(vistos).toEqual(inteira);
      expect(new Set(vistos).size).toBe(45);
      // o empate de data cai na ordem da planilha (linha crescente), como o sort estável de hoje
      expect(vistos.filter((id) => ["p-17", "p-18", "p-19"].includes(id))).toEqual(["p-17", "p-18", "p-19"]);
    }
  });

  test(`[${nome}] página que acaba exatamente no fim não promete próxima`, async () => {
    await preparar();
    const p = await pagina("?limite=45");
    expect(p.itens).toHaveLength(45);
    expect(p.proximoCursor).toBeNull();
  });

  test(`[${nome}] autor= filtra no servidor igual ao filtro em memória de hoje`, async () => {
    await preparar();
    const emMemoria = (await todos()).filter((p) => p.autor.trim().toLowerCase() === "nova valente");
    expect(emMemoria.length).toBeGreaterThan(5);
    const novo = await pagina("?autor=Nova%20Valente");
    expect(novo.proximoCursor).toBeNull();
    expect(JSON.stringify(novo.itens)).toBe(JSON.stringify(emMemoria));
    // e com rede
    const soTwitter = await pagina("?autor=Nova%20Valente&rede=twitter");
    expect(JSON.stringify(soTwitter.itens)).toBe(JSON.stringify(emMemoria.filter((p) => p.tipo === "Twitter")));
  });

  test(`[${nome}] parâmetro torto não vira página da lista inteira`, async () => {
    await preparar();
    expect((await pedir("?limite=20&cursor=lixo")).status).toBe(400);
    expect((await pedir("?limite=20&cursor=12:")).status).toBe(400);
    const limitado = await pagina("?limite=100000");
    expect(limitado.itens.length).toBeLessThanOrEqual(100);
  });

  test(`[${nome}] sem parâmetro a resposta continua sendo array (compatibilidade)`, async () => {
    await preparar();
    const r = await pedir("");
    expect(Array.isArray(await r.json())).toBe(true);
  });
}

test("ordem=data e ordem=atividade dão listas diferentes quando há repost (R7)", async () => {
  await ligarD1();
  // um repost sobe o post: só a atividade muda, a data do post continua a mesma
  sqlite.query("UPDATE social_post SET ultima_atividade_ms = ? WHERE id = 'p-0'").run(Date.parse("2027-01-01T00:00:00Z"));
  const porData = (await pagina("?limite=20&ordem=data")).itens.map((p) => p.id);
  const porAtividade = (await pagina("?limite=20&ordem=atividade")).itens.map((p) => p.id);
  expect(porAtividade[0]).toBe("p-0");
  expect(porData).not.toContain("p-0");
  expect(porData).not.toEqual(porAtividade);
  // sem `ordem`, vale a data (a versão anterior não pode ver nada pular para o topo)
  expect((await pagina("?limite=20")).itens.map((p) => p.id)).toEqual(porData);
  // paginar por atividade também não repete nem pula
  const a = await pagina("?limite=20&ordem=atividade");
  const b = await pagina(`?limite=20&ordem=atividade&cursor=${encodeURIComponent(a.proximoCursor!)}`);
  const c = await pagina(`?limite=20&ordem=atividade&cursor=${encodeURIComponent(b.proximoCursor!)}`);
  const ids = [...a.itens, ...b.itens, ...c.itens].map((p) => p.id);
  expect(new Set(ids).size).toBe(45);
});

// ---------------------------------------------------------------- Início: limite=40

const NEWS_AMOSTRA = [
  { id: "n-1", autor: "Empire News", titulo: "Matéria 1", imagem: "", data: "2026-12-01T00:30:00.000Z" },
  { id: "n-2", autor: "Outra", titulo: "Matéria 2", imagem: "", data: "2026-12-01T01:45:00.000Z" },
];

/** O que o Início pede: a página do servidor (D1 ligado), do jeito que a rede entregaria. */
const pedirPaginaDoServidor = (limite: number) => async (cursor: string | null): Promise<unknown> => {
  const r = await pedir(`?limite=${limite}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
  return r.json();
};

test("limite=40 não muda o topo 8 do Início (120 posts + news)", async () => {
  const base = Date.parse("2026-12-01T00:00:00.000Z");
  const linhas = [CAB_POSTS];
  for (let i = 0; i < 120; i++) linhas.push(post(`q-${i}`, "Twitter", i % 4 === 0 ? "Nova Valente" : `Autor ${i % 7}`, new Date(base + i * 30_000).toISOString()));
  abas.SOCIAL_POSTS = linhas;
  await ligarD1();
  const pTodos = await todos();
  const p40 = (await pagina("?limite=40")).itens;
  expect(p40).toHaveLength(40);
  expect(combinarPostagens(p40, NEWS_AMOSTRA)).toEqual(combinarPostagens(pTodos, NEWS_AMOSTRA));
  // e o helper do Início (que pode pedir mais páginas) dá o mesmo, em UM pedido só quando basta
  let pedidos = 0;
  const pedirContando = (c: string | null) => { pedidos++; return pedirPaginaDoServidor(40)(c); };
  expect(await lerPostagensDoInicio(pedirContando, NEWS_AMOSTRA)).toEqual(combinarPostagens(pTodos, NEWS_AMOSTRA));
  expect(pedidos).toBe(1);
});

test("os 40 mais novos só Stories: pedir 40 e parar deixaria o Início vazio; o helper continua até o topo 8 ficar certo", async () => {
  const base = Date.parse("2026-12-01T00:00:00.000Z");
  const linhas = [CAB_POSTS];
  // 100 posts normais antigos de autores variados...
  for (let i = 0; i < 100; i++) linhas.push(post(`v-${i}`, "Twitter", `Autor ${i % 9}`, new Date(base + i * 60_000).toISOString()));
  // ...e 45 Stories mais novos que todos eles
  for (let i = 0; i < 45; i++) linhas.push(post(`s-${i}`, "Instagram", "Nova Valente", new Date(base + (1000 + i) * 60_000).toISOString(), "Story"));
  abas.SOCIAL_POSTS = linhas;
  await ligarD1();
  const pTodos = await todos();
  const esperado = combinarPostagens(pTodos, []);
  expect(esperado).toHaveLength(8);
  // o jeito ingênuo (uma página de 40) reprova: só tem Story lá, o topo 8 sai vazio
  const ingenuo = combinarPostagens((await pagina("?limite=40")).itens, []);
  expect(ingenuo).not.toEqual(esperado);
  // o helper pede a página seguinte enquanto o topo 8 ainda não está garantido
  let pedidos = 0;
  const pedirContando = (c: string | null) => { pedidos++; return pedirPaginaDoServidor(40)(c); };
  expect(await lerPostagensDoInicio(pedirContando, [])).toEqual(esperado);
  expect(pedidos).toBeGreaterThan(1);
  expect(pedidos).toBeLessThanOrEqual(5);
});

test("helper do Início: servidor antigo que devolve array puro é aceito; lista vazia dá lista vazia", async () => {
  const lista = [{ id: "a", tipo: "Twitter", autor: "X", texto: "t", data: "2026-12-01T00:00:00.000Z" }];
  expect(await lerPostagensDoInicio(async () => lista, [])).toEqual(combinarPostagens(lista, []));
  expect(await lerPostagensDoInicio(async () => ({ itens: [], proximoCursor: null }), [])).toEqual([]);
});

test("helper do Início: propriedade — com qualquer mistura de Stories e repetições, o resultado é o da lista inteira", async () => {
  // sequência pseudo-aleatória fixa (nada de acaso no teste)
  let s = 12345;
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let rodada = 0; rodada < 25; rodada++) {
    const n = 20 + Math.floor(rnd() * 160);
    const todosPosts = Array.from({ length: n }, (_, i) => ({
      id: `r${rodada}-${i}`,
      tipo: rnd() < 0.6 ? "Instagram" : "Twitter",
      subtipo: rnd() < 0.5 ? "Story" : undefined,
      autor: `A${Math.floor(rnd() * (rnd() < 0.5 ? 2 : 9))}`,
      texto: "t",
      data: new Date(Date.parse("2026-12-01T00:00:00Z") + (n - i) * 60_000).toISOString(), // já do mais novo ao mais antigo
    }));
    const pedirPagina = async (cursor: string | null) => {
      const ini = cursor ? Number(cursor) : 0;
      const fim = ini + 10; // páginas pequenas para exercitar a continuação
      return { itens: todosPosts.slice(ini, fim), proximoCursor: fim < n ? String(fim) : null };
    };
    const comLimiteMaxPaginas = await lerPostagensDoInicio(pedirPagina, NEWS_AMOSTRA);
    const cheio = combinarPostagens(todosPosts, NEWS_AMOSTRA);
    // a continuação pára no teto de páginas; dentro do teto o resultado tem de ser exato
    if (n <= 50) expect(comLimiteMaxPaginas).toEqual(cheio);
    expect(comLimiteMaxPaginas.length).toBeLessThanOrEqual(8);
  }
});

// ---- I1 (rodada 1): Stories, perfil do artista e link direto buscados pelo que SÃO, não pela página do feed ----
// 60 posts; a primeira página (20) fica cheia de posts mais novos que tudo o que a tela precisa achar.
function postsDoFeedCheio(): string[][] {
  const agora = Date.now();
  const linhas = [CAB_POSTS];
  for (let k = 59; k >= 0; k--) { // k = posição no feed (0 = o mais novo); a aba guarda do mais antigo ao mais novo
    const data = new Date(agora - k * 3 * 60_000).toISOString();
    if (k === 40) linhas.push(post("story-2h", "Instagram", "Kai", data, "Story")); // 40 x 3min = 2h atrás, 40 posts mais novos
    else if (k === 41 || k === 55) linhas.push(post(`rara-${k}`, "Instagram", "Rara", data));
    else linhas.push(post(`p-${k}`, k % 2 ? "Twitter" : "Instagram", "Pitchfork", data));
  }
  linhas.push(post("rara-40b", "Instagram", "Rara", new Date(agora - 40 * 3 * 60_000 - 1000).toISOString())); // ver abaixo: perfil
  return linhas;
}

for (const [nome, preparar] of CAMINHOS) {
  test(`[${nome}] I1: Story de 2h atrás com 40 posts mais novos sai por subtipo+desde, fora da página do feed`, async () => {
    abas.SOCIAL_POSTS = postsDoFeedCheio();
    await preparar();
    const primeira = await pagina("?limite=20");
    expect(primeira.itens.map((x) => x.id)).not.toContain("story-2h"); // a página 1 do feed NÃO traz o Story
    const desde = Date.now() - 24 * 3600_000;
    const s = await pagina(`?rede=Instagram&subtipo=Story&desde=${desde}&ordem=data&limite=100`);
    expect(s.itens.map((x) => x.id)).toEqual(["story-2h"]);
    // desde depois do Story: some (o corte vale)
    const tarde = await pagina(`?subtipo=Story&desde=${Date.now() - 60 * 60_000}&limite=100`);
    expect(tarde.itens).toEqual([]);
  });

  test(`[${nome}] I1: perfil do artista cujo post mais novo é o 42º do feed sai por autor=`, async () => {
    abas.SOCIAL_POSTS = postsDoFeedCheio();
    await preparar();
    const feed = await pagina("?limite=40");
    expect(feed.itens.some((x) => x.autor === "Rara")).toBe(false); // nem 2 páginas do feed mostram a Rara
    const r = await pagina("?autor=Rara&rede=Instagram&limite=100");
    expect(r.itens.map((x) => x.id).sort()).toEqual(["rara-40b", "rara-41", "rara-55"]);
    expect(r.proximoCursor).toBeNull();
  });

  test(`[${nome}] I1: link direto ?postId= do 50º post sai por id=`, async () => {
    abas.SOCIAL_POSTS = postsDoFeedCheio();
    await preparar();
    const alvo = "p-50";
    const feed = await pagina("?limite=40");
    expect(feed.itens.map((x) => x.id)).not.toContain(alvo);
    const um = await pagina(`?id=${alvo}`);
    expect(um.itens.map((x) => x.id)).toEqual([alvo]);
    expect((await pagina("?id=nao-existe")).itens).toEqual([]);
  });
}
