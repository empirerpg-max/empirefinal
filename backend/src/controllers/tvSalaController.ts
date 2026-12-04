// Reações do chat da Empire TV: tirar a reação pelo servidor.
// Pôr = insert direto no Supabase (cliente); tirar exige saber quem é a pessoa,
// então o servidor pega o user_id da SESSÃO e apaga com a service role.
import { ADMIN_TG_ID, extractBearerToken, verifySessionToken } from "../services/sessionService";
import { ensureSheetTab, googleSheetsService } from "../services/googleSheetsService";
import { enviarPushDeNotificacao, registrarNotificacao, registrarNotificacoesEmLote, type RegistrarNotificacaoParams } from "./notificacoesController";
import { getSupabaseCreds } from "../services/supabaseCreds";
import { getCatalogoDb } from "../services/catalogoDbService";
import { inicioDosProgramas } from "../services/tvGrade";
import { ANTECEDENCIAS, gravarLembrete, lembretesDoJogador, type AvisosLembrete, type LembreteVencido } from "../services/tvLembretes";

const EMOJIS = ["❤️", "🔥", "😂", "😱", "👏", "🖤"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const json = (corpo: unknown, status: number) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });

/** POST /api/tv/reacoes/tirar  body: { mensagem_id, emoji } */
export async function tirarReacaoController(request: Request): Promise<Response> {
  try {
    const sessao = await verifySessionToken(extractBearerToken(request));
    if (!sessao?.id) return json({ ok: false, erro: "Entre na sua conta." }, 401);
    const body = (await request.json().catch(() => ({}))) as { mensagem_id?: unknown; emoji?: unknown };
    const mensagemId = typeof body.mensagem_id === "string" ? body.mensagem_id.trim() : "";
    const emoji = typeof body.emoji === "string" ? body.emoji : "";
    if (!UUID.test(mensagemId)) return json({ ok: false, erro: "mensagem_id inválido." }, 400);
    if (!EMOJIS.includes(emoji)) return json({ ok: false, erro: "emoji inválido." }, 400);
    const { url, key } = getSupabaseCreds();
    if (!url || !key) return json({ ok: false, erro: "Supabase indisponível." }, 503);
    const alvo =
      `${url.replace(/\/$/, "")}/rest/v1/tv_chat_reacoes` +
      `?mensagem_id=eq.${encodeURIComponent(mensagemId)}` +
      `&user_id=eq.${encodeURIComponent(String(sessao.id))}` +
      `&emoji=eq.${encodeURIComponent(emoji)}`;
    const res = await fetch(alvo, {
      method: "DELETE",
      headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: "return=minimal" },
    });
    if (!res.ok) return json({ ok: false, erro: "Não foi possível tirar a reação." }, 502);
    return json({ ok: true }, 200);
  } catch (e) {
    console.error("[tirarReacaoController]", e);
    return json({ ok: false, erro: "Erro ao tirar a reação." }, 500);
  }
}

// ---------- Denunciar mensagem do chat ----------
// Nada é apagado nem escondido: só registra na aba Denuncias_TV (planilha principal)
// e avisa o admin (sino + push). Uma denúncia por pessoa por mensagem.
const DENUNCIAS_TAB = "Denuncias_TV";
const DENUNCIAS_HEADER = [
  "ID", "Data/Hora", "Mensagem_ID", "Autor", "Autor_ID", "Texto", "Programa", "Denunciado_por", "Denunciado_por_ID",
];
let denunciasTabPronta = false;
// Memória do isolate: "denunciante|mensagem". Evita ler a aba na repetição imediata.
const denunciasVistas = new Set<string>();

async function garantirAbaDenuncias(): Promise<void> {
  if (denunciasTabPronta) return;
  await ensureSheetTab("principal", DENUNCIAS_TAB);
  const primeira = await googleSheetsService.principal.readValues(DENUNCIAS_TAB, "A1:I1");
  if (!primeira?.[0]?.[0]?.trim() || !primeira?.[0]?.[8]?.trim()) {
    await googleSheetsService.principal.updateValues(DENUNCIAS_TAB, "A1:I1", [DENUNCIAS_HEADER]);
  }
  denunciasTabPronta = true;
}

const corte = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** A planilha grava com USER_ENTERED: texto de cliente iniciado por = + - @ (ou tab/CR) viraria fórmula. */
export function textoSeguroPlanilha(v: string): string {
  return /^[\s]*[=+\-@\t\r]/.test(v) || /^[\t\r]/.test(v) ? `'${v}` : v;
}

