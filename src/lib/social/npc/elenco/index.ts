// Elenco fixo de NPCs, escrito à mão em lotes de 50 (spec de 22/12, "O elenco (~500)").
// Lote novo entra aqui, na ordem dos ids.
import type { NpcElenco } from "../torcidas";
import lote01 from "./lote-01.json";
import lote02 from "./lote-02.json";
import lote03 from "./lote-03.json";

const LOTES: unknown[] = [lote01, lote02, lote03];

export const ELENCO = LOTES.flat() as NpcElenco[];
