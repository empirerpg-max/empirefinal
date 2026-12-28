/**
 * Apuração do Wrapped: transforma as semanas de um ano de charts nos rankings
 * de cada categoria. Núcleo puro — não toca D1 nem planilha, para poder ser
 * testado com semanas montadas à mão.
 *
 * O critério está em docs/superpowers/specs/2026-12-23-wrapped-empire-2026-design.md.
 * Resumo do que este módulo decide:
 *  - volume (Spotify, Apple Music, YouTube, Digital Sales, Billboard 200): soma
 *    das unidades da semana, um chart só, sem teto por artista;
 *  - "do Ano" (Hot 100): pontos por faixa de posição com janela de impulso, e
 *    teto de 5 músicas por artista (ver ./criterio).
 */
import { chaveMusica, creditosDoTitulo, semAcentoMaiusculo } from "../chartsD1/artistas";
import { pontosDaCorrida, pontosDoArtista } from "./criterio";

export const CHART_DO_ANO = "BILLBOARD HOT 100";
export const CHARTS_VOLUME = [
  "SPOTIFY",
  "APPLE MUSIC",
  "YOUTUBE",
  "DIGITAL SALES",
  "BILLBOARD 200",
] as const;
export type ChartVolume = (typeof CHARTS_VOLUME)[number];
export type ChartWrapped = ChartVolume | typeof CHART_DO_ANO;

export type Sexo = "HOMEM" | "MULHER" | "BANDA";
/** Profundidade de cada lista. */
export const TOPO_OBRA = 100;
export const TOPO_ARTISTA = 50;

/** Uma linha de chart_semana, reduzida ao que a apuração lê. */
export interface LinhaAno {
  chart: ChartWrapped;
  /** dd/mm/aaaa. */
  data: string;
  pos: number;
  titulo: string;
  /** Unidades da semana. Nulo no Hot 100, que pontua por posição. */
  valor?: number | null;
  /** Gênero musical da obra, resolvido na ingestão. */
  genero?: string | null;
}

export interface InfoArtista {
  sexo?: Sexo;
  /** Gênero musical do artista: só vale de reserva, quando a obra não tem. */
  genero?: string;
}

/**
 * Como a categoria ordena. "posicao" soma a corrida no chart (imune à mudança
 * de régua entre semanas); "volume" soma as unidades do ano (streams, vendas,
 * views) e é o que a família "Maior Volume do Ano" mede.
 */
export type Medida = "posicao" | "volume";

/** O Hot 100 nunca teve volume comparável; os demais ganharam a posição depois. */
export const medidaPadrao = (chart: ChartWrapped): Medida =>
  chart === CHART_DO_ANO ? "posicao" : "volume";

export interface Colocado {
  pos: number;
  /** Identidade estável: chaveMusica da obra ou semAcentoMaiusculo do artista. */
  chave: string;
  rotulo: string;
  valor: number;
  detalhe?: string;
}

export interface Ranking {
  categoria: string;
  recorte: string;
  itens: Colocado[];
}

/**
 * Linhas que nunca contam. `empire - teste` chegou a ocupar o 7º e o 8º lugar
 * do Hot 100 em junho; o reteste entrou na aba de álbuns.
 */
const TESTES = [/^\s*empire\s*[-–—]\s*teste/i, /^\s*TESTE-CLAUDE-RETESTE\b/i];

/** Artistas banidos: não concorrem a nada, em nenhuma categoria. */
export const BANIDOS = new Set(["JESSICA JOHNSON"]);

/** Mesma pessoa escrita de dois jeitos nos charts. */
export const GRAFIAS = new Map<string, string>([
  ["SKALE A TON", "Skale-A-Ton"],
  ["ABIGAL", "Abigail"],
  ["808", "|808|"],
  ["TOONYA", "Toonya Parker"],
  ["ACT PRINCIPAL", "Amanda Brokne"],
  ["KYEH", "Kyeh"],
  ["COWBOY FRESH", "Cowboy Fresh"],
]);

/**
 * A mesma obra que mudou de nome nos charts no meio do ano: nome antigo → nome
 * atual. Sem isto as semanas de um nome não somam com as do outro, e a obra
 * perde posição para quem vendeu menos (25/12: "SLUT" e "SLUT!").
 *
 * Só entra aqui troca de nome comprovada: o acumulado do nome novo continua de
 * onde o antigo parou, ou o catálogo tem uma obra só. Remix, ao vivo e edição que dividiu
 * o chart com a original são obras diferentes. Quem acha caso novo é
 * `bun scripts/apurar-podios.ts`.
 */
