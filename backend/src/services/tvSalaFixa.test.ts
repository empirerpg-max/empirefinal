import { test, expect, describe, beforeEach } from "bun:test";
// Sala fixa da Empire TV (fase 1d, G1): o servidor diz qual é o programa
// atual e o chat usa uma chave fixa. Uso: bun test backend/src/services/tvSalaFixa.test.ts
import type { ProgramaRow, EventoRealTV } from "./tvGrade";
import {
  CHAVE_CHAT_SALA,
  escolherSalaAtual,
  eventosReaisComMemoria,
  esquecerEventosReais,
} from "./tvSalaFixa";
import { aoVivoDaLinha, contarChatPorTransmissao } from "../controllers/tvController";

// Horário de Brasília (UTC-3) → ms, igual parseDataHorario do controller.
const brt = (dia: number, mes: number, hh: number, mm: number) => Date.UTC(2026, mes - 1, dia, hh + 3, mm);

function linha(id: string, titulo: string, data: string, horario: string, statusRaw = ""): ProgramaRow {
  return {
    id,
    rowIndex: Number(id.replace(/\D/g, "")) || 0,
    titulo,
    categoria: "",
    subtitulo: "",
    cover: "",
    stream_url: "",
    topico_url: "",
    salaId: "",
    data,
    horario,
    duracao_seg: 0,
    buff: "",
    statusRaw,
    tipoEvento: "",
  };
}

// Grade de 02/12: Empire Hits em 3 segmentos (cada linha da planilha era uma
// "sala" antes) e um programa depois.
function gradeDe0212(): ProgramaRow[] {
  return [
    linha("row_10", "Empire Hits", "02/12/2026", "20:00"),
    linha("row_11", "Empire Hits", "02/12/2026", "20:40"),
    linha("row_12", "Empire Hits", "02/12/2026", "21:20"),
    linha("row_13", "Empire News", "02/12/2026", "23:00"),
  ];
}

