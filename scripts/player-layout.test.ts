import { describe, expect, test } from "bun:test";
import { itensMenuFaixa, layoutPlayer } from "../src/lib/player/layout";
import { varsDaCasca } from "../src/lib/casca/abas";

describe("player do Beta: layout e menu da faixa", () => {
  test("layoutPlayer", () => {
    expect(layoutPlayer("celular")).toBe("flutuante");
    expect(layoutPlayer("tablet")).toBe("flutuante");
    expect(layoutPlayer("computador")).toBe("barra");
  });
  test("menu da faixa com Compartilhar antes de Reportar e com próxima/fechar no fim", () => {
    expect(itensMenuFaixa({ temForum: true, temProxima: true })).toEqual(["playlist", "salvar", "forum", "compartilhar", "reportar", "proxima", "fechar"]);
    expect(itensMenuFaixa({ temForum: false, temProxima: false })).toEqual(["playlist", "salvar", "compartilhar", "reportar", "fechar"]);
  });
  test("varsDaCasca com player", () => {
    const cel = varsDaCasca(true, "celular", false, false, true, false);
    expect(cel["--casca-rodape"]).toBe("calc(var(--casca-baixo) + 60px + 1rem)"); // 54 + 6
    const pc = varsDaCasca(true, "computador", false, false, true, false);
    expect(pc["--casca-rodape"]).toBe("calc(84px + 1rem)");
    expect(pc["--casca-acima-player"]).toBe("calc(84px + 12px)");
    expect(varsDaCasca(false, "computador", false, false, true, false)["--casca-acima-player"]).toBeUndefined();
  });
});
