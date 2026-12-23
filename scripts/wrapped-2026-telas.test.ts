// As telas do Wrapped 2026 (pedido do dono, 23/12/2026): a gestão do Admin e o
// interruptor nas DUAS versões do formulário de vídeo (a de hoje e a do Beta) —
// como não dá pra saber quem está em qual versão, ninguém pode perder a janela
// por estar na versão anterior.
//
// Teste de fonte (sem navegador): o que ele trava é a LIGAÇÃO entre tela e
// regra — que a tela use `mostrarWrapped2026` em vez de reescrever a condição,
// que fale com as rotas certas, e que nasça nos dois temas (sem cor crua).
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { itensMais } from "../src/lib/casca/criar";

const ler = (p: string) => readFileSync(p, "utf8");

test("a gestão Wrapped 2026 fala com as rotas certas e tem descartar com confirmação", () => {
  const f = ler("src/components/EmpirePlay/GestaoWrapped2026.tsx");
  expect(f).toContain("/api/gestao/admin/wrapped-2026-pendentes");
  expect(f).toContain("/api/gestao/admin/wrapped-2026-publicar");
  expect(f).toContain("/api/gestao/admin/wrapped-2026-descartar");
  expect(f).not.toMatch(/window\.confirm/);
  expect(f).toMatch(/confirmando/i);
});

test("a tela do admin não tem cor crua (nasce nos dois temas)", () => {
  const f = ler("src/components/EmpirePlay/GestaoWrapped2026.tsx");
  expect(f).not.toMatch(/\b(text|bg|border)-(white|black|zinc|neutral|slate)(-\d+)?\b/);
  expect(f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
});

test("a aba e o atalho do admin existem, e o item do Criar é só admin", () => {
  const g = ler("src/components/EmpirePlay/Gestao.tsx");
  expect(g).toContain('"wrapped2026"');
  expect(g).toContain("<GestaoWrapped2026 />");
  const item = itensMais(true).find((i) => i.id === "wrapped2026");
  expect(item?.soAdmin).toBe(true);
  expect(item?.destino).toEqual({
    tipo: "rota",
    to: "/empire-play/gestao",
    search: { acao: "wrapped2026" },
  });
  expect(itensMais(false).some((i) => i.id === "wrapped2026")).toBe(false);
});

test("a tela do Beta mostra o bloco do Wrapped por mostrarWrapped2026 e manda o endpoint do Wrapped", () => {
  const t = ler("src/components/Gestao/beta/TelaNovoVideo.tsx");
  expect(t).toContain("mostrarWrapped2026");
  expect(t).toContain('data-bloco="wrapped-2026"');
  expect(t).toContain('data-chave="wrapped-2026"');
  expect(t).toContain("Guardar para o Wrapped 2026");
  const h = ler("src/components/Gestao/beta/useNovoVideo.ts");
  expect(h).toContain("escolherEndpoint(programa, wrapped)");
  expect(h).toContain("ligarWrapped2026");
  expect(h).toContain("ligarPrograma");
});

test("a tela de hoje tem o mesmo interruptor, pela mesma regra", () => {
  const g = ler("src/components/EmpirePlay/Gestao.tsx");
  expect(g).toContain("mostrarWrapped2026(categoriaVideo)");
  expect(g).toContain("Guardar para o Wrapped 2026");
  expect(g).toContain("/api/gestao/video-wrapped-2026-pendente");
  // a música vinculada é opcional também aqui
  expect(g).toContain("!lancarNoProgramaEmpireTv && !guardarNoWrapped2026");
});

test("todo campo da tela do admin tem nome acessível (leitor de tela)", () => {
  const f = ler("src/components/EmpirePlay/GestaoWrapped2026.tsx");
  for (const campo of f.match(/<input[\s\S]*?\/>/g) ?? []) {
    expect(campo, "campo sem aria-label nem id/label").toMatch(/aria-label=|id=/);
  }
});

test("o campo de busca da tela do admin não usa véu preto (ilegível no claro)", () => {
  // `--veu-25` é preto a 25% nos DOIS temas: no claro vira um bloco cinza com o
  // texto de dica por cima. Campo usa superfície (`bg-folha-2`), que tem valor
  // próprio em cada tema.
  const f = ler("src/components/EmpirePlay/GestaoWrapped2026.tsx");
  const campo = (f.match(/<input[\s\S]*?\/>/g) ?? []).join("\n");
  expect(campo).not.toMatch(/bg-veu-/);
  expect(campo).toMatch(/bg-folha-2/);
});
