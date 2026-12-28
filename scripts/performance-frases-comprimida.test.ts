/**
 * O detector de frases contra uma mistura comprimida.
 *
 * O degrau do limiar absoluto era fixo em 9 dB acima do piso. Numa mistura
 * muito comprimida — a voz separada da performance da SA5M tem 12,6 dB entre
 * o p30 e o p99 — esse degrau fica acima de quase tudo: passaram 15% dos
 * quadros, e o mapa de frases saiu com "silencios" de 19, 23 e 31 segundos
 * no meio de uma musica que canta o tempo quase todo. O detector nao
 * acusou erro nenhum; so devolveu um mapa errado.
 *
 * O degrau tem de acompanhar a faixa dinamica do material, com teto no valor
 * antigo: onde a faixa e larga nada muda, onde e estreita o limiar desce.
 */
import { expect, test } from "bun:test";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const TAXA = 44100;

/** WAV estereo de 16 bits a partir de amostras em -1..1. */
function wav(amostras: Float64Array): Buffer {
  const n = amostras.length;
  const dados = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-1, Math.min(1, amostras[i]));
    const s = Math.round(v * 32767);
    dados.writeInt16LE(s, i * 4);
    dados.writeInt16LE(s, i * 4 + 2);
  }
  const cab = Buffer.alloc(44);
  cab.write("RIFF", 0);
  cab.writeUInt32LE(36 + dados.length, 4);
  cab.write("WAVE", 8);
  cab.write("fmt ", 12);
  cab.writeUInt32LE(16, 16);
  cab.writeUInt16LE(1, 20);
  cab.writeUInt16LE(2, 22);
  cab.writeUInt32LE(TAXA, 24);
  cab.writeUInt32LE(TAXA * 4, 28);
  cab.writeUInt16LE(4, 32);
  cab.writeUInt16LE(16, 34);
  cab.write("data", 36);
  cab.writeUInt32LE(dados.length, 40);
  return Buffer.concat([cab, dados]);
}

/** Ruido com amplitude em degraus, em blocos de `bloco` segundos. */
function degraus(dur: number, bloco: number, ganhosDb: number[]): Float64Array {
  const n = Math.floor(dur * TAXA);
  const y = new Float64Array(n);
  let semente = 12345;
  const aleatorio = () => {
    semente = (semente * 1103515245 + 12345) & 0x7fffffff;
    return semente / 0x3fffffff - 1;
  };
  for (let i = 0; i < n; i++) {
    const k = Math.floor(i / (bloco * TAXA)) % ganhosDb.length;
    y[i] = aleatorio() * 0.2 * Math.pow(10, ganhosDb[k] / 20);
  }
  return y;
}

function medirFrases(voz: Float64Array, base: Float64Array) {
  const dir = mkdtempSync(join(tmpdir(), "frases-"));
  const pv = join(dir, "voz.wav");
  const pb = join(dir, "base.wav");
  const ps = join(dir, "frases.json");
  writeFileSync(pv, wav(voz));
  writeFileSync(pb, wav(base));
  const r = spawnSync("python3", ["-I", "scripts/performance/medir.py", "frases", pv, pb, ps], {
    encoding: "utf8",
  });
  if (r.status !== 0) throw new Error(`medir.py frases falhou: ${r.stderr}`);
  const j = JSON.parse(readFileSync(ps, "utf8")) as {
    dur: number;
    frases: [number, number][];
  };
  const canta = j.frases.reduce((s, [a, z]) => s + (z - a), 0);
  return { ...j, fracao: canta / j.dur };
}

test("mistura comprimida: acha o canto mesmo com 12 dB de faixa dinamica", () => {
  // Tres niveis, nas proporcoes medidas na peca real: vazamento (0) em pouco
  // mais de um terco do tempo, canto (+7) e pico de canto (+12) no resto —
  // doze decibeis do piso ao topo. Com o degrau fixo de 9 dB so o pico passava.
  const voz = degraus(48, 2, [0, 0, 7, 12, 0, 7, 12, 7]);
  // Base 10 dB abaixo do vazamento: a condicao relativa nunca e quem barra,
  // para que o teste fale so do limiar absoluto.
  const base = degraus(48, 2, [-10]);
  const { fracao } = medirFrases(voz, base);
  expect(fracao).toBeGreaterThan(0.5);
});

test("mistura de faixa larga: o degrau antigo continua valendo", () => {
  // 30 dB entre o silencio e o canto. O degrau proporcional nao pode afrouxar
  // aqui: o que esta 9 dB acima do piso ainda tem de ficar de fora.
  const voz = degraus(48, 2, [-30, 0, -30, 0, -30, 0, -30, 0]);
  const base = degraus(48, 2, [-40]);
  const { fracao } = medirFrases(voz, base);
  expect(fracao).toBeGreaterThan(0.35);
  expect(fracao).toBeLessThan(0.65);
});
