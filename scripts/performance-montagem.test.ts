import { test, expect } from "bun:test";
import planosJson from "./performance/dados/planos.json";
import frasesJson from "./performance/dados/frases-v2.json";
import { pedacos, PLANOS, APARA } from "./performance/catalogo";
import { cortesClaraKant } from "./performance/render";
import { comandoFfmpeg, comandosEmBlocos } from "./performance/render";
import { montar, pontoDaVirada, type Corte, type Frases, FUSAO } from "./performance/montar";

const planos = planosJson as number[][];
const frases = frasesJson as Frases;
const FPS = 30;
const plan = () => montar(frases, pedacos(planos), FPS);
const peca = (c: Corte) => pedacos(planos).find((p) => p.plano === c.plano)!;

test("a peca cobre a musica inteira, sem buraco nem sobreposicao", () => {
  const C = plan();
  expect(C[0]!.t).toBe(0);
  for (let i = 1; i < C.length; i++)
    expect(C[i]!.t).toBeCloseTo(C[i - 1]!.t + C[i - 1]!.dur, 6);
  const fim = C.at(-1)!.t + C.at(-1)!.dur;
  expect(fim).toBeGreaterThanOrEqual(frases.dur - 1 / FPS); // Review Focus 2
});

test("frase cantada mostra ela; buraco sem voz mostra cena ao redor", () => {
  const C = plan();
  const em = (t: number) => C.find((c) => t >= c.t && t < c.t + c.dur)!;
  for (const [a, b] of frases.frases.filter(([a, b]) => b - a < 6))
    expect(peca(em((a + b) / 2)).tipo).toBe("canto");
  for (const [a, b] of frases.vazios.filter(([a, b]) => b - a >= 2)) {
    const c = em((a + b) / 2);
    // A unica excecao e o gesto de ela levantar do piano, que por projeto cai
    // num silencio: ela nao esta cantando ali, esta mudando de lugar.
    if (pedacos(planosJson as number[][]).some((p) => p.vira && p.plano === c.plano && Math.abs(p.inicio - c.fonte) < 0.01)) continue;
    expect(peca(c).tipo).toBe("aoRedor");
  }
});

// Um limite de frase como 76,09 s nao cai em quadro: na grade de 30 fps ele
// vira 76,10, e o corte anterior termina ali. Sobreposicao menor do que um
// quadro e a grade, nao um corte dentro da frase.
const QUADRO = 1 / FPS;
const dentroDe = (C: Corte[], a: number, b: number) =>
  C.filter((c) => c.t + c.dur > a + QUADRO && c.t < b - QUADRO);

test("frase longa quebra, e no maximo um pedaco dela e cena ao redor", () => {
  const C = plan();
  for (const [a, b] of frases.frases.filter(([a, b]) => b - a > 6)) {
    const dentro = dentroDe(C, a, b);
    expect(dentro.length).toBeGreaterThanOrEqual(2);
    expect(dentro.filter((c) => peca(c).tipo === "aoRedor").length).toBeLessThanOrEqual(1);
  }
});

test("boca legivel so em nota sustentada", () => {
  // Com a mesma folga de um quadro que `dentroDe` usa acima: a frase que
  // comeca em 244,74 s nao cai em quadro, e o corte que a abre comeca em
  // 244,733 — dez milissegundos antes, por arredondamento da grade, nao por
  // estar fora da frase.
  const longa = (t: number) =>
    frases.frases.some(([a, b]) => t >= a - QUADRO && t < b && b - a >= 3);
  for (const c of plan()) if (peca(c).boca === "sustentada") expect(longa(c.t)).toBe(true);
});

