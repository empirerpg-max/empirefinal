// O motor: mapa de frases + catalogo de pedacos -> lista de cortes.
//
// Trabalha em QUADROS INTEIROS do comeco ao fim e so volta para segundos na
// saida. Em segundos, um limite de frase como 36,27 s nao cai em quadro, e o
// arredondamento de cada corte deixa buraco de um quadro entre eles — que no
// video aparece como piscada preta.

import { APARA, type Momento, type Pedaco } from "./catalogo";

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
/**
 * Nenhum corte e mais curto do que isto, em segundos.
 *
 * Nao e so higiene: numa peca cujos outros cortes duram de 1 a 3,8 s, uma
 * lasca de 0,27 s nao le como corte, le como defeito.
 */
export const MIN_SEG = 0.8;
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
 * Onde, na musica, ela levanta do piano.
 *
 * Nao e escolha de gosto. O video base tem dois momentos dela — sentada ao
 * piano e em pe com o microfone — com quantidades diferentes de material. Se
 * a virada cair em qualquer lugar, um dos lados reusa o dobro do outro e
 * aparece como loop.
 *
 * O ponto e o que iguala o REUSO dos dois lados. Nao basta dividir pelo
 * material dela: os planos sem ela servem aos dois atos, entao o ato mais
 * longo repete tambem os respiros. Com r de respiro, m1 e m2 dela, igualar
 * T/(m1+r) a (dur-T)/(m2+r) da T = dur*(m1+r)/(m1+m2+2r). Depois disso, o
 * ponto vai para o silencio da voz mais proximo: ela levanta entre duas
 * frases, nunca no meio de uma.
 */