describe("escolherSalaAtual", () => {
  test("grade de 02/12: Empire Hits com Início real → um programa só, o primeiro rowId do grupo", () => {
    const grade = gradeDe0212();
    const eventos: Record<string, EventoRealTV> = { "02/12/2026|Empire Hits": { inicioTs: brt(2, 12, 20, 2) } };
    const sala = escolherSalaAtual(grade, eventos, brt(2, 12, 21, 0));
    expect(sala.programaId).toBe("row_10");
    expect(sala.grupoChave).toBe("02/12/2026|Empire Hits");
    expect(sala.aoVivo).toBe(true);
    expect(sala.proximo?.programaId).toBe("row_13");

    // Mesmo depois do último segmento começar (21:30), continua um só.
    const depois = escolherSalaAtual(grade, eventos, brt(2, 12, 21, 30));
    expect(depois.programaId).toBe("row_10");
    expect(depois.aoVivo).toBe(true);
  });

  test("causa das 'várias salas': o ao_vivo por linha (janela de 6 h) marcava os 3 segmentos juntos", () => {
    const agora = brt(2, 12, 21, 30);
    const aoVivo = gradeDe0212()
      .filter((p) => aoVivoDaLinha(p, agora).aoVivo)
      .map((p) => p.id);
    expect(aoVivo).toEqual(["row_10", "row_11", "row_12"]);
  });

  test("dois grupos com Início real e sem Término: vence o de Início mais recente", () => {
    const grade = [
      linha("row_2", "Programa A", "02/12/2026", "18:00"),
      linha("row_3", "Programa B", "02/12/2026", "19:00"),
    ];
    const eventos: Record<string, EventoRealTV> = {
      "02/12/2026|Programa A": { inicioTs: brt(2, 12, 18, 1) },
      "02/12/2026|Programa B": { inicioTs: brt(2, 12, 19, 3) },
    };
    const sala = escolherSalaAtual(grade, eventos, brt(2, 12, 19, 30));
    expect(sala.programaId).toBe("row_3");
    expect(sala.grupoChave).toBe("02/12/2026|Programa B");
    expect(sala.aoVivo).toBe(true);
  });

  test("grupo com Término (fimTs) não está no ar; o próximo vem da grade por data/hora", () => {
    const grade = gradeDe0212();
    const eventos: Record<string, EventoRealTV> = {
      "02/12/2026|Empire Hits": { inicioTs: brt(2, 12, 20, 2), fimTs: brt(2, 12, 21, 50) },
    };
    const sala = escolherSalaAtual(grade, eventos, brt(2, 12, 22, 0));
    expect(sala.aoVivo).toBe(false);
    expect(sala.proximo).toEqual({ programaId: "row_13", titulo: "Empire News", data: "02/12/2026", horario: "23:00" });
    expect(sala.programaId).toBe("row_13");
  });

  test("sem Início real e sem 'Transmitindo': não está no ar (mesmo dentro da janela de 6 h); programaId = próximo", () => {
    const grade = gradeDe0212();
    // 21:00: Empire Hits (20:00) começou há 1 h, sem Término → ainda é o "próximo/atual".
    const sala = escolherSalaAtual(grade, {}, brt(2, 12, 21, 0));
    expect(sala.aoVivo).toBe(false); // o cliente não envia presença
    expect(sala.proximo?.programaId).toBe("row_10");
    expect(sala.programaId).toBe("row_10");
    expect(sala.grupoChave).toBe("02/12/2026|Empire Hits");
    // 23:30: Empire Hits começou há 3h30 → passa para o Empire News (23:00).
    const tarde = escolherSalaAtual(grade, {}, brt(2, 12, 23, 30));
    expect(tarde.aoVivo).toBe(false);
    expect(tarde.programaId).toBe("row_13");
  });

  test("próximo: programa das 20:00 sem Início às 20:05, com outro às 22:00 → o das 20:00", () => {
    const grade = [
      linha("row_2", "Programa A", "02/12/2026", "20:00"),
      linha("row_3", "Programa B", "02/12/2026", "22:00"),
    ];
    const sala = escolherSalaAtual(grade, {}, brt(2, 12, 20, 5));
    expect(sala.aoVivo).toBe(false);
    expect(sala.proximo?.programaId).toBe("row_2");
    expect(sala.programaId).toBe("row_2");
  });

  test("próximo: grupo das 20:00 já terminado (fimTs mantido) às 20:30 → o das 22:00", () => {
    const grade = [
      linha("row_2", "Programa A", "02/12/2026", "20:00", "Transmitindo"),
      linha("row_3", "Programa B", "02/12/2026", "22:00"),
    ];
    const eventos = { "02/12/2026|Programa A": { inicioTs: brt(2, 12, 20, 0), fimTs: brt(2, 12, 20, 25) } };
    const sala = escolherSalaAtual(grade, eventos, brt(2, 12, 20, 30));
    expect(sala.aoVivo).toBe(false);
    expect(sala.proximo?.programaId).toBe("row_3");
    expect(sala.programaId).toBe("row_3");
  });

  test("programaId é o do segmento MAIS CEDO do grupo, não o da posição na planilha", () => {
    const grade = [
      linha("row_11", "Empire Hits", "02/12/2026", "20:40"),
      linha("row_10", "Empire Hits", "02/12/2026", "20:00"),
      linha("row_13", "Empire News", "02/12/2026", "23:00"),
    ];
    const eventos = { "02/12/2026|Empire Hits": { inicioTs: brt(2, 12, 20, 2) } };
    const sala = escolherSalaAtual(grade, eventos, brt(2, 12, 21, 0));
    expect(sala.programaId).toBe("row_10");
    expect(escolherSalaAtual(grade, {}, brt(2, 12, 19, 0)).proximo).toEqual({
      programaId: "row_10",
      titulo: "Empire Hits",
      data: "02/12/2026",
      horario: "20:00",
    });
  });

  test("'Transmitindo' esquecido de um programa de 2 dias atrás não põe a sala no ar", () => {
    const grade = [
      linha("row_2", "Programa A", "30/11/2026", "20:00", "Transmitindo"),
      linha("row_3", "Programa B", "02/12/2026", "22:00"),
    ];
    const sala = escolherSalaAtual(grade, {}, brt(2, 12, 20, 0));
    expect(sala.aoVivo).toBe(false);
    expect(sala.programaId).toBe("row_3");
    // Dentro de [agora − 12 h, agora + 1 h] vale:
    expect(escolherSalaAtual(grade, {}, brt(30, 11, 23, 0)).aoVivo).toBe(true);
    expect(escolherSalaAtual(grade, {}, brt(30, 11, 19, 30)).aoVivo).toBe(true);
    expect(escolherSalaAtual(grade, {}, brt(30, 11, 18, 30)).aoVivo).toBe(false);
  });

  test("sem próximo na grade: usa o último que passou", () => {
    const sala = escolherSalaAtual(gradeDe0212(), {}, brt(3, 12, 10, 0));
    expect(sala.aoVivo).toBe(false);
    expect(sala.proximo?.programaId).toBe("row_13");
    expect(sala.programaId).toBe("row_13");
  });

  test("grade vazia: nada no ar e nada na grade", () => {
    expect(escolherSalaAtual([], {}, brt(3, 12, 10, 0))).toEqual({
      programaId: null,
      grupoChave: null,
      aoVivo: false,
      proximo: null,
    });
  });

  test("status 'Transmitindo' na planilha sem Início real: aoVivo true (jeito de hoje)", () => {
    const grade = [
      linha("row_10", "Empire Hits", "02/12/2026", "20:00"),
      linha("row_11", "Empire Hits", "02/12/2026", "20:40", "Transmitindo"),
      linha("row_13", "Empire News", "02/12/2026", "23:00"),
    ];
    const sala = escolherSalaAtual(grade, {}, brt(2, 12, 20, 45));
    expect(sala.aoVivo).toBe(true);
    expect(sala.programaId).toBe("row_10");
    expect(sala.grupoChave).toBe("02/12/2026|Empire Hits");
    expect(sala.proximo?.programaId).toBe("row_13");
  });

  test("'Transmitindo' na planilha mas Término real já marcado: não está no ar", () => {
    const grade = [linha("row_10", "Empire Hits", "02/12/2026", "20:00", "Transmitindo")];
    const eventos = { "02/12/2026|Empire Hits": { inicioTs: brt(2, 12, 20, 0), fimTs: brt(2, 12, 21, 0) } };
    expect(escolherSalaAtual(grade, eventos, brt(2, 12, 21, 30)).aoVivo).toBe(false);
  });
});