const NOME_ATUAL = new Map<string, string>(
  [
    // Decisão do dono (25/12): é um álbum só.
    ["TED - Solivagant", "TED - Solivagant: The Next Route"],
    ["Loreena - LoReeina", "Loreena - LoReina"],
    ["Alexxa Hills - villain [deluxe edition]", "Alexxa Hills - villain (deluxe edition)"],
    ["Dagny - SLUT", "Dagny - SLUT!"],
    ["Skorpion & Solar - RIO", "Skorpion, SOLAR & Destiny - RIO"],
    ["Anníbal Páris - I Don’t Know Yet", "Anníbal Páris - I Don't Know Yet"],
    ["Rayna - God's Creation (feat. Paul Carter)", "Rayna - God's Creation"],
    ["ACT PRINCIPAL - Lighthouse", "Amanda Brokne - Lighthouse"],
    // Creditada ao artista errado por quatro semanas (caso de 22/12).
    ["Cowboy Fresh - Troublemaker", "Amanda Brokne - Troublemaker"],
  ].map(([antes, agora]) => [chaveMusica(antes!), agora!]),
);

/** O nome que vale para a obra, sem o artista repetido e sem o nome antigo. */
export function nomeDaObra(titulo: string): string {
  const t = (titulo ?? "").trim();
  // "Rayna - Rayna & Paul Carter - Kids Are Alright": o crédito entrou duas vezes.
  const [artista, segundo, ...resto] = t.split(" - ");
  const repetido = resto.length > 0 && (segundo === artista || segundo!.startsWith(`${artista} & `));
  const limpo = repetido ? [segundo, ...resto].join(" - ") : t;
  return NOME_ATUAL.get(chaveMusica(limpo)) ?? limpo;
}

/** Conta como obra, mas não dá ponto a artista nenhum. */
const SEM_DONO = new Set(["VARIOUS ARTISTS"]);

export function unificarGrafia(nome: string): string {
  return GRAFIAS.get(semAcentoMaiusculo(nome)) ?? nome.trim();
}

/**
 * O cadastro de artistas grava "GRUPO/DUO"; a categoria do Wrapped se chama
 * Banda. Qualquer outro valor (inclusive "?") vira indefinido, e o artista fica
 * fora dos recortes por sexo — é pendência de cadastro, não erro de apuração.
 */
export function normalizarSexo(valor: string | null | undefined): Sexo | undefined {
  const v = semAcentoMaiusculo(valor ?? "");
  if (v === "HOMEM" || v === "MASCULINO") return "HOMEM";
  if (v === "MULHER" || v === "FEMININO") return "MULHER";
  if (v === "GRUPO/DUO" || v === "GRUPO" || v === "DUO" || v === "BANDA") return "BANDA";
  return undefined;
}

/**
 * Membros de uma dupla cadastrada cujo nome é literalmente a junção de dois
 * outros artistas cadastrados (`SA5M & A-Young`, `Sa5m & Moon Girls`).
 *
 * Existe porque sem isso o crédito fica arbitrário: *SA5M & Sabine*, que
 * ninguém cadastrou como dupla, divide normalmente e a SA5M recebe; *SA5M &
 * Moon Girls*, que está cadastrada, levava tudo e a SA5M não recebia nada.
 * Devolve vazio quando o nome não é uma dupla desse tipo.
 */
export function membrosDaDupla(nome: string, cadastrados: ReadonlySet<string>): string[] {
  if (!cadastrados.has(semAcentoMaiusculo(nome))) return [];
  const partes = nome.split(/\s&\s/).map((p) => p.trim()).filter(Boolean);
  if (partes.length < 2) return [];
  if (!partes.every((p) => cadastrados.has(semAcentoMaiusculo(unificarGrafia(p))))) return [];
  return partes.map(unificarGrafia);
}

export function ehLinhaDeTeste(titulo: string): boolean {
  return TESTES.some((re) => re.test(titulo ?? ""));
}

