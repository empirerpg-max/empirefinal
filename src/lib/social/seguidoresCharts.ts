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
  // álbuns: lidos da planilha "DADOS ÁLBUNS", nunca do D1 (adendo de 22/12 do desenho)
  "BILLBOARD 200": 0.15,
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
  "skale a ton": "Skale-A-Ton",
  "|808|": "808",
};

const SEPARADOR = /\s*(?:,|&|\bx\b|\bvs\.?\b|\band\b|\+)\s*/i;
const FEAT = /\b(?:feat\.?|ft\.?|featuring)\s+([^)\]([]+)/gi;
// "with"/"com" só contam dentro de parênteses ou colchetes ("Fight With Me" é nome de música)
const WITH = /[([][^)\]]*?\b(?:with|com)\s+([^)\]]+)[)\]]/gi;
const PONTAS = /^[\s.()]+|[\s.()]+$/g;

/** Chave de comparação de nomes: sem acento, sem maiúscula, espaços simples, sem espaço em volta de "/", sem `.()` nas pontas. */
export function chaveNome(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/ ?\/ ?/g, "/")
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

/** `fracao` de um mês de conta: perde um pouco e ganha menos quanto mais perto do teto. */
function passoDeFracao(
  base: number,
  rede: Rede,
  ganho: number,
  extraPerdaMensal: number,
  fracao: number,
): number {
  const saturacao = Math.max(0, 1 - base / TETOS[rede]);
  const fica = (1 - PERDA[rede] - extraPerdaMensal) ** fracao;
  return base * fica + K[rede] * ganho * fracao * saturacao;
}

/** Um mês inteiro, ou só a `fracao` dele já coberta por charts. */
export function passoMensal(
  base: number,
  rede: Rede,
  ganho: number,
  extraPerda: number,
  fracao = 1,
): number {
  return passoDeFracao(base, rede, ganho, extraPerda, fracao);
}

