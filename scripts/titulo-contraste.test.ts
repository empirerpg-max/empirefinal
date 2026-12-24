// Prova que o medidor de contraste do título sabe reprovar.
//
// Ele me enganou três vezes seguidas antes de existir este arquivo: disse
// 1,00:1 no interior de uma letra que não faz fronteira com nada, 1,19:1 num
// halo que ninguém tenta ler, e 36% de texto ilegível num título branco sobre
// preto — por contar a borda suavizada da fonte como se fosse letra. Cada
// versão dele me fez "corrigir" um defeito que não existia.
//
// Um medidor que não é medido mede a si mesmo. Aqui ele recebe casos
// construídos à mão, com a resposta sabida de antemão, e tem de acertar os
// dois lados: aprovar o que se lê e reprovar o que não se lê.
//
// Uso: bun test scripts/titulo-contraste.test.ts
import { test, expect } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const MEDIDOR = join(import.meta.dir, "navegador", "medir-contraste.py");

/**
 * Desenha um caso: um retângulo de "texto" sobre um fundo, com a borda
 * suavizada que qualquer fonte de verdade tem.
 */
function medir(
  fundo: string,
  texto: string,
  /** Formas por baixo do texto: o caso difícil, em que o fundo não é liso. */
  atras = false,
): { pior: number; ruins: number } | null {
  const pasta = mkdtempSync(join(tmpdir(), "medidor-"));
  const roteiro = join(pasta, "fazer.py");
  writeFileSync(
    roteiro,
    `
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
fundo, texto, destino, atras = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4] == "1"

def desenhar(com_texto):
    im = Image.new("RGB", (900, 500), fundo)
    d = ImageDraw.Draw(im)
    if atras:
        # O caso dificil: formas POR BAIXO das letras. E a situacao da peca,
        # onde cartas passam atras do titulo.
        d.ellipse([150, 150, 420, 400], fill="#8a7fe8")
        d.rectangle([560, 140, 800, 380], fill="#3a3a44")
    else:
        # O caso limpo: formas longe do texto, so para o quadro nao ser liso.
        d.ellipse([20, 20, 120, 120], fill="#8a7fe8")
        d.rectangle([800, 400, 880, 480], fill="#3a3a44")
    if com_texto:
        letras = Image.new("L", (900, 500), 0)
        dl = ImageDraw.Draw(letras)
        for x in (180, 400, 620):
            dl.rectangle([x, 180, x + 120, 330], fill=255)
        # A borda suavizada que toda fonte tem, e que o medidor nao pode
        # confundir com o corpo da letra.
        letras = letras.filter(ImageFilter.GaussianBlur(2))
        im = Image.composite(Image.new("RGB", (900, 500), texto), im, letras)
    return im

desenhar(True).save(destino + "/com.png")
desenhar(False).save(destino + "/sem.png")
`,
  );
  execFileSync("python3", ["-I", roteiro, fundo, texto, pasta, atras ? "1" : "0"], { stdio: ["ignore", "ignore", "inherit"] });
  const saida = execFileSync(
    "python3",
    ["-I", MEDIDOR, join(pasta, "com.png"), join(pasta, "sem.png")],
    { encoding: "utf8" },
  ).trim();
  rmSync(pasta, { recursive: true, force: true });
  if (saida.startsWith("SEM_TEXTO")) return null;
  const [, pior, , ruins] = saida.split(/\s+/);
  return { pior: Number(pior), ruins: Number(ruins) };
}

test("aprova texto claro sobre fundo escuro", () => {
  const r = medir("#0c0e14", "#f9fdfe")!;
  expect(r.pior).toBeGreaterThan(10);
  expect(r.ruins).toBe(0);
});

test("aprova texto escuro sobre fundo claro", () => {
  const r = medir("#f4f6fb", "#16131f")!;
  expect(r.pior).toBeGreaterThan(10);
  expect(r.ruins).toBe(0);
});

test("REPROVA texto de contraste baixo", () => {
  // Cinza médio sobre cinza escuro: a letra existe, dá para ver que há algo
  // ali, e não se lê. É o defeito que o dono viu na peça.
  const r = medir("#1b1b22", "#5a5668")!;
  expect(r.pior).toBeLessThan(4.5);
  expect(r.ruins).toBeGreaterThan(80);
});

test("texto da cor do fundo nem é detectado, que é pior ainda", () => {
  // Diferença de pixel abaixo do limiar: não é texto de contraste baixo, é
  // texto invisível. O medidor devolve "sem texto", e no script da peça isso
  // num quadro que deveria ter título é um aviso, não um OK.
  expect(medir("#1b1b22", "#2a2733")).toBeNull();
});

test("com uma forma clara passando atrás, o texto claro NÃO se lê", () => {
  // Este caso não é uma falha do medidor: branco sobre um roxo claro é
  // ilegível de verdade, e é por isso que as cartas que passam atrás do
  // título na peça são as escuras, e não as de acento claro.
  const r = medir("#0c0e14", "#f9fdfe", true)!;
  expect(r.pior).toBeLessThan(4.5);
});

test("não confunde a borda suavizada da fonte com a letra", () => {
  // Branco puro sobre preto puro é 21:1, o máximo que existe. Se o medidor
  // contasse a borda suavizada, este caso não chegaria perto disso — foi
  // exatamente assim que ele reprovou um título perfeitamente legível.
  const r = medir("#000000", "#ffffff")!;
  expect(r.pior).toBeGreaterThan(17);
});
