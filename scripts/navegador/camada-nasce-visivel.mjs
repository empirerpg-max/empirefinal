// Catraca: a camada do "Tocando agora" NASCE VISÍVEL.
//
// Por que existe: o framer-motion às vezes não inicia a animação de entrada
// (medido em 16/12, ver docs/superpowers/proximos-passos.md). Com `opacity: 0`
// no `initial`, a camada ficava invisível PARA SEMPRE — o jogador tocava no
// mini player e nada aparecia; e, como a entrada nunca terminava, a saída
// também não, e a camada não fechava mais.
//
// Mede a opacidade no instante em que o nó entra no DOM (MutationObserver, sem
// esperar um frame), que é o único momento em que dá para ver se ela depende da
// animação para aparecer. Com `opacity: 0` no `initial` reprova; sem, passa.
import { carregarPlaywright, abrirPagina, DADOS_INICIO, DADOS_PLAYER, BASE_PADRAO, tocarFaixa, irNoApp } from '/home/user/empirefinal/scripts/navegador/comum.mjs';
const { chromium } = await carregarPlaywright();
const BETA = { modo: 'todos', versao: 'beta', boasVindasVistas: true };
const MINI = '[data-player-beta]';
const CAMADA = '[role=dialog][aria-label="Tocando agora"]';
const b = await chromium.launch();
const lidos = [];
for (let i = 0; i < 3; i++) {
  const { page: p } = await abrirPagina(b, { largura: 768, altura: 800, perfil: 'admin', beta: BETA, dados: { ...DADOS_INICIO, ...DADOS_PLAYER } });
  await tocarFaixa(p, BASE_PADRAO); await p.waitForTimeout(900);
  await irNoApp(p, '/', 2200);
  // Lê a opacidade no instante em que o nó aparece (MutationObserver, sem esperar frame).
  await p.evaluate((sel) => {
    window.__primeiro = null;
    new MutationObserver(() => {
      const e = document.querySelector(sel);
      if (e && window.__primeiro === null) window.__primeiro = { inline: e.style.opacity, usado: getComputedStyle(e).opacity };
    }).observe(document.body, { childList: true, subtree: true });
  }, CAMADA);
  await p.click(MINI, { position: { x: 120, y: 20 } });
  await p.waitForSelector(CAMADA);
  const pri = await p.evaluate(() => window.__primeiro);
  lidos.push(pri);
  console.log(`tentativa ${i + 1}: no primeiro instante, opacidade inline=${JSON.stringify(pri?.inline)} usada=${pri?.usado}`);
  await p.context().close();
}
const todasVisiveis = lidos.every((x) => x && Number(x.usado) === 1);
console.log(`\n${todasVisiveis ? 'PASS' : 'FAIL'}: a camada ${todasVisiveis ? 'nasce VISÍVEL' : 'nasce invisível (opacidade 0)'}`);
await b.close();
process.exit(todasVisiveis ? 0 : 1);
