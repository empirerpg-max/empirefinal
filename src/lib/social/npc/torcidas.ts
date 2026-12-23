// Mapa fixo de torcidas do elenco de NPCs (spec de 22/12): quem é fã e quem é hater de quem.
// Puro e determinístico: sem banco, o acaso vem só da semente. Indiferença = sem linha.
import type { Relacao } from "./geracao";
import { AMIZADES, RIVALIDADES, type Par } from "./rivalidades";

export type TomNpc =
  | "elogia-tudo"
  | "fa-exigente"
  | "ironico"
  | "debochado"
  | "desanimado"
  | "analitico"
  | "fofoqueiro"
  | "nostalgico"
  | "fofo"
  | "polemico";

export interface NpcElenco {
  id: string;
  nome: string;
  handle: string;
  bio: string;
  estilo: string;
  escrita: 1 | 2 | 3 | 4 | 5;
  tom: TomNpc;
  /** 1 = elogia tudo, 5 = critica tudo. */
  tendencia: 1 | 2 | 3 | 4 | 5;
  verbosidade: 1 | 2 | 3;
  atividade: number;
  gosto_generos: string[];
  foto: string;
}

export interface ArtistaTorcida {
  nome: string;
  genero: string;
  seguidores: number;
}

/** Semente única do mapa: a carga e o job do cron usam a mesma, e a mesma entrada dá o mesmo mapa. */
export const SEMENTE_TORCIDAS = 20261222;

/** Como o tom e a tendência ficam guardados em `npc_perfil.humor`: "<tom>; crítica <tendencia>/5". */
export const humorDoNpc = (npc: Pick<NpcElenco, "tom" | "tendencia">) =>
  `${npc.tom}; crítica ${npc.tendencia}/5`;

/** A tendência de volta do `humor` gravado; NPC sem ela (criado na tela ou pela IA) fica no meio, 3. */
export function tendenciaDoHumor(humor: string): NpcElenco["tendencia"] {
  const n = Number(/crítica ([1-5])\/5/.exec(humor ?? "")?.[1]);
  return (n >= 1 && n <= 5 ? n : 3) as NpcElenco["tendencia"];
}

// Ampliação de 23/12 (pedido do dono: "500 personagens, deveriam ser mais fãs e mais haters pra todos"):
// cada NPC acompanha 3 a 8 artistas (era 1 a 3) e pode ser hater de até 3 (era 2); todo artista tem pelo
// menos 25 fãs e 8 haters (era 8 e 3). Quem não é fã nem hater de um artista é indiferente a ele.
const FRACAO_NEUTROS = 0.05;
const MIN_FAS = 25;
const MIN_HATERS = 8;
const MAX_FAS_POR_NPC = 8;
const MAX_HATERS_POR_NPC = 3;
/** Quantos artistas cada NPC acompanha: de 3 a 8, a maioria entre 4 e 6. */
const FAS_POR_NPC: [number, number][] = [
  [3, 0.15],
  [4, 0.22],
  [5, 0.22],
  [6, 0.18],
  [7, 0.13],
  [8, 0.1],
];
/** Nenhum artista leva mais que esta fatia do elenco como fã, por maior que seja. */
const TETO_FAS = 0.35;
const HATERS_POR_FA = 0.4;

// Memorizado: os mesmos nomes de artista e gênero passam aqui milhares de vezes (o job tem pouca CPU).
const NORMALIZADOS = new Map<string, string>();
function norm(t: string): string {
  let v = NORMALIZADOS.get(t);
  if (v === undefined) {
    v = t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
    NORMALIZADOS.set(t, v);
  }
  return v;
}

/** O mesmo gênero aparece escrito de vários jeitos ("Hip-Hop", "RAP/HIP-HOP", "Rock"...). */
const APELIDOS_GENERO: Record<string, string> = {
  rap: "hip-hop",
  "hip hop": "hip-hop",
  trap: "hip-hop",
  electronic: "dance",
  eletronica: "dance",
  rock: "alternative",
  rnb: "r&b",
  latino: "latin",
};

