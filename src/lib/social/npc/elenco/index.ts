// Elenco fixo de NPCs, escrito à mão em lotes de 50 (spec de 22/12, "O elenco (~500)").
// Lote novo entra aqui, na ordem dos ids.
import type { NpcElenco } from "../torcidas";
import lote01 from "./lote-01.json";
import lote02 from "./lote-02.json";
import lote03 from "./lote-03.json";
import lote04 from "./lote-04.json";
import lote05 from "./lote-05.json";
import lote06 from "./lote-06.json";
import lote07 from "./lote-07.json";
import lote08 from "./lote-08.json";
import lote09 from "./lote-09.json";
import lote10 from "./lote-10.json";

const LOTES: unknown[] = [
  lote01,
  lote02,
  lote03,
  lote04,
  lote05,
  lote06,
  lote07,
  lote08,
  lote09,
  lote10,
];

export const ELENCO = LOTES.flat() as NpcElenco[];
