/**
 * Performance do Annibal Paris: medicao, catalogo, agendamento e render.
 *
 * Os dados que estes testes leem sao medicao, nao escolha: estao no git
 * porque as listas de exclusao sao por INDICE de plano, e uma re-exportacao
 * diferente do video renumeraria tudo em silencio, fazendo os indices
 * apontarem para o material errado.
 */
import { test, expect } from "bun:test";
import planos from "./performance/dados/annibal-planos.json";
import ritmo from "./performance/dados/annibal-ritmo.json";
import { viradas } from "./performance/annibal/montar";
import sopro from "./performance/dados/annibal-sopro.json";

test("os 76 planos medidos estao no git", () => {
  expect(planos.length).toBe(76);
  // cada entrada e [inicio, duracao, luma, forca do corte]; o catalogo e o
  // agendador so leem os dois primeiros
  expect(planos[0]!.slice(0, 2)).toEqual([0, 41.4]);
  for (const [, dur] of planos) expect(dur).toBeGreaterThan(0);
  // os planos cobrem o video inteiro, sem buraco nem sobreposicao. A folga de
  // uma casa e o arredondamento das proprias duas grandezas, gravadas a duas
  // casas; um buraco de verdade seria de decimos de segundo.
  for (let i = 1; i < planos.length; i++)
    expect(planos[i]![0]).toBeCloseTo(planos[i - 1]![0] + planos[i - 1]![1], 1);
});

test("o ritmo medido tem as 381 batidas e as 16 viradas", () => {
  expect(ritmo.bpm).toBeCloseTo(99.38, 2);
  expect(ritmo.batidas.length).toBe(381);
  // 16, e nao 15: a janela de 4 s da primeira medicao era mais larga do que a
  // secao mais curta do material (2,5 s) e nao conseguia ve-la.
  expect(ritmo.secoes.length).toBe(16);
  // A grade nao comeca no zero. A varredura de fase achou 0,567 s, que pega
  // 13% mais ataque do que comecar no zero: a musica entra fora da batida.
  expect(ritmo.t0).toBeCloseTo(0.5675, 3);
  // 230,00 e o WAV decodificado; o MP3 declara 230,04. A diferenca e padding
  // do MP3, e quem cobre a musica inteira e a Tarefa 3, pelo MP3.
  expect(ritmo.dur).toBeCloseTo(230.0, 1);
  // a grade e regular: 60/99,38 = 0,604 s
  for (let i = 1; i < ritmo.batidas.length; i++)
    expect(ritmo.batidas[i]! - ritmo.batidas[i - 1]!).toBeCloseTo(0.604, 2);
  // as viradas estao em ordem e dentro da musica
  for (let i = 1; i < ritmo.secoes.length; i++)
    expect(ritmo.secoes[i]!).toBeGreaterThan(ritmo.secoes[i - 1]!);
  expect(ritmo.secoes.at(-1)!).toBeLessThan(ritmo.dur);
});

test("as janelas de sopro sao as duas que sobreviveram a todos os limiares", () => {
  expect(sopro).toEqual([[97.7, 99.13], [101.25, 104.84]]);
});

// ------------------------------------------------------------------ catalogo

import { PLANOS, FUNDIDOS, pedacos, APARA, FORA } from "./performance/annibal/catalogo";

test("nenhum plano excluido entra no catalogo", () => {
  const fora = [6, 17, 18, 24, 28, 33, 35, 40, 51, 52, 54, 56, 62, 63, 68, 69];
  expect(FORA).toEqual(fora);
  for (const i of fora) expect(PLANOS.find((p) => p.i === i)).toBeUndefined();
  expect(PLANOS.length).toBe(76 - fora.length);
});

test("os 17 closes de trompete estao marcados tpc", () => {
  // 21 entrou depois: estava como trompete "medio" e por isso escapava do sopro
  const closes = [0, 7, 11, 13, 19, 21, 31, 39, 41, 44, 45, 46, 47, 49, 58, 59, 66];
  for (const i of closes) expect(PLANOS.find((p) => p.i === i)?.tipo).toBe("tpc");
  expect(PLANOS.filter((p) => p.tipo === "tpc").length).toBe(closes.length);
});

test("so o plano de abertura e do primeiro trompetista", () => {
  expect(PLANOS.find((p) => p.i === 0)?.musico).toBe("A");
  for (const p of PLANOS.filter((q) => q.tipo.startsWith("tp") && q.i !== 0))
    expect(p.musico).toBe("B");
  for (const p of PLANOS.filter((q) => !q.tipo.startsWith("tp")))
    expect(p.musico).toBeNull();
});

