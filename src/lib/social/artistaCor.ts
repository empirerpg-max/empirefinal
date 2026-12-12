// Cor do artista no Social do Beta (fase 4b): o anel do avatar na pílula de identidade e o gradiente dos tiles da grade
// alta. Sai do NOME (sempre a mesma, em qualquer aparelho) e aponta para os tokens `--artista-N-a/b` de `src/styles.css`
// (as 10 duplas do protótipo): nenhuma cor crua aqui, para o tema claro poder trocar os valores sem tocar no código.

export const TOTAL_CORES_ARTISTA = 10;

/** 0..9, estável por nome (sem diferenciar caixa nem espaços nas pontas). FNV-1a de 32 bits + mistura final. */
export function indiceDoArtista(nome: string): number {
  const chave = (nome ?? "").trim().toLowerCase();
  let h = 0x811c9dc5;
  for (let i = 0; i < chave.length; i++) {
    h ^= chave.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  // Mistura final (do murmur3): sem ela, o resto da divisão por 10 agrupa nomes parecidos na mesma cor.
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) % TOTAL_CORES_ARTISTA;
}

/** Cor do anel (a ponta clara da dupla). */
export const anelDoArtista = (nome: string): string => `var(--artista-${indiceDoArtista(nome)}-a)`;

/** Gradiente do tile (a dupla inteira). */
export const gradienteDoArtista = (nome: string, angulo = 160): string => {
  const i = indiceDoArtista(nome);
  return `linear-gradient(${angulo}deg, var(--artista-${i}-a), var(--artista-${i}-b))`;
};
