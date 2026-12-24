import { type Camera, type Objeto, naFrente } from "./camera";

// A planta do arquivo do ano.
//
// O lugar por onde a câmera viaja, com endereço fixo para cada carta. A
// viagem é sempre em +z; o que muda é a altura, o desvio lateral e o que
// existe dos dois lados.
//
// A ESCALA, que é a lição da TVING e o que a primeira sonda mostrou que eu
// tinha errado: a carta tem 900 de largura, então um corredor de 620 de cada
// lado é mais estreito que uma carta — as paredes invadiam a lente e tapavam
// a tela. Aqui o corredor tem 1250 de cada lado (2500 de vão, quase três
// cartas), que é o que deixa ver a parede inteira de perfil sem raspar nela.
// A sonda seguinte mostrou que 1250 ainda raspava, e o vão foi a 1480.
//
// As outras medidas seguem a mesma régua: a câmera anda a y=0, uma carta de
// pé ocupa de −630 a +630 em volta do seu centro, e uma torre de cinco
// andares tem 1450 de altura — um prédio, visto de baixo.

export type CartaNoMundo = Objeto & {
  /** Inclinação própria, em graus: nada no arquivo está perfeitamente reto. */
  tombo: number;
  /** De 0 a 1: quanto desta carta aparece inteira (as do fundo são vultos). */
  nitidez: number;
};

export type Ala = { nome: string; de: number; ate: number };

/** As cinco alas, na ordem em que a câmera as atravessa. */
export const ALAS: Ala[] = [
  { nome: "torres", de: 0, ate: 2600 },
  { nome: "descida", de: 2600, ate: 4200 },
  { nome: "corredor", de: 4200, ate: 9000 },
  { nome: "escada", de: 9000, ate: 11800 },
  { nome: "salao", de: 11800, ate: 14000 },
];

/**
 * Onde a câmera passa, em cada profundidade: a linha da viagem.
 *
 * A planta é construída em volta desta linha, e o teste confere que nada foi
 * posto em cima dela. Uma carta no caminho entra pela lente e tapa a tela.
 */
export function CAMINHO(z: number): { x: number; y: number } {
  // Começa no alto olhando o campo, desce até a altura de uma pessoa, segue
  // reta pelo corredor, sobe a escada e termina no salão.
  if (z < 2600) return { x: 0, y: -2600 + (z / 2600) * 1700 };
  if (z < 4200) return { x: 0, y: -900 + ((z - 2600) / 1600) * 900 };
  if (z < 9000) return { x: Math.sin((z - 4200) / 1100) * 150, y: 0 };
  if (z < 11800) return { x: 0, y: -((z - 9000) / 2800) * 1500 };
  return { x: 0, y: -1500 };
}

const sorte = (() => {
  let s = 20261224;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
})();

