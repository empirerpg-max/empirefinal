// "Essa linha é mesmo da música que a tela mostrou?" — trava única de quem grava por NÚMERO de linha.
//
// Caso "Troublemaker" (22/12/2026): a edição de "Amanda Brokne - Troublemaker" (Musicas, linha 828) foi gravada
// na linha de cima, a de "Cowboy Fresh - Pero Tú". O título e a letra do Cowboy sumiram, e os charts passaram a
// creditar a música da Amanda a ele. O número da linha vem da lista que a tela carregou; se a lista está velha ou
// foi lida deslocada, ele aponta para outra música — e nada conferia.
//
// Regra: antes de QUALQUER gravação (e de subir arquivo), comparar o que a tela mostrou com o que está na linha.
// Falha FECHADA: não leu a linha, ou a tela não disse qual é a música = não grava.
import { normalizeComparison, normalizeText } from "./googleSheetsService";

export type IdentidadeMostrada = { titulo?: unknown; codigoUnico?: unknown; topicId?: unknown };
export type IdentidadeGravada = { titulo?: string; codigoUnico?: string; topicId?: string };

const semArtista = (t: string) => t.replace(/^.+?\s[-–—]\s/, "");

/** Mesmo título, com ou sem o "Artista - " de UM dos lados. "A - X" e "B - X" são músicas diferentes. */
export function mesmoTitulo(a: string, b: string): boolean {
  const [x, y] = [normalizeText(a), normalizeText(b)];
  const igual = (p: string, q: string) =>
    !!normalizeComparison(p) && normalizeComparison(p) === normalizeComparison(q);
  return igual(x, y) || igual(semArtista(x), y) || igual(x, semArtista(y));
}

/** `null` = é a linha certa. Senão, o texto do erro para o jogador. `gravada` indefinida = não deu para ler. */
export function erroDeLinha(
  mostrada: IdentidadeMostrada,
  gravada: IdentidadeGravada | undefined,
): string | null {
  if (!gravada)
    return "Não consegui conferir esse lançamento agora. Nada foi alterado: tente de novo em alguns segundos.";
  const mudou =
    "Esse lançamento mudou desde que a lista foi aberta. Nada foi alterado: feche e abra de novo para editar.";
  let provas = 0;
  for (const k of ["codigoUnico", "topicId"] as const) {
    const m = normalizeComparison(String(mostrada[k] ?? ""));
    if (!m) continue;
    if (m !== normalizeComparison(gravada[k])) return mudou;
    provas++;
  }
  const titulo = String(mostrada.titulo ?? "").trim();
  if (titulo) {
    if (!mesmoTitulo(titulo, gravada.titulo ?? "")) return mudou;
    provas++;
  }
  return provas
    ? null
    : "Seu app está desatualizado e não disse qual é o lançamento. Nada foi alterado: feche e abra o app de novo.";
}

/** Identidade de uma linha inteira (de A em diante) de cada aba. */
export const identidadeDaMusica = (l: string[] | undefined): IdentidadeGravada | undefined =>
  l?.length ? { titulo: l[7] || l[1], codigoUnico: l[25], topicId: l[1] } : undefined;
export const identidadeDoAlbum = (l: string[] | undefined): IdentidadeGravada | undefined =>
  l?.length ? { titulo: l[6], codigoUnico: l[11], topicId: l[1] } : undefined;
export const identidadeDoClipe = (l: string[] | undefined): IdentidadeGravada | undefined =>
  l?.length ? { titulo: l[1] || l[0], topicId: l[5] } : undefined;

export const respostaLinhaErrada = (erro: string): Response =>
  new Response(JSON.stringify({ success: false, error: erro }), {
    status: 409,
    headers: { "Content-Type": "application/json" },
  });