export function pontoDaVirada(frases: Frases, pecas: Pedaco[]): number {
  const soma = (f: (p: Pedaco) => boolean) =>
    pecas.filter((p) => f(p) && !p.vira).reduce((s, p) => s + p.dur, 0);
  const m1 = soma((p) => p.momento === 1);
  const m2 = soma((p) => p.momento === 2);
  const r = soma((p) => p.momento === undefined);
  const quando = (frases.dur * (m1 + r)) / (m1 + m2 + 2 * r);
  let melhor = quando;
  let perto = Infinity;
  for (const [a, z] of frases.vazios) {
    if (z - a < 2 || a <= 0) continue;
    const d = Math.abs(a - quando);
    if (d < perto) {
      perto = d;
      melhor = a;
    }
  }
  return melhor;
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
  // Para baixo ao medir PEDACO: arredondar para cima faz o corte terminar
  // depois do fim do pedaco, e o que vem depois pode ser plano excluido.
  const Fp = (s: number) => Math.floor(s * fps + 1e-9);
  const total = F(frases.dur);
  const segs = trechos(frases.frases, total, F);

  const chave = (p: Pedaco) => `${p.plano}@${p.inicio.toFixed(2)}`;
  const visto = new Map<string, number>(); // chave -> tempo (s) do ultimo uso
  const pares = new Set<string>();
  const notaLonga = (s: number) => frases.frases.some(([a, z]) => s >= a && s < z && z - a >= 3);

  // "O fim nao pode ser sobra": um pedaco forte sai da roda e fica guardado
  // para a frase final. Sem isso o ultimo trecho recebe o que sobrou.
  const MIN = Math.max(1, F(MIN_SEG));
  const forte = pecas.find((p) => p.plano === 17) ?? pecas.find((p) => p.plano === 21);
  const ultimoCanto = segs.map((s) => s.tipo).lastIndexOf("canto");

  const out: Corte[] = [];
  const vira = pontoDaVirada(frases, pecas);
  // Antes disto a musica e so instrumental: e a abertura, e e o unico lugar
  // onde os planos de sol baixo nao brigam com a luz do resto da peca.
  const abre = frases.frases[0]?.[0] ?? 0;
  const pecaDaVirada = pecas.find((p) => p.vira);
  let viradaFeita = false;

  const escolher = (
    quer: Tipo,
    s: number,
    reservado: boolean,
    precisa: number,
  ): Pedaco | undefined => {
    const prev = out.at(-1);
    // O momento fica FORA das regras de baixo porque elas se afrouxam quando o
    // material aperta, e continuidade nao e preferencia: ela nao pode voltar ao
    // piano depois de levantar, nem estar em pe antes. Plano sem ela (momento
    // ausente) serve dos dois lados.
    const agora: Momento = s < vira ? 1 : 2;
    const base = pecas.filter(
      (p) =>
        p.tipo === quer &&
        !p.vira &&
        (p.momento === undefined || p.momento === agora) &&
        (p.so !== "abertura" || s < abre) &&
        (reservado || !forte || chave(p) !== chave(forte)),
    );
    const regras = [
      (p: Pedaco) => p.boca !== "sustentada" || notaLonga(s),
      (p: Pedaco) =>
        !prev || prev.plano !== p.plano || Math.abs(p.inicio - (prev.fonte + prev.dur)) > 0.5,
      // Dois cortes seguidos do mesmo plano ja sao um salto dentro da mesma
      // imagem. Quatro sao a imagem pulando para a frente e para tras dentro
      // de si, que foi o que apareceu no primeiro corte do refrao 1.
      (p: Pedaco) => {
        let n = 0;
        for (let i = out.length - 1; i >= 0 && out[i]!.plano === p.plano; i--) n++;
        return n < 2;
      },
      (p: Pedaco) => !prev || !pares.has(`${chave2(prev)}>${chave(p)}`),
      // Trecho curto demais para dois cortes decentes: so serve pedaco que o
      // cubra inteiro, senao o que sobra vira lasca.
      (p: Pedaco) => precisa === 0 || Fp(p.dur) >= precisa,
    ];
    // Degraus ate 0, e nao um salto: com o pool de um ato so, [20,17,14,0]
    // caia direto em 0 e trazia de volta um pedaco visto ha 3 cortes.
    for (const jan of [janela, 17, 14, 11, 8, 5, 0]) {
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

  let longas = 0;
  let prevAte = 0;
  for (let si = 0; si < segs.length; si++) {
    const seg = segs[si]!;
    let t = seg.a;
    let noTrecho = 0;
    // O alivio nao pode cair sempre no mesmo lugar da frase: nove frases longas
    // quebrando todas no segundo corte e padrao, mesmo que cada corte varie.
    const relevo = seg.longa ? 1 + (longas % 3) : -1;
    while (t < seg.z) {
      const resta = seg.z - t;
      const quer: Tipo = noTrecho === relevo ? "aoRedor" : seg.tipo;
      const reservado = si === ultimoCanto && noTrecho === 0;
      const precisa = resta <= 2 * MIN ? resta : 0;
      // Ela levanta na primeira oportunidade depois do ponto: o gesto inteiro,
      // uma vez so, e so entao o lado "em pe" do catalogo se abre.
      const agoraVira = !viradaFeita && pecaDaVirada !== undefined && t / fps >= vira;
      const p = agoraVira
        ? pecaDaVirada
        : (reservado && forte) || escolher(quer, t / fps, reservado, precisa);
      if (agoraVira) viradaFeita = true;
      if (!p) break;
      let d = Math.min(Fp(p.dur), resta);
      // Se o que sobraria do trecho viraria lasca, este corte ENCOLHE e cede
      // quadros ao proximo. Nunca o contrario: esticar o corte alem do fim do
      // pedaco faz ele ler quadro depois do plano, e o plano seguinte pode ser
      // um dos excluidos por marca. A apara e de 0,2 s e a lasca chegava a
      // 0,28 s — a margem nao cobria.
      const sobra = resta - d;
      if (sobra > 0 && sobra < MIN) d = Math.max(MIN, resta - MIN);
      if (d > Fp(p.dur)) d = Fp(p.dur);
      const prev = out.at(-1);
      // Fundir pede o mesmo plano E o mesmo pedaco do catalogo: o p10 se parte
      // na virada, e os dois lados sao o mesmo plano com momentos diferentes —
      // fundir ali amassaria justamente o gesto que a peca precisa mostrar.
      const mesmoPlano =
        prev !== undefined && prev.plano === p.plano && prevAte === p.ate && !p.vira;
      // Quadros que existem de verdade depois do fim do corte anterior. Antes
      // isto era a apara (0,2 s), que vale so para plano sem janela propria.
      const sobraReal = prev === undefined ? 0 : Math.floor((prevAte - (prev.fonte + prev.dur)) * fps);
      out.push({
        t: t / fps,
        dur: d / fps,
        plano: p.plano,
        fonte: p.inicio,
        // Fundir pede imagem parecida dos dois lados E material entre os dois
        // trechos para a fusao sair de algum lugar. So o salto dentro do mesmo
        // plano tem as duas coisas; entre planos diferentes, fusao e enfeite.
        // A fusao come material DEPOIS do fim do corte anterior, e o unico
        // material garantido ali e a apara: `pedacos` corta o plano em
        // ini+apara .. ini+dur-apara, entao sobram apenas APARA segundos. Oito
        // quadros nao cabem em 0,2 s a 30 fps — uma fusao lia 65 ms alem do
        // plano, e o que vem depois do plano pode ser um dos excluidos.
        fusao: mesmoPlano ? Math.max(0, Math.min(FUSAO, sobraReal)) : 0,
      });
      prevAte = p.ate;
      if (prev) pares.add(`${chave2(prev)}>${chave(p)}`);
      visto.set(chave(p), t / fps);
      t += d;
      noTrecho++;
    }
    if (seg.longa) longas++;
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
