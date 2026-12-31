import { describe, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";

// O defeito que o dono apontou, como teste.
//
// A peça anterior tinha o ritmo certo e a imagem parada: entre um corte e o
// seguinte, nada se mexia. Isso é um slideshow com música de corte, não um
// motion graphic — e a referência não tem um único trecho assim.
//
// A medição é a mesma dos cortes (diferença entre quadros vizinhos, por
// `tblend`), lida ao contrário: lá o piso era para os cortes, aqui o piso é
// para TODO o resto. Um quadro que não difere do anterior é um quadro parado.

const PECA = "saida/abertura.mp4";

function diferencaEntreVizinhos(): number[] {
  // `tblend=difference` grava com deslocamento de um quadro: o valor que sai
  // na posição N é a diferença entre o quadro N e o N-1.
  const saida = execFileSync(
    "ffmpeg",
    ["-nostdin", "-v", "error", "-i", PECA, "-vf",
     "tblend=all_mode=difference,signalstats,metadata=print:file=-", "-f", "null", "-"],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  return [...saida.matchAll(/YAVG=([0-9.]+)/g)].map((m) => Number(m[1]));
}

describe("a abertura se mexe o tempo todo", () => {
  const d = diferencaEntreVizinhos();

  test("nenhum quadro da peça é cópia do anterior", () => {
    // O piso é medido NA REFERÊNCIA, não chutado: o quadro mais parado dela
    // marca 0,159 nesta mesma régua. Um limiar mais duro que isso reprovaria
    // a própria peça que o dono quer imitar — foi o que aconteceu no primeiro
    // teste, com 0,35, e me fez procurar defeito onde não havia.
    const parados = d.map((v, i) => [i + 1, v] as const).filter(([, v]) => v < 0.15);
    expect(parados.map(([i, v]) => `q${i}=${v}`)).toEqual([]);
  });

  test("nenhum trecho de meio segundo fica quase parado", () => {
    // Mesma régua, mesma fonte: a janela mais parada da referência marca 0,50.
    // Ela abre devagar de propósito, e uma abertura que não pode abrir devagar
    // não é a abertura dela.
    const mortos: string[] = [];
    for (let i = 0; i + 15 <= d.length; i += 5) {
      const media = d.slice(i, i + 15).reduce((a, b) => a + b, 0) / 15;
      if (media < 0.45) mortos.push(`q${i + 1}..${i + 15}=${media.toFixed(2)}`);
    }
    expect(mortos).toEqual([]);
  });

  test("o movimento varia: a peça acelera e desacelera", () => {
    // Movimento constante é tão morto quanto parado — é um zoom infinito. A
    // referência alterna aproximação lenta, explosão e rajada.
    const medias: number[] = [];
    for (let i = 0; i + 30 <= d.length; i += 30) {
      medias.push(d.slice(i, i + 30).reduce((a, b) => a + b, 0) / 30);
    }
    expect(Math.max(...medias) / Math.min(...medias)).toBeGreaterThan(3);
  });
});