describe("eventosReaisComMemoria", () => {
  beforeEach(() => esquecerEventosReais());

  test("duas chamadas a menos de 30 s fazem 1 get no KV; depois de esquecer, 2", async () => {
    let gets = 0;
    const kv = {
      get: async (_k: string) => {
        gets++;
        return JSON.stringify({ "02/12/2026|Empire Hits": { inicioTs: 1 } });
      },
      put: async () => {},
    };
    const t0 = 1_000_000;
    const a = await eventosReaisComMemoria(kv, t0);
    const b = await eventosReaisComMemoria(kv, t0 + 29_000);
    expect(gets).toBe(1);
    expect(a).toEqual({ "02/12/2026|Empire Hits": { inicioTs: 1 } });
    expect(b).toEqual(a);

    esquecerEventosReais();
    await eventosReaisComMemoria(kv, t0 + 29_500);
    expect(gets).toBe(2);

    // Passados 30 s, lê de novo.
    await eventosReaisComMemoria(kv, t0 + 29_500 + 30_000);
    expect(gets).toBe(3);
  });

  test("erro do KV não fica guardado na memória", async () => {
    let gets = 0;
    let falhar = true;
    const kv = {
      get: async (_k: string) => {
        gets++;
        if (falhar) throw new Error("KV fora");
        return JSON.stringify({ x: { inicioTs: 5 } });
      },
      put: async () => {},
    };
    expect(await eventosReaisComMemoria(kv, 1000)).toEqual({});
    falhar = false;
    expect(await eventosReaisComMemoria(kv, 2000)).toEqual({ x: { inicioTs: 5 } });
    await eventosReaisComMemoria(kv, 3000);
    expect(gets).toBe(2);
  });
});

describe("contarChatPorTransmissao com a chave fixa", () => {
  test("a URL inclui sala-empire-tv e os filtros created_at; mensagem fora da janela e do bot não contam", async () => {
    expect(CHAVE_CHAT_SALA).toBe("sala-empire-tv");
    process.env.SUPABASE_URL = "http://supa";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "k";
    const inicio = brt(2, 12, 20, 0);
    const fim = brt(2, 12, 22, 0);
    const mensagens = [
      { programa_id: "sala-empire-tv", user_id: "u1", user_name: "Ana", created_at: new Date(brt(2, 12, 20, 30)).toISOString() },
      { programa_id: "row_10", user_id: "u1", user_name: "Ana", created_at: new Date(brt(2, 12, 20, 31)).toISOString() },
      // Fora da janela (programa de outro horário na mesma sala fixa):
      { programa_id: "sala-empire-tv", user_id: "u2", user_name: "Bia", created_at: new Date(brt(2, 12, 23, 10)).toISOString() },
      // Aviso do bot:
      { programa_id: "sala-empire-tv", user_id: "empire-tv", user_name: "Empire TV", created_at: new Date(brt(2, 12, 21, 0)).toISOString() },
    ];
    const urls: string[] = [];
    const fetchOriginal = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const u = String(input);
      urls.push(u);
      // Supabase falso: aplica os filtros que vieram na URL.
      const q = new URL(u).searchParams;
      const ids = (q.get("programa_id") || "").replace(/^in\.\(|\)$/g, "").split(",").map((s) => s.replace(/"/g, ""));
      const filtros = q.getAll("created_at");
      const gte = filtros.find((f) => f.startsWith("gte."))!.slice(4);
      const lte = filtros.find((f) => f.startsWith("lte."))!.slice(4);
      const rows = mensagens.filter(
        (m) => ids.includes(m.programa_id) && m.created_at >= gte && m.created_at <= lte,
      );
      return new Response(JSON.stringify(rows), { status: 200 });
    }) as typeof fetch;
    try {
      const r = await contarChatPorTransmissao(["row_10", "row_11"], inicio, fim);
      expect(urls).toHaveLength(1);
      expect(urls[0]).toContain('"sala-empire-tv"');
      expect(urls[0]).toContain('"row_10"');
      expect(urls[0]).toContain(`created_at=gte.${new Date(inicio).toISOString()}`);
      expect(urls[0]).toContain(`created_at=lte.${new Date(fim).toISOString()}`);
      expect(r.get("u1")?.count).toBe(2);
      expect(r.has("u2")).toBe(false);
      expect(r.has("empire-tv")).toBe(false);
    } finally {
      globalThis.fetch = fetchOriginal;
    }
  });
});