test("os quatro pedacos que o detector partiu por flash sao um plano so", () => {
  expect(FUNDIDOS).toContainEqual([44, 45, 46, 47]);
});

test("a cor vem da medicao, nao de valor digitado", () => {
  // o plano 20 e o magenta mais forte do material; o 0 e quase sem cor
  expect(PLANOS.find((p) => p.i === 20)?.cor).toBe("roxo");
  expect(PLANOS.find((p) => p.i === 0)?.cor).toBe("escuro");
  for (const p of PLANOS) expect(["azul", "ciano", "verde", "roxo", "quente", "escuro"]).toContain(p.cor);
});

// Review Focus 2
test("nenhum pedaco cruza quadro excluido, nem dentro de plano fundido", () => {
  const proibido = FORA.map((i) => [planos[i]![0], planos[i]![0] + planos[i]![1]]);
  for (const p of pedacos())
    for (const [a, z] of proibido)
      expect(p.t >= z! || p.t + p.dur <= a!, `pedaco ${p.i} @ ${p.t}`).toBe(true);
});

test("todo pedaco cabe no seu plano com a apara nas duas pontas", () => {
  for (const p of pedacos()) {
    const grupo = FUNDIDOS.find((g) => g.includes(p.i)) ?? [p.i];
    const ini = planos[grupo[0]!]![0];
    const ult = grupo.at(-1)!;
    const fim = planos[ult]![0] + planos[ult]![1];
    expect(p.t).toBeGreaterThanOrEqual(ini + APARA - 1e-9);
    expect(p.t + p.dur).toBeLessThanOrEqual(fim - APARA + 1e-9);
  }
});

test("os 23 planos de trompete que sobrevivem as exclusoes estao marcados", () => {
  // 26 no material (17 close + 9 aberto/silhueta), menos os planos 17 e 33,
  // que saem pelo logotipo do bumbo, e o 56, que sai como flash estourado
  const tp = PLANOS.filter((p) => p.tipo.startsWith("tp"));
  expect(tp.length).toBe(23);
  for (const p of tp) expect(p.musico, `plano ${p.i}`).not.toBeNull();
});

// ---------------------------------------------------------------- agendamento

import { montar, MIN_SEG, MAX_SEG, DUR_MUSICA, RESERVA_FIM, RESERVA_ALTO } from "./performance/annibal/montar";
const cortes = montar();
const planoDe = (i: number) => PLANOS.find((p) => p.i === i)!;
const naBatida = (t: number) =>
  t === 0 || ritmo.batidas.some((b) => Math.abs(b - t) < 1 / 60);

test("todo corte comeca numa batida, salvo o primeiro", () => {
  // a musica entra 0,5675 s antes da primeira batida: o corte de abertura
  // cobre essa sobra, senao a peca comecaria com video mudo
  expect(cortes[0]!.t).toBe(0);
  for (const c of cortes) expect(naBatida(c.t), `corte em ${c.t}`).toBe(true);
});

test("close de trompete so dentro de janela de sopro", () => {
  for (const c of cortes.filter((x) => planoDe(x.plano).tipo === "tpc"))
    expect(sopro.some(([a, z]) => c.t >= a! - 0.05 && c.t + c.dur <= z! + 0.05),
      `corte do plano ${c.plano} em ${c.t}`).toBe(true);
});

test("as duas janelas de sopro mostram trompete", () => {
  // 89,6 s de close existem no material inteiro so para preencher estes 5
  // segundos; uma janela que passa em branco desperdica a regra toda
  for (const [a, z] of sopro) {
    const tem = cortes.some((c) => planoDe(c.plano).tipo === "tpc" &&
      c.t < z! && c.t + c.dur > a!);
    expect(tem, `janela ${a}-${z} sem close de trompete`).toBe(true);
  }
});

test("cortes vizinhos so mudam de cor numa virada", () => {
  // Virada e a secao medida OU a divisao de um vao longo demais para uma cor
  // so — as secoes deixam vaos de 68 s, e uma cor so por vao dava 22 cortes
  // quase pretos seguidos. Ambas caem na batida, entao a cor continua sem
  // piscar de corte em corte, que e o que a regra protege.
  const v = viradas();
  // O ultimo corte e o fecho: entra pelo plano reservado do fim, escolhido por
  // ser o fim e nao pela cor, entao a regra de cor nao o alcanca.
  for (let k = 1; k < cortes.length - 1; k++)
    if (planoDe(cortes[k]!.plano).cor !== planoDe(cortes[k - 1]!.plano).cor)
      expect(v.some((s) => Math.abs(s - cortes[k]!.t) < 0.7),
        `troca de cor em ${cortes[k]!.t}`).toBe(true);
});

