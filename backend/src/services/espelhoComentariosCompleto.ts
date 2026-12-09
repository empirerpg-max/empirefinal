// "Dá pra confiar só no D1 pros comentários desta aba?"
//
// POR QUE EXISTE (09/12, relato do dono: "é urgente resolver essa leitura e lentidão"): o caminho rápido do Fórum
// (getEmpirePlayForumTopicController) só servia o tópico pelo D1 quando ele JÁ tinha 1+ comentário lá — "0 linhas no D1
// não prova 'sem comentário'". A consequência era o pior caso virar o mais lento: tópico NOVO, sem comentário nenhum,
// caía no caminho da planilha E ainda fazia o app pedir a reserva (/api/forum/comments), que lê abas inteiras. Abrir um
// lançamento recém-publicado era a abertura mais cara do app.
//
// Aqui mora a resposta honesta pra essa pergunta, sem ler a aba inteira: compara o NÚMERO de comentários da aba (só a
// coluna A, uma leitura por 10 min pro app todo, guardada no KV) com o número de linhas da tabela do D1. Igual = o
// espelho está em dia e "nenhuma linha pra este tópico" quer dizer mesmo "nenhum comentário". Qualquer diferença (um
// comentário que não espelhou, uma exclusão que não chegou no D1) desliga o atalho e tudo volta ao caminho de antes —
// errar pra mais nunca pode esconder comentário de ninguém, que foi exatamente o defeito relatado em 02/12.
import { getCatalogoDb } from "./catalogoDbService";
import { googleSheetsService } from "./googleSheetsService";

export type TipoComentario = "musica" | "video";

const ABA: Record<TipoComentario, string> = { musica: "Comentarios_Musicas", video: "Comentarios_MV" };
const TABELA: Record<TipoComentario, string> = { musica: "comentarios_musicas", video: "comentarios_videos" };

/** 10 min: o mesmo fôlego dos outros mapas compartilhados (cacheKv corta o cache de isolate em 1 min). */
export const TTL_ESPELHO_COMPLETO_S = 600;

/** 2 h: a conferência roda de hora em hora. Se ela parar, a marca morre sozinha e tudo volta ao caminho conservador. */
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
export function espelhoEstaEmDia(naPlanilha: number, noD1: number): boolean {
  return naPlanilha > 0 && naPlanilha === noD1;
}

interface FlagsKvLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}
const flagsKv = () => (globalThis as Record<string, unknown>).__FLAGS_KV__ as FlagsKvLike | undefined;

/**
 * A resposta do tópico NUNCA espera o Google — só lê a marca no KV.
 *
 * POR QUE (dono, 09/12 19:31, num lançamento do dia: "continua sem audiooooo... e quando carregou, demorou"): esta
 * conferência nasceu fazendo a leitura da coluna A da aba AQUI, dentro do pedido, sem prazo nenhum. A música inteira
 * (título, capa, áudio, letra) mora no D1 e não depende do Google pra nada — mas bastava a planilha estar lenta pra
 * o tópico todo estourar o tempo limite do app e a tela ficar só com a prévia da lista. Enfeite (decidir se dá pra
 * dizer "a lista está completa") segurando o essencial (a música). Agora quem conta é a conferência de hora em hora
 * (anotarEspelhoDeComentarios, chamada no src/server.ts) e aqui só se lê o resultado dela.
 *
 * Sem a marca, a resposta sai sem `fonte` e o app pede a lista na reserva — mais lento, nunca errado.
 */
export async function espelhoDeComentariosCompleto(tipo: TipoComentario): Promise<boolean> {
  const kv = flagsKv();
  if (!kv) return false;
  try {
    return (await kv.get(chaveEspelho(tipo))) === MARCA_EM_DIA;
  } catch {
    return false;
  }
}

/**
 * Confere de verdade (uma leitura da coluna A da aba + um count no D1) e grava a marca. Roda FORA do caminho do
 * pedido, junto da conferência das abas espelhadas. Devolve o que anotou.
 */
export async function anotarEspelhoDeComentarios(tipo: TipoComentario): Promise<boolean> {
  const kv = flagsKv();
  try {
    const db = getCatalogoDb();
    if (!db) return false;
    const [colunaA, contagem] = await Promise.all([
      googleSheetsService.principal.readValues(ABA[tipo], "A:A").catch(() => [] as string[][]),
      db
        .prepare(`SELECT count(*) AS n FROM ${TABELA[tipo]}`)
        .all<{ n: number }>()
        .catch(() => ({ results: [] as { n: number }[] })),
    ]);
    const noD1 = Number(contagem.results?.[0]?.n ?? 0);
    const emDia = espelhoEstaEmDia(contarLinhasDeComentario(colunaA), noD1);
    // Grava os dois casos: "não está em dia" precisa APAGAR uma marca antiga, senão um espelho que ficou pra trás
    // continuaria sendo dado como completo até a marca vencer.
    await kv
      ?.put(chaveEspelho(tipo), emDia ? MARCA_EM_DIA : "nao", { expirationTtl: TTL_MARCA_S })
      .catch(() => {});
    return emDia;
  } catch {
    return false;
  }
}
