import { test, expect } from "bun:test";
import {
  limitesSemanaEmpire,
  rotuloSemana,
  textoFechaEm,
  ajustarRelogio,
  agoraCorrigido,
} from "../src/lib/semana";

test("limitesSemanaEmpire: virada na quarta 00:00 de Brasília", () => {
  const l = limitesSemanaEmpire(Date.UTC(2026, 10, 25, 3, 0, 0));
  expect(l.inicioMs).toBe(Date.UTC(2026, 10, 25, 3, 0, 0));
  expect(l.fimMs).toBe(Date.UTC(2026, 11, 2, 3, 0, 0));
  const antes = limitesSemanaEmpire(Date.UTC(2026, 10, 25, 2, 59, 59));
  expect(antes.inicioMs).toBe(Date.UTC(2026, 10, 18, 3, 0, 0));
  expect(antes.fimMs).toBe(Date.UTC(2026, 10, 25, 3, 0, 0));
});

test("rotuloSemana termina na terça", () => {
  expect(rotuloSemana(Date.UTC(2026, 10, 28, 15, 0, 0))).toBe("Semana 25/11 – 01/12");
});

test("textoFechaEm: dias e contagem regressiva nas últimas 24h", () => {
  expect(textoFechaEm((6 * 24 + 8) * 3600e3 + 6 * 60e3)).toEqual({ texto: "6d 08h 06min", urgente: false });
  expect(textoFechaEm(5 * 3600e3 + 12 * 60e3 + 33e3)).toEqual({ texto: "05:12:33", urgente: true });
  expect(textoFechaEm(24 * 3600e3).urgente).toBe(true);
});

test("ajustarRelogio guarda a diferença com o servidor", () => {
  const T = Date.now();
  ajustarRelogio(new Date(T + 2 * 3600e3).toUTCString(), T);
  expect(Math.abs(agoraCorrigido() - Date.now() - 2 * 3600e3)).toBeLessThanOrEqual(1000);
  ajustarRelogio(null, T);
  expect(Math.abs(agoraCorrigido() - Date.now() - 2 * 3600e3)).toBeLessThanOrEqual(1000);
  ajustarRelogio("lixo", T);
  expect(Math.abs(agoraCorrigido() - Date.now() - 2 * 3600e3)).toBeLessThanOrEqual(1000);
});