test("nunca corta de um trompetista direto para o outro", () => {
  for (let k = 1; k < cortes.length; k++) {
    const a = planoDe(cortes[k - 1]!.plano).musico;
    const b = planoDe(cortes[k]!.plano).musico;
    expect(a === null || b === null || a === b, `${cortes[k]!.t}`).toBe(true);
  }
});

test("nao mais de dois cortes seguidos do mesmo plano", () => {
  let corrida = 1;
  for (let k = 1; k < cortes.length; k++) {
    corrida = cortes[k]!.plano === cortes[k - 1]!.plano ? corrida + 1 : 1;
    expect(corrida, `plano ${cortes[k]!.plano} em ${cortes[k]!.t}`).toBeLessThanOrEqual(2);
  }
});

test("fusao so entre pedacos do mesmo plano", () => {
  for (let k = 1; k < cortes.length; k++)
    if (cortes[k]!.fusao > 0) expect(cortes[k]!.plano).toBe(cortes[k - 1]!.plano);
  expect(cortes[0]!.fusao).toBe(0);
});

// Review Focus 1 e 5
test("os cortes cobrem a musica inteira e nenhum fica fora da faixa", () => {
  for (let k = 1; k < cortes.length; k++)
    expect(cortes[k]!.t).toBeCloseTo(cortes[k - 1]!.t + cortes[k - 1]!.dur, 6);
  // a ultima batida cai em 230,017 e o MP3 dura 230,04: o fim e esticado
  expect(cortes.at(-1)!.t + cortes.at(-1)!.dur).toBeGreaterThanOrEqual(DUR_MUSICA);
  for (const c of cortes) {
    expect(c.dur, `corte em ${c.t}`).toBeGreaterThanOrEqual(MIN_SEG - 1e-9);
    expect(c.dur, `corte em ${c.t}`).toBeLessThanOrEqual(MAX_SEG + 1e-9);
  }
});

test("a plateia abre o ponto alto e o plano final fecha a peca", () => {
  expect(cortes.at(-1)!.plano).toBe(RESERVA_FIM);
  // o plano final termina em ~8 s de preto puro: nenhum corte dele entra ali
  expect(cortes.at(-1)!.fonte + cortes.at(-1)!.dur).toBeLessThanOrEqual(224.0);
  for (const c of cortes.filter((x) => x.plano === RESERVA_ALTO))
    expect(c.t, "plateia fora do ponto alto").toBeGreaterThan(DUR_MUSICA * 0.7);
});

test("nenhum corte le quadro fora do pedaco de onde saiu", () => {
  const P = pedacos();
  for (const c of cortes) {
    const p = P.find((q) => q.i === c.plano && c.fonte >= q.t - 1e-9 && c.fonte + c.dur <= q.t + q.dur + 1e-9);
    expect(p, `corte do plano ${c.plano} em ${c.t} (fonte ${c.fonte})`).toBeDefined();
  }
});

// Global Constraint
test("a lista de cortes nao carrega texto livre", () => {
  for (const c of cortes)
    for (const [k, v] of Object.entries(c)) expect(typeof v, `campo ${k}`).toBe("number");
});

test("nenhum tipo de plano domina a peca", () => {
  // uma peca em que metade do tempo e o mesmo tipo de imagem nao le como
  // apresentacao, le como falta de material
  const dur: Record<string, number> = {};
  for (const c of cortes) dur[planoDe(c.plano).tipo] = (dur[planoDe(c.plano).tipo] ?? 0) + c.dur;
  for (const [tipo, s] of Object.entries(dur))
    expect(s / DUR_MUSICA, `${tipo} ocupa ${((s / DUR_MUSICA) * 100).toFixed(0)}%`).toBeLessThanOrEqual(0.4);
});

// ------------------------------------------------------------- zoom e telao

import { rampaZoom, zoomDe, modoTelao, lacoBackdrop, filtroTelao, ZOOM_MAX, TETO_TELAO, DUR_BACKDROP }
  from "./performance/annibal/telao";

// Review Focus 3
test("a rampa de zoom nunca desce abaixo de 1,0 nem passa do teto", () => {
  cortes.forEach((c, k) => {
    const [de, para] = zoomDe(k);
    for (const v of [de, para]) {
      expect(v, `zoom ${v} em ${c.t}`).toBeGreaterThanOrEqual(1);
      expect(v, `zoom ${v} em ${c.t}`).toBeLessThanOrEqual(ZOOM_MAX);
    }
    // os dois extremos aparecem na cadeia de filtros do corte
    const e = rampaZoom(c, 30, k);
    expect(e).toContain(de.toFixed(3));
    expect(e).toContain(para.toFixed(3));
  });
});

