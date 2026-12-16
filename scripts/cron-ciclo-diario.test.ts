// Quando a conferência diária de álbuns roda (ver src/cronJobs.ts).
// Uso: bun test scripts/cron-ciclo-diario.test.ts
import { test, expect } from "bun:test";
const C = await import("../src/cronJobs.ts");

test("roda no primeiro ciclo das 09h UTC", () => {
  expect(C.ehCicloDiario(new Date("2026-12-16T09:00:00Z"))).toBe(true);
  expect(C.ehCicloDiario(new Date("2026-12-16T09:09:59Z"))).toBe(true);
});

test("não roda nos outros ciclos da mesma hora", () => {
  expect(C.ehCicloDiario(new Date("2026-12-16T09:10:00Z"))).toBe(false);
  expect(C.ehCicloDiario(new Date("2026-12-16T09:50:00Z"))).toBe(false);
});

test("não roda nas outras horas", () => {
  expect(C.ehCicloDiario(new Date("2026-12-16T08:00:00Z"))).toBe(false);
  expect(C.ehCicloDiario(new Date("2026-12-16T10:05:00Z"))).toBe(false);
  expect(C.ehCicloDiario(new Date("2026-12-16T00:00:00Z"))).toBe(false);
});
