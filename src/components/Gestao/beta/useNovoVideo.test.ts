import { expect, test } from "bun:test";
import { cadastrarVideo, type DependenciasCadastro } from "./useNovoVideo";
import type { FormularioVideo } from "@/lib/gestao/novoVideo";

const f: FormularioVideo = {
  artista: "Taylor Swift", titulo: "Clipe", categoria: "Music Video", dataAntiga: "", noPrograma: false,
  dataPrograma: "", musicas: [{ id: "1", artist: "Taylor Swift", title: "Anti-Hero" }], descricao: "",
  participantes: [], capaUrl: "", mediaUrl: "",
};
const VIDEO = () => new File(["x"], "a.mp4", { type: "video/mp4" });
const LINK = "https://drive.google.com/file/d/ABCDEFGHIJKLMNOPQRSTUVWXYZ0123/view?usp=drivesdk";

function deps(post: { ok: boolean; data: any } | "cai") {
  const descartados: string[] = [];
  const postados: { url: string; corpo: Record<string, unknown> }[] = [];
  const d: DependenciasCadastro = {
    enviarCapa: async () => ({ url: "https://drive/capa", erro: null }),
    enviarVideo: async () => LINK,
    descartar: async (l) => void descartados.push(l),
    postar: async (url, corpo) => {
      postados.push({ url, corpo });
      if (post === "cai") throw new Error("Failed to fetch");
      return post;
    },
  };
  return { d, descartados, postados };
}

test("POST recusado depois de o vídeo subir: o arquivo enviado é descartado", async () => {
  const { d, descartados, postados } = deps({ ok: false, data: { success: false, error: "Music Video só aceita 1 música" } });
  const r = await cadastrarVideo(f, { capa: null, media: VIDEO(), linkMedia: "" }, { nome: "J" }, d);
  expect(r).toEqual({ erro: "Music Video só aceita 1 música" });
  expect(postados).toHaveLength(1);
  expect(descartados).toEqual([LINK]);
});

test("POST que nem chega ao servidor depois de o vídeo subir: também descarta", async () => {
  const { d, descartados } = deps("cai");
  const r = await cadastrarVideo(f, { capa: null, media: VIDEO(), linkMedia: "" }, { nome: "J" }, d);
  expect(r).toEqual({ erro: "Failed to fetch" });
  expect(descartados).toEqual([LINK]);
});

test("POST com sucesso: nada é descartado, e vai para a rota e com o corpo certos", async () => {
  const { d, descartados, postados } = deps({ ok: true, data: { success: true } });
  const r = await cadastrarVideo(f, { capa: null, media: VIDEO(), linkMedia: "" }, { nome: "J" }, d);
  expect(r).toEqual({ sucesso: "Music Video publicado com sucesso!" });
  expect(descartados).toEqual([]);
  expect(postados[0].url).toBe("/api/gestao/video");
  expect(postados[0].corpo.mediaUrl).toBe(LINK);
  expect(postados[0].corpo.capaUrl).toBe("");
});

test("só link colado e POST recusado: não há arquivo nosso para descartar", async () => {
  const { d, descartados } = deps({ ok: false, data: { success: false } });
  const r = await cadastrarVideo(f, { capa: null, media: null, linkMedia: "https://youtu.be/x" }, { nome: "J" }, d);
  expect(r).toEqual({ erro: "Erro ao registrar vídeo." });
  expect(descartados).toEqual([]);
});

test("o vídeo falha ao subir: sem POST e sem descarte", async () => {
  const { d, descartados, postados } = deps({ ok: true, data: { success: true } });
  d.enviarVideo = async () => { throw new Error("A conexão caiu"); };
  const r = await cadastrarVideo(f, { capa: null, media: VIDEO(), linkMedia: "" }, { nome: "J" }, d);
  expect(r).toEqual({ erro: "A conexão caiu" });
  expect(postados).toHaveLength(0);
  expect(descartados).toEqual([]);
});

test("com programa: vai para a fila de pendentes e o aviso do servidor entra na mensagem", async () => {
  const { d, postados } = deps({ ok: true, data: { success: true, data: { warning: "sem música" } } });
  const r = await cadastrarVideo(
    { ...f, categoria: "Comercial", noPrograma: true, dataPrograma: "2026-12-20" },
    { capa: null, media: null, linkMedia: "" }, { nome: "J" }, d,
  );
  expect(postados[0].url).toBe("/api/gestao/video-empire-tv-pendente");
  expect(r).toEqual({ sucesso: "Vídeo enviado! Fica pendente até o Admin da Empire TV liberar o tópico. ⚠️ sem música" });
});
