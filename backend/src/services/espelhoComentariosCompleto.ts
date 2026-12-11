// "Dá pra confiar no espelho de comentários desta aba agora?"
//
// POR QUE EXISTE (09/12, dono: "é urgente resolver essa leitura e lentidão"): o caminho rápido do Fórum só servia o
// tópico pelo D1 quando ele JÁ tinha 1+ comentário lá — "0 linhas no D1 não prova 'sem comentário'". O pior caso
// virava o mais lento: um lançamento NOVO, sem comentário, caía no caminho da planilha e ainda fazia o app pedir a
// reserva. Abrir um lançamento do dia era a abertura mais cara do app.
//
// E POR QUE SÓ KV (09/12 19:31, dono: "continua sem audiooooo"): a conferência nasceu lendo a coluna A da aba AQUI,
// dentro do pedido, sem prazo. A música inteira já está no D1 e não depende do Google pra nada — mas bastava a
// planilha estar lenta pra o tópico todo estourar o tempo limite e a tela ficar só com a prévia. Agora quem confere
// é quem escreve (aposEscritaEmAbaEspelhada) e a conferência de hora em hora; o pedido só LÊ a marca.
//
// A marca nunca pode errar PRA MAIS: dizer "em dia" sem estar esconde comentário de gente (defeito relatado em
// 02/12). Qualquer dúvida — sincronização que falhou, contagem diferente, marca vencida — desliga o atalho e a
// leitura volta pela planilha: mais lenta, nunca errada.
import { getCatalogoDb } from "./catalogoDbService";
import { googleSheetsService } from "./googleSheetsService";

export type TipoComentario = "musica" | "video" | "album";

export const ABA_ESPELHADA_DE_COMENTARIO: Record<TipoComentario, string> = {
  musica: "Comentarios_Musicas",
  video: "Comentarios_MV",
  album: "Comentarios_Albuns",
};

/** Qual tipo usa esta aba (nulo quando a aba não é de comentário). */
export function tipoDaAbaDeComentario(aba: string): TipoComentario | null {
  const achado = (Object.keys(ABA_ESPELHADA_DE_COMENTARIO) as TipoComentario[]).find(
    (t) => ABA_ESPELHADA_DE_COMENTARIO[t] === aba,
  );
  return achado ?? null;
}

/** 2 h: a conferência roda de hora em hora. Se ela parar, a marca morre sozinha e tudo volta ao conservador. */
export const TTL_MARCA_S = 2 * 60 * 60;
const MARCA_EM_DIA = "sim";

export const chaveEspelho = (tipo: TipoComentario) => `forum:espelho-comentarios-completo:${tipo}`;

/** Linhas de comentário na aba: tudo que tem ID do tópico na coluna A, menos o cabeçalho. */
export function contarLinhasDeComentario(colunaA: string[][]): number {
  if (!colunaA || colunaA.length <= 1) return 0;
  return colunaA.slice(1).filter((l) => String(l?.[0] ?? "").trim() !== "").length;
}

/**
 * Decisão pura, separada da leitura pra poder ser conferida: só é "completo" quando os dois números são iguais e
 * maiores que zero. Aba vazia não serve de prova (seria confiar num espelho que ninguém encheu).
 */
export function espelhoEstaEmDia(naPlanilha: number, noEspelho: number): boolean {
  return naPlanilha > 0 && naPlanilha === noEspelho;
}

interface FlagsKvLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}
const flagsKv = () => (globalThis as Record<string, unknown>).__FLAGS_KV__ as FlagsKvLike | undefined;

/**
 * Leitura do caminho do pedido: só KV, nunca Google, nunca D1 — com uma
 * exceção que não custa nada: aba "D1 primeiro" (fases 2 e 3) não precisa de
 * marca nenhuma. Lá a gravação do comentário ACONTECE no D1, então a lista do
 * D1 é a lista, sempre completa por construção; a marca existia só para o
 * tempo em que o D1 era uma cópia atrasada da planilha. (`abaEhD1Primeiro` lê
 * o estado da aba, com cache de 30 s por servidor.)
 */
export async function espelhoDeComentariosCompleto(tipo: TipoComentario): Promise<boolean> {
  const { abaEhD1Primeiro } = await import("./espelhoAbasD1");
  if (await abaEhD1Primeiro(ABA_ESPELHADA_DE_COMENTARIO[tipo])) return true;
  const kv = flagsKv();
  if (!kv) return false;
  try {
    return (await kv.get(chaveEspelho(tipo))) === MARCA_EM_DIA;
  } catch {
    return false;
  }
}

/**
 * Grava a marca. Chamado logo depois de uma sincronização da aba (que deixa o espelho idêntico à planilha) e pela
 * conferência de hora em hora. `emDia: false` é tão importante quanto `true`: apaga uma marca antiga que não vale
 * mais, em vez de deixá-la viva até vencer.
 */
export async function anotarEspelhoDeComentarios(tipo: TipoComentario, emDia: boolean): Promise<void> {
  await flagsKv()
    ?.put(chaveEspelho(tipo), emDia ? MARCA_EM_DIA : "nao", { expirationTtl: TTL_MARCA_S })
    .catch(() => {});
}

/**
 * Confere de verdade: conta a coluna A da aba na planilha e as linhas do espelho (abas_espelho), grava a marca e
 * devolve o resultado. Roda FORA do caminho do pedido (cron de hora em hora, src/server.ts).
 */
export async function conferirEspelhoDeComentarios(tipo: TipoComentario): Promise<boolean> {
  try {
    const db = getCatalogoDb();
    if (!db) return false;
    const aba = ABA_ESPELHADA_DE_COMENTARIO[tipo];
    // Aba "D1 primeiro": não existe espelho para conferir (e a contagem daria
    // "fora de dia" para sempre, apagando uma marca que já não é usada).
    const { abaEhD1Primeiro } = await import("./espelhoAbasD1");
    if (await abaEhD1Primeiro(aba)) return true;
    const [colunaA, contagem] = await Promise.all([
      googleSheetsService.principal.readValues(aba, "A:A").catch(() => [] as string[][]),
      db
        // `linha > 1` tira o cabeçalho, pra contar a mesma coisa dos dois lados.
        .prepare("SELECT count(*) AS n FROM abas_espelho WHERE aba = ? AND linha > 1")
        .bind(aba)
        .all<{ n: number }>()
        .catch(() => ({ results: [] as { n: number }[] })),
    ]);
    const emDia = espelhoEstaEmDia(contarLinhasDeComentario(colunaA), Number(contagem.results?.[0]?.n ?? 0));
    await anotarEspelhoDeComentarios(tipo, emDia);
    return emDia;
  } catch {
    return false;
  }
}
