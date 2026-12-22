// Elenco fixo de NPCs, escrito à mão em lotes de 50 (spec de 22/12, "O elenco (~500)").
// Lote novo entra aqui, na ordem dos ids.
import type { NpcElenco } from "../torcidas";

import lote01 from "./lote-01.json";

const LOTES: unknown[] = [lote01];

export const ELENCO = LOTES.flat() as NpcElenco[];
