import { describe, expect, test } from "bun:test";
import { enviarParaDrive, fatia, linkDoUpload, lerCorpo, postarComProgresso, type Andamento } from "./envioComProgresso";

/** XMLHttpRequest de mentira: guarda o que foi enviado e deixa o teste disparar os eventos. */
function fingirXhr(resposta: { status: number; texto: string }) {
  const chamadas: any = { aberto: null as any, cabecalhos: {} as Record<string, string>, corpo: null as any };
  let instancia: any = null;
  class Falso {
    upload: any = {};
    status = 0;
    responseText = "";
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    onabort: (() => void) | null = null;
    open(metodo: string, url: string) { chamadas.aberto = [metodo, url]; }
    setRequestHeader(k: string, v: string) { chamadas.cabecalhos[k] = v; }
    send(corpo: any) { chamadas.corpo = corpo; instancia = this; }
    /** O teste chama isto para simular o navegador subindo os bytes. */
    subir(loaded: number, total: number) { this.upload.onprogress?.({ lengthComputable: true, loaded, total } as any); }
    terminar() { this.upload.onload?.(); this.status = resposta.status; this.responseText = resposta.texto; this.onload?.(); }
    cair() { this.onerror?.(); }
  }
  (globalThis as any).XMLHttpRequest = Falso;
  return { chamadas, pegar: () => instancia };
}

describe("porcentagem real do envio", () => {
  test("a barra anda com os bytes que saíram, e 100% já é 'gravando' (ainda não está no Drive)", async () => {
    const f = fingirXhr({ status: 200, texto: '{"success":true,"data":{"fileUrl":"x"}}' });
    const vistos: Andamento[] = [];
    const p = postarComProgresso("/api/gestao/upload", "corpo", { aoAndar: (a) => vistos.push(a) });
    const x = f.pegar();
    x.subir(0, 1000);
    x.subir(250, 1000);
    x.subir(1000, 1000);
    x.terminar();
    await p;
    expect(vistos.map((v) => v.pct)).toEqual([0, 0, 25, 100, 100]);
    expect(vistos.filter((v) => v.gravando).length).toBe(2); // o 100% do progresso e o onload
    expect(vistos.find((v) => v.pct === 25)!.gravando).toBe(false);
  });

  test("tamanho desconhecido não mexe a barra (nada de fingir andamento)", async () => {
    const f = fingirXhr({ status: 200, texto: "{}" });
    const vistos: Andamento[] = [];
    const p = postarComProgresso("/u", "c", { aoAndar: (a) => vistos.push(a) });
    const x = f.pegar();
    x.upload.onprogress?.({ lengthComputable: false, loaded: 10, total: 0 } as any);
    x.terminar();
    await p;
    expect(vistos.map((v) => v.pct)).toEqual([0, 100]);
  });

  test("status de erro VOLTA (não rejeita): quem chama decide tentar o outro jeito", async () => {
    const f = fingirXhr({ status: 500, texto: "erro" });
    const p = postarComProgresso("/u", "c");
    f.pegar().terminar();
    expect(await p).toEqual({ status: 500, texto: "erro" });
  });

  test("conexão caindo rejeita com motivo legível", async () => {
    const f = fingirXhr({ status: 0, texto: "" });
    const p = postarComProgresso("/u", "c");
    f.pegar().cair();
    expect(p).rejects.toThrow("A conexão caiu durante o envio.");
  });

  test("manda o corpo e os cabeçalhos que recebeu, por POST, na url pedida", async () => {
    const f = fingirXhr({ status: 200, texto: "{}" });
    const p = postarComProgresso("/api/gestao/upload", "o-corpo", { cabecalhos: { "Content-Type": "application/json" } });
    f.pegar().terminar();
    await p;
    expect(f.chamadas.aberto).toEqual(["POST", "/api/gestao/upload"]);
    expect(f.chamadas.cabecalhos).toEqual({ "Content-Type": "application/json" });
    expect(f.chamadas.corpo).toBe("o-corpo");
  });
});

