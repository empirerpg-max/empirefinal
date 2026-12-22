// Mapa inicial de torcidas do elenco, calculado aqui e não no Worker (montar o mapa inteiro passa do
// limite de CPU de uma requisição). Lê o elenco (`ELENCO`), as rivalidades e a lista de artistas de
// scripts/dados/npc-artistas-mapa.json e grava src/lib/social/npc/elenco/mapa-torcidas.json, que a
// carga de /admin/npcs só insere. Como gerar a lista de artistas: docs/social-npc.md.
//
//   bun scripts/npc-mapa-torcidas.ts             # grava o mapa
//   bun scripts/npc-mapa-torcidas.ts --conferir  # falha se o mapa gravado não bate com as entradas
import { readFileSync, writeFileSync } from "node:fs";
import { ELENCO } from "../src/lib/social/npc/elenco";
import {
  montarMapaTorcidas,
  SEMENTE_TORCIDAS,
  type ArtistaTorcida,
} from "../src/lib/social/npc/torcidas";

const ENTRADA = new URL("./dados/npc-artistas-mapa.json", import.meta.url).pathname;
const SAIDA = new URL("../src/lib/social/npc/elenco/mapa-torcidas.json", import.meta.url).pathname;

/** Uma linha por relação: [npc_id, artista, lado, intensidade] (o gancho nasce vazio). */
export function mapaDoArquivo(artistas: ArtistaTorcida[]): string {
  const linhas = montarMapaTorcidas({ elenco: ELENCO, artistas, semente: SEMENTE_TORCIDAS }).map(
    (r) => JSON.stringify([r.npc_id, r.artista, r.lado, r.intensidade]),
  );
  return `[\n${linhas.join(",\n")}\n]\n`;
}

if (import.meta.main) {
  const { artistas } = JSON.parse(readFileSync(ENTRADA, "utf8")) as { artistas: ArtistaTorcida[] };
  const texto = mapaDoArquivo(artistas);
  if (process.argv.includes("--conferir")) {
    if (readFileSync(SAIDA, "utf8") !== texto) {
      console.error("mapa-torcidas.json desatualizado: rode bun scripts/npc-mapa-torcidas.ts");
      process.exit(1);
    }
    console.log("mapa-torcidas.json OK");
  } else {
    writeFileSync(SAIDA, texto);
    console.log(
      `${SAIDA}: ${texto.split("\n").length - 3} relações de ${artistas.length} artistas`,
    );
  }
}
