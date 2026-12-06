import { describe, expect, test } from "bun:test";
import { itensMenuLinhaChart } from "./menu";

describe("itensMenuLinhaChart", () => {
  test("música: playlist, salvar, fórum, compartilhar nessa ordem", () => {
    expect(itensMenuLinhaChart({ temForum: true, ehAlbum: false, temCompartilhar: true })).toEqual(["playlist", "salvar", "forum", "compartilhar"]);
  });
  test("álbum não tem playlist; salvar só com o salvar da Biblioteca", () => {
    expect(itensMenuLinhaChart({ temForum: true, ehAlbum: true, temCompartilhar: true })).toEqual(["forum", "compartilhar"]);
    expect(itensMenuLinhaChart({ temForum: true, ehAlbum: true, temSalvarAlbum: true, temCompartilhar: true })).toEqual(["salvar", "forum", "compartilhar"]);
  });
  test("sem áudio: sem playlist nem salvar; sem fórum: sem Abrir no Fórum", () => {
    expect(itensMenuLinhaChart({ temForum: false, ehAlbum: false, temAudio: false, temCompartilhar: true })).toEqual(["compartilhar"]);
  });
  test("compartilhar fica oculto até a folha existir", () => {
    expect(itensMenuLinhaChart({ temForum: false, ehAlbum: false })).toEqual(["playlist", "salvar"]);
  });
});
