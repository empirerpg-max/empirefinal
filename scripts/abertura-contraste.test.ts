// Prova que o arquivo do ano é um lugar CLARO e que as cartas se leem nele.
//
// A lavagem da aurora (`Mundo.tsx`) é um número: quanto do véu claro cobre a
// arte do app. Esse número não é escolhido no olho — é escolhido aqui.
//
// Duas coisas podem dar errado ao mesmo tempo, e uma esconde a outra:
//
// Lavagem de menos e a peça volta a ser escura. A aurora nasceu para o tema
// escuro do app; sobre ela, as cartas — que também são escuras — viram vulto
// sobre vulto. Foi exatamente o que a primeira sonda mostrou, e as duas
// referências novas que o dono trouxe têm luz média 149 e 155, não 74.
//
// Lavagem de mais e some o contraste: tudo clareia junto, as cartas perdem o
// recorte e a peça fica leitosa. Uma média clara, sozinha, não distingue um
// arquivo iluminado de uma tela lavada — por isso o segundo teste mede o
// DESVIO dentro do quadro, que é o que diz se ainda há o que ver.
//
// Uso: bun test scripts/abertura-contraste.test.ts
import { test, expect } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const VIDEO = join(import.meta.dir, "..", "video");

/** Um quadro da peça, medido: luz média (YAVG) e desvio (YDIF/contraste). */
function medir(quadro: number): { luz: number; desvio: number } {
  const pasta = mkdtempSync(join(tmpdir(), "contraste-"));
  const png = join(pasta, "q.png");
  execFileSync(
    "npx",
    ["remotion", "still", "src/index.ts", "AberturaV2", png, `--frame=${quadro}`, "--log=error"],
    { cwd: VIDEO, stdio: ["ignore", "ignore", "pipe"], timeout: 300_000 },
  );
  const saida = execFileSync(
    "ffmpeg",
    ["-nostdin", "-v", "error", "-i", png, "-vf", "signalstats,metadata=mode=print:file=-", "-f", "null", "-"],
    { encoding: "utf8", timeout: 120_000 },
  );
  const pega = (chave: string) => {
    const m = saida.match(new RegExp(`lavfi\\.signalstats\\.${chave}=([\\d.]+)`));
    return m ? Number(m[1]) : NaN;
  };
  return { luz: pega("YAVG"), desvio: pega("YDIF") };
}

// Quadros de três partes diferentes da viagem: o corredor, o salão e o título.
// Um só quadro não prova nada — a peça pode clarear no fim e ser escura antes.
const QUADROS = [200, 340, 520];

test("o arquivo é um lugar claro, como as referências que o dono trouxe", () => {
  for (const q of QUADROS) {
    const { luz } = medir(q);
    // As duas referências novas medem 149 e 155. A faixa aceita vai de 120
    // (claro de verdade, não penumbra) a 215 (ainda não é papel em branco).
    expect(luz).toBeGreaterThan(120);
    expect(luz).toBeLessThan(215);
  }
}, 900_000);

test("num lugar claro, as cartas ainda se recortam", () => {
  for (const q of QUADROS) {
    const { desvio } = medir(q);
    // Lavagem demais zera isto: a tela fica clara e vazia. O piso foi medido
    // na própria peça com a lavagem em 0,72, que é a que o olho aprovou.
    expect(desvio).toBeGreaterThan(2);
  }
}, 900_000);
