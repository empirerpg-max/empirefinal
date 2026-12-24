// O ÚNICO arquivo que se mexe para pôr um clipe na premiação.
//
//   "categoria|recorte|posição": { nome, id, de }
//
// `id` é o do link do clipe no Drive (o mesmo da coluna de link do catálogo) e
// `de` é o segundo em que o trecho começa. Depois: bun scripts/cortar-clipes.ts
export interface Clipe {
  nome: string;
  id: string;
  /** Segundo do clipe em que o trecho começa. */
  de: number;
}

export const CLIPES: Record<string, Clipe> = {
  "Música do Ano|Geral|5": { nome: "angela-hot-girls-can-cry", id: "1trp3RXPH2Qd9UlQlI4X-MnPn5gkY4s7V", de: 100 },
  "Música do Ano|Geral|4": { nome: "eva-hot-lens-70mm", id: "1SyXoi2goLx2rmATq3BpcvX_V0BatIjTf", de: 101 },
  "Música do Ano|Geral|3": { nome: "paul-carter-lions-den", id: "1wRHHQiDfd751cdpTdEjNnplQ7UFnELPm", de: 20 },
  "Música do Ano|Geral|2": { nome: "raven-relic", id: "1ptPFDaWJJuJyBcX9GXAxTEW5R8I3eaMB", de: 85 },
  "Música do Ano|Geral|1": { nome: "ted-prize-of-the-year", id: "1mStsoMnxdX720UU_rP3XrHmvGm8tz0-w", de: 82 },
};
