import { expect, test } from "bun:test";
import { cadastrarSubstituicao, type DependenciasSubstituir } from "./useSubstituirAlbum";
import type { FaixaAlbum, FormularioSubstituir } from "@/lib/gestao/novoAlbum";

const faixa = (num: number, extra: Partial<FaixaAlbum> = {}): FaixaAlbum => ({ num, titulo: `N${num}`, inedita: true, mediaUrl: `https://a/${num}`, ...extra });
const f: FormularioSubstituir = {
  album: { topicId: "T9", artist: "Taylor Swift", title: "Folklore" },
  novaCapaUrl: "",
  novosEncartesUrls: ["https://enc/atual1"],
  faixas: [faixa(1), faixa(2)],
};
const jog = { nome: "Ana", id: "7" };
const arq = (n: string) => new File(["x"], n);

function deps(resp: { ok: boolean; data: any } | "cai" = { ok: true, data: { success: true, data: {} } }) {
  const enviados: { pasta: string; nome: string }[] = [];
  const postados: { url: string; corpo: any }[] = [];
  const focos: [string, string][] = [];
  const d: DependenciasSubstituir = {
    enviar: async (_f, pasta, nome) => (enviados.push({ pasta, nome }), { url: `https://drive/${pasta}/${enviados.length}`, erro: null }),
    postar: async (url, corpo) => {
      postados.push({ url, corpo });
      if (resp === "cai") throw new Error("Failed to fetch");
      return resp;
    },
    salvarFoco: async (c, p) => void focos.push([c, p]),
  };
  return { d, enviados, postados, focos };
}

test("posta na rota de hoje; num segue 1, 2… (não continua a contagem do álbum) e o corpo não leva disco nem foco", async () => {
  const { d, postados } = deps();
  const r = await cadastrarSubstituicao({ ...f, faixas: [faixa(1, { foco: "BR", disco: 3 }), faixa(2)] }, { capa: null, encartes: [] }, jog, d);
  expect(r).toEqual({ sucesso: "Álbum atualizado com sucesso!", aviso: undefined });
  expect(postados[0].url).toBe("/api/gestao/album/substituir");
  expect(Object.keys(postados[0].corpo)).toEqual(["albumTopicId", "novaCapaUrl", "novosEncartesUrls", "novasFaixas", "nomeJogador", "jogadorId"]);
  expect(postados[0].corpo.albumTopicId).toBe("T9");
  expect(postados[0].corpo.novasFaixas.map((x: any) => x.num)).toEqual([1, 2]);
  expect(postados[0].corpo.novasFaixas[0]).not.toHaveProperty("disco");
  expect(postados[0].corpo.novasFaixas[0]).not.toHaveProperty("foco");
});

test("encarte: o que sobrou do atual vem primeiro, depois os uploads novos; pastas e nomes de hoje", async () => {
  const { d, enviados, postados } = deps();
  await cadastrarSubstituicao(
    { ...f, faixas: [faixa(1, { mediaUrl: undefined, mediaFile: arq("a.mp3") })] },
    { capa: arq("c.jpg"), encartes: [arq("e1.jpg"), arq("e2.jpg")] },
    jog, d,
  );
  expect(enviados.map((e) => e.pasta)).toEqual(["musica", "album", "album", "musicaAudio"]);
  expect(enviados[0].nome).toStartWith("CAPA_ALBUM_Taylor Swift_Folklore_");
  expect(enviados[0].nome).toEndWith(".jpg");
  expect(enviados[1].nome).toStartWith("ENCARTE_1_Taylor Swift_Folklore_");
  expect(enviados[2].nome).toStartWith("ENCARTE_2_Taylor Swift_Folklore_");
  expect(enviados[3].nome).toStartWith("AUDIO_Taylor Swift_N1_");
  expect(enviados[3].nome).not.toContain(".");
  expect(postados[0].corpo.novaCapaUrl).toBe("https://drive/musica/1");
  expect(postados[0].corpo.novosEncartesUrls).toEqual(["https://enc/atual1", "https://drive/album/2", "https://drive/album/3"]);
  expect(postados[0].corpo.novasFaixas[0].mediaUrl).toBe("https://drive/musicaAudio/4");
});