/** Memorizado pela lista de gêneros (o conjunto devolvido só é lido, nunca alterado). */
const GENEROS_LIDOS = new Map<string, ReadonlySet<string>>();
function generosDe(textos: string[]): ReadonlySet<string> {
  const chave = textos.join("\u0000");
  let v = GENEROS_LIDOS.get(chave);
  if (!v) {
    const partes = textos.flatMap((t) => norm(t ?? "").split(/[/,;|]/));
    v = new Set(partes.map((p) => APELIDOS_GENERO[p.trim()] ?? p.trim()).filter(Boolean));
    GENEROS_LIDOS.set(chave, v);
  }
  return v;
}

function mulberry32(s: number): () => number {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sorteio ponderado sem reposição: devolve a lista inteira, os mais pesados tendendo à frente. */
function ordemPonderada<T>(lista: T[], peso: (x: T) => number, rnd: () => number): T[] {
  return lista
    .map((x) => ({ x, chave: Math.pow(rnd(), 1 / Math.max(1e-6, peso(x))) }))
    .sort((a, b) => b.chave - a.chave)
    .map((i) => i.x);
}

function sortearUm<T>(lista: T[], peso: (x: T) => number, rnd: () => number): T | undefined {
  let resto = rnd() * lista.reduce((s, x) => s + peso(x), 0);
  return lista.find((x) => (resto -= peso(x)) < 0) ?? lista.at(-1);
}

/** nome normalizado do artista -> (nome normalizado do par -> peso) */
function indice(pares: Par[]): Map<string, Map<string, number>> {
  const saida = new Map<string, Map<string, number>>();
  for (const { a, b, peso } of pares) {
    for (const [x, y] of [
      [norm(a), norm(b)],
      [norm(b), norm(a)],
    ] as const) {
      if (!saida.has(x)) saida.set(x, new Map());
      saida.get(x)!.set(y, peso);
    }
  }
  return saida;
}

const RIVAIS = indice(RIVALIDADES);
const AMIGOS = indice(AMIZADES);

// Quem não divide fã-clube: rivais e, na principal do jogo, um lado com os amigos do outro (senão
// faltaria fã de um lado livre para ser hater do outro).
const PRINCIPAL = RIVALIDADES.reduce((m, p) => (p.peso > m.peso ? p : m));
const SEPARADOS = indice([
  ...RIVALIDADES,
  ...[
    [PRINCIPAL.a, PRINCIPAL.b],
    [PRINCIPAL.b, PRINCIPAL.a],
  ].flatMap(([um, outro]) =>
    [...(AMIGOS.get(norm(outro!))?.keys() ?? [])].map((b) => ({ a: um!, b, peso: 0 })),
  ),
]);

interface Torcedor {
  npc: NpcElenco;
  gostos: ReadonlySet<string>;
  fas: Set<string>;
  haters: Set<string>;
}

const torcedor = (npc: NpcElenco): Torcedor => ({
  npc,
  gostos: generosDe(npc.gosto_generos),
  fas: new Set(),
  haters: new Set(),
});

function combina(t: Torcedor, generos: ReadonlySet<string>): boolean {
  for (const g of generos) if (t.gostos.has(g)) return true;
  return false;
}

/** Já é fã de alguém da lista? (chaves são nomes normalizados) */
const faDeAlgum = (t: Torcedor, nomes: Map<string, number> | undefined) =>
  !!nomes && [...nomes.keys()].some((n) => t.fas.has(n));

/** Pode virar fã sem se contradizer: nem hater do artista, nem fã de quem não se mistura com ele. */
const podeSerFa = (t: Torcedor, artista: string) =>
  !t.fas.has(artista) && !t.haters.has(artista) && !faDeAlgum(t, SEPARADOS.get(artista));

/** Fã nunca é hater; fã de um amigo do artista também não (amigos não viram briga). */
const podeSerHater = (t: Torcedor, artista: string) =>
  !t.haters.has(artista) && !t.fas.has(artista) && !faDeAlgum(t, AMIGOS.get(artista));

function intensidade(base: 1 | 2 | 3, rnd: () => number): 1 | 2 | 3 {
  const sorte = rnd();
  const n = base + (sorte < 0.2 ? -1 : sorte > 0.8 ? 1 : 0);
  return Math.max(1, Math.min(3, n)) as 1 | 2 | 3;
}

function linha(t: Torcedor, artista: string, lado: "fa" | "hater", rnd: () => number): Relacao {
  const { atividade, tendencia } = t.npc;
  const base: 1 | 2 | 3 =
    lado === "fa"
      ? atividade < 0.45
        ? 1
        : atividade < 0.75
          ? 2
          : 3
      : tendencia <= 2
        ? 1
        : tendencia === 3
          ? 2
          : 3;
  return {
    npc_id: t.npc.id,
    artista,
    lado,
    intensidade: intensidade(base, rnd),
    gancho: "",
  };
}

/** Fãs por artista: o mínimo para todos, o resto proporcional aos seguidores (com teto). */
function cotasDeFas(seguidores: number[], vagas: number, teto: number): number[] {
  const cotas = seguidores.map(() => MIN_FAS);
  let sobra = vagas - MIN_FAS * seguidores.length;
  let abertos = seguidores.map((_, i) => i);
  while (sobra >= 1 && abertos.length) {
    const total = abertos.reduce((s, i) => s + Math.max(1, seguidores[i]!), 0);
    let dado = 0;
    for (const i of abertos) {
      const parte = Math.min(
        teto - cotas[i]!,
        Math.floor((sobra * Math.max(1, seguidores[i]!)) / total),
      );
      if (parte > 0) {
        cotas[i] = cotas[i]! + parte;
        dado += parte;
      }
    }
    if (!dado) break;
    sobra -= dado;
    abertos = abertos.filter((i) => cotas[i]! < teto);
  }
  return cotas;
}

/** Teto de fãs de um artista, dado quantos NPCs não são neutros. */
const tetoDeFas = (ativos: number) => Math.max(MIN_FAS, Math.round(ativos * TETO_FAS));

/** Haters crescem junto com a torcida, ou seja, com a fama. */
const cotaDeHaters = (fas: number) => Math.max(MIN_HATERS, Math.round(fas * HATERS_POR_FA));

/** Monta o mapa inteiro. A mesma entrada com a mesma semente dá sempre o mesmo resultado. */
export function montarMapaTorcidas(a: {
  elenco: NpcElenco[];
  artistas: ArtistaTorcida[];
  semente: number;
  /**
   * Mapa que já existe (ampliação): ninguém troca de lado, as regras (rivais, amigos, limites) contam
   * essas linhas, e só as linhas NOVAS são devolvidas.
   */
  existentes?: Relacao[];
}): Relacao[] {
  const rnd = mulberry32(a.semente);
  const porTexto = (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);
  // Ordena a entrada: a ordem em que o banco devolve as linhas não pode mudar o mapa.
  const artistas = [...new Map(a.artistas.map((x) => [norm(x.nome), x])).entries()]
    .sort(([x], [y]) => porTexto(x, y))
    .map(([chave, x]) => ({ ...x, chave, generos: generosDe([x.genero]) }));
  const todos = [...a.elenco].sort((x, y) => porTexto(x.id, y.id)).map(torcedor);
  const porId = new Map(todos.map((t) => [t.npc.id, t]));
  const indiceDe = new Map(artistas.map((x, i) => [x.chave, i]));
  const jaTinha = new Set<Torcedor>();
  for (const r of a.existentes ?? []) {
    const t = porId.get(r.npc_id);
    if (!t) continue;
    jaTinha.add(t);
    (r.lado === "fa" ? t.fas : r.lado === "hater" ? t.haters : new Set<string>()).add(norm(r.artista));
  }
  // Neutro de tudo só sai de quem ainda não tem linha nenhuma.
  const neutros = new Set(
    ordemPonderada(
      todos.filter((t) => !jaTinha.has(t)),
      (t) => 1 / (0.2 + t.npc.atividade),
      rnd,
    ).slice(0, Math.round(todos.length * FRACAO_NEUTROS)),
  );
  const ativos = todos.filter((t) => !neutros.has(t));
  if (!artistas.length || !ativos.length) return [];

  // Quantos artistas cada NPC acompanha (ver FAS_POR_NPC); quem já acompanha mais fica como está.
  const meta = new Map(
    ativos.map((t) => {
      let s = rnd();
      const n = FAS_POR_NPC.find(([, p]) => (s -= p) < 0)?.[0] ?? MAX_FAS_POR_NPC;
      return [t, Math.max(n, t.fas.size)] as const;
    }),
  );
  const cotas = cotasDeFas(
    artistas.map((x) => x.seguidores),
    [...meta.values()].reduce((s, n) => s + n, 0),
    tetoDeFas(ativos.length),
  );
  const qtdFas = artistas.map(() => 0);
  const qtdHaters = artistas.map(() => 0);
  for (const t of todos) {
    for (const c of t.fas) if (indiceDe.has(c)) qtdFas[indiceDe.get(c)!]!++;
    for (const c of t.haters) if (indiceDe.has(c)) qtdHaters[indiceDe.get(c)!]!++;
  }
  const saida: Relacao[] = [];
  const marcarFa = (t: Torcedor, i: number) => {
    t.fas.add(artistas[i]!.chave);
    qtdFas[i] = qtdFas[i]! + 1;
    saida.push(linha(t, artistas[i]!.nome, "fa", rnd));
  };
  const afinidade = (t: Torcedor, i: number) =>
    (combina(t, artistas[i]!.generos) ? 4 : 1) *
    (faDeAlgum(t, AMIGOS.get(artistas[i]!.chave)) ? 3 : 1);
  const indices = artistas.map((_, i) => i);

  // 1) o mínimo de cada artista, de preferência com quem ainda não torce por ninguém
  for (const i of ordemPonderada(indices, () => 1, rnd)) {
    const livres = ativos.filter(
      (t) => t.fas.size < MAX_FAS_POR_NPC && podeSerFa(t, artistas[i]!.chave),
    );
    const peso = (t: Torcedor) => afinidade(t, i) * (t.fas.size ? 1 : 20);
    for (const t of ordemPonderada(livres, peso, rnd).slice(0, Math.max(0, MIN_FAS - qtdFas[i]!))) marcarFa(t, i);
  }
  // 2) todo NPC que não é neutro torce por pelo menos um
  for (const t of ordemPonderada(ativos, () => 1, rnd)) {
    if (t.fas.size) continue;
    const peso = (i: number) => Math.max(0.05, cotas[i]! - qtdFas[i]!) * afinidade(t, i);
    marcarFa(t, sortearUm(indices, peso, rnd)!);
  }
  // 3) completa a cota dos grandes
  for (const i of [...indices].sort((x, y) => cotas[y]! - cotas[x]!)) {
    const livres = ativos.filter(
      (t) => t.fas.size < meta.get(t)! && podeSerFa(t, artistas[i]!.chave),
    );
    const falta = Math.max(0, cotas[i]! - qtdFas[i]!);
    for (const t of ordemPonderada(livres, (x) => afinidade(x, i), rnd).slice(0, falta)) {
      marcarFa(t, i);
    }
  }

  // Haters: briga de fã-clube.
  const presentes = new Set(artistas.map((x) => x.chave));
  const rivaisDe = (chave: string) =>
    [...(RIVAIS.get(chave) ?? [])].filter(([nome]) => presentes.has(nome));
  const maiorBriga = (i: number) =>
    Math.max(0, ...rivaisDe(artistas[i]!.chave).map(([, peso]) => peso));
  const fasDosRivais = (i: number) =>
    ativos.filter((t) => rivaisDe(artistas[i]!.chave).some(([rival]) => t.fas.has(rival))).length;
  const qtdDoPrincipal = artistas.map(() => 0);
  // Na principal do jogo, o rival dá o tom: o resto é calculado em cima dos fãs dele.
  const principalDe = (i: number) =>
    rivaisDe(artistas[i]!.chave).find(([, peso]) => peso === PRINCIPAL.peso)?.[0];
  // Ampliação: os haters que já existem e são do fã-clube do rival principal contam para a proporção.
  for (const i of indices) {
    const principal = principalDe(i);
    if (principal)
      qtdDoPrincipal[i] = todos.filter((t) => t.haters.has(artistas[i]!.chave) && t.fas.has(principal)).length;
  }
  const critico = (t: Torcedor) => t.npc.tendencia ** 2;
  const livres = (i: number) =>
    ativos.filter((t) => t.haters.size < MAX_HATERS_POR_NPC && podeSerHater(t, artistas[i]!.chave));
  const marcarHater = (t: Torcedor, i: number) => {
    t.haters.add(artistas[i]!.chave);
    qtdHaters[i] = qtdHaters[i]! + 1;
    saida.push(linha(t, artistas[i]!.nome, "hater", rnd));
  };
  // Sorteia o rival (peso ao quadrado, a maior briga domina) e um fã dele, até chegar em `ate`.
  const puxarDosRivais = (i: number, ate: number) => {
    const principal = principalDe(i);
    while (qtdHaters[i]! < ate) {
      const pool = livres(i);
      const comGente = rivaisDe(artistas[i]!.chave)
        .map(([rival, peso]) => ({ rival, peso, fas: pool.filter((t) => t.fas.has(rival)) }))
        .filter((r) => r.fas.length);
      let escolhido = sortearUm(comGente, (r) => r.peso ** 2, rnd);
      // Acabaram os fãs do rival principal: os outros rivais param em 1 para cada 4.
      const outros = qtdHaters[i]! - qtdDoPrincipal[i]!;
      if (principal && escolhido?.rival !== principal && (outros + 1) * 4 > qtdDoPrincipal[i]!) {
        escolhido = comGente.find((r) => r.rival === principal);
      }
      if (!escolhido) break;
      marcarHater(sortearUm(escolhido.fas, critico, rnd)!, i);
      if (escolhido.rival === principal) qtdDoPrincipal[i] = qtdDoPrincipal[i]! + 1;
    }
  };

  // Primeiro o mínimo de todos, para os grandes não gastarem o fã-clube rival dos pequenos.
  const comRival = indices.filter((i) => rivaisDe(artistas[i]!.chave).length);
  for (const i of [...comRival].sort(
    (x, y) =>
      Number(!!principalDe(y)) - Number(!!principalDe(x)) || fasDosRivais(x) - fasDosRivais(y),
  )) {
    puxarDosRivais(i, MIN_HATERS);
  }
  // Depois a cota de cada um, das maiores brigas para as menores, só com fã-clube rival.
  const cotaHaters = (i: number) => cotaDeHaters(qtdFas[i]!);
  for (const i of [...comRival].sort((x, y) => maiorBriga(y) - maiorBriga(x))) {
    puxarDosRivais(i, cotaHaters(i));
  }
  // Por último, o que faltou (artista sem rival ou fã-clube rival esgotado) vem do resto do elenco,
  // de preferência quem já torce por outro e não curte o gênero.
  for (const i of [...indices].sort((x, y) => qtdFas[y]! - qtdFas[x]!)) {
    const peso = (t: Torcedor) =>
      critico(t) * (combina(t, artistas[i]!.generos) ? 1 : 3) * (t.fas.size ? 2 : 1);
    const faltam = Math.max(0, cotaHaters(i) - qtdHaters[i]!);
    for (const t of ordemPonderada(livres(i), peso, rnd).slice(0, faltam)) marcarHater(t, i);
  }

  return saida;
}

/**
 * Fãs de quem chega depois, na mesma conta da carga: a divisão refeita com ele junto dos artistas
 * que já estão no mapa. Sem a lista deles não há com o que comparar, e fica o mínimo.
 */
function cotaDeNovato(
  relacoes: Relacao[],
  artistas: ArtistaTorcida[],
  seguidores: number,
  elenco: number,
): number {
  const noMapa = new Set(relacoes.map((r) => norm(r.artista)));
  const antigos = artistas.filter((x) => noMapa.has(norm(x.nome)));
  if (!antigos.length) return MIN_FAS;
  const nomes = new Set(antigos.map((x) => norm(x.nome)));
  const vagas = relacoes.filter((r) => r.lado === "fa" && nomes.has(norm(r.artista))).length;
  const cotas = cotasDeFas(
    [...antigos.map((x) => x.seguidores), seguidores],
    vagas,
    tetoDeFas(elenco - Math.round(elenco * FRACAO_NEUTROS)),
  );
  return cotas.at(-1)!;
}

/**
 * Torcida e oposição de quem criou perfil depois da carga: sai primeiro dos neutros e de quem gosta
 * do gênero. Artista que já tem alguma linha no mapa não ganha nada (dá para chamar sempre). Com o
 * elenco inteiro lotado, o mínimo vale mais que o limite por NPC.
 */
export function torcidaParaNovoArtista(a: {
  elenco: NpcElenco[];
  relacoes: Relacao[];
  artista: ArtistaTorcida;
  /** Artistas que já estão no mapa, com os seguidores: é a régua do tamanho da torcida nova. */
  artistas?: ArtistaTorcida[];
  semente: number;
}): Relacao[] {
  const chave = norm(a.artista.nome);
  if (a.relacoes.some((r) => norm(r.artista) === chave)) return [];

  const porId = new Map(a.elenco.map((p) => [p.id, torcedor(p)]));
  for (const r of a.relacoes) {
    const t = porId.get(r.npc_id);
    if (r.lado === "fa") t?.fas.add(norm(r.artista));
    else if (r.lado === "hater") t?.haters.add(norm(r.artista));
  }
  // A semente mistura o nome: cada artista novo sorteia gente diferente.
  const rnd = mulberry32(
    [...chave].reduce((h, c) => Math.imul(h ^ c.codePointAt(0)!, 16777619), a.semente),
  );
  const todos = [...porId.values()].sort((x, y) => (x.npc.id < y.npc.id ? -1 : 1));
  const generos = generosDe([a.artista.genero]);
  // Calculada uma vez por NPC (no comparador da ordenação sairia caro).
  const preferencia = new Map(
    todos.map((t) => [t, (!t.fas.size && !t.haters.size ? 2 : 0) + (combina(t, generos) ? 1 : 0)]),
  );
  // Ordenação estável: sorteia e depois agrupa por preferência.
  const emOrdem = (lista: Torcedor[], peso: (t: Torcedor) => number) =>
    ordemPonderada(lista, peso, rnd).sort((x, y) => preferencia.get(y)! - preferencia.get(x)!);

  const cotaFas = cotaDeNovato(a.relacoes, a.artistas ?? [], a.artista.seguidores, todos.length);
  const cotaHaters = cotaDeHaters(cotaFas);

  const saida: Relacao[] = [];
  const marcar = (t: Torcedor, lado: "fa" | "hater") => {
    (lado === "fa" ? t.fas : t.haters).add(chave);
    saida.push(linha(t, a.artista.nome, lado, rnd));
  };

  const podemFa = todos.filter((t) => podeSerFa(t, chave));
  let fas = emOrdem(
    podemFa.filter((t) => t.fas.size < MAX_FAS_POR_NPC),
    () => 1,
  ).slice(0, cotaFas);
  if (fas.length < MIN_FAS) {
    const lotados = emOrdem(
      podemFa.filter((t) => t.fas.size >= MAX_FAS_POR_NPC),
      () => 1,
    );
    fas = [...fas, ...lotados.slice(0, MIN_FAS - fas.length)];
  }
  for (const t of fas) marcar(t, "fa");

  const podemHater = todos.filter((t) => podeSerHater(t, chave));
  const critico = (t: Torcedor) => t.npc.tendencia ** 2;
  // Fã-clube rival primeiro, quando o artista novo tem rivalidade registrada.
  const rivais = RIVAIS.get(chave);
  const ordenar = (lista: Torcedor[]) =>
    emOrdem(lista, critico).sort(
      (x, y) => Number(faDeAlgum(y, rivais)) - Number(faDeAlgum(x, rivais)),
    );
  let haters = ordenar(podemHater.filter((t) => t.haters.size < MAX_HATERS_POR_NPC)).slice(
    0,
    cotaHaters,
  );
  if (haters.length < MIN_HATERS) {
    const lotados = ordenar(podemHater.filter((t) => t.haters.size >= MAX_HATERS_POR_NPC));
    haters = [...haters, ...lotados.slice(0, MIN_HATERS - haters.length)];
  }
  for (const t of haters) marcar(t, "hater");

  return saida;
}
