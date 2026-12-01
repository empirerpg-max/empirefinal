import { test, expect } from "bun:test";
import { montarPraFazer, abertasAgora, diaMes, type EntradaPraFazer } from "../src/lib/inicio/praFazer";

const vazio: EntradaPraFazer = { turne: null, presave: null, performance: null, perfis: null, ponto: null, indicar: null, votacao: null, festival: null };

test("nada pendente ou tudo falhou = lista vazia", () => {
  expect(montarPraFazer(vazio)).toEqual([]);
  expect(montarPraFazer({ ...vazio, turne: [], presave: [], performance: [], perfis: [], ponto: [] })).toEqual([]);
});

test("turnê só com a missão de hoje", () => {
  const t = { idUnico: "T1", artista: "Nova Valente", nomeTurne: "Neon Tour", showNumero: 12, cidade: "São Paulo" };
  expect(montarPraFazer({ ...vazio, turne: [{ ...t, hoje: false }] })).toEqual([]);
  expect(montarPraFazer({ ...vazio, turne: [{ ...t, hoje: true }] })[0]).toMatchObject({
    id: "turne", titulo: "Ação do dia na turnê", apoio: "Neon Tour · show 12 · São Paulo", icone: "ticket", cor: "#10b981",
    para: { to: "/tours/$nome", params: { nome: "Nova Valente" }, search: { id: "T1" } } });
});

test("ponto conta músicas sem nenhuma categoria", () => {
  const ponto = [{ musicas: [{ categorias: { a: "", b: "" } }, { categorias: { a: "40%", b: "" } }, { categorias: {} }] }];
  expect(montarPraFazer({ ...vazio, ponto })[0]).toMatchObject({
    id: "ponto", titulo: "Distribuir seus pontos da semana", apoio: "2 músicas sem pontos · fecha terça 23:59",
    icone: "target", cor: "#0ea5e9", para: { to: "/ponto" } });
  expect(montarPraFazer({ ...vazio, ponto: [{ musicas: [{ categorias: { a: " " } }] }] })[0].apoio).toBe("1 música sem pontos · fecha terça 23:59");
  expect(montarPraFazer({ ...vazio, ponto: [{ musicas: [{ categorias: { a: "10%" } }] }] })).toEqual([]);
});

test("ordem fixa de U8 e votação com categorias", () => {
  const e = { ...vazio, perfis: [{ nome: "Lumi Ray", faltando: ["nacionalidade", "estilo"] }],
    votacao: { premiacao: "VMA", encerramento: "28/11/2026", categorias: 6 }, performance: [{ premiacao: "VMA", artista: "Kai" }] };
  expect(montarPraFazer(e).map((i) => i.id)).toEqual(["performance", "perfil", "votacao"]);
  expect(montarPraFazer(e)[0]).toMatchObject({ apoio: "VMA · Kai", icone: "mic", cor: "#ec4899", para: { to: "/empire-play/gestao", search: { acao: "performance" } } });
  expect(montarPraFazer(e)[1]).toMatchObject({ titulo: "Complete o perfil de Lumi Ray", apoio: "Falta: nacionalidade e estilo",
    icone: "user", cor: "#f59e0b", para: { to: "/artistas/$nome", params: { nome: "Lumi Ray" }, search: { aba: "gestao" } } });
  expect(montarPraFazer(e)[2]).toMatchObject({ titulo: "Votação do VMA aberta", apoio: "Termina em 28/11 · 6 categorias",
    icone: "trophy", cor: "#f59e0b", para: { to: "/premiacoes/votacao" } });
});

test("performance com 2+ pendências e perfil de cada artista", () => {
  const e = { ...vazio, performance: [{ premiacao: "VMA", artista: "Kai" }, { premiacao: "VMA", artista: "Lumi" }],
    perfis: [{ nome: "A", faltando: ["estilo"] }, { nome: "B", faltando: ["nacionalidade"] }] };
  const r = montarPraFazer(e);
  expect(r[0].apoio).toBe("2 pendentes");
  expect(r.slice(1).map((i) => [i.titulo, i.apoio])).toEqual([["Complete o perfil de A", "Falta: estilo"], ["Complete o perfil de B", "Falta: nacionalidade"]]);
});

test("pre-save: 1ª missão pendente com tipo de campanha ativa", () => {
  const presave = [
    { albumTituloFull: "Velho", status: "encerrada", missoes: [{ dia: 1, tipo: "bastidores", status: "pendente" }] },
    { albumTituloFull: "Neon", status: "ativa", missoes: [
      { dia: 1, tipo: "post_anuncio", status: "completa" }, { dia: 2, tipo: null, status: "pendente" },
      { dia: 3, tipo: "entrevista", status: "pendente" }] },
  ];
  expect(montarPraFazer({ ...vazio, presave })[0]).toMatchObject({ id: "presave", titulo: "Missão do pre-save · dia 3",
    apoio: "Entrevista · Neon", icone: "rocket", cor: "#957AF8",
    para: { to: "/empire-play/gestao-presave", search: { aba: "minhas" } } });
  expect(montarPraFazer({ ...vazio, presave: [presave[0]] })).toEqual([]);
});

test("indicar, votação e festival no Pra fazer", () => {
  const r = montarPraFazer({ ...vazio, indicar: { premiacao: "Grammy", encerramento: "2026-12-05", minhas: 1 },
    votacao: { premiacao: "VMA", encerramento: "28/11/2026", categorias: null }, festival: { nome: "Festivais", prazo: "17/11 às 23:59 (horário de Brasília)" } });
  expect(r.map((i) => [i.id, i.titulo, i.apoio])).toEqual([
    ["indicar", "Indicar ao Grammy", "Indicações até 05/12 · 1 indicação sua"],
    ["votacao", "Votação do VMA aberta", "Termina em 28/11"],
    ["festival", "Inscrição: Festivais", "Inscrições abertas até 17/11"]]);
  expect(r[2]).toMatchObject({ icone: "ticket", cor: "#ec4899", para: { to: "/festivais/inscricao" } });
  expect(montarPraFazer({ ...vazio, indicar: { premiacao: "G", encerramento: "x", minhas: 0 } })[0].apoio).toBe("Indicações até x");
});

test("abertasAgora", () => {
  const r = abertasAgora({ indicar: { premiacao: "VMA 2026", encerramento: "2026-11-30", minhas: 2 }, votacao: null,
    festival: { nome: "Festivais", prazo: "17/11 às 23:59 (horário de Brasília)" } });
  expect(r.map((i) => [i.titulo, i.apoio])).toEqual([
    ["Indicar ao VMA 2026", "Indicações até 30/11 · 2 indicações suas"],
    ["Inscrição: Festivais", "Inscrições abertas até 17/11"]]);
  const v = abertasAgora({ indicar: null, votacao: { premiacao: "VMA", encerramento: "28/11/2026", categorias: 1 }, festival: null });
  expect(v).toEqual([{ id: "votacao", titulo: "Votação do VMA", apoio: "Termina em 28/11 · 1 categoria", icone: "star", cor: "#e11d48",
    para: { to: "/premiacoes/votacao" } }]);
  expect(abertasAgora({ indicar: null, votacao: null, festival: null })).toEqual([]);
});

test("diaMes", () => {
  expect(diaMes("28/11/2026")).toBe("28/11");
  expect(diaMes("2026-11-28")).toBe("28/11");
  expect(diaMes("17/11 às 23:59 (horário de Brasília)")).toBe("17/11");
  expect(diaMes("2026-11-28T23:59:00-03:00")).toBe("28/11");
  expect(diaMes("em breve")).toBe("em breve");
});
