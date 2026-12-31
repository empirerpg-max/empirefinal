// A trilha é cortada para a contagem de um dia. Se o número de prêmios ou de
// clipes muda, ela precisa ser cortada de novo (25/12: a categoria nova mudou os
// dois, e nada avisava). Sem a mídia na máquina, não há o que conferir.
// Uso: bun test scripts/trilhas-em-dia.test.ts
import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { dadosDoEncerramento } from "../video/src/cerimonia";
import { roteiroDoEncerramento } from "../video/src/encerramento/tempos";
import { elenco } from "../video/src/corredor/elenco";
import * as P from "../video/src/corredor/planta";

const PUB = new URL("../video/public/", import.meta.url).pathname;
const dura = (a: string) => Number(new TextDecoder().decode(Bun.spawnSync(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", PUB + a]).stdout));

for (const [nome, arquivo, quadros] of [
  ["encerramento", "categorias/trilha-final.m4a", roteiroDoEncerramento(dadosDoEncerramento().vencedores.map((v) => v.premios.length)).total],
  ["corredor", "corredor/trilha.m4a", P.TOTAL],
] as const)
  test.skipIf(!existsSync(PUB + arquivo))(`a trilha do ${nome} dura o que o vídeo dura`, () => {
    expect(Math.abs(dura(arquivo) - quadros / 30)).toBeLessThan(0.1);
  });

// 28/12: clipe novo na premiação sem a versão leve do corredor derrubou o render no meio.
test.skipIf(!existsSync(`${PUB}corredor`))("todo clipe das paredes tem a versão do corredor (scripts/corredor-clipes.sh)", () => {
  const faltam = elenco().paredes.flatMap(({ nome }) => [`${nome}.mp4`, `${nome}-halo.png`]).filter((a) => !existsSync(`${PUB}corredor/${a}`));
  expect(faltam).toEqual([]);
});
