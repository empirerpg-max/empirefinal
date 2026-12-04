// Grade da Empire TV: tipos e contas puras sobre a Agenda_TV e o mapa de
// Início/Término reais no KV. Saiu de controllers/tvController.ts (que
// reexporta tudo) para services/tvSalaFixa.ts não importar o controller.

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

export interface FlagsKvLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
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
// sempre que existir. Depois de processada, a entrada fica (com o Término) e
// some 48 h depois do último horário (ver fim de processarParticipacaoTV), pra
// não crescer sem limite e a sala fixa saber que o programa acabou.
const TV_EVENTOS_REAIS_KV_KEY = "tv-eventos-reais";

export interface EventoRealTV {
  inicioTs?: number;
  fimTs?: number;
}

export async function lerEventosReais(flags: FlagsKvLike | undefined): Promise<Record<string, EventoRealTV>> {
  return (await lerEventosReaisComErro(flags)).mapa;
}

/** Igual a lerEventosReais, mas diz se a leitura falhou (KV fora ou JSON
 * quebrado) — quem guarda em memória não deve guardar um `{}` de erro. */
export async function lerEventosReaisComErro(
  flags: FlagsKvLike | undefined,
): Promise<{ mapa: Record<string, EventoRealTV>; erro: boolean }> {
  if (!flags) return { mapa: {}, erro: false };
  try {
    const raw = await flags.get(TV_EVENTOS_REAIS_KV_KEY);
    return { mapa: raw ? JSON.parse(raw) : {}, erro: false };
  } catch {
    return { mapa: {}, erro: true };
  }
}

export async function gravarEventosReais(flags: FlagsKvLike, mapa: Record<string, EventoRealTV>): Promise<void> {
  await flags.put(TV_EVENTOS_REAIS_KV_KEY, JSON.stringify(mapa));
}

/**
 * Início de cada programa para os lembretes: vários segmentos com o mesmo id
 * valem como UM programa, que começa no segmento mais cedo (Data/Horario
 * válidos). Espelho no cliente: `inicioPorPrograma` em src/lib/tv/lembretes.ts.
 */
export function inicioDosProgramas(programas: ProgramaRow[]): Map<string, { titulo: string; inicioMs: number }> {
  const mapa = new Map<string, { titulo: string; inicioMs: number }>();
  for (const p of programas) {
    const inicioMs = parseDataHorario(p.data, p.horario);
    if (inicioMs == null) continue;
    const atual = mapa.get(p.id);
    if (!atual || inicioMs < atual.inicioMs) mapa.set(p.id, { titulo: p.titulo, inicioMs });
  }
  return mapa;
}
