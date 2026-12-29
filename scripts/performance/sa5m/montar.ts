// O motor da SA5M: mapa de frases + catalogo -> lista de cortes.
//
// A diferenca para o motor da performance anterior esta em UMA linha de
// politica. La, o catalogo tinha 5,1x mais peca do que material, e a pergunta
// era "qual pedaco esta ha mais tempo sem aparecer". Aqui sobra material
// (1,25x) e a pergunta e outra: "onde a coreografia esta agora". O agendador
// carrega um ponteiro pela linha do tempo do video, que so anda para a frente,
// e escolhe o pedaco mais proximo dele que sirva ao que a musica pede.
//
// Isso resolve de graca o que um agendador por idade nao tem como resolver:
// passo que vem depois nunca vem antes, e os adereços que entram em cena no
// meio (bolsa, bone) nunca reaparecem antes da hora.
//
// Trabalha em QUADROS INTEIROS do comeco ao fim e so volta para segundos na
// saida: em segundos o arredondamento de cada corte deixa buraco de um quadro
// entre eles, que no video aparece como piscada preta.

import { PLANOS, util, type Pedaco } from "./catalogo";

export interface Corte {
  /** Tempo na peca, em segundos. */
  t: number;
  dur: number;
  /** Indice do plano no video base. */
  plano: number;
  /** Tempo no video base de onde este corte sai. */
  fonte: number;
  /** Quadros de fusao com o corte anterior. 0 = corte seco. */
  fusao: number;
}

/** O ritmo medido da musica. Ver `medir.py ritmo`. */
export interface Ritmo {
  bpm: number;
  /** Segundo da primeira batida. */
  t0: number;
}

export interface Frases {
  dur: number;
  frases: [number, number][];
  vazios: [number, number][];
}

type Tipo = "canto" | "aoRedor";
interface Trecho {
  a: number;
  z: number;
  tipo: Tipo;
  longa: boolean;
}

/** Quadros de fusao, quando ha material para fundir. */
export const FUSAO = 8;
/** Nenhum corte e mais curto do que isto, em segundos. */
export const MIN_SEG = 0.8;
/** Respiracao: buraco menor do que isto nao vira cena ao redor. */
export const RESPIRACAO = 1.0;

/**
 * Quanto o ponteiro pode recuar, em segundos de video.
 *
 * Nao e zero porque repetir um trecho proximo e a unica forma de esticar 155 s
 * de material para 195 s de peca. E e pequeno porque o passo de danca de um
 * compasso atras ainda e o mesmo passo.
 *
 * Comecou em 7 s, que pareceu pouco e nao era: a esta musica sao QUATRO
 * compassos, uma frase inteira de coreografia repetindo fora de ordem. O dono
 * viu na peca ("erro de sequencia") antes de qualquer teste pegar, porque o
 * teste media o limite e nao o que o limite custa. Dois compassos e o passo
 * vizinho; daí para tras e outra parte da danca.
 */
export const ATRAS = 3.5;
/** Quanto o ponteiro pode adiantar, em segundos de video. */
export const FRENTE = 11;

/**
 * Divide a musica em trechos de canto e de cena ao redor. Um buraco menor do
 * que RESPIRACAO e respiracao no meio da frase, nao deixa de cantar.
 */
function trechos(
  fr: [number, number][],
  total: number,
  F: (s: number) => number,
  naGrade: (q: number) => number,
): Trecho[] {
  const out: Trecho[] = [];
  let cur = 0;
  for (const [sa, sz] of fr) {
    // A fronteira da frase vai para a grade da batida. Ela saiu da medicao da
    // voz, onde um deslocamento de ate meia batida nao muda nada que se ouca —
    // e e o que faz TODO corte dentro do trecho cair no compasso, inclusive o
    // ultimo, que e limitado pelo fim do trecho e nao pelo tamanho do pedaco.
    const a = naGrade(F(sa));
    const z = Math.min(naGrade(F(sz)), total);
    if (a > cur) {
      const buraco = a - cur;
      if (buraco < F(RESPIRACAO) && out.length && out.at(-1)!.tipo === "canto") {
        out.at(-1)!.z = a;
      } else {
        out.push({ a: cur, z: a, tipo: "aoRedor", longa: false });
      }
    }
    if (z > Math.max(a, cur)) {
      const inicio = Math.max(a, cur);
      if (out.length && out.at(-1)!.tipo === "canto" && out.at(-1)!.z === inicio) {
        out.at(-1)!.z = z;
        out.at(-1)!.longa ||= sz - sa >= 6;
      } else {
        out.push({ a: inicio, z, tipo: "canto", longa: sz - sa >= 6 });
      }
    }
    cur = Math.max(cur, z);
  }
  if (cur < total) out.push({ a: cur, z: total, tipo: "aoRedor", longa: false });
  return juntaCurtos(out.filter((s) => s.z > s.a), F(MIN_SEG));
}

/**
 * Trecho mais curto do que um corte minimo nao pode existir: ele renderia um
 * corte so, e esse corte sairia menor do que MIN_SEG — a lasca que nao le
 * como corte, le como defeito. Ele e absorvido pelo vizinho, que fica com o
 * tipo do lado mais longo.
 */