test("repetir pode; repetir em padrao nao", () => {
  const C = plan();
  const chave = (c: Corte) => `${c.plano}@${c.fonte.toFixed(2)}`;
  const visto = new Map<string, number>();
  const dists: number[] = [];
  for (const c of C) {
    const antes = visto.get(chave(c));
    // O piso caiu de 14 s para 6,5 quando a peca passou a respeitar onde ela
    // esta: cada ato escolhe so entre os planos daquele momento. Mas piso nao
    // e a regra — o que diz se a peca parece um loop e a MEDIANA, conferida
    // logo abaixo, e quantos reusos chegam perto do piso.
    if (antes !== undefined) {
      expect(c.t - antes).toBeGreaterThanOrEqual(6.5);
      dists.push(c.t - antes);
    }
    visto.set(chave(c), c.t);
  }
  const pares = C.slice(1).map((c, i) => `${chave(C[i]!)}>${chave(c)}`);
  expect(new Set(pares).size).toBe(pares.length);
  // Metade dos reusos tem de estar longe de verdade, e quase nenhum no piso.
  dists.sort((a, b) => a - b);
  expect(dists.length).toBeGreaterThan(80);
  expect(dists[Math.floor(dists.length / 2)]!, "mediana de distancia").toBeGreaterThanOrEqual(18);
  expect(dists.filter((d) => d < 10).length, "reusos quase colados").toBeLessThanOrEqual(8);
});

// Review Focus 3: arredondamento para quadro inteiro nao pode abrir buraco
test("todo corte cai em quadro inteiro e nada se perde no arredondamento", () => {
  for (const c of plan()) {
    expect(Math.abs(c.t * FPS - Math.round(c.t * FPS))).toBeLessThan(1e-6);
    expect(Math.abs(c.dur * FPS - Math.round(c.dur * FPS))).toBeLessThan(1e-6);
    expect(c.dur).toBeGreaterThanOrEqual(8 / FPS);
  }
});

// Review Focus 1: sem pedaco elegivel, afrouxa a janela em vez de travar
test("afrouxa a janela quando nao sobra pedaco, e nunca devolve buraco", () => {
  const P = pedacos(planos);
  const C = montar(frases, [...P.filter((p) => p.tipo === "canto").slice(0, 2),
    ...P.filter((p) => p.tipo === "aoRedor").slice(0, 2)], FPS, 20);
  expect(C.length).toBeGreaterThan(0);
  for (let i = 1; i < C.length; i++)
    expect(C[i]!.t).toBeCloseTo(C[i - 1]!.t + C[i - 1]!.dur, 6);
});

test("fusao so onde ha material para fundir, corte seco no resto", () => {
  const C = plan();
  // A fusao vale o que a apara garante, nao o FUSAO cru: o material depois do
  // fim de um pedaco e so APARA, e 8 quadros nao cabem em 0,2 s a 30 fps.
  // A fusao nao tem mais valor fixo: ela vale o material que de fato sobrou
  // depois do corte anterior, que cresce quando aquele corte encolheu para nao
  // deixar lasca. O teto continua sendo FUSAO, e o piso de quem funde, 1.
  for (let i = 0; i < C.length; i++) {
    expect(C[i]!.fusao).toBeGreaterThanOrEqual(0);
    expect(C[i]!.fusao).toBeLessThanOrEqual(FUSAO);
    // Fundir exige imagem parecida dos dois lados E material entre os dois
    // trechos. So o salto dentro do mesmo plano tem as duas coisas.
    if (C[i]!.fusao > 0) expect(C[i - 1]!.plano).toBe(C[i]!.plano);
  }
  expect(C[0]!.fusao).toBe(0);
});

// Anti-meta do design: dois pedacos vizinhos do mesmo plano colados viram salto
// dentro da mesma imagem, nao corte
test("pedacos vizinhos do mesmo plano nunca entram colados", () => {
  const C = plan();
  for (let i = 1; i < C.length; i++)
    if (C[i]!.plano === C[i - 1]!.plano)
      expect(Math.abs(C[i]!.fonte - (C[i - 1]!.fonte + C[i - 1]!.dur))).toBeGreaterThan(0.5);
});

