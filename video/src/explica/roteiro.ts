// O roteiro do vídeo vertical que explica o Wrapped: quando cada cena começa e
// quando cada coisa acontece dentro dela. A imagem e os efeitos sonoros
// (scripts/explica-trilha.sh) leem daqui, então o som nunca sai do lugar.
//
// O molde é o do vídeo de lançamento do Social (docs/sessoes/2026-12-22-roteiro-video.md).
import { PODIOS } from "../categoria/podios-apurados";

export const FPS = 30;

export const CENAS = { gancho: 0, semanas: 4.4, pontos: 12, categorias: 21, cerimonia: 28.4, ano: 37.4, posta: 50.4, fim: 58 } as const;
export const DURACAO = 63;
export type NomeDaCena = keyof typeof CENAS;

export const CHARTS = ["Hot 100", "Spotify", "Apple Music", "YouTube", "Digital Sales", "Billboard 200"];
export const SEMANAS = 49;

/** A tabela de verdade (`criterio.faixas` da edição de 2026), de baixo para cima. */
export const FAIXAS: Array<[string, number]> = [
  ["51º ao 100º", 10],
  ["21º ao 50º", 20],
  ["11º ao 20º", 40],
  ["4º ao 10º", 60],
  ["2º e 3º", 80],
  ["1º lugar", 100],
];

// Instantes em segundos, contados do começo da própria cena.
export const GANCHO = { digito: (i: number) => 0.25 + i * 0.13, nome: 1.1, frase: 1.9, mergulho: 3.75 };
export const LINHA_DO_CHART = (i: number) => 0.9 + i * 0.62;
export const SOMA = 5.6;
export const DEGRAU = (i: number) => 1.5 + i * 0.72;
export const TAMBEM = 6.3;
export const N_CATEGORIAS = PODIOS.length;
export const CATEGORIA_PARA = 5.6;
const GIRA = 0.6;
const FREIO = 2.6;
/** Em que linha a roleta das `n` categorias está: arranca rápido e assenta na última. */
export const roleta = (t: number, n: number): number => (n - 1) * (1 - Math.pow(1 - Math.min(1, Math.max(0, (t - GIRA) / (CATEGORIA_PARA - GIRA))), FREIO));
/** Quando a linha `i` passa pelo meio: o contrário de `roleta`. */
export const passaEm = (i: number, n: number): number => GIRA + (CATEGORIA_PARA - GIRA) * (1 - Math.pow(1 - i / (n - 1), 1 / FREIO));
export const ABRE = (i: number) => 1.3 + i * 0.85;
export const UM_BRILHA = 4.9;
export const PERFORMANCES = 6.3;
/** Que tela o celular mostra, desde quando, e a cor que a cena toma. */
export const TELAS = [
  { tela: "vercomo", de: 0, cor: "verde" },
  { tela: "cena-carta", de: 3.2, cor: "violeta" },
  { tela: "cena-streams", de: 5.7, cor: "verde" },
  { tela: "cena-top", de: 8.1, cor: "ambar" },
  { tela: "cena-colocacoes", de: 10.4, cor: "violeta" },
] as const;
export const TOQUE_NO_ARTISTA = 2.9;
export const TOQUE_NO_BOTAO = 1.7;
export const ABRE_SOCIAL = 1.95;
export const VOA = 3.7;
export const DESTINO = (i: number) => 4.7 + i * 0.5;
export const FIM = { fama: 0.35, nome: 0.7, frase: 1.5 };

/** Todos os sons, em segundos do vídeo inteiro: [quando, som, volume, lado]. */
export function efeitos(): Array<[number, string, number, number]> {
  const s: Array<[number, string, number, number]> = [];
  const em = (cena: NomeDaCena, t: number, som: string, vol: number, lado = 0) => s.push([CENAS[cena] + t, som, vol, lado]);
  for (let i = 0; i < 4; i++) em("gancho", GANCHO.digito(i), "batida", 0.42, -0.45 + i * 0.3);
  em("gancho", GANCHO.nome, "brilho", 0.2);
  em("gancho", GANCHO.mergulho - 0.5, "sopro", 0.5);
  for (let i = 0; i < CHARTS.length; i++) em("semanas", LINHA_DO_CHART(i), "corrida", 0.34, -0.3 + (i % 2) * 0.6);
  em("semanas", SOMA, "impacto", 0.4);
  for (let i = 0; i < FAIXAS.length; i++) em("pontos", DEGRAU(i), `nota${i}`, 0.34);
  em("pontos", TAMBEM, "batida", 0.36);
  for (let i = 1; i < N_CATEGORIAS; i++) em("categorias", passaEm(i, N_CATEGORIAS) - (i === N_CATEGORIAS - 1 ? 0.02 : 0), "catraca", 0.3, i % 2 ? 0.2 : -0.2);
  em("categorias", CATEGORIA_PARA, "impacto", 0.4);
  for (let i = 0; i < 4; i++) em("cerimonia", ABRE(i), "tampa", 0.5, i % 2 ? 0.4 : -0.4);
  em("cerimonia", UM_BRILHA - 1.1, "subida", 0.3);
  em("cerimonia", UM_BRILHA, "brilho", 0.34);
  em("cerimonia", PERFORMANCES, "batida", 0.32);
  em("ano", 0.5, "sopro", 0.3);
  em("ano", TOQUE_NO_ARTISTA, "toque", 0.6);
  for (const t of TELAS.slice(1)) em("ano", t.de, "vira", 0.34, 0.2);
  em("posta", TOQUE_NO_BOTAO, "toque", 0.6);
  em("posta", ABRE_SOCIAL, "vira", 0.34, 0.2);
  em("posta", VOA, "sopro", 0.42);
  for (let i = 0; i < 3; i++) em("posta", DESTINO(i), "batida", 0.34, i % 2 ? 0.3 : -0.3);
  em("fim", FIM.nome, "impacto", 0.42);
  em("fim", FIM.frase, "brilho", 0.24);
  // A cor que inunda a tela na troca de cena.
  for (const c of ["pontos", "categorias", "cerimonia", "ano", "posta", "fim"] as const) em(c, -0.3, "passagem", 0.4);
  return s.sort((a, b) => a[0] - b[0]);
}
