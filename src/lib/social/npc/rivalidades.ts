// Rivalidades e amizades entre artistas, aprovadas pelo dono (spec de 22/12). Só dados: editar aqui
// muda o mapa de torcidas das próximas cargas. `peso` = quantidade de disputas (rival) ou força (amizade).

export interface Par {
  a: string;
  b: string;
  peso: number;
}

/** A principal do jogo é Samantha Cooper x SA5M (peso máximo, definida pelo dono). */
export const RIVALIDADES: Par[] = [
  { a: "Samantha Cooper", b: "SA5M", peso: 100 },
  { a: "TED", b: "EVA", peso: 70 },
  { a: "EVA", b: "Rose Thompson", peso: 42 },
  { a: "EVA", b: "Nathan", peso: 39 },
  { a: "Rayna", b: "Rose Thompson", peso: 33 },
  { a: "EVA", b: "Anne Gray", peso: 33 },
  { a: "Luke", b: "EVA", peso: 29 },
  { a: "Mark", b: "EVA", peso: 29 },
  { a: "Anníbal Páris", b: "Alexxa Hills", peso: 25 },
  { a: "Luke", b: "Raven", peso: 23 },
  { a: "Dagny", b: "Alexxa Hills", peso: 23 },
  { a: "TED", b: "Kyeh", peso: 21 },
  { a: "Dagny", b: "Raven", peso: 21 },
  { a: "Angela", b: "Dagny", peso: 19 },
  { a: "Elettra", b: "Alexxa Hills", peso: 18 },
  { a: "Sabine", b: "Rayna", peso: 14 },
  { a: "SA5M", b: "Nathan", peso: 13 },
  { a: "Samantha Cooper", b: "Cowboy Fresh", peso: 12 },
  { a: "Cowboy Fresh", b: "Jessica Johnson", peso: 12 },
  { a: "Max Gorghan", b: "Cowboy Fresh", peso: 9 },
];

export const AMIZADES: Par[] = [
  { a: "Matthew", b: "Alexxa Hills", peso: 6 },
  { a: "TED", b: "Raven", peso: 8 },
  { a: "TED", b: "SA5M", peso: 6 },
  { a: "EVA", b: "Raven", peso: 6 },
  { a: "Anníbal Páris", b: "Helenna", peso: 6 },
  { a: "Sabine", b: "Brandy", peso: 6 },
  { a: "SA5M", b: "MOON GIRLS", peso: 5 },
  { a: "Rayna", b: "Paul Carter", peso: 5 },
  { a: "Raphael Sparrow", b: "Raven", peso: 5 },
  { a: "Marco", b: "Alexxa Hills", peso: 4 },
  { a: "EVA", b: "El Coyotte", peso: 4 },
];
