// As curvas do movimento.
//
// A montagem anterior movia tudo com interpolação linear, e é por isso que ela
// lê como planilha: uma coisa que vai de A a B em velocidade constante não tem
// peso. O que dá peso é arrancar, passar do ponto e assentar.
//
// As quatro funções vêm do kit de motion graphics que o dono trouxe
// (Barty-Bart/motion-graphics, skill `explainer-high-energy`), adaptadas aos
// nomes do projeto. São puras: mesma entrada, mesma saída, qualquer quadro
// desenhável sozinho e fora de ordem — que é o contrato do Remotion.

export const prender = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x));

/** Quanto `t` avançou dentro da janela `[a, b]`, de 0 a 1, preso nas pontas. */
export const passo = (t: number, a: number, b: number): number => prender((t - a) / (b - a));

const suave = (x: number): number => {
  const v = prender(x);
  return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
};

const entre = (a: number, b: number, k: number): number => a + (b - a) * k;

/**
 * A resposta de uma mola amortecida, de 0 a 1.
 *
 * @param velocidade 8 é lenta, 14 normal, 22 seca.
 * @param amortecimento abaixo de 1 passa do ponto (0,6 a 0,7 para impacto);
 * 1 chega sem passar.
 */
export function mola(t: number, velocidade = 14, amortecimento = 0.82): number {
  if (t <= 0) return 0;
  if (amortecimento >= 1) return 1 - Math.exp(-velocidade * t) * (1 + velocidade * t);
  const wd = velocidade * Math.sqrt(1 - amortecimento * amortecimento);
  return (
    1 -
    Math.exp(-amortecimento * velocidade * t) *
      (Math.cos(wd * t) + ((amortecimento * velocidade) / wd) * Math.sin(wd * t))
  );
}

/** Um valor que muda de alvo várias vezes, com uma mola para cada troca. */
export const trilha =
  (inicial: number, chaves: [number, number, number?, number?][]) =>
  (t: number): number => {
    let v = inicial;
    let anterior = inicial;
    for (const [quando, alvo, velocidade, amortecimento] of chaves) {
      v += (alvo - anterior) * mola(t - quando, velocidade, amortecimento);
      anterior = alvo;
    }
    return v;
  };

/** Quadros-chave com suavização — o que move uma câmera sem solavanco. */
export const kf =
  (chaves: [number, number, ((x: number) => number)?][]) =>
  (t: number): number => {
    if (t <= chaves[0][0]) return chaves[0][1];
    for (let i = 1; i < chaves.length; i++) {
      const [a, va] = chaves[i - 1];
      const [b, vb, curva = suave] = chaves[i];
      if (t <= b) return entre(va, vb, curva((t - a) / (b - a)));
    }
    return chaves[chaves.length - 1][1];
  };

/** Números ao acaso, mas sempre os mesmos: um quadro precisa ser refazível. */
export const semente =
  (s: number) =>
  (): number => {
    s = (s + 0x6d2b79f5) | 0;
    s = Math.imul(s ^ (s >>> 15), 1 | s);
    s ^= s + Math.imul(s ^ (s >>> 7), 61 | s);
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
  };

/**
 * Uma trajetória que PASSA pelos pontos sem parar neles.
 *
 * É a curva da câmera, e existe por um defeito que custou caro: `kf` encadeia
 * easeInOutCubic entre cada par de chaves, e essa curva começa e termina com
 * velocidade zero. Num elemento que entra e sai, isso é o que a faz parecer
 * suave. Numa câmera com sete chaves, são sete paradas completas no meio de um
 * movimento contínuo — acelera, para, acelera, para. O olho lê cada parada
 * como um corte, e foi exatamente assim que o dono descreveu: mecânico.
 *
 * Aqui a tangente em cada ponto vem da inclinação dos VIZINHOS, não de zero:
 * a câmera chega ao ponto já em movimento e sai sem hesitar. O limitador de
 * Fritsch-Carlson segura as tangentes em 2,4 vezes a inclinação local, o que
 * garante duas coisas que uma spline solta não garante: ela não passa do ponto
 * e volta (numa viagem em profundidade isso é a câmera andando de ré), e a
 * velocidade no meio de um trecho não despenca.
 *
 * Fora das pontas, segura o valor da ponta — a câmera não extrapola para fora
 * do roteiro.
 */
export function catmull(chaves: [number, number][]): (t: number) => number {
  const n = chaves.length;
  if (n === 0) return () => 0;
  if (n === 1) return () => chaves[0][1];

  // A inclinação de cada trecho.
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    d.push((chaves[i + 1][1] - chaves[i][1]) / (chaves[i + 1][0] - chaves[i][0]));
  }

  // A tangente em cada ponto: média dos dois trechos vizinhos, segurada para
  // não ultrapassar e voltar. Nas pontas, a inclinação do único trecho.
  const m: number[] = new Array(n);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) {
      // Um extremo local: aqui a parada é correta, a curva inverte mesmo.
      m[i] = 0;
    } else {
      const bruta = (d[i - 1] + d[i]) / 2;
      const teto = 2.4 * Math.min(Math.abs(d[i - 1]), Math.abs(d[i]));
      m[i] = Math.sign(bruta) * Math.min(Math.abs(bruta), teto);
    }
  }

  return (t: number): number => {
    if (t <= chaves[0][0]) return chaves[0][1];
    if (t >= chaves[n - 1][0]) return chaves[n - 1][1];
    let i = 0;
    while (i < n - 2 && t > chaves[i + 1][0]) i++;
    const [x0, p0] = chaves[i];
    const [x1, p1] = chaves[i + 1];
    const h = x1 - x0;
    const s = (t - x0) / h;
    const s2 = s * s;
    const s3 = s2 * s;
    // Hermite cúbica.
    return (
      (2 * s3 - 3 * s2 + 1) * p0 +
      (s3 - 2 * s2 + s) * h * m[i] +
      (-2 * s3 + 3 * s2) * p1 +
      (s3 - s2) * h * m[i + 1]
    );
  };
}
