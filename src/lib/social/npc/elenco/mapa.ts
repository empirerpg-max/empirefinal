// Mapa inicial de torcidas, calculado fora do Worker por scripts/npc-mapa-torcidas.ts (a conta passa do
// limite de CPU de uma requisição). A carga de /admin/npcs só insere estas linhas.
import type { Relacao } from "../geracao";
import linhas from "./mapa-torcidas.json";

export const MAPA_TORCIDAS: Relacao[] = (
  linhas as [string, string, "fa" | "hater", 1 | 2 | 3][]
).map(([npc_id, artista, lado, intensidade]) => ({
  npc_id,
  artista,
  lado,
  intensidade,
  gancho: "",
}));
