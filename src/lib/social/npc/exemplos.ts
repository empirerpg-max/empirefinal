// Comentários de referência para a IA: tom e tamanho de como gente de verdade comenta em post de
// artista (tirados do jeito dos comentários reais do Instagram que o dono mandou, sem nomes).
// Vão para o prompt só como referência; a instrução proíbe copiar.

export const EXEMPLOS_COMENTARIO: Record<string, string[]> = {
  emoji: ["😍😍😍", "🔥🔥🔥🔥🔥🔥", "💗✨", "👏👏👏👏", "😍😍", "❤️"],
  curto: [
    "Maravilhosa 😍",
    "MARAVILHOSA DIVA",
    "QUE ORGULHO!!",
    "Wow wow wow",
    "Iconic ✨✨✨",
    "To pronta 🎀",
    "Glowinggg 😍",
    "Parabéns nenê",
    "Afff que perfeitaaa 😍😍",
    "QUE VIBE! 💗💗💗",
    "period",
    "é a maioral",
    "Lindo demais 💗",
    "Foi lindo 💚💚💚",
    "incrível! 💚",
    "Maioral 💚",
    "tao lidinhoooooo",
    "chique! 💗",
    "muito chique",
    "te amo",
    "How chique 💗",
    "AMO",
  ],
  frase: [
    "ai que orgulho! vc merece todo o sucesso do mundo 💗",
    "TENHO TANTO ORGULHO DE VOCÊ 😭💗",
    "Ta com cara de gringa com esse cabelo 😍",
    "Eu assistiria ela fazendo qualquer coisa o dia todo 💗",
    "O tipo de amizade que eu quero ter, uma ilumina a outra ✨",
    "ROUBOU TODO O CARISMA DO MUNDOOO",
  ],
  reage: [
    "Sempre muito especial 💚",
    "o mais bem vestido de todos",
    "Nos vemos em Brasília 😍",
    "obrigada por voltar aqui, foi o melhor show da minha vida",
  ],
  pedido: [
    "Lança logo esse álbum 😭🎤",
    "Can't wait for new music 💗💗💗",
    "solta um single pra comemorar, por favor",
    "cadê a música nova que você prometeu??",
  ],
  zoeira: [
    "*esperando ansiosamente o post emocionado sobre a parceria*",
    "Deve ser muito bom ter dinheiro quando é nova, pra poder viver kkk",
    "ela voltar com o ex 😳😍",
    "essa dupla de milhões 😍😍",
  ],
  critica: [
    "bonito mas cadê a música mesmo",
    "mais um post e nada de lançamento",
    "achei a outra era melhor, sinceramente",
  ],
};

/** n exemplos variados (pelo menos um de cada tipo quando cabe), sem repetir. */
export function escolherExemplos(rnd: () => number, n = 8): string[] {
  const tipos = Object.keys(EXEMPLOS_COMENTARIO);
  const usados = new Set<string>();
  const saida: string[] = [];
  for (let i = 0; saida.length < n && i < n * 6; i++) {
    const lista = EXEMPLOS_COMENTARIO[tipos[i % tipos.length]!]!;
    const ex = lista[Math.floor(rnd() * lista.length)]!;
    if (usados.has(ex)) continue;
    usados.add(ex);
    saida.push(ex);
  }
  return saida;
}

/** Comentário de jogador como referência: sem @, uma linha, curto; descarta vazio e link. */
export function limparReferencia(t: string, max = 120): string {
  const s = String(t ?? "")
    .replace(/@\S+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!s || /https?:\/\//i.test(s)) return "";
  return s.slice(0, max);
}
