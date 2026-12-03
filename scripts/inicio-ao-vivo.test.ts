import { test, expect } from "bun:test";
import type { ProgramaTV } from "../src/lib/api";
import { programaAoVivo, formatarEspectadores } from "../src/lib/inicio/aoVivo";

test("programa ao vivo pela Kick", () => {
  const programas = [{ id: "7", titulo: "Red Carpet do VMA", stream_url: "https://kick.com/empiretv", ao_vivo: false } as ProgramaTV];
  expect(programaAoVivo(programas, {})).toBeNull();
  expect(programaAoVivo(programas, { empiretv: { live: false } })).toBeNull();
  expect(programaAoVivo(programas, { empiretv: { live: true, viewers: 1200 } })).toEqual({ id: "7", titulo: "Red Carpet do VMA", espectadores: 1200 });
  // canal da Kick com maiúsculas (a sala da TV compara em minúsculas)
  expect(programaAoVivo(programas, { EmpireTV: { live: true, viewers: 5 } })?.espectadores).toBe(5);
});

test("o primeiro ao vivo, também o que a grade já marca", () => {
  const programas = [
    { id: "1", titulo: "Gravado", stream_url: "https://youtube.com/x", ao_vivo: false, espectadores: 0 },
    { id: "2", titulo: "Grade", stream_url: "", ao_vivo: true, espectadores: 300 },
    { id: "3", titulo: "Kick", stream_url: "https://kick.com/b", ao_vivo: false, espectadores: 0 },
  ] as ProgramaTV[];
  expect(programaAoVivo(programas, { b: { live: true, viewers: 9 } })).toEqual({ id: "2", titulo: "Grade", espectadores: 300 });
  expect(programaAoVivo([programas[2]], { b: { live: true } })).toEqual({ id: "3", titulo: "Kick", espectadores: 0 });
});

test("formatarEspectadores", () => {
  expect([840, 1000, 1200, 12500].map(formatarEspectadores)).toEqual(["840", "1 mil", "1,2 mil", "12,5 mil"]);
  expect(formatarEspectadores(0)).toBe("0");
});
