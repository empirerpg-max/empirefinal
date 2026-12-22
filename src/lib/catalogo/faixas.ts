/** "1 faixa", "2 faixas", "0 faixas". */
export function faixas(n: number): string {
  return `${n} ${n === 1 ? "faixa" : "faixas"}`;
}
