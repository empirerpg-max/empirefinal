import { expect, test } from "bun:test";
import { cadastrarAlbum, gravarFocosFaixas, type DependenciasAlbum } from "./useNovoAlbum";
import { emptyExtraMaterialEditorValue } from "@/components/EmpirePlay/ExtraMaterial";
import type { FaixaAlbum, FormularioAlbum } from "@/lib/gestao/novoAlbum";

const faixa = (num: number, extra: Partial<FaixaAlbum> = {}): FaixaAlbum => ({ num, titulo: `F${num}`, inedita: true, mediaUrl: `https://a/${num}`, ...extra });
const f: FormularioAlbum = {
  artista: "Taylor Swift", titulo: "Folklore", tipo: "Álbum", capaUrl: "", encartesUrls: [],
  retroativo: false, dataRetroativo: "", faixas: [faixa(1), faixa(2)],
};
const vazio = { capa: null, encartes: [], extra: emptyExtraMaterialEditorValue() };
const jog = { nome: "Ana", id: "7" };

function deps(resp: { ok: boolean; data: any } | "cai" = { ok: true, data: { success: true, data: { codigoUnico: "EMPALBM001" } } }, focoFalha = false) {
  const enviados: { pasta: string; nome: string }[] = [];
  const postados: { url: string; corpo: any }[] = [];
  const focos: [string, string][] = [];
  const extras: string[] = [];
  const d: DependenciasAlbum = {
    enviar: async (_f, pasta, nome) => (enviados.push({ pasta, nome }), { url: `https://drive/${pasta}/${enviados.length}`, erro: null }),
    postar: async (url, corpo) => {
      postados.push({ url, corpo });
      if (resp === "cai") throw new Error("Failed to fetch");
      return resp;
    },
    salvarExtras: async (c) => void extras.push(c),
    salvarFoco: async (c, p) => {
      if (focoFalha) throw new Error("x");
      focos.push([c, p]);
    },
  };
  return { d, enviados, postados, focos, extras };
}
const arq = (n: string) => new File(["x"], n);

test("publica no endpoint de hoje e sobe capa, encartes e áudios nessa ordem, com as pastas de hoje", async () => {
  const { d, enviados, postados } = deps();
  const r = await cadastrarAlbum(
    { ...f, faixas: [faixa(1, { mediaUrl: undefined, mediaFile: arq("a.mp3") }), faixa(2)] },
    { ...vazio, capa: arq("c.jpg"), encartes: [arq("e1.jpg"), arq("e2.jpg")] },
    jog, d,
  );
  expect(r).toEqual({ sucesso: "Álbum e faixas publicados com sucesso!", aviso: undefined });
  expect(enviados.map((e) => e.pasta)).toEqual(["musica", "album", "album", "musicaAudio"]);
  expect(enviados[0].nome).toStartWith("CAPA_ALBUM_Taylor Swift_Folklore_");
  expect(enviados[1].nome).toStartWith("ENCARTE_1_Taylor Swift_Folklore_");
  expect(enviados[3].nome).toStartWith("AUDIO_Taylor Swift_F1_");
  expect(postados).toHaveLength(1);
  expect(postados[0].url).toBe("/api/gestao/album");
  expect(postados[0].corpo.capaUrl).toBe("https://drive/musica/1");
  expect(postados[0].corpo.encartesUrls).toEqual(["https://drive/album/2", "https://drive/album/3"]);
  expect(postados[0].corpo.faixas[0].mediaUrl).toBe("https://drive/musicaAudio/4");
  expect(postados[0].corpo.faixas[1].mediaUrl).toBe("https://a/2");
});

test("link de capa colado vale mais que o arquivo: a capa nem sobe", async () => {
  const { d, enviados, postados } = deps();
  await cadastrarAlbum({ ...f, capaUrl: "https://link/capa" }, { ...vazio, capa: arq("c.jpg") }, jog, d);
  expect(enviados).toHaveLength(0);
  expect(postados[0].corpo.capaUrl).toBe("https://link/capa");
});

test("envio que falha: erro, nenhum POST e o seguinte não é tentado", async () => {
  const { d, enviados, postados } = deps();
  d.enviar = async (_f, pasta, nome) => (enviados.push({ pasta, nome }), { url: null, erro: null });
  const r = await cadastrarAlbum(f, { ...vazio, capa: arq("c.jpg"), encartes: [arq("e.jpg")] }, jog, d);
  expect("erro" in r && r.erro).toContain("tentativas esgotadas");
  expect(enviados).toHaveLength(1);
  expect(postados).toHaveLength(0);
});

