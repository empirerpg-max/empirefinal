import { describe, expect, test } from "bun:test";
import { CHAVE_CHAT_SALA, SALA_PARAM, normalizarSalaDaUrl, programaDaSala, type SalaAtual } from "./salaFixa";
import { CHAVE_CHAT_SALA as CHAVE_BACKEND } from "../../../backend/src/services/tvSalaFixa";
import type { ProgramaTV } from "@/lib/api";

const prog = (id: string, titulo: string): ProgramaTV => ({
  id, titulo, subtitulo: "", categoria: "", ao_vivo: false, finalizado: false, espectadores: 0, cover: "", stream_url: "",
});
const sala = (programaId: string | null, aoVivo = true): SalaAtual => ({ programaId, grupoChave: null, aoVivo, proximo: null });

describe("sala fixa (cliente)", () => {
  test("qualquer ?sala= vira a sala fixa", () => {
    expect(SALA_PARAM).toBe("ao-vivo");
    expect(normalizarSalaDaUrl("row_12")).toBe("ao-vivo");
    expect(normalizarSalaDaUrl("7")).toBe("ao-vivo");
    expect(normalizarSalaDaUrl("ao-vivo")).toBe("ao-vivo");
  });
  test("sem ?sala= não abre nada", () => {
    expect(normalizarSalaDaUrl(undefined)).toBeNull();
    expect(normalizarSalaDaUrl("")).toBeNull();
    expect(normalizarSalaDaUrl("   ")).toBeNull();
  });
  test("programaDaSala devolve o programa atual da sala", () => {
    const grade = [prog("row_10", "A"), prog("row_12", "B")];
    expect(programaDaSala(grade, sala("row_12"))?.titulo).toBe("B");
    expect(programaDaSala(grade, sala("row_10", false))?.titulo).toBe("A");
  });
  test("programaDaSala: sem programa, sem sala ou id fora da grade = null", () => {
    const grade = [prog("row_10", "A")];
    expect(programaDaSala(grade, sala(null))).toBeNull();
    expect(programaDaSala(grade, null)).toBeNull();
    expect(programaDaSala(grade, sala("row_99"))).toBeNull();
  });
  test("chave do chat do cliente = a do servidor", () => {
    expect(CHAVE_CHAT_SALA).toBe(CHAVE_BACKEND);
    expect(CHAVE_CHAT_SALA).toBe("sala-empire-tv");
  });
});

describe("sala fixa: leitura da resposta e texto do próximo", () => {
  test("lerSalaAtual", async () => {
    const { lerSalaAtual } = await import("./salaFixa");
    expect(lerSalaAtual(undefined)).toBeNull();
    expect(lerSalaAtual({ programaId: "row_10", grupoChave: "g", aoVivo: true, proximo: null })).toEqual({ programaId: "row_10", grupoChave: "g", aoVivo: true, proximo: null });
    expect(lerSalaAtual({ programaId: null, aoVivo: "sim" })?.aoVivo).toBe(false);
  });
  test("textoProximo", async () => {
    const { textoProximo } = await import("./salaFixa");
    expect(textoProximo({ programaId: "row_13", titulo: "Empire News", data: "04/12/2026", horario: "20:00" })).toBe("Próximo: Empire News · 04/12 20:00");
    expect(textoProximo({ programaId: "x", titulo: "Show", data: "", horario: "" })).toBe("Próximo: Show");
  });
});

describe("sala fixa: Kick e troca de programa", () => {
  test("canalKickAoVivo usa o canal da Kick, não o ao_vivo da linha", async () => {
    const { canaisKickAoVivo, canalKickAoVivo } = await import("./salaFixa");
    const canais = canaisKickAoVivo({ EmpireTV: { live: true, viewers: 5 }, outro: { live: false } });
    expect(canalKickAoVivo({ stream_url: "https://kick.com/empiretv" }, canais)).toBe(true);
    expect(canalKickAoVivo({ stream_url: "https://kick.com/outro" }, canais)).toBe(false);
    // linha "ao vivo" pela janela de 6 h, sem Kick: não conta
    expect(canalKickAoVivo({ ...prog("row_10", "A"), ao_vivo: true }, canais)).toBe(false);
  });
  test("mesclarKick + precisaAtualizar", async () => {
    const { mesclarKick, precisaAtualizar } = await import("./salaFixa");
    const a = { ...prog("row_10", "A"), stream_url: "https://kick.com/empiretv" };
    const [m] = mesclarKick([a], { empiretv: { viewers: 9, playbackUrl: "u" } });
    expect(m).toMatchObject({ ao_vivo: true, espectadores: 9, kick_hls: "u" });
    expect(precisaAtualizar(a, m)).toBe(true);
    expect(precisaAtualizar(m, { ...m, kick_hls: "u2" })).toBe(false);
    expect(precisaAtualizar(m, { ...m, id: "row_12" })).toBe(true);
  });
});
