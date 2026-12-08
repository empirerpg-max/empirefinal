// Foto de perfil por id de jogador (fase D, Task 3 — parte do achado A2).
//
// O problema: `carregarTodosComentariosProcessados` lia a aba `Usuários`
// INTEIRA a cada tópico aberto — e só para pegar a foto de quem comentou. Uma
// das 4 leituras de aba inteira que o tópico do Fórum custava.
//
// Por que CACHE e não espelho no D1: a aba `Usuários` não tem espelho, e a foto
// é o campo menos crítico da resposta — uma foto 10 minutos velha é invisível
// para o jogador, ao contrário de um comentário que falta. Então o mapa inteiro
// (id -> foto) fica em cache por isolate, e quem troca a própria foto invalida
// o mapa na hora (`invalidarFotos`), para não ver a antiga na própria ação
// (Global Constraint 5 do plano: ação do jogador invalida o cache dela).
//
// O mapa é pequeno: dois campos por jogador.
import { googleSheetsService, normalizeHeader, normalizeText } from "./googleSheetsService";
import { cachedRead, invalidateCache } from "./shortCache";

const CHAVE = "forum:fotos-por-jogador";
const TTL_MS = 10 * 60_000;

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
 * Mapa id -> foto, com cache de 10 min por isolate. Nunca lança: sem a aba, o
 * mapa vem vazio e o comentário aparece sem foto (como já acontecia quando a
 * leitura da aba falhava).
 */
export async function fotosPorJogadorId(): Promise<Map<string, string>> {
  try {
    return await cachedRead(CHAVE, TTL_MS, async () =>
      mapaDeFotos(await googleSheetsService.usuarios.readValues("Usuários").catch(() => [])),
    );
  } catch {
    return new Map();
  }
}

/** Chamado quando alguém troca a foto do perfil: o mapa é remontado na próxima leitura. */
export function invalidarFotos(): void {
  invalidateCache(CHAVE);
}
