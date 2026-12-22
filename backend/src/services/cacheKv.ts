// Cache de valor pronto no KV — compartilhado entre isolates (fase D, D-II).
//
// O `shortCache` guarda por ISOLATE. Isso resolve o pedido repetido do mesmo
// jogador, mas o isolate do Worker é trocado o tempo todo: a cada isolate novo
// alguém paga a leitura inteira de novo. Para o dado que é IGUAL para todos os
// jogadores e muda só quando o admin mexe (lista de premiações, acervo, banners),
// o lugar certo do cache é o KV: um `get` barato no lugar de várias leituras do
// Google, e o valor vale para todos os isolates até vencer.
//
// Regras desta peça:
//   - NUNCA lança: KV fora do ar, chave estragada ou JSON inválido = monta do
//     jeito antigo (planilha). Cache não pode virar causa de tela vazia.
//   - NUNCA guarda dado por jogador. Só valor público e igual para todos; é por
//     isso que a chave não tem id de ninguém (ver `docs/medicao-de-uso.md`:
//     nenhum conteúdo de usuário sai do seu lugar).
//   - Envelope com `v`: um valor gravado por uma versão anterior do código, com
//     outro formato, é ignorado em vez de servido torto.
//   - Guarda também no isolate (`shortCache`), então o segundo pedido do mesmo
//     isolate não gasta nem o `get` do KV.
import { cachedRead, invalidateCache } from "./shortCache";

