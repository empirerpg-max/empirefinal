import { expect, test } from "bun:test";
import { montarRelatorioNpc, type LinhaHistoricoNpc } from "../src/lib/social/npc/historico";

const base: LinhaHistoricoNpc = {
  id: "p:npc:1", post_id: "p", data_ms: Date.UTC(2026, 11, 22, 15), npc_nome: "Bia", npc_handle: "@bia", lado: "fa", intensidade: 2,
  artista: "Lisa", rede: "Instagram", modo: "fa_hater", legenda: "finalizando músicas", texto: "🔥🔥🔥", resp_texto: "", oculto: 0, denuncias: 0, curtidas: 12,
};

test("relatório semanal: números, marcados primeiro e comentários por post com lado e resposta", () => {
  const md = montarRelatorioNpc(
    [
      base,
      { ...base, id: "p:npc:2", npc_nome: "Zé", npc_handle: "@ze", lado: "hater", intensidade: 3, texto: "paia", oculto: 1, denuncias: 2, data_ms: base.data_ms + 1 },
      { ...base, id: "p:npc:3", npc_nome: "Ana", lado: "", texto: "paia", resp_texto: "paia", data_ms: base.data_ms + 2 },
    ],
    { deMs: Date.UTC(2026, 11, 22), ateMs: Date.UTC(2026, 11, 29) },
  );
  expect(md).toContain("# Comentários de NPC — 2026-12-22 a 2026-12-29");
  expect(md).toContain("- Comentários: 3 em 1 posts");
  expect(md).toContain("fã 1 · hater 1 · sem lado 1");
  expect(md).toContain('"paia" ×2');
  expect(md).toContain("## Ocultados ou denunciados");
  expect(md).toContain("### Lisa · Instagram · 2026-12-22 · modo fa_hater · p");
  expect(md).toContain("> finalizando músicas");
  expect(md).toContain("- [F2] Bia (@bia): 🔥🔥🔥  _(♥12)_");
  expect(md).toContain('- [N] Ana (@bia): ↳ "paia" paia');
  expect(md.indexOf("## Ocultados")).toBeLessThan(md.indexOf("## Por post"));
});

test("semana vazia diz que não houve comentário", () => {
  expect(montarRelatorioNpc([], { deMs: 0, ateMs: 1 })).toContain("Nenhum comentário de NPC no período.");
});

test("relatório traz as memórias atualizadas na semana", () => {
  const md = montarRelatorioNpc([base], { deMs: 0, ateMs: 1 }, [{ npc: "Bia", artista: "Lisa", lembrancas: ["foi pro Brasil", "ama Alma"] }]);
  expect(md).toContain("## Memórias atualizadas na semana");
  expect(md).toContain('- Bia sobre Lisa: "foi pro Brasil" · "ama Alma"');
});