/**
 * Artistas principais de um título, já com as grafias unificadas e sem as
 * participações (feat./ft./with não contam para categoria oficial).
 *
 * `cadastrados` guarda os nomes que são uma entidade só mesmo tendo `&` ou
 * vírgula ("Sa5m & Moon Girls", "tainted / ratchet"): sem isso eles seriam
 * partidos em dois artistas.
 */
export function principais(titulo: string, cadastrados: ReadonlySet<string>): string[] {
  const t = (titulo ?? "").trim();
  if (!t) return [];
  const bruto = creditosDoTitulo(t);
  const inteiro = unificarGrafia(t.split(/\s[-–—]\s/)[0]?.trim() ?? "");
  const chaveInteiro = semAcentoMaiusculo(inteiro);
  // O crédito inteiro bate com um artista cadastrado: fica inteiro. O banido
  // tem de ser conferido aqui também — estar no cadastro não o faz concorrer,
  // e sem esta linha a Jessica Johnson ganhava o Álbum do Ano.
  if (BANIDOS.has(chaveInteiro) || SEM_DONO.has(chaveInteiro)) return [];
  if (inteiro && cadastrados.has(chaveInteiro)) return [inteiro];
  const vistos = new Set<string>();
  const saida: string[] = [];
  for (const nome of bruto.principais) {
    const uni = unificarGrafia(nome);
    const chave = semAcentoMaiusculo(uni);
    if (!chave || SEM_DONO.has(chave) || BANIDOS.has(chave) || vistos.has(chave)) continue;
    vistos.add(chave);
    saida.push(uni);
  }
  return saida;
}

/** dd/mm/aaaa → aaaa-mm-dd, para ordenar cronologicamente. */
export function ordemDaData(data: string): string {
  const [dd, mm, aa] = (data ?? "").split("/");
  return `${aa ?? ""}-${mm ?? ""}-${dd ?? ""}`;
}

/**
 * Tira as linhas que não contam e as repetidas: a mesma (chart, data, posição)
 * vale uma vez só, a primeira. A semana de 18/03 do Hot 100 veio duas vezes, e
 * a que foi ao ar é a primeira.
 */
/**
 * Memória das duas etapas caras, por identidade do array de entrada.
 *
 * `apurarTudo` pede 88 rankings (16 categorias × recortes) sobre o MESMO array
 * de linhas. Sem isto, cada pedido reexecuta `principais()` — que normaliza e
 * fatia o título com regex — nas 28 mil linhas do ano: 8,3 s de CPU, mais do
 * que um Worker aguenta num pedido só. Com isto cada etapa roda uma vez por
 * (array, cadastro) e os recortes apenas filtram o que já está pronto.
 *
 * WeakMap para não segurar o array depois que o pedido termina.
 */
const memoValidas = new WeakMap<object, WeakMap<object, LinhaAno[]>>();
const memoObras = new WeakMap<object, WeakMap<object, Map<string, Map<string, Obra>>>>();

function memo<T>(
  caixa: WeakMap<object, WeakMap<object, T>>,
  arr: object,
  cad: object,
  calcular: () => T,
): T {
  let porCadastro = caixa.get(arr);
  if (!porCadastro) {
    porCadastro = new WeakMap<object, T>();
    caixa.set(arr, porCadastro);
  }
  const pronto = porCadastro.get(cad);
  if (pronto !== undefined) return pronto;
  const feito = calcular();
  porCadastro.set(cad, feito);
  return feito;
}

export function linhasValidas(
  linhas: readonly LinhaAno[],
  cadastrados: ReadonlySet<string>,
): LinhaAno[] {
  return memo(memoValidas, linhas, cadastrados, () => calcularValidas(linhas, cadastrados));
}

