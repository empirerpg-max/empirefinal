// Aviso ANTES do bloqueio. Em 30/12/2026 o teto de 5 M de linhas lidas estourou
// às ~17h30 e o dono só soube por e-mail da Cloudflare, com o app já sem
// catálogo até as 21h. O cron roda a cada 10 min: é dele o trabalho de olhar a
// conta do dia e avisar em LOGS enquanto ainda dá para agir.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/d1-aviso-teto.test.ts
import { test, expect, mock } from "bun:test";

const R = new URL("../backend/src/", import.meta.url).pathname;
let logs: { categoria: string; oQueAconteceu: string }[] = [];
mock.module(R + "services/logSistemaService.ts", () => ({
  registrarLogSistema: async (p: { categoria: string; oQueAconteceu: string }) => {
    logs.push(p);
  },
  traduzirErroEscrita: () => ({ causaProvavel: "", comoResolver: "" }),
}));

let total = 0;
const bancoFalso = {
  prepare: (sql: string) => ({
    bind: () => ({ all: async () => ({ results: [{ total }] }), run: async () => ({}) }),
    all: async () => ({ results: [{ total }] }),
    run: async () => ({}),
  }),
};

const { avisarSeLeituraAlta, LIMIAR_AVISO, vigiarD1, zerarAvisoDoDia } = await import(
  R + "services/sentinelaD1.ts"
);
// É `vigiarD1` quem dá o banco à sentinela (o server.ts faz isso uma vez).
vigiarD1(bancoFalso);

test("abaixo do limiar: não avisa (não vira barulho diário)", async () => {
  logs = [];
  zerarAvisoDoDia();
  total = Math.floor(5_000_000 * (LIMIAR_AVISO - 0.05));
  const r = await avisarSeLeituraAlta();
  expect(r.avisou).toBe(false);
  expect(logs).toEqual([]);
});

test("passou do limiar: avisa em LOGS com o número e a rota que mais leu", async () => {
  logs = [];
  zerarAvisoDoDia();
  total = 3_200_000;
  const r = await avisarSeLeituraAlta();
  expect(r.avisou).toBe(true);
  expect(r.linhas).toBe(3_200_000);
  expect(logs.length).toBe(1);
  expect(logs[0].oQueAconteceu).toContain("3.200.000");
  expect(logs[0].oQueAconteceu.toLowerCase()).toContain("d1");
});

test("avisa UMA vez por dia por isolate (o cron roda a cada 10 min)", async () => {
  logs = [];
  zerarAvisoDoDia();
  total = 4_000_000;
  await avisarSeLeituraAlta();
  await avisarSeLeituraAlta();
  expect(logs.length).toBe(1);
});
