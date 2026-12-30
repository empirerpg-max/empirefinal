// PARTICIPAÇÃO AO VIVO: por que a % saía errada e o envio saía cedo demais
// (caso "Wrapped 2026", 29/12/2026 — pedido do dono em 29/12).
//
// Duas causas somadas, as duas conferidas na produção em 30/12/2026:
//
// 1. CHAVE DIVERGENTE NO KV `tv-eventos-reais`. Quem sabe o horário REAL da
//    transmissão é o transmissao.py, que avisa em POST /api/tv/evento-transmissao
//    com o `topico_id` da linha (ex.: "wrapped_202612") — e o controller gravava
//    em `mapa[topico_id]`. Só que a janela de presença (`janelaDoGrupo`), o
//    processamento e a sala fixa liam SÓ `mapa[grupo.chave]`, que é
//    "data|titulo" ("29/12/2026|Wrapped 2026"). Ou seja: o Início/Término real
//    nunca era lido. O comentário do código dizia usar "a MESMA chave KV" e não
//    usava. Sem início real, a janela virava a estimativa da planilha e todo
//    mundo era medido contra o horário errado.
//
// 2. DURAÇÃO FANTASMA DE 5 MINUTOS. A aba Agenda_TV NÃO tem coluna
//    `Duracao_Seg` (cabeçalho real: Programa, Tipo, Material, Buff, Data,
//    Horario, Capa_URL, Status, Topico_ID, Topico_URL, TIPO_EVENTO). Com
//    duração 0 em toda linha, uma transmissão de UMA linha caía no fallback e
//    virava uma transmissão de 5 minutos: o cron a dava por encerrada 10 min
//    depois do horário agendado (5 de fallback + 5 de buffer), calculava a % de
//    todo mundo sobre 5 minutos e marcava como processada pra sempre. Prova:
//    "29/12/2026|Wrapped 2026" (21:30 de Brasília) consta como processada às
//    00:40Z de 30/12, enquanto o D1 tv_presenca mostra as 14 pessoas assistindo
//    entre 02:25Z e 02:32Z — todo mundo creditado ANTES de a transmissão
//    acontecer. A fixture do teste antigo tinha uma coluna "Duracao_Seg" que a
//    planilha real nunca teve, e foi por isso que nada acusou.
//
// Contas puras. Uso: bun test scripts/tv-evento-real-chave.test.ts
import { test, expect } from "bun:test";
import {
  agruparTransmissoes,
  eventoRealDoGrupo,
  parseDataHorario,
  type ProgramaRow,
} from "../backend/src/services/tvGrade";
import { janelaDoGrupo } from "../backend/src/controllers/tvController";

const MIN = 60 * 1000;
const H = 60 * MIN;

/** Linha da Agenda_TV como ela é de verdade: sem duração nenhuma. */
function linha(over: Partial<ProgramaRow> = {}): ProgramaRow {
  return {
    id: "1",
    rowIndex: 2,
    titulo: "Wrapped 2026",
    categoria: "Especial",
    subtitulo: "",
    cover: "",
    stream_url: "",
    topico_url: "",
    salaId: "wrapped_202612",
    data: "29/12/2026",
    horario: "21:30",
    duracao_seg: 0, // a coluna não existe na planilha
    buff: "",
    statusRaw: "Transmitindo",
    tipoEvento: "EVENTOS OFICIAIS, PREMIAÇÕES, SUPERBOWL",
    ...over,
  };
}

test("transmissão de uma linha sem Duracao_Seg não vira uma live de 5 minutos", () => {
  const [g] = agruparTransmissoes([linha()]);
  const inicio = parseDataHorario("29/12/2026", "21:30")!;
  // O que acontecia antes: endTs = início + 5 min, então o cron fechava a conta
  // 10 minutos depois do horário agendado e media todo mundo contra 5 minutos.
  expect(g.endTs).not.toBe(inicio + 5 * MIN);
  expect(g.totalDuracaoSeg).toBe(3 * 60 * 60);
  expect(g.endTs! - inicio).toBe(3 * H);
});

test("sem Duracao_Seg, o fim estimado é o começo do próximo programa do dia", () => {
  const [g] = agruparTransmissoes([
    linha(),
    linha({ id: "2", rowIndex: 3, titulo: "Empire Hits", salaId: "hits_1", horario: "23:30" }),
  ]).filter((x) => x.programa === "Wrapped 2026");
  const inicio = parseDataHorario("29/12/2026", "21:30")!;
  expect(g.endTs).toBe(parseDataHorario("29/12/2026", "23:30"));
  expect(g.totalDuracaoSeg).toBe(2 * 60 * 60);
  expect(g.endTs! - inicio).toBe(2 * H);
});

