// A "foto" do catálogo de músicas no KV.
//
// POR QUE EXISTE (terceiro estouro do teto do D1, 30/12/2026): o plano gratuito
// do D1 cobra LINHAS LIDAS, 5.000.000 por dia. O catálogo é lido com
// `SELECT * FROM musicas` (~1.000 linhas) e a única proteção era um cache de
// 60 s POR ISOLATE. No Cloudflare cada pedido pode cair num isolate novo e
// frio: esse cache não é um teto, é sorte. 7.000 leituras de catálogo por dia
// × 1.000 linhas = 7 M — acima do teto, sem nenhum pico para culpar.
//
// O KV é compartilhado por TODOS os isolates. Uma leitura de KV (teto de 100
// mil/dia, folgado) no lugar de 1.000 linhas do D1 (teto de 5 M/dia, apertado).
// Desenho original: docs/superpowers/specs/2026-11-27-orcamento-d1-e-requisicoes.md,
// seção 5 ("etapa 2"), estimativa de ~1,36 M linhas/dia a menos.
//
// QUEM GRAVA: só o cron de 10 minutos (≤ 144 gravações/dia; o teto de gravação
// do KV é 1.000/dia e já tem ~384 em uso). Um pedido de usuário NUNCA grava a
// foto: se 50 isolates acordassem juntos depois de uma invalidação, seriam 50
// gravações de uma vez, e gravação é o segundo teto mais apertado do plano.
//
// QUEM INVALIDA: todo caminho que grava música, pelo `buildMusicaUpsertStatement`
// (o ponto único por onde passam editor, gestão, pre-save, migração e correções).
// Enquanto não houver foto, o catálogo é lido do D1 como sempre foi — o pior
// caso desta mudança é exatamente o comportamento de hoje.
//
// NUNCA SERVE DADO VELHO: a foto carrega o instante em que foi gerada e é
// ignorada depois de `IDADE_MAXIMA_MS`. Se o cron parar, o app volta sozinho
// para o D1 em vez de servir o catálogo de ontem.

/** O KV como este módulo precisa dele. `delete` é opcional: nem todo ambiente tem. */
export interface KvLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete?(key: string): Promise<void>;
}

export const CHAVE_FOTO_MUSICAS = "catalogo:musicas:foto";

/**
 * Idade máxima da foto. 30 min = três rodadas do cron de 10 min: aguenta uma ou
 * duas rodadas falharem sem servir dado velho, e sem voltar ao D1 à toa.
 */
export const IDADE_MAXIMA_MS = 30 * 60 * 1000;

/** O KV aceita 25 MB por valor; 20 MB deixa margem para o JSON crescer. */
const TAMANHO_MAXIMO_BYTES = 20 * 1024 * 1024;

interface Foto {
  geradaEmMs: number;
  registros: unknown[];
}

const kvDoAmbiente = (): KvLike | undefined =>
  (globalThis as Record<string, unknown>).__FLAGS_KV__ as KvLike | undefined;

/**
 * Os registros da foto, ou `null` quando não há foto utilizável — e aí o
 * chamador lê o D1 como sempre leu. Nunca lança: uma falha do KV não pode
 * derrubar o catálogo.
 */
export async function lerFotoMusicas<T = Record<string, unknown>>(
  kv: KvLike | undefined = kvDoAmbiente(),
  agoraMs: number = Date.now(),
): Promise<T[] | null> {
  if (!kv) return null;
  try {
    const cru = await kv.get(CHAVE_FOTO_MUSICAS);
    if (!cru) return null;
    const foto = JSON.parse(cru) as Foto | null;
    if (!foto || !Array.isArray(foto.registros) || foto.registros.length === 0) return null;
    if (typeof foto.geradaEmMs !== "number") return null;
    if (agoraMs - foto.geradaEmMs >= IDADE_MAXIMA_MS) return null;
    return foto.registros as T[];
  } catch {
    // JSON quebrado, KV fora do ar: o D1 responde.
    return null;
  }
}

/**
 * Grava a foto. Devolve `gravou: false` (com motivo) em vez de lançar, porque
 * nenhum caminho que chama isto pode quebrar por causa de uma otimização.
 *
 * Foto vazia nunca é gravada: 0 linhas não prova "catálogo vazio" (pode ser
 * espelho ainda não migrado), e servir vazio apagaria o catálogo da tela — a
 * mesma regra que o resto do app já segue.
 */
export async function gravarFotoMusicas(
  kv: KvLike | undefined = kvDoAmbiente(),
  registros: unknown[] = [],
  agoraMs: number = Date.now(),
): Promise<{ gravou: boolean; motivo?: string; bytes?: number }> {
  if (!kv) return { gravou: false, motivo: "sem KV neste ambiente" };
  if (!Array.isArray(registros) || registros.length === 0) {
    return { gravou: false, motivo: "foto vazia não é gravada" };
  }
  let corpo: string;
  try {
    corpo = JSON.stringify({ geradaEmMs: agoraMs, registros } satisfies Foto);
  } catch (err) {
    return { gravou: false, motivo: `não deu para serializar: ${err instanceof Error ? err.message : err}` };
  }
  const bytes = corpo.length;
  if (bytes > TAMANHO_MAXIMO_BYTES) {
    return { gravou: false, motivo: `foto grande demais (${bytes} bytes)`, bytes };
  }
  try {
    await kv.put(CHAVE_FOTO_MUSICAS, corpo);
    return { gravou: true, bytes };
  } catch (err) {
    return { gravou: false, motivo: err instanceof Error ? err.message : String(err), bytes };
  }
}

/**
 * Esquece a foto: a próxima leitura cai no D1 (comportamento de hoje) até o
 * cron gerar outra. Chamado por todo caminho que grava música, para que uma
 * edição apareça na hora em vez de esperar os 10 minutos do cron.
 *
 * Nunca lança e nunca espera: quem grava música não pode ficar mais lento por
 * causa disto.
 */
export async function invalidarFotoMusicas(kv: KvLike | undefined = kvDoAmbiente()): Promise<void> {
  if (!kv) return;
  try {
    if (kv.delete) await kv.delete(CHAVE_FOTO_MUSICAS);
    else await kv.put(CHAVE_FOTO_MUSICAS, "");
  } catch {
    // Falhar aqui só significa que a foto vive até o cron trocá-la.
  }
}

/**
 * Gera a foto a partir do D1. **Só o cron chama isto** (ver o cabeçalho deste
 * arquivo: um pedido de usuário nunca grava a foto).
 *
 * Custo da rodada: a leitura do catálogo que já existia (~1.000 linhas) mais
 * UMA gravação de KV. 144 rodadas por dia contra um teto de 1.000 gravações —
 * e essas ~144 mil linhas lidas substituem os milhões que os pedidos de usuário
 * liam. Nunca lança: o cron não pode quebrar por causa de uma otimização.
 */
export async function gerarFotoCatalogoMusicas(
  agoraMs: number = Date.now(),
): Promise<{ gravou: boolean; registros: number; motivo?: string }> {
  try {
    const { readMusicasFromD1 } = await import("../controllers/empirePlayController");
    const registros = await readMusicasFromD1();
    if (!registros || registros.length === 0) {
      return { gravou: false, registros: 0, motivo: "D1 sem música (não grava foto vazia)" };
    }
    const r = await gravarFotoMusicas(undefined, registros, agoraMs);
    return { gravou: r.gravou, registros: registros.length, motivo: r.motivo };
  } catch (err) {
    return { gravou: false, registros: 0, motivo: err instanceof Error ? err.message : String(err) };
  }
}
