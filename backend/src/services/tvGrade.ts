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

// Estimativa de duração quando a planilha não diz quanto dura (é o caso
// SEMPRE: a Agenda_TV real não tem coluna Duracao_Seg — cabeçalho conferido em
// 30/12/2026: Programa, Tipo, Material, Buff, Data, Horario, Capa_URL, Status,
// Topico_ID, Topico_URL, TIPO_EVENTO).
//
// ANTES era uma margem de 5 minutos somada ao último segmento. Numa transmissão
// de VÁRIAS linhas isso dava quase certo (a duração saía do intervalo entre o
// primeiro e o último segmento), mas numa transmissão de UMA linha — que é o
// normal de evento ao vivo, Wrapped, premiação — a live inteira virava uma
// transmissão de 5 MINUTOS: o cron a dava por encerrada 10 min depois do
// horário agendado (5 de estimativa + 5 de buffer), media a % de todo mundo
// contra 5 minutos e marcava como processada pra sempre. Foi o caso "Wrapped
// 2026" de 29/12/2026: marcado como processado às 00:40Z enquanto as 14 pessoas
// assistiam entre 02:25Z e 02:32Z.
//
// Agora o fim estimado é o começo do PRÓXIMO programa agendado — que é a única
// coisa que a grade realmente diz sobre quando um programa acaba — com dois
// limites: no máximo 3 h (a mesma folga que o Apps Script antigo usava, pra uma
// grade esquecida não virar uma janela de dias) e no mínimo 10 min (uma linha
// duplicada no mesmo minuto não pode zerar a janela). Quando não há próximo
// programa, vale o teto de 3 h — nunca mais a margem de 5 min, que transformava
// uma premiação inteira numa transmissão de 5 minutos.
//
// Continua sendo SÓ estimativa: o Início/Término real avisado pelo
// transmissao.py (ver eventoRealDoGrupo) sempre ganha dela, e é ele que faz a %
// de participação sair certa.
const HORAS_MAXIMAS_SEM_DURACAO = 3;
const MINUTOS_MINIMOS_SEM_DURACAO = 10;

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

  // Fallback: sem Duracao_Seg (totalDuracaoSeg = 0), o fim é estimado pelo
  // começo do próximo programa agendado, entre 1 h e 3 h depois do último
  // segmento (ver as constantes acima e o caso "Wrapped 2026"). Sem isso, a %
  // de presença de quem assistiu a live inteira nunca sai do chão.
  const todosOsStarts: number[] = [];
  for (const lista of startsPorGrupo.values()) todosOsStarts.push(...lista);
  todosOsStarts.sort((a, b) => a - b);
  for (const grupo of grupos.values()) {
    if (grupo.totalDuracaoSeg > 0) continue;
    const starts = startsPorGrupo.get(grupo.chave);
    if (!starts || starts.length === 0) continue;
    const minStart = Math.min(...starts);
    const maxStart = Math.max(...starts);
    const proximo = todosOsStarts.find((t) => t > maxStart);
    const teto = maxStart + HORAS_MAXIMAS_SEM_DURACAO * 60 * 60 * 1000;
    const piso = maxStart + MINUTOS_MINIMOS_SEM_DURACAO * 60 * 1000;
    // Quando o grupo tem VÁRIOS segmentos, o ritmo deles é a melhor prova que a
    // grade tem de quanto dura o último: três segmentos de 30 em 30 min duram
    // mais 30, não mais 3 h. O teto de 3 h é para a live de UMA linha, onde não
    // há ritmo nenhum para medir — usá-lo nos dois casos inflava a janela de
    // quem transmite em segmentos e derrubava a % de quem assistiu tudo.
    const ordenados = [...starts].sort((a, b) => a - b);
    const vaos = ordenados.slice(1).map((t, i) => t - ordenados[i]).filter((v) => v > 0);
    const ritmo = vaos.length ? vaos.sort((a, b) => a - b)[Math.floor(vaos.length / 2)] : 0;
    const limite = ritmo > 0 ? Math.min(maxStart + ritmo, teto) : teto;
    const fim = Math.max(piso, Math.min(proximo ?? limite, limite));
    grupo.totalDuracaoSeg = Math.round((fim - minStart) / 1000);
    grupo.endTs = fim;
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
 * Início/Término real de UMA transmissão, venha a aviso da chave que vier.
 *
 * BUG CONFIRMADO em 30/12/2026 (caso "Wrapped 2026"): o mapa do KV é escrito
 * por DOIS lados com chaves diferentes —
 *   • o transmissao.py (POST /api/tv/evento-transmissao) grava em
 *     `mapa[topico_id]`, o Topico_ID da linha (ex.: "wrapped_202612");
 *   • o botão Início/Término do admin (POST /api/tv/evento-admin) grava em
 *     `mapa[grupo.chave]`, que é "data|titulo" ("29/12/2026|Wrapped 2026").
 * E quem LIA (janela de presença, processamento, sala fixa) só olhava
 * `mapa[grupo.chave]`. Resultado: o horário real avisado pelo robô — o único
 * horário verdadeiro que existe — era ignorado, a janela caía na estimativa da
 * planilha e a % de todo mundo saía errada. O comentário do código dizia usar
 * "a MESMA chave KV" e não usava.
 *
 * Esta função é a ÚNICA forma certa de ler o evento real de um grupo: procura
 * pela chave do grupo E por cada Topico_ID das linhas dele, e junta (Início
 * mais cedo, Término mais tarde) — assim o Início do robô e o Término do botão
 * do admin, gravados em chaves diferentes, descrevem a mesma transmissão. Nunca
 * ler `eventosReais[grupo.chave]` direto.
 */
export function eventoRealDoGrupo(
  grupo: Pick<BroadcastGroup, "chave" | "salaIds">,
  eventosReais: Record<string, EventoRealTV>,
): EventoRealTV {
  const juntos: EventoRealTV = {};
  for (const chave of chavesDoGrupo(grupo)) {
    const ev = eventosReais[chave];
    if (!ev) continue;
    if (ev.inicioTs && (!juntos.inicioTs || ev.inicioTs < juntos.inicioTs)) juntos.inicioTs = ev.inicioTs;
    if (ev.fimTs && (!juntos.fimTs || ev.fimTs > juntos.fimTs)) juntos.fimTs = ev.fimTs;
  }
  return juntos;
}

/** Toda chave sob a qual o evento real de um grupo pode ter sido gravado. */
export function chavesDoGrupo(grupo: Pick<BroadcastGroup, "chave" | "salaIds">): string[] {
  return [grupo.chave, ...grupo.salaIds.filter((id) => id && id !== grupo.chave)];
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