// Anti-meta do design: "o fim nao pode ser sobra"
test("a frase final recebe os planos fortes", () => {
  const [a, b] = frases.frases.at(-1)!;
  const fortes = dentroDe(plan(), a, b).filter((c) => c.plano === 17 || c.plano === 21);
  expect(fortes.length).toBeGreaterThanOrEqual(1);
});

// Global Constraint: nenhum nome real, marca ou referencia vaza para o que o
// git guarda. Em vez de procurar os nomes proibidos (que teria de escreve-los
// aqui), exige que a lista de cortes nao tenha texto livre nenhum.
test("a lista de cortes nao carrega texto livre", () => {
  for (const c of plan())
    for (const [k, v] of Object.entries(c))
      expect(typeof v, `campo ${k}`).toBe("number");
});

// ------------------------------------------------------------ render (tarefa 5)

test("o encode respeita as regras globais", () => {
  const a = comandoFfmpeg(plan(), "v.mp4", "m.m4a", "s.mp4").join(" ");
  expect(a).toContain("-map_metadata -1");
  expect(a).toContain("-color_range tv");
  expect(a).toContain("out_range=tv");
  expect(a).toContain(".parte.mp4"); // nunca grava direto no final
  expect(a).toMatch(/loudnorm|I=-1[4-7]/);
  expect(a).toContain("1920:1080");
  expect(a).toContain("fps=30");
});

// Review Focus 5: video e audio tem de ter a mesma duracao
test("a soma dos cortes bate com a duracao da musica", () => {
  const total = plan().reduce((s, c) => s + c.dur, 0);
  expect(Math.abs(total - frases.dur)).toBeLessThan(1 / 30);
});

// A conferencia de marca que nao depende de olho: todo quadro que entra sai de
// um plano liberado, e o plano de marca movel sai de dentro da janela limpa.
test("nenhum corte sai de plano proibido nem de fora da janela limpa", () => {
  for (const c of plan()) {
    // Um plano pode ter mais de uma entrada: o p10 se parte na virada, e cada
    // metade tem a sua janela. O corte tem de caber em UMA delas.
    const todas = PLANOS.filter((x) => x.i === c.plano);
    expect(todas.length, `plano ${c.plano}`).toBeGreaterThan(0);
    expect(todas.some((x) => x.tipo !== "fora"), `plano ${c.plano}`).toBe(true);
    const comJanela = todas.filter((x) => x.janela);
    if (comJanela.length) {
      const cabe = comJanela.some(
        (x) => c.fonte >= x.janela![0] - 1e-9 && c.fonte + c.dur <= x.janela![1] + 1e-9,
      );
      expect(cabe, `corte p${c.plano} ${c.fonte.toFixed(2)}+${c.dur.toFixed(2)}`).toBe(true);
    }
  }
});

// A fusao estende o corte anterior 8 quadros dentro do proprio plano, para a
// duracao total nao mudar. Esses quadros tem de existir mesmo.
test("toda fusao tem material de sobra dentro do plano", () => {
  const C = plan();
  for (let i = 1; i < C.length; i++) {
    if (C[i]!.fusao === 0) continue;
    const linha = planos[C[i - 1]!.plano] as [number, number];
    const prev = C[i - 1]!;
    const p =
      PLANOS.filter((x) => x.i === prev.plano).find(
        (x) =>
          !x.janela ||
          (prev.fonte >= x.janela[0] - 1e-9 && prev.fonte + prev.dur <= x.janela[1] + 1e-9),
      ) ?? PLANOS.find((x) => x.i === prev.plano)!;
    const fim = p.janela ? p.janela[1] : linha[0] + linha[1];
    expect(C[i - 1]!.fonte + C[i - 1]!.dur + C[i]!.fusao / FPS).toBeLessThanOrEqual(fim);
  }
});

