// Cliente de IA de texto dos comentários de NPC: Gemini (API gratuita do AI Studio) com o Workers AI
// de reserva, e o orçamento diário de chamadas no KV. A chave do Gemini só existe no cabeçalho do
// pedido: nunca vai para log, mensagem de erro ou cliente.
import { readRuntimeEnv } from "../google/service-account";
import { comPrazo } from "./comPrazo";
import { lerConfigNpc } from "./socialNpcDb";

// Modelo indicado pela Cloudflare para substituir os Llama 3.x aposentados em 30/05/2026 e 20/11/2026.
const MODELO_RESERVA = "@cf/google/gemma-4-26b-a4b-it";
const PRAZO_GEMINI_MS = 30_000;
const PRAZO_WORKERS_AI_MS = 30_000;
const VALIDADE_CONTADOR_S = 172_800;

/** Nenhuma das duas IAs respondeu (cota, chave ausente, rede). A mensagem só leva o motivo curto. */
export class SemCota extends Error {
  constructor(motivo: string) {
    super(`IA indisponível (${motivo}).`);
    this.name = "SemCota";
  }
}

type EntradaAi = {
  messages: { role: "user"; content: string }[];
  max_tokens: number;
  chat_template_kwargs: { enable_thinking: false };
};
type SaidaAi = { response?: unknown; choices?: { message?: { content?: unknown } }[] };
type AiLike = { run(modelo: string, entrada: EntradaAi): Promise<SaidaAi> };

/** O texto vem em `response` (formato nativo) ou em `choices[0].message.content` (formato de chat). */
function textoDaSaida(r: SaidaAi | undefined): string {
  if (typeof r?.response === "string") return r.response;
  const c = r?.choices?.[0]?.message?.content;
  return typeof c === "string" ? c : "";
}
type KvLike = {
  get(k: string): Promise<string | null>;
  put(k: string, v: string, o?: { expirationTtl?: number }): Promise<void>;
};
const global_ = () => globalThis as Record<string, unknown>;

/** Texto do Gemini, ou o motivo curto da falha (sem nada vindo do erro, que poderia citar a chave). */
export type ImagemAnexa = { mime: string; dados: string };

async function peloGemini(
  prompt: string,
  maxTokens: number,
  imagem?: ImagemAnexa,
): Promise<{ texto: string } | { motivo: string }> {
  const chave = readRuntimeEnv("GEMINI_API_KEY");
  if (!chave) return { motivo: "sem chave" };
  const { modelo } = await lerConfigNpc();
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": chave },
        body: JSON.stringify({
          contents: [
            { parts: [...(imagem ? [{ inline_data: { mime_type: imagem.mime, data: imagem.dados } }] : []), { text: prompt }] },
          ],
          generationConfig: { temperature: 1, maxOutputTokens: maxTokens },
        }),
        signal: AbortSignal.timeout(PRAZO_GEMINI_MS),
      },
    );
    if (!res.ok) return { motivo: `HTTP ${res.status}` };
    const dados = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const texto = (dados.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
    return texto.trim() ? { texto } : { motivo: "resposta vazia" };
  } catch {
    return { motivo: "erro de rede ou de leitura" };
  }
}

async function peloWorkersAi(prompt: string, maxTokens: number): Promise<{ texto: string } | { motivo: string }> {
  const ai = global_().__AI__ as AiLike | undefined;
  if (!ai) return { motivo: "sem binding" };
  const chamada = async (): Promise<{ texto: string } | { motivo: string }> => {
    try {
      const r = await ai.run(MODELO_RESERVA, {
        messages: [{ role: "user", content: prompt }],
        max_tokens: maxTokens,
        chat_template_kwargs: { enable_thinking: false },
      });
      const texto = textoDaSaida(r);
      return texto.trim() ? { texto } : { motivo: "resposta vazia" };
    } catch {
      return { motivo: "erro na chamada" };
    }
  };
  // O binding não aceita sinal de cancelamento: sem prazo, uma chamada pendurada seguraria o cron.
  return comPrazo(chamada(), PRAZO_WORKERS_AI_MS, { motivo: "sem resposta no prazo" });
}

/**
 * Com `imagem`, o Gemini a recebe junto do prompt. A reserva (Workers AI) não recebe imagem: usa
 * `promptSemImagem`, para não ler "a imagem vem anexa" sem imagem nenhuma.
 */
export async function gerarTexto(
  prompt: string,
  a: { maxTokens: number; imagem?: ImagemAnexa; promptSemImagem?: string },
): Promise<{ texto: string; fonte: "gemini" | "workers-ai" }> {
  const gemini = await peloGemini(prompt, a.maxTokens, a.imagem);
  if ("texto" in gemini) return { texto: gemini.texto, fonte: "gemini" };
  const reserva = await peloWorkersAi(a.imagem ? (a.promptSemImagem ?? prompt) : prompt, a.maxTokens);
  if ("texto" in reserva) return { texto: reserva.texto, fonte: "workers-ai" };
  throw new SemCota(`gemini: ${gemini.motivo}; workers-ai: ${reserva.motivo}`);
}

function situacao(usadas: number, teto: number): "ok" | "folga-baixa" | "esgotado" {
  if (usadas >= teto) return "esgotado";
  return usadas >= teto * 0.9 ? "folga-baixa" : "ok";
}
const chaveDoDia = (hojeUtc: string) => `ia-social-chamadas:${hojeUtc}`;

/** Chamadas de IA já contadas no dia (para o painel do admin); sem KV, 0. */
export async function chamadasDoDia(hojeUtc: string): Promise<number> {
  const kv = global_().__FLAGS_KV__ as KvLike | undefined;
  return Number(await kv?.get(chaveDoDia(hojeUtc))) || 0;
}

/** Como está o orçamento do dia, sem contar chamada: o cron olha antes de escolher o que processar. */
export async function estadoDoOrcamento(hojeUtc: string): Promise<"ok" | "folga-baixa" | "esgotado"> {
  const kv = global_().__FLAGS_KV__ as KvLike | undefined;
  if (!kv) return "esgotado";
  const { chamadasDiaMax } = await lerConfigNpc();
  try {
    return situacao(Number(await kv.get(chaveDoDia(hojeUtc))) || 0, chamadasDiaMax);
  } catch {
    return "esgotado";
  }
}

/**
 * Conta uma chamada de IA no dia (chave KV `ia-social-chamadas:<AAAA-MM-DD>`). "folga-baixa" a partir de
 * 90% de `chamadasDiaMax`; no teto, "esgotado" sem contar. Sem como contar (KV fora), também "esgotado":
 * melhor a fila esperar do que estourar a cota. Chamam o cron (um item por vez) e o "gerar lote" do admin.
 */
export async function reservarChamada(hojeUtc: string): Promise<"ok" | "folga-baixa" | "esgotado"> {
  const kv = global_().__FLAGS_KV__ as KvLike | undefined;
  if (!kv) return "esgotado";
  const { chamadasDiaMax } = await lerConfigNpc();
  const chave = chaveDoDia(hojeUtc);
  try {
    const usadas = Number(await kv.get(chave)) || 0;
    const estado = situacao(usadas, chamadasDiaMax);
    if (estado !== "esgotado") await kv.put(chave, String(usadas + 1), { expirationTtl: VALIDADE_CONTADOR_S });
    return estado;
  } catch {
    return "esgotado";
  }
}
