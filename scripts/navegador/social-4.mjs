// Social do Beta (fase 4, E2). Blocos: casca (Task 9), feed (Task 10), repost (Task 11).
//   node scripts/navegador/social-4.mjs     (BASE padrão :8799; BLOCOS=casca,feed,repost)
import { carregarPlaywright, abrirPagina, irNoApp, BASE_PADRAO } from './comum.mjs';
import { DADOS_SOCIAL, POSTS_SOCIAL as DADOS_SOCIAL_POSTS, postsSimulados, AGORA } from './dados-social-4.mjs';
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

  if (quer('feed')) {
    // 58 posts (3 páginas de 20): a rede alterna Instagram/Twitter; um card de TikTok no topo.
    const lista = [
      ...DADOS_SOCIAL_POSTS.filter((p) => p.subtipo !== 'Story'),
      ...Array.from({ length: 52 }, (_, i) => ({ id: `f${i}`, tipo: i % 2 ? 'Twitter' : 'Instagram', subtipo: 'Feed', autor: 'Artista Teste', handle: 'artista.teste', texto: `Post numero ${i}`, analytics: { likes: 0, comments: 0, shares: 0, likedBy: [] }, data: new Date(AGORA - (100 + i) * 60_000).toISOString(), telegram_id: 'outro' })),
      ...DADOS_SOCIAL_POSTS.filter((p) => p.subtipo === 'Story'),
    ];
    const dados = { ...DADOS_SOCIAL, '/api/social/posts': (req) => postsSimulados(req, lista) };
    const { page, ctx, erros } = await abrir(390, { dados });
    page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
    const pedidos = [];
    page.on('request', (q) => { const u = new URL(q.url()); if (u.pathname === '/api/social/posts') pedidos.push(u.search); });
    const cards = () => page.locator('article[data-post-id]').count();
    confere(await visivel(page.locator('article[data-post-id]')), 'feed: os posts aparecem');
    const n1 = await cards();
    confere(n1 > 0 && n1 <= 20, 'feed: a 1ª página traz no máximo 20 posts', { n1 });
    // rolar: 2ª e 3ª páginas
    const antes = pedidos.length;
    for (let i = 0; i < 12; i++) { await page.evaluate(() => { for (const el of [document.scrollingElement, ...document.querySelectorAll('main, [data-scroll], .overflow-y-auto')]) if (el) el.scrollTop = el.scrollHeight; }); await page.waitForTimeout(700); }
    const n3 = await cards();
    confere(n3 > 40, 'feed: rolar traz a 2ª e a 3ª página', { n3 });
    const novos = pedidos.slice(antes);
    confere(novos.length === 2 && novos.every((q) => /cursor=/.test(q)), 'feed: rolar pede só as 2 páginas seguintes (com cursor)', novos);
    confere(new Set(novos).size === novos.length, 'feed: nenhuma página pedida duas vezes');
    await page.evaluate(() => { for (const el of [document.scrollingElement, ...document.querySelectorAll('main, [data-scroll], .overflow-y-auto')]) if (el) el.scrollTop = 0; });
    await page.waitForTimeout(500);
    // filtro Redes
    await page.locator('[data-filtro-redes]').click();
    await page.getByRole('button', { name: /Twitter/ }).first().click();
    await page.waitForTimeout(1200);
    const tipos = await page.locator('article[data-post-id] [class*="social-twitter"]').count();
    const todos = await cards();
    confere(todos > 0 && tipos === todos, 'feed: o filtro Redes mostra só a rede escolhida', { tipos, todos });
    await page.locator('[data-filtro-redes]').click();
    await page.getByRole('button', { name: /Todas/ }).first().click();
    await page.waitForTimeout(1200);
    // Compartilhar copia o link
    await page.locator('article[data-post-id]').first().getByRole('button', { name: 'Compartilhar' }).click();
    await page.waitForTimeout(600);
    const copiado = await page.evaluate(() => navigator.clipboard.readText()).catch(() => '');
    confere(/[?&]postId=/.test(copiado), 'feed: Compartilhar copia o link do post', { copiado });
    // ⋯ abre e um voltar a mais cai na tela anterior
    const cam0 = await page.evaluate(() => location.pathname + location.search);
    await page.locator('article[data-post-id]').first().getByRole('button', { name: 'Mais opções' }).click();
    confere(await visivel(page.getByText('Opções do post')), 'feed: o ⋯ abre o menu do post');
    await page.evaluate(() => history.back());
    await page.waitForTimeout(700);
    confere(!(await visivel(page.getByText('Opções do post'), 600)), 'feed: o voltar fecha só o menu');
    confere((await page.evaluate(() => location.pathname)) === '/social', 'feed: continua no Social depois de fechar o menu');
    await page.locator('article[data-post-id]').first().getByRole('button', { name: 'Mais opções' }).click();
    await page.waitForTimeout(500);
    await page.evaluate(() => history.back());
    await page.waitForTimeout(500);
    await page.evaluate(() => history.back());
    await page.waitForTimeout(900);
    confere((await page.evaluate(() => location.pathname)) === '/notificacoes' || (await page.evaluate(() => location.pathname)) === '/', 'feed: um voltar a mais cai na tela anterior ao Social', { cam0, agora: await page.evaluate(() => location.pathname) });
    await ctx.close();
    erros.length && confere(false, 'feed: sem erro no console', erros.slice(0, 3));

    // card de TikTok: abre o visualizador e o voltar fecha só ele
    {
      const r = await abrir(390, { dados });
      const pg = r.page;
      await pg.locator('button[aria-label="Abrir o vídeo em tela cheia"]').first().click();
      const raiz = pg.locator('div.fixed.z-\\[130\\]:has(video[data-post-id])');
      confere(await visivel(raiz), 'feed: o card de TikTok abre o visualizador em tela cheia');
      await pg.evaluate(() => history.back());
      await pg.waitForTimeout(800);
      confere((await raiz.count()) === 0, 'feed: o voltar fecha o visualizador');
      confere((await pg.evaluate(() => location.pathname)) === '/social', 'feed: e continua no Social (fechou só ele)');
      await r.ctx.close();
    }
    // Stories: a fileira aparece e o clique abre o visualizador
    {
      const r = await abrir(390, { dados });
      confere(await visivel(r.page.locator('[data-story-grupo]')), 'feed: a fileira de Stories aparece');
      await r.ctx.close();
    }
  }

  if (quer('repost')) {
    const original = DADOS_SOCIAL_POSTS.map((p) => ({ ...p }));
    let lista = original.map((p) => ({ ...p }));
    const corpos = [];
    const dados = {
      ...DADOS_SOCIAL,
      '/api/social/posts': (req) => postsSimulados(req, lista),
      '/api/social/repostar': (req) => {
        const b = JSON.parse(req.postData() || '{}');
        corpos.push(b);
        const alvo = lista.find((p) => p.id === b.postId);
        const ja = (alvo.reposts || []).some((r) => r.artista === b.artista && r.rede === b.rede);
        if (ja) {
          lista = original.map((p) => ({ ...p }));
          return { ok: true, reposts: 0, repostou: false };
        }
        const novo = { ...alvo, reposts: [{ artista: b.artista, rede: b.rede, data_ms: AGORA - 1000 }] };
        lista = [novo, ...lista.filter((p) => p.id !== b.postId)];
        return { ok: true, reposts: 1, repostou: true };
      },
    };
    const { page, ctx, erros } = await abrir(390, { dados });
    const ids = () => page.locator('article[data-post-id]').evaluateAll((els) => els.map((e) => e.getAttribute('data-post-id')));
    confere(await visivel(page.locator('article[data-post-id]')), 'repost: os posts aparecem');
    const antes = await ids();
    const alvoId = antes[antes.length - 1];
    const botao = page.locator(`article[data-post-id="${alvoId}"]`).getByRole('button', { name: 'Repostar' });
    const caixa = await botao.boundingBox();
    confere(!!caixa && caixa.height >= 43.5 && caixa.width >= 43.5, 'repost: o botão Repostar tem 44 px', caixa);
    await botao.click();
    await page.waitForTimeout(900);
    const depois = await ids();
    confere(depois[0] === alvoId && depois.length === antes.length, 'repost: repostar sobe o post para o topo', { antes, depois });
    const linha = page.locator(`article[data-post-id="${alvoId}"] [data-repost-linha]`);
    confere(await visivel(linha), 'repost: aparece a linha "… repostou · há …"');
    const txt = (await linha.first().innerText().catch(() => '')) || '';
    confere(/repostou/.test(txt) && /(agora|há )/.test(txt), 'repost: a linha diz quem repostou e quando', txt);
    confere(corpos.length === 1 && corpos[0].artista === 'Artista Teste' && corpos[0].postId === alvoId, 'repost: o pedido leva o artista do "Interagindo como"', corpos);
    // desfazer
    await page.locator(`article[data-post-id="${alvoId}"]`).getByRole('button', { name: 'Desfazer repost' }).click();
    await page.waitForTimeout(1200);
    const volta = await ids();
    confere(JSON.stringify(volta) === JSON.stringify(antes), 'repost: desfazer devolve a posição', { antes, volta });
    confere((await page.locator('[data-repost-linha]').count()) === 0, 'repost: some a linha de repost');
    confere(erros.length === 0, 'repost: sem erro no console', erros.slice(0, 3));
    await ctx.close();
  }

  if (quer('link')) {
    // Link direto (?postId=, o toque numa notificação): abre os comentários do post; 1 voltar volta à tela de onde se veio.
    const r = await abrir(390, { rota: '/social?postId=ig-1' });
    const pg = r.page;
    confere(await visivel(pg.getByRole('dialog')), 'link: o link direto abre os comentários do post');
    await pg.evaluate(() => history.back());
    await pg.waitForTimeout(1500);
    confere((await pg.evaluate(() => location.pathname)) === '/notificacoes', 'link: 1 voltar leva à tela de antes (não deixa o Social no meio do caminho)', await pg.evaluate(() => location.pathname + location.search));
    await r.ctx.close();
  }
} finally {
  await browser.close();
}
console.log(`\n${total - falhas}/${total} OK`);
process.exit(falhas ? 1 : 0);
