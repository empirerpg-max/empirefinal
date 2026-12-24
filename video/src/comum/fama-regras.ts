// As regras da Fama em vídeo, separadas do componente para poderem ser
// provadas sem renderizar nada.
//
// Os números vêm do pacote do mascote, medidos — não do design do mascote, que
// descreve o rig, nem de estimativa. Ver a seção 6.5 do direcionamento.

export type Acao = "dormir" | "susto" | "sorrir" | "piscar" | "esticar" | "esticar-e-partir";

/** Quantos quadros cada sequência tem. */
export const QUADROS: Record<Acao, number> = {
  dormir: 72,
  susto: 51,
  sorrir: 48,
  piscar: 39,
  esticar: 210,
  "esticar-e-partir": 210,
};

/**
 * Até que altura de tela cada sequência aguenta sem ampliar.
 *
 * As ações foram renderizadas em 514×857 com o símbolo ocupando 752 px. As de
 * líquido foram em 540×960, mas ali o símbolo tem só 251 px em repouso, porque
 * o quadro reserva o espaço para onde ele vai se esticar. Pedir mais que isso
 * de uma sequência de líquido borra.
 */
export const ALTURA_MAXIMA: Record<Acao, number> = {
  dormir: 752,
  susto: 752,
  sorrir: 752,
  piscar: 752,
  esticar: 251,
  "esticar-e-partir": 251,
};

/** Recusa o que estragaria a peça em silêncio. Lança com o motivo. */
export function validarFama(acao: Acao, de: number, ate: number, altura: number): void {
  const total = QUADROS[acao];
  if (total === undefined) throw new Error(`ação desconhecida: ${acao}`);
  if (de < 0 || ate < de) throw new Error(`faixa inválida em ${acao}: de ${de} até ${ate}`);
  if (ate >= total) {
    throw new Error(
      `${acao} tem ${total} quadros (0 a ${total - 1}); pedir até ${ate} congelaria no último, ` +
        `que na tela parece travamento`,
    );
  }
  const max = ALTURA_MAXIMA[acao];
  if (altura > max) {
    throw new Error(
      `${acao} aguenta ${max} px de altura; ${altura} px ampliaria a sequência e borraria`,
    );
  }
}