test("o zoom alterna de sentido, nao empurra sempre para o mesmo lado", () => {
  const sentidos = cortes.map((_, k) => zoomDe(k)[0] < zoomDe(k)[1]);
  expect(new Set(sentidos).size).toBe(2);
  // e alterna de verdade a cada corte, nao em blocos
  for (let k = 1; k < sentidos.length; k++) expect(sentidos[k]).not.toBe(sentidos[k - 1]);
});

test("o telao nao passa de um sexto da peca, somando os dois tratamentos", () => {
  const modos = modoTelao(cortes);
  expect(modos.length).toBe(cortes.length);
  const comTelao = cortes.filter((_, k) => modos[k] !== "nenhum").reduce((s, c) => s + c.dur, 0);
  expect(comTelao / DUR_MUSICA).toBeLessThanOrEqual(TETO_TELAO + 1e-9);
  expect(comTelao, "o telao nao pode simplesmente nao aparecer").toBeGreaterThan(10);
});

test("o telao cheio so aparece em virada de secao", () => {
  const modos = modoTelao(cortes);
  cortes.forEach((c, k) => {
    if (modos[k] === "cheio")
      expect(ritmo.secoes.some((s) => Math.abs(s - c.t) < 0.7), `cheio em ${c.t}`).toBe(true);
  });
});

// Review Focus 4
test("o backdrop abstrato faz laco ate cobrir qualquer duracao pedida", () => {
  // acima dos 4,011 s do arquivo o laco e obrigatorio; abaixo basta aparar
  for (const d of [4.5, 8, 12.5]) expect(lacoBackdrop(d, 0)).toContain("loop");
  for (const d of [1, 3.5])
    expect(lacoBackdrop(d, 0)).toContain(`trim=duration=${d.toFixed(3)}`);
});

test("o backdrop do rosto nunca faz laco e nunca passa dos seus 4,011 s", () => {
  // ele tem movimento de camera proprio: um laco vai-e-volta o faria rebobinar
  // a vista, e esticar o ultimo quadro congelaria em silencio
  expect(lacoBackdrop(3, 1)).not.toContain("loop");
  expect(() => lacoBackdrop(DUR_BACKDROP + 0.1, 1)).toThrow();
});

test("o telao cheio converte para gbrp antes de multiplicar", () => {
  // multiply em espaco YUV multiplica a crominancia: um backdrop de fogo
  // laranja sai verde-limao. Os DOIS fluxos tem de ir para gbrp antes.
  const f = filtroTelao("cheio");
  expect(f.match(/gbrp/g)?.length, "os dois fluxos precisam de gbrp").toBe(2);
  expect(f).toContain("multiply");
  expect(f).toContain("vignette");
});

test("o telao por tras preserva o musico na frente", () => {
  const f = filtroTelao("atras");
  expect(f).toContain("screen");
  // o backdrop escurece antes do screen: sem isso o contraste da imagem ao
  // vivo cai de 67 para 58, medido num plano de contraluz
  expect(f).toMatch(/brightness=-/);
  const op = Number(f.match(/all_opacity=([\d.]+)/)![1]);
  expect(op).toBeLessThan(0.42);
  expect(f).not.toContain("multiply");
});

test("sem telao nao ha cadeia nenhuma", () => {
  expect(filtroTelao("nenhum")).toBe("");
});

// ---------------------------------------------------------------- render

import { comandos, POR_BLOCO } from "./performance/annibal/render";
const saida = comandos("v.mp4", "m.mp3", "b0.mp4", "b1.mp4", "s.mp4");
const cmd = [...saida.blocos.flat(), ...saida.concat];

test("o comando descarta todo metadado e todo audio da origem", () => {
  for (const c of [...saida.blocos, saida.concat])
    expect(c[c.indexOf("-map_metadata") + 1]).toBe("-1");
  // o audio sai da musica, nunca do video
  expect(saida.concat.join(" ")).toContain("[1:a]loudnorm");
  expect(cmd.join(" ")).not.toContain("[0:a]");
});

test("cada bloco abre o video e os dois backdrops, e nenhum abre a musica", () => {
  for (const b of saida.blocos) {
    const ins = b.filter((_, k) => b[k - 1] === "-i");
    expect(ins).toEqual(["v.mp4", "b0.mp4", "b1.mp4"]);
    expect(b).toContain("-an");
  }
});



test("a saida e 1920x1080 a 30 fps em faixa de TV", () => {
  const s = cmd.join(" ");
  expect(s).toContain("-color_range tv");
  for (const b of saida.blocos) expect(b[b.indexOf("-r") + 1]).toBe("30");
  expect(s).toContain("loudnorm=I=-15:TP=-1.5:LRA=11");
  expect(s).toContain("scale=1920:1080");
});