interface KvLike {
  get(key: string): Promise<string | null>;
  put?(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete?(key: string): Promise<void>;
}

const FORMATO = 1;

/**
 * TTL padrão do cache compartilhado: 30 min.
 *
 * Por que não 10: o plano gratuito do Cloudflare dá **1.000 gravações de KV por
 * dia**. Cada chave é regravada quando o TTL vence e alguém pede a rota — com
 * 10 min são até 144 gravações por chave por dia, e sete chaves já encostariam
 * no limite (7 × 144 = 1.008). Com 30 min são 48 por chave (ver a conta em
 * `docs/superpowers/specs/2026-11-27-orcamento-d1-e-requisicoes.md`, seção da
 * fase D).
 *
 * Quem precisa de dado mais fresco não encurta o TTL: invalida a chave na ação
 * que mudou o dado (`invalidarNoKv`), que é imediato e não gasta gravação
 * nenhuma a mais.
 */
export const TTL_CACHE_COMPARTILHADO_S = 30 * 60;
/**
 * Acima disto o valor fica só no isolate. O KV aceita valor bem maior (25 MB),
 * então o limite não é técnico: é para um valor que cresce sem fim não virar
 * gravação gigante a cada 10 min. Quem passar disto precisa de espelho no D1
 * com consulta por linha, não de cache de valor pronto.
 */
export const LIMITE_BYTES = 2 * 1024 * 1024;

function kv(): KvLike | undefined {
  return (globalThis as Record<string, unknown>).__FLAGS_KV__ as KvLike | undefined;
}

/**
 * Devolve o valor da chave: do isolate, senão do KV, senão monta e grava.
 * `ttlSegundos` é o tempo de vida nos dois lugares (mínimo do KV: 60 s).
 */
export async function lerOuMontar<T>(
  chave: string,
  ttlSegundos: number,
  montar: () => Promise<T>,
): Promise<T> {
  const ttl = Math.max(60, Math.floor(ttlSegundos));
  // O cache de ISOLATE vale no máximo 1 min, mesmo quando o do KV vale 10.
  // Motivo: `invalidarNoKv` apaga o KV e o isolate de quem chamou, mas não
  // alcança os OUTROS isolates. Com 1 min, o conteúdo que alguém acabou de
  // publicar aparece para todo mundo em até 1 min, em vez de esperar o TTL
  // inteiro. O custo disso é um `get` do KV por minuto por isolate — que é o
  // que substitui várias leituras do Google.
  const ttlIsolate = Math.min(ttl, 60);
  return cachedRead(chave, ttlIsolate * 1000, async () => {
    const k = kv();
    if (k) {
      const cru = await k.get(chave).catch(() => null);
      if (cru) {
        try {
          const env = JSON.parse(cru) as { v?: number; dados?: T };
          if (env && env.v === FORMATO && env.dados !== undefined) return env.dados;
        } catch {
          // valor estragado no KV: segue e monta do jeito antigo
        }
      }
    }
    const valor = await montar();
    if (k?.put) {
      const corpo = JSON.stringify({ v: FORMATO, dados: valor });
      // Valor grande não vai para o KV: a gravação passa a custar mais do que a
      // leitura que ela evita, e o limite do plano gratuito é por volume. O
      // cache de isolate continua valendo, então o pedido repetido do mesmo
      // jogador segue barato.
      if (corpo.length <= LIMITE_BYTES) {
        await k.put(chave, corpo, { expirationTtl: ttl }).catch(() => {});
      }
    }
    return valor;
  });
}

/**
 * Lê a chave SE ela já estiver pronta (isolate ou KV) — nunca monta.
 *
 * POR QUE EXISTE (09/12): num caminho de pedido, montar um mapa compartilhado significa ler milhares de linhas do
 * Google ali, na frente da pessoa, só porque calhou de o cache estar frio. Pra dado que é ENFEITE (o selo "semanas
 * no chart"), o certo é usar se tiver e seguir sem se não tiver — quem enche o mapa são as telas que precisam dele
 * de verdade.
 */
export async function lerSeTiver<T>(chave: string): Promise<T | null> {
  const k = kv();
  if (!k) return null;
  const cru = await k.get(chave).catch(() => null);
  if (!cru) return null;
  try {
    const env = JSON.parse(cru) as { v?: number; dados?: T };
    return env && env.v === FORMATO && env.dados !== undefined ? env.dados : null;
  } catch {
    return null;
  }
}

/**
 * Esquece a chave nos dois lugares (isolate e KV). Para a ação do admin que
 * muda o dado: ele não pode esperar o TTL para ver o que acabou de editar.
 * Os OUTROS isolates ainda podem servir o valor antigo até o próprio TTL deles
 * vencer — por isso o TTL do isolate tem de ser curto perto do do KV quando
 * isso importar.
 */
export async function invalidarNoKv(chave: string): Promise<void> {
  invalidateCache(chave);
  const k = kv();
  if (k?.delete) await k.delete(chave).catch(() => {});
}

/**
 * Índice "aba da planilha -> chaves de cache que derivam dela".
 *
 * Por que uma tabela fixa aqui, e não um registro que cada controller
 * preenche: `invalidateReadCache` (googleSheetsService) roda em QUALQUER
 * isolate, inclusive num que nunca carregou o controller que registraria a
 * chave — um registro dinâmico perderia a invalidação justamente no isolate
 * que gravou. A tabela é estática, então vale sempre.
 *
 * Chave nova que derive de aba: entra aqui. Sem isso, ela só vence pelo TTL.
 */
const DERIVADOS_POR_ABA: Record<string, readonly string[]> = {
  "EDIÇÃO CHARTS": ["edicaoCharts:semanas-por-codigo"],
  "EDIÇÃO CHARTS ÁLBUMS": ["edicaoChartsAlbuns:faixas-por-codigo", "forum:semanas-albuns"],
  Comentarios: ["forum:comentarios-legado"],
  Comentarios_EmpirePlay: ["forum:comentarios-empireplay-legado"],
  Topicos_EmpirePlay: ["forum:topicos-empireplay-legado"],
};

/** As chaves que derivam desta aba (vazio se nenhuma). Exportado pro teste. */
export function derivadosDaAba(aba: string): readonly string[] {
  return DERIVADOS_POR_ABA[aba] ?? [];
}

/**
 * Esquece todo cache de valor pronto que deriva desta aba. Chamado de UM ponto
 * só: `invalidateReadCache` do googleSheetsService, por onde passa toda escrita
 * (updateValues, updateValuesBatch, appendRow, appendRows, clearValues) — assim
 * nenhum caminho de gravação precisa lembrar de invalidar nada.
 */
export async function invalidarDerivadosDaAba(aba: string): Promise<void> {
  const chaves = derivadosDaAba(aba);
  for (const chave of chaves) await invalidarNoKv(chave);
}
