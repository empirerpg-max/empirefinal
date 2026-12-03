import { test, expect } from "bun:test";
import { registrarDataServidor, agoraServidor, zerarRelogio, maxAgePositivo } from "../src/lib/relogio";

test("usa a diferença do cabeçalho Date", () => {
  zerarRelogio();
  const local = Date.UTC(2026, 11, 1, 18, 0, 0); // relógio do celular 3 h adiantado
  registrarDataServidor("Tue, 01 Dec 2026 15:00:00 GMT", local);
  expect(agoraServidor(local + 5000)).toBe(Date.UTC(2026, 11, 1, 15, 0, 5));
});

test("cabeçalho inválido não muda nada", () => {
  zerarRelogio();
  registrarDataServidor("ontem", 1000);
  expect(agoraServidor(1000)).toBe(1000);
  registrarDataServidor(null, 1000);
  expect(agoraServidor(1000)).toBe(1000);
});

test("resposta com max-age positivo (pode ter vindo do cache do navegador) é ignorada", () => {
  zerarRelogio();
  const local = Date.UTC(2026, 11, 3, 12, 0, 0);
  registrarDataServidor("Thu, 03 Dec 2026 12:00:00 GMT", local, "no-store");
  // getChart da semana passada guardado ontem: Date velho, max-age de 1 dia
  registrarDataServidor("Wed, 02 Dec 2026 09:00:00 GMT", local + 1000, "public, max-age=86400");
  registrarDataServidor("Wed, 02 Dec 2026 09:00:00 GMT", local + 1000, "public, s-maxage=60, max-age=604800, immutable");
  expect(agoraServidor(local + 2000)).toBe(local + 2000);
});

test("max-age=0 e sem Cache-Control continuam valendo", () => {
  zerarRelogio();
  const local = Date.UTC(2026, 11, 3, 12, 0, 0);
  registrarDataServidor("Thu, 03 Dec 2026 15:00:00 GMT", local, "private, max-age=0");
  expect(agoraServidor(local)).toBe(local + 3 * 3600_000);
  registrarDataServidor("Thu, 03 Dec 2026 16:00:00 GMT", local, null);
  expect(agoraServidor(local)).toBe(local + 4 * 3600_000);
});

test("Date mais de 60 s mais velho que o último registrado é ignorado; até 60 s vale", () => {
  zerarRelogio();
  const local = Date.UTC(2026, 11, 3, 12, 0, 0);
  registrarDataServidor("Thu, 03 Dec 2026 12:00:00 GMT", local);
  registrarDataServidor("Thu, 03 Dec 2026 10:00:00 GMT", local + 1000); // velho: fica
  expect(agoraServidor(local + 1000)).toBe(local + 1000);
  registrarDataServidor("Thu, 03 Dec 2026 11:59:30 GMT", local + 1000); // 30 s: aceito
  expect(agoraServidor(local + 1000)).toBe(local - 30_000);
});

test("relógio do aparelho que pula pra frente não trava o registro", () => {
  zerarRelogio();
  const local = Date.UTC(2026, 11, 3, 12, 0, 0);
  registrarDataServidor("Thu, 03 Dec 2026 12:00:00 GMT", local);
  const localPulou = local + 3600_000 + 10_000; // aparelho adiantou 1 h
  registrarDataServidor("Thu, 03 Dec 2026 12:00:10 GMT", localPulou);
  expect(agoraServidor(localPulou)).toBe(Date.UTC(2026, 11, 3, 12, 0, 10));
});

test("maxAgePositivo lê o Cache-Control", () => {
  expect(maxAgePositivo("public, max-age=86400")).toBe(true);
  expect(maxAgePositivo("Public, Max-Age=\"10\"")).toBe(true);
  expect(maxAgePositivo("max-age=0")).toBe(false);
  expect(maxAgePositivo("no-store")).toBe(false);
  expect(maxAgePositivo(null)).toBe(false);
  expect(maxAgePositivo("s-maxage=60")).toBe(false);
});
