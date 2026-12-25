/**
 * A semana de chart em que cada single estreou, para as categorias de melhor
 * estreia.
 *
 * É lista e não consulta porque nem o chart nem o catálogo respondem sozinhos:
 *
 * - faixa de álbum que depois vira single já estava no chart. "Marilyn Monroe"
 *   entrou em 21/10/2025 com o álbum e virou single em março; vale a semana em
 *   que virou single (decisão do dono, 25/12);
 * - a data do catálogo é a do álbum em alguns ("Hot Lens 70mm" diz 27/10/2025) e
 *   a do cadastro em outros (nove dizem 05/08/2026 e já rodavam em julho). Nesses
 *   casos vale a semana do salto no chart.
 *
 * Para quem nasceu single, é a primeira semana em qualquer um dos três charts.
 * Fora: faixa de álbum que nunca foi single, single de 2025 e artista banido.
 */
import { chaveMusica } from "../chartsD1/artistas";
import { nomeDaObra } from "./apuracao";

export const SINGLES_DO_ANO: Readonly<Record<number, Readonly<Record<string, string>>>> = {
  2026: {
    "Skorpion - TAL DO SKORPION 2": "2026-01-13",
    "TED - Prize of the Year": "2026-01-20",
    "TED x BREMM - Only Option": "2026-01-20",
    "KYEH X LOREENA - Garoto Do Carnaval": "2026-01-27",
    "Marco - Haunting": "2026-02-04",
    "Skorpion, SOLAR & Destiny - RIO": "2026-02-04",
    "EVA - Hot Lens 70mm": "2026-02-11",
    "Raven - Lucky Strike": "2026-02-11",
    "Rayna & Paul Carter - Kids Are Alright": "2026-02-11",
    "Loreena - Ganas De Venganza (Feat. El Coyotte)": "2026-02-24",
    "TED - SIMULACRA": "2026-03-03",
    "TED - BEHIND THE CURTAINS": "2026-03-11",
    "TED - CAPITAL": "2026-03-11",
    "TED x BREMM - THE NEXT ROUTE": "2026-03-11",
    "Matthew - Phantom": "2026-03-18",
    "Rose Thompson - Marilyn Monroe": "2026-03-18",
    "Raven - RELIC": "2026-03-25",
    "Rayna - Pull the Trigger [Live] (feat. TED)": "2026-03-25",
    "Paul Carter - Lion's Den": "2026-04-07",
    "Paul Carter - Reputation": "2026-04-07",
    "Rayna - Boys": "2026-04-07",
    "Kyeh - Se Der Certo Hoje": "2026-06-23",
    "Loreena - El Niño": "2026-06-23",
    "Loreena - Yo Tambien Caí": "2026-06-23",
    "Alexxa Hills - deal with it": "2026-07-14",
    "Dagny - JULY": "2026-07-28",
    "Loreena - Hasta La Vista (Feat. Marco)": "2026-07-28",
    "Marco - Home": "2026-07-28",
    "Mark & Anne Gray - Sailing (from The Odyssey Soundtrack)": "2026-07-28",
    "Rayna - who would i be without you": "2026-07-28",
    "COWBOY FRESH - Y Ahora Ves": "2026-08-11",
    "Emma - BABYLON": "2026-08-11",
    "SA5M - WISDOM TOOTH": "2026-09-02",
    "Samantha Cooper - CURSED BLESSED": "2026-09-02",
    "Hyun - BackstreetBoy": "2026-09-09",
    "Loreena - Mi Nombre En Su Boca": "2026-09-09",
    "Zoe Lane - ZOE OSBOURNE": "2026-09-09",
    "Anníbal Páris - Bad Friend": "2026-09-16",
    "Max Gorghan - Fuori Rotta": "2026-09-16",
    "Max Gorghan - Fuori Rotta (Acústico)": "2026-09-16",
    "Max Gorghan - Fuori Rotta (All Italian remix)": "2026-09-16",
    "Max Gorghan - Fuori Rotta (Emerald Remix)": "2026-09-16",
    "Max Gorghan - Fuori Rotta (Enaldi Remix)": "2026-09-16",
    "Rose Thompson - Boulangerie": "2026-09-16",
    "Alexxa Hills - Dance Till You Die": "2026-09-23",
    "Cowboy Fresh - El Club De Los Corazones Rotos": "2026-09-23",
    "EVA - BAHIA": "2026-09-23",
    "Emma - ABADDON": "2026-09-23",
    "Dagny - JULY (MTV 00's Version)": "2026-09-30",
    "Marco - Housewarm": "2026-09-30",
    "Matthew - Reckoning (feat. SA5M)": "2026-09-30",
    "Samantha Cooper - FUCKED UP": "2026-09-30",
    "Loreena - Alerta Rojo": "2026-10-07",
    "Max Gorghan - FOLLIA": "2026-10-07",
    "Angela - Stamp On It (feat. Anne Gray)": "2026-10-14",
    "Brida - Bastarda": "2026-10-21",
    "Rayna - I Am Hollywood": "2026-10-21",
    "TED - nostalgic traveller": "2026-10-21",
    "Hayley Wonderwall - Beautiful Distortion": "2026-10-28",
    "Hayley Wonderwall - He": "2026-10-28",
    "Hayley Wonderwall - Kids": "2026-10-28",
    "Max Gorghan - Alchimia (feat. Samantha Cooper)": "2026-10-28",
    "Max Gorghan - Paradise Artificiale": "2026-10-28",
    "Alexxa Hills - Doppelgänger": "2026-11-04",
    "Amanda Brokne - Troublemaker": "2026-11-04",
    "Brida - Bastarda [FunkItaliaRemix]": "2026-11-04",
    "Cowboy Fresh - El Baile de los Muertos": "2026-11-04",
    "Dagny - BAD ADVICE": "2026-11-04",
    "Samantha Cooper - IT’S OVER": "2026-11-11",
    "Hyun - Ducati": "2026-11-18",
    "Peter Johnson - Road Of Fallin'": "2026-11-18",
    "Amanda Brokne - Core": "2026-11-25",
    "Brida - Al-la-al-larme": "2026-11-25",
    "Clara Kant - grace": "2026-11-25",
    "Eduarda Papper - Theatrical": "2026-11-25",
    "Johny Slaver - Fame Can Swallow You (feat. SA5M) (Album Version)": "2026-11-25",
    "Angela - Man I Need": "2026-12-02",
    "Clara Kant - thorns": "2026-12-02",
    "Rayna - Dancing With A Stranger": "2026-12-02",
    "TED - oliver": "2026-12-02",
    "tainted / ratchet - FIGHT SONG": "2026-12-02",
    "Ashley Spring - Clean": "2026-12-09",
    "Dagny - TIED TO THE DEVIL": "2026-12-09",
    "Kyeh - CLOSE": "2026-12-09",
    "Lisa O'Keeffe - Stay Here With Me": "2026-12-09",
    "RED - 3 AM (Jingle Bells)": "2026-12-09",
    "Sebastian - Don't Look Back In Anger": "2026-12-09",
    "Hayley Wonderwall - Valley Girls": "2026-12-16",
    "Marco - One Road": "2026-12-16",
    "Max Gorghan - Fuorilegge [GTA VI Soundtrack]": "2026-12-16",
    "Tori Bellini - Bussola [From the film \"Non Abbiam Bisogno di Parole\"]": "2026-12-16",
    "Anníbal Páris - L'au-delà": "2026-12-23",
    "Ashley Spring - I'll Be Home for Christmas": "2026-12-23",
    "TED - nostalgic_traveller2.mp3 (feat. Rayna)": "2026-12-23",
    "TED - told you so": "2026-12-23",
  },
};

const POR_CHAVE = new Map(
  Object.entries(SINGLES_DO_ANO).map(([ano, s]) => [
    ano,
    new Map(Object.entries(s).map(([titulo, semana]) => [chaveMusica(nomeDaObra(titulo)), semana])),
  ]),
);

/** Chave da obra → semana (aaaa-mm-dd) em que ela estreou como single. */
export const estreiasDoAno = (ano: string): ReadonlyMap<string, string> => POR_CHAVE.get(ano) ?? new Map();
