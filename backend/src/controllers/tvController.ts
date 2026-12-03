import { googleSheetsService, normalizeText, normalizeComparison, appendRows } from "../services/googleSheetsService";
import { somarPrestigio } from "../services/prestigioService";
import { readRuntimeEnv } from "../google/service-account";
import { verifySessionToken, extractBearerToken, requestProvesAdmin } from "../services/sessionService";
import { getCatalogoDb } from "../services/catalogoDbService";
import { kickChannelFromUrl, statusKick, type KickStatus } from "../services/kickStatus";
import {
  criarEnquete,
  votar,
  encerrar as encerrarEnquete,
  listarEnquetes,
  idsEnquetesAbertas,
  resultadoEnquete,
  votantesEnquete,
} from "../services/tvEnquetes";
import {
  minutosDeIdades,
  calcularPresenca,
  garantirTabelaPresenca,
  gravarMinutosPresenca,
  lerPresencaGrupo,
  apagarPresencaAntiga,
} from "../services/tvPresenca";
import {
  CHAVE_CHAT_SALA,
  escolherSalaAtual,
  eventosReaisComMemoria,
  esquecerEventosReais,
  type SalaAtual,
} from "../services/tvSalaFixa";

// "Programacao_RPG" é uma aba antiga/duplicada que ficou sem manutenção —
// as capas lá estão todas com o link quebrado (uc?export=view&id= sem
// nenhum ID depois do "="). A aba realmente mantida hoje, com capas válidas,
// é "Agenda_TV" (confirmado pelo usuário) — layout diferente, sem coluna de
// duração (Duracao_Seg simplesmente não existe nela, por isso fica sempre 0
// aqui; nada no app hoje depende desse valor pra funcionar de verdade, só
// afeta o cálculo interno de "ao vivo agora"/progresso assistido).
const PROGRAMACAO_SHEET = "Agenda_TV";
const PRESENCA_SHEET = "Presenca_TV";

export interface ProgramaRow {
  id: string;
  rowIndex: number;
  titulo: string;
  categoria: string;
  subtitulo: string;
  cover: string;
  stream_url: string;
  topico_url: string;
  salaId: string;
  data: string;
  horario: string;
  duracao_seg: number;
  buff: string;
  statusRaw: string;
  tipoEvento: string;
}

// Empire TV roda em horário de Brasília (UTC-3), sem horário de verão.
export function parseDataHorario(data: string, horario: string): number | null {
  const m = data.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const h = horario.match(/^(\d{1,2}):(\d{2})$/);
  if (!m || !h) return null;
  const [, dd, mm, yyyy] = m;
  const [, hh, min] = h;
  // Date.UTC + 3h compensa o UTC-3 de Brasília.
  return Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd), Number(hh) + 3, Number(min));
}

export async function readProgramas(): Promise<ProgramaRow[]> {
  const rows = await googleSheetsService.agendaTV.readValues(PROGRAMACAO_SHEET).catch(() => []);
  if (!rows || rows.length < 2) return [];
  // Agenda_TV: Programa, Tipo, Material, Buff, Data, Horario, Capa_URL, Status, Topico_ID, Topico_URL, TIPO_EVENTO
  const headers = rows[0].map((h) => normalizeComparison(h));
  const tipoEventoCol = headers.findIndex((h) => h === "tipo_evento");
  // Antes essa coluna não existia na aba (por isso ficava sempre 0, o que
  // quebrava silenciosamente o cálculo de % de presença — a duração total da
  // transmissão dava 0 e o percentual de presença nunca passava de 0%, mesmo
  // com o jogador assistindo a live inteira). Procura pelo cabeçalho em vez
  // de posição fixa, pra funcionar tanto se a coluna já existir hoje quanto
  // se for adicionada depois em qualquer posição.
  const duracaoSegCol = headers.findIndex((h) => h === "duracao_seg");

  return rows
    .slice(1)
    .map((r, i) => ({
      rowIndex: i + 2,
      programa: normalizeText(r[0]),
      tipo: normalizeText(r[1]),
      material: normalizeText(r[2]),
      buff: normalizeText(r[3]),
      status: normalizeText(r[7]),
      data: normalizeText(r[4]),
      horario: normalizeText(r[5]),
      duracaoSeg: duracaoSegCol >= 0 ? Number(r[duracaoSegCol]) || 0 : 0,
      // Topico_ID = ID de sala único por transmissão (ex: "empirehits_20260602_2015"),
      // criado manualmente em Agenda_TV e replicado em Programacao_TV — é o que
      // realmente identifica "essa transmissão específica" (título+data sozinhos
      // repetem em reprises/mesmo programa em datas diferentes com mesmo nome).
      salaId: normalizeText(r[8]),
      topicoUrl: normalizeText(r[9]),
      capaUrl: normalizeText(r[6]),
      tipoEvento: tipoEventoCol >= 0 ? normalizeText(r[tipoEventoCol]) : "",
    }))
    .filter((r) => r.programa)
    .map((r) => ({
      // Antes o "id" era sempre `row_${rowIndex}` — a posição da linha na
      // planilha. Como o Topico_ID (salaId) já é preenchido manualmente
      // pelo usuário exatamente pra ser "o identificador estável dessa
      // transmissão específica" (ver comentário no tipo acima), usar a
      // posição da linha em vez dele quebrava tudo que depende de um id
      // ESTÁVEL entre uma leitura e outra: assim que alguém edita a Agenda_TV
      // (adiciona/reordena uma linha) durante o dia, toda transmissão abaixo
      // da edição muda de "id" no meio do evento — o chat resseta pra quem
      // já estava vendo, a presença registrada até ali vira outro id, e duas
      // pessoas que carregaram a tela em momentos diferentes (antes/depois
      // da edição) acabam em salas de chat diferentes falando do mesmo
      // programa ao vivo. Usar o salaId (quando preenchido) resolve tudo
      // isso de uma vez, porque ele não muda com a posição da linha.
      id: r.salaId || `row_${r.rowIndex}`,
      rowIndex: r.rowIndex,
      titulo: r.programa,
      categoria: r.tipo,
      subtitulo: r.material,
      cover: r.capaUrl,
      stream_url: r.topicoUrl,
      topico_url: r.topicoUrl,
      salaId: r.salaId,
      data: r.data,
      horario: r.horario,
      duracao_seg: r.duracaoSeg,
      buff: r.buff,
      statusRaw: r.status,
      tipoEvento: r.tipoEvento,
    }));
}

/**
 * "Ao vivo" por LINHA da grade (campo `ao_vivo` de GET /api/tv/programas,
 * usado pela grade e por clientes antigos). Cada linha é um segmento, então
 * vários segmentos do mesmo programa podem estar "ao vivo" juntos pela
 * janela de 6 h — a sala fixa NÃO usa isto (ver services/tvSalaFixa.ts).
 */
export function aoVivoDaLinha(p: ProgramaRow, now: number): { aoVivo: boolean; finalizado: boolean } {
  const statusLower = p.statusRaw.toLowerCase();
  // "Transmitindo" na planilha é a fonte da verdade — o admin marca
  // manualmente quando a live começa. O cálculo por horário (abaixo)
  // era o único jeito antes, mas como "Agenda_TV" não tem coluna de
  // duração (duracao_seg sempre 0), a "janela" de transmissão durava 0
  // segundos e NUNCA batia com o horário atual — status "Transmitindo"
  // era sempre ignorado. Por isso nada aparecia como ao vivo mesmo com
  // o status certo na planilha.
  const statusDizAoVivo = statusLower === "transmitindo" || statusLower === "ao vivo" || statusLower === "ao_vivo";
  const statusDizFinalizado =
    statusLower === "finalizado" || statusLower === "concluido" || statusLower === "concluído";
  const start = parseDataHorario(p.data, p.horario);
  // "duracao_seg" quase nunca vem preenchido (a aba real, Agenda_TV, não
  // tem essa coluna) — usar só ele fazia a "janela" de transmissão durar
  // 0 segundos, então NUNCA batia com o horário atual e a live nunca
  // começava sozinha (só ativando manualmente o status). Com duração
  // desconhecida, assume uma janela padrão generosa (6h) a partir do
  // horário agendado — a transmissão entra ao vivo sozinha no horário
  // marcado e sai sozinha depois de um tempo razoável se ninguém
  // finalizar manualmente. "Finalizado" na planilha sempre corta a
  // transmissão na hora, mesmo se ainda estiver dentro dessa janela.
  const JANELA_PADRAO_MS = 6 * 60 * 60 * 1000;
  const duracaoMs = p.duracao_seg > 0 ? p.duracao_seg * 1000 : JANELA_PADRAO_MS;
  const end = start !== null ? start + duracaoMs : null;
  const aoVivoPorHorario = start !== null && end !== null && now >= start && now <= end && !statusDizFinalizado;
  const aoVivo = !statusDizFinalizado && (statusDizAoVivo || aoVivoPorHorario);
  const finalizado = !aoVivo && statusDizFinalizado;
  return { aoVivo, finalizado };
}

/**
 * GET /api/tv/programas
 * Substitui listar_programas_tv + a detecção de "ao vivo agora" do Apps
 * Script legado — tudo numa passada só. "Ao vivo" é calculado comparando o
 * horário de cada linha (Data+Horario, horário de Brasília) com agora.
 */
