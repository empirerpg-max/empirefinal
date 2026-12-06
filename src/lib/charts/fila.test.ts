import { describe, expect, test } from "bun:test";
import { filaTocavel } from "./fila";
import type { PlayableTrack } from "@/components/EmpirePlay/MusicPlayer";

const faixa = (titulo: string): PlayableTrack => ({ titulo, artista: "x", audio_url: "u" });

describe("filaTocavel", () => {
  const linhas = [
    { tit: "A - um", art: "A" },
    { tit: "B - dois", art: "B" },
    { tit: "C - três", art: "C" },
    { tit: "D - quatro", art: "D" },
  ];
  const catalogo: Record<string, PlayableTrack> = { "A - um": faixa("um"), "C - três": faixa("três") };
  test("ordem do chart, pula quem não tem áudio e guarda os índices", () => {
    const { fila, semAudio } = filaTocavel(linhas, (l) => catalogo[l.tit] ?? null);
    expect(fila.map((f) => f.titulo)).toEqual(["um", "três"]);
    expect([...semAudio]).toEqual([1, 3]);
  });
  test("nenhuma tocável: fila vazia e todas sem áudio", () => {
    const { fila, semAudio } = filaTocavel(linhas, () => null);
    expect(fila).toEqual([]);
    expect(semAudio.size).toBe(4);
  });
  test("lista vazia", () => {
    expect(filaTocavel([], () => null)).toEqual({ fila: [], semAudio: new Set() });
  });
});