function juntaCurtos(segs: Trecho[], min: number): Trecho[] {
  const out: Trecho[] = [];
  for (const s of segs) {
    const anterior = out.at(-1);
    if (s.z - s.a >= min || !anterior) {
      out.push({ ...s });
      continue;
    }
    anterior.z = s.z;
    anterior.longa ||= s.longa;
    if (s.z - s.a > anterior.z - anterior.a - (s.z - s.a)) anterior.tipo = s.tipo;
  }
  // O primeiro trecho pode ter ficado curto sozinho: ele cede ao seguinte.
  while (out.length > 1 && out[0]!.z - out[0]!.a < min) {
    out[1]!.a = out[0]!.a;
    out.shift();
  }
  return out;
}

/** O trecho da linha do tempo do video que a peca percorre. */
export function extensao(): [number, number] {
  const dentro = PLANOS.filter((p) => p.tipo !== "fora");
  const a = Math.min(...dentro.map((p) => util(p)[0]));
  const z = Math.max(...dentro.map((p) => util(p)[1]));
  return [a, z];
}

export function montar(frases: Frases, pecas: Pedaco[], fps = 30, ritmo?: Ritmo): Corte[] {
  const F = (s: number) => Math.round(s * fps);
  const Fp = (s: number) => Math.floor(s * fps + 1e-9);
  const total = F(frases.dur);

  /**
   * O quadro mais proximo da grade da batida.
   *
   * A grade e de MEIAS batidas: a batida inteira desta musica dura 859 ms, e
   * so ela deixaria o corte mais curto em 859 ms — perto demais do minimo para
   * o motor ter escolha. Na meia batida cabe o corte de 1,3 s que a peca mais
   * usa, e o ouvido nao distingue uma da outra num corte de imagem.
   *
   * Sem ritmo, identidade: as pecas anteriores chamam `montar` com tres
   * argumentos e continuam cortando como cortavam.
   */
  const meia = ritmo ? (fps * 60) / ritmo.bpm / 2 : 0;
  const q0 = ritmo ? ritmo.t0 * fps : 0;
  const naGrade = (q: number) => (meia ? Math.round(q0 + Math.round((q - q0) / meia) * meia) : q);

  const segs = trechos(frases.frases, total, F, naGrade);

  const [aVideo, zVideo] = extensao();
  // O ponteiro tem de chegar ao fim do material junto com o fim da musica.
  const razao = (zVideo - aVideo) / frases.dur;

  const chave = (p: Pedaco) => `${p.plano}@${p.inicio.toFixed(2)}`;
  const MIN = Math.max(1, F(MIN_SEG));

  // "O fim nao pode ser sobra": o ultimo plano do video — ela em close,
  // parada na pose de encerramento — sai da roda e fica guardado para o
  // ultimo corte. Sem isso ele e so mais um pedaco perto do ponteiro no fim,
  // e a peca termina alternando entre ele e o vizinho, que pisca.
  const fecho = pecas.at(-1)!;
  const ultimoSeg = segs.at(-1);
  const Ffecho = Fp(fecho.dur);

  let pos = aVideo;
  /** O ponto mais avancado que a peca ja mostrou. O ponteiro nunca recua alem
   *  de ATRAS daqui, mesmo que `pos` ande para tras por arredondamento. */
  let maisLonge = aVideo;

  const out: Corte[] = [];

  const escolher = (quer: Tipo, precisa: number): Pedaco | undefined => {
    const prev = out.at(-1);
    const piso = Math.max(aVideo, maisLonge - ATRAS);
    const regras = [
      // Nunca o mesmo pedaco duas vezes seguidas.
      (p: Pedaco) => !prev || chave(p) !== `${prev.plano}@${prev.fonte.toFixed(2)}`,
      // Nao voltar ao plano de DOIS cortes atras. Isso cobre as duas formas
      // de a imagem pular dentro de si: tres cortes seguidos do mesmo plano
      // (A-A-A) e o vaivem entre dois (A-B-A-B), que a regra antiga nao via —
      // no fim do material sobravam dois closes quase iguais dentro da janela
      // e a peca passou quinze segundos balancando entre eles. Dois seguidos
      // (A-A) continuam valendo: ali o salto e de proposito.
      (p: Pedaco) => out.length < 2 || out.at(-2)!.plano !== p.plano,
    ];

    // A JANELA e a ultima coisa a ceder, e cede pouco. Trocar o tipo que a
    // musica pede e so uma escolha diferente; alargar a janela e a
    // coreografia fora de ordem, que e o que este motor existe para impedir.
    //
    // Uma janela sem teto desfaz o motor inteiro: na primeira vez em que o
    // tipo pedido faltava perto do ponteiro, a busca saltava para o fim do
    // material, `maisLonge` subia junto e a peca passava o resto presa la —
    // 17 planos dos 33, um pedaco usado 31 vezes.
    const cabe = (p: Pedaco, frente: number, exigeTipo: boolean, n: number) =>
      p !== fecho &&
      (!exigeTipo || p.tipo === quer) &&
      p.inicio >= piso &&
      p.inicio <= pos + frente &&
      // Trecho curto demais para dois cortes decentes: so serve pedaco que o
      // cubra inteiro, senao o que sobra vira lasca. Fica FORA das regras de
      // baixo porque elas se afrouxam, e afrouxar esta devolve justamente a
      // lasca que ela existe para evitar.
      (precisa === 0 || Fp(p.dur) >= precisa) &&
      regras.slice(0, n).every((r) => r(p));

    for (const frente of [FRENTE, FRENTE * 2]) {
      for (let n = regras.length; n >= 0; n--) {
        for (const exigeTipo of [true, false]) {
          const ok = pecas.filter((p) => cabe(p, frente, exigeTipo, n));
          if (ok.length) return maisPerto(ok, pos);
        }
      }
    }
    // Ultimo recurso: o pedaco mais proximo do ponteiro que nao viole o piso.
    // Buraco na peca seria pior, e o piso e a unica coisa que nunca cede.
    const resto = pecas.filter(
      (p) => p !== fecho && p.inicio >= piso && (precisa === 0 || Fp(p.dur) >= precisa),
    );
    return resto.length ? maisPerto(resto, pos) : undefined;
  };

  /**
   * Leva o FIM do corte ao ponto de grade mais proximo que ainda caiba. O
   * inicio ja esta na grade por inducao: o primeiro corte de cada trecho
   * comeca onde o trecho comeca, que `trechos` encaixou, e cada corte seguinte
   * comeca onde o anterior terminou.
   *
   * Procura do ponto mais proximo para fora: a emenda anda o minimo possivel
   * para chegar ao compasso. Se nenhum ponto couber entre o corte minimo e o
   * que resta do pedaco, fica como estava — compasso perdido e melhor do que
   * lasca ou buraco.
   */
  const encaixa = (tIni: number, d: number, maxD: number): number => {
    if (!meia) return d;
    const k = Math.round((tIni + d - q0) / meia);
    for (const kk of [k, k - 1, k + 1, k - 2, k + 2, k - 3, k + 3]) {
      const cand = naGrade(q0 + kk * meia) - tIni;
      if (cand >= MIN && cand <= maxD) return cand;
    }
    return d;
  };

  let longas = 0;
  let prevAte = 0;
  for (const seg of segs) {
    let t = seg.a;
    let noTrecho = 0;
    const relevo = seg.longa ? 1 + (longas % 3) : -1;
    while (t < seg.z) {
      const resta = seg.z - t;
      const quer: Tipo = noTrecho === relevo ? "aoRedor" : seg.tipo;
      const precisa = resta <= 2 * MIN ? resta : 0;
      // O fecho entra quando o que falta da peca cabe nele.
      const naPonta = seg === ultimoSeg && resta <= Ffecho;
      const p = naPonta ? fecho : escolher(quer, precisa);
      if (!p) break;
      let d = Math.min(Fp(p.dur), resta);
      const sobra = resta - d;
      if (sobra > 0 && sobra < MIN) d = Math.max(MIN, resta - MIN);
      if (d > Fp(p.dur)) d = Fp(p.dur);
      d = encaixa(t, d, Math.min(Fp(p.dur), resta));
      // Perto do fim, este corte termina exatamente onde o fecho comeca, para
      // que o fecho caiba inteiro e a peca nao acabe no meio de outro plano.
      if (seg === ultimoSeg && !naPonta && resta - d < Ffecho) {
        // Tambem na grade: e a emenda que abre o fecho, tao visivel quanto as
        // outras. O fecho absorve a diferenca — ele corta por `min(dur, resta)`
        // e nao tem nada depois dele para desencaixar.
        const alvo = encaixa(t, resta - Ffecho, Fp(p.dur));
        if (alvo >= MIN && alvo <= Fp(p.dur)) d = alvo;
      }
      const prev = out.at(-1);
      const mesmoPlano = prev !== undefined && prev.plano === p.plano && prevAte === p.ate;
      const sobraReal =
        prev === undefined ? 0 : Math.floor((prevAte - (prev.fonte + prev.dur)) * fps);
      out.push({
        t: t / fps,
        dur: d / fps,
        plano: p.plano,
        fonte: p.inicio,
        fusao: mesmoPlano ? Math.max(0, Math.min(FUSAO, sobraReal)) : 0,
      });
      prevAte = p.ate;
      maisLonge = Math.max(maisLonge, p.inicio);
      pos = Math.max(pos, aVideo) + (d / fps) * razao;
      t += d;
      noTrecho++;
    }
    if (seg.longa) longas++;
  }
  return out;
}

function maisPerto(ok: Pedaco[], pos: number): Pedaco {
  let melhor = ok[0]!;
  let dist = Infinity;
  for (const p of ok) {
    // Empate desfeito a favor de quem esta a frente: a peca anda.
    const d = Math.abs(p.inicio - pos) + (p.inicio < pos ? 0.01 : 0);
    if (d < dist) {
      dist = d;
      melhor = p;
    }
  }
  return melhor;
}
