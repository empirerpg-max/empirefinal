// Mapa de torcidas do elenco, calculado aqui e não no Worker (montar o mapa inteiro passa do limite de CPU
// de uma requisição). Lê o elenco (`ELENCO`), as rivalidades e a lista de artistas de
// scripts/dados/npc-artistas-mapa.json. Como gerar a lista de artistas: docs/social-npc.md.
//
// Dois arquivos, que a carga de /admin/npcs só insere (linha que já existe fica como está):
// - src/lib/social/npc/elenco/mapa-torcidas.json — o mapa de 22/12, CONGELADO (é o que está em produção;
//   regerar trocaria gente de lado e apagaria a continuidade das memórias).
// - src/lib/social/npc/elenco/mapa-torcidas-ampliacao.json — a ampliação de 23/12 (mais fãs e haters por
//   artista), montada POR CIMA do congelado: só linhas novas, ninguém troca de lado.
//
//   bun scripts/npc-mapa-torcidas.ts             # grava a ampliação
//   bun scripts/npc-mapa-torcidas.ts --conferir  # falha se a ampliação gravada não bate com as entradas
import { readFileSync, writeFileSync } from "node:fs";
import { ELENCO } from "../src/lib/social/npc/elenco";
import {
  montarMapaTorcidas,
  SEMENTE_TORCIDAS,
  type ArtistaTorcida,
} from "../src/lib/social/npc/torcidas";
import type { Relacao } from "../src/lib/social/npc/geracao";

const ENTRADA = new URL("./dados/npc-artistas-mapa.json", import.meta.url).pathname;
const CONGELADO = new URL("../src/lib/social/npc/elenco/mapa-torcidas.json", import.meta.url).pathname;
const SAIDA = new URL("../src/lib/social/npc/elenco/mapa-torcidas-ampliacao.json", import.meta.url).pathname;
/** Semente própria da ampliação (a do mapa de 22/12 continua sendo `SEMENTE_TORCIDAS`). */
export const SEMENTE_AMPLIACAO = SEMENTE_TORCIDAS + 1;

const lerRelacoes = (texto: string): Relacao[] =>
  (JSON.parse(texto) as [string, string, "fa" | "hater", 1 | 2 | 3][]).map(([npc_id, artista, lado, intensidade]) => ({
    npc_id,
    artista,
    lado,
    intensidade,
    gancho: "",
  }));

/** Uma linha por relação: [npc_id, artista, lado, intensidade] (o gancho nasce vazio). */
export function ampliacaoDoArquivo(artistas: ArtistaTorcida[], existentes: Relacao[]): string {
  const linhas = montarMapaTorcidas({ elenco: ELENCO, artistas, semente: SEMENTE_AMPLIACAO, existentes }).map((r) =>
    JSON.stringify([r.npc_id, r.artista, r.lado, r.intensidade]),
  );
  return `[\n${linhas.join(",\n")}\n]\n`;
}

export const congelado = () => lerRelacoes(readFileSync(CONGELADO, "utf8"));

if (import.meta.main) {
  const { artistas } = JSON.parse(readFileSync(ENTRADA, "utf8")) as { artistas: ArtistaTorcida[] };
  const texto = ampliacaoDoArquivo(artistas, congelado());
  if (process.argv.includes("--conferir")) {
    if (readFileSync(SAIDA, "utf8") !== texto) {
      console.error("mapa-torcidas-ampliacao.json desatualizado: rode bun scripts/npc-mapa-torcidas.ts");
      process.exit(1);
    }
    console.log("mapa-torcidas-ampliacao.json OK");
  } else {
    writeFileSync(SAIDA, texto);
    console.log(`${SAIDA}: ${texto.split("\n").length - 3} relações novas de ${artistas.length} artistas`);
  }
}