describe("link e corpo da resposta", () => {
  test("acha o link do upload; sem link devolve null (não inventa sucesso)", () => {
    expect(linkDoUpload({ data: { fileUrl: "https://drive/x" } })).toBe("https://drive/x");
    expect(linkDoUpload({ data: { fileUrl: "" } })).toBe(null);
    expect(linkDoUpload({ success: true })).toBe(null);
    expect(linkDoUpload(null)).toBe(null);
  });
  test("resposta que não é JSON (HTML de proxy, corpo vazio) vira null, não exceção", () => {
    expect(lerCorpo("<html>")).toBe(null);
    expect(lerCorpo("")).toBe(null);
    expect(lerCorpo('{"a":1}')).toEqual({ a: 1 });
  });
});

describe("vários arquivos numa barra só", () => {
  test("a fila de N vira uma barra que só anda para a frente", () => {
    expect(fatia(0, 3, { pct: 0, gravando: false }).pct).toBe(0);
    expect(fatia(0, 3, { pct: 100, gravando: true }).pct).toBe(33);
    expect(fatia(1, 3, { pct: 50, gravando: false }).pct).toBe(50);
    expect(fatia(2, 3, { pct: 100, gravando: true }).pct).toBe(100);
  });
  test("só a última do lote pode dizer 'gravando' (as outras ainda têm arquivo por subir)", () => {
    expect(fatia(0, 3, { pct: 100, gravando: true }).gravando).toBe(false);
    expect(fatia(2, 3, { pct: 100, gravando: true }).gravando).toBe(true);
  });
  test("um arquivo só: a fatia é a barra inteira", () => {
    expect(fatia(0, 1, { pct: 42, gravando: false })).toEqual({ pct: 42, gravando: false });
  });
});

describe("método", () => {
  test("PUT quando pedido (a capa vai no PUT /api/editar), POST por padrão", async () => {
    const f = fingirXhr({ status: 200, texto: "{}" });
    const p = postarComProgresso("/api/editar", "c", { metodo: "PUT" });
    f.pegar().terminar();
    await p;
    expect(f.chamadas.aberto).toEqual(["PUT", "/api/editar"]);
  });
});

describe("enviarParaDrive", () => {
  test("monta o FormData com arquivo, nome e pasta, e devolve o link", async () => {
    const f = fingirXhr({ status: 200, texto: '{"success":true,"data":{"fileUrl":"https://drive/a"}}' });
    const arquivo = new File(["x"], "foto.png", { type: "image/png" });
    const p = enviarParaDrive(arquivo, "socialAvatars");
    f.pegar().terminar();
    expect(await p).toEqual({ url: "https://drive/a", erro: null });
    const fd = f.chamadas.corpo as FormData;
    expect(fd.get("fileName")).toBe("foto.png");
    expect(fd.get("folderType")).toBe("socialAvatars");
    expect((fd.get("file") as File).name).toBe("foto.png"); // o FormData guarda uma cópia, não a mesma instância
  });

  test("nome próprio vence o do arquivo", async () => {
    const f = fingirXhr({ status: 200, texto: '{"success":true,"data":{"fileUrl":"u"}}' });
    const p = enviarParaDrive(new File(["x"], "sem-graca.png"), "socialNews", { nome: "capa-da-materia.png" });
    f.pegar().terminar();
    await p;
    expect((f.chamadas.corpo as FormData).get("fileName")).toBe("capa-da-materia.png");
  });

  test("sem link devolve o motivo do servidor, e nunca finge sucesso", async () => {
    const f = fingirXhr({ status: 500, texto: '{"error":"arquivo grande demais"}' });
    const p = enviarParaDrive(new File(["x"], "a.png"), "socialNews");
    f.pegar().terminar();
    expect(await p).toEqual({ url: null, erro: "arquivo grande demais" });
  });

  test("conexão caindo vira erro legível, não exceção solta", async () => {
    const f = fingirXhr({ status: 0, texto: "" });
    const p = enviarParaDrive(new File(["x"], "a.png"), "socialNews");
    f.pegar().cair();
    expect(await p).toEqual({ url: null, erro: "A conexão caiu durante o envio." });
  });
});
