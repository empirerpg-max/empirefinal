import { expect, test } from "bun:test";
import { conferirArquivoVideo, erroFormatoVideo } from "./formatoVideo";

const bytes = (t: string) => new TextEncoder().encode(t);

test("o clipe em AVI (caso Obsession) é barrado, com o que fazer", () => {
  for (const a of [{ name: "obsession.avi", type: "video/avi" }, { name: "OBSESSION.AVI", type: "" }, { name: "x", type: "video/x-msvideo" }]) {
    expect(erroFormatoVideo(a)).toContain("Converta para MP4");
  }
});
test("outros formatos que o navegador não toca", () => {
  for (const n of ["a.wmv", "a.mkv", "a.flv", "a.mpg", "a.mpeg", "a.rmvb", "a.vob"]) expect(erroFormatoVideo({ name: n, type: "" })).not.toBeNull();
  expect(erroFormatoVideo({ name: "sem-extensao", type: "" })).not.toBeNull();
});
test("MP4, M4V, WebM e MOV (iPhone) passam", () => {
  for (const [name, type] of [["a.mp4", "video/mp4"], ["A.MP4", ""], ["a.m4v", "video/x-m4v"], ["a.webm", "video/webm"], ["IMG_1.MOV", "video/quicktime"], ["VIDEO_Ana_Sr. X_1797", "video/mp4"]]) {
    expect(erroFormatoVideo({ name, type })).toBeNull();
  }
});
test("AVI só renomeado para .mp4 também é barrado; MP4 de verdade passa", async () => {
  expect(await conferirArquivoVideo(new File([bytes("RIFF1234AVI LIST")], "clipe.mp4", { type: "video/mp4" }))).toContain("AVI");
  expect(await conferirArquivoVideo(new File([bytes("\0\0\0 ftypisom....")], "clipe.mp4", { type: "video/mp4" }))).toBeNull();
});
