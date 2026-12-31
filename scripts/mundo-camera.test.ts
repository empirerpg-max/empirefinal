import { describe, expect, test } from "bun:test";
import { CAMERA_PADRAO, naFrente, transformDaCamera, transformDoObjeto } from "../video/src/mundo/camera";

// A câmera do arquivo.
//
// A lição da TVING, que é a mais cinematográfica das três referências e a que
// menos mexe os elementos: ela move a CÂMERA por um mundo, devagar. Para isso
// é preciso haver um mundo — coordenadas de verdade, não `translate` chutado
// por cena.

describe("a câmera", () => {
  test("parada na origem não move o mundo", () => {
    const t = transformDaCamera({ x: 0, y: 0, z: 0, giro: 0, inclina: 0 });
    expect(t).not.toContain("NaN");
    expect(t).toContain("translate3d(0px, 0px, 0px)");
  });

  test("andar para a frente traz o mundo na direção de quem olha", () => {
    // O mundo pensa "z maior = mais longe"; o CSS pensa o contrário, porque
    // quem olha está em +z. A câmera que avança 500 aproxima o mundo em 500.
    expect(transformDaCamera({ ...CAMERA_PADRAO, z: 500 })).toContain("500px)");
    expect(transformDaCamera({ ...CAMERA_PADRAO, z: 500 })).not.toContain("-500px)");
  });

  test("girar a câmera gira o mundo ao contrário", () => {
    expect(transformDaCamera({ ...CAMERA_PADRAO, giro: 30 })).toContain("rotateY(-30deg)");
  });

  test("a ordem é girar e depois transladar", () => {
    // Trocar a ordem faz a câmera orbitar a origem em vez de olhar em volta.
    const t = transformDaCamera({ x: 100, y: 0, z: 0, giro: 45, inclina: 0 });
    expect(t.indexOf("rotateY")).toBeLessThan(t.indexOf("translate3d"));
  });
});

describe("um objeto no mundo", () => {
  test("fica onde foi posto, com o z virado para o eixo do CSS", () => {
    const t = transformDoObjeto({ x: 200, y: -50, z: 1200, giroY: 0 });
    expect(t).toContain("translate3d(200px, -50px, -1200px)");
  });

  test("leva o próprio giro depois da posição", () => {
    const t = transformDoObjeto({ x: 0, y: 0, z: 0, giroY: 90 });
    expect(t.indexOf("translate3d")).toBeLessThan(t.indexOf("rotateY"));
  });
});

describe("o que está na frente da câmera", () => {
  test("o que ficou para trás não conta", () => {
    expect(naFrente({ x: 0, y: 0, z: 100 }, { ...CAMERA_PADRAO, z: 500 })).toBe(false);
  });

  test("o que está adiante conta", () => {
    expect(naFrente({ x: 0, y: 0, z: 900 }, { ...CAMERA_PADRAO, z: 500 })).toBe(true);
  });

  test("o que está longe demais não conta", () => {
    expect(naFrente({ x: 0, y: 0, z: 90000 }, CAMERA_PADRAO)).toBe(false);
  });
});
