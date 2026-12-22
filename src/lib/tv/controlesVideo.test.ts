import { describe, expect, test } from "bun:test";
import { decidirToqueVideo } from "./controlesVideo";

describe("decidirToqueVideo (toque no vídeo da sala do Beta)", () => {
  test("toque no vídeo com os botões à vista → esconde", () => {
    expect(decidirToqueVideo({ visiveis: true, ponteiro: "touch", emControle: false })).toBe("esconder");
    expect(decidirToqueVideo({ visiveis: true, ponteiro: "pen", emControle: false })).toBe("esconder");
  });
  test("toque no vídeo com os botões escondidos → mostra", () => {
    expect(decidirToqueVideo({ visiveis: false, ponteiro: "touch", emControle: false })).toBe("mostrar");
  });
  test("toque num botão/controle só mantém à vista", () => {
    expect(decidirToqueVideo({ visiveis: true, ponteiro: "touch", emControle: true })).toBe("mostrar");
  });
  test("mouse nunca esconde no clique (mostra ao mexer)", () => {
    expect(decidirToqueVideo({ visiveis: true, ponteiro: "mouse", emControle: false })).toBe("mostrar");
    expect(decidirToqueVideo({ visiveis: false, ponteiro: "mouse", emControle: false })).toBe("mostrar");
  });
});