/** POST /api/tv/chat/denunciar  body: { mensagemId, autorNome, autorId, texto, programaTitulo } */
export async function denunciarMensagemController(
  request: Request,
  ctx?: { waitUntil: (promise: Promise<unknown>) => void },
): Promise<Response> {
  try {
    const sessao = await verifySessionToken(extractBearerToken(request));
    if (!sessao?.id) return json({ ok: false, erro: "Entre na sua conta." }, 401);
    const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const mensagemId = corte(b.mensagemId, 80);
    if (!UUID.test(mensagemId)) return json({ ok: false, erro: "mensagemId inválido." }, 400);
    const eu = String(sessao.id);

    const chave = `${eu}|${mensagemId}`;
    if (denunciasVistas.has(chave)) return json({ ok: true }, 200);

    // A mensagem vem do banco (service role), nunca do cliente: autor, nome e texto.
    const { url, key } = getSupabaseCreds();
    if (!url || !key) return json({ ok: false, erro: "Supabase indisponível." }, 503);
    const resMsg = await fetch(
      `${url.replace(/\/$/, "")}/rest/v1/tv_chat_messages?id=eq.${encodeURIComponent(mensagemId)}&select=id,user_id,user_name,text,created_at`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } },
    );
    if (!resMsg.ok) return json({ ok: false, erro: "Não foi possível verificar a mensagem." }, 502);
    const achadas = (await resMsg.json().catch(() => [])) as Array<Record<string, unknown>>;
    const msg = Array.isArray(achadas) ? achadas[0] : undefined;
    if (!msg) return json({ ok: false, erro: "Mensagem não encontrada." }, 404);
    const autorId = String(msg.user_id ?? "");
    if (autorId && autorId === eu) return json({ ok: false, erro: "Você não pode denunciar a própria mensagem." }, 400);

    await garantirAbaDenuncias();
    const linhas = (await googleSheetsService.principal.readValues(DENUNCIAS_TAB).catch(() => [])) || [];
    if (linhas.slice(1).some((r) => (r[2] || "") === mensagemId && (r[8] || "") === eu)) {
      denunciasVistas.add(chave);
      return json({ ok: true }, 200);
    }

    const autorNome = textoSeguroPlanilha(corte(msg.user_name, 80));
    const texto = textoSeguroPlanilha(corte(msg.text, 500));
    const programa = textoSeguroPlanilha(corte(b.programaTitulo, 140));
    const denunciante = textoSeguroPlanilha(corte(sessao.usuario, 80));
    const quando = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
    await googleSheetsService.principal.appendRow(DENUNCIAS_TAB, [
      `D${Date.now()}${Math.floor(Math.random() * 1000)}`,
      quando,
      mensagemId,
      autorNome,
      autorId,
      texto,
      programa,
      denunciante,
      eu,
    ]);
    denunciasVistas.add(chave);

    // Aviso ao admin sem esperar; o waitUntil segura o Worker até terminar.
    const tarefa = Promise.resolve(
      registrarNotificacao({
        evento: "denuncia_tv",
        ownerId: ADMIN_TG_ID,
        autorId: eu,
        autorNome: denunciante || "Alguém",
        tipoMedia: "tv",
        tituloMedia: programa,
        topicId: mensagemId,
        comentario: texto,
      }),
    ).catch((err) => console.warn("[denunciarMensagem] aviso ao admin:", err));
    if (ctx) ctx.waitUntil(tarefa);
    else await tarefa;
    return json({ ok: true }, 200);
  } catch (e) {
    console.error("[denunciarMensagemController]", e);
    return json({ ok: false, erro: "Erro ao denunciar." }, 500);
  }
}

// ---------- Lembretes dos programas (sininho "Lembrar") ----------
// A pessoa vem da SESSÃO; o início e o título vêm da GRADE (nunca do cliente).

/** GET /api/tv/lembretes → { ok, lembretes: [{ programaId, antecedenciaMin }] } (só os ainda por avisar). */
export async function listarLembretesController(request: Request): Promise<Response> {
  try {
    const sessao = await verifySessionToken(extractBearerToken(request));
    if (!sessao?.id) return json({ ok: false, erro: "Entre na sua conta." }, 401);
    const db = getCatalogoDb();
    if (!db) return json({ ok: false, erro: "Banco indisponível." }, 503);
    return json({ ok: true, lembretes: await lembretesDoJogador(db, String(sessao.id)) }, 200);
  } catch (e) {
    console.error("[listarLembretesController]", e);
    return json({ ok: false, erro: "Erro ao ler os lembretes." }, 500);
  }
}