function calcularValidas(linhas: readonly LinhaAno[], cadastrados: ReadonlySet<string>): LinhaAno[] {
  const vistas = new Set<string>();
  const naSemana = new Map<string, number>();
  const saida: LinhaAno[] = [];
  // São 29 mil linhas de uns 700 títulos: cada título é lido uma vez só.
  const lidos = new Map<string, { titulo: string; chave: string } | null>();
  const ler = (bruto: string) => {
    const titulo = nomeDaObra(bruto);
    if (!titulo || ehLinhaDeTeste(titulo)) return null;
    // Obra cujo único crédito é artista banido não entra nem como obra.
    if (principais(titulo, cadastrados).length === 0 && !SEM_DONO.has(semAcentoMaiusculo(titulo.split(/\s[-–—]\s/)[0] ?? ""))) return null;
    return { titulo, chave: chaveMusica(titulo) };
  };
  for (const l of linhas) {
    let lido = lidos.get(l.titulo);
    if (lido === undefined) lidos.set(l.titulo, (lido = ler(l.titulo)));
    if (!lido) continue;
    const { titulo, chave } = lido;
    const id = `${l.chart}|${l.data}|${l.pos}`;
    if (vistas.has(id)) continue;
    vistas.add(id);
    // Os dois nomes na mesma semana são uma semana só: fica a melhor posição.
    const semana = `${l.chart}|${l.data}|${chave}`;
    const antes = naSemana.get(semana);
    if (antes === undefined) naSemana.set(semana, saida.push({ ...l, titulo }) - 1);
    else if (l.pos < saida[antes]!.pos) saida[antes] = { ...l, titulo };
  }
  return saida;
}

export interface Obra {
  chave: string;
  titulo: string;
  soma: number;
  /**
   * Posições da obra naquele chart, em ordem cronológica. Existe para TODOS os
   * charts, não só o Hot 100: a escala de volume de uma semana varia até 49
   * vezes ao longo do ano (e a concentração, 14), então a posição é a única
   * medida comparável entre semanas. Ver docs/wrapped/peso-da-semana.md.
   */
  corrida: Array<{ ordem: string; pos: number; valor: number }>;
  /** Semanas distintas da obra naquele chart. */
  semanas: number;
  genero: string;
  donos: string[];
}

const memoLados = new WeakMap<object, Record<1 | 2, LinhaAno[]>>();

/** As linhas de cada semestre. Sempre a mesma lista: a memória das obras é por lista. */
export function ladosDoAno(linhas: readonly LinhaAno[]): Record<1 | 2, LinhaAno[]> {
  let lados = memoLados.get(linhas);
  if (!lados) {
    const mes = (l: LinhaAno) => Number(l.data.slice(3, 5));
    lados = { 1: linhas.filter((l) => mes(l) <= 6), 2: linhas.filter((l) => mes(l) > 6) };
    memoLados.set(linhas, lados);
  }
  return lados;
}

/** Obras de um chart, agrupadas uma vez só e reusadas por todos os recortes. */
export function obrasDoChart(
  linhas: readonly LinhaAno[],
  chart: ChartWrapped,
  cadastrados: ReadonlySet<string>,
): Map<string, Obra> {
  const porChart = memo(
    memoObras,
    linhas,
    cadastrados,
    () => new Map<string, Map<string, Obra>>(),
  );
  let obras = porChart.get(chart);
  if (!obras) {
    // Filtra aqui dentro, e não só em quem chama: esquecer o filtro colocaria
    // linha de teste e artista banido no prêmio. linhasValidas é idempotente.
    obras = juntarObras(
      linhasValidas(linhas, cadastrados).filter((l) => l.chart === chart),
      cadastrados,
    );
    porChart.set(chart, obras);
  }
  return obras;
}

function juntarObras(linhas: readonly LinhaAno[], cadastrados: ReadonlySet<string>): Map<string, Obra> {
  const obras = new Map<string, Obra>();
  for (const l of linhas) {
    const chave = chaveMusica(l.titulo);
    let o = obras.get(chave);
    if (!o) {
      o = {
        chave,
        titulo: l.titulo,
        soma: 0,
        corrida: [],
        semanas: 0,
        genero: "",
        donos: principais(l.titulo, cadastrados),
      };
      obras.set(chave, o);
    }
    if (!o.genero && l.genero) o.genero = l.genero.trim().toUpperCase();
    o.semanas += 1;
    const valor = Math.max(0, l.valor ?? 0);
    o.corrida.push({ ordem: ordemDaData(l.data), pos: l.pos, valor });
    o.soma += valor;
  }
  for (const o of obras.values()) o.corrida.sort((a, b) => a.ordem.localeCompare(b.ordem));
  return obras;
}

/** Gênero e sexo de uma obra vêm do primeiro crédito principal dela. */
const memoRecortes = new WeakMap<object, WeakMap<Obra, { sexo?: Sexo; genero: string }>>();

