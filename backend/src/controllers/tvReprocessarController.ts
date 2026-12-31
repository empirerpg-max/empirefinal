// Reprocessar uma transmissão que foi paga no horário errado.
//
// Caso que deu origem a isto (conferido na produção em 30/12/2026): "Wrapped
// 2026", agendada para 29/12 às 21:30 de Brasília, consta em
// TV_Participacao_Processada como processada às 00:40Z de 30/12 — e o D1
// (tv_presenca) mostra as 14 pessoas assistindo das 01:19Z às 02:28Z, ou seja,
// a conta foi fechada ANTES de a transmissão acontecer. Doze delas assistiram
// de 63 a 73 dos 70 minutos reais (90–100%) e não receberam nada disso.
//
// As duas causas já estão corrigidas (ver eventoRealDoGrupo em tvGrade.ts e a
// trava de "ainda ao vivo" em processarParticipacaoTV), mas a correção não
// desfaz o que já foi marcado como processado: a marca é definitiva de
// propósito, pra ninguém ser pago duas vezes. Esta rota é o caminho de volta,
// para um caso por vez, com a conta na mão antes de qualquer escrita.
//
// A janela usada é a da PRÓPRIA PRESENÇA: o primeiro e o último minuto que o
// D1 registrou para essa transmissão. Quando o Início/Término real não foi
// avisado (ou foi avisado e ignorado, que é o caso), é a única prova de quando
// a transmissão esteve no ar de verdade — melhor que qualquer estimativa de
// grade.
//
// GET /api/tv/admin/reprocessar-transmissao?programa_id=wrapped_202612
//     -> SIMULAÇÃO: janela real, % de cada pessoa e a faixa que cada uma pega.
// GET /api/tv/admin/reprocessar-transmissao?programa_id=...&confirmar=1
//     -> grava a janela real no KV, desmarca a transmissão e reprocessa.
//
// Só admin. Nunca apaga linha: a marca antiga vira "(reprocessada) <chave>" na
// própria aba, então o histórico fica.
import { googleSheetsService, normalizeComparison } from "../services/googleSheetsService";
import { getCatalogoDb } from "../services/catalogoDbService";
import { extractBearerToken, requestProvesAdmin } from "../services/sessionService";
import { calcularPresenca, lerPresencaGrupo } from "../services/tvPresenca";
import {
  chavesDoGrupo,
  eventoRealDoGrupo,
  gravarEventosReais,
  lerEventosReais,
  type FlagsKvLike,
} from "../services/tvGrade";
import {
  agruparTransmissoes,
  escolherTier,
  percentualDoJogador,
  processarParticipacaoTV,
  readProgramas,
  readRegras,
  PROCESSADO_SHEET,
} from "./tvController";
import { esquecerEventosReais } from "../services/tvSalaFixa";

const MIN_MS = 60 * 1000;