/** A grade para os lembretes (lança se a grade não pôde ser lida): programa → título e início (segmento mais cedo, `inicioDosProgramas`). */
export async function gradeParaLembretes(): Promise<Map<string, { titulo: string; inicioMs: number }>> {
  // Import tardio: o controller da grade puxa módulos pesados que os outros testes desta rota não precisam.
  // Leitura ESTRITA: planilha fora do ar ou grade vazia lança (o cron deixa os lembretes para a
  // rodada seguinte); só programa que falta numa grade lida de verdade conta como cancelado.
  const { readProgramasEstrito } = await import("./tvController");
  return inicioDosProgramas(await readProgramasEstrito());
}

/** POST /api/tv/lembretes  body: { programa_id, antecedencia_min | null } (null = "Não avisar mais"). */
export async function gravarLembreteController(request: Request): Promise<Response> {
  try {
    const sessao = await verifySessionToken(extractBearerToken(request));
    if (!sessao?.id) return json({ ok: false, erro: "Entre na sua conta." }, 401);
    const body = (await request.json().catch(() => ({}))) as { programa_id?: unknown; antecedencia_min?: unknown };
    const programaId = typeof body.programa_id === "string" ? body.programa_id.trim() : "";
    if (!programaId || programaId.length > 200) return json({ ok: false, erro: "programa_id inválido." }, 400);
    const ant = body.antecedencia_min;
    if (ant !== null && !(typeof ant === "number" && (ANTECEDENCIAS as readonly number[]).includes(ant)))
      return json({ ok: false, erro: "antecedencia_min inválida." }, 400);
    const db = getCatalogoDb();
    if (!db) return json({ ok: false, erro: "Banco indisponível." }, 503);
    const eu = String(sessao.id);
    if (ant === null) {
      // Apagar não precisa da grade (o programa pode já ter saído dela).
      await gravarLembrete(db, eu, programaId, "", 0, null);
      return json({ ok: true }, 200);
    }
    const prog = (await gradeParaLembretes()).get(programaId);
    if (!prog) return json({ ok: false, erro: "Programa não encontrado na grade." }, 400);
    if (prog.inicioMs <= Date.now()) return json({ ok: false, erro: "O programa já começou." }, 400);
    await gravarLembrete(db, eu, programaId, prog.titulo, prog.inicioMs, ant);
    return json({ ok: true }, 200);
  } catch (e) {
    console.error("[gravarLembreteController]", e);
    return json({ ok: false, erro: "Erro ao gravar o lembrete." }, 500);
  }
}

/** Texto do aviso: "começa às 20:00" (hora de Brasília) ou "começou". */
export function comentarioLembrete(inicioMs: number, agoraMs: number): string {
  if (agoraMs >= inicioMs) return "começou";
  const hora = new Date(inicioMs).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  return `começa às ${hora}`;
}

/** A notificação `lembrete_tv` de um lembrete vencido (sino e push usam a mesma). */
function notificacaoLembrete(l: LembreteVencido, agoraMs: number): RegistrarNotificacaoParams {
  return {
    evento: "lembrete_tv",
    ownerId: l.jogadorId,
    autorId: "empire-tv",
    autorNome: "Empire TV",
    tipoMedia: "tv",
    tituloMedia: l.titulo,
    topicId: l.programaId,
    comentario: comentarioLembrete(l.inicioMs, agoraMs),
  };
}

/**
 * Chamado pelo cron: o sino de TODOS os vencidos da rodada vai numa chamada só à planilha
 * (append em lote; false = nada gravado, o serviço não marca nada) e o push sai um por um,
 * no ritmo que o serviço controla (poucos por rodada).
 */
export function avisosLembreteTV(agoraMs: number = Date.now()): AvisosLembrete {
  return {
    sino: (ls) => registrarNotificacoesEmLote(ls.map((l) => notificacaoLembrete(l, agoraMs))),
    push: (l) => enviarPushDeNotificacao(notificacaoLembrete(l, agoraMs)),
  };
}
