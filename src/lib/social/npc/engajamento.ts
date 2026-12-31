// Lógica pura do engajamento de NPC (perfis inventados) e das curvas de tempo.
// Sem banco, sem UI. NPC nunca conta para seguidores/prestígio (ver plano).

export type ModoNpc = "nenhum" | "fa" | "fa_hater" | "trancado";

export interface ConfigNpc {
  /** Comentários automáticos (IA). */
  ligado: boolean;
  /** Curtidas automáticas em todo post de artista, qualquer que seja a opção de comentários. */
  curtidasLigado: boolean;
  /** Pontos [seguidores, taxa de curtidas (fração)], em ordem crescente de seguidores. */
  curvaTaxaCurtidas: [number, number][];
  /** Pontos [seguidores, comentários-alvo do post], em ordem crescente de seguidores (escala log). */
  curvaComentarios: [number, number][];
  chamadasDiaMax: number;
  postsPorRodada: number;
  probTreplica: number;
  modelo: string;
}

export const CONFIG_NPC_PADRAO: ConfigNpc = {
  ligado: false,
  curtidasLigado: false,
  curvaTaxaCurtidas: [
    [100, 0.12],
    [1_000, 0.08],
    [10_000, 0.05],
    [100_000, 0.03],
    [1_000_000, 0.015],
  ],
  // Revisão de 31/12: a conta antiga (curtidas ÷ 8..25, teto 100) saturava em ~100 mil seguidores e
  // quem decidia o número era a IA. Agora o porte manda: 152 mil ≈ 16, 13 mi ≈ 47, 95 mi ≈ 90.
  curvaComentarios: [
    [10_000, 8],
    [100_000, 15],
    [1_000_000, 25],
    [10_000_000, 45],
    [50_000_000, 70],
    [100_000_000, 90],
  ],
  chamadasDiaMax: 200,
  postsPorRodada: 5,
  probTreplica: 0.35,
  modelo: "gemini-flash-lite-latest",
};

const HORA_MS = 3_600_000;
const lg = (x: number) => Math.log10(Math.max(0, x) + 1);

/** Interpolação linear em log10(x+1), presa nas pontas, sem arredondar. */
function interpolarLog(x: number, pontos: [number, number][]): number {
  if (pontos.length === 0) return 0;
  const lx = lg(Number.isFinite(x) ? x : 0);
  const primeiro = pontos[0]!;
  const ultimo = pontos[pontos.length - 1]!;
  if (lx <= lg(primeiro[0])) return primeiro[1];
  if (lx >= lg(ultimo[0])) return ultimo[1];
  for (let i = 1; i < pontos.length; i++) {
    const [x0, y0] = pontos[i - 1]!;
    const [x1, y1] = pontos[i]!;
    const l0 = lg(x0);
    const l1 = lg(x1);
    if (lx <= l1) {
      const t = l1 === l0 ? 1 : (lx - l0) / (l1 - l0);
      return y0 + (y1 - y0) * t;
    }
  }
  return ultimo[1];
}

/** Taxa de curtidas (fração dos seguidores) a partir dos seguidores; curva vazia = 0. */
export function taxaDeCurtidas(seguidores: number, curva: [number, number][]): number {
  return Math.max(0, interpolarLog(seguidores, curva));
}

const fin = (n: number) => (Number.isFinite(n) ? n : 0);

/** Meta de curtidas e comentários de NPC de um post (spec §6): parte dos seguidores. */
export function metaEngajamento(a: {
  seguidores: number;
  taxa: number;
  impacto: number;
  sorte: number;
  razaoComentarios: number;
}): { comentarios: number; curtidas: number } {
  const seguidores = Math.max(0, fin(a.seguidores));
  const fator = 0.6 + fin(a.impacto) * 0.08;
  const bruto = Math.round(
    seguidores * Math.max(0, fin(a.taxa)) * fator * Math.max(0, fin(a.sorte)),
  );
  const curtidas = Math.max(0, Math.min(bruto, Math.floor(seguidores * 0.25)));
  const razao = fin(a.razaoComentarios) > 0 ? a.razaoComentarios : 10;
  const comentarios = Math.max(Math.min(3, curtidas), Math.min(100, Math.round(curtidas / razao)));
  return { comentarios, curtidas };
}