/** Lido dez vezes por categoria, uma por recorte: guarda a resposta de cada obra. */
function recorteDaObra(
  o: Obra,
  info: ReadonlyMap<string, InfoArtista>,
  cadastrados: ReadonlySet<string>,
): { sexo?: Sexo; genero: string } {
  let doCadastro = memoRecortes.get(info);
  if (!doCadastro) memoRecortes.set(info, (doCadastro = new WeakMap()));
  let r = doCadastro.get(o);
  if (!r) doCadastro.set(o, (r = lerRecorte(o, info, cadastrados)));
  return r;
}

function lerRecorte(
  o: Obra,
  info: ReadonlyMap<string, InfoArtista>,
  cadastrados: ReadonlySet<string>,
): { sexo?: Sexo; genero: string } {
  const primeiro = o.donos[0];
  const dados = primeiro ? info.get(semAcentoMaiusculo(primeiro)) : undefined;
  const sexo =
    dados?.sexo ??
    (primeiro && membrosDaDupla(primeiro, cadastrados).length ? ("BANDA" as Sexo) : undefined);
  return { sexo, genero: o.genero || (dados?.genero ?? "").toUpperCase() };
}

/**
 * `desempate` são os números que a própria tela mostra, do mais ao menos
 * importante. A letra do nome só decide quando nem eles separam os dois.
 */
type Candidato = Omit<Colocado, "pos"> & { desempate: readonly number[] };

function ordenar(itens: Candidato[], topo: number): Colocado[] {
  const maisForte = (a: Candidato, b: Candidato): number => {
    for (let i = 0; i < a.desempate.length; i++) {
      const d = (b.desempate[i] ?? 0) - (a.desempate[i] ?? 0);
      if (d) return d;
    }
    return 0;
  };
  return itens
    .filter((i) => i.valor > 0)
    .sort((a, b) => b.valor - a.valor || maisForte(a, b) || a.rotulo.localeCompare(b.rotulo))
    .slice(0, topo)
    .map(({ desempate: _, ...i }, n) => ({ ...i, pos: n + 1 }));
}

const contado = (n: number, um: string): string => `${n} ${um}${n === 1 ? "" : "s"}`;

export interface Filtro {
  sexo?: Sexo;
  genero?: string;
  /** Artistas que não concorrem: na Revelação, quem já tinha chart antes do ano. */
  fora?: ReadonlySet<string>;
}

/** Ranking de obras de um chart. Volume soma unidades; o Hot 100 usa a curva. */
export function rankingDeObras(
  linhas: readonly LinhaAno[],
  chart: ChartWrapped,
  cadastrados: ReadonlySet<string>,
  info: ReadonlyMap<string, InfoArtista>,
  filtro: Filtro = {},
  medida: Medida = medidaPadrao(chart),
): Colocado[] {
  const obras = obrasDoChart(linhas, chart, cadastrados);
  const itens: Candidato[] = [];
  for (const o of obras.values()) {
    const r = recorteDaObra(o, info, cadastrados);
    if (filtro.sexo && r.sexo !== filtro.sexo) continue;
    if (filtro.genero && r.genero !== filtro.genero.toUpperCase()) continue;
    if (medida === "posicao") {
      const { pontos } = pontosDaCorrida(o.corrida.map((c) => c.pos));
      const noTopo = o.corrida.filter((c) => c.pos <= 10).length;
      // O fato do chart, não o que pontuou: "THE FAME" liderou o Apple Music por
      // 17 semanas e a tela dizia 4, as da janela de impulso. Quem abre o chart
      // conta 17. O impulso continua valendo só nos pontos.
      const emPrimeiro = o.corrida.filter((c) => c.pos === 1).length;
      itens.push({
        chave: o.chave,
        rotulo: o.titulo,
        valor: pontos,
        desempate: [emPrimeiro, noTopo, o.corrida.length],
        // O que a cerimônia anuncia: não "2,57 bilhões", e sim a corrida.
        detalhe: `${o.corrida.length} sem.${noTopo ? `, ${noTopo} no top 10` : ""}${
          emPrimeiro ? `, ${emPrimeiro}x nº1` : ""
        }`,
      });
    } else {
      itens.push({ chave: o.chave, rotulo: o.titulo, valor: o.soma, desempate: [o.semanas] });
    }
  }
  return ordenar(itens, TOPO_OBRA);
}

/**
 * Ranking de artistas de um chart. No volume soma o catálogo inteiro (uma
 * colaboração soma inteira para cada principal); no Hot 100 valem as 5 melhores
 * músicas de cada um.
 */
