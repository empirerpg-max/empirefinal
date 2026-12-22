import { expect, test } from "bun:test";
import { telaNovaDoCaso, travaAtalho, type TravaAtalho } from "./telaGestao";

test("o que a URL pede, no Beta", () => {
  const b = (tab?: string, acao?: string) => telaNovaDoCaso({ beta: true, tab, acao });
  expect(b("musica")).toBe("musica");
  expect(b("video")).toBe("video");
  expect(b("album")).toBe("album");
  expect(b("album", "retroativo")).toBe("album");
  expect(b("album", "substituir")).toBe("album");
  // atalhos que moram dentro da Gestao.tsx (sem `tab` e COM `acao` não é o painel)
  for (const acao of ["editar", "faixa-album", "performance", "banners", "empiretv"]) {
    expect(b("video", acao)).toBeNull();
    expect(b("musica", acao)).toBeNull();
    expect(b(undefined, acao)).toBeNull();
  }
  expect(b("musica", "substituir")).toBeNull();
  expect(b(undefined, "substituir")).toBeNull();
  expect(b()).toBe("painel");
  expect(b("lixo")).toBeNull();
});

test("versão anterior nunca chega a uma tela nova", () => {
  for (const tab of [undefined, "musica", "video", "album"])
    for (const acao of [undefined, "editar", "substituir", "retroativo"])
      expect(telaNovaDoCaso({ beta: false, tab, acao })).toBeNull();
  expect(travaAtalho({ geracao: 0, tab: "video" }, { beta: false, tela: null, acao: "editar", geracao: 0, tab: "video" })).toBeNull();
});

// Simula a rota: o que a pessoa vê a cada URL, com a trava guardada entre renders.
function rota() {
  let trava: TravaAtalho = null;
  return (a: { tab?: string; acao?: string; geracao: number }) => {
    const tela = telaNovaDoCaso({ beta: true, ...a });
    trava = travaAtalho(trava, { beta: true, tela, ...a });
    return trava ? null : tela;
  };
}

test("?acao=editar: aplicado o atalho (o ?acao= sai da URL), a Gestão continua — o painel NÃO assume", () => {
  const ver = rota();
  expect(ver({ acao: "editar", geracao: 0 })).toBeNull();
  expect(ver({ acao: undefined, geracao: 0 })).toBeNull(); // a trava segura
  expect(ver({ acao: undefined, geracao: 0 })).toBeNull();
});

test("?tab=video&acao=editar: fechado o editor, a tela nova de vídeo não assume", () => {
  const ver = rota();
  expect(ver({ tab: "video", acao: "editar", geracao: 0 })).toBeNull();
  expect(ver({ tab: "video", acao: undefined, geracao: 0 })).toBeNull();
});

test("trocar de ?tab= troca de tela: video → musica → album", () => {
  const ver = rota();
  expect(ver({ tab: "video", geracao: 0 })).toBe("video");
  expect(ver({ tab: "musica", geracao: 0 })).toBe("musica");
  expect(ver({ tab: "album", geracao: 0 })).toBe("album");
  expect(ver({ tab: "album", acao: "substituir", geracao: 0 })).toBe("album");
  expect(ver({ tab: "video", geracao: 0 })).toBe("video");
});

test("com a Gestão segurada por um atalho, trocar o ?tab= solta a trava", () => {
  const ver = rota();
  expect(ver({ tab: "video", acao: "editar", geracao: 0 })).toBeNull();
  expect(ver({ tab: "video", geracao: 0 })).toBeNull();
  expect(ver({ tab: "musica", geracao: 0 })).toBe("musica");
  expect(ver({ tab: "video", geracao: 0 })).toBe("video"); // e não volta a prender
});

test("a Gestão remontar (novo atalho do Criar) solta a trava antiga", () => {
  const ver = rota();
  expect(ver({ acao: "editar", geracao: 0 })).toBeNull();
  expect(ver({ acao: undefined, geracao: 0 })).toBeNull();
  expect(ver({ acao: undefined, geracao: 1 })).toBe("painel");
});

test("o ?acao= do álbum não prende a Gestão: substituir e retroativo são a tela nova", () => {
  const ver = rota();
  expect(ver({ tab: "album", acao: "substituir", geracao: 0 })).toBe("album");
  expect(ver({ tab: "album", acao: "substituir", geracao: 0 })).toBe("album");
  expect(ver({ tab: "album", acao: "retroativo", geracao: 0 })).toBe("album");
});
