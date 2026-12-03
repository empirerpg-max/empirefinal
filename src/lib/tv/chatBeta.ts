/**
 * Chat compacto da sala da TV no Beta (fase 1d, Task 10; protótipo `.tvMsg`,
 * `.tvDay`, `.tvSys`, `.tvNovas`). Parte pura, sem React e sem DOM — testada
 * em `chatBeta.test.ts`.
 */

/** Marcadores guardados no texto da mensagem (os mesmos da versão anterior, `src/routes/tv.tsx`). */
export const GIF_PREFIX = "GIF::";
export const VIDEO_GIF_PREFIX = "VIDGIF::";
export const RC_ARRIVAL_PREFIX = "RC_ARRIVAL::";
/** Avisos de enquete do servidor (iguais a `useEnquetesTV.ts`). */
export const ENQ_PREFIX = "ENQ::";
export const ENQRES_PREFIX = "ENQRES::";
/** `user_id` do bot da sala (avisos do servidor). */
export const ID_SISTEMA = "empire-tv";

/** Intervalo a partir do qual entra um separador de horário. */
export const INTERVALO_SEPARADOR_MS = 15 * 60_000;

export type RespostaA = { id: string; user: string; text: string };

/** Uma mensagem do chat já lida do Supabase (`tv_chat_messages`). */
export type MensagemChat = {
  id: string;
  user: string;
  userId?: string;
  userPhoto?: string;
  text: string;
  ts: number;
  /** Objeto do banco (jsonb); linhas antigas podem trazer o JSON em texto. */
  reply_to?: RespostaA | string | null;
  /** Mostrada antes de o servidor confirmar (envio otimista). */
  pending?: boolean;
};

export type PapelChat = "fa" | "artista" | "equipe" | "sistema";

/** Papel de quem escreveu: bot `empire-tv` → sistema; admin → equipe; artista → artista; resto → fã. */
export function papelDaMensagem(
  m: { user_id: string | null },
  ctx: { admins: Set<string>; artistas: Set<string> },
): PapelChat {
  const id = m.user_id;
  if (!id) return "fa";
  if (id === ID_SISTEMA) return "sistema";
  if (ctx.admins.has(id)) return "equipe";
  if (ctx.artistas.has(id)) return "artista";
  return "fa";
}

export type Citacao = { nome: string; texto: string; id?: string };

export type ItemChat =
  | { tipo: "separador"; rotulo: string; chave: string }
  | { tipo: "redcarpet"; nome: string; id: string; programa: string; chave: string }
  | { tipo: "msg"; msg: MensagemChat; citacao: Citacao | null };

const ehMidia = (t: string) => t.startsWith(GIF_PREFIX) || t.startsWith(VIDEO_GIF_PREFIX);

/** Citação mostrada em cima da resposta, a partir do `reply_to` (objeto ou JSON em texto). */
export function citacaoDe(reply: MensagemChat["reply_to"]): Citacao | null {
  let r: unknown = reply;
  if (typeof r === "string") {
    try {
      r = JSON.parse(r);
    } catch {
      return null;
    }
  }
  if (!r || typeof r !== "object") return null;
  const o = r as Partial<RespostaA>;
  const nome = typeof o.user === "string" ? o.user : "";
  const texto = typeof o.text === "string" ? o.text : "";
  if (!nome && !texto) return null;
  return {
    nome,
    texto: ehMidia(texto) ? "GIF/figurinha" : texto,
    id: typeof o.id === "string" ? o.id : undefined,
  };
}

const dois = (n: number) => String(n).padStart(2, "0");
const mesmoDia = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** "Hoje · 20:02", "Ontem · 23:10" ou "dd/mm · hh:mm" (hora do aparelho). */
export function rotuloSeparador(ts: number, agora: Date): string {
  const d = new Date(ts);
  const ontem = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 1);
  const dia = mesmoDia(d, agora)
    ? "Hoje"
    : mesmoDia(d, ontem)
      ? "Ontem"
      : `${dois(d.getDate())}/${dois(d.getMonth() + 1)}`;
  return `${dia} · ${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

/** Aviso de enquete que só vale vindo do bot (o mesmo texto de outra pessoa some, como hoje). */
export function ehAvisoEnquete(m: Pick<MensagemChat, "text">): boolean {
  return m.text.startsWith(ENQ_PREFIX) || m.text.startsWith(ENQRES_PREFIX);
}

/**
 * Lista do chat na ordem da tela: separador de horário no começo, quando passa
 * 15 min ou mais entre duas mensagens ou quando o dia muda; chegada ao Red
 * Carpet como pílula; o resto como mensagem, com a citação montada do
 * `reply_to`. `visivel` (opcional) esconde mensagens que não devem aparecer
 * (ex.: aviso de enquete desconhecida) sem contar para os separadores.
 */
export function montarItensChat(
  msgs: MensagemChat[],
  agora: Date,
  visivel: (m: MensagemChat) => boolean = () => true,
): ItemChat[] {
  const itens: ItemChat[] = [];
  let anterior: number | null = null;
  for (const m of msgs) {
    if (ehAvisoEnquete(m) && m.userId !== ID_SISTEMA) continue;
    if (!visivel(m)) continue;
    if (
      anterior === null ||
      m.ts - anterior >= INTERVALO_SEPARADOR_MS ||
      !mesmoDia(new Date(m.ts), new Date(anterior))
    ) {
      itens.push({ tipo: "separador", rotulo: rotuloSeparador(m.ts, agora), chave: `sep-${m.id}` });
    }
    anterior = m.ts;
    if (m.text.startsWith(RC_ARRIVAL_PREFIX)) {
      const partes = m.text.slice(RC_ARRIVAL_PREFIX.length).split("::");
      itens.push({
        tipo: "redcarpet",
        id: partes[0] || "",
        nome: partes[1] || m.user,
        programa: partes[2] || "",
        chave: m.id,
      });
      continue;
    }
    itens.push({ tipo: "msg", msg: m, citacao: citacaoDe(m.reply_to) });
  }
  return itens;
}

/** "↓ N novas": quantas chegaram desde que a pessoa saiu do fim; 0 se está no fim. */
export function contarNovas(totalAntes: number, totalAgora: number, noFim: boolean): number {
  if (noFim) return 0;
  return Math.max(0, totalAgora - totalAntes);
}

/** Texto para copiar/mostrar: GIF vira só o endereço (como a versão anterior). */
export function textoParaCopiar(t: string): string {
  return ehMidia(t) ? t.replace(/^[A-Z_]+::/, "") : t;
}

/** Linha do banco → mensagem. */
export function mensagemDoBanco(r: {
  id: string;
  user_name: string;
  user_id?: string | null;
  user_photo?: string | null;
  text: string;
  reply_to?: RespostaA | string | null;
  created_at: string;
}): MensagemChat {
  return {
    id: r.id,
    user: r.user_name,
    userId: r.user_id || undefined,
    userPhoto: r.user_photo || undefined,
    text: r.text,
    ts: new Date(r.created_at).getTime(),
    reply_to: r.reply_to || undefined,
  };
}