export function rankingDeArtistas(
  linhas: readonly LinhaAno[],
  chart: ChartWrapped,
  cadastrados: ReadonlySet<string>,
  info: ReadonlyMap<string, InfoArtista>,
  filtro: Filtro = {},
  medida: Medida = medidaPadrao(chart),
): Colocado[] {
  const obras = obrasDoChart(linhas, chart, cadastrados);
  const porArtista = new Map<string, { rotulo: string; valores: number[]; obras: number }>();
  for (const o of obras.values()) {
    const valor =
      medida === "posicao" ? pontosDaCorrida(o.corrida.map((c) => c.pos)).pontos : o.soma;
    if (valor <= 0) continue;
    for (const credito of o.donos) {
      // Fora da categoria Banda, a dupla cadastrada é aberta nos membros: em
      // Banda ela vale como entidade própria (Decisão 4 do dono).
      const membros = filtro.sexo === "BANDA" ? [] : membrosDaDupla(credito, cadastrados);
      for (const dono of membros.length ? membros : [credito]) {
        const chave = semAcentoMaiusculo(dono);
        let a = porArtista.get(chave);
        if (!a) {
          a = { rotulo: dono, valores: [], obras: 0 };
          porArtista.set(chave, a);
        }
        a.valores.push(valor);
        a.obras += 1;
      }
    }
  }
  const itens: Candidato[] = [];
  for (const [chave, a] of porArtista) {
    if (filtro.fora?.has(chave)) continue;
    const dados = info.get(chave);
    // Dupla cadastrada é Banda mesmo quando o cadastro não diz o sexo
    // (`Sa5m & Moon Girls` está como "?").
    const sexo =
      dados?.sexo ?? (membrosDaDupla(a.rotulo, cadastrados).length ? "BANDA" : undefined);
    if (filtro.sexo && sexo !== filtro.sexo) continue;
    // Com a posição, vale o teto de 5 obras: o catálogo grande não atropela o
    // hit. No volume, a soma é inteira — é o recorde do ano, não o prêmio.
    const valor =
      medida === "posicao" ? pontosDoArtista(a.valores) : a.valores.reduce((s, v) => s + v, 0);
    // Empatou nas cinco melhores: vale quem tem a melhor obra, depois a segunda.
    const desempate = [...a.valores].sort((x, y) => y - x).slice(0, 5);
    itens.push({ chave, rotulo: a.rotulo, valor, desempate, detalhe: contado(a.obras, "obra") });
  }
  return ordenar(itens, TOPO_ARTISTA);
}

const NOME_DO_CHART: Partial<Record<ChartWrapped, string>> = { SPOTIFY: "Spotify", "APPLE MUSIC": "Apple Music" };

/**
 * Ranking de estreias: quanto cada single fez na primeira semana dele como
 * single. `semanas` diz quando cada um virou single (ver singles.ts); a estreia
 * num chart é a primeira semana dele ali a partir dessa. Com mais de um chart,
 * soma a mesma semana em todos. As linhas são sempre as do ano: com `semestre`,
 * fica quem estreou nele, e não quem ainda tocava quando ele começou.
 */
export function rankingDeEstreias(
  linhas: readonly LinhaAno[],
  charts: readonly ChartWrapped[],
  cadastrados: ReadonlySet<string>,
  info: ReadonlyMap<string, InfoArtista>,
  semanas: ReadonlyMap<string, string>,
  filtro: Filtro = {},
  semestre?: 1 | 2,
  topo = TOPO_OBRA,
): Colocado[] {
  const itens: Candidato[] = [];
  for (const [chave, single] of semanas) {
    const corridas = charts.flatMap((chart) => {
      const obra = obrasDoChart(linhas, chart, cadastrados).get(chave);
      return obra ? [{ chart, obra }] : [];
    });
    const semana = corridas.flatMap(({ obra }) => obra.corrida.map((c) => c.ordem).filter((o) => o >= single)).sort()[0];
    if (!semana || (semestre && (Number(semana.slice(5, 7)) <= 6 ? 1 : 2) !== semestre)) continue;
    const { obra } = corridas[0]!;
    const r = recorteDaObra(obra, info, cadastrados);
    if (filtro.sexo && r.sexo !== filtro.sexo) continue;
    if (filtro.genero && r.genero !== filtro.genero.toUpperCase()) continue;
    itens.push(naSemana(chave, corridas, semana, charts.length > 1));
  }
  return ordenar(itens, topo);
}

