// O que pode (e o que NÃO pode) ficar guardado na borda para o tópico do Fórum.
//
// POR QUE EXISTE (dono, 10/12: "teve um momento que a música TIED TO THE DEVIL retornou como sem áudio e atualizei e
// retornou com"): a borda guardava qualquer resposta de status 200, inclusive a do caminho degradado — que sai sem
// áudio e sem letra. Uma montagem ruim virava a resposta de TODO MUNDO naquele datacenter pela janela inteira; por
// isso o defeito parecia aleatório e por isso atualizar "consertava". Resposta degradada não pode entrar.
//
// Uso: bun test scripts/borda-topico.test.ts
import { beforeEach, describe, expect, it } from "bun:test";

const guardadas = new Map<string, Response>();
(globalThis as Record<string, unknown>).caches = {
  default: {
    match: async (req: Request) => guardadas.get(req.url),
    put: async (req: Request, res: Response) => void guardadas.set(req.url, res),
    delete: async (req: Request) => guardadas.delete(req.url),
  },
};

const {
  CABECALHO_PRONTA,
  chaveDoTopico,
  esquecerRespostaDoTopico,
  guardarRespostaDoTopico,
  respostaDeTopicoPronta,
  respostaGuardadaDoTopico,
} = await import("../backend/src/services/cacheRespostaTopico");

const degradada = (corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status: 200, headers: { "Content-Type": "application/json" } });

beforeEach(() => guardadas.clear());

describe("só resposta inteira fica guardada", () => {
  it("resposta do caminho rápido (marcada) entra", async () => {
    await guardarRespostaDoTopico("musicas", "t1", respostaDeTopicoPronta({ success: true }));
    expect(guardadas.size).toBe(1);
  });

  it("resposta 200 do caminho degradado (sem marca) NÃO entra", async () => {
    await guardarRespostaDoTopico("musicas", "t1", degradada({ success: true, data: { media: {} } }));
    expect(guardadas.size).toBe(0);
  });

  it("a marca nunca chega ao jogador", async () => {
    const r = await guardarRespostaDoTopico("musicas", "t1", respostaDeTopicoPronta({ success: true }));
    expect(r.headers.get(CABECALHO_PRONTA)).toBeNull();
    expect(r.headers.get("Cache-Control")).toBe("no-store");
  });

  it("nem na cópia guardada (senão ela voltaria marcada e se guardaria sozinha de novo)", async () => {
    await guardarRespostaDoTopico("musicas", "t1", respostaDeTopicoPronta({ success: true }));
    expect(guardadas.get(chaveDoTopico("musicas", "t1").url)?.headers.get(CABECALHO_PRONTA)).toBeNull();
  });

  it("o que foi guardado é servido de volta, marcado como vindo da borda", async () => {
    await guardarRespostaDoTopico("musicas", "t1", respostaDeTopicoPronta({ success: true, data: { ok: 1 } }));
    const servida = await respostaGuardadaDoTopico("musicas", "t1");
    expect(servida?.headers.get("x-cache")).toBe("borda");
    expect(await servida!.json()).toEqual({ success: true, data: { ok: 1 } } as never);
  });

  it("depois de comentar, o tópico é esquecido (a próxima abertura monta de novo)", async () => {
    await guardarRespostaDoTopico("musicas", "t1", respostaDeTopicoPronta({ success: true }));
    await esquecerRespostaDoTopico("t1");
    expect(await respostaGuardadaDoTopico("musicas", "t1")).toBeNull();
  });
});
