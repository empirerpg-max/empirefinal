// Social do Beta (fase 4, E2). Blocos: casca (Task 9), feed (Task 10), repost (Task 11).
//   node scripts/navegador/social-4.mjs     (BASE padrão :8799; BLOCOS=casca,feed,repost)
import { carregarPlaywright, abrirPagina, irNoApp, BASE_PADRAO } from './comum.mjs';
import { DADOS_SOCIAL } from './dados-social-4.mjs';
import { conferirLayoutLargo } from './layout-largo.mjs';

const BASE = BASE_PADRAO;
const BLOCOS = (process.env.BLOCOS || '').split(',').filter(Boolean);
const quer = (b) => !BLOCOS.length || BLOCOS.includes(b);
let falhas = 0;
let total = 0;
const confere = (ok, msg, extra) => { total++; console.log(`${ok ? 'OK   ' : 'FALHA'} ${msg}${ok || extra === undefined ? '' : '  ' + JSON.stringify(extra)}`); if (!ok) falhas++; };

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

// O wrangler local às vezes reinicia sozinho (laco.sh): até 3 tentativas para abrir.
async function abrir(largura, { dados = DADOS_SOCIAL, rota = '/social', ms = 2500, extra = {} } = {}) {
  for (let vez = 1; ; vez++) {
    const r = await abrirPagina(browser, { largura, altura: 800, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta' }, dados, base: BASE, ...extra });
    try {
      await r.page.goto(BASE + '/notificacoes');
      await r.page.waitForTimeout(1500);
      await irNoApp(r.page, rota, ms);
      return r;
    } catch (e) {
      await r.ctx.close();
      if (vez >= 3) throw e;
      await new Promise((ok) => setTimeout(ok, 4000));
    }
  }
}
const visivel = async (loc, ms = 4000) => { try { await loc.first().waitFor({ state: 'visible', timeout: ms }); return true; } catch { return false; } };

try {
  if (quer('casca')) {
    for (const largura of [320, 390, 1300]) {
      const { page, ctx, erros } = await abrir(largura);
      const t = `casca ${largura}`;
      confere(await visivel(page.locator('main[data-tela="social"] h1', { hasText: 'Social' })), `${t}: título "Social"`);
      const como = page.locator('[data-interagindo-como]');
      confere(await visivel(como), `${t}: linha "Interagindo como"`);
      confere((await como.innerText()).includes('Interagindo como'), `${t}: a linha diz "Interagindo como"`);
      const redes = page.locator('[data-filtro-redes]');
      confere(await visivel(redes), `${t}: "Redes" aparece na aba Feed`);
      const rotulos = ['Feed', 'Vídeos', 'Tá na Mídia', 'Imprensa', 'Perfis'];
      for (const r of rotulos) {
        const el = page.locator('main[data-tela="social"] [data-scroll-item]').filter({ hasText: r }).first();
        const info = await el.evaluate((e) => {
          const alvo = e.querySelector('button, a') || e;
          const walker = document.createTreeWalker(alvo, NodeFilter.SHOW_TEXT);
          let span = null;
          for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.textContent.trim()) span = n.parentElement;
          const s = span ? getComputedStyle(span) : null;
          return { texto: alvo.textContent.trim(), cortado: span ? span.scrollWidth > span.clientWidth + 1 : false, reticencias: s ? s.textOverflow === 'ellipsis' : false };
        }).catch(() => null);
        confere(!!info && info.texto.includes(r) && !info.cortado && !info.reticencias && !info.texto.includes('…'), `${t}: pílula "${r}" com o texto inteiro`, info);
      }
      // Redes só no Feed
      await page.getByRole('button', { name: 'Vídeos', exact: true }).click();
      await page.waitForTimeout(600);
      confere(!(await redes.count()), `${t}: "Redes" some fora do Feed`);
      await page.getByRole('button', { name: 'Feed', exact: true }).click();
      await page.waitForTimeout(600);
      confere(await visivel(redes), `${t}: "Redes" volta no Feed`);
      confere(erros.length === 0, `${t}: sem erro no console`, erros.slice(0, 3));
      await ctx.close();
    }
    // Esqueleto antes do dado
    {
      const { page, ctx } = await abrir(390, { extra: { atrasoApiMs: 3000 }, ms: 300 });
      const n = await page.locator('main[data-tela="social"] .animate-pulse, [data-estado="carregando"]').count();
      confere(n > 0, 'casca: EsqueletoTela visível antes do dado', { n });
      await ctx.close();
    }
    // Layout largo
    for (const largura of [768, 1300, 1893]) {
      const { page, ctx } = await abrir(largura);
      const ps = await conferirLayoutLargo(page, { tela: '[data-tela="social"]' });
      confere(ps.length === 0, `layout largo ${largura}`, ps);
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}
console.log(`\n${total - falhas}/${total} OK`);
process.exit(falhas ? 1 : 0);
