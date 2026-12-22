// Hora do servidor: guarda a diferença entre o cabeçalho `Date` das respostas
// de /api/ e o relógio do aparelho (que pode estar errado) só na memória.
//
// Uma resposta servida do cache HTTP do navegador traz o `Date` de quando foi
// guardada (horas ou dias atrás). Duas regras evitam que ela puxe o relógio
// pra trás: (1) resposta com `max-age` positivo pode ter vindo do cache, então
// é ignorada; (2) um `Date` mais de 60 s mais velho que o último aceito é
// ignorado (cobre cache heurístico sem `max-age`). Comparar com o último `Date`
// do servidor, e não com a hora estimada, deixa o registro seguir valendo se o
// relógio do aparelho mudar.
const FOLGA_DATE_VELHO_MS = 60_000;

let diferencaMs = 0;
let ultimoServidorMs: number | null = null;

export function maxAgePositivo(cacheControl: string | null | undefined): boolean {
  if (!cacheControl) return false;
  const m = /(?:^|[,\s])max-age\s*=\s*"?(\d+)/i.exec(cacheControl);
  return !!m && Number(m[1]) > 0;
}

export function registrarDataServidor(
  cabecalhoDate: string | null,
  agoraLocalMs: number,
  cacheControl: string | null = null,
): void {
  if (!cabecalhoDate) return;
  if (maxAgePositivo(cacheControl)) return;
  const servidor = Date.parse(cabecalhoDate);
  if (!Number.isFinite(servidor)) return;
  if (ultimoServidorMs !== null && servidor < ultimoServidorMs - FOLGA_DATE_VELHO_MS) return;
  ultimoServidorMs = ultimoServidorMs === null ? servidor : Math.max(ultimoServidorMs, servidor);
  diferencaMs = servidor - agoraLocalMs;
}

export function agoraServidor(agoraLocalMs: number = Date.now()): number {
  return agoraLocalMs + diferencaMs;
}

export function zerarRelogio(): void {
  diferencaMs = 0;
  ultimoServidorMs = null;
}
