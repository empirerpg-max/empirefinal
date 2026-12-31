type Campo = string | number | null | undefined;

const limpo = (v: Campo) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u200b-\u200d\ufeff]/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .toLowerCase();
/** Só palavras, com um espaço antes de cada uma: " eva hollywouldn t". */
const emPalavras = (s: string) => ` ${s.replace(/[^\p{L}\p{N}$]+/gu, " ").trim()}`;

/**
 * A regra de busca do app inteiro. Acha quando o que foi digitado está em um dos
 * campos, ou quando cada palavra digitada começa alguma palavra deles: por isso
 * "eva adrenaline" encontra o título "Adrenaline Rush" do artista "EVA".
 */
export function buscador(q: string): (...campos: Campo[]) => boolean {
  const frase = limpo(q).trim();
  const palavras = emPalavras(frase).split(" ").filter(Boolean);
  return (...campos) => {
    if (!frase) return true;
    const textos = campos.map(limpo);
    if (textos.some((t) => t.includes(frase))) return true;
    if (!palavras.length) return false;
    const tudo = textos.map(emPalavras).join("");
    return palavras.every((p) => tudo.includes(` ${p}`));
  };
}
