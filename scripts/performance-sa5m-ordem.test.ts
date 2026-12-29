/**
 * A peca da SA5M tem de percorrer a coreografia em ordem.
 *
 * O pedido do dono: "como tem partes dancantes, tambem foca em trazer essa
 * sequencia. a coreografia precisa ser encaixada de alguma forma, mas as
 * ordens nao podem se atrapalhar." Um agendador que escolhe pelo pedaco mais
 * antigo — o que resolveu a performance anterior, onde faltava material —
 * espalha os passos ao acaso pela peca. Aqui sobra material, e o motor anda
 * com um ponteiro que nunca recua alem de ATRAS segundos.
 */
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PLANOS, pedacos, util } from "./performance/sa5m/catalogo";
import { montar, extensao, ATRAS, MIN_SEG, type Frases, type Ritmo } from "./performance/sa5m/montar";

const frases = JSON.parse(
  readFileSync(join(import.meta.dir, "performance/sa5m/dados/frases.json"), "utf8"),
) as Frases;

const ritmo = JSON.parse(
  readFileSync(join(import.meta.dir, "performance/sa5m/dados/ritmo.json"), "utf8"),
) as Ritmo;

const pecas = pedacos();
const cortes = montar(frases, pecas, 30, ritmo);

test("a peca cobre a musica inteira, sem buraco nem sobra", () => {
  expect(cortes.length).toBeGreaterThan(40);
  expect(cortes[0]!.t).toBe(0);
  const fim = cortes.at(-1)!;
  expect(fim.t + fim.dur).toBeCloseTo(frases.dur, 1);
  for (let i = 1; i < cortes.length; i++) {
    const anterior = cortes[i - 1]!;
    expect(cortes[i]!.t).toBeCloseTo(anterior.t + anterior.dur, 5);
  }
});

test("a coreografia nunca anda para tras alem do permitido", () => {
  let maisLonge = -Infinity;
  for (const c of cortes) {
    expect(c.fonte).toBeGreaterThanOrEqual(maisLonge - ATRAS - 1e-6);
    maisLonge = Math.max(maisLonge, c.fonte);
  }
});

test("a peca avanca de ponta a ponta do material", () => {
  const [a, z] = extensao();
  const primeiroTerco = cortes.slice(0, Math.floor(cortes.length / 3));
  const ultimoTerco = cortes.slice(-Math.floor(cortes.length / 3));
  // O comeco da peca mora no comeco do video e o fim no fim: nao e so que a
  // ordem se mantem, e que a peca percorre a coreografia toda.
  expect(Math.min(...primeiroTerco.map((c) => c.fonte))).toBeLessThan(a + 15);
  expect(Math.max(...ultimoTerco.map((c) => c.fonte))).toBeGreaterThan(z - 15);
  expect(Math.max(...primeiroTerco.map((c) => c.fonte))).toBeLessThan(
    Math.min(...ultimoTerco.map((c) => c.fonte)) + ATRAS,
  );
});

test("nenhum corte sai de plano proibido nem de fora da janela limpa", () => {
  const fora = new Set(PLANOS.filter((p) => p.tipo === "fora").map((p) => p.i));
  for (const c of cortes) {
    expect(fora.has(c.plano)).toBe(false);
    const entradas = PLANOS.filter((p) => p.i === c.plano);
    expect(entradas.length).toBeGreaterThan(0);
    const cabe = entradas.some((p) => {
      const [a, z] = util(p);
      return c.fonte >= a - 1e-6 && c.fonte + c.dur <= z + 1e-6;
    });
    expect(cabe).toBe(true);
  }
});

test("nenhum corte vira lasca", () => {
  for (const c of cortes) expect(c.dur).toBeGreaterThanOrEqual(MIN_SEG - 1e-6);
});

test("a fusao so acontece onde ha material para ela", () => {
  for (let i = 1; i < cortes.length; i++) {
    const c = cortes[i]!;
    if (c.fusao === 0) continue;
    const anterior = cortes[i - 1]!;
    expect(c.plano).toBe(anterior.plano);
    const entradas = PLANOS.filter((p) => p.i === c.plano);
    const ate = Math.max(...entradas.map((p) => util(p)[1]));
    // A fusao le quadros depois do fim do corte anterior: eles tem de existir.
    expect(anterior.fonte + anterior.dur + c.fusao / 30).toBeLessThanOrEqual(ate + 1e-6);
  }
});

