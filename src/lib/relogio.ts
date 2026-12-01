// Hora do servidor: guarda a diferença entre o cabeçalho `Date` das respostas
// de /api/ e o relógio do aparelho (que pode estar errado) só na memória.
let diferencaMs = 0;

export function registrarDataServidor(cabecalhoDate: string | null, agoraLocalMs: number): void {
  if (!cabecalhoDate) return;
  const servidor = Date.parse(cabecalhoDate);
  if (!Number.isFinite(servidor)) return;
  diferencaMs = servidor - agoraLocalMs;
}

export function agoraServidor(agoraLocalMs: number = Date.now()): number {
  return agoraLocalMs + diferencaMs;
}

export function zerarRelogio(): void {
  diferencaMs = 0;
}
