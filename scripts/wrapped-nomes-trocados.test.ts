// Uma obra com dois nomes conta como duas e perde posição (erro de 25/12).
import { expect, test } from "bun:test";
import type { LinhaAno } from "../backend/src/services/wrapped/apuracao";
import { nomesTrocados } from "./wrapped/nomes-trocados";

const l = (titulo: string, ...datas: string[]): LinhaAno[] => datas.map((data) => ({ chart: "SPOTIFY", data, pos: 1, titulo }));

test("acusa quem sai do chart e volta na semana seguinte com outro nome", () => {
  expect(nomesTrocados([...l("Dagny - SLUT", "28/07/2026", "04/08/2026"), ...l("Dagny - SLUT!", "11/08/2026")])).toEqual(["Dagny - SLUT → Dagny - SLUT!"]);
  expect(nomesTrocados([...l("Skorpion & Solar - RIO", "24/02/2026"), ...l("Skorpion, SOLAR & Destiny - RIO", "03/03/2026")])).toHaveLength(1);
  expect(nomesTrocados([...l("TED - Solivagant", "03/03/2026"), ...l("TED - Solivagant: The Next Route", "11/03/2026")])).toHaveLength(1);
});

test("não acusa artista diferente, versão no chart ao mesmo tempo nem volta muito depois", () => {
  expect(nomesTrocados([...l("Paul Carter - babylon", "04/08/2026"), ...l("Emma - BABYLON", "11/08/2026")])).toEqual([]);
  expect(nomesTrocados([...l("TED - Other Eye", "04/03/2026", "23/12/2026"), ...l("TED - Other Eye (Reprise)", "11/03/2026")])).toEqual([]);
  expect(nomesTrocados([...l("TED - Oi", "07/01/2026"), ...l("TED - Oi (Remix)", "07/10/2026")])).toEqual([]);
});