type Corrida = { chart: ChartWrapped; obra: Obra };

/** O que uma música fez numa semana, somado nos charts, com a conta aberta. */
function naSemana(chave: string, corridas: readonly Corrida[], semana: string, somado: boolean): Candidato {
  const partes = corridas.flatMap(({ chart, obra: o }) => o.corrida.filter((c) => c.ordem === semana).map((c) => ({ chart, ...c })));
  const quando = `semana de ${semana.slice(8)}/${semana.slice(5, 7)}`;
  const mi = (n: number) => `${(n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  return {
    chave,
    rotulo: corridas[0]!.obra.titulo,
    valor: partes.reduce((s, p) => s + p.valor, 0),
    desempate: partes.map((p) => -p.pos),
    detalhe: somado
      ? [...partes.map((p) => `${mi(p.valor)} no ${NOME_DO_CHART[p.chart] ?? p.chart}`), quando].join(", ")
      : `nº ${partes[0]!.pos}, ${quando}`,
  };
}

/** Ranking da melhor semana: a maior de cada música, com os charts somados nela. */
export function rankingDeSemanas(
  linhas: readonly LinhaAno[],
  charts: readonly ChartWrapped[],
  cadastrados: ReadonlySet<string>,
  info: ReadonlyMap<string, InfoArtista>,
  filtro: Filtro = {},
  topo = TOPO_OBRA,
  /** Quando vem, só estas semanas de cada música concorrem. */
  valem?: ReadonlyMap<string, ReadonlySet<string>>,
): Colocado[] {
  const porMusica = new Map<string, Corrida[]>();
  for (const chart of charts)
    for (const [chave, obra] of obrasDoChart(linhas, chart, cadastrados)) porMusica.set(chave, [...(porMusica.get(chave) ?? []), { chart, obra }]);
  const itens: Candidato[] = [];
  for (const [chave, corridas] of porMusica) {
    const r = recorteDaObra(corridas[0]!.obra, info, cadastrados);
    if (filtro.sexo && r.sexo !== filtro.sexo) continue;
    if (filtro.genero && r.genero !== filtro.genero.toUpperCase()) continue;
    const soma = new Map<string, number>();
    for (const { obra } of corridas) for (const c of obra.corrida) soma.set(c.ordem, (soma.get(c.ordem) ?? 0) + c.valor);
    const melhor = [...soma].filter(([ordem]) => !valem || valem.get(chave)?.has(ordem)).sort((a, b) => b[1] - a[1])[0];
    if (melhor) itens.push(naSemana(chave, corridas, melhor[0], charts.length > 1));
  }
  return ordenar(itens, topo);
}

/** Os cinco charts de música. O Billboard 200 é de álbum e fica fora. */
const OS_CINCO: readonly ChartWrapped[] = [CHART_DO_ANO, "SPOTIFY", "APPLE MUSIC", "YOUTUBE", "DIGITAL SALES"];

/** Quem foi nº 1 nos cinco charts de música na mesma semana, pela maior dessas semanas em streams. */
export function rankingDosCinco(
  linhas: readonly LinhaAno[],
  charts: readonly ChartWrapped[],
  cadastrados: ReadonlySet<string>,
  info: ReadonlyMap<string, InfoArtista>,
): Colocado[] {
  const lideradas = OS_CINCO.map((c) => obrasDoChart(linhas, c, cadastrados));
  const valem = new Map<string, Set<string>>();
  for (const [chave, obra] of lideradas[0]!) {
    const semanas = obra.corrida
      .filter((c) => c.pos === 1 && lideradas.every((l) => l.get(chave)?.corrida.some((x) => x.ordem === c.ordem && x.pos === 1)))
      .map((c) => c.ordem);
    if (semanas.length) valem.set(chave, new Set(semanas));
  }
  return rankingDeSemanas(linhas, charts, cadastrados, info, {}, TOPO_OBRA, valem).map((c) => ({
    ...c,
    detalhe: `${contado(valem.get(c.chave)!.size, "semana")} nº 1 nos cinco, ${c.detalhe!.split(", ").at(-1)}`,
  }));
}

/**
 * Ranking do maior salto: quantas posições cada música subiu de uma semana para
 * a seguinte. Voltar depois de uma semana fora não é salto, é reentrada. No
 * empate vence quem chegou mais alto.
 */
export function rankingDeSaltos(
  linhas: readonly LinhaAno[],
  chart: ChartWrapped,
  cadastrados: ReadonlySet<string>,
  info: ReadonlyMap<string, InfoArtista>,
  filtro: Filtro = {},
): Colocado[] {
  const obras = obrasDoChart(linhas, chart, cadastrados);
  const semanas = [...new Set([...obras.values()].flatMap((o) => o.corrida.map((c) => c.ordem)))].sort();
  const seguinte = new Map(semanas.map((s, i) => [s, semanas[i + 1]]));
  const itens: Candidato[] = [];
  for (const o of obras.values()) {
    const r = recorteDaObra(o, info, cadastrados);
    if (filtro.sexo && r.sexo !== filtro.sexo) continue;
    if (filtro.genero && r.genero !== filtro.genero.toUpperCase()) continue;
    const [maior] = o.corrida
      .flatMap((c, i) => {
        const de = o.corrida[i - 1];
        return de && seguinte.get(de.ordem) === c.ordem ? [{ subiu: de.pos - c.pos, de: de.pos, para: c.pos, semana: c.ordem }] : [];
      })
      .sort((a, b) => b.subiu - a.subiu || a.para - b.para);
    if (!maior) continue;
    itens.push({
      chave: o.chave,
      rotulo: o.titulo,
      valor: maior.subiu,
      desempate: [-maior.para],
      detalhe: `do ${maior.de}º ao ${maior.para}º lugar, semana de ${maior.semana.slice(8)}/${maior.semana.slice(5, 7)}`,
    });
  }
  return ordenar(itens, TOPO_OBRA);
}

/** O que se conta em rankingDePresenca. */
export type Presenca =
  /** Quantas obras distintas o artista colocou no chart. */
  | "obras"
  /** Soma das semanas de todas as obras dele no chart (semanas-obra). */
  | "semanas";

/**
 * Ranking por presença, não por volume: serve às categorias em que o mérito é
 * ter colocado muita coisa no chart, ou ter ficado muito tempo nele.
 *
 * É daqui que saem a Rainha do Billboard 200 (álbuns distintos) e a Maior
 * Permanência em Álbuns (semanas-álbum) — as duas em que a SA5M é primeira, com
 * 11 álbuns e 294 semanas. O teto de 5 músicas não se aplica: aqui o tamanho do
 * catálogo é exatamente o que está sendo medido.
 */
export function rankingDePresenca(
  linhas: readonly LinhaAno[],
  chart: ChartWrapped,
  cadastrados: ReadonlySet<string>,
  info: ReadonlyMap<string, InfoArtista>,
  modo: Presenca,
  filtro: Filtro = {},
): Colocado[] {
  const obras = obrasDoChart(linhas, chart, cadastrados);
  // Semanas da obra: o Hot 100 guarda a corrida; os demais, uma linha por semana.
  const semanasDe = (o: Obra): number => (o.corrida.length ? o.corrida.length : o.semanas);
  const porArtista = new Map<string, { rotulo: string; obras: number; semanas: number }>();
  for (const o of obras.values()) {
    for (const credito of o.donos) {
      const membros = filtro.sexo === "BANDA" ? [] : membrosDaDupla(credito, cadastrados);
      for (const dono of membros.length ? membros : [credito]) {
        const chave = semAcentoMaiusculo(dono);
        let a = porArtista.get(chave);
        if (!a) {
          a = { rotulo: dono, obras: 0, semanas: 0 };
          porArtista.set(chave, a);
        }
        a.obras += 1;
        a.semanas += semanasDe(o);
      }
    }
  }
  const itens: Candidato[] = [];
  for (const [chave, a] of porArtista) {
    const dados = info.get(chave);
    const sexo =
      dados?.sexo ?? (membrosDaDupla(a.rotulo, cadastrados).length ? "BANDA" : undefined);
    if (filtro.sexo && sexo !== filtro.sexo) continue;
    itens.push({
      chave,
      rotulo: a.rotulo,
      valor: modo === "obras" ? a.obras : a.semanas,
      desempate: [modo === "obras" ? a.semanas : a.obras],
      detalhe: modo === "obras" ? contado(a.semanas, "semana") : contado(a.obras, "obra"),
    });
  }
  return ordenar(itens, TOPO_ARTISTA);
}