test("com próximo programa na grade, quem manda é a grade (não um piso inventado)", () => {
  const [g] = agruparTransmissoes([
    linha(),
    linha({ id: "2", rowIndex: 3, titulo: "Empire Hits", salaId: "hits_1", horario: "21:40" }),
  ]).filter((x) => x.programa === "Wrapped 2026");
  const inicio = parseDataHorario("29/12/2026", "21:30")!;
  expect(g.endTs).toBe(inicio + 10 * MIN);
  // Piso de 10 min pra grade apertada (ou linha repetida) não zerar a janela.
  const [h] = agruparTransmissoes([
    linha(),
    linha({ id: "2", rowIndex: 3, titulo: "Empire Hits", salaId: "hits_1", horario: "21:35" }),
  ]).filter((x) => x.programa === "Wrapped 2026");
  expect(h.endTs).toBe(inicio + 10 * MIN);
});

test("programa sozinho no dia estimado em 3 h, nunca a noite inteira", () => {
  const [g] = agruparTransmissoes([linha()]);
  const inicio = parseDataHorario("29/12/2026", "21:30")!;
  expect(g.endTs).toBe(inicio + 3 * H);
});

test("vários segmentos sem Duracao_Seg: o fim sai do ritmo dos próprios segmentos, não de 3 h", () => {
  // Achado na revisão de 30/12: a estimativa de 3 h conserta a live de UMA linha
  // (que virava 5 min), mas infla a de VÁRIAS. Três segmentos de 30 em 30 min,
  // sem próximo programa e sem Término avisado, viravam 4 h de janela — quem
  // assistiu os 90 min inteiros receberia ~37% em vez de ~100%, e cairia de
  // faixa de prestígio. O ritmo dos próprios segmentos é a melhor prova que a
  // grade tem do quanto dura o último.
  const [g] = agruparTransmissoes([
    linha({ horario: "20:00" }),
    linha({ id: "2", rowIndex: 3, horario: "20:30" }),
    linha({ id: "3", rowIndex: 4, horario: "21:00" }),
  ]);
  const inicio = parseDataHorario("29/12/2026", "20:00")!;
  expect(g.endTs).toBe(inicio + 90 * MIN);
  expect(g.totalDuracaoSeg).toBe(90 * 60);
});

test("vários segmentos: o próximo programa da grade ainda manda, se vier antes", () => {
  const [g] = agruparTransmissoes([
    linha({ horario: "20:00" }),
    linha({ id: "2", rowIndex: 3, horario: "20:30" }),
    linha({ id: "3", rowIndex: 4, titulo: "Empire Hits", salaId: "hits_1", horario: "20:45" }),
  ]).filter((x) => x.programa === "Wrapped 2026");
  expect(g.endTs).toBe(parseDataHorario("29/12/2026", "20:45"));
});

test("o Início/Término gravado pelo transmissao.py (Topico_ID) é achado pelo grupo", () => {
  const [g] = agruparTransmissoes([linha()]);
  expect(g.chave).toBe("29/12/2026|Wrapped 2026");
  expect(g.salaIds).toEqual(["wrapped_202612"]);
  // Foi assim que o transmissao.py gravou: pelo Topico_ID, não por data|titulo.
  const kv = { wrapped_202612: { inicioTs: 1_000_000, fimTs: 2_000_000 } };
  expect(eventoRealDoGrupo(g, kv)).toEqual({ inicioTs: 1_000_000, fimTs: 2_000_000 });
});

test("Início pelo Topico_ID (robô) e Término por data|titulo (botão do admin) se juntam", () => {
  const [g] = agruparTransmissoes([linha()]);
  const kv = {
    wrapped_202612: { inicioTs: 1_000_000 },
    "29/12/2026|Wrapped 2026": { fimTs: 2_000_000 },
  };
  expect(eventoRealDoGrupo(g, kv)).toEqual({ inicioTs: 1_000_000, fimTs: 2_000_000 });
});

test("sem evento real nenhum, não inventa horário", () => {
  const [g] = agruparTransmissoes([linha()]);
  expect(eventoRealDoGrupo(g, {})).toEqual({});
  expect(eventoRealDoGrupo(g, { outra_sala: { inicioTs: 1 } })).toEqual({});
});

test("a janela de presença usa o horário real avisado pelo Topico_ID", () => {
  const [g] = agruparTransmissoes([linha()]);
  const inicioReal = parseDataHorario("29/12/2026", "23:20")!; // começou 1h50 atrasado
  const fimReal = inicioReal + 70 * MIN;
  const kv = { wrapped_202612: { inicioTs: inicioReal, fimTs: fimReal } };
  const j = janelaDoGrupo(g, kv, fimReal + 10 * MIN, { processamento: true });
  // Antes: a chave não batia, a janela saía da planilha e quem assistiu a live
  // inteira (23:20–00:30) ficava com quase 0%.
  expect(j).toEqual({ inicioMs: inicioReal, fimMs: fimReal, aoVivo: false });
});

test("com Início real pelo Topico_ID e sem Término, a transmissão continua ao vivo", () => {
  const [g] = agruparTransmissoes([linha()]);
  const inicioReal = parseDataHorario("29/12/2026", "23:20")!;
  const agora = inicioReal + 20 * MIN;
  const j = janelaDoGrupo(g, { wrapped_202612: { inicioTs: inicioReal } }, agora);
  expect(j.inicioMs).toBe(inicioReal);
  expect(j.aoVivo).toBe(true);
});
