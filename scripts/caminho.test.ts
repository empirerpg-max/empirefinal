// A entrada da Música do Ano: nada nela pode entregar quem ganhou.
// Uso: bun test scripts/caminho.test.ts
import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import * as P from "../video/src/caminho/planta";
import { ULTIMA, entregues } from "../video/src/caminho/categorias";
import { clipeDe } from "../video/src/categoria/clipes";
import { CATEGORIAS, daCategoria } from "../video/src/categoria/dados";

const { telao, paredes } = entregues();
const campea = clipeDe(ULTIMA, daCategoria(ULTIMA, "Geral").itens.find((i) => i.pos === 1)!.rotulo)!;

test("o telão tem todas as outras categorias, e a que falta fica sem vencedor", () => {
  expect(telao.map((e) => e.categoria)).toEqual(CATEGORIAS.map((c) => c.categoria).filter((c) => c !== ULTIMA));
  expect(telao.length).toBe(53);
  expect(paredes.map((e) => e.categoria)).not.toContain(ULTIMA);
});
test("o clipe da campeã não aparece nítido em lugar nenhum", () => {
  for (const e of [...paredes, ...telao]) if (e.clipe.startsWith(campea)) expect(e.velado).toBe(true);
  expect(paredes.some((e) => e.velado)).toBe(false);
});
test("nas paredes não se repete clipe nem vizinho", () => {
  expect(paredes.length).toBe(2 * P.PARES);
  expect(new Set(paredes.map((e) => e.clipe)).size).toBe(paredes.length);
  for (let i = 1; i < paredes.length; i++) expect(paredes[i]!.artista).not.toBe(paredes[i - 1]!.artista);
});
test("a câmera nunca anda para trás, e para com o telão do tamanho da tela", () => {
  for (let q = 1; q < P.TOTAL; q++) expect(P.olhoEm(q / 30).z).toBeGreaterThanOrEqual(P.olhoEm((q - 1) / 30).z - 1e-6);
  const o = P.olhoEm(P.VARRE);
  expect((P.PERSPECTIVA * P.TELAO_W) / (P.zDoTelao - o.z)).toBeCloseTo(1920, 3);
  expect(Math.abs(o.x) + Math.abs(o.y) + Math.abs(o.giro)).toBeLessThan(0.001);
});
test("cada par apaga na frente da câmera e depois de dar para ler; no escuro só sobra o telão", () => {
  for (let k = 0; k < P.PARES; k++) {
    const t = P.apagaEm(k);
    expect(P.zDoPar(k) - P.olhoEm(t).z).toBeGreaterThan(1500);
    expect(t - P.ACENDE).toBeGreaterThan(1.8);
    expect(P.luzDoPar(P.ESCURO + 0.6, k)).toBeLessThan(0.01);
  }
  expect(P.luzDoTelao(P.ESCURO + 1)).toBe(1);
});
const som = new URL("../video/public/corredor/caminho.m4a", import.meta.url).pathname;
test.skipIf(!existsSync(som))("o som dura o que o vídeo dura (scripts/caminho-trilha.sh)", () => {
  const s = Number(new TextDecoder().decode(Bun.spawnSync(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", som]).stdout));
  expect(Math.abs(s - P.TOTAL / 30)).toBeLessThan(0.1);
});