test("a lista de cortes nao carrega texto livre", () => {
  // O protetor da regra de conteudo e invertido: em vez de procurar uma lista
  // de nomes proibidos — o que exigiria escreve-los — exige que a saida do
  // motor seja so numero.
  for (const c of cortes) {
    for (const v of Object.values(c)) expect(typeof v).toBe("number");
  }
});

test("a peca termina no plano de fecho, uma vez so", () => {
  const ultimo = cortes.at(-1)!;
  const fecho = pecas.at(-1)!;
  expect(ultimo.plano).toBe(fecho.plano);
  expect(ultimo.fonte).toBeCloseTo(fecho.inicio, 2);
  expect(ultimo.dur).toBeGreaterThanOrEqual(MIN_SEG - 1e-6);
  // Guardado para o fim: nao aparece antes, senao a pose de encerramento vira
  // mais um plano qualquer no meio da peca.
  expect(cortes.filter((c) => c.plano === fecho.plano).length).toBe(1);
});

test("o material e usado largo, nao concentrado", () => {
  const uso = new Map<string, number>();
  for (const c of cortes) {
    const k = `${c.plano}@${c.fonte.toFixed(2)}`;
    uso.set(k, (uso.get(k) ?? 0) + 1);
  }
  // Com 1,25x de material sobrando, concentrar e sinal de que o ponteiro
  // travou: foi o que aconteceu quando a janela de busca nao tinha teto.
  expect(Math.max(...uso.values())).toBeLessThanOrEqual(6);
  expect(uso.size).toBeGreaterThan(pecas.length * 0.8);
  expect(new Set(cortes.map((c) => c.plano)).size).toBeGreaterThanOrEqual(30);
});

test("a peca nao balanca entre dois planos", () => {
  // No fim do material sobravam dois closes quase iguais dentro da janela, e
  // a regra de "nao tres cortes seguidos do mesmo plano" nao ve vaivem: a
  // peca passou quinze segundos alternando p33/p34, que le como a imagem
  // pulando dentro de si.
  let maior = 0;
  for (let i = 2; i < cortes.length; i++) {
    let n = 0;
    let j = i;
    while (j >= 2 && cortes[j]!.plano === cortes[j - 2]!.plano && cortes[j]!.plano !== cortes[j - 1]!.plano) {
      n++;
      j--;
    }
    maior = Math.max(maior, n + 2);
  }
  expect(maior).toBeLessThanOrEqual(4);
});

test("toda emenda cai na grade da batida", () => {
  // O dono: "ainda tem cortes bruscos". Numa musica dancante o corte que nao
  // cai no compasso le como tropeco, por mais bem escolhido que seja o plano.
  // O ritmo ja estava medido e o motor nao o usava: cortava pelo tamanho do
  // pedaco. Mediana de 113 ms fora da meia batida, 28 emendas de 100 perto
  // dela.
  const meia = 30 / (ritmo.bpm / 60) / 2;
  const fora = cortes.slice(1).map((c) => {
    const q = c.t * 30 - ritmo.t0 * 30;
    return Math.abs(q - Math.round(q / meia) * meia) / 30;
  });
  // Um quadro (33 ms) e o passo mais fino que existe: a grade nao cai em
  // quadro inteiro, entao a emenda fica no quadro vizinho ao ponto exato.
  const certas = fora.filter((d) => d <= 1 / 30 + 1e-6).length;
  // A excecao, nomeada: a peca abre no primeiro plano do palco, que tem 0,9 s
  // uteis — menos do que o passo da grade (1,43 s entre dois pontos que
  // respeitem o corte minimo). Um plano mais curto do que o passo nao tem onde
  // encaixar, e abrir com outro plano seria comecar a coreografia no meio.
  expect(fora.length - certas).toBeLessThanOrEqual(1);
  // E mesmo essa fica dentro de meia batida.
  expect(Math.max(...fora)).toBeLessThan(30 / (ritmo.bpm / 60) / 2 / 30);
});

test("a coreografia nao recua mais do que um compasso", () => {
  // Sete segundos sao quatro compassos nesta musica: uma frase inteira de
  // coreografia repetindo fora de ordem, que foi a outra queixa do dono.
  let maisLonge = -Infinity;
  let pior = 0;
  for (const c of cortes) {
    if (c.fonte < maisLonge) pior = Math.max(pior, maisLonge - c.fonte);
    maisLonge = Math.max(maisLonge, c.fonte);
  }
  expect(pior).toBeLessThanOrEqual(ATRAS + 1e-9);
  expect(ATRAS).toBeLessThanOrEqual(3.5);
});
