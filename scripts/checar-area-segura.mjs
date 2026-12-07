// Tela cheia do Beta (`fixed inset-0` com <header>) precisa descer o cabeçalho pela área segura do topo
// (`safe-area-inset-top`), senão no iPhone/app instalado a hora e a bateria ficam por cima do título
// (achado do dono em 07/12, página do lançamento). O navegador de teste não simula a área segura,
// então a conferência é no código: o arquivo tem de usar `safe-area-inset-top` ou `CABECALHO_SEGURO`.
// Uso: node scripts/checar-area-segura.mjs  (sai com 1 e lista os arquivos se faltar)
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const RAIZ = "src/components";
const faltando = [];
let conferidos = 0;

function andar(dir) {
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) andar(caminho);
    else if (caminho.endsWith(".tsx") && /[/\\]beta[/\\]/.test(caminho)) conferir(caminho);
  }
}

function conferir(caminho) {
  const texto = readFileSync(caminho, "utf8");
  if (!/fixed inset-0/.test(texto) || !/<header\b/.test(texto)) return;
  conferidos++;
  if (!/safe-area-inset-top|CABECALHO_SEGURO/.test(texto)) faltando.push(caminho);
}

andar(RAIZ);
if (faltando.length) {
  console.log(`FALHA: ${faltando.length} tela(s) cheia(s) do Beta com cabeçalho sem área segura do topo:`);
  for (const f of faltando) console.log(`  ${f}`);
  process.exit(1);
}
console.log(`ok: ${conferidos} tela(s) cheia(s) do Beta com cabeçalho respeitam a área segura do topo`);
