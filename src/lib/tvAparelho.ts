// "A sala está num celular?" — um lugar só, porque três coisas dependem
// disso: o buffer do vídeo, o teto de qualidade e quantas mensagens o chat
// segura vivas.
//
// Por que existe: a medição de 30/12/2026
// (`scripts/navegador/tv-estresse.mjs`, perfil celular) mostrou a sala
// estacionando perto de 500 MB de memória do processo — faixa em que o
// sistema mata a aba num aparelho com pouca memória livre. É isso que o dono
// via como "do nada tudo fica cinza ou até mesmo preto, o app atualiza e a
// pessoa fica sem poder mexer por alguns segundos". No computador os mesmos
// 500 MB não incomodam ninguém, e por isso lá a sala sempre funcionou bem.

/** Acima disto, só conta como celular se o ponteiro for de toque (tablet). */
const LARGURA_CELULAR = 820;

/**
 * Celular ou tablet: tela estreita, OU ponteiro de toque. Sem `window`
 * (servidor) ou sem `matchMedia` (navegador antigo), devolve false — o
 * computador é o padrão seguro, porque lá o teto de memória não machuca.
 */
export function ehCelular(): boolean {
  const w = (globalThis as { window?: { innerWidth?: number; matchMedia?: (q: string) => { matches: boolean } } }).window;
  if (!w) return false;
  if (typeof w.innerWidth === "number" && w.innerWidth <= LARGURA_CELULAR) return true;
  try {
    return !!w.matchMedia?.("(pointer: coarse)").matches;
  } catch {
    return false;
  }
}