test("POST recusado ou que nem chega: devolve o erro, sem foco e sem extras", async () => {
  const original = console.error;
  console.error = () => {}; // o catch registra o erro, como a tela de hoje
  const a = deps({ ok: false, data: { success: false, error: "Álbum duplicado" } });
  expect(await cadastrarAlbum(f, vazio, jog, a.d)).toEqual({ erro: "Álbum duplicado" });
  const b = deps("cai");
  expect(await cadastrarAlbum(f, vazio, jog, b.d)).toEqual({ erro: "Failed to fetch" });
  console.error = original;
  expect(a.focos.length + b.focos.length + a.extras.length + b.extras.length).toBe(0);
});

test("o foco das faixas que saíram como single é gravado com o Código único devolvido, por disco + num + título", async () => {
  const single = (n: number, extra: Partial<FaixaAlbum> = {}) => faixa(n, { abrirTopico: true, tipoSingle: "LEAD SINGLE", foco: "BR", ...extra });
  const { d, focos } = deps({
    ok: true,
    data: { success: true, data: { codigoUnico: "A", codigosFaixasIneditas: [
      { num: 1, disco: 2, titulo: "F2", codigoUnico: "EMP002" },
      { num: 1, disco: 1, titulo: "F1", codigoUnico: "EMP001" },
    ] } },
  });
  const r = await cadastrarAlbum(
    { ...f, tipo: "Deluxe", faixas: [single(1, { disco: 1 }), single(2, { disco: 2 }), faixa(3)] },
    vazio, jog, d,
  );
  expect(focos.sort()).toEqual([["EMP001", "BR"], ["EMP002", "BR"]]);
  expect((r as any).aviso).toBeUndefined();
});

test("foco que não grava avisa, e o álbum continua publicado", async () => {
  const { d } = deps(undefined, true);
  const r = await cadastrarAlbum({ ...f, faixas: [faixa(1, { abrirTopico: true, tipoSingle: "AVULSO", foco: "BR" })] }, vazio, jog, d);
  expect(r).toEqual({ sucesso: "Álbum e faixas publicados com sucesso!", aviso: "Música registrada, mas o foco não foi salvo. Defina na edição." });
});

test("retroativo não grava foco e a mensagem é a do retroativo", async () => {
  const { d, focos } = deps();
  const r = await cadastrarAlbum(
    { ...f, retroativo: true, dataRetroativo: "2019-05-01", faixas: [faixa(1, { abrirTopico: true, tipoSingle: "AVULSO", foco: "BR" })] },
    vazio, jog, d,
  );
  expect(focos).toHaveLength(0);
  expect((r as any).sucesso).toStartWith("Álbum retroativo publicado!");
});

test("faixas que o backend não gravou viram aviso junto do sucesso", async () => {
  const { d } = deps({ ok: true, data: { success: true, data: { faixasIneditasEsperadas: 12, faixasIneditasGravadas: 5 } } });
  const r = await cadastrarAlbum(f, vazio, jog, d);
  expect((r as any).sucesso).toBe(
    "Álbum e faixas publicados com sucesso! ATENÇÃO: 7 de 12 faixa(s) inédita(s) não foram gravadas (provável limite da API do Sheets) — confira quais faltaram e tente de novo.",
  );
});

test("botões do tópico só são salvos quando algum está ativo, e só o que está ativo", async () => {
  const a = deps();
  await cadastrarAlbum(f, vazio, jog, a.d);
  expect(a.extras).toHaveLength(0);
  const b = deps();
  let salvo: any = null;
  b.d.salvarExtras = async (_c, e) => void (salvo = e);
  await cadastrarAlbum(f, { ...vazio, extra: { ...emptyExtraMaterialEditorValue(), infoAtivo: true, info: "oi", shopAtivo: false, shop: [{ nome: "x", url: "y" } as any] } }, jog, b.d);
  expect(salvo.info).toBe("oi");
  expect(salvo.shop).toEqual([]);
});

test("Deluxe → EP: o POST não leva disco 2 mesmo que a tela tenha esquecido de limpar", async () => {
  const { d, postados } = deps();
  await cadastrarAlbum({ ...f, tipo: "EP", faixas: [faixa(1, { disco: 1 }), faixa(2, { disco: 2 })] }, vazio, jog, d);
  expect(postados[0].corpo.faixas.map((x: any) => [x.disco, x.num])).toEqual([[1, 1], [1, 2]]);
});

test("gravarFocosFaixas conta as faixas sem Código único como falha", async () => {
  const falhas = await gravarFocosFaixas([{ num: 1, disco: 1, titulo: "A", foco: "BR" }], [], async () => {});
  expect(falhas).toBe(1);
});
