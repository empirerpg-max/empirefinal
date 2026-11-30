import { normalizeComparison, normalizeText } from "./googleSheetsService";

// Soundtracks (jogo/série/filme...): o "artista" de um lançamento pode ser a
// própria soundtrack, como no mundo real — os artistas de verdade entram
// como feat. Nada muda na planilha: o nome da soundtrack vai no mesmo campo
// de artista (ACT PRINCIPAL / artista do álbum) e o tipo do álbum continua
// "Álbum". Esta lista só serve para o jogador escolher uma soundtrack que
// já existe em vez de digitar de novo (e para todos escreverem igual).
//
// Guardada no KV FLAGS (uma chave, JSON). Só é regravada quando aparece uma
// soundtrack nova — raro, cabe folgado na cota de escrita do plano grátis.

export const KV_CHAVE_SOUNDTRACKS = "soundtracks:v1";

export interface Soundtrack {
  nome: string;
  criadoPor: string; // ID do jogador que lançou a primeira vez
  criadoEm: string; // ISO
}

type KvLike = {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
};
const kv = () => (globalThis as Record<string, unknown>).__FLAGS_KV__ as KvLike | undefined;

async function lerTodas(): Promise<Soundtrack[]> {
  const store = kv();
  if (!store) return [];
  try {
    const bruto = await store.get(KV_CHAVE_SOUNDTRACKS);
    const lista = bruto ? (JSON.parse(bruto) as unknown) : [];
    return Array.isArray(lista)
      ? lista.filter((s): s is Soundtrack => !!s && typeof s.nome === "string" && !!s.nome)
      : [];
  } catch {
    return [];
  }
}

/** Nomes das soundtracks já usadas, em ordem alfabética. */
export async function listarSoundtracks(): Promise<string[]> {
  return (await lerTodas()).map((s) => s.nome).sort((a, b) => a.localeCompare(b, "pt-BR"));
}

function limparNome(nomeDigitado: string): string {
  return normalizeText(nomeDigitado).replace(/\s+/g, " ");
}

/**
 * Grafia final da soundtrack: se já existe uma com o mesmo nome (ignorando
 * maiúsculas/acentos/espaços), devolve a grafia que já está na lista; senão
 * o nome digitado, limpo. Só lê — não guarda nada.
 */
export async function nomeCanonicoSoundtrack(nomeDigitado: string): Promise<string> {
  const nome = limparNome(nomeDigitado);
  if (!nome) return nome;
  const alvo = normalizeComparison(nome);
  const existente = (await lerTodas()).find((s) => normalizeComparison(s.nome) === alvo);
  return existente ? existente.nome : nome;
}

/** Já existe uma soundtrack com esse nome (ignorando maiúsculas/acentos)? */
export async function existeSoundtrack(nome: string): Promise<boolean> {
  const alvo = normalizeComparison(limparNome(nome));
  if (!alvo) return false;
  return (await lerTodas()).some((s) => normalizeComparison(s.nome) === alvo);
}

/**
 * Guarda a soundtrack na lista (se ainda não estiver). Chamar só DEPOIS do
 * lançamento ter dado certo. Nunca lança — a lista é só de sugestões.
 */
export async function registrarSoundtrack(nomeDigitado: string, jogadorId: string): Promise<void> {
  const nome = limparNome(nomeDigitado);
  const store = kv();
  if (!nome || !store) return;
  try {
    const lista = await lerTodas();
    const alvo = normalizeComparison(nome);
    if (lista.some((s) => normalizeComparison(s.nome) === alvo)) return;
    lista.push({ nome, criadoPor: jogadorId || "", criadoEm: new Date().toISOString() });
    await store.put(KV_CHAVE_SOUNDTRACKS, JSON.stringify(lista));
  } catch (err) {
    console.warn("[soundtracks] Falha ao guardar soundtrack nova:", err);
  }
}

/**
 * Regra da soundtrack: toda faixa NOVA precisa de pelo menos um feat. (o
 * artista de verdade). Devolve a mensagem de erro, ou null se está ok.
 * Faixas já lançadas (inedita=false) ficam como estão — já têm artista.
 */
export function erroFeatSoundtrack(
  faixas: { inedita?: boolean; titulo?: string; participantes?: string[] }[],
): string | null {
  for (let i = 0; i < faixas.length; i++) {
    const f = faixas[i];
    if (f.inedita === false) continue;
    const temFeat = (f.participantes || []).some((p) => normalizeText(p));
    if (!temFeat) {
      const nome = normalizeText(f.titulo) || `Faixa #${i + 1}`;
      return `Soundtrack: "${nome}" precisa de pelo menos um artista em feat.`;
    }
  }
  return null;
}
