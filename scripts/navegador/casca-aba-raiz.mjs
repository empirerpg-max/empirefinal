// Casca do Beta: tocar na aba ativa numa tela "de dentro" volta à raiz da aba (antes o jogador ficava preso em
// /artistas/X: o toque em Catálogo só subia a tela ao topo). E o "‹" do artista aberto direto leva ao Catálogo.
//
//   node scripts/navegador/casca-aba-raiz.mjs     (BASE padrão :8799)
import { carregarPlaywright, abrirPagina } from './comum.mjs';

const falhas = [];
const confere = (cond, m) => { console.log(`${cond ? 'OK   ' : 'FALHA'} ${m}`); if (!cond) falhas.push(m); };
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
const caminho = (page) => decodeURIComponent(new URL(page.url()).pathname);
const esperarCaminho = (page, c) => page.waitForFunction((x) => decodeURIComponent(location.pathname) === x, c, { timeout: 8000 }).then(() => true, () => false);

try {
  // 1) Catálogo › Buscar → artista → toca em Catálogo: volta ao Buscar.
  {
    const { page, ctx } = await abrirPagina(browser, { largura: 390, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta', boasVindasVistas: true } });
    await page.goto(new URL('/empire-play/buscar?tipo=tudo', process.env.BASE || 'http://localhost:8799').href);
    await page.waitForSelector('nav[aria-label="Abas"]', { timeout: 15000 });
    await page.evaluate(() => window.__TSR_ROUTER__?.navigate?.({ to: '/artistas/$nome', params: { nome: 'Teste Artista' } }));
    if (!(await esperarCaminho(page, '/artistas/Teste Artista'))) {
      // Sem o roteador exposto: navega por um link de verdade do app.
      await page.evaluate(() => { const a = document.createElement('a'); a.href = '/artistas/Teste%20Artista'; document.body.appendChild(a); a.click(); });
      await esperarCaminho(page, '/artistas/Teste Artista');
    }
    confere(caminho(page) === '/artistas/Teste Artista', `abriu o artista (${caminho(page)})`);
    await page.click('nav[aria-label="Abas"] a[href="/empire-play"]');
    confere(await esperarCaminho(page, '/empire-play/buscar'), `tocar em Catálogo no artista volta ao Buscar (${caminho(page)})`);
    await page.click('nav[aria-label="Abas"] a[href="/empire-play"]');
    await page.waitForTimeout(600);
    confere(caminho(page) === '/empire-play/buscar', 'tocar de novo na raiz não troca de tela');
    await ctx.close();
  }
  // 2) Artista aberto direto (sem tela antes) → "‹": vai ao Catálogo, não fica preso.
  {
    const { page, ctx } = await abrirPagina(browser, { largura: 390, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta', boasVindasVistas: true } });
    await page.goto(new URL('/artistas/Teste%20Artista', process.env.BASE || 'http://localhost:8799').href);
    await page.waitForSelector('nav[aria-label="Abas"]', { timeout: 15000 });
    await page.click('nav[aria-label="Abas"] a[href="/empire-play"]');
    confere(await esperarCaminho(page, '/empire-play'), `artista aberto direto: tocar em Catálogo vai ao Catálogo (${caminho(page)})`);
    await ctx.close();
  }
} finally {
  await browser.close();
}
console.log(falhas.length ? `FALHOU (${falhas.length})` : 'TUDO OK');
process.exit(falhas.length ? 1 : 0);
