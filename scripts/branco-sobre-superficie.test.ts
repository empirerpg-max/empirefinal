import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// 14/12 — varredura do Modo claro.
//
// O caso SEM AMBIGUIDADE do branco cru: quando o PRÓPRIO elemento tem fundo de superfície,
// não existe a dúvida "está sobre foto?" — o fundo é dele, e no tema claro ele clareia
// (`superficie-1` vira #f1eff9, `superficie-2` #e7e3f3, `superficie-3` #dfdaef e
// `fundo-neutro-900` vira BRANCO PURO). Texto branco em cima some.
//
// Foi assim que o dono achou o título da playlist à mão. Eram 128 elementos quando esta
// catraca nasceu; 124 viraram token (`text-texto-principal`, que no ORIGINAL vale exatamente
// o mesmo branco de antes — a catraca `original-intocado` prova) e sobraram 4, abaixo.
//
// O que esta catraca NÃO vê: branco cujo fundo está num elemento PAI (foi o caso da playlist
// e da letra). Para esses, quem mede é a auditoria de contraste no navegador — e a cobertura
// dela é a catraca `rota-sem-cena.test.ts`.

const SUPERFICIE = /\bbg-(superficie-\d|folha(-\d)?|card|popover|fundo-neutro-9\d\d|fundo-ardosia-9\d\d)\b/;
const BRANCO = /\btext-(white|black)(\/\d+)?\b/;

function achados(): string[] {
  const arquivos: string[] = [];
  (function anda(d: string) {
    for (const e of readdirSync(d)) {
      const p = join(d, e);
      if (statSync(p).isDirectory()) anda(p);
      else if (p.endsWith(".tsx")) arquivos.push(p);
    }
  })("src");

  const fora: string[] = [];
  for (const f of arquivos) {
    readFileSync(f, "utf8")
      .split("\n")
      .forEach((linha, i) => {
        for (const m of linha.matchAll(/(?:className|class)=(?:"([^"]*)"|\{`([^`]*)`\}|\{"([^"]*)"\})/g)) {
          const cls = m[1] ?? m[2] ?? m[3] ?? "";
          if (BRANCO.test(cls) && SUPERFICIE.test(cls))
            fora.push(`${f}:${i + 1}  ${cls.match(BRANCO)![0]} sobre ${cls.match(SUPERFICIE)![0]}`);
        }
      });
  }
  return fora;
}

// SÓ PODE CAIR. Os 4 que sobram, com motivo:
//  - FolhaCompartilhar.tsx: o cartão de compartilhar imita Instagram/Twitter/TikTok e é
//    FIXO nos dois temas de propósito (é a marca dos outros, não a nossa).
//  - EditModal.tsx e empire-play.musicas.tsx: `text-black` sobre superfície — no CLARO
//    passa (preto sobre #f1eff9); quem fica ruim é o ORIGINAL, que não se mexe (pendência
//    do dono, aprendizado 36).
//  - __root.tsx: `placeholder:text-white/10` — placeholder decorativo; mexer nele muda o
//    ORIGINAL sem ninguém ter pedido.
const TETO = 4;

describe("branco cru sobre superfície (o caso sem ambiguidade)", () => {
  test(`no máximo ${TETO} (o número só pode cair)`, () => {
    const fora = achados();
    if (fora.length > TETO)
      throw new Error(
        `${fora.length} elemento(s) com branco/preto cru sobre superfície (teto ${TETO}).\n` +
          `No claro esse fundo é quase branco: troque por token (text-texto-principal e as\n` +
          `frações -90/-80/-70/-60/-50/-40, que no ORIGINAL valem o mesmo branco de antes).\n` +
          fora.join("\n"),
      );
    expect(fora.length).toBeLessThanOrEqual(TETO);
  });
});
