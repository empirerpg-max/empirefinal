import { test, expect } from "bun:test";
import { DEFAULT_HOME_CONFIG, type HomeConfig } from "../src/lib/homeFlags";
import { ordemParaVoce } from "../src/lib/inicio/ordem";

const com = (order: string[], desligar: (keyof HomeConfig["sections"])[] = []): HomeConfig => {
  const sections = structuredClone(DEFAULT_HOME_CONFIG.sections);
  for (const k of desligar) sections[k].enabled = false;
  return { order, sections };
};

test("ordem U8 com o homeFlags padrão", () => {
  expect(ordemParaVoce(DEFAULT_HOME_CONFIG)).toEqual(["banners", "aoVivo", "cronometro", "praFazer", "meusArtistas",
    "lancamentos", "global100", "topPlataformas", "eventos", "ticker", "social", "imprensa"]);
});

test("seção desligada some; ordem do admin vale entre as 4", () => {
  expect(ordemParaVoce(com(DEFAULT_HOME_CONFIG.order, ["billboard"]))).toEqual(["banners", "aoVivo", "cronometro", "praFazer",
    "meusArtistas", "lancamentos", "topPlataformas", "eventos", "ticker", "social", "imprensa"]);
  expect(ordemParaVoce(com(DEFAULT_HOME_CONFIG.order, ["billboard", "topPlataformas", "meusArtistas", "acervoRecente"]))).toEqual([
    "banners", "aoVivo", "cronometro", "praFazer", "meusArtistas", "lancamentos", "eventos", "ticker"]);
  const invertida = [...DEFAULT_HOME_CONFIG.order].reverse();
  const r = ordemParaVoce(com(invertida));
  expect([r[6], r[7], r[10], r[11]]).toEqual(["imprensa", "social", "topPlataformas", "global100"]);
  expect(r.filter((s) => !["imprensa", "social", "topPlataformas", "global100"].includes(s))).toEqual([
    "banners", "aoVivo", "cronometro", "praFazer", "meusArtistas", "lancamentos", "eventos", "ticker"]);
});

test("order salvo incompleto ou com chave estranha não perde seção", () => {
  expect(ordemParaVoce(com(["xyz", "meusArtistas", "acervoRecente"]))).toEqual(ordemParaVoce(DEFAULT_HOME_CONFIG));
  expect(ordemParaVoce(com([]))).toEqual(ordemParaVoce(DEFAULT_HOME_CONFIG));
});
