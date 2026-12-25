/**
 * Os álbuns lançados em cada ano, para a Rainha do Billboard 200.
 *
 * É lista e não consulta porque a data da aba "Albuns" não basta: falta em uns,
 * o título não casa em outros ("Lasso (2026)", "SANTISSIMA") e a de "LoReina" é
 * a do anúncio (27/10/2025); ele estreou no chart em 24/02/2026.
 *
 * O Solivagant fica fora: é de 10/09/2025, e The Next Route é o mesmo álbum
 * (decisão do dono, 25/12). Álbum de artista banido não entra na conta de nada.
 */
import { chaveMusica } from "../chartsD1/artistas";
import { nomeDaObra, type LinhaAno } from "./apuracao";

export const LANCADOS_NO_ANO: Readonly<Record<number, readonly string[]>> = {
  2026: [
    "Marco - NeuroDance",
    "Loreena - LoReina",
    "Rayna - Lasso",
    "Paul Carter - Judas's Last Words (7th Anniversary Edition)",
    "Raven - Losing is the new Winning!",
    "Emma - SANTISSIMA",
    "Max Gorghan - Fuori Rotta [Remixes]",
    "Rayna - In Honor of Music and Life Itself",
    "Rayna - AFTERPARTY",
    "Max Gorghan - FOLLIA",
    "Cowboy Fresh - DERBY",
    "Amanda Brokne - TRAINWRECK (The 13th Anniversary Edition)",
    "Samantha Cooper - WELL, IT’S OVER",
    "Clara Kant - pré-flourish",
    "TED - end of route",
    "Brida - Bastarda",
  ],
};

const CHAVES = new Map(Object.entries(LANCADOS_NO_ANO).map(([ano, l]) => [ano, new Set(l.map(chaveMusica))]));

/** Só as linhas de álbum lançado no mesmo ano da semana. Ano sem lista sai vazio. */
export const soLancamentos = (linhas: readonly LinhaAno[]): LinhaAno[] =>
  linhas.filter((l) => CHAVES.get(l.data.slice(-4))?.has(chaveMusica(nomeDaObra(l.titulo))));
