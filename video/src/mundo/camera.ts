// A câmera do arquivo do ano.
//
// A proposta v2 pede que a peça seja uma viagem por um lugar, e não uma
// sequência de cenas: é o que separa a referência da TVING das outras duas e,
// segundo o dono, o que faltava para as cartas parecerem vivas. Para viajar
// por um lugar é preciso que o lugar exista — com coordenadas de verdade, em
// que cada carta tem um endereço fixo e quem se move é a câmera.
//
// Em CSS não existe câmera: existe um mundo que se move ao contrário dela. É
// isto que estas funções fazem, e é por isso que elas são testáveis sem
// navegador nenhum.

export type Camera = {
  /** Direita positiva, em pixels do mundo. */
  x: number;
  /** Baixo positivo. */
  y: number;
  /** Para dentro da tela positivo. */
  z: number;
  /** Graus. Positivo vira a cabeça para a direita. */
  giro: number;
  /** Graus. Positivo olha para baixo. */
  inclina: number;
};

export type Objeto = { x: number; y: number; z: number; giroY?: number };

export const CAMERA_PADRAO: Camera = { x: 0, y: 0, z: 0, giro: 0, inclina: 0 };

/** Até onde a câmera enxerga. Além disto a carta é um pixel e não vale o custo. */
export const ALCANCE = 9000;

/**
 * O transform do mundo inteiro, dado onde a câmera está.
 *
 * A ordem importa e é contraintuitiva: **primeiro gira, depois translada**.
 * Trocada, a câmera orbita a origem do mundo em vez de olhar em volta de onde
 * está — o erro clássico, e o que faria a viagem pelos corredores virar um
 * carrossel.
 */
export function transformDaCamera(c: Camera): string {
  // O z é somado, não subtraído, e isso não é engano.
  //
  // Em CSS 3D quem olha está em z = +perspective e olha para −z: o que tem z
  // positivo está ATRÁS do observador e não é desenhado. O mundo usa "z maior
  // = mais longe", que é como se pensa uma planta, e a conversão para o eixo
  // do CSS acontece aqui e em `transformDoObjeto`, uma vez só.
  //
  // Com o sinal trocado, o arquivo inteiro ficava atrás da câmera e as cenas
  // saíam pretas. Só a sonda de cinco quadros mostrou isso; nenhum teste de
  // geometria pega, porque a conta estava certa — errado estava o eixo.
  return (
    `rotateX(${-c.inclina}deg) rotateY(${-c.giro}deg) ` +
    `translate3d(${-c.x}px, ${-c.y}px, ${c.z}px)`
  );
}

/** Onde um objeto fica, no mundo. A posição vem antes do giro dele mesmo. */
export function transformDoObjeto(o: Objeto): string {
  return `translate3d(${o.x}px, ${o.y}px, ${-o.z}px) rotateY(${o.giroY ?? 0}deg)`;
}

/**
 * Se vale desenhar o objeto: está adiante da câmera e dentro do alcance.
 *
 * Um arquivo com centenas de cartas não cabe num quadro de vídeo renderizado
 * quadro a quadro — e as que ficaram para trás custam o mesmo que as da
 * frente. Esta é a diferença entre um render de minutos e um de horas.
 */
export function naFrente(o: Objeto, c: Camera): boolean {
  const d = o.z - c.z;
  return d > 0 && d < ALCANCE;
}
