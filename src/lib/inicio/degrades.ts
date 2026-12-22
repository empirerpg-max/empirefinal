// Degradês das capas de exemplo do protótipo (`G`): capa de reserva quando o
// item não tem imagem (ou ela não carrega).
const DEGRADES: readonly (readonly [string, string])[] = [
  ["#7c3aed", "#22d3ee"],
  ["#f43f5e", "#7c2d12"],
  ["#0ea5e9", "#1e1b4b"],
  ["#f59e0b", "#be123c"],
  ["#10b981", "#064e3b"],
  ["#ec4899", "#4c1d95"],
  ["#64748b", "#0f172a"],
  ["#eab308", "#166534"],
  ["#a855f7", "#f97316"],
  ["#14b8a6", "#1e3a8a"],
];

/** Par de cores fixo por texto (o mesmo item sempre com as mesmas cores). */
export function coresDe(chave: string): readonly [string, string] {
  let h = 0;
  for (const c of chave) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return DEGRADES[h % DEGRADES.length];
}

/** Degradê fixo por texto (o mesmo item sempre com a mesma cor). */
export function degradeDe(chave: string, angulo = 140): string {
  const [a, b] = coresDe(chave);
  return `linear-gradient(${angulo}deg,${a},${b})`;
}

