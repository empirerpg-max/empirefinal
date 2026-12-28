/**
 * Agendamento por batida da performance do Annibal Paris.
 *
 * A peca anterior perguntava "ela esta cantando agora?" e cortava pela
 * resposta. Esta musica nao permite isso: a voz tem 9,7 dB de faixa dinamica
 * contra 35 dB da outra, entao "canta / nao canta" nao separa nada. No lugar,
 * a peca se organiza por SECAO, BATIDA e COR — e e dai que sai a logica de
 * continuacao que o dono pediu.
 *
 * Quatro regras duras, e nenhuma delas e negociavel no afrouxamento:
 *   1. todo corte comeca numa batida medida (so o de abertura e excecao, e a
 *      musica entra 0,5675 s antes da primeira batida);
 *   2. cortes vizinhos tem a mesma cor, salvo na virada de secao;
 *   3. close de trompete so dentro de janela de sopro;
 *   4. nunca um trompetista direto apos o outro — sao duas pessoas.
 */
import { FUSAO, type Corte } from "../montar";
import { pedacos, PLANOS, type Cor, type Pedaco } from "./catalogo";
import planos from "../dados/annibal-planos.json";
import ritmo from "../dados/annibal-ritmo.json";
import sopro from "../dados/annibal-sopro.json";

export { FUSAO, type Corte };

export const MIN_SEG = 0.8;
export const MAX_SEG = 3.5;
/**
 * A duracao do MP3, que e o que toca. O WAV decodificado da 230,00 e a ultima
 * batida cai em 230,017: o corte final e esticado para cobrir a diferenca,
 * senao o video acaba antes do audio.
 */
export const DUR_MUSICA = 230.04;
/** Guardado para o ultimo corte: e o fim do show. */
export const RESERVA_FIM = 75;
/** Guardado para o ultimo terco: a plateia e o ponto alto, nao um corte comum. */
export const RESERVA_ALTO = 74;
/** O plano final acaba em preto puro; nenhum corte dele pode chegar la. */
const FIM_LIMPO = 224.0;
/**
 * Quanto pesa, na escolha, o tempo ja gasto num tipo de imagem.
 *
 * 1,5 e o menor valor que traz a bateria abaixo de 40% da peca (sem ele dava
 * 54%, com 0,5 dava 43%). Valores maiores apertam mais — 4 leva a 33% — mas
 * custam variedade de planos, que cai de 27 para 25.
 */
const PESO_TIPO = 1.5;

/**
 * Quanto um plano pode ocupar da peca, em fracao do total.
 *
 * O LRU espalha entre planos mas nao sabe quando um ja apareceu demais: o
 * plano 43 chegava a 24 s — 14 aparicoes de um fragmento de 1,9 s. O design
 * vendia esse reuso como aceitavel porque o zoom o disfarçaria, e o zoom nao
 * estava funcionando. Um decimo e o teto; se nenhum plano couber nele, o
 * agendador afrouxa, porque cobrir a musica vem antes.
 */
const TETO_PLANO = 1 / 10;

const planoDe = (i: number) => PLANOS.find((p) => p.i === i)!;
const emSopro = (t: number, d: number) =>
  sopro.some(([a, z]) => t >= a! - 0.05 && t + d <= z! + 0.05);

/** Instantes onde um corte pode comecar: a grade, mais o zero. */
function grade(): number[] {
  return [0, ...ritmo.batidas.filter((b) => b > 1e-9)].filter((t) => t < DUR_MUSICA);
}

/**
 * As viradas de secao, encaixadas na batida mais proxima.
 *
 * Encaixar e o que impede um corte de atravessar a virada: sem isso a troca de
 * cor cairia no corte seguinte, que pode estar segundos adiante, e a virada
 * deixaria de se ver.
 */
/**
 * Teto para um segmento de cor, em segundos.
 *
 * As viradas de secao medidas deixam vaos enormes: 44 s a 112 s e 114 s a
 * 152 s. Uma cor por segmento dava 68 s de azul e 38 s de escuro seguidos —
 * no escuro, 22 cortes quase pretos, metade do mesmo plano. Um vao maior que
 * isto se divide, e a divisao cai na batida como qualquer virada, entao a cor
 * continua sem piscar de corte em corte.
 */
const MAX_COR = 16;

