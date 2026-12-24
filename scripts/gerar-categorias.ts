// Gera video/src/categoria/podios-apurados.ts a partir dos pódios.
//
// O empacotador do Remotion não importa markdown, e importar o .md em tempo de
// execução quebra o render. Gerar o TS resolve isso sem reabrir a porta para
// alguém transcrever 682 colocados à mão: a fonte continua sendo o documento
// que o apurador do app escreveu, e este script é a única ponte.
//
// Uso: bun scripts/gerar-categorias.ts
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { lerPodios } from "../video/src/categoria/ler-podios";

const raiz = join(import.meta.dir, "..");
const md = readFileSync(join(raiz, "docs", "wrapped", "wrapped-2026-podios.md"), "utf8");
const cats = lerPodios(md);

const destino = join(raiz, "video", "src", "categoria", "podios-apurados.ts");
writeFileSync(
  destino,
  `// GERADO por scripts/gerar-categorias.ts — não edite à mão.
//
// Fonte: docs/wrapped/wrapped-2026-podios.md, escrito pelo apurador do app a
// partir de 28.160 linhas de chart. Para atualizar, rode de novo o apurador e
// depois \`bun scripts/gerar-categorias.ts\`.
import type { CategoriaDaPremiacao } from "./ler-podios";

export const PODIOS: CategoriaDaPremiacao[] = ${JSON.stringify(cats, null, 2)};
`,
);

const colocados = cats.reduce((s, c) => s + c.recortes.reduce((t, r) => t + r.itens.length, 0), 0);
console.log(
  `${cats.length} categorias, ${cats.reduce((s, c) => s + c.recortes.length, 0)} recortes, ${colocados} colocados → ${destino.replace(raiz + "/", "")}`,
);
