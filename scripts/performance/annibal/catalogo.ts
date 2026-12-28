/**
 * Catalogo dos planos do video base da performance do Annibal Paris.
 *
 * Duas coisas moram aqui, e elas tem origens diferentes:
 *
 *  - TIPO e MUSICO vieram de OLHAR os 76 planos. Nao ha como medir se alguem
 *    esta com o bocal na boca ou so segurando o instrumento.
 *  - COR vem da medicao (dados/annibal-cor.json). Medir foi melhor do que
 *    olhar: classifiquei a sequencia 44-49 como "quente" vendo folhas de
 *    contato pequenas, e a medicao mostrou croma 0,06-0,16 — o que eu lia
 *    como luz laranja era a pele e a camisa bege do musico.
 *
 * As listas de exclusao sao por INDICE, e por isso os planos medidos estao no
 * git: uma re-exportacao diferente do video renumeraria tudo em silencio.
 */
import planos from "../dados/annibal-planos.json";
import cores from "../dados/annibal-cor.json";

export type Tipo = "voc" | "tpc" | "tpa" | "bat" | "pal" | "pla";
export type Cor = "azul" | "ciano" | "verde" | "roxo" | "quente" | "escuro";

export interface Plano {
  i: number;
  tipo: Tipo;
  cor: Cor;
  /** "A" e "B" sao os DOIS trompetistas; null em quem nao toca trompete. */
  musico: "A" | "B" | null;
}

/**
 * Planos que nao entram na peca.
 *
 *  - 17, 24, 28, 33: o logotipo do bumbo e legivel, e nao ha janela limpa
 *    dentro deles. Conferido quadro a quadro.
 *  - 6, 18, 35, 40, 52, 68: blackout.
 *  - 51, 54, 62, 63, 69: flash branco estourado.
 */
export const FORA = [6, 17, 18, 24, 28, 33, 35, 40, 51, 52, 54, 56, 62, 63, 68, 69];

/**
 * Grupos que o detector partiu por flash de luz, mas que sao um plano continuo.
 * Cortar entre eles seria cortar no meio de um plano, nao entre planos.
 */
export const FUNDIDOS = [[44, 45, 46, 47]];

/** Segundos aparados de cada ponta de um plano, longe do corte do detector. */
export const APARA = 0.2;
/** Tamanho nominal de um pedaco. */
export const ALVO = 2.6;
/** Nenhum pedaco nasce menor do que isto. */
export const MIN = 0.8;

/** Close com o bocal na boca: so pode entrar onde a musica tem sopro. */
const TPC = [0, 7, 11, 13, 19, 21, 31, 39, 41, 44, 45, 46, 47, 49, 58, 59, 66];
/**
 * Trompete em plano aberto ou silhueta: nao se le se o som esta saindo.
 * 17 e 33 tambem sao, mas saem pelo logotipo do bumbo.
 */
const TPA = [15, 42, 43, 55, 56, 57, 60];
const BAT = [1, 2, 3, 4, 5, 9, 12, 14, 16, 22, 26, 32, 34, 48, 53, 61, 64, 71, 73];
const VOC = [8, 10, 20, 23, 25, 27, 29, 30];
const PLA = [74];

function tipoDe(i: number): Tipo {
  if (TPC.includes(i)) return "tpc";
  if (TPA.includes(i)) return "tpa";
  if (BAT.includes(i)) return "bat";
  if (VOC.includes(i)) return "voc";
  if (PLA.includes(i)) return "pla";
  return "pal";
}

/**
 * Nome da cor a partir da matiz medida.
 *
 * Croma baixo vira "escuro" antes de olhar a matiz: num palco quase preto a
 * matiz do pouco que sobra e ruido, e dois planos pretos continuam parecendo a
 * mesma cena qualquer que seja o grau que a conta devolveu.
 */
export function nomeCor(c: { matiz: number; croma: number; luma: number }): Cor {
  if (c.croma < 0.06 || c.luma < 30) return "escuro";
  const m = c.matiz;
  if (m >= 300 || m < 75) return "quente";
  if (m < 150) return "verde";
  if (m < 195) return "ciano";
  if (m < 238) return "azul";
  return "roxo";
}

export const PLANOS: Plano[] = planos
  .map((_, i) => i)
  .filter((i) => !FORA.includes(i))
  .map((i) => ({
    i,
    tipo: tipoDe(i),
    cor: nomeCor(cores[i]!),
    musico: tipoDe(i).startsWith("tp") ? (i === 0 ? "A" : "B") : null,
  }));

export interface Pedaco {
  i: number;
  /** Instante no video base. */
  t: number;
  dur: number;
  tipo: Tipo;
  cor: Cor;
  musico: "A" | "B" | null;
}

/**
 * Os trechos utilizaveis de cada plano, ja aparados e fatiados.
 *
 * Um grupo fundido se parte onde houver plano excluido no meio: a exclusao
 * vence a fusao, senao um corte nascido dentro do grupo poderia cair num
 * quadro branco estourado que a lista de exclusao tinha tirado.
 */
export function pedacos(fora: number[] = FORA, fundidos: number[][] = FUNDIDOS): Pedaco[] {
  const out: Pedaco[] = [];
  const vistos = new Set<number>();
  for (const p of PLANOS) {
    if (vistos.has(p.i)) continue;
    const grupo = fundidos.find((g) => g.includes(p.i)) ?? [p.i];
    // Todo membro do grupo fica visto, excluido ou nao: parar no primeiro
    // excluido e sair sem marcar os seguintes fazia o laco de fora chegar
    // neles, re-resolver o mesmo grupo e emitir a MESMA faixa de tempo sob
    // outro rotulo — tres rotulos para uma tomada so, e o material depois da
    // exclusao perdido. Sob rotulos diferentes, as regras de repeticao, de cor
    // e o rodizio LRU nao enxergam que e a mesma imagem.
    for (const k of grupo) vistos.add(k);
    // o grupo vira trechos corridos, um por faixa limpa entre exclusoes
    const trechos: number[][] = [];
    let corrido: number[] = [];
    for (const k of grupo) {
      if (fora.includes(k)) { if (corrido.length) trechos.push(corrido); corrido = []; continue; }
      corrido.push(k);
    }
    if (corrido.length) trechos.push(corrido);

    for (const t0 of trechos) {
      const dono = PLANOS.find((x) => x.i === t0[0]!) ?? p;
      const ini = planos[t0[0]!]![0] + APARA;
      const ult = t0.at(-1)!;
      const fim = planos[ult]![0] + planos[ult]![1] - APARA;
      for (let t = ini; fim - t >= MIN; t += ALVO)
        out.push({ i: dono.i, t, dur: Math.min(ALVO, fim - t),
          ...{ tipo: dono.tipo, cor: dono.cor, musico: dono.musico } });
    }
  }
  return out;
}