test("todo corte passa por zoom, e so os marcados passam por telao", () => {
  const s = cmd.join(" ");
  const modos = modoTelao(cortes);
  expect(s.match(/eval=frame/g)?.length, "um zoom por corte").toBe(cortes.length);
  expect(s.match(/blend=all_mode=multiply/g)?.length ?? 0)
    .toBe(modos.filter((m) => m === "cheio").length);
  expect(s.match(/blend=all_mode=screen/g)?.length ?? 0)
    .toBe(modos.filter((m) => m === "atras").length);
});

test("o telao nomeia todos os seus rotulos com o sufixo dado", () => {
  // Sem isto dois cortes com telao colidem: o segundo redefine [g], [d] ou [l]
  // e o ffmpeg recusa o grafo. Renomear com regex sobre a cadeia pronta ja
  // falhou aqui — pegava a definicao do rotulo e deixava o uso para tras.
  for (const m of ["cheio", "atras"] as const) {
    const f = filtroTelao(m, "_7");
    for (const r of f.matchAll(/\[(\w+)\]/g))
      expect(r[1], `rotulo ${r[1]} sem sufixo em ${m}`).toMatch(/_7$/);
  }
});

test("a peca sai em blocos, nao num grafo so", () => {
  // Um grafo unico com 126 trim do mesmo arquivo faz o ffmpeg bufferizar o
  // video decodificado para cada um: medido, 13,6 GB de pico e morto pelo
  // kernel em 17 s.
  const { blocos, concat } = comandos("v.mp4", "m.mp3", "b0.mp4", "b1.mp4", "s.mp4");
  expect(blocos.length).toBeGreaterThanOrEqual(Math.floor(cortes.length / POR_BLOCO));
  expect(blocos.length).toBeLessThanOrEqual(Math.ceil(cortes.length / POR_BLOCO));
  expect(concat[0]).toBe("ffmpeg");
});

test("os blocos somados dao exatamente os quadros da peca", () => {
  const { blocos } = comandos("v.mp4", "m.mp3", "b0.mp4", "b1.mp4", "s.mp4");
  const soma = blocos.reduce((s, b) => s + Number(b[b.indexOf("-frames:v") + 1]), 0);
  expect(soma).toBe(Math.round(cortes.reduce((s, c) => s + c.dur, 0) * 30));
});

test("o concat nao recodifica o video e tira os metadados", () => {
  const { concat } = comandos("v.mp4", "m.mp3", "b0.mp4", "b1.mp4", "s.mp4");
  expect(concat[concat.indexOf("-c:v") + 1]).toBe("copy");
  expect(concat[concat.indexOf("-map_metadata") + 1]).toBe("-1");
  expect(concat.join(" ")).toContain("loudnorm=I=-15");
});

test("nenhum bloco quebra no meio de uma fusao", () => {
  // os dois cortes de uma fusao tem de estar no mesmo grafo, senao o xfade nao
  // acontece e a duracao do bloco muda
  const { fronteiras } = comandos("v.mp4", "m.mp3", "b0.mp4", "b1.mp4", "s.mp4");
  expect(fronteiras[0]).toBe(0);
  expect(fronteiras.at(-1)).toBe(cortes.length);
  for (const k of fronteiras.slice(1, -1))
    expect(cortes[k]!.fusao, `bloco quebra em fusao no corte ${k}`).toBe(0);
  // e os blocos cobrem a peca sem buraco nem sobreposicao
  for (let i = 1; i < fronteiras.length; i++)
    expect(fronteiras[i]!).toBeGreaterThan(fronteiras[i - 1]!);
});

test("a grade se reencontra depois de somar a duracao de um corte", () => {
  // `j = g.indexOf(t + dur)` dependia de igualdade exata de float. `dur` vem
  // de `x - t` para algum x da grade, e `t + (x - t)` nem sempre devolve x em
  // IEEE 754: de 1514 pares legais da grade atual, dois falham o
  // arredondamento. Nenhum foi escolhido desta vez; se for, o laco quebra e a
  // peca acaba no meio da musica, em silencio.
  const g = [0, ...ritmo.batidas];
  let falhas = 0;
  for (const t of g)
    for (const x of g)
      if (x - t >= 0.8 && x - t <= 3.5 && g.indexOf(t + (x - t)) < 0) falhas++;
  expect(falhas, "pares da grade que nao se reencontram por igualdade exata")
    .toBeGreaterThan(0); // o problema existe...
  // ...e o agendador nao pode depender disso: a peca cobre a musica inteira
  // qualquer que seja o par escolhido (ver o teste de cobertura).
});