export async function tvReprocessarTransmissaoController(
  request: Request,
  flagsParam?: FlagsKvLike,
): Promise<Response> {
  const flags = flagsParam || ((globalThis as Record<string, unknown>).__FLAGS_KV__ as FlagsKvLike | undefined);
  const resp = (corpo: unknown, status: number) =>
    new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });
  try {
    if (!extractBearerToken(request)) return resp({ ok: false, erro: "Não autenticado." }, 401);
    if (!(await requestProvesAdmin(request))) return resp({ ok: false, erro: "Apenas admin." }, 403);

    const params = new URL(request.url).searchParams;
    const programaId = (params.get("programa_id") || "").trim();
    const chaveParam = (params.get("chave") || "").trim();
    const confirmar = params.get("confirmar") === "1";
    if (!programaId && !chaveParam) {
      return resp({ ok: false, erro: "programa_id (Topico_ID) ou chave é obrigatório." }, 400);
    }

    const grupos = agruparTransmissoes(await readProgramas());
    const grupo = grupos.find(
      (g) =>
        (programaId && (g.rowIds.includes(programaId) || g.salaIds.includes(programaId))) ||
        (chaveParam && g.chave === chaveParam),
    );
    if (!grupo) return resp({ ok: false, erro: "Transmissão não encontrada na Agenda_TV." }, 404);

    const db = getCatalogoDb();
    if (!db) return resp({ ok: false, erro: "D1 indisponível neste ambiente." }, 503);
    const presenca = await lerPresencaGrupo(db, grupo.rowIds);
    if (presenca.size === 0) {
      return resp(
        { ok: false, erro: `Nenhuma presença no D1 para essa transmissão (${grupo.rowIds.join(", ")}) — sem isso não dá pra saber quando ela esteve no ar.` },
        400,
      );
    }

    // Janela real = do primeiro ao último minuto registrado por qualquer pessoa.
    let primeiroMin = Infinity;
    let ultimoMin = -Infinity;
    for (const { minutos } of presenca.values()) {
      for (const m of minutos) {
        if (m < primeiroMin) primeiroMin = m;
        if (m > ultimoMin) ultimoMin = m;
      }
    }
    const inicioTs = primeiroMin * MIN_MS;
    const fimTs = (ultimoMin + 1) * MIN_MS;

    const tiers = readRegras().then((r) => r.get(normalizeComparison((grupo.tipoEvento || "").trim())));
    const faixas = await tiers;

    const pessoas = [...presenca.entries()]
      .map(([jogadorId, p]) => {
        const calc = calcularPresenca(p.minutos, inicioTs, fimTs);
        const percentual = percentualDoJogador("d1", calc.pct, 0);
        return {
          jogadorId,
          nome: p.nome || "Anônimo",
          minutosPresentes: calc.minutosPresentes,
          duracaoMin: calc.duracaoMin,
          percentual,
          faixa: escolherTier(faixas, percentual)?.label || null,
        };
      })
      .sort((a, b) => b.percentual - a.percentual);

    // Onde está a marca de processado (pra desmarcar sem apagar linha).
    const processadoRows = (await googleSheetsService.agendaTV.readValues(PROCESSADO_SHEET).catch(() => [])) || [];
    const chaves = chavesDoGrupo(grupo);
    const linhaMarca = processadoRows.findIndex((r) => chaves.includes((r?.[0] || "").trim())) + 1;

    const diagnostico = {
      chave: grupo.chave,
      programa: grupo.programa,
      tipoEvento: grupo.tipoEvento,
      rowIds: grupo.rowIds,
      salaIds: grupo.salaIds,
      janelaReal: {
        inicio: new Date(inicioTs).toISOString(),
        fim: new Date(fimTs).toISOString(),
        minutos: ultimoMin - primeiroMin + 1,
      },
      eventoRealGravado: eventoRealDoGrupo(grupo, await lerEventosReais(flags)),
      marcaDeProcessado: linhaMarca > 0 ? { linha: linhaMarca, processadoEm: processadoRows[linhaMarca - 1]?.[2] || "" } : null,
      faixasDoTipo: (faixas || []).map((f) => `${f.min}-${f.max}% => ${f.label}`),
      pessoas,
    };

    if (!confirmar) {
      return resp(
        {
          ok: true,
          modo: "simulacao",
          aviso:
            "Nada foi gravado. Com confirmar=1: a janela real vai pro KV, a marca de processado vira \"(reprocessada) <chave>\" e o processamento roda. Quem já tiver recebido linha em REGISTRO no processamento errado recebe de novo — confira antes, e se duplicar use /api/tv/admin/corrigir-registro-reprocessamento.",
          ...diagnostico,
        },
        200,
      );
    }

    if (!flags) return resp({ ok: false, erro: "KV FLAGS indisponível neste ambiente." }, 503);
    // 1. Janela real no KV, em TODAS as chaves do grupo. Quem lê
    // (eventoRealDoGrupo) junta a chave do grupo com o Topico_ID e pega o menor
    // início e o maior fim — gravar só numa deixaria um início velho sob a outra
    // valendo, e a conta executada não seria a que a simulação mostrou.
    const mapa = await lerEventosReais(flags);
    for (const chave of chavesDoGrupo(grupo)) mapa[chave] = { inicioTs, fimTs };
    await gravarEventosReais(flags, mapa);
    esquecerEventosReais();
    // 2. Desmarca (sem apagar a linha: o histórico fica).
    if (linhaMarca > 0) {
      const antiga = (processadoRows[linhaMarca - 1]?.[0] || "").trim();
      const gravou = await googleSheetsService.agendaTV.updateValues(PROCESSADO_SHEET, `A${linhaMarca}`, [
        [`(reprocessada) ${antiga}`],
      ]);
      if (gravou === false) {
        return resp({ ok: false, erro: `Não consegui desmarcar a linha ${linhaMarca} de ${PROCESSADO_SHEET} — nada foi reprocessado.`, ...diagnostico }, 502);
      }
    }
    // 3. Reprocessa (agora a janela é a real; a trava de "ainda ao vivo" não pega,
    //    porque o Término real está gravado).
    const resultado = await processarParticipacaoTV(flags);
    return resp({ ok: true, modo: "aplicado", resultado, ...diagnostico }, 200);
  } catch (error: any) {
    console.error("[tvReprocessarTransmissaoController] Erro:", error);
    return resp({ ok: false, erro: error?.message || "Erro ao reprocessar transmissão." }, 500);
  }
}
