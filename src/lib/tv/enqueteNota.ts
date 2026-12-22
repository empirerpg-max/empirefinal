// Enquete "Nota" do chat da Empire TV (spec 6.19.4, fase 1d.2): a 3ª opção ao
// lado de Escolha única e Múltipla escolha. As opções são as notas (em texto),
// o voto é uma nota só (como na escolha única) e o resultado é a média.
// Usado pelo servidor (validação, planilha) e pelas duas versões do app (cartão,
// aviso de encerramento), por isso fica aqui, sem nada de React nem do Worker.

export type TipoEnquete = "unica" | "multipla" | "nota";

/** Padrão da folha "Nova enquete" e do servidor: 7 a 10, como a Nota da planilha. */
export const NOTA_MIN_PADRAO = 7;
export const NOTA_MAX_PADRAO = 10;
/** Limites de qualquer Nota: inteiros de 0 a 10 (no máximo 11 opções). */
export const NOTA_LIMITE_MIN = 0;
export const NOTA_LIMITE_MAX = 10;

export const ERRO_NOTA = "A Nota vai de 0 a 10, com o mínimo menor que o máximo.";

/** As notas de `min` a `max` em texto. Lança erro fora dos limites (inteiros, 0 ≤ min < max ≤ 10). */
export function opcoesDaNota(min: number, max: number): string[] {
  const ok =
    typeof min === "number" &&
    typeof max === "number" &&
    Number.isInteger(min) &&
    Number.isInteger(max) &&
    min >= NOTA_LIMITE_MIN &&
    max <= NOTA_LIMITE_MAX &&
    min < max;
  if (!ok) throw new Error(ERRO_NOTA);
  const out: string[] = [];
  for (let v = min; v <= max; v++) out.push(String(v));
  return out;
}

/** Média das notas votadas, com 1 casa decimal; `null` sem votos. */
export function mediaDaNota(opcoes: string[], contagem: number[]): number | null {
  let soma = 0;
  let votos = 0;
  opcoes.forEach((op, i) => {
    const c = contagem[i] ?? 0;
    const v = Number(op);
    if (!Number.isFinite(v) || !(c > 0)) return;
    soma += v * c;
    votos += c;
  });
  if (votos === 0) return null;
  return Math.round((soma / votos) * 10) / 10;
}

/** "8,5" (pt-BR, sempre 1 casa). */
export function formatarMedia(media: number): string {
  return media.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/**
 * Texto do resultado de uma enquete encerrada, para o aviso "🏁 Enquete
 * encerrada: {texto} · Ver resultado": Nota → "média 8,5"; única/múltipla →
 * a opção vencedora ou "empate"; sem votos → "sem votos".
 */
export function textoVencedorEnquete(e: {
  tipo: TipoEnquete;
  opcoes: string[];
  contagem: number[] | null;
  vencedores: number[];
}): string {
  if (e.tipo === "nota") {
    const media = e.contagem ? mediaDaNota(e.opcoes, e.contagem) : null;
    return media == null ? "sem votos" : `média ${formatarMedia(media)}`;
  }
  if (e.vencedores.length === 1) return e.opcoes[e.vencedores[0]] ?? "";
  if (e.vencedores.length > 1) return "empate";
  return "sem votos";
}