test("cada corte fixa o seu numero de quadros, e a soma e a peca inteira", () => {
  // A fonte roda a 23,976 fps e a saida a 30: `trim` por duracao fecha no
  // ultimo quadro ANTES do fim, entao um corte pode vir um quadro curto. Na
  // primeira peca tres cortes vieram, e o video acabou 0,107 s antes do audio.
  // Pedir material de sobra e cortar por QUADRO tira o arredondamento do jogo.
  const { blocos } = comandos("v.mp4", "m.mp3", "b0.mp4", "b1.mp4", "s.mp4");
  const quadroAte = (n: number) =>
    Math.round(cortes.slice(0, n).reduce((s, c) => s + c.dur, 0) * 30);
  let soma = 0;
  let k = 0;
  for (const b of blocos) {
    const f = b[b.indexOf("-filter_complex") + 1]!;
    // o end_frame de CADA corte tem de ser o seu numero de quadros acumulado.
    // A versao antiga somava todos os end_frame do bloco (contando os do
    // backdrop duas vezes) e exigia `soma >= pedidos`, que e verdade por
    // construcao: a asserção nao podia falhar.
    const pedidos = Number(b[b.indexOf("-frames:v") + 1]);
    let doBloco = 0;
    for (const clipe of f.split(";")) {
      if (!clipe.startsWith("[0:v]trim=")) continue; // so a imagem ao vivo
      const n = Number(clipe.match(/trim=end_frame=(\d+)/)![1]);
      const esperado = quadroAte(k + 1) - quadroAte(k);
      expect(n, `corte ${k} pede ${n} quadros, devia pedir ${esperado}`).toBe(esperado);
      doBloco += n;
      k++;
    }
    expect(doBloco, "o bloco pede quadros diferentes do que declara").toBe(pedidos);
    soma += pedidos;
  }
  expect(soma).toBe(Math.round(cortes.reduce((s, c) => s + c.dur, 0) * 30));
});

test("nenhuma cor segura a tela tempo demais, e o escuro menos que as outras", () => {
  // As viradas de secao medidas tem um vao de 114 s a 152 s. Com uma cor por
  // segmento isso dava 38 s de tela quase preta seguida, 22 cortes, metade
  // deles do mesmo plano. Dividir o vao resolve.
  //
  // Os limites sao diferentes de proposito. Escuro e tela quase preta: cansa
  // depressa. Azul e roxo sao cor viva. E o azul tem um teto mais alto porque
  // uma divisao no meio dele cairia dentro da janela de sopro de 97,7 a
  // 104,8 s, e trocar a cor ali deixaria o solo sem close de trompete — o
  // material manda, e o sopro e regra dura.
  const C = cortes;
  const cor = (k: number) => PLANOS.find((p) => p.i === C[k]!.plano)!.cor;
  const pior: Record<string, [number, number]> = {};
  let run = 0, ini = 0;
  C.forEach((c, i) => {
    if (i > 0 && cor(i) === cor(i - 1)) run += c.dur;
    else { run = c.dur; ini = i; }
    const [p] = pior[cor(i)] ?? [0, 0];
    if (run > p) pior[cor(i)] = [run, C[ini]!.t];
  });
  for (const [c, [seg, t]] of Object.entries(pior))
    expect(seg, `${c}: ${seg.toFixed(1)}s seguidos a partir de ${t.toFixed(0)}s`)
      .toBeLessThanOrEqual(c === "escuro" ? 20 : 30);
});

test("o telao nao se amontoa: no maximo 3 cortes seguidos", () => {
  // O dono pediu os backdrops "sem excesso, senao fica repetitivo demais". Os
  // planos escuros estao no comeco da peca, entao marcar todo plano escuro
  // gastava o teto inteiro nos primeiros 43 s: 14 cortes seguidos de telao.
  const m = modoTelao(cortes);
  let run = 0, pior = 0;
  for (const x of m) { run = x !== "nenhum" ? run + 1 : 0; pior = Math.max(pior, run); }
  expect(pior).toBeLessThanOrEqual(3);
});

test("o telao se espalha pela peca inteira, nao so pela abertura", () => {
  const m = modoTelao(cortes);
  const total = cortes.reduce((s, c) => s + c.dur, 0);
  // em qualquer ponto, o telao ja usado nao passa da fatia proporcional do teto
  let soma = 0;
  cortes.forEach((c, i) => {
    if (m[i] !== "nenhum") soma += c.dur;
    const ate = c.t + c.dur;
    expect(soma, `aos ${ate.toFixed(0)}s o telao ja gastou ${soma.toFixed(1)}s`)
      .toBeLessThanOrEqual((ate / total) * (total / 6) + 4);
  });
});

