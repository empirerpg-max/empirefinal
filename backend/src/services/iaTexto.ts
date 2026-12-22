// Cliente de IA de texto dos comentários de NPC: Gemini (API gratuita do AI Studio) com o Workers AI
// de reserva, e o orçamento diário de chamadas no KV. A chave do Gemini só existe no cabeçalho do
// pedido: nunca vai para log, mensagem de erro ou cliente.
import { readRuntimeEnv } from "../google/service-account";
import { lerConfigNpc } from "./socialNpcDb";

const MODELO_RESERVA = "@cf/meta/llama-3.1-8b-instruct";
const PRAZO_GEMINI_MS = 30_000;
const VALIDADE_CONTADOR_S = 172_800;

/** Nenhuma das duas IAs respondeu (cota, chave ausente, rede). A mensagem só leva o motivo curto. */
export class SemCota extends Error {
  constructor(motivo: string) {
    super(`IA indisponível (${motivo}).`);
    this.name = "SemCota";
  }
}

type AiLike = { run(modelo: string, entrada: { prompt: string; max_tokens: number }): Promise<{ response?: unknown }> };
type KvLike = {
  get(k: string): Promise<string | null>;
  put(k: string, v: string, o?: { expirationTtl?: number }): Promise<void>;
};
const global_ = () => globalThis as Record<string, unknown>;

/** Texto do Gemini, ou o motivo curto da falha (sem nada vindo do erro, que poderia citar a chave). */
async function peloGemini(prompt: string, maxTokens: number): Promise<{ texto: string } | { motivo: string }> {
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
          contents: [{ parts: [{ text: prompt }] }],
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
  try {
    const r = await ai.run(MODELO_RESERVA, { prompt, max_tokens: maxTokens });
    const texto = typeof r?.response === "string" ? r.response : "";
    return texto.trim() ? { texto } : { motivo: "resposta vazia" };
  } catch {
    return { motivo: "erro na chamada" };
  }
}

export async function gerarTexto(
  prompt: string,
  a: { maxTokens: number },
): Promise<{ texto: string; fonte: "gemini" | "workers-ai" }> {
  const gemini = await peloGemini(prompt, a.maxTokens);
  if ("texto" in gemini) return { texto: gemini.texto, fonte: "gemini" };
  const reserva = await peloWorkersAi(prompt, a.maxTokens);
  if ("texto" in reserva) return { texto: reserva.texto, fonte: "workers-ai" };
  throw new SemCota(`gemini: ${gemini.motivo}; workers-ai: ${reserva.motivo}`);
}

/**
 * Conta uma chamada de IA no dia (chave KV `ia-social-chamadas:<AAAA-MM-DD>`). "folga-baixa" a partir de
 * 90% de `chamadasDiaMax`; no teto, "esgotado" sem contar. Sem como contar (KV fora), também "esgotado":
 * melhor a fila esperar do que estourar a cota. Só o cron chama, um item por vez.
 */
export async function reservarChamada(hojeUtc: string): Promise<"ok" | "folga-baixa" | "esgotado"> {
  const kv = global_().__FLAGS_KV__ as KvLike | undefined;
  if (!kv) return "esgotado";
  const { chamadasDiaMax } = await lerConfigNpc();
  const chave = `ia-social-chamadas:${hojeUtc}`;
  try {
    const usadas = Number(await kv.get(chave)) || 0;
    if (usadas >= chamadasDiaMax) return "esgotado";
    await kv.put(chave, String(usadas + 1), { expirationTtl: VALIDADE_CONTADOR_S });
    return usadas >= chamadasDiaMax * 0.9 ? "folga-baixa" : "ok";
  } catch {
    return "esgotado";
  }
}
