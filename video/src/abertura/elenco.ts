// O elenco da abertura: artistas e obras de verdade, apurados do catálogo.
//
// Saiu de uma consulta ao D1 sobre `chart_semana`, BILLBOARD HOT 100 de 2026,
// ordenado por semanas no top 10 e depois por pico. Nomes inventados numa peça
// de premiação seriam mentira sobre o próprio ano que ela celebra — e o dono
// pediu os reais.
//
//   SELECT artistas, titulo, MIN(pos) AS pico, COUNT(*) AS semanas,
//          SUM(CASE WHEN pos<=10 THEN 1 ELSE 0 END) AS top10
//     FROM chart_semana
//    WHERE chart='BILLBOARD HOT 100' AND data BETWEEN '2026-01-01' AND '2026-12-31'
//    GROUP BY titulo ORDER BY top10 DESC, pico ASC
//
// O título do catálogo é "Artista - Obra" (ver CLAUDE.md: o nome do artista
// mora no título). O corte no primeiro " - " é o que separa os dois; quem
// apaga esse prefixo apaga o artista, então aqui ele só é SEPARADO, nunca
// descartado.
//
// É um artista por entrada, sem repetir, porque a rajada tem 29 cortes e com
// doze entradas o mesmo nome voltava em menos de um segundo — dá para ver.
// Grafias do mesmo artista foram unificadas ("COWBOY FRESH" e "Cowboy Fresh").
// Onde um artista tem várias obras no ano, fica a de melhor desempenho.

export type Entrada = { artista: string; obra: string; pico: number; semanas: number };

export const ELENCO: Entrada[] = [
  { artista: "TED", obra: "Prize of the Year", pico: 1, semanas: 47 },
  { artista: "EVA", obra: "Hot Lens 70mm", pico: 1, semanas: 38 },
  { artista: "Rose Thompson", obra: "Marilyn Monroe", pico: 1, semanas: 29 },
  { artista: "Rayna & Paul Carter", obra: "Kids Are Alright", pico: 2, semanas: 27 },
  { artista: "Angela", obra: "Hot Girls Can Cry", pico: 3, semanas: 40 },
  { artista: "Paul Carter", obra: "Lion's Den", pico: 1, semanas: 28 },
  { artista: "Raven", obra: "RELIC", pico: 1, semanas: 27 },
  { artista: "Matthew", obra: "Phantom", pico: 2, semanas: 34 },
  { artista: "Dagny", obra: "SLUT", pico: 3, semanas: 29 },
  { artista: "TED x BREMM", obra: "Only Option", pico: 2, semanas: 42 },
  { artista: "Marco", obra: "Haunting", pico: 5, semanas: 30 },
  { artista: "Rayna", obra: "Boys", pico: 1, semanas: 22 },
  { artista: "Alexxa Hills", obra: "deal with it", pico: 1, semanas: 18 },
  { artista: "Anníbal Páris", obra: "Bad Friend", pico: 1, semanas: 15 },
  { artista: "Hayley Wonderwall", obra: "Beautiful Distortion", pico: 1, semanas: 9 },
  { artista: "Skorpion", obra: "TAL DO SKORPION 2", pico: 3, semanas: 32 },
  { artista: "Cowboy Fresh", obra: "Y Ahora Ves", pico: 1, semanas: 19 },
  { artista: "Jessica Johnson", obra: "REIGN", pico: 1, semanas: 16 },
  { artista: "SA5M", obra: "WISDOM TOOTH", pico: 1, semanas: 14 },
  { artista: "Samantha Cooper", obra: "CURSED BLESSED", pico: 2, semanas: 17 },
  { artista: "Hyun", obra: "BackstreetBoy", pico: 2, semanas: 15 },
  { artista: "Emma", obra: "BABYLON", pico: 3, semanas: 14 },
  { artista: "Eduarda Papper", obra: "Theatrical", pico: 1, semanas: 5 },
  { artista: "Brida", obra: "Al-la-al-larme", pico: 2, semanas: 5 },
];

/** O elenco em volta, para preencher quantas posições a cena pedir. */
export function noElenco(i: number): Entrada {
  return ELENCO[((i % ELENCO.length) + ELENCO.length) % ELENCO.length];
}
