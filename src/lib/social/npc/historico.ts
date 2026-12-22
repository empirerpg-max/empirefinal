// Relatório semanal dos comentários de NPC (pedido do dono, 22/12): um arquivo .md para trazer ao Claude
// toda semana e pedir uma revisão do que faz sentido ou não. Função pura: o servidor lê `npc_historico`
// e esta função monta o texto. Sem dado de jogador além do que já aparece no post (autor e legenda).

export type LinhaHistoricoNpc = {
  id: string;
  post_id: string;
  data_ms: number;
  npc_nome: string;
  npc_handle: string;
  lado: string; // "fa" | "hater" | "" (neutro)
  intensidade: number;
  artista: string;
  rede: string;
  modo: string;
  legenda: string;
  texto: string;
  resp_texto: string;
  oculto: number;
  denuncias: number;
  curtidas: number;
};

const LADO: Record<string, string> = { fa: "F", hater: "H" };
const ladoDe = (l: LinhaHistoricoNpc) => `${LADO[l.lado] ?? "N"}${l.lado ? l.intensidade : ""}`;
const dia = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const umaLinha = (t: string, max = 400) => {
  const s = (t || "").replace(/\s+/g, " ").trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};
const SO_EMOJI = /^[\p{Extended_Pictographic}\p{Emoji_Component}\s]+$/u;
const palavras = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);
const pct = (n: number, total: number) => (total ? `${Math.round((n / total) * 100)}%` : "0%");

export type MemoriaNoRelatorio = { npc: string; artista: string; lembrancas: string[] };

export function montarRelatorioNpc(
  linhas: LinhaHistoricoNpc[],
  periodo: { deMs: number; ateMs: number },
  memorias: MemoriaNoRelatorio[] = [],
): string {
  const total = linhas.length;
  const emoji = linhas.filter((l) => SO_EMOJI.test(l.texto.trim())).length;
  const curtos = linhas.filter((l) => !SO_EMOJI.test(l.texto.trim()) && palavras(l.texto) <= 3).length;
  const longos = linhas.filter((l) => palavras(l.texto) > 15).length;
  const respostas = linhas.filter((l) => l.resp_texto).length;
  const porLado = (lado: string) => linhas.filter((l) => l.lado === lado).length;
  const ocultos = linhas.filter((l) => l.oculto).length;
  const denunciados = linhas.filter((l) => l.denuncias > 0).length;
  const repetidos = [...linhas.reduce((m, l) => m.set(l.texto.trim().toLowerCase(), (m.get(l.texto.trim().toLowerCase()) ?? 0) + 1), new Map<string, number>())]
    .filter(([, n]) => n > 1)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  const out: string[] = [];
  out.push(`# Comentários de NPC — ${dia(periodo.deMs)} a ${dia(periodo.ateMs)}`);
  out.push("");
  out.push("Arquivo para revisão semanal com o Claude: o que soa real, o que soa robô, o que repetiu, o que não combina com o post.");
  out.push("Legenda do lado: F = fã, H = hater, N = sem lado (número = intensidade 1–3). ↳ = resposta a outro comentário.");
  out.push("");
  out.push("## Números da semana");
  out.push("");
  out.push(`- Comentários: ${total} em ${new Set(linhas.map((l) => l.post_id)).size} posts`);
  out.push(`- Por lado: fã ${porLado("fa")} · hater ${porLado("hater")} · sem lado ${total - porLado("fa") - porLado("hater")}`);
  out.push(`- Tamanho: só emoji ${pct(emoji, total)} · até 3 palavras ${pct(curtos, total)} · mais de 15 palavras ${pct(longos, total)}`);
  out.push(`- Respostas entre comentários: ${respostas}`);
  out.push(`- Ocultados pelo admin: ${ocultos} · com denúncia: ${denunciados}`);
  if (repetidos.length) out.push(`- Textos repetidos: ${repetidos.map(([t, n]) => `"${umaLinha(t, 60)}" ×${n}`).join(" · ")}`);
  out.push("");

  const marcados = linhas.filter((l) => l.oculto || l.denuncias > 0);
  if (marcados.length) {
    out.push("## Ocultados ou denunciados (olhar primeiro)");
    out.push("");
    for (const l of marcados) out.push(`- [${ladoDe(l)}] ${l.npc_nome} em ${l.artista}: "${umaLinha(l.texto)}"${l.oculto ? " · oculto" : ""}${l.denuncias ? ` · ${l.denuncias} denúncia(s)` : ""}`);
    out.push("");
  }

  out.push("## Por post");
  const porPost = new Map<string, LinhaHistoricoNpc[]>();
  for (const l of [...linhas].sort((a, b) => a.data_ms - b.data_ms)) porPost.set(l.post_id, [...(porPost.get(l.post_id) ?? []), l]);
  for (const [postId, ls] of porPost) {
    const p = ls[0]!;
    out.push("");
    out.push(`### ${p.artista || "?"} · ${p.rede || "?"} · ${dia(p.data_ms)} · modo ${p.modo || "?"} · ${postId}`);
    out.push("");
    out.push(`> ${umaLinha(p.legenda, 600) || "(sem legenda)"}`);
    out.push("");
    for (const l of ls) {
      const marca = [l.curtidas ? `♥${l.curtidas}` : "", l.oculto ? "oculto" : "", l.denuncias ? `${l.denuncias} denúncia(s)` : ""].filter(Boolean).join(" · ");
      const resp = l.resp_texto ? ` ↳ "${umaLinha(l.resp_texto, 120)}"` : "";
      out.push(`- [${ladoDe(l)}] ${l.npc_nome} (${l.npc_handle}):${resp} ${umaLinha(l.texto)}${marca ? `  _(${marca})_` : ""}`);
    }
  }
  if (!total) out.push("", "Nenhum comentário de NPC no período.");
  if (memorias.length) {
    out.push("", "## Memórias atualizadas na semana", "");
    out.push("O que cada NPC guardou do artista (fã: conexões; hater: argumentos). A mais nova primeiro.", "");
    for (const m of memorias) out.push(`- ${m.npc} sobre ${m.artista}: ${m.lembrancas.map((l) => `"${umaLinha(l, 140)}"`).join(" · ")}`);
  }
  out.push("");
  return out.join("\n");
}