// Medido no primeiro render: 7755 quadros para uma lista de 7754. A fonte roda
// a 25 fps e a saida a 30, entao cada clipe erra ate um quadro na conversao —
// e o erro NAO acumula (130 clipes deram +1 no total, nao +130). Mesmo assim o
// arquivo tem de ter o comprimento da musica, senao o fim some ou sobra.
test("o encode fixa o numero de quadros pela lista de cortes", () => {
  const C = plan();
  const quadros = Math.round(C.reduce((s, c) => s + c.dur, 0) * FPS);
  const a = comandoFfmpeg(C, "v.mp4", "m.m4a", "s.mp4");
  expect(a).toContain("-frames:v");
  expect(a[a.indexOf("-frames:v") + 1]).toBe(String(quadros));
});

test("o encode nao deixa nem a tag de quem encodou", () => {
  const a = comandoFfmpeg(plan(), "v.mp4", "m.m4a", "s.mp4").join(" ");
  expect(a).toContain("-fflags +bitexact");
  expect(a).toContain("-map_metadata:s:v -1");
  expect(a).toContain("-map_metadata:s:a -1");
});

// ------------------------------------------------- achados da revisao final

// O design poe ALVO e fps "no alto do script, para re-rodar sem reescrever
// nada". Entao a regra que nunca cede — nenhum quadro de plano proibido — tem
// de valer em QUALQUER ajuste dos dois, nao so no que esta gravado hoje.
test("nenhum corte le quadro fora da regiao liberada, em qualquer ALVO e fps", () => {
  for (const alvo of [2.0, 2.2, 2.4, 2.6, 2.8, 3.0, 3.2])
    for (const fps of [25, 30]) {
      const P = pedacos(planos, alvo);
      for (const c of montar(frases, P, fps)) {
        const [ini, dur] = planos[c.plano] as [number, number];
        const onde = `alvo ${alvo} fps ${fps} plano ${c.plano} t=${c.t.toFixed(2)}`;
        // A entrada do catalogo que cobre este corte (um plano pode ter duas).
        const p =
          PLANOS.filter((x) => x.i === c.plano).find(
            (x) =>
              !x.janela ||
              (c.fonte >= x.janela[0] - 1e-9 && c.fonte + c.dur <= x.janela[1] + 1e-9),
          ) ?? PLANOS.find((x) => x.i === c.plano)!;
        expect(c.fonte, onde).toBeGreaterThanOrEqual((p.janela?.[0] ?? ini + APARA) - 1e-9);
        expect(c.fonte + c.dur, onde).toBeLessThanOrEqual(
          (p.janela?.[1] ?? ini + dur - APARA) + 1e-9,
        );
      }
    }
});

// Uma lasca de 0,27 s entre cortes de 1 a 3,8 s nao le como corte, le como
// defeito.
// A musica tem uma frase de 0,65 s, e mostra-la por 0,63 s e o certo. O que
// nao pode e corte curto que seja sobra de divisao, e nao a propria frase.
test("corte curto so onde a propria frase e curta", () => {
  for (const c of plan().filter((c) => c.dur < 0.8 - 1e-9)) {
    const fr = frases.frases.find(([a, b]) => c.t >= a - 0.05 && c.t < b);
    const onde = `t=${c.t.toFixed(2)} dur=${c.dur.toFixed(2)}`;
    expect(fr, `${onde}: corte curto fora de frase curta`).toBeDefined();
    expect(fr![1] - fr![0], onde).toBeLessThan(0.8);
  }
});

// Anti-meta do design: "nao e um angulo voltar — e ele voltar sempre depois do
// mesmo vizinho. A ordem tem de variar". Alivio sempre no mesmo lugar da frase
// e padrao do mesmo jeito.
test("o alivio dentro de frase longa nao cai sempre na mesma posicao", () => {
  const C = plan();
  const pos = new Set<number>();
  for (const [a, b] of frases.frases.filter(([a, b]) => b - a > 6)) {
    const i = dentroDe(C, a, b).findIndex((c) => peca(c).tipo === "aoRedor");
    if (i >= 0) pos.add(i);
  }
  expect(pos.size).toBeGreaterThanOrEqual(2);
});