export async function getProgramasTVController(request?: Request): Promise<Response> {
  try {
    // `?kick=1`: junta o "está ao vivo?" da Kick (por canal) na mesma resposta
    // — a tela da TV fazia dois pedidos a cada checagem (grade + Kick).
    const comKick = !!request && new URL(request.url).searchParams.get("kick") === "1";
    const [programas, presencaRows] = await Promise.all([
      readProgramas(),
      googleSheetsService.agendaTV.readValues(PRESENCA_SHEET).catch(() => []),
    ]);

    const espectadoresPorPrograma = new Map<string, Set<string>>();
    for (const r of presencaRows.slice(1)) {
      const programaId = normalizeText(r[1]);
      const telegramId = normalizeText(r[2]);
      if (!programaId || !telegramId) continue;
      if (!espectadoresPorPrograma.has(programaId)) espectadoresPorPrograma.set(programaId, new Set());
      espectadoresPorPrograma.get(programaId)!.add(telegramId);
    }

    const now = Date.now();
    const data = programas.map((p) => {
      const { aoVivo, finalizado } = aoVivoDaLinha(p, now);
      return {
        id: p.id,
        titulo: p.titulo,
        categoria: p.categoria,
        tipo_evento: p.tipoEvento,
        subtitulo: p.subtitulo,
        cover: p.cover,
        stream_url: p.stream_url,
        topico_url: p.topico_url,
        data: p.data,
        horario: p.horario,
        duracao_min: p.duracao_seg ? Math.round(p.duracao_seg / 60) : undefined,
        buff: p.buff || undefined,
        status: aoVivo ? "transmitindo" : p.statusRaw || undefined,
        ao_vivo: aoVivo,
        finalizado,
        espectadores: espectadoresPorPrograma.get(p.id)?.size || 0,
      };
    });

    let kick: Record<string, KickStatus> | undefined;
    if (comKick) {
      const canais = [...new Set(data.map((p) => kickChannelFromUrl(p.stream_url)).filter((c): c is string => !!c))];
      const st = await Promise.all(canais.map((c) => statusKick(c)));
      kick = Object.fromEntries(st.map((x) => [x.channel, x]));
    }

    // Sala fixa (fase 1d, G1): o programa atual decidido pelo servidor.
    const flags = (globalThis as Record<string, unknown>).__FLAGS_KV__ as FlagsKvLike | undefined;
    let sala: SalaAtual = { programaId: null, grupoChave: null, aoVivo: false, proximo: null };
    try {
      sala = escolherSalaAtual(programas, await eventosReaisComMemoria(flags, now), now);
    } catch (err) {
      console.warn("[getProgramasTVController] Falha ao escolher a sala atual:", err);
    }

    return new Response(JSON.stringify({ success: true, data, ...(kick ? { kick } : {}), sala }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error: any) {
    console.error("[getProgramasTVController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao listar programação da TV." }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}

function jsonPresenca(corpo: unknown, status: number): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

/**
 * POST /api/tv/presenca
 * body: { programa_id, telegram_id, nome, watched_seconds }
 */
export async function registrarPresencaTVController(request: Request): Promise<Response> {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      programa_id?: string;
      telegram_id?: string;
      nome?: string;
      watched_seconds?: number;
      idades_ms?: unknown;
    };
    const programaId = (body.programa_id || "").trim();

    // Corpo novo: o cliente manda só "há quantos ms eu estava presente" e o
    // relógio do servidor decide o minuto. Grava no D1, não na planilha.
    if (body.idades_ms !== undefined) {
      const idades = body.idades_ms;
      if (
        !Array.isArray(idades) ||
        idades.length > 400 ||
        !idades.every((n) => typeof n === "number" && Number.isFinite(n))
      ) {
        return jsonPresenca({ ok: false, erro: "idades_ms inválido." }, 400);
      }
      const sessao = await verifySessionToken(extractBearerToken(request));
      const jogadorId = sessao?.id || (body.telegram_id || "").trim();
      if (!programaId || !jogadorId) {
        return jsonPresenca({ ok: false, erro: "programa_id e jogador são obrigatórios." }, 400);
      }
      const db = getCatalogoDb();
      if (!db) return jsonPresenca({ ok: false, erro: "Banco indisponível." }, 503);
      await garantirTabelaPresenca(db);
      const agora = Date.now();
      const resultado = await gravarMinutosPresenca(
        db,
        {
          programaId,
          jogadorId,
          // Com sessão vale o nome da conta (o corpo é só fallback); até 60.
          nome: (sessao?.usuario || body.nome || "").trim().slice(0, 60) || "Anônimo",
          minutos: minutosDeIdades(agora, idades as number[]),
        },
        agora,
      );
      return jsonPresenca({ ok: true, resultado }, 200);
    }

    const telegramId = (body.telegram_id || "").trim();
    if (!programaId || !telegramId) {
      return new Response(JSON.stringify({ ok: false, erro: "programa_id e telegram_id são obrigatórios." }), {
        status: 400,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }
    await googleSheetsService.agendaTV.appendRow(PRESENCA_SHEET, [
      new Date().toISOString(),
      programaId,
      telegramId,
      body.nome || "Anônimo",
      String(body.watched_seconds || 0),
    ]);
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error: any) {
    console.error("[registrarPresencaTVController] Erro:", error);
    return new Response(JSON.stringify({ ok: false, erro: error.message || "Erro ao registrar presença." }), {
      status: 500,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
}

/**
 * GET /api/tv/presenca?programa_id=...
 */
export async function listarPresencaTVController(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const programaId = normalizeText(url.searchParams.get("programa_id"));
    // `jogador_id`: só a linha dessa pessoa (círculo da sala). Sem ele, a sala
    // toda (aba Participantes).
    const soJogador = normalizeText(url.searchParams.get("jogador_id")) || undefined;
    if (!programaId) {
      return new Response(JSON.stringify({ success: true, data: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }
    // Presença por minuto no D1: se alguém do grupo inteiro (todos os
    // segmentos da transmissão) tem linha lá, calcula por calcularPresenca.
    const db = getCatalogoDb();
    if (db) {
      try {
        await garantirTabelaPresenca(db);
        const grupo = agruparTransmissoes(await readProgramas()).find((g) => g.rowIds.includes(programaId));
        if (grupo) {
          const porJogador = await lerPresencaGrupo(db, grupo.rowIds, soJogador);
          if (porJogador.size > 0) {
            const flags = (globalThis as Record<string, unknown>).__FLAGS_KV__ as FlagsKvLike | undefined;
            const agora = Date.now();
            const janela = janelaDoGrupo(grupo, await lerEventosReais(flags), agora);
            const data = Array.from(porJogador.entries()).map(([id, v]) => {
              const c = calcularPresenca(v.minutos, janela.inicioMs, janela.fimMs);
              return { telegram_id: id, nome: v.nome || "Anônimo", watched_seconds: c.minutosPresentes * 60, percentual: c.pct };
            });
            return jsonPresenca({ success: true, data }, 200);
          }
        }
      } catch (e) {
        console.error("[listarPresencaTVController] D1 falhou, usando planilha:", e);
      }
    }

    const rows = await googleSheetsService.agendaTV.readValues(PRESENCA_SHEET).catch(() => []);
    const normId = normalizeComparison(programaId);

    // Um jogador manda vários "pings" (a cada intervalo assistido) pro mesmo
    // programa — somamos o maior watched_seconds já visto por pessoa, não
    // cada linha isolada, senão o percentual fica errado.
    const porPessoa = new Map<string, { telegram_id: string; nome: string; watched_seconds: number }>();
    for (const r of rows.slice(1)) {
      if (normalizeComparison(r[1]) !== normId) continue;
      const telegramId = normalizeText(r[2]);
      if (!telegramId) continue;
      if (soJogador && telegramId !== soJogador) continue;
      const seconds = Number(r[4] || 0);
      const atual = porPessoa.get(telegramId);
      if (!atual || seconds > atual.watched_seconds) {
        porPessoa.set(telegramId, { telegram_id: telegramId, nome: normalizeText(r[3]) || "Anônimo", watched_seconds: seconds });
      }
    }

    const programas = await readProgramas();
    const programa = programas.find((p) => p.id === programaId);
    const duracaoSeg = programa?.duracao_seg || 0;

    const data = Array.from(porPessoa.values()).map((p) => ({
      ...p,
      percentual: duracaoSeg > 0 ? Math.min(100, Math.round((p.watched_seconds / duracaoSeg) * 100)) : 0,
    }));

    return new Response(JSON.stringify({ success: true, data }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error: any) {
    console.error("[listarPresencaTVController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao listar presença." }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────
// Participação na Empire TV → REGISTRO (métrica de presença + chat)
//
// Uma "transmissão" é um grupo de linhas de Programacao_RPG com a mesma
// Data + Programa (cada linha é só um segmento: vinheta, música, etc). Pra
// cada jogador que participou, calculamos:
//   - % de presença = segundos assistidos (somados em todos os segmentos)
//     / duração total da transmissão (soma de Duracao_Seg dos segmentos).
//   - % de chat = mensagens enviadas no chat da transmissão, numa escala
//     onde 10 mensagens = 100% (linear abaixo disso).
//   - percentual final = o MAIOR dos dois — cobre tanto quem só assiste
//     quanto quem só comenta.
// O percentual é comparado contra a aba "Regras" (TIPO, ENVIO DO TIPO DE
// REGISTRO, PORCENTAGEM) pra achar a faixa certa, e o resultado é gravado
// em REGISTRO (B = jogador, C = vazio, D = "ENVIO DO TIPO DE REGISTRO").
// ─────────────────────────────────────────────────────────────────────────

const REGRAS_SHEET = "Regras";
const PROCESSADO_SHEET = "TV_Participacao_Processada";
const REGISTRO_SHEET = "REGISTRO";
const CHAT_MSGS_PARA_100_PORCENTO = 10;
const MINUTOS_BUFFER_PRE_PROCESSAMENTO = 5;

interface RegraTier {
  label: string; // valor exato da coluna D em REGISTRO (dropdown)
  min: number;
  max: number;
}

// Lê a aba "Regras" e monta um mapa TIPO (normalizado) → faixas de %.
// 100% dinâmico — o usuário pode ajustar rótulos/faixas na planilha a
// qualquer momento, sem precisar mexer no código.
async function readRegras(): Promise<Map<string, RegraTier[]>> {
  const rows = await googleSheetsService.agendaTV.readValues(REGRAS_SHEET).catch(() => []);
  const mapa = new Map<string, RegraTier[]>();
  if (!rows || rows.length < 2) return mapa;

  for (const row of rows.slice(1)) {
    const tipo = normalizeComparison(row[0] || "");
    const label = normalizeText(row[1]);
    const faixaTexto = normalizeText(row[2]);
    if (!tipo || !label) continue;

    const m = faixaTexto.match(/(\d+)\s*a\s*(\d+)/i);
    if (!m) continue;
    const tier: RegraTier = { label, min: Number(m[1]), max: Number(m[2]) };

    if (!mapa.has(tipo)) mapa.set(tipo, []);
    mapa.get(tipo)!.push(tier);
  }

  for (const tiers of mapa.values()) tiers.sort((a, b) => a.min - b.min);
  return mapa;
}

function escolherTier(tiers: RegraTier[] | undefined, percentual: number): RegraTier | null {
  if (!tiers || tiers.length === 0 || percentual < 1) return null;
  const encontrada = tiers.find((t) => percentual >= t.min && percentual <= t.max);
  if (encontrada) return encontrada;
  // Percentual acima da última faixa cadastrada (ex: planilha só vai até
  // "71 a 100%" mas por algum motivo calculamos >100) — usa a mais alta.
  const maisAlta = tiers[tiers.length - 1];
  return percentual > maisAlta.max ? maisAlta : null;
}

export interface BroadcastGroup {
  chave: string;
  data: string;
  programa: string;
  tipoEvento: string;
  rowIds: string[];
  // Topico_ID (salaId) de cada linha do grupo, sem duplicar — é o formato
  // de chave usado em TV_Participacao_Processada ANTES da mudança pra
  // data|titulo. Precisa ficar aqui pro dedup de processarParticipacaoTV
  // conseguir reconhecer transmissões já pagas sob o formato antigo.
  salaIds: string[];
  totalDuracaoSeg: number;
  endTs: number | null;
}

// Margem aplicada ao último segmento quando a duração precisa ser estimada
// (coluna Duracao_Seg ainda não existe/está zerada na planilha) — sem isso o
// último segmento contaria 0s e o total ficaria menor que o real.
const MINUTOS_ESTIMATIVA_ULTIMO_SEGMENTO = 5;

export function agruparTransmissoes(programas: ProgramaRow[]): BroadcastGroup[] {
  const grupos = new Map<string, BroadcastGroup>();
  const startsPorGrupo = new Map<string, number[]>();

  for (const p of programas) {
    // ANTES: usava salaId (Topico_ID) como chave principal, caindo pra
    // data+título só quando salaId vinha vazio. Na prática, Topico_ID não
    // vem preenchido IGUAL em todo segmento da mesma transmissão (às vezes
    // fica em branco num segmento e preenchido no outro, às vezes cada
    // segmento nasce com um ID próprio) — cada variação virava um "grupo"
    // de 1 linha só, cada um processado (e creditado no REGISTRO) como se
    // fosse uma transmissão inteira separada. Foi isso que inundou o
    // REGISTRO de linha repetida do Empire Hits: um programa de várias
    // horas com vários segmentos virava várias "transmissões" de mentira.
    // data+título é mais grosseiro mas muito mais estável (mesmo dia +
    // mesmo nome de programa = mesma transmissão de verdade, quase sempre),
    // então agora é a chave PRINCIPAL; salaId só entra como desempate
    // quando data+título por si só não bastam (ambos vazios).
    const key = (p.data && p.titulo) ? `${p.data}|${p.titulo}` : (p.salaId || `linha_${p.id}`);
    if (!grupos.has(key)) {
      grupos.set(key, {
        chave: key,
        data: p.data,
        programa: p.titulo,
        tipoEvento: p.tipoEvento,
        rowIds: [],
        salaIds: [],
        totalDuracaoSeg: 0,
        endTs: null,
      });
    }
    const grupo = grupos.get(key)!;
    grupo.rowIds.push(p.id);
    if (p.salaId && !grupo.salaIds.includes(p.salaId)) grupo.salaIds.push(p.salaId);
    grupo.totalDuracaoSeg += p.duracao_seg || 0;
    if (!grupo.tipoEvento && p.tipoEvento) grupo.tipoEvento = p.tipoEvento;

    const start = parseDataHorario(p.data, p.horario);
    if (start !== null) {
      if (!startsPorGrupo.has(key)) startsPorGrupo.set(key, []);
      startsPorGrupo.get(key)!.push(start);
      const end = start + (p.duracao_seg || 0) * 1000;
      if (grupo.endTs === null || end > grupo.endTs) grupo.endTs = end;
    }
  }

  // Fallback: se Duracao_Seg não existe/está zerada (totalDuracaoSeg = 0), a
  // duração real é estimada pelo intervalo entre o primeiro e o último
  // segmento (+ margem pro último), em vez de deixar a transmissão inteira
  // sem duração — sem isso, % de presença nunca sai de 0% mesmo com o
  // jogador assistindo a live inteira.
  for (const grupo of grupos.values()) {
    if (grupo.totalDuracaoSeg > 0) continue;
    const starts = startsPorGrupo.get(grupo.chave);
    if (!starts || starts.length === 0) continue;
    const minStart = Math.min(...starts);
    const maxStart = Math.max(...starts);
    const estimadoSeg = Math.round((maxStart - minStart) / 1000) + MINUTOS_ESTIMATIVA_ULTIMO_SEGMENTO * 60;
    grupo.totalDuracaoSeg = estimadoSeg;
    grupo.endTs = maxStart + MINUTOS_ESTIMATIVA_ULTIMO_SEGMENTO * 60 * 1000;
  }

  return Array.from(grupos.values());
}

// Chaves de transmissões já processadas — evita gravar o mesmo evento duas
// vezes a cada vez que o cron roda. Grava a mesma chave usada em
// agruparTransmissoes (Topico_ID/sala quando existe, senão data|programa) —
// senão duas transmissões de sala diferente com mesmo título+data (ex:
// reprise no mesmo dia) ficariam marcadas como a mesma coisa.
async function readProcessados(): Promise<Set<string>> {
  const rows = await googleSheetsService.agendaTV.readValues(PROCESSADO_SHEET).catch(() => []);
  const set = new Set<string>();
  for (const row of rows.slice(1)) {
    const chave = normalizeText(row[0]);
    if (chave) set.add(chave);
  }
  return set;
}

// Soma, por jogador, o total de segundos assistidos ao longo de todos os
// segmentos de uma transmissão (cada segmento tem seu próprio "row_N" em
// Presenca_TV, então uma transmissão inteira é a soma de vários).
async function somarPresencaPorTransmissao(
  rowIds: string[],
): Promise<Map<string, { nome: string; watchedSeconds: number }>> {
  const rows = await googleSheetsService.agendaTV.readValues(PRESENCA_SHEET).catch(() => []);
  const rowIdSet = new Set(rowIds);
  // Timestamp,Programa_ID,Telegram_ID,Nome,Watched_Seconds
  const porSegmento = new Map<string, Map<string, { nome: string; seconds: number }>>();

  for (const r of rows.slice(1)) {
    const programaId = normalizeText(r[1]);
    if (!rowIdSet.has(programaId)) continue;
    const telegramId = normalizeText(r[2]);
    if (!telegramId) continue;
    const seconds = Number(r[4] || 0);
    const nome = normalizeText(r[3]) || "Anônimo";

    if (!porSegmento.has(programaId)) porSegmento.set(programaId, new Map());
    const porPessoa = porSegmento.get(programaId)!;
    const atual = porPessoa.get(telegramId);
    if (!atual || seconds > atual.seconds) {
      porPessoa.set(telegramId, { nome, seconds });
    }
  }

  const total = new Map<string, { nome: string; watchedSeconds: number }>();
  for (const porPessoa of porSegmento.values()) {
    for (const [telegramId, { nome, seconds }] of porPessoa) {
      const atual = total.get(telegramId);
      total.set(telegramId, {
        nome: atual?.nome || nome,
        watchedSeconds: (atual?.watchedSeconds || 0) + seconds,
      });
    }
  }
  return total;
}

function getSupabaseCreds(): { url: string; key: string } {
  const url =
    (typeof process !== "undefined" && process.env?.SUPABASE_URL) ||
    (globalThis as any).__SUPABASE_URL__ ||
    "";
  const key =
    (typeof process !== "undefined" && process.env?.SUPABASE_SERVICE_ROLE_KEY) ||
    (globalThis as any).__SUPABASE_SERVICE_ROLE_KEY__ ||
    "";
  return { url, key };
}

// Conta mensagens de chat por jogador (user_id) numa transmissão — soma de
// todos os segmentos (mesma chave "row_N" usada no chat, igual Presença).
// SÓ conta mensagem mandada dentro da janela real de horário da
// transmissão (inicioTs..fimTs) — antes filtrava só por programa_id (ID da
// sala), sem checar quando a mensagem foi mandada. Como o ID da sala é
// reaproveitado por todo mundo que usar aquele chat (ex: gente testando
// antes/depois do horário real, ou mensagem solta de outro dia na mesma
// sala), isso dava crédito de presença pra quem nunca assistiu a
// transmissão em si — foi assim que um jogador que não estava presente
// ganhou crédito de Empire Hits.
export async function contarChatPorTransmissao(
  rowIds: string[],
  inicioTs: number,
  fimTs: number,
): Promise<Map<string, { nome: string; count: number }>> {
  const resultado = new Map<string, { nome: string; count: number }>();
  const { url, key } = getSupabaseCreds();
  if (!url || !key || rowIds.length === 0) return resultado;

  try {
    // Inclui a chave fixa do chat (sala única, fase 1d): o filtro de janela
    // de horário abaixo é o que impede creditar mensagem ao programa errado.
    const idsParam = [...rowIds, CHAVE_CHAT_SALA].map((id) => `"${id}"`).join(",");
    const inicioIso = new Date(inicioTs).toISOString();
    const fimIso = new Date(fimTs).toISOString();
    const restUrl =
      `${url}/rest/v1/tv_chat_messages?programa_id=in.(${idsParam})` +
      `&created_at=gte.${inicioIso}&created_at=lte.${fimIso}&select=user_id,user_name`;
    const res = await fetch(restUrl, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (!res.ok) return resultado;
    const rows = (await res.json()) as Array<{ user_id: string; user_name: string }>;
    for (const r of rows) {
      const userId = normalizeText(r.user_id);
      // Avisos do bot (enquetes) não são participação de ninguém.
      if (!userId || userId === "empire-tv") continue;
      const atual = resultado.get(userId);
      resultado.set(userId, {
        nome: atual?.nome || normalizeText(r.user_name) || "Anônimo",
        count: (atual?.count || 0) + 1,
      });
    }
  } catch (err) {
    console.warn("[contarChatPorTransmissao] Erro ao consultar Supabase:", err);
  }
  return resultado;
}

// Presença/chat às vezes trazem o nome todo em minúsculo (ex: "weuller" em
// vez de "Weuller") — capitaliza cada palavra antes de gravar em REGISTRO,
// só acabamento visual, não mexe na fonte (Presenca_TV/chat).
function titleCase(nome: string): string {
  return nome
    .split(/(\s+)/)
    .map((parte) => (parte.trim() ? parte[0].toUpperCase() + parte.slice(1).toLowerCase() : parte))
    .join("");
}

// Grava uma linha de participação em REGISTRO — mesmo mecanismo do
// registrarAuditLog (registroLogController.ts), mas coluna C fica vazia
// (não é um conteúdo de chart, é participação na TV).
async function gravarRegistroParticipacaoTV(nomeJogador: string, tipoRegistro: string): Promise<void> {
  try {
    const colunaB = await googleSheetsService.registrosCharts.readValues(REGISTRO_SHEET, "B:B");
    let proximaLinha = colunaB.length + 1;
    while (proximaLinha > 1 && !normalizeText(colunaB[proximaLinha - 2]?.[0])) {
      proximaLinha--;
    }
    await googleSheetsService.registrosCharts.updateValues(
      REGISTRO_SHEET,
      `B${proximaLinha}:D${proximaLinha}`,
      [[titleCase(nomeJogador), "", tipoRegistro]],
    );
  } catch (err) {
    console.warn("[gravarRegistroParticipacaoTV] Erro ao gravar em REGISTRO:", err);
  }
}

/**
 * Processa transmissões da Empire TV recém-encerradas: calcula % de
 * presença/chat por jogador, gera os registros de participação em REGISTRO
 * e marca a transmissão como processada. Chamado pelo cron (ver
 * src/server.ts, handler "scheduled") a cada 10 minutos.
 */
export interface FlagsKvLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

// Motivos de "essa transmissão nunca vira registro" (TIPO_EVENTO vazio, sem
// faixa cadastrada em Regras, chave já processada) só apareciam num
// console.warn que ninguém vê — o admin não tinha como saber que uma
// transmissão inteira (ex: Empire Hits de uma semana) ficou de fora sem
// nenhum aviso. Agora grava no mesmo "error-log" (KV FLAGS) que já alimenta
// /api/debug/error-log, pra dar pra checar depois.
async function registrarDiagnosticoSkip(flags: FlagsKvLike | undefined, mensagem: string): Promise<void> {
  if (!flags) return;
  try {
    const entry = { ts: Date.now(), source: "tv-participacao", message: mensagem, path: undefined };
    const raw = await flags.get("error-log");
    const list = raw ? JSON.parse(raw) : [];
    list.unshift(entry);
    await flags.put("error-log", JSON.stringify(list.slice(0, 50)));
  } catch {
    // Nunca deixar o log de diagnóstico derrubar o processamento em si.
  }
}

// GAP real identificado: o fim de uma transmissão nunca foi conhecido de
// verdade em lugar nenhum acessível pelo backend — nem a Data/Horario+
// margem estimada aqui (Agenda_TV não tem duração real), nem o heurístico
// do Apps Script (fim = início do próximo item agendado, ou +3h). Quem sabe
// o horário real de início/fim é o próprio `transmissao.py` (repo
// empiretv), que agora avisa via POST /api/tv/evento-transmissao logo antes
// de começar a transmitir e logo depois que o ffmpeg termina. Isso é
// guardado aqui (chave única no KV FLAGS, um dicionário {topicoId: {...}})
// e tratado como fonte de verdade — sobrepõe a estimativa por Data/Horario
// sempre que existir. Removido do dicionário assim que a transmissão é
// processada (ver fim de processarParticipacaoTV), pra não crescer sem limite.
const TV_EVENTOS_REAIS_KV_KEY = "tv-eventos-reais";

export interface EventoRealTV {
  inicioTs?: number;
  fimTs?: number;
}

/**
 * Janela de uma transmissão para contar presença: início real > estimado
 * (endTs - duração); fim real > agora (se ainda ao vivo) > endTs.
 * `processamento: true` (só o cron de participação): com início real mas sem
 * fim real e o fim agendado (endTs) já passado, o fim é
 * max(endTs, início real + duração agendada) em vez de "agora" — senão um aviso de fim perdido esticaria a janela até a
 * hora do processamento e derrubaria o % de todo mundo. A rota GET não usa.
 */
export function janelaDoGrupo(
  grupo: BroadcastGroup,
  eventosReais: Record<string, EventoRealTV>,
  agoraMs: number,
  opcoes: { processamento?: boolean } = {},
): { inicioMs: number; fimMs: number; aoVivo: boolean } {
  const real = eventosReais[grupo.chave];
  const estimadoIni = (grupo.endTs ?? agoraMs) - grupo.totalDuracaoSeg * 1000;
  const inicioMs = real?.inicioTs || estimadoIni;
  let fimMs: number;
  let aoVivo: boolean;
  if (real?.fimTs) {
    fimMs = real.fimTs;
    aoVivo = false;
  } else if (opcoes.processamento && real?.inicioTs && grupo.endTs !== null && agoraMs >= grupo.endTs) {
    // Início real atrasado: conta a duração agendada a partir dele, pra
    // janela nunca colapsar em 1 minuto (nem passar da duração agendada).
    fimMs = Math.max(grupo.endTs, real.inicioTs + grupo.totalDuracaoSeg * 1000);
    aoVivo = false;
  } else if (real?.inicioTs || grupo.endTs === null || agoraMs < grupo.endTs) {
    fimMs = agoraMs;
    aoVivo = true;
  } else {
    fimMs = grupo.endTs;
    aoVivo = false;
  }
  return { inicioMs, fimMs: Math.max(fimMs, inicioMs + 1), aoVivo };
}

export async function lerEventosReais(flags: FlagsKvLike | undefined): Promise<Record<string, EventoRealTV>> {
  if (!flags) return {};
  try {
    const raw = await flags.get(TV_EVENTOS_REAIS_KV_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export async function gravarEventosReais(flags: FlagsKvLike, mapa: Record<string, EventoRealTV>): Promise<void> {
  await flags.put(TV_EVENTOS_REAIS_KV_KEY, JSON.stringify(mapa));
}

/**
 * POST /api/tv/evento-transmissao
 * Chamado pelo transmissao.py (repo empiretv) no início real (logo antes do
 * ffmpeg começar) e no fim real (logo depois que o ffmpeg termina) de cada
 * transmissão — dá ao backend o horário verdadeiro, em vez de estimado.
 * body: { topico_id, acao: "inicio" | "fim" }
 * header: X-TV-Webhook-Secret precisa bater com TV_WEBHOOK_SECRET.
 */
export async function registrarEventoTransmissaoController(
  request: Request,
  flagsParam?: FlagsKvLike,
): Promise<Response> {
  // Rota chamada sem `env` (ver handleEmpireApiRoutes) — o binding de KV
  // FLAGS é exposto em globalThis por injectRuntimeEnv (src/server.ts),
  // igual já é feito com os outros secrets de runtime.
  const flags = flagsParam || ((globalThis as Record<string, unknown>).__FLAGS_KV__ as FlagsKvLike | undefined);
  try {
    const segredoEsperado = readRuntimeEnv("TV_WEBHOOK_SECRET");
    const segredoRecebido = request.headers.get("X-TV-Webhook-Secret") || "";
    if (!segredoEsperado || segredoRecebido !== segredoEsperado) {
      return new Response(JSON.stringify({ ok: false, erro: "Não autorizado." }), {
        status: 401,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }
    if (!flags) {
      return new Response(JSON.stringify({ ok: false, erro: "KV FLAGS indisponível neste ambiente." }), {
        status: 503,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }

    const body = (await request.json().catch(() => ({}))) as { topico_id?: string; acao?: string };
    const topicoId = (body.topico_id || "").trim();
    const acao = (body.acao || "").trim();
    if (!topicoId || (acao !== "inicio" && acao !== "fim")) {
      return new Response(
        JSON.stringify({ ok: false, erro: "topico_id e acao ('inicio' ou 'fim') são obrigatórios." }),
        { status: 400, headers: { "Content-Type": "application/json; charset=utf-8" } },
      );
    }

    const mapa = await lerEventosReais(flags);
    const atual = mapa[topicoId] || {};
    if (acao === "inicio") atual.inicioTs = Date.now();
    else atual.fimTs = Date.now();
    mapa[topicoId] = atual;
    await gravarEventosReais(flags, mapa);
    esquecerEventosReais();

    // No fim real, processa na hora em vez de esperar até 10 min do cron —
    // é exatamente o momento que se sabe, com certeza, que já dá pra fechar
    // a conta de participação dessa transmissão.
    let resultado: { transmissoesProcessadas: number; registrosGravados: number } | undefined;
    if (acao === "fim") {
      resultado = await processarParticipacaoTV(flags);
    }

    return new Response(JSON.stringify({ ok: true, resultado }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error: any) {
    console.error("[registrarEventoTransmissaoController] Erro:", error);
    return new Response(JSON.stringify({ ok: false, erro: error.message || "Erro ao registrar evento." }), {
      status: 500,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
}

/**
 * POST /api/tv/evento-admin
 * Botões Início/Término do admin: reforça/corrige o horário real da
 * transmissão na MESMA chave KV usada pelo transmissao.py (chave do grupo).
 * body: { programa_id, acao: "inicio" | "fim" }. Exige sessão de admin
 * (401 sem token, 403 sem ser admin). "inicio" repetido sobrescreve com agora
 * (409 se o "fim" já foi gravado); "fim" roda o processamento (dedup pela
 * marca de processado).
 */
export async function registrarEventoAdminController(
  request: Request,
  flagsParam?: FlagsKvLike,
): Promise<Response> {
  const flags = flagsParam || ((globalThis as Record<string, unknown>).__FLAGS_KV__ as FlagsKvLike | undefined);
  const resp = (corpo: unknown, status: number) =>
    new Response(JSON.stringify(corpo), {
      status,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  try {
    if (!extractBearerToken(request)) return resp({ ok: false, erro: "Não autenticado." }, 401);
    if (!(await requestProvesAdmin(request))) return resp({ ok: false, erro: "Apenas admin." }, 403);
    if (!flags) return resp({ ok: false, erro: "KV FLAGS indisponível neste ambiente." }, 503);

    const body = (await request.json().catch(() => ({}))) as { programa_id?: string; acao?: string };
    const programaId = String(body.programa_id ?? "").trim();
    const acao = String(body.acao ?? "").trim();
    if (!programaId || (acao !== "inicio" && acao !== "fim")) {
      return resp({ ok: false, erro: "programa_id e acao ('inicio' ou 'fim') são obrigatórios." }, 400);
    }

    const grupo = agruparTransmissoes(await readProgramas()).find((g) => g.rowIds.includes(programaId));
    if (!grupo) return resp({ ok: false, erro: "Transmissão não encontrada para esse programa." }, 400);

    const agora = Date.now();
    const mapa = await lerEventosReais(flags);
    const atual = mapa[grupo.chave] || {};
    // Início depois de um Término já gravado colapsaria a janela (quase todo
    // mundo com 0%): recusa em vez de sobrescrever.
    if (acao === "inicio" && atual.fimTs) {
      return resp({ ok: false, erro: "Término já marcado para essa transmissão — o Início não pode mais ser alterado." }, 409);
    }
    if (acao === "inicio") atual.inicioTs = agora;
    else atual.fimTs = agora;
    mapa[grupo.chave] = atual;
    await gravarEventosReais(flags, mapa);
    esquecerEventosReais();

    if (acao === "fim") {
      try {
        const db = getCatalogoDb();
        if (db) {
          for (const rowId of grupo.rowIds) {
            for (const id of await idsEnquetesAbertas(db, rowId)) await fecharEnqueteEAvisar(db, rowId, id, agora);
          }
        }
      } catch (err) {
        console.warn("[registrarEventoAdminController] Falha ao encerrar enquetes:", err);
      }
    }

    const processamento = acao === "fim" ? await processarParticipacaoTV(flags) : undefined;
    return resp(
      {
        ok: true,
        acao,
        ...(acao === "inicio" ? { inicioTs: agora } : { fimTs: agora }),
        ...(processamento ? { processamento } : {}),
      },
      200,
    );
  } catch (error: any) {
    console.error("[registrarEventoAdminController] Erro:", error);
    return resp({ ok: false, erro: error.message || "Erro ao registrar evento." }, 500);
  }
}

/**
 * GET /api/tv/evento-admin?programa_id=
 * Estado atual do Início/Término do grupo (mesma chave KV do POST), pra barra
 * do admin mostrar o que já foi marcado depois de recarregar. Só admin.
 */
export async function lerEventoAdminController(
  request: Request,
  flagsParam?: FlagsKvLike,
): Promise<Response> {
  const flags = flagsParam || ((globalThis as Record<string, unknown>).__FLAGS_KV__ as FlagsKvLike | undefined);
  const resp = (corpo: unknown, status: number) =>
    new Response(JSON.stringify(corpo), {
      status,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  try {
    if (!extractBearerToken(request)) return resp({ ok: false, erro: "Não autenticado." }, 401);
    if (!(await requestProvesAdmin(request))) return resp({ ok: false, erro: "Apenas admin." }, 403);
    if (!flags) return resp({ ok: false, erro: "KV FLAGS indisponível neste ambiente." }, 503);
    const programaId = String(new URL(request.url).searchParams.get("programa_id") ?? "").trim();
    if (!programaId) return resp({ ok: false, erro: "programa_id é obrigatório." }, 400);
    const grupo = agruparTransmissoes(await readProgramas()).find((g) => g.rowIds.includes(programaId));
    if (!grupo) return resp({ ok: false, erro: "Transmissão não encontrada para esse programa." }, 400);
    const atual = (await lerEventosReais(flags))[grupo.chave] || {};
    return resp(
      {
        ok: true,
        ...(atual.inicioTs ? { inicioTs: atual.inicioTs } : {}),
        ...(atual.fimTs ? { fimTs: atual.fimTs } : {}),
      },
      200,
    );
  } catch (error: any) {
    console.error("[lerEventoAdminController] Erro:", error);
    return resp({ ok: false, erro: error.message || "Erro ao ler evento." }, 500);
  }
}

// ---------------------------------------------------------------------------
// Enquetes do chat da Empire TV
// ---------------------------------------------------------------------------

function jsonEnquete(corpo: unknown, status: number): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

// Aviso no chat (Supabase, service role). Falha só é registrada. Grava na
// chave fixa da sala (fase 1d): o chat é um só; `programaId` (programa da
// enquete) fica só para o log.
async function avisarNoChat(programaId: string, texto: string): Promise<void> {
  try {
    const { url, key } = getSupabaseCreds();
    if (!url || !key) return;
    const res = await fetch(`${url}/rest/v1/tv_chat_messages`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({ programa_id: CHAVE_CHAT_SALA, user: "Empire TV", user_id: "empire-tv", text: texto }),
    });
    if (!res.ok) console.warn("[enquetes] Supabase recusou o aviso:", programaId, res.status);
  } catch (err) {
    console.warn("[enquetes] Falha ao avisar no chat:", err);
  }
}

// Encerra, avisa no chat (ENQRES) e grava o resultado na planilha (best-effort).
async function fecharEnqueteEAvisar(
  db: NonNullable<ReturnType<typeof getCatalogoDb>>,
  programaId: string,
  enqueteId: string,
  agora: number,
): Promise<boolean> {
  const fechou = await encerrarEnquete(db, programaId, enqueteId, agora);
  if (!fechou) return false;
  await avisarFechamento(db, programaId, enqueteId, agora);
  return true;
}

// Só o aviso do fechamento (chat + planilha), para quem acabou de fechar a enquete.
async function avisarFechamento(
  db: NonNullable<ReturnType<typeof getCatalogoDb>>,
  programaId: string,
  enqueteId: string,
  agora: number,
): Promise<void> {
  await avisarNoChat(programaId, `ENQRES::${enqueteId}`);
  try {
    const r = await resultadoEnquete(db, programaId, enqueteId);
    if (r) {
      const data = new Date(agora).toISOString();
      const linhas = r.opcoes.map((op, i) => [data, programaId, r.pergunta, r.tipo, op, r.contagem[i], r.pct[i]]);
      await appendRows("agendaTV", "Enquetes_TV", linhas, "A:G");
    }
  } catch (err) {
    console.warn("[enquetes] Falha ao gravar na aba Enquetes_TV:", err);
  }
}

/** POST /api/tv/enquetes — admin cria enquete e avisa no chat. */
export async function criarEnqueteChatController(request: Request): Promise<Response> {
  try {
    if (!extractBearerToken(request)) return jsonEnquete({ ok: false, erro: "Não autenticado." }, 401);
    if (!(await requestProvesAdmin(request))) return jsonEnquete({ ok: false, erro: "Apenas admin." }, 403);
    const db = getCatalogoDb();
    if (!db) return jsonEnquete({ ok: false, erro: "Banco indisponível." }, 503);
    const sessao = await verifySessionToken(extractBearerToken(request));
    const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const programaId = String(b.programa_id ?? "").trim();
    if (!programaId) return jsonEnquete({ ok: false, erro: "programa_id é obrigatório." }, 400);
    // Encerramento automático em minutos (2, 5, 10 ou 15), contado pelo
    // relógio do SERVIDOR — o relógio do aparelho do admin não entra.
    const minRaw = b.encerra_em_min;
    const encerraMin = minRaw == null || minRaw === "" || minRaw === 0 ? 0 : Number(minRaw);
    if (![0, 2, 5, 10, 15].includes(encerraMin)) {
      return jsonEnquete({ ok: false, erro: "Encerramento automático inválido (use 2, 5, 10 ou 15 minutos)." }, 400);
    }
    const agora = Date.now();
    let id: string;
    try {
      id = await criarEnquete(
        db,
        {
          programaId,
          pergunta: String(b.pergunta ?? ""),
          tipo: b.tipo as "unica" | "multipla",
          opcoes: b.opcoes as string[],
          // Votos são sempre secretos (nenhuma rota mostra quem votou em quê).
          secreto: b.secreto !== false,
          soFim: b.so_fim === true,
          encerraEmMs: encerraMin > 0 ? agora + encerraMin * 60_000 : null,
          criadaPor: sessao?.usuario || "admin",
        },
        agora,
      );
    } catch (err: any) {
      return jsonEnquete({ ok: false, erro: err?.message || "Enquete inválida." }, 400);
    }
    // Publicar uma enquete nova encerra as anteriores ainda abertas da sala
    // (mesmo caminho do "Encerrar": ENQRES no chat + Enquetes_TV), antes do
    // aviso da nova. Feito depois de validar/gravar a nova, pra uma enquete
    // inválida não fechar nada.
    try {
      for (const antiga of await idsEnquetesAbertas(db, programaId)) {
        if (antiga !== id) await fecharEnqueteEAvisar(db, programaId, antiga, agora);
      }
    } catch (err) {
      console.warn("[criarEnqueteChatController] Falha ao encerrar enquetes anteriores:", err);
    }
    await avisarNoChat(programaId, `ENQ::${id}`);
    return jsonEnquete({ ok: true, id }, 200);
  } catch (error: any) {
    console.error("[criarEnqueteChatController] Erro:", error);
    return jsonEnquete({ ok: false, erro: error.message || "Erro ao criar enquete." }, 500);
  }
}

/** POST /api/tv/enquetes/votar — jogador com sessão vota. */
export async function votarEnqueteChatController(request: Request): Promise<Response> {
  try {
    const sessao = await verifySessionToken(extractBearerToken(request));
    if (!sessao?.id) return jsonEnquete({ ok: false, erro: "Não autenticado." }, 401);
    const db = getCatalogoDb();
    if (!db) return jsonEnquete({ ok: false, erro: "Banco indisponível." }, 503);
    const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const programaId = String(b.programa_id ?? "").trim();
    const enqueteId = String(b.enquete_id ?? "").trim();
    if (!programaId || !enqueteId || !Array.isArray(b.opcoes)) {
      return jsonEnquete({ ok: false, erro: "Voto inválido." }, 400);
    }
    const r = await votar(db, programaId, enqueteId, sessao.id, sessao.usuario || "Anônimo", b.opcoes as number[], Date.now(), (p, id) =>
      avisarFechamento(db, p, id, Date.now()),
    );
    if (r === "invalida") return jsonEnquete({ ok: false, erro: "Voto inválido." }, 400);
    if (r === "encerrada") return jsonEnquete({ ok: false, erro: "Enquete encerrada." }, 409);
    return jsonEnquete({ ok: true }, 200);
  } catch (error: any) {
    console.error("[votarEnqueteChatController] Erro:", error);
    return jsonEnquete({ ok: false, erro: error.message || "Erro ao votar." }, 500);
  }
}

/** POST /api/tv/enquetes/encerrar — admin encerra, avisa no chat e grava na planilha. */
export async function encerrarEnqueteChatController(request: Request): Promise<Response> {
  try {
    if (!extractBearerToken(request)) return jsonEnquete({ ok: false, erro: "Não autenticado." }, 401);
    if (!(await requestProvesAdmin(request))) return jsonEnquete({ ok: false, erro: "Apenas admin." }, 403);
    const db = getCatalogoDb();
    if (!db) return jsonEnquete({ ok: false, erro: "Banco indisponível." }, 503);
    const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const programaId = String(b.programa_id ?? "").trim();
    const enqueteId = String(b.enquete_id ?? "").trim();
    if (!programaId || !enqueteId) return jsonEnquete({ ok: false, erro: "programa_id e enquete_id são obrigatórios." }, 400);
    const fechou = await fecharEnqueteEAvisar(db, programaId, enqueteId, Date.now());
    return jsonEnquete({ ok: true, encerrada: fechou }, 200);
  } catch (error: any) {
    console.error("[encerrarEnqueteChatController] Erro:", error);
    return jsonEnquete({ ok: false, erro: error.message || "Erro ao encerrar enquete." }, 500);
  }
}

/**
 * GET /api/tv/enquetes/votantes?programa_id=&enquete_id= — nomes de quem votou
 * em cada opção, só para enquete PÚBLICA e só sob demanda ("Ver quem votou").
 * Mesmo acesso da lista (qualquer um na sala). Anônima → 403; "resultado só
 * no fim" ainda aberta → 403; inexistente → 404.
 */
export async function votantesEnqueteChatController(request: Request): Promise<Response> {
  try {
    const q = new URL(request.url).searchParams;
    const programaId = (q.get("programa_id") || "").trim();
    const enqueteId = (q.get("enquete_id") || "").trim();
    if (!programaId || !enqueteId) return jsonEnquete({ ok: false, erro: "programa_id e enquete_id são obrigatórios." }, 400);
    const db = getCatalogoDb();
    if (!db) return jsonEnquete({ ok: false, erro: "Banco indisponível." }, 503);
    const r = await votantesEnquete(db, programaId, enqueteId, Date.now());
    if (r.status !== "ok") {
      if (r.status === "inexistente") return jsonEnquete({ ok: false, erro: "Enquete não encontrada." }, 404);
      if (r.status === "anonima") return jsonEnquete({ ok: false, erro: "Voto anônimo — só os totais aparecem." }, 403);
      return jsonEnquete({ ok: false, erro: "Quem votou aparece quando a enquete encerrar." }, 403);
    }
    return jsonEnquete({ ok: true, votantes: r.votantes }, 200);
  } catch (error: any) {
    console.error("[votantesEnqueteChatController] Erro:", error);
    return jsonEnquete({ ok: false, erro: error.message || "Erro ao ler os votos." }, 500);
  }
}

/** GET /api/tv/enquetes?programa_id= — lista (contadores na própria linha; meuVoto por chave primária). */
export async function listarEnquetesChatController(request: Request): Promise<Response> {
  try {
    const programaId = (new URL(request.url).searchParams.get("programa_id") || "").trim();
    if (!programaId) return jsonEnquete({ ok: false, erro: "programa_id é obrigatório." }, 400);
    const db = getCatalogoDb();
    if (!db) return jsonEnquete({ ok: false, erro: "Banco indisponível." }, 503);
    const sessao = await verifySessionToken(extractBearerToken(request));
    const lista = await listarEnquetes(db, programaId, sessao?.id || null, Date.now(), (p, id) =>
      avisarFechamento(db, p, id, Date.now()),
    );
    return jsonEnquete({ ok: true, enquetes: lista }, 200);
  } catch (error: any) {
    console.error("[listarEnquetesChatController] Erro:", error);
    return jsonEnquete({ ok: false, erro: error.message || "Erro ao listar enquetes." }, 500);
  }
}

/**
 * % que decide a faixa do jogador. "d1" (presença por minuto, relógio do
 * servidor): só o tempo presente conta. "planilha" (corpo antigo,
 * watched_seconds): regra de sempre, o maior entre tempo e chat.
 */
export function percentualDoJogador(origem: "d1" | "planilha", presencaPct: number, chatPct: number): number {
  if (origem === "d1") return Math.round(presencaPct);
  return Math.round(Math.max(presencaPct, chatPct));
}

const TV_PRESENCA_LIMPEZA_KV_KEY = "tv-presenca-limpeza-dia";
const DIAS_GUARDAR_PRESENCA = 30;

/**
 * Apaga do D1 a presença com mais de 30 dias, no máximo 1x por dia UTC
 * (último dia guardado no KV FLAGS). Devolve quantas linhas apagou, ou null
 * se não rodou (já rodou hoje, sem D1/KV ou erro). Nunca lança.
 */
export async function limparPresencaTVDiaria(
  flags: FlagsKvLike | undefined,
  agoraMs: number = Date.now(),
): Promise<number | null> {
  try {
    const db = getCatalogoDb();
    if (!db || !flags) return null;
    const dia = new Date(agoraMs).toISOString().slice(0, 10);
    if ((await flags.get(TV_PRESENCA_LIMPEZA_KV_KEY)) === dia) return null;
    await garantirTabelaPresenca(db);
    const apagadas = await apagarPresencaAntiga(db, agoraMs - DIAS_GUARDAR_PRESENCA * 86400_000);
    await flags.put(TV_PRESENCA_LIMPEZA_KV_KEY, dia);
    return apagadas;
  } catch (err) {
    console.warn("[limparPresencaTVDiaria] Falhou:", err);
    return null;
  }
}

const isoOuVazio = (ms: number | null) => (ms === null ? "" : new Date(ms).toISOString());

export async function processarParticipacaoTV(flagsParam?: FlagsKvLike): Promise<{
  transmissoesProcessadas: number;
  registrosGravados: number;
}> {
  // Idem registrarEventoTransmissaoController: cai no KV exposto em
  // globalThis quando chamado sem `flags` (ex: o endpoint manual
  // /api/tv/processar-participacao), pra também enxergar eventos reais e
  // gravar diagnóstico mesmo fora do cron.
  const flags = flagsParam || ((globalThis as Record<string, unknown>).__FLAGS_KV__ as FlagsKvLike | undefined);
  // A conta de serviço não tem permissão pra criar abas novas na planilha
  // Agenda_TV (só editar conteúdo de abas já existentes) — a aba
  // TV_Participacao_Processada precisa já existir, criada manualmente.
  const processadoRows = await googleSheetsService.agendaTV.readValues(PROCESSADO_SHEET).catch(() => []);
  if (processadoRows.length === 0) {
    await googleSheetsService.agendaTV.appendRow(
      PROCESSADO_SHEET,
      ["Chave", "Programa", "ProcessadoEm"],
      "A:C",
    );
  }

  const [programas, regras, processados] = await Promise.all([
    readProgramas(),
    readRegras(),
    readProcessados(),
  ]);

  const grupos = agruparTransmissoes(programas);
  const now = Date.now();
  const bufferMs = MINUTOS_BUFFER_PRE_PROCESSAMENTO * 60 * 1000;

  // Sobrepõe a estimativa de Data/Horario+margem pelo horário REAL avisado
  // pelo transmissao.py (ver registrarEventoTransmissaoController acima) —
  // quando existe, é sempre mais confiável que qualquer estimativa: também
  // corrige totalDuracaoSeg (usado no cálculo de % de presença) pra duração
  // de fato transmitida, em vez do intervalo entre Data/Horario da planilha.
  const eventosReais = await lerEventosReais(flags);
  // Janela da presença por minuto (D1): calculada AQUI, antes do laço abaixo
  // mexer em endTs/totalDuracaoSeg — é a mesma conta da rota GET
  // (listarPresencaTVController), então o % mostrado é o % creditado.
  const janelasD1 = new Map<string, { inicioMs: number; fimMs: number }>();
  for (const grupo of grupos) janelasD1.set(grupo.chave, janelaDoGrupo(grupo, eventosReais, now, { processamento: true }));
  const db = getCatalogoDb();
  for (const grupo of grupos) {
    const real = eventosReais[grupo.chave];
    if (real?.fimTs) {
      grupo.endTs = real.fimTs;
      if (real.inicioTs && real.fimTs > real.inicioTs) {
        grupo.totalDuracaoSeg = Math.round((real.fimTs - real.inicioTs) / 1000);
      }
    }
  }

  let transmissoesProcessadas = 0;
  let registrosGravados = 0;
  let eventosReaisAlterado = false;

  // Trava de segurança: um cron normal processa no máximo 1-2 transmissões
  // por execução (só a que acabou de terminar). Processar muito mais que
  // isso de uma vez só acontece em cenário de bug (ex: reprocessamento em
  // massa confirmado em 2026-09-10, que duplicou centenas de linhas em
  // REGISTRO de um só golpe) ou backlog acumulado de verdade. Em vez de
  // confiar cegamente e gravar tudo, pára nesse limite e avisa — dá pra
  // aumentar/rodar de novo manualmente depois de confirmar que é backlog
  // legítimo, mas nunca mais silenciosamente.
  const MAX_TRANSMISSOES_POR_EXECUCAO = 5;

  for (const grupo of grupos) {
    if (transmissoesProcessadas >= MAX_TRANSMISSOES_POR_EXECUCAO) {
      await registrarDiagnosticoSkip(
        flags,
        `[processarParticipacaoTV] PAROU nessa execução: já processou ${MAX_TRANSMISSOES_POR_EXECUCAO} transmissões, o que é anormal pra um único ciclo de cron (o normal é 0-1). Pode ser um backlog legítimo ou um bug reprocessando em massa — confira antes de rodar de novo manualmente.`,
      );
      break;
    }
    const key = grupo.chave;
    // BUG CONFIRMADO em 2026-09-10: antes dessa correção, "chaveLegada" era
    // montada com a MESMA fórmula de `key` (data|programa) — nunca batia
    // com o formato de verdade usado ANTES da mudança pra data|titulo como
    // chave principal, que era o Topico_ID/salaId cru de cada linha (ex:
    // "empirehits_20260602_2000", "180435.0"). Resultado: toda transmissão
    // do Empire Hits já paga meses atrás sob o formato antigo foi
    // silenciosamente tratada como nova na primeira vez que o cron rodou
    // depois da mudança de chave — reprocessou ~12 transmissões de uma vez,
    // duplicando REGISTRO e inflando prestígio de novo. Agora compara
    // também contra o salaId real de cada linha do grupo, que é o valor que
    // realmente foi gravado em TV_Participacao_Processada antigamente.
    if (processados.has(key) || grupo.salaIds.some((id) => processados.has(id))) continue;
    if (!grupo.endTs && eventosReais[key]?.inicioTs) continue; // início real avisado, fim real ainda não chegou — ainda ao vivo de verdade, não é erro
    if (!grupo.endTs) {
      // Diferente de "ainda não acabou" (abaixo) — isso significa que
      // NUNCA vai processar sozinho: Data/Horario não bateram no formato
      // esperado (DD/MM/YYYY e HH:MM) em nenhuma linha desse grupo, então
      // não dá pra calcular quando a transmissão terminou. Fica pra sempre
      // pendente até alguém corrigir a data/horário na planilha.
      await registrarDiagnosticoSkip(
        flags,
        `[processarParticipacaoTV] "${grupo.programa}" (${key}) nunca processado: Data/Horario não bateram no formato esperado (DD/MM/YYYY e HH:MM) em nenhuma linha — sem isso não dá pra saber quando a transmissão terminou.`,
      );
      continue;
    }
    if (now < grupo.endTs + bufferMs) continue; // ainda não acabou (ou falta a folga de segurança) — normal, não é erro
    if (!grupo.tipoEvento) {
      console.warn(`[processarParticipacaoTV] "${key}" sem TIPO_EVENTO — pulando.`);
      await registrarDiagnosticoSkip(
        flags,
        `[processarParticipacaoTV] "${grupo.programa}" (${key}) não gerou registro: coluna TIPO_EVENTO está vazia em Agenda_TV.`,
      );
      continue;
    }
    const tiers = regras.get(normalizeComparison(grupo.tipoEvento.trim()));
    if (!tiers || tiers.length === 0) {
      console.warn(`[processarParticipacaoTV] Nenhuma regra encontrada pro TIPO "${grupo.tipoEvento}".`);
      await registrarDiagnosticoSkip(
        flags,
        `[processarParticipacaoTV] "${grupo.programa}" (${key}) não gerou registro: nenhuma faixa cadastrada na aba Regras pro TIPO_EVENTO "${grupo.tipoEvento}".`,
      );
      continue;
    }

    // CAUSA RAIZ CONFIRMADA em 2026-09-11 (investigação na planilha real): a
    // marca de "processado" era gravada por ÚLTIMO, depois de já creditar
    // REGISTRO/prestígio pra todo mundo — e o retorno de appendRow (que
    // devolve null em caso de falha, NUNCA lança exceção, mesmo depois de 3
    // tentativas internas) nunca era conferido. Se essa escrita falhasse
    // (ex: limite de escrita da API do Sheets, bem provável logo depois de
    // várias escritas seguidas de jogadores na mesma execução), o crédito já
    // tinha sido dado mas a marca nunca ficava gravada — no ciclo seguinte
    // do cron (10 min depois), sem marca, a MESMA transmissão era creditada
    // de novo, pra sempre, a cada ciclo. Corrigido gravando a marca
    // PRIMEIRO, antes de creditar qualquer coisa, e conferindo o retorno: se
    // falhar, pula essa transmissão nessa execução (tenta de novo no
    // próximo ciclo, sem ter creditado ninguém ainda) em vez de creditar e
    // só then tentar marcar.
    // Presença por minuto no D1: lida ANTES da marca de "processado" — se a
    // leitura falhar, não marca nada e tenta de novo no próximo ciclo (senão
    // quem tem presença só no D1 perderia o crédito pra sempre).
    let presencaD1 = new Map<string, { nome: string; minutos: number[] }>();
    if (db) {
      try {
        await garantirTabelaPresenca(db);
        presencaD1 = await lerPresencaGrupo(db, grupo.rowIds);
      } catch (err) {
        console.warn(`[processarParticipacaoTV] Falha ao ler presença do D1 de "${key}":`, err);
        await registrarDiagnosticoSkip(
          flags,
          `[processarParticipacaoTV] "${grupo.programa}" (${key}) NÃO processado nessa execução: falha ao ler a presença no D1 (tv_presenca). Tenta de novo no próximo ciclo do cron — ninguém foi creditado ainda.`,
        );
        continue;
      }
    }
    const origem: "d1" | "planilha" = presencaD1.size > 0 ? "d1" : "planilha";

    const linhaMarcada = await googleSheetsService.agendaTV.appendRow(
      PROCESSADO_SHEET,
      [grupo.chave, grupo.programa, new Date().toISOString()],
      "A:C",
    );
    if (linhaMarcada === null) {
      await registrarDiagnosticoSkip(
        flags,
        `[processarParticipacaoTV] "${grupo.programa}" (${key}) NÃO processado nessa execução: falha ao gravar a marca de "processado" em ${PROCESSADO_SHEET} (appendRow retornou null após retries). Tenta de novo automaticamente no próximo ciclo do cron — ninguém foi creditado ainda.`,
      );
      continue;
    }

    // Janela real da transmissão (com uma margem de segurança pra frente e
    // pra trás) — usada só pra filtrar chat por horário, ver
    // contarChatPorTransmissao acima.
    const margemChatMs = 15 * 60 * 1000;
    const inicioEstimadoTs = grupo.endTs - grupo.totalDuracaoSeg * 1000;
    const [presenca, chat] = await Promise.all([
      // Também em grupo "d1": quem ainda usa o cliente antigo (só
      // watched_seconds na Presenca_TV) é creditado pelo tempo de lá.
      somarPresencaPorTransmissao(grupo.rowIds),
      contarChatPorTransmissao(grupo.rowIds, inicioEstimadoTs - margemChatMs, grupo.endTs + margemChatMs),
    ]);

    const jogadores = new Set([...presenca.keys(), ...presencaD1.keys(), ...chat.keys()]);
    const janelaD1 = janelasD1.get(key)!;
    const resumoD1: (string | number)[][] = [];
    const agoraIso = new Date().toISOString();
    let clientesAntigosNoD1 = 0;
    if (jogadores.size === 0) {
      // Transmissão bate TIPO_EVENTO e Regras, mas nenhum registro de
      // Presenca_TV/chat casou com os rowIds desse grupo — a transmissão é
      // marcada como processada mesmo assim (fica pra sempre sem nenhum
      // jogador) e antes disso não sobrava NENHUM rastro de que isso
      // aconteceu, nem nos 3 outros pontos de log acima.
      await registrarDiagnosticoSkip(
        flags,
        `[processarParticipacaoTV] "${grupo.programa}" (${key}) marcado como processado mas SEM nenhum jogador: nenhuma linha de Presenca_TV/chat casou com os Programa_ID/rowIds dessa transmissão (${grupo.rowIds.join(", ")}).`,
      );
    }
    let registrosGravadosNesseGrupo = 0;
    for (const telegramId of jogadores) {
      const p = presenca.get(telegramId);
      const d = presencaD1.get(telegramId);
      const c = chat.get(telegramId);
      const chatPct = Math.min(100, ((c?.count || 0) / CHAT_MSGS_PARA_100_PORCENTO) * 100);
      let presencaPct: number;
      let nomeJogador: string;
      if (origem === "d1" && !d && p) {
        // Grupo "d1", mas essa pessoa só tem a presença antiga (planilha):
        // % só pelo tempo de lá (chat não conta, igual à regra do D1).
        presencaPct =
          grupo.totalDuracaoSeg > 0 ? Math.min(100, (p.watchedSeconds / grupo.totalDuracaoSeg) * 100) : 0;
        nomeJogador = p.nome || c?.nome || "Anônimo";
        clientesAntigosNoD1++;
        resumoD1.push([
          agoraIso,
          grupo.chave,
          telegramId,
          nomeJogador,
          p.watchedSeconds,
          Math.floor(p.watchedSeconds / 60),
          Math.round(grupo.totalDuracaoSeg / 60),
          Math.round(presencaPct),
          c?.count || 0,
          "",
          "",
          "planilha",
        ]);
      } else if (origem === "d1") {
        // Só o tempo presente conta; quem só conversou fica com 0%.
        const calc = calcularPresenca(d?.minutos ?? [], janelaD1.inicioMs, janelaD1.fimMs);
        presencaPct = calc.pct;
        // Quem tem D1 E segundos antigos na Presenca_TV (assistiu parte no
        // cliente antigo antes de atualizar): fica com a maior das duas %
        // (só tempo) — nunca perde o que o caminho antigo daria.
        const pctPlanilha =
          p && grupo.totalDuracaoSeg > 0 ? Math.min(100, (p.watchedSeconds / grupo.totalDuracaoSeg) * 100) : 0;
        const venceuPlanilha = pctPlanilha > presencaPct;
        if (venceuPlanilha) presencaPct = pctPlanilha;
        nomeJogador = d?.nome || c?.nome || "Anônimo";
        resumoD1.push([
          agoraIso,
          grupo.chave,
          telegramId,
          nomeJogador,
          calc.minutosPresentes * 60,
          calc.minutosPresentes,
          calc.duracaoMin,
          venceuPlanilha ? Math.round(presencaPct) : calc.pct,
          c?.count || 0,
          isoOuVazio(calc.entrouMs),
          isoOuVazio(calc.saiuMs),
          venceuPlanilha ? "planilha" : "d1",
        ]);
      } else {
        presencaPct =
          grupo.totalDuracaoSeg > 0 ? Math.min(100, ((p?.watchedSeconds || 0) / grupo.totalDuracaoSeg) * 100) : 0;
        nomeJogador = p?.nome || c?.nome || "Anônimo";
      }
      const percentual = percentualDoJogador(origem, presencaPct, chatPct);

      const tier = escolherTier(tiers, percentual);
      if (!tier) continue;

      await gravarRegistroParticipacaoTV(nomeJogador, tier.label);
      registrosGravados++;
      registrosGravadosNesseGrupo++;

      // Assistir_tv exige presença quase completa (>=90%) — prestígio por
      // chat foi removido: a pedido do usuário, porque contava mensagens de
      // chat de qualquer ponto no tempo daquela transmissão (incluindo chat
      // antigo, de dias atrás, quando uma transmissão ficava "perdida" sem
      // ser marcada como processada e era reprocessada bem depois) e não dá
      // pra controlar spam de comentário por comentário de forma justa.
      if (presencaPct >= 90) {
        await somarPrestigio({ telegramId }, "assistir_tv").catch(() => {});
      }
    }

    if (clientesAntigosNoD1 > 0) {
      await registrarDiagnosticoSkip(
        flags,
        `[processarParticipacaoTV] "${grupo.programa}" (${key}) tem presença no D1, mas ${clientesAntigosNoD1} jogador(es) só tinham a presença antiga (Presenca_TV, cliente antigo) — creditados só pelo tempo de lá.`,
      );
    }

    // Resumo por pessoa na Presenca_TV (só informação, depois de creditar):
    // uma chamada só por transmissão; se falhar, o crédito já está feito.
    if (origem === "d1" && resumoD1.length > 0) {
      try {
        await appendRows("agendaTV", PRESENCA_SHEET, resumoD1, "A:L");
      } catch (err) {
        console.warn(`[processarParticipacaoTV] Falha ao gravar resumo em ${PRESENCA_SHEET}:`, err);
        await registrarDiagnosticoSkip(
          flags,
          `[processarParticipacaoTV] "${grupo.programa}" (${key}) creditado, mas o resumo por pessoa NÃO foi gravado em ${PRESENCA_SHEET}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    if (jogadores.size > 0 && registrosGravadosNesseGrupo === 0) {
      // Achou jogadores (presença ou chat) mas ninguém bateu nem a menor
      // faixa cadastrada em Regras pro TIPO_EVENTO — também marcado como
      // processado e também sem nenhum rastro até aqui.
      await registrarDiagnosticoSkip(
        flags,
        `[processarParticipacaoTV] "${grupo.programa}" (${key}) marcado como processado mas 0 registros gravados: ${jogadores.size} jogador(es) encontrado(s), nenhum bateu faixa cadastrada em Regras pro TIPO_EVENTO "${grupo.tipoEvento}".`,
      );
    }

    transmissoesProcessadas++;
    if (eventosReais[grupo.chave]) {
      delete eventosReais[grupo.chave];
      eventosReaisAlterado = true;
    }
  }

  if (flags && eventosReaisAlterado) {
    await gravarEventosReais(flags, eventosReais).catch(() => {});
  }

  return { transmissoesProcessadas, registrosGravados };
}

export interface RegistroDuplicadoItem {
  jogador: string;
  tipoLabel: string;
  linha: number;
  transmissao: string;
}

export interface CorrecaoRegistroDuplicadoResultado {
  modo: "simulacao" | "aplicado";
  gruposDuplicados: number;
  itens: RegistroDuplicadoItem[];
}

/**
 * Correção pontual, par do corrigirPrestigioAssistirTvPorJanela: identifica
 * transmissões que foram processadas DUAS vezes (uma marca de "processado"
 * antes da janela informada, outra dentro dela — assinatura exata do bug de
 * reprocessamento em massa confirmado em 2026-09-10, ver comentário em
 * processarParticipacaoTV) e, pra cada jogador que teria recebido a mesma
 * linha de REGISTRO de novo, apaga a ocorrência mais recente que bate
 * jogador+tipo (REGISTRO é preenchido em ordem crescente de linha, então a
 * ocorrência mais recente é a mais provável de ser a duplicata gravada no
 * reprocessamento, não a original). Cada linha só é considerada uma vez
 * (nunca apaga duas transmissões diferentes na mesma linha). Sempre roda em
 * simulação (não escreve nada) a menos que `confirmar` seja true.
 */
export async function corrigirRegistroReprocessamentoTV(
  desde: Date,
  ate: Date,
  confirmar: boolean,
): Promise<CorrecaoRegistroDuplicadoResultado> {
  const desdeMs = desde.getTime();
  const ateMs = ate.getTime();

  const [programas, regras, processadoRowsRaw] = await Promise.all([
    readProgramas(),
    readRegras(),
    googleSheetsService.agendaTV.readValues(PROCESSADO_SHEET).catch(() => [] as string[][]),
  ]);

  const processadoEntries = processadoRowsRaw
    .slice(1)
    .map((r) => ({ chave: normalizeText(r[0]), ts: new Date(normalizeText(r[2])).getTime() }))
    .filter((e) => e.chave && Number.isFinite(e.ts));

  const grupos = agruparTransmissoes(programas);
  const gruposDuplicados = grupos.filter((grupo) => {
    const chaves = [grupo.chave, ...grupo.salaIds];
    const matches = processadoEntries.filter((e) => chaves.includes(e.chave));
    const teveBurst = matches.some((e) => e.ts >= desdeMs && e.ts <= ateMs);
    const teveAntes = matches.some((e) => e.ts < desdeMs);
    return teveBurst && teveAntes;
  });

  const registroRows = await googleSheetsService.registrosCharts
    .readValues(REGISTRO_SHEET, "B:D")
    .catch(() => [] as string[][]);

  const itens: RegistroDuplicadoItem[] = [];
  const linhasJaMarcadas = new Set<number>();

  for (const grupo of gruposDuplicados) {
    const tiers = regras.get(normalizeComparison(grupo.tipoEvento.trim()));
    if (!tiers || tiers.length === 0) continue;
    if (!grupo.endTs || grupo.totalDuracaoSeg <= 0) continue;

    const margemChatMs = 15 * 60 * 1000;
    const inicioEstimadoTs = grupo.endTs - grupo.totalDuracaoSeg * 1000;
    const [presenca, chat] = await Promise.all([
      somarPresencaPorTransmissao(grupo.rowIds),
      contarChatPorTransmissao(grupo.rowIds, inicioEstimadoTs - margemChatMs, grupo.endTs + margemChatMs),
    ]);
    const jogadores = new Set([...presenca.keys(), ...chat.keys()]);

    for (const telegramId of jogadores) {
      const p = presenca.get(telegramId);
      const c = chat.get(telegramId);
      const presencaPct =
        grupo.totalDuracaoSeg > 0 ? Math.min(100, ((p?.watchedSeconds || 0) / grupo.totalDuracaoSeg) * 100) : 0;
      const chatPct = Math.min(100, ((c?.count || 0) / CHAT_MSGS_PARA_100_PORCENTO) * 100);
      const percentual = Math.round(Math.max(presencaPct, chatPct));
      const tier = escolherTier(tiers, percentual);
      if (!tier) continue;
      const nomeJogador = titleCase(p?.nome || c?.nome || "Anônimo");

      let linhaEncontrada = -1;
      for (let i = registroRows.length - 1; i >= 0; i--) {
        const rowIndex = i + 1;
        if (linhasJaMarcadas.has(rowIndex)) continue;
        const jogadorRow = normalizeText(registroRows[i][0]);
        const tipoRow = normalizeText(registroRows[i][2]);
        if (
          normalizeComparison(jogadorRow) === normalizeComparison(nomeJogador) &&
          normalizeComparison(tipoRow) === normalizeComparison(tier.label)
        ) {
          linhaEncontrada = rowIndex;
          break;
        }
      }
      if (linhaEncontrada === -1) continue;
      linhasJaMarcadas.add(linhaEncontrada);
      itens.push({
        jogador: nomeJogador,
        tipoLabel: tier.label,
        linha: linhaEncontrada,
        transmissao: `${grupo.programa} (${grupo.data})`,
      });

      if (confirmar) {
        await googleSheetsService.registrosCharts.updateValues(
          REGISTRO_SHEET,
          `B${linhaEncontrada}:D${linhaEncontrada}`,
          [["", "", ""]],
        );
      }
    }
  }

  return { modo: confirmar ? "aplicado" : "simulacao", gruposDuplicados: gruposDuplicados.length, itens };
}

/**
 * GET /api/tv/kick-hls?canal= — TESTE (só admin): pede à Kick o link do vídeo
 * (HLS) do canal, para a página escondida /tv-teste-hls tentar tocar no
 * player do próprio app. Não é API oficial da Kick: pode ser recusada. Devolve
 * o status da Kick para diagnóstico. Nada é gravado.
 */
export async function kickHlsTesteController(request: Request): Promise<Response> {
  try {
    if (!extractBearerToken(request)) return jsonEnquete({ ok: false, erro: "Não autenticado." }, 401);
    if (!(await requestProvesAdmin(request))) return jsonEnquete({ ok: false, erro: "Apenas admin." }, 403);
    const canal = (new URL(request.url).searchParams.get("canal") || "").trim().toLowerCase();
    if (!/^[a-z0-9_-]{1,60}$/.test(canal)) return jsonEnquete({ ok: false, erro: "Canal inválido." }, 400);
    const res = await fetch(`https://kick.com/api/v2/channels/${canal}`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
      },
    });
    const texto = await res.text();
    let json: any = null;
    try {
      json = JSON.parse(texto);
    } catch {
      /* resposta não-JSON (bloqueio) */
    }
    const url = typeof json?.playback_url === "string" ? json.playback_url : "";
    return jsonEnquete(
      {
        ok: !!url,
        status_kick: res.status,
        ao_vivo: !!json?.livestream,
        playback_url: url || null,
        ...(url ? {} : { erro: json ? "A Kick não mandou o link (canal fora do ar?)." : "A Kick recusou o pedido do servidor." }),
      },
      200,
    );
  } catch (error: any) {
    return jsonEnquete({ ok: false, erro: error?.message || "Erro ao falar com a Kick." }, 500);
  }
}
