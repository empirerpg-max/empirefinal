/** Iniciais do nome ("Nova Valente" → "NV"; uma palavra → 2 primeiras letras). */
export function iniciaisDe(nome: string): string {
  const partes = nome
    .trim()
    .replace(/^@/, "")
    .split(/[\s._-]+/)
    .filter(Boolean);
  if (!partes.length) return "";
  const a = partes.length > 1 ? partes[0][0] + partes[partes.length - 1][0] : partes[0].slice(0, 2);
  return a.toLocaleUpperCase("pt-BR");
}
