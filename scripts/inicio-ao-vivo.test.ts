import { test, expect } from "bun:test";
import type { ProgramaTV } from "../src/lib/api";
import { programaAoVivo, formatarEspectadores } from "../src/lib/inicio/aoVivo";
import type { SalaAtual } from "../src/lib/tv/salaFixa";

// Revisão final da 1d (M7): o "Ao vivo" do Início › Para você segue a SALA (sala.aoVivo +
// sala.programaId, decidido pelo servidor), a mesma regra da aba Empire TV e das Notificações —
// nunca o `ao_vivo` da linha da grade (janela de 6 h) nem o canal da Kick ligado sozinho.
const sala = (programaId: string | null, aoVivo: boolean): SalaAtual => ({ programaId, grupoChave: null, aoVivo, proximo: null });
const GRADE = [
  { id: "1", titulo: "Gravado", stream_url: "https://youtube.com/x", ao_vivo: false, espectadores: 0 },
  { id: "2", titulo: "Linha marcada ao vivo", stream_url: "", ao_vivo: true, espectadores: 300 },
  { id: "3", titulo: "Na sala", stream_url: "https://kick.com/b", ao_vivo: false, espectadores: 40 },
] as ProgramaTV[];

test("no ar = o programa da sala, só com sala.aoVivo", () => {
  expect(programaAoVivo(GRADE, {}, sala("3", true))).toEqual({ id: "3", titulo: "Na sala", espectadores: 40 });
  // a linha com ao_vivo (janela de 6 h) não conta se a sala não está no ar
  expect(programaAoVivo(GRADE, {}, sala("3", false))).toBeNull();
  expect(programaAoVivo(GRADE, {}, sala(null, false))).toBeNull();
  expect(programaAoVivo(GRADE, {}, null)).toBeNull();
});

test("Kick ligada sem a sala no ar não vira Ao vivo (a aba mostra Próximo)", () => {
  expect(programaAoVivo(GRADE, { b: { live: true, viewers: 9 } }, sala("3", false))).toBeNull();
  expect(programaAoVivo(GRADE, { b: { live: true, viewers: 9 } }, null)).toBeNull();
});

test("espectadores: os da Kick quando o canal do programa da sala está ao vivo (como a sala)", () => {
  expect(programaAoVivo(GRADE, { B: { live: true, viewers: 1200 } }, sala("3", true))).toEqual({ id: "3", titulo: "Na sala", espectadores: 1200 });
  expect(programaAoVivo(GRADE, { b: { live: false, viewers: 1200 } }, sala("3", true))?.espectadores).toBe(40);
});

test("programa da sala que não está na grade: nada", () => {
  expect(programaAoVivo(GRADE, {}, sala("99", true))).toBeNull();
});

test("formatarEspectadores", () => {
  expect([840, 1000, 1200, 12500].map(formatarEspectadores)).toEqual(["840", "1 mil", "1,2 mil", "12,5 mil"]);
  expect(formatarEspectadores(0)).toBe("0");
});