test("encarte atual esvaziado na tela: só os novos vão no POST (nunca upload cego que substitui tudo)", async () => {
  const { d, postados } = deps();
  await cadastrarSubstituicao({ ...f, novosEncartesUrls: [] }, { capa: null, encartes: [arq("e.jpg")] }, jog, d);
  expect(postados[0].corpo.novosEncartesUrls).toEqual(["https://drive/album/1"]);
});

test("link da nova capa vence o arquivo, e 0 faixas novas é válido", async () => {
  const { d, enviados, postados } = deps();
  await cadastrarSubstituicao({ ...f, novaCapaUrl: "https://link/capa", faixas: [] }, { capa: arq("c.jpg"), encartes: [] }, jog, d);
  expect(enviados).toHaveLength(0);
  expect(postados[0].corpo.novaCapaUrl).toBe("https://link/capa");
  expect(postados[0].corpo.novasFaixas).toEqual([]);
});

test("foco das faixas novas: sempre disco 1, casado pelo Código único devolvido", async () => {
  const single = (n: number) => faixa(n, { abrirTopico: true, tipoSingle: "LEAD SINGLE", foco: "BR", disco: 2 });
  const { d, focos } = deps({
    ok: true,
    data: { success: true, data: { codigosFaixasIneditas: [{ num: 2, disco: 1, titulo: "N2", codigoUnico: "EMP002" }] } },
  });
  const r = await cadastrarSubstituicao({ ...f, faixas: [faixa(1), single(2)] }, { capa: null, encartes: [] }, jog, d);
  expect(focos).toEqual([["EMP002", "BR"]]);
  expect((r as any).aviso).toBeUndefined();
  const sem = deps();
  const r2 = await cadastrarSubstituicao({ ...f, faixas: [single(1)] }, { capa: null, encartes: [] }, jog, sem.d);
  expect((r2 as any).aviso).toBe("Música registrada, mas o foco não foi salvo. Defina na edição.");
});

test("envio que falha: erro e nenhum POST; POST recusado ou que não chega: devolve o erro", async () => {
  const original = console.error;
  console.error = () => {}; // o catch registra o erro, como a tela de hoje
  const a = deps();
  a.d.enviar = async () => ({ url: null, erro: null });
  const r = await cadastrarSubstituicao(f, { capa: arq("c.jpg"), encartes: [] }, jog, a.d);
  expect("erro" in r && r.erro).toContain("tentativas esgotadas");
  expect(a.postados).toHaveLength(0);
  expect(await cadastrarSubstituicao(f, { capa: null, encartes: [] }, jog, deps({ ok: false, data: { error: "Álbum não encontrado" } }).d)).toEqual({ erro: "Álbum não encontrado" });
  expect(await cadastrarSubstituicao(f, { capa: null, encartes: [] }, jog, deps("cai").d)).toEqual({ erro: "Failed to fetch" });
  console.error = original;
});

test("o progresso do áudio chama a faixa pelo número da tela (#13), mas o num do POST segue 1", async () => {
  const { d, postados } = deps();
  d.enviar = async (_f, _p, _n, aoAndar) => (aoAndar?.({ pct: 50, gravando: false }), { url: "https://drive/a", erro: null });
  const rotulos: string[] = [];
  await cadastrarSubstituicao(
    { ...f, faixas: [faixa(1, { mediaUrl: undefined, mediaFile: arq("a.mp3") })] },
    { capa: null, encartes: [] },
    jog, d, (e) => rotulos.push(e.rotulo), 12,
  );
  expect(rotulos.every((r) => r === "Enviando o áudio da nova faixa #13")).toBe(true);
  expect(rotulos.length).toBeGreaterThan(0);
  expect(postados[0].corpo.novasFaixas[0].num).toBe(1);
  const sem: string[] = [];
  await cadastrarSubstituicao({ ...f, faixas: [faixa(1, { mediaUrl: undefined, mediaFile: arq("a.mp3") })] }, { capa: null, encartes: [] }, jog, { ...d }, (e) => sem.push(e.rotulo));
  expect(sem[0]).toBe("Enviando o áudio da nova faixa #1"); // contagem desconhecida
});