/** O passo mensal dividido em semanas: 52 destes ≈ 12 `passoMensal`. `extraPerdaMensal` é a taxa por mês. */
export function passoSemanal(
  base: number,
  rede: Rede,
  ganho: number,
  extraPerdaMensal: number,
): number {
  return passoDeFracao(base, rede, ganho, extraPerdaMensal, 12 / 52);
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

/** Uma música num chart num mês, já somada: `fatia` = soma das fatias semanais, `pontos` = soma de `101 − pos`. */
export interface LinhaChartMes {
  chart: string;
  mes: string;
  titulo: string;
  artistas: string[];
  fatia: number;
  pontos: number;
  semanas: number;
  semanasEm1: number;
}

/** Linha do Billboard 200 lida da planilha de álbuns: [dataISO, pos, titulo, vendasDaSemana, artista]. */
export type LinhaCruaAlbum = [string, number, string, number, string];

/** Linha da aba "DADOS ÁLBUNS" (colunas A..M) → linha crua; `null` se não for do Billboard 200 ou faltar dado. */
export function linhaCruaDeAlbum(linha: string[]): LinhaCruaAlbum | null {
  const [chart, data, pos, titulo, vendas] = linha;
  const artista = (linha[12] ?? "").trim();
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec((data ?? "").trim());
  const posicao = Number(pos);
  if ((chart ?? "").trim() !== "BILLBOARD 200" || !m || !posicao || !(titulo ?? "").trim())
    return null;
  const vendasNum =
    Number(
      String(vendas ?? "")
        .replace(/\./g, "")
        .replace(",", "."),
    ) || 0;
  return [`${m[3]}-${m[2]}-${m[1]}`, posicao, titulo.trim(), vendasNum, artista];
}

const SEM_CREDITO = new Set(["various artists"]);

/** Coletânea ("Various Artists") não credita ninguém. */
export function albumSemCredito(titulo: string, artista: string): boolean {
  return SEM_CREDITO.has(chaveNome(artista)) || SEM_CREDITO.has(chaveNome(titulo.split(" - ")[0]));
}

/** Agrupa as linhas cruas por mês e álbum no formato do retroativo (fatia = vendas ÷ total da semana). */
export function linhasDosAlbuns(crus: LinhaCruaAlbum[]): {
  linhas: LinhaChartMes[];
  semanas: Record<string, number>;
} {
  const totalDaSemana = new Map<string, number>();
  for (const [data, , , vendas] of crus)
    totalDaSemana.set(data, (totalDaSemana.get(data) ?? 0) + vendas);
  const datasDoMes = new Map<string, Set<string>>();
  const porMesTitulo = new Map<string, LinhaChartMes>();
  for (const [data, pos, titulo, vendas, artista] of crus) {
    const mes = data.slice(0, 7);
    if (!datasDoMes.has(mes)) datasDoMes.set(mes, new Set());
    datasDoMes.get(mes)!.add(data);
    if (albumSemCredito(titulo, artista)) continue;
    const chave = `${mes}|${titulo}`;
    let l = porMesTitulo.get(chave);
    if (!l) {
      l = {
        chart: "BILLBOARD 200",
        mes,
        titulo,
        artistas: artista ? [artista] : [],
        fatia: 0,
        pontos: 0,
        semanas: 0,
        semanasEm1: 0,
      };
      porMesTitulo.set(chave, l);
    }
    l.fatia += vendas / (totalDaSemana.get(data) || 1);
    l.semanas += 1;
    if (pos === 1) l.semanasEm1 = 1;
  }
  const semanas: Record<string, number> = {};
  for (const [mes, datas] of datasDoMes) semanas[`BILLBOARD 200|${mes}`] = datas.size;
  return { linhas: [...porMesTitulo.values()], semanas };
}

/** A Billboard só tem pontos: 1 + 2 + … + 100. */
const PONTOS_DA_SEMANA_BILLBOARD = 5050;

function mesesEntre(inicio: string, fim: string): string[] {
  const meses: string[] = [];
  let [ano, mes] = inicio.split("-").map(Number);
  for (;;) {
    const atual = `${ano}-${String(mes).padStart(2, "0")}`;
    if (atual > fim) return meses;
    meses.push(atual);
    if (++mes > 12) {
      mes = 1;
      ano++;
    }
  }
}

/** Liga o mês conhecido anterior ao seguinte; sem vizinho de um dos lados, 0. */
function interpolar(serie: (number | null)[]): number[] {
  const conhecidos = serie.flatMap((v, i) => (v === null ? [] : [i]));
  return serie.map((v, i) => {
    if (v !== null) return v;
    const antes = conhecidos.filter((j) => j < i).pop();
    const depois = conhecidos.find((j) => j > i);
    if (antes === undefined || depois === undefined) return 0;
    const a = serie[antes]!;
    return a + ((serie[depois]! - a) * (i - antes)) / (depois - antes);
  });
}

/**
 * O retroativo: a base de cada artista (nome canônico) ao fim de `mesFim`, mês a mês desde `mesInicio`,
 * ainda sem o fator social. `semanasPorChartMes` usa a chave "CHART|AAAA-MM"; chart sem semana no mês não existe.
 * O último mês vale só as semanas que tem (o resto dele entra pelo passo semanal).
 */
export function simularHistorico(a: {
  linhas: LinhaChartMes[];
  semanasPorChartMes: Record<string, number>;
  mesInicio: string;
  mesFim: string;
  canonizar: (n: string) => string;
}): Map<string, Record<Rede, number>> {
  type Mes = { porChart: Record<string, number>; semanasEm1: number };
  // por `chaveNome`: nome que só aparece em título pode vir com grafias diferentes
  const artistas = new Map<string, { nome: string; meses: Map<string, Mes> }>();
  const semanas = (chart: string, mes: string) => a.semanasPorChartMes[`${chart}|${mes}`] ?? 0;

  for (const l of a.linhas) {
    const creditos = creditosDoTitulo(l.titulo, l.artistas, a.canonizar);
    if (creditos.principais.length === 0) continue;
    const bruta = l.chart === "BILLBOARD HOT 100" ? l.pontos / PONTOS_DA_SEMANA_BILLBOARD : l.fatia;
    const fatia = bruta / Math.max(semanas(l.chart, l.mes), 1);
    for (const [nome, parte] of fatiasDaMusica(creditos, fatia)) {
      const chave = chaveNome(nome);
      let artista = artistas.get(chave);
      if (!artista) artistas.set(chave, (artista = { nome, meses: new Map() }));
      let mes = artista.meses.get(l.mes);
      if (!mes) artista.meses.set(l.mes, (mes = { porChart: {}, semanasEm1: 0 }));
      mes.porChart[l.chart] = (mes.porChart[l.chart] ?? 0) + parte;
      mes.semanasEm1 += l.semanasEm1;
    }
  }

  const meses = mesesEntre(a.mesInicio, a.mesFim);
  const presentes = meses.map((m) => Object.keys(PESOS_CHART).filter((c) => semanas(c, m) > 0));
  const fracaoDoFim =
    Math.max(...Object.keys(PESOS_CHART).map((c) => semanas(c, a.mesFim))) / (52 / 12);
  const saida = new Map<string, Record<Rede, number>>();
  for (const { nome, meses: dele } of artistas.values()) {
    const forca = interpolar(
      meses.map((m, i) => forcaDoMes(dele.get(m)?.porChart ?? {}, presentes[i])),
    );
    const youtube = interpolar(
      meses.map((m) => (semanas("YOUTUBE", m) > 0 ? (dele.get(m)?.porChart.YOUTUBE ?? 0) : null)),
    );
    // quem já estava nos charts no começo entra com um ano de carreira no nível médio do primeiro ano
    // (só o 1º mês exagerava uma estreia excepcional, ex.: maio/2020 com uma única semana)
    const primeiroAno = forca.slice(0, 12);
    const f0 = primeiroAno.reduce((t, v) => t + v, 0) / Math.max(primeiroAno.length, 1);
    const base = { ig: K.ig * f0 * 12, tt: K.tt * f0 * 6, tw: K.tw * f0 * 12 };
    meses.forEach((m, i) => {
      for (const rede of ["ig", "tt", "tw"] as const) {
        const ganho = ganhoDaRede(rede, forca[i], youtube[i], dele.get(m)?.semanasEm1 ?? 0, m);
        base[rede] = passoMensal(base[rede], rede, ganho, 0, m === a.mesFim ? fracaoDoFim : 1);
      }
    });
    saida.set(nome, base);
  }
  return saida;
}
