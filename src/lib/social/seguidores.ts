// Parte pura dos seguidores calculados do Empire Social (fase 4, Task 6; spec 5.6.6): sem acesso a banco,
// para o servidor (`backend/src/services/socialSeguidores.ts`) e a tela do admin (prévia dos pesos)
// usarem exatamente a mesma conta.

export const PESOS_PADRAO = { P: 120, C: 15, M: 40, R: 60 } as const;

export interface Pesos {
  P: number;
  C: number;
  M: number;
  R: number;
}

export interface Contadores {
  posts: number;
  curtidas: number;
  comentarios: number;
  reposts: number;
}

/** Seguidores = P·posts + C·curtidas + M·comentários + R·reposts. */
export function seguidoresDoPerfil(c: Contadores, p: Pesos): number {
  return Math.round(p.P * c.posts + p.C * c.curtidas + p.M * c.comentarios + p.R * c.reposts);
}

/** "9.999" até 9.999; "12,4 mil" a partir de 10 mil; "1,2 mi" a partir de 1 milhão. Uma casa, sem zero à toa. */
export function formatarSeguidores(n: number): string {
  const v = Math.max(0, Math.floor(Number.isFinite(n) ? n : 0));
  const casas = (x: number): string => {
    const t = Math.floor(x * 10) / 10;
    return Number.isInteger(t) ? String(t) : String(t).replace(".", ",");
  };
  if (v >= 1_000_000) return `${casas(v / 1_000_000)} mi`;
  if (v >= 10_000) return `${casas(v / 1000)} mil`;
  return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Seguindo = o número digitado + quantos aquele perfil segue de verdade (`social_segue`). */
export function seguindoDoPerfil(digitado: number, reais: number): number {
  return Math.max(0, Math.floor(digitado || 0)) + Math.max(0, Math.floor(reais || 0));
}