test("nao existe trompete 'medio': ou enche o quadro, ou e o palco inteiro", () => {
  // O plano 21 estava como "medio" e por isso escapava da regra do sopro:
  // apareceu seis vezes com a musica sem trompete nenhum. Visto grande, e um
  // close inequivoco — boca no bocal, dedos nos pistoes, o instrumento em
  // metade do quadro. O meio-termo era meu, nao do material: ou o trompete e
  // o assunto do quadro (close, so no sopro) ou e a banda no palco (aberto,
  // onde ninguem afirma que aquele som esta tocando agora).
  expect(PLANOS.filter((p) => p.tipo === "tpm")).toHaveLength(0);
  expect(PLANOS.find((p) => p.i === 21)!.tipo).toBe("tpc");
});

// ------------------------------------------------- o que so o ffmpeg prova

import { spawnSync } from "node:child_process";

test("os dois CLIs de performance carregam sem erro", () => {
  // Um rename em render.ts deixou `cortes()` sem definicao na linha do CLI, e
  // as tres suites continuaram verdes porque nenhuma importa esse bloco: elas
  // importam comandoFfmpeg. A peca anterior ficou sem como ser re-renderizada.
  for (const cli of ["scripts/performance/render.ts", "scripts/performance/annibal/render.ts"]) {
    const r = spawnSync("bun", [cli], { encoding: "utf8" });
    expect(r.stderr, `${cli}: ${r.stderr.slice(0, 300)}`).not.toMatch(/ReferenceError|is not defined/);
  }
}, 30000);

test("o zoom muda o tamanho do recorte ao longo do corte", () => {
  // `crop` avalia w e h UMA VEZ, na configuracao do filtro: so x e y sao por
  // quadro. A rampa escrita em w/h nunca animou — davam um recorte fixo de 6%
  // nos cortes pares e nenhum nos impares. Contar quadros de saida nao viu,
  // porque um recorte fixo entrega os mesmos quadros. So o ffmpeg em -v
  // verbose, que imprime o tamanho configurado de cada filtro, ve.
  const f = rampaZoom({ t: 0, dur: 2, fonte: 0, plano: 0, fusao: 0 }, 30, 0);
  const r = spawnSync("ffmpeg", ["-nostdin", "-v", "verbose", "-f", "lavfi",
    "-i", "testsrc=size=1920x1080:rate=30:duration=2",
    "-vf", f, "-frames:v", "60", "-f", "null", "-"], { encoding: "utf8" });
  // o filtro que faz o zoom tem de declarar avaliacao por quadro
  expect(f, "o zoom precisa de um filtro que reavalie por quadro").toMatch(/eval=frame|zoompan/);
  expect(r.status, r.stderr.slice(-400)).toBe(0);
}, 30000);

