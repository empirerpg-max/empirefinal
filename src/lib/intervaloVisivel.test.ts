import { test, expect } from "bun:test";
import { agendarVisivel, type DocumentoLike, type Temporizadores } from "./intervaloVisivel";

function aparelho(visivel = true) {
  let estado = visivel ? "visible" : "hidden";
  const ouvintes: (() => void)[] = [];
  const doc: DocumentoLike = {
    get visibilityState() {
      return estado;
    },
    addEventListener: (_t, o) => void ouvintes.push(o),
    removeEventListener: (_t, o) => {
      const i = ouvintes.indexOf(o);
      if (i >= 0) ouvintes.splice(i, 1);
    },
  };
  const marcados: { id: number; fn: () => void; ms: number; vivo: boolean }[] = [];
  let proximo = 1;
  const temporizadores: Temporizadores = {
    marcar: (fn, ms) => {
      const id = proximo++;
      marcados.push({ id, fn, ms, vivo: true });
      return id;
    },
    limpar: (id) => {
      const m = marcados.find((x) => x.id === id);
      if (m) m.vivo = false;
    },
  };
  return {
    doc,
    temporizadores,
    ouvintes,
    vivos: () => marcados.filter((m) => m.vivo),
    /** Simula a passagem de um ciclo em cada intervalo vivo. */
    bater: () => marcados.filter((m) => m.vivo).forEach((m) => m.fn()),
    esconder: () => {
      estado = "hidden";
      ouvintes.forEach((o) => o());
    },
    mostrar: () => {
      estado = "visible";
      ouvintes.forEach((o) => o());
    },
  };
}

test("aba visível: o intervalo corre", () => {
  const a = aparelho();
  let vezes = 0;
  agendarVisivel({ aoRodar: () => vezes++, ms: 60000, doc: a.doc, temporizadores: a.temporizadores });
  expect(a.vivos().length).toBe(1);
  expect(a.vivos()[0].ms).toBe(60000);
  a.bater();
  expect(vezes).toBe(1);
});

test("aba escondida: NENHUM pedido (era o custo do sino em segundo plano)", () => {
  const a = aparelho();
  let vezes = 0;
  agendarVisivel({ aoRodar: () => vezes++, ms: 60000, doc: a.doc, temporizadores: a.temporizadores });
  a.esconder();
  expect(a.vivos().length).toBe(0);
  a.bater();
  expect(vezes).toBe(0);
});

test("voltar para a aba: roda uma vez na hora e retoma o intervalo", () => {
  const a = aparelho();
  let vezes = 0;
  agendarVisivel({ aoRodar: () => vezes++, ms: 60000, doc: a.doc, temporizadores: a.temporizadores });
  a.esconder();
  a.mostrar();
  expect(vezes).toBe(1); // o dado de agora, não o de quando saiu
  expect(a.vivos().length).toBe(1);
  a.bater();
  expect(vezes).toBe(2);
});

test("começar com a aba já escondida não agenda nada", () => {
  const a = aparelho(false);
  let vezes = 0;
  agendarVisivel({ aoRodar: () => vezes++, ms: 60000, doc: a.doc, temporizadores: a.temporizadores });
  expect(a.vivos().length).toBe(0);
  expect(vezes).toBe(0);
});

test("parar limpa o intervalo e solta o ouvinte (sem vazar entre telas)", () => {
  const a = aparelho();
  const parar = agendarVisivel({ aoRodar: () => {}, ms: 60000, doc: a.doc, temporizadores: a.temporizadores });
  expect(a.ouvintes.length).toBe(1);
  parar();
  expect(a.vivos().length).toBe(0);
  expect(a.ouvintes.length).toBe(0);
});

test("esconder e mostrar várias vezes não acumula intervalo", () => {
  const a = aparelho();
  let vezes = 0;
  agendarVisivel({ aoRodar: () => vezes++, ms: 1000, doc: a.doc, temporizadores: a.temporizadores });
  for (let i = 0; i < 5; i++) {
    a.esconder();
    a.mostrar();
  }
  expect(a.vivos().length).toBe(1);
  vezes = 0;
  a.bater();
  expect(vezes).toBe(1); // um intervalo só, não cinco
});

test("sem document (servidor): corre direto, como antes", () => {
  const a = aparelho();
  let vezes = 0;
  const parar = agendarVisivel({ aoRodar: () => vezes++, ms: 1000, temporizadores: a.temporizadores, doc: undefined as any });
  // sem doc o agendamento é imediato e não depende de evento nenhum
  expect(a.vivos().length).toBe(1);
  a.bater();
  expect(vezes).toBe(1);
  parar();
  expect(a.vivos().length).toBe(0);
});