export function viradas(g: number[] = grade()): number[] {
  const perto = (s: number) => g.reduce((a, b) => (Math.abs(b - s) < Math.abs(a - s) ? b : a));
  const v = [...new Set(ritmo.secoes.map(perto))].sort((a, b) => a - b);
  const dentro = v.filter((x) => x > MIN_SEG && x < DUR_MUSICA - MIN_SEG);
  // divide cada vao longo em partes iguais, cada corte na batida mais proxima.
  // Uma divisao dentro de uma janela de sopro trocaria a cor no meio do solo e
  // deixaria a janela sem close de trompete, entao essas nao entram.
  const noSopro = (x: number) => sopro.some(([a, z]) => x > a! - MIN_SEG && x < z! + MIN_SEG);
  const out = new Set(dentro);
  const bordas = [0, ...dentro, DUR_MUSICA];
  for (let i = 1; i < bordas.length; i++) {
    const [a, z] = [bordas[i - 1]!, bordas[i]!];
    const partes = Math.ceil((z - a) / MAX_COR);
    for (let k = 1; k < partes; k++) {
      const x = perto(a + ((z - a) * k) / partes);
      // nem colada numa virada que ja existe, nem dentro de um solo
      if (!noSopro(x) && ![...out].some((y) => Math.abs(y - x) < MAX_COR / 2)) out.add(x);
    }
  }
  return [...out].sort((x, y) => x - y)
    .filter((x) => x > MIN_SEG && x < DUR_MUSICA - MIN_SEG);
}

/**
 * Uma cor por segmento.
 *
 * Onde a janela de sopro cai, a cor e ditada pelos closes de trompete: eles
 * so podem entrar ali, e se a cor do segmento nao for a deles a regra 2 e a 3
 * se excluem e o sopro passa em branco. Nos outros segmentos escolhe-se a cor
 * com mais material que nao seja a do segmento anterior, para a peca nao ficar
 * duas secoes seguidas na mesma luz.
 */
function cores(P: Pedaco[], segs: [number, number][]): Cor[] {
  const estoque = (c: Cor, tipo?: string) =>
    P.filter((p) => p.cor === c && (tipo ? p.tipo === tipo : p.tipo !== "tpc"))
      .reduce((s, p) => s + p.dur, 0);
  // Uma cor so entra no rodizio se tiver material para encher um segmento
  // inteiro; abaixo disso o segmento cairia no afrouxamento a cada corte.
  const todas = [...new Set(P.map((p) => p.cor))].filter((c) => estoque(c) >= 8);
  const visto = new Map<Cor, number>();
  const out: Cor[] = [];
  segs.forEach(([a, z], i) => {
    const comSopro = sopro.some(([x, y]) => x! < z && y! > a);
    const pool = comSopro
      ? todas.filter((c) => estoque(c, "tpc") > 0)
      : todas.filter((c) => c !== out.at(-1));
    const cand = pool.length ? pool : todas;
    // Rodizio: a cor que faz mais tempo que nao aparece, desempatando pela de
    // maior estoque. Escolher sempre a de maior estoque prendia a peca em duas
    // cores e deixava dez planos de fora, a plateia entre eles.
    out.push(cand.reduce((m, c) => {
      const [vc, vm] = [visto.get(c) ?? -99, visto.get(m) ?? -99];
      return vc < vm || (vc === vm && estoque(c) > estoque(m)) ? c : m;
    }));
    visto.set(out.at(-1)!, i);
  });
  return out;
}