// Dois pedacos do mesmo plano seguidos ja sao um salto dentro da mesma imagem;
// quatro seguidos sao a imagem pulando para a frente e para tras dentro de si.
test("nao mais de dois cortes seguidos do mesmo plano", () => {
  const C = plan();
  let corrida = 1;
  for (let i = 1; i < C.length; i++) {
    corrida = C[i]!.plano === C[i - 1]!.plano ? corrida + 1 : 1;
    expect(corrida, `t=${C[i]!.t.toFixed(2)} plano ${C[i]!.plano}`).toBeLessThanOrEqual(2);
  }
});

test("a repeticao fica no piso que o material limpo permite", () => {
  // O pedido foi "menos repeticao". Nao da, e o numero diz por que: o video
  // base tem 108 s, dos quais 64 s entram no catalogo (os outros 44 s sao os
  // cinco planos com marca de empresa, que a regra do dono mantem fora), para
  // cobrir 256 s de musica. Cada pedaco PRECISA entrar cerca de cinco vezes.
  //
  // Um teto por plano foi tentado e PIOROU: redistribuir o tempo empurrou os
  // pedacos a voltar mais (de 6x para 7x no pior caso) sem mexer na media. O
  // que disfarca a repeticao aqui e o zoom, nao o agendador.
  //
  // Este teste trava o piso: se alguem reduzir o catalogo, a conta estoura.
  const C = cortesClaraKant();
  const vezes = new Map<string, number>();
  for (const c of C) {
    const k = `${c.plano}@${c.fonte.toFixed(2)}`;
    vezes.set(k, (vezes.get(k) ?? 0) + 1);
  }
  const media = C.length / vezes.size;
  expect(media, `media de ${media.toFixed(1)}x por pedaco`).toBeLessThanOrEqual(5.5);
  const pior = Math.max(...vezes.values());
  expect(pior, `um pedaco volta ${pior}x`).toBeLessThanOrEqual(7);
});