function construir(): CartaNoMundo[] {
  const cartas: CartaNoMundo[] = [];
  const por = (c: CartaNoMundo) => cartas.push(c);

  // AS TORRES: pilhas altas, vistas de cima. Ficam longe da linha, que aqui
  // desce pelo meio do campo.
  for (let i = 0; i < 30; i++) {
    const lado = i % 2 ? 1 : -1;
    // Perto o bastante para se ver que são cartas, e não manchas. A sonda
    // mostrou o primeiro plano vazio com dezoito pilhas: um arquivo precisa
    // parecer cheio já no primeiro quadro.
    const z = 620 + (i % 9) * 300;
    const x = lado * (1050 + (i % 4) * 760);
    for (let andar = 0; andar < 4 + (i % 3); andar++) {
      por({
        x: x + (sorte() - 0.5) * 60,
        y: 500 - andar * 290,
        z,
        giroY: -lado * (14 + sorte() * 22),
        tombo: (sorte() - 0.5) * 5,
        nitidez: 0.55 + sorte() * 0.45,
      });
    }
  }

  // A DESCIDA: duas paredes que se fecham, afunilando até o corredor.
  for (let i = 0; i < 10; i++) {
    const z = 2700 + i * 150;
    const afunila = 2300 - i * 95;
    for (const lado of [-1, 1]) {
      por({
        x: lado * afunila, y: -300 + (i % 2) * 260, z,
        giroY: -lado * 62, tombo: (sorte() - 0.5) * 3,
        nitidez: 0.75 + sorte() * 0.25,
      });
    }
  }

  // O CORREDOR: as paredes do arquivo. Cartas de pé, lado a lado, em duas
  // alturas, por quase cinco mil unidades.
  // Espaçadas em 260: mais perto que isso, a câmera vê setenta cartas de uma
  // vez e paga por todas, sem que se distinga uma da outra.
  for (let i = 0; i < 18; i++) {
    const z = 4300 + i * 260;
    for (const lado of [-1, 1]) {
      for (const altura of [-1060, -520, 190, 700]) {
        por({
          x: lado * (1480 + (i % 3) * 40), y: altura, z,
          // Viradas PARA o corredor. Com o sinal trocado o leitor via o verso
          // da carta, e os nomes saíam espelhados.
          giroY: -lado * 74, tombo: (sorte() - 0.5) * 4,
          nitidez: 0.8 + sorte() * 0.2,
        });
      }
    }
  }

  // O TETO E O CHÃO DO CORREDOR. Sem eles, dois terços da tela eram ar branco
  // durante a travessia inteira — a sonda mostrou isso em três quadros
  // seguidos, e nenhum teste pega, porque ar branco também se move.
  for (let i = 0; i < 14; i++) {
    const z = 4350 + i * 340;
    por({ x: -700, y: -1500, z, giroY: 0, tombo: -80, nitidez: 0.8 });
    por({ x: 700, y: -1500, z, giroY: 0, tombo: -80, nitidez: 0.8 });
    por({ x: -700, y: 1150, z, giroY: 0, tombo: 80, nitidez: 0.8 });
    por({ x: 700, y: 1150, z, giroY: 0, tombo: 80, nitidez: 0.8 });
  }

  // A ESCADA: degraus de cartas deitadas, subindo. A câmera sobe com eles.
  for (let i = 0; i < 14; i++) {
    const z = 9100 + i * 190;
    const y = -i * 112;
    // Os degraus: cartas deitadas, vistas por baixo enquanto a câmera sobe.
    por({ x: -470, y: y + 330, z, giroY: 8, tombo: 82, nitidez: 1 });
    por({ x: 470, y: y + 330, z, giroY: -8, tombo: 82, nitidez: 1 });
    // Os corrimãos: cartas de pé acompanhando a subida.
    if (i % 2 === 0) {
      por({ x: -1350, y: y - 400, z, giroY: -70, tombo: 0, nitidez: 0.9 });
      por({ x: 1350, y: y - 400, z, giroY: 70, tombo: 0, nitidez: 0.9 });
    }
  }

  // O SALÃO: as quatro maiores do ano, enormes, em círculo.
  for (let i = 0; i < 4; i++) {
    // Em semicírculo à frente da câmera, não em volta dela: as de trás nunca
    // seriam vistas e as dos lados raspariam na lente.
    const a = -0.9 + (i / 3) * 1.8;
    por({
      x: Math.sin(a) * 1900, y: -1500 - 250,
      z: 13100 - Math.cos(a) * 500,
      giroY: -(a * 180) / Math.PI, tombo: 0, nitidez: 1,
    });
  }

  // A PAREDE DO FIM: sem ela, passado o salão a câmera olha para o vazio.
  for (let i = 0; i < 18; i++) {
    por({
      x: -1700 + (i % 6) * 680, y: -2300 + Math.floor(i / 6) * 760,
      z: 14200 + (i % 3) * 420,
      giroY: (sorte() - 0.5) * 16, tombo: (sorte() - 0.5) * 6,
      nitidez: 0.7 + sorte() * 0.3,
    });
  }
  return cartas;
}

export const PLANTA: CartaNoMundo[] = construir();

/** O que vale desenhar de onde a câmera está — o resto custa e não aparece. */
export function cartasPerto(c: Camera): CartaNoMundo[] {
  return PLANTA.filter((o) => naFrente(o, c) && o.z - c.z < 2500);
}

/**
 * Quais dessas merecem a carta inteira, e quais são vultos.
 *
 * O campo de torres tem oitenta cartas num quadro, e isso é o que faz a cena:
 * um arquivo tem de parecer grande. Mas oitenta `CartaWrapped` com foto, aro e
 * grão é um render de horas para um resultado que ninguém distingue — a
 * duzentos metros, uma carta é uma forma escura com um brilho em cima.
 *
 * As doze mais próximas vêm inteiras; o resto vem como vulto. É o que a TVING
 * faz: perto, detalhe; longe, silhueta chapada.
 */
export const LIMITE_DETALHE = 12;

export function comDetalhe(perto: CartaNoMundo[], c: Camera): Set<CartaNoMundo> {
  const ordenadas = [...perto].sort((a, b) => a.z - b.z);
  return new Set(ordenadas.slice(0, LIMITE_DETALHE).filter((o) => o.z - c.z < 1900));
}
