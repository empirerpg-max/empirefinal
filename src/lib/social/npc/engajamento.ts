// Lógica pura do engajamento de NPC (perfis inventados) e das curvas de tempo.
// Sem banco, sem UI. NPC nunca conta para seguidores/prestígio (ver plano).

export type ModoNpc = "nenhum" | "fa" | "fa_hater";

export interface ConfigNpc {
  ligado: boolean;
  /** Pontos [seguidores, base 0..100], em ordem crescente de seguidores. */
  curvaSeguidores: [number, number][];
  chamadasDiaMax: number;
  postsPorRodada: number;
  probTreplica: number;
  modelo: string;
}

export const CONFIG_NPC_PADRAO: ConfigNpc = {
  ligado: false,
  curvaSeguidores: [
    [0, 5],
    [1_000, 15],
    [10_000, 35],
    [100_000, 60],
    [1_000_000, 90],
  ],
  chamadasDiaMax: 200,
  postsPorRodada: 5,
  probTreplica: 0.35,
  modelo: "gemini-flash-lite-latest",
};

const HORA_MS = 3_600_000;
const lg = (x: number) => Math.log10(Math.max(0, x) + 1);

/** Interpolação linear em log10(x+1), com clamp nas pontas, resultado inteiro. */
function interpolarLog(x: number, pontos: [number, number][]): number {
  if (pontos.length === 0) return 0;
  const lx = lg(Number.isFinite(x) ? x : 0);
  const primeiro = pontos[0]!;
  const ultimo = pontos[pontos.length - 1]!;
  if (lx <= lg(primeiro[0])) return Math.round(primeiro[1]);
  if (lx >= lg(ultimo[0])) return Math.round(ultimo[1]);
  for (let i = 1; i < pontos.length; i++) {
    const [x0, y0] = pontos[i - 1]!;
    const [x1, y1] = pontos[i]!;
    const l0 = lg(x0);
    const l1 = lg(x1);
    if (lx <= l1) {
      const t = l1 === l0 ? 1 : (lx - l0) / (l1 - l0);
      return Math.round(y0 + (y1 - y0) * t);
    }
  }
  return Math.round(ultimo[1]);
}

/** Base de engajamento (0 a 100) a partir dos seguidores. */
export function baseDeSeguidores(seguidores: number, curva: [number, number][]): number {
  return Math.max(0, Math.min(100, interpolarLog(seguidores, curva)));
}

/** Meta de comentários (3..100) e curtidas de NPC de um post (spec §6). */
export function metaEngajamento(a: {
  base: number;
  impacto: number;
  sorte: number;
  sorteLikes: number;
}): { comentarios: number; curtidas: number } {
  const fator = 0.4 + a.impacto * 0.12;
  const bruto = Math.round(a.base * fator * a.sorte);
  const comentarios = Math.max(3, Math.min(100, bruto));
  const curtidas = Math.round(comentarios * a.sorteLikes * (a.impacto >= 7 ? 1.5 : 1));
  return { comentarios, curtidas };
}

/** Quantos comentários pedir à IA (um pouco acima da base, já que parte se perde). */
export function tetoPedido(base: number): number {
  return Math.min(100, Math.round(base * 1.3) + 10);
}

// Marcos [horas, fração acumulada]: 40% em 2 h, 70% em 6 h, 90% em 14 h, 100% em 24 h.
const MARCOS_CURTIDAS: [number, number][] = [
  [0, 0],
  [2, 0.4],
  [6, 0.7],
  [14, 0.9],
  [24, 1],
];

/** Fração (0..1) das curtidas de NPC já visível; contínua e não decrescente. */
export function fracaoCurtidas(msDesdeGeracao: number): number {
  if (!(msDesdeGeracao > 0)) return 0;
  const h = msDesdeGeracao / HORA_MS;
  if (h >= 24) return 1;
  for (let i = 1; i < MARCOS_CURTIDAS.length; i++) {
    const [h0, f0] = MARCOS_CURTIDAS[i - 1]!;
    const [h1, f1] = MARCOS_CURTIDAS[i]!;
    if (h <= h1) return f0 + ((f1 - f0) * (h - h0)) / (h1 - h0);
  }
  return 1;
}

/** Curtidas de NPC visíveis agora; nunca negativas nem acima do total. */
export function curtidasNpcVisiveis(total: number, geradoEmMs: number, agoraMs: number): number {
  const t = Math.max(0, Math.round(total) || 0);
  const v = Math.round(t * fracaoCurtidas(agoraMs - geradoEmMs));
  return Math.max(0, Math.min(t, v));
}
