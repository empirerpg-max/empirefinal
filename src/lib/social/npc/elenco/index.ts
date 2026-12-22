// Elenco fixo de NPCs, escrito à mão em lotes de 50 (spec de 22/12, "O elenco (~500)").
// Lote novo entra aqui, na ordem dos ids.
import type { NpcElenco } from "../torcidas";

const LOTES: unknown[] = [];

export const ELENCO = LOTES.flat() as NpcElenco[];
