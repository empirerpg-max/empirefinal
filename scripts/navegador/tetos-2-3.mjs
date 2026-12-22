// Teto de pedidos de rede por tela do Beta (fase 2+3, Task 1).
//
//   node scripts/navegador/tetos-2-3.mjs            → abre cada tela de tetos-2-3.json no Beta e reprova acima do teto
//   node scripts/navegador/tetos-2-3.mjs --gravar   → remede as telas de hoje (versão anterior em BASE_ANTERIOR,
//                                                     padrão :8796, base da fase D) e reescreve pedidosBase e teto (= base + 2)
// Telas com `desdeTask` maior que a task entregue (progresso-2-3.json) ainda não são conferidas.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarPlaywright, BASE_PADRAO } from './comum.mjs';
import { medir, medirTopicos } from './medir-pedidos.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const ARQ = join(AQUI, 'tetos-2-3.json');
const tetos = JSON.parse(readFileSync(ARQ, 'utf8'));
const taskEntregue = JSON.parse(readFileSync(join(AQUI, 'progresso-2-3.json'), 'utf8')).taskEntregue;
const BASE_ANTERIOR = process.env.BASE_ANTERIOR || 'http://localhost:8796';
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
let falhou = 0;
try {
  if (process.argv.includes('--gravar')) {
    for (const [tela, t] of Object.entries(tetos)) {
      if (tela.startsWith('_') || !t.base || t.cenario) continue;
      let soma = 0;
      for (const b of t.base) soma += (await medir(browser, { url: b, versao: 'anterior', base: BASE_ANTERIOR })).pedidos;
      t.pedidosBase = soma; t.teto = soma + 2 + (t.extra || 0);
      console.log(`${tela}: base ${soma} → teto ${t.teto}`);
    }
    writeFileSync(ARQ, JSON.stringify(tetos, null, 2) + '\n');
  } else {
    let n = 0;
    for (const [tela, t] of Object.entries(tetos)) {
      if (tela.startsWith('_') || t.desdeTask > taskEntregue) continue;
      if (t.cenario === 'abrir-topicos') {
        // Fórum: abrir N tópicos seguidos não pode multiplicar as leituras da lista (fase 2+3, revisão da Entrega 1, I2).
        const r = await medirTopicos(browser, { quantos: t.quantos, categoria: t.categoria });
        n++;
        const ok = r.total <= t.teto;
        console.log(`${ok ? 'OK   ' : 'FALHA'} ${tela}: ${r.total} pedidos (lista ${r.abertura} + ${t.quantos} tópicos ${r.aposAbrir}; teto ${t.teto})`);
        if (!ok) { falhou++; console.log('      ' + r.rotas.join('\n      ')); }
        continue;
      }
      const r = await medir(browser, { url: tela, versao: 'beta', base: BASE_PADRAO });
      n++;
      const ok = r.pedidos <= t.teto;
      console.log(`${ok ? 'OK   ' : 'FALHA'} ${tela}: ${r.pedidos} pedidos (teto ${t.teto}${t.pedidosBase != null ? `, hoje ${t.pedidosBase}` : ''})`);
      if (!ok) { falhou++; console.log('      ' + r.rotas.join('\n      ')); }
    }
    console.log(`tetos: ${n} telas conferidas, ${falhou} acima do teto`);
  }
} finally { await browser.close(); }
process.exit(falhou ? 1 : 0);