export function montar(fps = 30): Corte[] {
  const P = pedacos();
  const g = grade();
  const v = viradas(g);
  const bordas = [0, ...v, DUR_MUSICA];
  const segs: [number, number][] = bordas.slice(0, -1).map((a, i) => [a, bordas[i + 1]!]);
  const corSeg = cores(P, segs);

  /**
   * Onde um corte tem de terminar: as viradas de secao E as bordas das janelas
   * de sopro, encaixadas na grade.
   *
   * As bordas do sopro entram aqui, e nao em `segs`, porque sao paradas, nao
   * viradas: o corte termina nelas para o close caber inteiro na janela, mas a
   * cor nao muda ali. Sem isso o agendador passava direto pela janela de 1,43 s
   * e ela ficava sem trompete nenhum.
   */
  const perto = (x: number) => g.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
  const paradas = [...new Set([...v, ...sopro.flatMap(([a, z]) => [perto(a!), perto(z!)]), DUR_MUSICA])]
    .sort((a, b) => a - b);

  const out: Corte[] = [];
  const usos = new Map<number, number>();
  /** Em que corte cada plano apareceu por ultimo, para espalhar o material. */
  const ultimo = new Map<number, number>();
  /** Segundos ja gastos em cada tipo de imagem, para nenhum dominar a peca. */
  const segundos = new Map<string, number>();
  /** Segundos ja gastos por plano, para o teto por plano. */
  const segPlano = new Map<number, number>();
  const corte = (p: Pedaco, t: number, dur: number, fonte: number): Corte => {
    usos.set(p.i, (usos.get(p.i) ?? 0) + 1);
    ultimo.set(p.i, out.length);
    segundos.set(p.tipo, (segundos.get(p.tipo) ?? 0) + dur);
    segPlano.set(p.i, (segPlano.get(p.i) ?? 0) + dur);
    const antes = out.at(-1);
    // Sem fusao: o render desta peca concatena seco, e pedir um xfade que
    // ninguem emite so faz a montagem em blocos gastar codigo protegendo um
    // corte que nao existe. Como dois cortes seguidos do mesmo plano tambem
    // nao acontecem mais, nao ha o que fundir.
    return { t, dur, plano: p.i, fonte, fusao: 0 };
  };

  let j = 0;
  while (j < g.length) {
    const t = g[j]!;
    const resta = DUR_MUSICA - t;
    const s = segs.findIndex(([a, z]) => t >= a && t < z);
    const alvo = corSeg[s === -1 ? corSeg.length - 1 : s]!;
    const fimSeg = paradas.find((x) => x > t + 1e-9) ?? DUR_MUSICA;

    // O fecho, num corte so: o plano reservado do fim.
    //
    // O gatilho e o maior pedaco que esse plano TEM, nao MAX_SEG. Os pedacos
    // dele duram 2,60 s, entao com MAX_SEG (3,5 s) o fecho podia precisar de
    // mais do que qualquer um deles oferece: ou lia alem do fim do pedaco, ou
    // nao saia e deixava a musica descoberta. Com dois cortes o segundo nao
    // cairia na batida, e o fecho deixaria de ser um gesto so.
    const fecho = P.filter((q) => q.i === RESERVA_FIM && q.t + q.dur <= FIM_LIMPO);
    if (resta <= Math.max(...fecho.map((q) => q.dur)) + 1e-9) {
      const p = fecho.filter((q) => q.dur >= resta).sort((a, b) => b.dur - a.dur)[0];
      if (p) out.push(corte(p, t, resta, p.t));
      break;
    }

    const anterior = out.at(-1);
    const musAnt = anterior ? planoDe(anterior.plano).musico : null;
    /**
     * Um plano que volta logo em seguida tem de ANDAR dentro da tomada.
     *
     * O ponto de entrada alterna dentro do pedaco, entao o segundo corte podia
     * cair ATRAS de onde o primeiro parou: a imagem repetia o que acabara de
     * mostrar, como corte seco. Proibir a volta de vez custa caro — em 158 s o
     * agendador fica sem outro plano da cor e larga a cor, estrago maior — e
     * saltar para a frente dentro de uma tomada e corte legitimo.
     */
    const recua = (p: Pedaco, dur: number) =>
      anterior !== undefined && p.i === anterior.plano &&
      pontoDeEntrada(p, dur) < anterior.fonte + anterior.dur - 1e-9;
    /** Dois seguidos ja e o limite: o terceiro vira tela parada. */
    const corrida = out.length >= 2 && out.at(-1)!.plano === out.at(-2)!.plano;

    /**
     * Onde o corte entra no pedaco: alterna entre o inicio e o fim, para o
     * mesmo plano nao devolver sempre o mesmo quadro.
     */
    const pontoDeEntrada = (p: Pedaco, dur: number) =>
      p.t + (Math.max(0, p.dur - dur) ? ((usos.get(p.i) ?? 0) % 2) * (p.dur - dur) : 0);

    /** Ja gastou a sua cota da peca? */
    const saturado = (p: Pedaco, dur: number) =>
      (segPlano.get(p.i) ?? 0) + dur > TETO_PLANO * DUR_MUSICA + 1e-9;

    const serve = (p: Pedaco, dur: number) =>
      (p.tipo !== "tpc" || emSopro(t, dur)) &&
      (p.i !== RESERVA_ALTO || t > DUR_MUSICA * 0.7) &&
      p.i !== RESERVA_FIM &&
      (musAnt === null || p.musico === null || p.musico === musAnt) &&
      !recua(p, dur) &&
      !saturado(p, dur) &&
      !(corrida && anterior !== undefined && p.i === anterior.plano) &&
      p.dur >= MIN_SEG;

    // duracoes possiveis: ate a proxima posicao da grade que nao passe do
    // segmento, de MAX_SEG, nem do que resta de musica
    const teto = Math.min(MAX_SEG, fimSeg - t, resta);
    const cabe = g.slice(j + 1).filter((x) => x - t >= MIN_SEG && x - t <= teto + 1e-9);
    // Uma duracao que deixa menos do que o minimo ate o fim do segmento cria um
    // buraco: a proxima posicao nao cabe num corte e a peca perde uma batida.
    const inteiras = cabe.filter((x) => fimSeg - x < 1e-9 || fimSeg - x >= MIN_SEG);
    const opcoes = inteiras.length ? inteiras : cabe;
    // Pular uma posicao da grade deixa buraco na linha do tempo. Hoje nao
    // acontece; se acontecer, e defeito do catalogo ou da grade, nao algo a
    // engolir.
    if (!opcoes.length) throw new Error(`sem duracao possivel em ${t.toFixed(3)}s`);

    // Dentro do sopro o close tem precedencia: 89,6 s de material existem so
    // para estes 5 segundos. Mas so vale forcar quando algum corte cabe
    // INTEIRO na janela — uma batida que apenas encosta no sopro nao aceita
    // close nenhum, e insistir ali jogava a escolha no afrouxamento.
    const quer = opcoes.some((x) => emSopro(t, x - t)) ? "tpc" : null;
    const corAnt = anterior ? planoDe(anterior.plano).cor : null;

    /**
     * Quanto este pedaco merece entrar agora. Maior e melhor.
     *
     * O criterio e ha quanto tempo o plano nao aparece, nao quantas vezes ja
     * apareceu: contar so o total empata quase todo mundo em zero, e o desempate
     * acaba sendo a ordem do catalogo — foi assim que uma primeira versao poz o
     * mesmo plano em 50 dos 105 cortes.
     */
    const escore = (p: Pedaco) =>
      out.length - (ultimo.get(p.i) ?? -99) - (usos.get(p.i) ?? 0) * 2 -
      // Tambem espalha por TIPO de imagem. Sem isso a bateria, que e o tipo
      // com mais planos, tomava 54% da peca: a conta por plano a espalhava
      // entre dezenove planos diferentes e nao via que eram todos a mesma
      // coisa na tela.
      (segundos.get(p.tipo) ?? 0) * PESO_TIPO;

    /** O melhor par (pedaco, duracao) sob um filtro, varrendo todas as duracoes. */
    const melhor = (ok: (p: Pedaco) => boolean) => {
      let r: { p: Pedaco; dur: number } | null = null;
      for (const x of opcoes) {
        const d = x - t;
        for (const p of P) {
          if (!serve(p, d) || p.dur < d || !ok(p)) continue;
          if (!r || escore(p) > escore(r.p) || (escore(p) === escore(r.p) && d > r.dur))
            r = { p, dur: d };
        }
      }
      return r;
    };

    // A cor cede por ultimo, nunca as quatro regras duras: um close fora do
    // sopro ou um salto entre os dois trompetistas e um erro que se ve; uma
    // troca de cor no lugar errado e so menos bonita.
    const escolha =
      (quer ? melhor((p) => p.tipo === "tpc" && p.cor === alvo) : null) ??
      (quer ? melhor((p) => p.tipo === "tpc") : null) ??
      melhor((p) => p.tipo !== "tpc" && p.cor === alvo) ??
      (corAnt && corAnt !== alvo ? melhor((p) => p.tipo !== "tpc" && p.cor === corAnt) : null) ??
      melhor((p) => p.tipo !== "tpc");
    if (!escolha) throw new Error(`sem plano possivel em ${t.toFixed(3)}s`);

    const { p, dur } = escolha;
    out.push(corte(p, t, dur, pontoDeEntrada(p, dur)));
    // Com tolerancia, nao por igualdade exata: `dur` vem de `x - t` para algum
    // x da grade, e `t + (x - t)` nem sempre devolve x em IEEE 754 — de 1514
    // pares legais da grade atual, dois falham. E se mesmo assim a grade nao se
    // reencontrar, o certo e gritar: um `break` aqui acabaria a peca no meio da
    // musica, em silencio, e so a cobertura agregada notaria.
    j = g.findIndex((y) => Math.abs(y - (t + dur)) < 1e-9);
    if (j < 0) throw new Error(`a grade perdeu o instante ${(t + dur).toFixed(6)}`);
  }
  return out;
}
