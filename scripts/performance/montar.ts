// O motor: mapa de frases + catalogo de pedacos -> lista de cortes.
//
// Trabalha em QUADROS INTEIROS do comeco ao fim e so volta para segundos na
// saida. Em segundos, um limite de frase como 36,27 s nao cai em quadro, e o
// arredondamento de cada corte deixa buraco de um quadro entre eles — que no
// video aparece como piscada preta.

import type { Pedaco } from "./catalogo";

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
  /** Frase de uma so vez, acima de 6 s: aceita UM corte ao redor no meio. */
  longa: boolean;
}

/** Quadros de fusao, quando ha material para fundir. */
export const FUSAO = 8;
/** Nenhum corte e mais curto do que isto. */
export const MIN_QUADROS = 8;
/** Respiracao: buraco menor do que isto nao vira cena ao redor. */
export const RESPIRACAO = 1.0;

/**
 * Divide a musica em trechos de canto e de cena ao redor.
 *
 * Um buraco menor do que RESPIRACAO e respiracao no meio da frase, nao deixa
 * de cantar: ele e engolido pelo trecho de canto anterior. Sem isso, cada
 * respirada viraria um corte de meio segundo para uma cena ao redor.
 */
function trechos(fr: [number, number][], total: number, F: (s: number) => number): Trecho[] {
  const out: Trecho[] = [];
  let cur = 0;
  for (const [sa, sz] of fr) {
    const a = F(sa);
    const z = F(sz);
    if (a > cur) {
      const anterior = out.at(-1);
      if (sa - cur / F(1) >= RESPIRACAO || !anterior || anterior.tipo !== "canto")
        out.push({ a: cur, z: a, tipo: "aoRedor", longa: false });
      else anterior.z = a;
    }
    out.push({ a, z, tipo: "canto", longa: sz - sa > 6 });
    cur = z;
  }
  if (cur < total) out.push({ a: cur, z: total, tipo: "aoRedor", longa: false });
  return out;
}

/**
 * Monta a lista de cortes.
 *
 * Em cada ponto da musica o tipo exigido ja esta decidido pelo trecho. Entre
 * os pedacos daquele tipo, escolhe o que ficou MAIS TEMPO sem aparecer: e o
 * que faz o reuso de 3,7x nao virar loop. O desempate exige que o par
 * (anterior, escolhido) ainda nao tenha acontecido, senao a peca ganha um
 * ritmo de "A depois B" que o olho pega.
 */
export function montar(frases: Frases, pecas: Pedaco[], fps = 30, janela = 20): Corte[] {
  const F = (s: number) => Math.round(s * fps);
  const total = F(frases.dur);
  const segs = trechos(frases.frases, total, F);

  const chave = (p: Pedaco) => `${p.plano}@${p.inicio.toFixed(2)}`;
  const visto = new Map<string, number>(); // chave -> tempo (s) do ultimo uso
  const pares = new Set<string>();
  const notaLonga = (s: number) => frases.frases.some(([a, z]) => s >= a && s < z && z - a >= 3);

  // "O fim nao pode ser sobra": um pedaco forte sai da roda e fica guardado
  // para a frase final. Sem isso o ultimo trecho recebe o que sobrou.
  const forte = pecas.find((p) => p.plano === 17) ?? pecas.find((p) => p.plano === 21);
  const ultimoCanto = segs.map((s) => s.tipo).lastIndexOf("canto");

  const out: Corte[] = [];
  const escolher = (quer: Tipo, s: number, reservado: boolean): Pedaco | undefined => {
    const prev = out.at(-1);
    const base = pecas.filter(
      (p) => p.tipo === quer && (reservado || !forte || chave(p) !== chave(forte)),
    );
    const regras = [
      (p: Pedaco) => p.boca !== "sustentada" || notaLonga(s),
      (p: Pedaco) =>
        !prev || prev.plano !== p.plano || Math.abs(p.inicio - (prev.fonte + prev.dur)) > 0.5,
      (p: Pedaco) => !prev || !pares.has(`${chave2(prev)}>${chave(p)}`),
    ];
    for (const jan of [janela, 17, 14, 0]) {
      const ok = base.filter(
        (p) =>
          (visto.get(chave(p)) === undefined || s - visto.get(chave(p))! >= jan) &&
          regras.every((r) => r(p)),
      );
      if (ok.length) return maisAntigo(ok, s, visto, chave);
    }
    // Afrouxa as regras uma a uma, da menos grave para a mais grave, antes de
    // devolver buraco. Buraco e sempre pior.
    for (let n = regras.length - 1; n >= 0; n--) {
      const ok = base.filter((p) => regras.slice(0, n).every((r) => r(p)));
      if (ok.length) return maisAntigo(ok, s, visto, chave);
    }
    return base[0] ?? pecas[0];
  };

  for (let si = 0; si < segs.length; si++) {
    const seg = segs[si]!;
    let t = seg.a;
    let noTrecho = 0;
    while (t < seg.z) {
      const resta = seg.z - t;
      const quer: Tipo = seg.longa && noTrecho === 1 ? "aoRedor" : seg.tipo;
      const reservado = si === ultimoCanto && noTrecho === 0;
      const p = (reservado && forte) || escolher(quer, t / fps, reservado);
      if (!p) break;
      let d = Math.min(F(p.dur), resta);
      // Nunca deixar lasca para tras: se o que sobraria do trecho e menor do
      // que o corte minimo, este corte leva o trecho ate o fim.
      if (resta - d < MIN_QUADROS) d = resta;
      const prev = out.at(-1);
      const mesmoPlano = prev !== undefined && prev.plano === p.plano;
      out.push({
        t: t / fps,
        dur: d / fps,
        plano: p.plano,
        fonte: p.inicio,
        // Fundir pede imagem parecida dos dois lados E material entre os dois
        // trechos para a fusao sair de algum lugar. So o salto dentro do mesmo
        // plano tem as duas coisas; entre planos diferentes, fusao e enfeite.
        fusao: mesmoPlano ? FUSAO : 0,
      });
      if (prev) pares.add(`${chave2(prev)}>${chave(p)}`);
      visto.set(chave(p), t / fps);
      t += d;
      noTrecho++;
    }
  }
  return out;
}

const chave2 = (c: Corte) => `${c.plano}@${c.fonte.toFixed(2)}`;

function maisAntigo(
  ok: Pedaco[],
  s: number,
  visto: Map<string, number>,
  chave: (p: Pedaco) => string,
): Pedaco {
  let melhor = ok[0]!;
  let idade = -1;
  for (const p of ok) {
    const u = visto.get(chave(p));
    const i = u === undefined ? Infinity : s - u;
    if (i > idade) {
      idade = i;
      melhor = p;
    }
  }
  return melhor;
}
