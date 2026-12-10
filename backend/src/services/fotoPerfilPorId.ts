// Foto de perfil por id de jogador (fase D, Task 3 — parte do achado A2).
//
// O problema: `carregarTodosComentariosProcessados` lia a aba `Usuários`
// INTEIRA a cada tópico aberto — e só para pegar a foto de quem comentou. Uma
// das 4 leituras de aba inteira que o tópico do Fórum custava.
//
// Por que CACHE e não espelho no D1: a aba `Usuários` não tem espelho, e a foto
// é o campo menos crítico da resposta — uma foto meia hora velha é invisível
// para o jogador, ao contrário de um comentário que falta. Então o mapa inteiro
// (id -> foto) fica em cache COMPARTILHADO (KV, 30 min — antes era 10 min por
// isolate, e como o isolate do Worker é trocado o tempo todo quase toda tela
// com comentário pagava a leitura da aba inteira de novo), e quem troca a
// própria foto invalida o mapa na hora (`invalidarFotos`), para não ver a
// antiga na própria ação (Global Constraint 5 do plano).
//
// O mapa é pequeno: dois campos por jogador.
import { googleSheetsService, normalizeHeader, normalizeText } from "./googleSheetsService";
import { invalidarNoKv, lerOuMontar, lerSeTiver, TTL_CACHE_COMPARTILHADO_S } from "./cacheKv";

export const CHAVE_CACHE_FOTOS = "forum:fotos-por-jogador";

/** Monta o mapa id -> foto a partir das linhas da aba `Usuários`. */
export function mapaDeFotos(linhas: string[][]): Map<string, string> {
  const cabecalho = linhas[0] || [];
  const idCol = cabecalho.findIndex((h) => normalizeHeader(h) === "id");
  const fotoCol = cabecalho.findIndex((h) => normalizeHeader(h) === "foto_do_perfil");
  const mapa = new Map<string, string>();
  if (idCol === -1 || fotoCol === -1) return mapa;
  for (const r of linhas.slice(1)) {
    const id = normalizeText(r[idCol]);
    const foto = normalizeText(r[fotoCol]);
    if (id && foto) mapa.set(id, foto);
  }
  return mapa;
}

/**
 * Mapa id -> foto, do cache compartilhado (KV, 30 min). Nunca lança: sem a aba, o
 * mapa vem vazio e o comentário aparece sem foto (como já acontecia quando a
 * leitura da aba falhava).
 */
export async function fotosPorJogadorId(): Promise<Map<string, string>> {
  try {
    const pronto = await lerOuMontar(CHAVE_CACHE_FOTOS, TTL_CACHE_COMPARTILHADO_S, async () => {
      const mapa = mapaDeFotos(
        await googleSheetsService.usuarios.readValues("Usuários").catch(() => []),
      );
      // O KV guarda JSON: Map viraria "{}". Vai como objeto e volta como Map.
      return Object.fromEntries(mapa) as Record<string, string>;
    });
    return new Map(Object.entries(pronto));
  } catch {
    return new Map();
  }
}

/**
 * O mesmo mapa, SÓ se já estiver pronto no cache — nunca monta.
 *
 * Pra quem está no caminho de um pedido (abrir um tópico do Fórum): montar o mapa significa ler a aba `Usuários`
 * inteira ali, na frente da pessoa. A foto ao lado do comentário é enfeite; a lista de comentários não é. Frio, os
 * comentários aparecem sem foto nessa primeira vez — quem enche o mapa são as telas que vivem dele.
 */
export async function fotosSeMapaQuente(): Promise<Map<string, string>> {
  const pronto = await lerSeTiver<Record<string, string>>(CHAVE_CACHE_FOTOS).catch(() => null);
  return pronto ? new Map(Object.entries(pronto)) : new Map();
}

/**
 * Chamado quando alguém troca a foto do perfil: o mapa é remontado na próxima
 * leitura, nos dois lugares (isolate e KV).
 *
 * NÃO entra no índice DERIVADOS_POR_ABA de `cacheKv.ts` de propósito: a aba
 * `Usuários` é escrita o tempo todo por motivo que não tem nada a ver com foto
 * (sessão, prestígio, nome), e cada invalidação é uma operação de escrita no
 * KV — ligar o índice aqui gastaria o teto de 1.000/dia do plano gratuito sem
 * necessidade. Só a troca de foto invalida.
 */
export async function invalidarFotos(): Promise<void> {
  await invalidarNoKv(CHAVE_CACHE_FOTOS);
}
