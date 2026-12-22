import { test, expect } from "bun:test";
import { limitesSemana, semanaIso, rotuloSemana, faltaSemana, TEXTO_FECHA_SEMANA } from "../src/lib/semana";

const qua0 = Date.UTC(2026, 10, 25, 3, 0, 0); // quarta 25/11 00:00 BRT
const ter2359 = Date.UTC(2026, 11, 2, 2, 59, 59); // terça 01/12 23:59:59 BRT

test("virada: quarta 00:00 abre a semana nova", () => {
  expect(limitesSemana(qua0)).toEqual({ inicioMs: qua0, fimMs: Date.UTC(2026, 11, 2, 3) });
  expect(semanaIso(qua0)).toBe("2026-11-25");
  expect(semanaIso(qua0 - 1000)).toBe("2026-11-18");
});

test("terça 23:59:59 ainda é a semana anterior", () => {
  expect(semanaIso(ter2359)).toBe("2026-11-25");
  expect(rotuloSemana(ter2359)).toBe("Semana 25/11 – 01/12");
});

test("faltaSemana com dias e nas últimas 24 h", () => {
  expect(faltaSemana(Date.UTC(2026, 10, 25, 18, 54, 0))).toEqual({ texto: "6d 08h 06min", urgente: false });
  expect(faltaSemana(Date.UTC(2026, 11, 1, 21, 47, 27))).toEqual({ texto: "05:12:33", urgente: true });
});

test("texto de fechamento", () => {
  expect(TEXTO_FECHA_SEMANA).toBe("fecha terça 23:59");
});

// Regra antiga do Market (marketController, antes da Task 2), copiada aqui.
function semanaAtualAntiga(agoraMs: number): string {
  const agora = new Date(agoraMs - 3 * 60 * 60 * 1000);
  const diasDesdeQuarta = (agora.getUTCDay() - 3 + 7) % 7;
  const inicio = new Date(agora);
  inicio.setUTCDate(agora.getUTCDate() - diasDesdeQuarta);
  return `${inicio.getUTCFullYear()}-${String(inicio.getUTCMonth() + 1).padStart(2, "0")}-${String(inicio.getUTCDate()).padStart(2, "0")}`;
}
function limitesAntigos(agoraMs: number) {
  const agora = new Date(agoraMs - 3 * 60 * 60 * 1000);
  const diasDesdeQuarta = (agora.getUTCDay() - 3 + 7) % 7;
  const inicio = new Date(agora);
  inicio.setUTCHours(0, 0, 0, 0);
  inicio.setUTCDate(agora.getUTCDate() - diasDesdeQuarta);
  const fim = new Date(inicio);
  fim.setUTCDate(inicio.getUTCDate() + 7);
  return { inicio: inicio.getTime(), fim: fim.getTime() };
}

test("igual à regra antiga do Market em 500 instantes", () => {
  let x = 12345;
  const prox = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let i = 0; i < 500; i++) {
    const t = Date.UTC(2024, 0, 1) + Math.floor(prox() * 3 * 365 * 864e5);
    expect(semanaIso(t)).toBe(semanaAtualAntiga(t));
    const l = limitesSemana(t);
    const a = limitesAntigos(t);
    expect(l.inicioMs - 3 * 3600e3).toBe(a.inicio);
    expect(l.fimMs - 3 * 3600e3).toBe(a.fim);
  }
  // viradas exatas
  for (const t of [qua0 - 1, qua0, qua0 + 1, ter2359, ter2359 + 1000]) expect(semanaIso(t)).toBe(semanaAtualAntiga(t));
});