test("cada corte anima o enquadramento, e o sentido alterna", () => {
  // A peca nao tinha movimento nenhum: 133 cortes secos de uma imagem parada.
  // Com 26 pedacos cobrindo 256 s, cada pedaco volta cinco vezes, e o que
  // disfarca isso e a camera nao ficar imovel em todas elas.
  const f = comandoFfmpeg(plan(), "v.mp4", "m.m4a", "s.mp4").join(" ");
  // `includes`, nao `startsWith`: o primeiro clipe vem colado a flag
  // -filter_complex no join, e startsWith o descartava em silencio.
  const clipes = f.split(";").filter((x) => x.includes("[0:v]trim="));
  expect(clipes.length, "nenhum clipe de imagem no filtro").toBeGreaterThan(50);
  for (const c of clipes) {
    expect(c, "corte sem rampa animada").toMatch(/eval=frame|zoompan/);
  }
  // Sentido alternado, pelo indice do corte que o rotulo carrega: dois cortes
  // vizinhos nunca abrem para o mesmo lado.
  const de = (c: string) => Number(c.match(/scale=w='ceil\(1920\*\(([\d.]+)\+/)![1]);
  const idx = (c: string) => Number(c.match(/\[v(\d+)\]$/)![1]);
  for (const c of clipes) {
    const esperado = idx(c) % 2 === 0 ? 1 : 1.06;
    expect(de(c), `o corte ${idx(c)} abre no lado errado`).toBeCloseTo(esperado, 3);
  }
});

test("a peca sai em blocos, e nenhuma fronteira parte uma fusao", () => {
  // Um grafo unico com os 133 cortes chegou a 13,4 GB e foi morto pelo kernel
  // assim que a rampa de zoom entrou: `scale` com eval=frame guarda estado por
  // clipe. A peca passa a sair em blocos, juntados sem recodificar.
  //
  // A fronteira nunca pode cair dentro de um grupo fundido: os dois lados de
  // um xfade tem de estar no mesmo grafo, senao a fusao nao acontece e a
  // duracao do bloco muda.
  const C = cortesClaraKant();
  const r = comandosEmBlocos(C, "v.mp4", "m.m4a", "s.mp4");
  expect(r.blocos.length, "deveria haver mais de um bloco").toBeGreaterThan(1);
  for (const k of r.fronteiras) {
    expect(C[k]?.fusao ?? 0, `a fronteira em ${k} cai dentro de uma fusao`).toBe(0);
  }
  // Juntos, os blocos cobrem todos os cortes, sem sobra nem falta.
  const soma = r.fronteiras
    .concat([C.length])
    .map((f, i, a) => f - (i === 0 ? 0 : a[i - 1]!))
    .reduce((s, n) => s + n, 0);
  expect(soma, "os blocos nao cobrem a peca inteira").toBe(C.length);
});

test("o audio sai na taxa de video, nao na que o loudnorm deixa", () => {
  // `loudnorm` reamostra internamente e arrasta a taxa para a saida: as duas
  // pecas ja entregues sairam com AAC a 96 kHz, o dobro do que a fonte tem
  // (44,1 kHz), sem ganho nenhum e fora do que alguns tocadores aceitam.
  const r = comandosEmBlocos(cortesClaraKant(), "v.mp4", "m.m4a", "s.mp4");
  const i = r.concat.indexOf("-ar");
  expect(i, "o comando nao fixa a taxa de amostragem").toBeGreaterThan(-1);
  expect(r.concat[i + 1]).toBe("48000");
});

// --- Continuidade de cena: onde ela esta, e a ordem em que isso muda ---

test("ela nunca volta ao piano depois de levantar", () => {
  const P = pedacos(planosJson as number[][]);
  const vira = pontoDaVirada(frases, P);
  const C = cortesClaraKant();
  const mom = (c: { plano: number; fonte: number }) =>
    P.find((p) => p.plano === c.plano && Math.abs(p.inicio - c.fonte) < 0.01)?.momento;

  const sentada = C.filter((c) => mom(c) === 1);
  const empe = C.filter((c) => mom(c) === 2);
  expect(sentada.length).toBeGreaterThan(5);
  expect(empe.length).toBeGreaterThan(5);
  // O ultimo corte dela sentada vem antes do primeiro dela em pe.
  expect(sentada.at(-1)!.t).toBeLessThan(empe[0]!.t);
  // E nenhum dos dois cruza a virada.
  for (const c of sentada) expect(c.t).toBeLessThan(vira + 0.001);
  for (const c of empe) expect(c.t + c.dur).toBeGreaterThan(vira - 0.001);
});

test("a peca mostra ela levantando, uma vez so", () => {
  const P = pedacos(planosJson as number[][]);
  const C = cortesClaraKant();
  const viradas = C.filter((c) =>
    P.some((p) => p.vira && p.plano === c.plano && Math.abs(p.inicio - c.fonte) < 0.01),
  );
  expect(viradas).toHaveLength(1);
  // Ela levanta na fronteira, nao no meio de um dos dois lados.
  const vira = pontoDaVirada(frases, P);
  expect(Math.abs(viradas[0]!.t - vira)).toBeLessThan(3.5);
});

// O sol se poe durante o video base. Medida a temperatura de cada plano pelo
// quanto o vermelho passa do azul, ha um salto: os dois primeiros dao +0,65 e
// +0,66, e o proximo mais quente ja cai para +0,33 — a mesma faixa de um plano
// dela no fim da peca. Trazer aquele sol de volta no meio e voltar no tempo: o
// mesmo erro da cantora voltando ao piano, na luz em vez da posicao.
test("respiro dourado so na abertura, antes de a voz entrar", () => {
  const P = pedacos(planosJson as number[][]);
  const abre = frases.frases[0]![0];
  const quentes = new Set(
    P.filter((p) => p.so === "abertura").map((p) => p.plano),
  );
  expect(quentes).toEqual(new Set([0, 1]));
  for (const c of cortesClaraKant())
    if (quentes.has(c.plano))
      expect(c.t, `p${c.plano} em ${c.t.toFixed(1)}s`).toBeLessThan(abre);
});
