// Baixa o Billboard 200 da aba "DADOS ÁLBUNS" (planilha de álbuns) para o retroativo dos seguidores
// (adendo de 22/12 em docs/superpowers/specs/2026-12-22-seguidores-reais-design.md). Só lê a planilha.
// Saída: JSON comprimido com [dataISO, pos, titulo, vendasDaSemana, artista] por linha.
//   GOOGLE_SERVICE_ACCOUNT_JSON=<credencial> bun scripts/albuns-planilha-baixar.ts saida.json.gz
import { writeFileSync } from "node:fs";
import { googleSheetsService } from "../backend/src/services/googleSheetsService";
import { linhaCruaDeAlbum } from "../src/lib/social/seguidoresCharts";

const saida = process.argv[2];
if (!saida) {
  console.error("uso: bun scripts/albuns-planilha-baixar.ts saida.json.gz");
  process.exit(2);
}

const linhas = await googleSheetsService.chartsAlbums.readValues("DADOS ÁLBUNS", "A2:M");
const crus = linhas.map(linhaCruaDeAlbum).filter((l) => l !== null);
if (crus.length === 0) {
  console.error(`Nenhuma linha do Billboard 200 em ${linhas.length} linhas lidas.`);
  process.exit(1);
}
writeFileSync(saida, Bun.gzipSync(new TextEncoder().encode(JSON.stringify(crus))));
console.log(`${crus.length} linhas (${crus[0][0]} a ${crus[crus.length - 1][0]}) em ${saida}`);
