// Parte pura da base de seguidores pelos charts (desenho de 22/12/2026): sem acesso a banco, para o
// retroativo local e o cron usarem exatamente a mesma conta.

export type Rede = "ig" | "tt" | "tw";

export const TETOS: Record<Rede, number> = { ig: 120_000_000, tt: 60_000_000, tw: 50_000_000 };
export const PISO = 50_000;
export const PESOS_CHART: Record<string, number> = {
  SPOTIFY: 0.35,
  YOUTUBE: 0.25,
  "APPLE MUSIC": 0.15,
  "DIGITAL SALES": 0.15,
  "BILLBOARD HOT 100": 0.1,
};
export const K: Record<Rede, number> = { ig: 60e6, tt: 25.2e6, tw: 21e6 };
/** Perda por mês. */
export const PERDA: Record<Rede, number> = { ig: 0.004, tt: 0.012, tw: 0.008 };
export const PERDA_SEM_POST = 0.003;

/** Erros de digitação nos charts. A chave é `chaveNome(nome)`. "MAX" não é "Max Gorghan". */
export const APELIDOS: Record<string, string> = {
  "a young": "A-Young",
  ayoung: "A-Young",
  alexxa: "Alexxa Hills",
  abigal: "Abigail",
  "annibal paris": "Anníbal Páris",
  toonya: "Toonya Parker",
};

const SEPARADOR = /\s*(?:,|&|\bx\b|\bvs\.?\b|\band\b|\+)\s*/i;
const FEAT = /\b(?:feat\.?|ft\.?|featuring)\s+([^)\]([]+)/gi;
// "with"/"com" só contam dentro de parênteses ou colchetes ("Fight With Me" é nome de música)
const WITH = /[([][^)\]]*?\b(?:with|com)\s+([^)\]]+)[)\]]/gi;
const PONTAS = /^[\s.()]+|[\s.()]+$/g;

/** Chave de comparação de nomes: sem acento, sem maiúscula, espaços simples, sem `.()` nas pontas. */
export function chaveNome(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(PONTAS, "");
}

function separarNomes(texto: string): string[] {
  return texto
    .split(SEPARADOR)
    .map((n) => n.replace(PONTAS, ""))
    .filter(Boolean);
}

/**
 * Grafia única de cada artista: o nome do perfil vence; o apelido corrige o erro de digitação (mesmo que
 * o erro também esteja na base); depois vale a primeira grafia vista na base.
 */
export function criarCanonizador(
  nomesPerfis: string[],
  nomesBase: string[],
): (nome: string) => string {
  const perfis = new Map(nomesPerfis.map((n) => [chaveNome(n), n]));
  const base = new Map<string, string>();
  for (const nome of nomesBase.flatMap(separarNomes)) {
    const chave = chaveNome(nome);
    if (!base.has(chave)) base.set(chave, nome);
  }
  return (nome) => {
    const limpo = nome.replace(PONTAS, "");
    const chave = chaveNome(limpo);
    const perfil = perfis.get(chave);
    if (perfil) return perfil;
    const certo = APELIDOS[chave] ?? limpo;
    const chaveCerta = chaveNome(certo);
    return perfis.get(chaveCerta) ?? base.get(chaveCerta) ?? certo;
  };
}

const SO_APELIDOS = criarCanonizador([], []);

/**
 * Quem canta, lido do título ("Principais - Música (feat. X)") e completado pela lista de artistas do
 * chart. Título sem " - " não vira artista: vale só a lista.
 */
export function creditosDoTitulo(
  titulo: string,
  artistasBase: string[],
  canonizar: (nome: string) => string = SO_APELIDOS,
): { principais: string[]; feats: string[] } {
  const limpo = titulo.replace(/\u00a0/g, " ").replace(/ [–—] /g, " - ");
  const corte = limpo.indexOf(" - ");
  const esquerda = corte < 0 ? "" : limpo.slice(0, corte);
  const direita = corte < 0 ? "" : limpo.slice(corte + 3);
  const vistos = new Set<string>();
  const unicos = (nomes: string[]): string[] => {
    const saida: string[] = [];
    for (const nome of nomes.map(canonizar)) {
      const chave = chaveNome(nome);
      if (!chave || vistos.has(chave)) continue;
      vistos.add(chave);
      saida.push(nome);
    }
    return saida;
  };
  const daBase = artistasBase.flatMap(separarNomes);
  let principais = unicos(separarNomes(esquerda));
  if (principais.length === 0) principais = unicos(daBase.slice(0, 1));
  const doTitulo = [FEAT, WITH].flatMap((re) =>
    [...direita.matchAll(re)].flatMap((m) => separarNomes(m[1])),
  );
  return { principais, feats: unicos([...doTitulo, ...daBase]) };
}

/** Divide a fatia da música: principais 70% e participações 30%; sem participação, 100%. */
export function fatiasDaMusica(
  c: { principais: string[]; feats: string[] },
  fatia: number,
): Map<string, number> {
  const fatias = new Map<string, number>();
  const somar = (nomes: string[], parte: number) => {
    for (const n of nomes) fatias.set(n, (fatias.get(n) ?? 0) + parte / nomes.length);
  };
  somar(c.principais, fatia * (c.feats.length ? 0.7 : 1));
  somar(c.feats, fatia * 0.3);
  return fatias;
}

/** Média ponderada das fatias nos charts que existiram no período; `null` se nenhum existiu. */
export function forcaDoMes(
  porChart: Record<string, number>,
  chartsPresentes: string[],
): number | null {
  let soma = 0;
  let pesos = 0;
  for (const chart of chartsPresentes) {
    const peso = PESOS_CHART[chart] ?? 0;
    soma += peso * (porChart[chart] ?? 0);
    pesos += peso;
  }
  return pesos > 0 ? soma / pesos : null;
}

/** Um mês de conta: perde um pouco e ganha menos quanto mais perto do teto. */
export function passoMensal(base: number, rede: Rede, ganho: number, extraPerda: number): number {
  const saturacao = Math.max(0, 1 - base / TETOS[rede]);
  return base * (1 - PERDA[rede] - extraPerda) + K[rede] * ganho * saturacao;
}

/** `mes` no formato "AAAA-MM". */
export function ganhoDaRede(
  rede: Rede,
  forca: number,
  forcaYt: number,
  semanasEm1: number,
  mes: string,
): number {
  if (rede === "ig") return forca;
  if (rede === "tt") return (0.5 * forca + 0.5 * forcaYt) * (mes < "2022-01" ? 0.6 : 1);
  return forca * (1 + 0.25 * Math.min(semanasEm1, 4));
}

/** Ajuste pelas redes do app; `curtidas` e `comentarios` só de gente (NPC não entra). */
export function fatorSocial(posts: number, curtidas: number, comentarios: number): number {
  if (posts <= 0) return 0.9;
  const engajamento = (curtidas + 2 * comentarios) / posts;
  const volume = Math.min(1.15, 0.92 + 0.035 * Math.sqrt(posts));
  return volume * Math.min(1.12, Math.max(0.9, (engajamento / 9) ** 0.35));
}

export function baseExibida(base: number | null, rede: Rede): number {
  return Math.min(TETOS[rede], Math.max(PISO, base ?? 0));
}