/** Lote máximo por chamada de IA: pedir 100 de uma vez voltava quebrado (revisão de 31/12). */
export const LOTE_COMENTARIOS = 25;

/**
 * Comentários-alvo de um post pelo porte do artista. `impacto` (0–10, nota da IA) move ±25%
 * (5 = neutro) e `sorte` (0,85–1,15) dá a variação entre posts do mesmo artista. Sem seguidores = 0;
 * com algum, nunca menos de 3.
 */
export function alvoComentarios(a: {
  seguidores: number;
  curva: [number, number][];
  impacto: number;
  sorte: number;
}): number {
  const seguidores = Math.max(0, fin(a.seguidores));
  if (seguidores <= 0) return 0;
  const base = Math.max(0, interpolarLog(seguidores, a.curva));
  const impacto = Math.min(10, Math.max(0, fin(a.impacto)));
  const sorte = Math.min(1.15, Math.max(0.85, fin(a.sorte) || 1));
  return Math.max(3, Math.round(base * (0.75 + impacto * 0.05) * sorte));
}

/** O maior alvo possível (impacto 10, sorte 1,15): até onde a primeira rodada pode pedir. */
export function tetoComentarios(seguidores: number, curva: [number, number][]): number {
  return alvoComentarios({ seguidores, curva, impacto: 10, sorte: 1.15 });
}

/** Sorte estável por post (0,85–1,15): o complemento recalcula o mesmo alvo da primeira rodada. */
export function sorteDoPost(postId: string): number {
  let h = 2166136261;
  for (let i = 0; i < postId.length; i++) h = Math.imul(h ^ postId.charCodeAt(i), 16777619);
  return 0.85 + ((h >>> 0) % 10_001) / 10_000 * 0.3;
}

/** Quantos comentários pedir à IA: o máximo plausível (impacto 10, sorte 1,3, 1 comentário a cada 8 curtidas). */
export function tetoPedido(seguidores: number, taxa: number): number {
  return metaEngajamento({ seguidores, taxa, impacto: 10, sorte: 1.3, razaoComentarios: 8 })
    .comentarios;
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

/**
 * As opções "Fãs" e "Fãs e haters" só valem quando há um artista alvo: o autor, se o perfil
 * é de artista; o artista marcado, se o perfil é de mídia (o servidor ignora NPC sem ele).
 */
export function opcaoNpcPermitida(a: { perfilDeMidia: boolean; artistaMarcado: string }): boolean {
  return !a.perfilDeMidia || (a.artistaMarcado ?? "").trim().length > 0;
}

const norm = (t: string) => t.trim().replace(/\s+/g, " ").toLowerCase();

/** Artista da lista que bate com o texto digitado (sem diferenciar maiúsculas/espaços); null se nenhum. */
export function artistaValido(digitado: string, validos: string[]): string | null {
  const n = norm(digitado);
  if (!n) return null;
  return validos.find((a) => norm(a) === n) ?? null;
}

/**
 * Campos NPC do payload do post. `trancado` vale mesmo com a chave de comentários desligada; fãs e haters
 * dependem dela e, no perfil de mídia, de um artista válido. O artista marcado segue em qualquer modo
 * (as curtidas dependem dele). Blackout e Story não têm NPC nem trava.
 */
export function camposNpcDoPost(a: {
  ligado: boolean;
  blackout: boolean;
  story: boolean;
  perfilDeMidia: boolean;
  modo: ModoNpc;
  artistaMarcado: string;
  artistasValidos: string[];
}): { npc_modo: ModoNpc; npc_artista?: string; npc_blackout?: true } {
  // O servidor não sabe o que é Blackout (só vê o pseudônimo): a marca vai no post.
  if (a.blackout) return { npc_modo: "nenhum", npc_blackout: true };
  if (a.story) return { npc_modo: "nenhum" };
  const pedeNpc = a.modo === "fa" || a.modo === "fa_hater";
  const modo: ModoNpc = pedeNpc && !a.ligado ? "nenhum" : a.modo;
  if (!a.perfilDeMidia) return { npc_modo: modo };
  const artista = artistaValido(a.artistaMarcado, a.artistasValidos);
  if (artista) return { npc_modo: modo, npc_artista: artista };
  return { npc_modo: pedeNpc ? "nenhum" : modo };
}
