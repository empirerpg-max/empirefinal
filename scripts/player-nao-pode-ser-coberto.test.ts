// Checagem estática: nenhuma tela cheia do Beta pode cobrir o player sem avisar.
//
// POR QUE EXISTE (09/12): o dono perguntou "cadê o botão de pause dentro da própria página?".
// O player nunca tinha sumido — a página de lançamento é `fixed inset-0` com fundo opaco em
// z-140, e o mini player do Beta é z-55. Ela cobria o player inteiro, pause incluído. Ninguém
// percebeu porque não havia nada que percebesse: a camada nova foi conferida sozinha, não
// contra o que já estava na tela.
//
// Esta checagem é o "percebedor": toda tela cheia tem de chamar `registrarTelaCheia`, que é o
// que faz o player subir de camada e descer pro rodapé. Tela cheia nova entra na lista com a
// chamada; tela que não precisa (porque não cobre o rodapé, por exemplo) entra em EXCECOES
// com o motivo escrito — e acrescentar exceção é decisão do dono, como na auditoria do Beta.
//
// Uso: scripts/rodar-testes-isolados.sh scripts/player-nao-pode-ser-coberto.test.ts
import { describe, expect, test } from "bun:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { Z_TELA_CHEIA } from "../src/lib/player/sobreposicao";

const RAIZ = new URL("../src/", import.meta.url).pathname;

function arquivosTsx(dir: string): string[] {
  const saida: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) saida.push(...arquivosTsx(caminho));
    else if (nome.endsWith(".tsx")) saida.push(caminho);
  }
  return saida;
}

/**
 * Telas cheias que NÃO avisam o player, cada uma com o motivo escrito — exceção sem motivo é
 * exceção esquecida. Mudar esta lista é decisão do dono, como em `tv-beta-auditoria.mjs`.
 */
const EXCECOES: Record<string, string> = {
  "components/EmpirePlay/VitrineClipes.tsx":
    "clipe em tela cheia: música por cima de vídeo tocando seria pior; decidir junto com o item 3 do plano do player",
  "components/EmpirePlay/TelaPlaylist.tsx":
    "PENDENTE (mesmo defeito da página de lançamento, ainda não corrigido): o player fica coberto aqui também",
  "components/Charts/beta/TelaPlaylistAoVivo.tsx":
    "PENDENTE (mesmo defeito da página de lançamento, ainda não corrigido): o player fica coberto aqui também",
};

/** Telas cheias do Beta: `fixed inset-0` na camada Z_TELA_CHEIA. */
function telasCheias(): { arquivo: string; z: number }[] {
  const achados: { arquivo: string; z: number }[] = [];
  for (const caminho of arquivosTsx(RAIZ)) {
    const texto = readFileSync(caminho, "utf8");
    for (const m of texto.matchAll(/fixed inset-0[^"'`]*?z-\[(\d+)\]/g)) {
      const z = Number(m[1]);
      if (z === Z_TELA_CHEIA) achados.push({ arquivo: caminho.slice(RAIZ.length), z });
    }
  }
  return achados;
}

describe("tela cheia não pode cobrir o player em silêncio", () => {
  test("toda tela cheia acima do player chama registrarTelaCheia (ou é exceção com motivo)", () => {
    const faltando = telasCheias().filter(({ arquivo }) => {
      if (EXCECOES[arquivo]) return false;
      return !readFileSync(join(RAIZ, arquivo), "utf8").includes("registrarTelaCheia");
    });
    expect(
      faltando.map((f) => `${f.arquivo} (z-${f.z}) cobre o player e não chama registrarTelaCheia`),
    ).toEqual([]);
  });

  test("a checagem enxerga as telas (não passou só porque não achou arquivo nenhum)", () => {
    expect(telasCheias().length).toBeGreaterThanOrEqual(4);
  });

  test("toda exceção tem motivo escrito e o arquivo existe", () => {
    for (const [arquivo, motivo] of Object.entries(EXCECOES)) {
      expect(motivo.length).toBeGreaterThan(10);
      expect(() => statSync(join(RAIZ, arquivo))).not.toThrow();
    }
  });
});