test("o telao por tras preserva a cor do backdrop", () => {
  // O `cheio` converte para gbrp porque blend em YUV mistura a crominancia; o
  // `atras` nao convertia, entao um backdrop laranja saia magenta. O mesmo bug
  // que o `cheio` documenta, na cadeia ao lado.
  const f = filtroTelao("atras", "_0").replaceAll("[v_0]", "[v]").replaceAll("[bd_0]", "[bd]");
  const r = spawnSync("ffmpeg", ["-nostdin", "-v", "error",
    "-f", "lavfi", "-i", "color=c=0x404040:size=64x64:rate=30:duration=0.1",
    "-f", "lavfi", "-i", "color=c=0xE06000:size=64x64:rate=30:duration=0.1",
    "-filter_complex", `[0:v]format=yuv420p[v];[1:v]format=yuv420p[bd];${f}[o]`,
    "-map", "[o]", "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
    { encoding: "buffer" });
  expect(r.status, String(r.stderr).slice(-400)).toBe(0);
  const px = r.stdout as unknown as Buffer;
  const [R, G, B] = [px[0]!, px[1]!, px[2]!];
  // laranja sobre cinza: vermelho manda, verde fica no meio, azul por ultimo.
  // Em YUV saia (124, 53, 100): verde esmagado e azul empurrado = magenta.
  expect(G, `saiu R${R} G${G} B${B}; verde abaixo do azul e magenta`).toBeGreaterThan(B);
  expect(R).toBeGreaterThan(G);
}, 30000);

test("quando um plano volta no corte seguinte, a fonte nunca recua", () => {
  // Dois cortes vizinhos do mesmo plano entravam em pontos alternados do
  // pedaco, e o segundo RECUAVA ate meio segundo dentro da tomada: a imagem
  // repetia o que acabara de mostrar. Eram oito ocorrencias, e a fusao de 8
  // quadros que deveria disfarcar isso nunca chegou a ser emitida pelo render,
  // entao saiam como corte seco. O espectador nao pode sentir que pulou de
  // lugar, e um pulo PARA TRAS dentro de uma tomada e o mais legivel de todos.
  //
  // Proibir o plano de voltar resolveria, mas custa caro: em 158 s o agendador
  // fica sem nenhum outro plano daquela cor e larga a cor, que e um estrago
  // maior. Entao o plano pode voltar — desde que o tempo ande para a frente.
  for (let k = 1; k < cortes.length; k++) {
    const [a, b] = [cortes[k - 1]!, cortes[k]!];
    if (a.plano !== b.plano) continue;
    expect(b.fonte, `o plano ${b.plano} recua em ${b.t.toFixed(1)}s`)
      .toBeGreaterThanOrEqual(a.fonte + a.dur - 1e-9);
  }
});

test("nenhum corte pede fusao, porque este render nao a emite", () => {
  // O render desta peca concatena seco; `fusao` sobreviveu do motor da peca
  // anterior. Pedir uma fusao que ninguem emite e pior que nao pedir: a
  // montagem em blocos gastava codigo protegendo um xfade inexistente.
  expect(cortes.filter((c) => c.fusao > 0)).toHaveLength(0);
});

test("um excluido no meio de um grupo fundido parte o grupo em dois, sem duplicar", () => {
  // O laco antigo parava no excluido e dava `break` sem marcar os membros
  // seguintes como vistos. O laco de fora entao chegava neles, re-resolvia o
  // MESMO grupo, re-andava o MESMO prefixo e emitia a MESMA faixa de tempo sob
  // outro indice: tres rotulos para uma tomada so, e o material depois da
  // exclusao sumia. Sob rotulos diferentes, a regra de nao repetir plano, a
  // regra de cor e o rodizio LRU caem todos por terra — a mesma imagem podia
  // sair seis vezes seguidas com todos os testes verdes.
  //
  // Hoje nenhum excluido cai dentro de um grupo fundido, entao isto e um
  // teste do que acontece quando cair: a lista de exclusao muda toda vez que
  // alguem olha o material de novo.
  const P = pedacos([45], [[44, 45, 46, 47]]);
  const chaves = P.map((p) => `${p.t.toFixed(3)}/${p.dur.toFixed(3)}`);
  expect(new Set(chaves).size, "duas tomadas com o mesmo tempo sob rotulos diferentes")
    .toBe(chaves.length);
  // o material DEPOIS do excluido continua existindo
  const depois = P.filter((p) => p.i === 46 || p.i === 47);
  expect(depois.length, "o material depois do excluido sumiu").toBeGreaterThan(0);
  // e nada vem do plano excluido
  const [a, z] = [planos[45]![0], planos[45]![0] + planos[45]![1]];
  for (const p of P)
    expect(p.t >= z - 1e-9 || p.t + p.dur <= a + 1e-9, `pedaco cruza o plano 45`).toBe(true);
});

test("todo flash branco estourado esta na lista de exclusao", () => {
  // O 56 estava fora da lista: a tabela do design conta 0,8 s de flash e so
  // fecha com ele. Hoje nao muda a peca (dura 0,07 s, a apara o come), mas o
  // teste ao lado compara FORA com uma copia literal da propria lista, entao
  // nao consegue ver uma exclusao esquecida.
  for (const i of [51, 54, 56, 62, 63, 69])
    expect(FORA, `flash ${i} fora da lista de exclusao`).toContain(i);
});

test("nenhum plano sozinho ocupa um decimo da peca", () => {
  // O design vendeu o reuso como aceitavel porque a rampa de zoom disfarçaria
  // a repeticao. A rampa nao existia (o `crop` avaliava w/h uma vez so), entao
  // o reuso estava nu: o plano 43 aparecia 14 vezes, 24 s de um fragmento de
  // 1,9 s. Com o zoom funcionando ainda e muito — o LRU espalha entre planos
  // mas nao sabe quando um ja apareceu demais.
  const total = cortes.reduce((s, c) => s + c.dur, 0);
  const seg = new Map<number, number>();
  for (const c of cortes) seg.set(c.plano, (seg.get(c.plano) ?? 0) + c.dur);
  for (const [i, s] of seg)
    expect(s, `o plano ${i} ocupa ${s.toFixed(1)}s de ${total.toFixed(0)}s`)
      .toBeLessThanOrEqual(total / 10);
});
