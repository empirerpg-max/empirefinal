// Social do Beta (fase 4, E2). Blocos: casca (Task 9), feed (Task 10), repost (Task 11), link, seguir, erros,
// videos (Task 12), perfil (13), midia e perfis (14), config (15).
//   node scripts/navegador/social-4.mjs     (BASE padrão :8799; BLOCOS=casca,feed,repost,videos,...)
import { carregarPlaywright, abrirPagina, irNoApp, BASE_PADRAO, conferirServidorNoDist } from './comum.mjs';
import { DADOS_SOCIAL, PERFIS_SOCIAL, POSTS_SOCIAL as DADOS_SOCIAL_POSTS, postsSimulados, AGORA } from './dados-social-4.mjs';
import { conferirLayoutLargo } from './layout-largo.mjs';

const BASE = BASE_PADRAO;
const BLOCOS = (process.env.BLOCOS || '').split(',').filter(Boolean);
const quer = (b) => !BLOCOS.length || BLOCOS.includes(b);
let falhas = 0;
let total = 0;
const confere = (ok, msg, extra) => { total++; console.log(`${ok ? 'OK   ' : 'FALHA'} ${msg}${ok || extra === undefined ? '' : '  ' + JSON.stringify(extra)}`); if (!ok) falhas++; };

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

// Servidor servindo ESTE `dist` (senão o roteiro reprova por motivo que não é o código):
const motivoServidor = await conferirServidorNoDist(BASE);
if (motivoServidor) {
  console.error(`SERVIDOR FORA DE DIA — ${motivoServidor}`);
  await browser.close();
  process.exit(2);
}

// O wrangler local às vezes reinicia sozinho (laco.sh): até 3 tentativas para abrir.
async function abrir(largura, { dados = DADOS_SOCIAL, rota = '/social', ms = 2500, extra = {}, antes } = {}) {
  for (let vez = 1; ; vez++) {
    const r = await abrirPagina(browser, { largura, altura: 800, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta' }, dados, base: BASE, ...extra });
    try {
      if (antes) await antes(r.page);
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
      const redes = page.locator('[data-explorar]');
      confere(await visivel(redes), `${t}: "Explorar" aparece na aba Feed`);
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
      // Explorar só no Feed
      await page.getByRole('button', { name: 'Tá na Mídia', exact: true }).click();
      await page.waitForTimeout(600);
      confere(!(await redes.count()), `${t}: "Explorar" some fora do Feed`);
      await page.getByRole('button', { name: 'Feed', exact: true }).click();
      await page.waitForTimeout(600);
      confere(await visivel(redes), `${t}: "Explorar" volta no Feed`);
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
    // Compartilhar copia o link. Desde a fase 4b ele vive no ⋯ (o cartão só tem curtir, comentar e
    // repostar no trilho), então o caminho é abrir o menu e escolher lá.
    await page.locator('article[data-post-id]').first().getByRole('button', { name: 'Mais opções' }).click();
    await page.waitForTimeout(400);
    await page.getByRole('button', { name: 'Compartilhar' }).first().click();
    await page.waitForTimeout(800);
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

  if (quer('seguir')) {
    // Seguir de verdade: botão de 44 px, "Seguindo" sobrevive ao recarregar, perfil de mídia sem botão, falha avisa e não muda o estado.
    let seguidos = [];
    let modo = 'ok'; // 'ok' | 'recusa' | 'rede'
    const corpos = [];
    const perfis = [...PERFIS_SOCIAL, { artista: 'Pitchfork', rede: 'Twitter', handle: 'pf', bio: '', avatar_url: '', telegramId: 'Todos', seguidores: 10, seguindo: 0 }];
    const dados = {
      ...DADOS_SOCIAL,
      '/api/social/perfis': perfis,
      '/api/social/seguindo': () => ({ ok: true, seguindo: seguidos }),
      '/api/social/seguir': (req) => {
        const b = JSON.parse(req.postData() || '{}');
        corpos.push(b);
        if (modo === 'recusa') return { ok: false, error: 'Esta ação só está disponível depois da virada do Social para o novo banco.' };
        const par = { rede: b.rede.toLowerCase(), seguido: b.artistaSeguido.toLowerCase() };
        seguidos = seguidos.filter((x) => !(x.rede === par.rede && x.seguido === par.seguido));
        if (b.seguir) seguidos.push(par);
        return { ok: true, seguindo: !!b.seguir };
      },
    };
    const { page, ctx, erros } = await abrir(390, { dados });
    const cartao = (id) => page.locator(`article[data-post-id="${id}"]`);
    confere(await visivel(cartao('ig-1')), 'seguir: os posts aparecem');
    const botao = cartao('ig-1').locator('[data-seguir]');
    // Desde a fase 4b o Seguir do CARTÃO é pequeno de propósito (32 px de caixa, pedido do dono): os
    // 44 px são de TOQUE, dados pelo `.toque-44` em volta. Então mede-se o toque, não a caixa — o centro
    // e os quatro cantos de 44×44 têm de cair no próprio botão.
    await botao.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const toque = await botao.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const acerta = (x, y) => { const h = document.elementFromPoint(x, y); return !!h && (h === el || el.contains(h)); };
      return { alto: Math.round(r.height), centro: acerta(cx, cy), cantos: [[-21.5, -21.5], [21.5, -21.5], [-21.5, 21.5], [21.5, 21.5]].map(([dx, dy]) => acerta(cx + dx, cy + dy)) };
    });
    confere(toque.centro && toque.cantos.every(Boolean), 'seguir: o botão Seguir tem 44 px de toque efetivo', toque);
    confere((await botao.innerText()).trim() === 'Seguir', 'seguir: o botão começa em "Seguir"');
    await botao.click();
    await page.waitForTimeout(700);
    confere((await botao.innerText()).trim() === 'Seguindo' && (await botao.getAttribute('aria-pressed')) === 'true', 'seguir: depois do ok o botão vira "Seguindo"');
    confere(corpos.length === 1 && corpos[0].artista === 'Artista Teste' && corpos[0].artistaSeguido === 'Íris Sol' && corpos[0].seguir === true, 'seguir: o pedido leva o artista do "Interagindo como" e o autor do post', corpos);
    await page.reload();
    await page.waitForTimeout(2500);
    confere((await cartao('ig-1').locator('[data-seguir]').innerText().catch(() => '')).trim() === 'Seguindo', 'seguir: "Seguindo" sobrevive ao recarregar');
    // falha: o servidor recusa (estado off) -> aviso na tela e o estado não muda
    modo = 'recusa';
    await cartao('tw-1').locator('[data-seguir]').click();
    await page.waitForTimeout(800);
    confere(await visivel(page.locator('[data-sonner-toast]').filter({ hasText: /Não deu para seguir/ }), 2000), 'seguir: a falha avisa com toast (sem jargão do servidor)');
    confere(!/virada|banco/.test(await page.locator('[data-sonner-toast]').allInnerTexts().then((t) => t.join(' '))), 'seguir: o aviso não repete o texto interno do servidor');
    confere((await cartao('tw-1').locator('[data-seguir]').innerText()).trim() === 'Seguir', 'seguir: depois da falha o botão continua "Seguir" (nada afirmado à toa)');
    // desfazer
    modo = 'ok';
    await cartao('ig-1').locator('[data-seguir]').click();
    await page.waitForTimeout(700);
    confere((await cartao('ig-1').locator('[data-seguir]').innerText()).trim() === 'Seguir', 'seguir: tocar em "Seguindo" deixa de seguir');
    confere(erros.length === 0, 'seguir: sem erro no console', erros.slice(0, 3));
    await ctx.close();

    // perfil de mídia: nenhum botão
    const m = await abrir(390, { dados, extra: {} , antes: async (pg) => { await pg.addInitScript(() => localStorage.setItem('empire_social_interagir_como', 'Pitchfork')); } });
    confere(await visivel(m.page.locator('article[data-post-id]')), 'seguir (mídia): os posts aparecem');
    confere((await m.page.locator('[data-seguir]').count()) === 0, 'seguir (mídia): perfil de mídia não tem botão Seguir');
    await m.ctx.close();
  }

  if (quer('videos')) {
    // Aba Vídeos (Task 12): o TikTokViewer como aba. Um vídeo por tela, deslizar troca, o voltar fecha só ele e cai no Feed,
    // alvos de 44 px na lateral, a lateral do computador continua visível (ESTILO_TELA_FIXA).
    const tiktoks = Array.from({ length: 4 }, (_, i) => ({ ...DADOS_SOCIAL_POSTS[3], id: `tt-v${i}`, texto: `Vídeo número ${i}`, data: new Date(AGORA - (5 + i) * 60_000).toISOString() }));
    const dados = { ...DADOS_SOCIAL, '/api/social/posts': (req) => postsSimulados(req, [...tiktoks, ...DADOS_SOCIAL_POSTS.filter((p) => p.tipo !== 'TikTok')]) };
    const raizViewer = (pg) => pg.locator('div.fixed.z-\\[130\\]:has(video[data-post-id])');
    {
      const { page, ctx, erros } = await abrir(390, { dados });
      const pedidos = [];
      page.on('request', (q) => { const u = new URL(q.url()); if (u.pathname === '/api/social/posts') pedidos.push(u.search); });
      await page.getByRole('button', { name: 'Vídeos', exact: true }).click();
      confere(await visivel(raizViewer(page)), 'videos: a aba abre o visualizador em tela cheia');
      confere(pedidos.some((q) => /rede=TikTok/.test(q) && /limite=20/.test(q)), 'videos: pede só TikTok, de 20 em 20', pedidos);
      const medidas = await page.evaluate(() => {
        const v = document.querySelector('div.fixed.z-\\[130\\] video[data-post-id]');
        const cont = v.closest('div.overflow-y-scroll');
        const fatias = [...cont.children].map((c) => c.getBoundingClientRect().height);
        return { alturaTela: cont.clientHeight, fatias, snap: getComputedStyle(cont).scrollSnapType };
      });
      confere(medidas.fatias.length === 4 && medidas.fatias.every((h) => Math.abs(h - medidas.alturaTela) < 1), 'videos: um vídeo por tela', medidas);
      confere(/y/.test(medidas.snap), 'videos: rolagem com encaixe (snap) vertical', medidas.snap);
      // alvos de 44 px: fechar, som, curtir, comentários
      for (const nome of ['Fechar', /som|Mutar/i, 'Curtir', 'Comentários']) {
        const caixa = await raizViewer(page).getByRole('button', { name: nome }).first().boundingBox();
        confere(!!caixa && caixa.width >= 43.5 && caixa.height >= 43.5, `videos: o botão ${nome} tem 44 px`, caixa);
      }
      // deslizar: o 2º vídeo passa a ser o da tela
      const idDaTela = () => page.evaluate(() => {
        const cont = document.querySelector('div.fixed.z-\\[130\\] div.overflow-y-scroll');
        const r = cont.getBoundingClientRect();
        const v = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).find((e) => e.matches('video[data-post-id]'));
        return v ? v.getAttribute('data-post-id') : null;
      });
      confere((await idDaTela()) === 'tt-v0', 'videos: abre no primeiro vídeo');
      await page.evaluate(() => { const c = document.querySelector('div.fixed.z-\\[130\\] div.overflow-y-scroll'); c.scrollTo({ top: c.clientHeight, behavior: 'instant' }); });
      await page.waitForTimeout(500);
      confere((await idDaTela()) === 'tt-v1', 'videos: deslizar troca para o vídeo seguinte');
      // o voltar fecha só o visualizador: continua no Social, no Feed
      await page.evaluate(() => history.back());
      await page.waitForTimeout(800);
      confere((await raizViewer(page).count()) === 0, 'videos: o voltar fecha o visualizador');
      confere((await page.evaluate(() => location.pathname)) === '/social', 'videos: e continua no Social');
      confere(await visivel(page.locator('[data-explorar]')), 'videos: caiu no Feed (a aba fechou)');
      await page.getByRole('button', { name: 'Vídeos', exact: true }).click();
      await visivel(raizViewer(page));
      await raizViewer(page).getByRole('button', { name: 'Fechar' }).first().click();
      await page.waitForTimeout(800);
      confere((await raizViewer(page).count()) === 0 && (await page.evaluate(() => location.pathname)) === '/social', 'videos: o X fecha sem deixar entrada órfã');
      await page.evaluate(() => history.back());
      await page.waitForTimeout(900);
      confere((await page.evaluate(() => location.pathname)) === '/notificacoes', 'videos: um voltar a mais cai na tela anterior ao Social', await page.evaluate(() => location.pathname));
      confere(erros.length === 0, 'videos: sem erro no console', erros.slice(0, 3));
      await ctx.close();
    }
    // sem vídeo nenhum: estado vazio, sem visualizador
    {
      const { page, ctx } = await abrir(390, { dados: { ...DADOS_SOCIAL, '/api/social/posts': (req) => postsSimulados(req, DADOS_SOCIAL_POSTS.filter((p) => p.tipo !== 'TikTok')) } });
      await page.getByRole('button', { name: 'Vídeos', exact: true }).click();
      confere(await visivel(page.getByText('Nenhum vídeo ainda')), 'videos: sem vídeo mostra "Nenhum vídeo ainda"');
      confere((await raizViewer(page).count()) === 0, 'videos: e não abre visualizador vazio');
      await ctx.close();
    }
    // layout largo: a lateral continua visível com o visualizador aberto
    for (const largura of [768, 1300, 1893]) {
      const { page, ctx } = await abrir(largura, { dados });
      await page.getByRole('button', { name: 'Vídeos', exact: true }).click();
      await visivel(raizViewer(page));
      const ps = await conferirLayoutLargo(page, { tela: '[data-tela="social"]' });
      confere(ps.length === 0, `videos: layout largo ${largura}`, ps);
      const lado = await page.evaluate(() => {
        const raiz = document.querySelector('div.fixed.z-\\[130\\]');
        const v = raiz.getBoundingClientRect();
        const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;visibility:hidden;left:0;top:0;width:var(--casca-esquerda,0px);height:1px'; raiz.appendChild(probe);
        const esq = probe.getBoundingClientRect().width; probe.remove();
        return { esq, esquerdaDoVisualizador: v.left };
      });
      confere(Math.abs(lado.esquerdaDoVisualizador - lado.esq) < 1, `videos: ${largura} px: o visualizador começa depois da lateral`, lado);
      await ctx.close();
    }
  }

  if (quer('perfil')) {
    // Página de perfil única por artista (Task 13): a rede troca sem navegar, Seguir sobrevive ao recarregar, as 8 abas têm
    // conteúdo, "Mensagem" não existe, "Siga também" rola, e um voltar a mais cai na tela anterior (o Feed).
    const kai = (id, tipo, extra) => ({ ...DADOS_SOCIAL_POSTS[4], id, tipo, subtipo: 'Feed', autor: 'Kai Moreau', handle: 'kaimoreau', texto: `Kai ${id}`, data: new Date(AGORA - 3 * 60_000).toISOString(), ...extra });
    const IMG = 'https://exemplo.test/foto.jpg';
    const lista = [
      kai('kai-ig', 'Instagram', { media_url: IMG, media_tipo: 'imagem' }),
      kai('kai-reel', 'Instagram', { media_url: IMG, media_tipo: 'video' }),
      kai('kai-tw-m', 'Twitter', { media_url: IMG, media_tipo: 'imagem' }),
      kai('kai-tw-t', 'Twitter'),
      kai('kai-tt', 'TikTok', { media_url: IMG, media_tipo: 'video' }),
      { ...DADOS_SOCIAL_POSTS[4], id: 'cita', autor: 'Íris Sol', handle: 'irissol', texto: 'Show lindo com @kaimoreau ontem' },
      ...DADOS_SOCIAL_POSTS.filter((p) => p.subtipo !== 'Story' && p.tipo !== 'TikTok'),
    ];
    const novo = (artista, rede, o = {}) => ({ artista, rede, handle: artista.toLowerCase().replace(/\W/g, ''), bio: `Bio de ${artista}`, avatar_url: '', telegramId: 'outro', seguidores: 5400, seguindo: 80, ...o });
    const perfis = [
      ...PERFIS_SOCIAL.filter((p) => p.artista === 'Artista Teste'),
      novo('Kai Moreau', 'Instagram', { handle: 'kaimoreau' }), novo('Kai Moreau', 'Twitter', { handle: 'kaimoreau' }), novo('Kai Moreau', 'TikTok', { handle: 'kaimoreau' }),
      novo('Íris Sol', 'Instagram', { seguidores: 9000 }), novo('Oruã', 'Instagram', { seguidores: 100 }),
      novo('Pitchfork', 'Instagram', { telegramId: 'Todos', seguidores: 1000000 }),
    ];
    let seguidos = [];
    const consultas = [];
    const dados = {
      ...DADOS_SOCIAL,
      '/api/social/posts': (req) => postsSimulados(req, lista),
      '/api/social/perfis': perfis,
      '/api/social/seguindo': () => ({ ok: true, seguindo: seguidos }),
      '/api/social/seguir': (req) => {
        const b = JSON.parse(req.postData() || '{}');
        const par = { rede: b.rede.toLowerCase(), seguido: b.artistaSeguido.toLowerCase() };
        seguidos = seguidos.filter((x) => !(x.rede === par.rede && x.seguido === par.seguido));
        if (b.seguir) seguidos.push(par);
        return { ok: true, seguindo: !!b.seguir };
      },
      '/api/social/perfil': (req) => {
        const q = new URL(req.url()).searchParams;
        consultas.push(q.toString());
        const p = perfis.find((x) => x.artista === q.get('artista') && x.rede === q.get('rede'));
        if (!p) return { ok: false };
        return { ok: true, perfil: p, seguindoDigitado: 5, contagens: { posts: lista.filter((l) => l.autor === p.artista && l.tipo === p.rede).length, seguidores: p.seguidores, seguindo: p.seguindo }, segue: false };
      },
      '/api/social/perfil/atividade': (req) => {
        const aba = new URL(req.url()).searchParams.get('aba');
        if (aba === 'Respostas') return { ok: true, respostas: [{ postId: 'tw-1', postAutor: 'Oruã', texto: 'Minha resposta ao Oruã', data: new Date(AGORA - 60_000).toISOString() }] };
        return { ok: true, posts: [lista.find((l) => l.id === 'tw-1')] };
      },
    };
    const aba = async (page, nome) => { await page.locator(`[data-aba-perfil="${nome}"]`).click(); await page.waitForTimeout(700); };
    const tela = (page) => page.locator('main[data-tela="social-perfil"]');
    {
      const { page, ctx, erros } = await abrir(390, { dados });
      await visivel(page.locator('article[data-post-id="kai-tw-t"]'));
      const entradas0 = await page.evaluate(() => history.length);
      // do post do Feed (Twitter) para o perfil: abre na rede do post
      await page.locator('article[data-post-id="kai-tw-t"] button', { hasText: 'Kai Moreau' }).first().click();
      confere(await visivel(tela(page)), 'perfil: tocar no autor do post abre a página de perfil');
      const url1 = await page.evaluate(() => decodeURIComponent(location.pathname + location.search));
      confere(/\/social\/perfil\/Kai Moreau\?rede=Twitter/.test(url1), 'perfil: abre na rede do post de origem (Twitter)', url1);
      confere(await page.locator('[data-rede-perfil="Twitter"]').getAttribute('aria-pressed') === 'true', 'perfil: a rede do post vem marcada');
      confere((await page.getByText('Mensagem').count()) === 0 && (await page.getByRole('button', { name: /Mensagem/ }).count()) === 0, 'perfil: "Mensagem" não existe');
      // trocar de rede NÃO navega: a página não remonta (marca no window), nenhuma entrada nova, só o ?rede= muda
      await page.evaluate(() => { window.__marca = 'mesma-pagina'; });
      const entradas1 = await page.evaluate(() => history.length);
      await page.locator('[data-rede-perfil="Instagram"]').click();
      await page.waitForTimeout(800);
      const trocou = await page.evaluate(() => ({ marca: window.__marca, n: history.length, url: decodeURIComponent(location.search) }));
      confere(trocou.marca === 'mesma-pagina' && trocou.n === entradas1 && /rede=Instagram/.test(trocou.url), 'perfil: trocar de rede muda só o ?rede= (sem navegar, sem nova entrada)', trocou);
      confere(await visivel(page.locator('[data-perfil-rede="Instagram"]')), 'perfil: o conteúdo é o do Instagram');
      // as 8 abas com conteúdo
      const cont = async (sel) => page.locator(sel).count();
      confere((await cont('[data-perfil-rede="Instagram"] [data-grade] button')) >= 2, 'perfil: IG Posts mostra a grade');
      await aba(page, 'Reels');
      confere((await cont('[data-perfil-rede="Instagram"] [data-grade] button')) === 1, 'perfil: IG Reels mostra só o vídeo');
      await aba(page, 'Marcados');
      confere(await visivel(page.locator('[data-perfil-rede="Instagram"] [data-grade] button')) && (await cont('[data-perfil-rede="Instagram"] [data-grade] button')) === 1, 'perfil: IG Marcados mostra o post que cita @kaimoreau');
      await page.locator('[data-rede-perfil="Twitter"]').click();
      await page.waitForTimeout(800);
      confere((await cont('[data-perfil-rede="Twitter"] article[data-post-id]')) === 2, 'perfil: TW Posts lista os 2 posts');
      await aba(page, 'Respostas');
      confere(await visivel(page.getByText('Minha resposta ao Oruã')), 'perfil: TW Respostas mostra a resposta do artista');
      await aba(page, 'Midia');
      confere((await cont('[data-perfil-rede="Twitter"] article[data-post-id]')) === 1, 'perfil: TW Mídia só traz o post com mídia');
      await aba(page, 'Curtidas');
      confere(await visivel(page.locator('[data-perfil-rede="Twitter"] article[data-post-id="tw-1"]')), 'perfil: TW Curtidas traz o que o servidor mandou');
      await page.locator('[data-rede-perfil="TikTok"]').click();
      await page.waitForTimeout(800);
      confere((await cont('[data-perfil-rede="TikTok"] [data-grade] button')) === 1, 'perfil: TT Vídeos mostra a grade vertical');
      await aba(page, 'Curtidos');
      confere((await cont('[data-perfil-rede="TikTok"] [data-grade] button')) === 1, 'perfil: TT Curtidos mostra o que o servidor mandou');
      // Seguir/Seguindo
      await page.locator('[data-rede-perfil="Instagram"]').click();
      await page.waitForTimeout(600);
      const seg = page.locator('main[data-tela="social-perfil"] > div > div [data-seguir]').first();
      const caixa = await seg.boundingBox();
      confere(!!caixa && caixa.height >= 43.5 && caixa.width >= 43.5, 'perfil: o botão Seguir tem 44 px', caixa);
      confere((await seg.innerText()).trim() === 'Seguir', 'perfil: começa em "Seguir"');
      await seg.click();
      await page.waitForTimeout(700);
      confere((await seg.innerText()).trim() === 'Seguindo', 'perfil: depois do ok vira "Seguindo"');
      await page.reload();
      await page.waitForTimeout(2500);
      confere((await page.locator('main[data-tela="social-perfil"] > div > div [data-seguir]').first().innerText().catch(() => '')).trim() === 'Seguindo', 'perfil: "Seguindo" sobrevive ao recarregar');
      // Siga também: outros perfis da mesma rede, mais seguidores primeiro
      const sig = await page.locator('[data-siga-tambem] [data-scroll-item] button[aria-label^="Abrir o perfil"]').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
      confere(sig.length === 4 && sig[0].includes('Pitchfork') && sig[1].includes('Íris Sol') && sig[2].includes('Artista Teste') && sig[3].includes('Oruã'), 'perfil: "Siga também" lista a mesma rede por seguidores', sig);
      confere(await page.locator('[data-siga-tambem] [data-scroll-item]').first().evaluate((e) => { const f = e.parentElement; return getComputedStyle(f).overflowX !== 'visible'; }), 'perfil: "Siga também" é uma fileira que rola');
      confere(erros.length === 0, 'perfil: sem erro no console', erros.slice(0, 3));
      void entradas0;
      await ctx.close();
    }
    // um voltar a mais: do Feed para o perfil e de volta ao Feed, sem entrada órfã
    {
      const { page, ctx } = await abrir(390, { dados });
      await visivel(page.locator('article[data-post-id="kai-tw-t"]'));
      await page.locator('article[data-post-id="kai-tw-t"] button', { hasText: 'Kai Moreau' }).first().click();
      await visivel(tela(page));
      await page.locator('[data-rede-perfil="Instagram"]').click();
      await page.waitForTimeout(500);
      await page.evaluate(() => history.back());
      await page.waitForTimeout(900);
      confere((await page.evaluate(() => location.pathname)) === '/social', 'perfil: um voltar leva à tela anterior (o Feed), mesmo depois de trocar de rede');
      await ctx.close();
    }
    // Interagindo como um perfil de mídia (caso da Vicky, 22/12): o Seguir não some sem aviso, explica o porquê
    {
      const { page, ctx } = await abrir(390, { dados, rota: '/social/perfil/Kai%20Moreau?rede=Instagram', antes: async (pg) => { await pg.addInitScript(() => localStorage.setItem('empire_social_interagir_como', 'Pitchfork')); } });
      await page.waitForTimeout(1200);
      confere((await page.locator('main[data-tela="social-perfil"] [data-seguir]').count()) === 0, 'perfil (como mídia): sem o Seguir que age');
      const ind = page.locator('[data-seguir-indisponivel]');
      confere(await visivel(ind), 'perfil (como mídia): Seguir apagado aparece');
      const caixa = await ind.boundingBox();
      confere(!!caixa && caixa.height >= 43.5, 'perfil (como mídia): o Seguir apagado tem 44 px', caixa);
      confere(/interagindo como Pitchfork.*Interagindo como/.test(await page.locator('[data-motivo-sem-seguir]').innerText().catch(() => '')), 'perfil (como mídia): o porquê aparece por inteiro');
      await ctx.close();
    }
    // artista sem nenhuma rede configurada não quebra
    {
      const r = await abrir(390, { dados, rota: '/social/perfil/Ninguem%20Sem%20Rede' });
      confere(await visivel(r.page.locator('[data-sem-redes]')), 'perfil: artista sem rede configurada mostra o aviso, sem quebrar');
      confere(r.erros.length === 0, 'perfil (sem rede): sem erro no console', r.erros.slice(0, 3));
      await r.ctx.close();
    }
    // a bio é só a do perfil na rede: sem bio no perfil, nada (a biografia do artista é da página do artista, pedido do dono 22/12)
    {
      const semBio = perfis.map((p) => (p.artista === 'Kai Moreau' ? { ...p, bio: '' } : p));
      const d2 = { ...dados, '/api/social/perfis': semBio, '/api/artistas/listar-todos': { success: true, data: [{ nome: 'Kai Moreau', descricao: 'Rapper do catálogo' }, { nome: 'Oruã', descricao: 'Descrição do Oruã' }] } };
      const bioDe = (page) => page.locator('[data-bio-perfil]').innerText().catch(() => '');
      const r1 = await abrir(390, { dados: d2, rota: '/social/perfil/Kai%20Moreau?rede=Instagram' });
      await visivel(tela(r1.page));
      await r1.page.waitForTimeout(1200);
      confere((await r1.page.locator('[data-bio-perfil]').count()) === 0, 'perfil: sem bio no perfil, não mostra a biografia do artista', await bioDe(r1.page));
      await r1.ctx.close();
      const r2 = await abrir(390, { dados, rota: '/social/perfil/Kai%20Moreau?rede=Instagram' });
      await visivel(tela(r2.page));
      confere(/^Bio de Kai Moreau/.test(await bioDe(r2.page)), 'perfil: com bio no perfil, vale a bio do perfil', await bioDe(r2.page));
      await r2.ctx.close();
      const r3 = await abrir(390, { dados: { ...d2, '/api/artistas/listar-todos': { success: true, data: [] } }, rota: '/social/perfil/Kai%20Moreau?rede=Instagram' });
      await visivel(tela(r3.page));
      await r3.page.waitForTimeout(1200);
      confere((await r3.page.locator('[data-bio-perfil]').count()) === 0, 'perfil: sem bio e sem descrição, nenhum texto de bio');
      await r3.ctx.close();
    }
    // layout largo
    for (const largura of [768, 1300, 1893]) {
      const { page, ctx } = await abrir(largura, { dados, rota: '/social/perfil/Kai%20Moreau?rede=Instagram' });
      await visivel(tela(page));
      const ps = await conferirLayoutLargo(page, { tela: '[data-tela="social-perfil"]' });
      confere(ps.length === 0, `perfil: layout largo ${largura}`, ps);
      await ctx.close();
    }
  }

  if (quer('midia') || quer('perfis')) {
    // Tá na Mídia (Task 14): grade dos perfis de mídia com "Interagir como". Perfis (Task 14): Configurar + busca + lista de artistas.
    const novo = (artista, rede, o = {}) => ({ artista, rede, handle: artista.toLowerCase().replace(/\W/g, ''), bio: '', avatar_url: '', telegramId: 'outro', seguidores: 100, seguindo: 1, ...o });
    const perfis = [
      ...PERFIS_SOCIAL.filter((p) => p.artista === 'Artista Teste'),
      novo('Íris Sol', 'Instagram'), novo('Íris Sol', 'Twitter'), novo('Nova Valente', 'Instagram', { handle: 'novavalente' }), novo('Kai Moreau', 'TikTok'),
      novo('Pitchfork', 'Twitter', { telegramId: 'Todos' }), novo('Revista Pop', 'Instagram', { telegramId: 'Todos' }),
    ];
    const dados = { ...DADOS_SOCIAL, '/api/social/perfis': perfis, '/api/artistas/listar-todos': { success: true, data: [{ nome: 'Íris Sol', gravadora: 'Empire' }, { nome: 'Sem Rede', gravadora: 'Indie' }] } };
    const tela = (pg) => pg.locator('main[data-tela="social-perfil"]');
    if (quer('midia')) {
      const { page, ctx, erros } = await abrir(390, { dados });
      await page.getByRole('button', { name: 'Tá na Mídia', exact: true }).click();
      // Desde a fase 4b (Task 6) a grade é a GradeAlta: o tile leva ao perfil e o "Interagir como" mora lá (não há mais um por cartão).
      confere(await visivel(page.locator('[data-grade-alta] [data-tile]')), 'midia: a grade dos perfis de mídia aparece');
      const nomes = await page.locator('[data-grade-alta] [data-tile]').evaluateAll((e) => e.map((x) => x.getAttribute('aria-label')));
      confere(nomes.length === 2 && nomes.every((n) => /Pitchfork|Revista Pop/.test(n)), 'midia: só perfis de mídia (nenhum artista)', nomes);
      const alvos = await page.locator('[data-grade-alta] [data-tile]').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.width, r.height]; }));
      confere(alvos.length === 2 && alvos.every(([w, h]) => w >= 43.5 && h >= 43.5), 'midia: os tiles têm 44 px', alvos);
      // Interagir como (na página do perfil) troca quem interage e marca o tile ao voltar
      const antes = await page.locator('[data-interagindo-como]').innerText();
      confere(/Artista Teste/.test(antes), 'midia: começa interagindo como o artista do jogador', antes);
      await page.getByRole('button', { name: 'Abrir o perfil de Pitchfork' }).click();
      confere(await visivel(tela(page)), 'midia: tocar no tile abre o perfil');
      await page.getByRole('button', { name: 'Interagir como', exact: true }).click();
      await page.waitForTimeout(500);
      await page.evaluate(() => history.back());
      await page.waitForTimeout(1200);
      confere(await visivel(page.locator('[data-grade-alta]')), 'midia: um voltar volta para a grade da aba Tá na Mídia');
      confere(/Pitchfork/.test(await page.locator('[data-interagindo-como]').innerText()), 'midia: "Interagir como" troca quem interage');
      confere((await page.locator('[data-tile][data-marcado="true"]').getAttribute('aria-label')).includes('Pitchfork'), 'midia: o tile escolhido fica marcado');
      // abrir outro perfil e um voltar volta para a grade
      await page.locator('[data-tile][aria-label^="Abrir o perfil de Revista Pop"]').click();
      confere(await visivel(tela(page)), 'midia: tocar em outro tile abre o perfil dele');
      await page.evaluate(() => history.back());
      await page.waitForTimeout(1200);
      confere(await visivel(page.locator('[data-grade-alta]')), 'midia: um voltar volta para a grade da aba Tá na Mídia (de novo)');
      confere(erros.length === 0, 'midia: sem erro no console', erros.slice(0, 3));
      await ctx.close();
      for (const largura of [768, 1300, 1893]) {
        const r = await abrir(largura, { dados });
        await r.page.getByRole('button', { name: 'Tá na Mídia', exact: true }).click();
        await visivel(r.page.locator('[data-grade-alta]'));
        const ps = await conferirLayoutLargo(r.page, { tela: '[data-tela="social"]' });
        confere(ps.length === 0, `midia: layout largo ${largura}`, ps);
        await r.ctx.close();
      }
    }
    if (quer('perfis')) {
      const { page, ctx, erros } = await abrir(390, { dados });
      await page.getByRole('button', { name: 'Perfis', exact: true }).click();
      confere(await visivel(page.locator('[data-configurar-perfis]')), 'perfis: o botão "Configurar meus perfis" aparece');
      const cb = await page.locator('[data-configurar-perfis]').boundingBox();
      confere(!!cb && cb.height >= 43.5, 'perfis: "Configurar meus perfis" tem 44 px', cb);
      await visivel(page.locator('[data-perfil-linha]'));
      const linhas = () => page.locator('[data-perfil-linha]').evaluateAll((e) => e.map((x) => x.getAttribute('data-perfil-linha')));
      const todos = await linhas();
      confere(JSON.stringify(todos) === JSON.stringify(['Artista Teste', 'Íris Sol', 'Nova Valente', 'Kai Moreau', 'Sem Rede']), 'perfis: uma linha por artista (não por rede), sem perfil de mídia, com artista sem rede', todos);
      const busca = page.getByRole('searchbox', { name: 'Buscar perfil' });
      await busca.fill('iris');
      await page.waitForTimeout(300);
      confere(JSON.stringify(await linhas()) === JSON.stringify(['Íris Sol']), 'perfis: a busca filtra ao digitar, sem acento');
      await busca.fill('@NOVAVAL');
      await page.waitForTimeout(300);
      confere(JSON.stringify(await linhas()) === JSON.stringify(['Nova Valente']), 'perfis: a busca casa o @, sem caixa');
      await busca.fill('zzzz');
      await page.waitForTimeout(300);
      confere(await visivel(page.getByText('Nenhum artista encontrado.'), 1500), 'perfis: busca sem resultado avisa');
      await busca.fill('');
      await page.waitForTimeout(300);
      // tocar num artista abre o perfil; um voltar volta para a lista (aba Perfis)
      await page.locator('[data-perfil-linha="Nova Valente"]').click();
      confere(await visivel(tela(page)), 'perfis: tocar num artista abre o perfil');
      confere(/\/social\/perfil\/Nova%20Valente/.test(await page.evaluate(() => location.pathname)), 'perfis: na página /social/perfil/<artista>');
      await page.evaluate(() => history.back());
      await page.waitForTimeout(1200);
      confere(await visivel(page.locator('[data-configurar-perfis]')) && (await page.evaluate(() => location.pathname)) === '/social', 'perfis: um voltar volta para a lista de Perfis');
      confere(erros.length === 0, 'perfis: sem erro no console', erros.slice(0, 3));
      await ctx.close();
      for (const largura of [768, 1300, 1893]) {
        const r = await abrir(largura, { dados });
        await r.page.getByRole('button', { name: 'Perfis', exact: true }).click();
        await visivel(r.page.locator('[data-perfil-linha]'));
        const ps = await conferirLayoutLargo(r.page, { tela: '[data-tela="social"]' });
        confere(ps.length === 0, `perfis: layout largo ${largura}`, ps);
        await r.ctx.close();
      }
    }
  }

  if (quer('config')) {
    // Configurar meus perfis (Task 15, spec 5.6.3): tela única para os 3 perfis; 3 caminhos de entrada; chave; "Não configurado"; recorte com histórico.
    const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    const mesmos = PERFIS_SOCIAL.filter((p) => p.artista === 'Artista Teste').map((p) => ({ ...p, bio: 'Cantora', avatar_url: 'https://exemplo.test/a.jpg' }));
    const salvos = [];
    const dados = {
      ...DADOS_SOCIAL,
      '/api/social/perfis': (req) => {
        if (req.method() === 'POST') { salvos.push(JSON.parse(JSON.parse(req.postData() || '{}').payload || '{}')); return { ok: true }; }
        return mesmos;
      },
      '/api/social/perfil': (req) => {
        const q = new URL(req.url()).searchParams;
        const p = mesmos.find((x) => x.artista === q.get('artista') && x.rede === q.get('rede'));
        return p ? { ok: true, perfil: p, seguindoDigitado: 7, contagens: { posts: 0, seguidores: p.seguidores, seguindo: p.seguindo + 7 }, segue: false } : { ok: false };
      },
    };
    const caminho = (pg) => pg.evaluate(() => location.pathname + location.search);
    const tela = (pg) => pg.locator('main[data-tela="social-config"]');
    const voltarUma = async (pg) => { await pg.evaluate(() => history.back()); await pg.waitForTimeout(1200); };
    {
      // Caminho 1: aba Perfis
      const { page, ctx, erros } = await abrir(390, { dados });
      await page.getByRole('button', { name: 'Perfis', exact: true }).click();
      await page.locator('[data-configurar-perfis]').click();
      confere(await visivel(tela(page)), 'config: caminho 1 (aba Perfis) abre a tela');
      confere(/^\/social\/perfis/.test(await caminho(page)), 'config: caminho 1 na rota /social/perfis', await caminho(page));
      confere(await visivel(page.getByRole('heading', { name: 'Configurar meus perfis' })), 'config: título "Configurar meus perfis"');
      await voltarUma(page);
      confere((await caminho(page)).startsWith('/social') && !(await caminho(page)).startsWith('/social/perfis') && await visivel(page.locator('[data-configurar-perfis]')), 'config: caminho 1, voltar cai na aba Perfis');
      confere(erros.length === 0, 'config: caminho 1 sem erro no console', erros.slice(0, 3));
      await ctx.close();
    }
    {
      // Caminho 2: "Editar perfil desta rede" na página do perfil (só do próprio artista)
      const { page, ctx } = await abrir(390, { dados, rota: '/social/perfil/Artista%20Teste?rede=Twitter' });
      await visivel(page.locator('main[data-tela="social-perfil"]'));
      await page.getByRole('button', { name: /Editar perfil desta rede/ }).click();
      confere(await visivel(tela(page)), 'config: caminho 2 (página do perfil) abre a tela');
      const u = await caminho(page);
      confere(/artista=Artista(%20|\+)Teste/.test(u) && /rede=Twitter/.test(u), 'config: caminho 2 leva o artista e a rede', u);
      confere(await page.locator('[data-rede="Twitter"]').getAttribute('aria-pressed') === 'true', 'config: abre na rede Twitter');
      await voltarUma(page);
      confere(await visivel(page.locator('main[data-tela="social-perfil"]')) && (await caminho(page)).startsWith('/social/perfil/'), 'config: caminho 2, voltar cai na página do perfil', await caminho(page));
      await ctx.close();
    }
    {
      // Caminho 3: linha no Meu Império
      const { page, ctx } = await abrir(390, { dados, rota: '/perfil' });
      const linha = page.getByRole('link', { name: /Configurar meus perfis/ });
      confere(await visivel(linha, 6000), 'config: Meu Império tem a linha "Configurar meus perfis"');
      await linha.first().click();
      confere(await visivel(tela(page)), 'config: caminho 3 (Meu Império) abre a tela');
      await voltarUma(page);
      confere((await caminho(page)).startsWith('/perfil'), 'config: caminho 3, voltar cai no Meu Império', await caminho(page));
      await ctx.close();
    }
    {
      const { page, ctx, erros } = await abrir(390, { dados, rota: '/social/perfis?artista=Artista%20Teste&rede=Instagram' });
      await visivel(tela(page));
      const chave = page.locator('[data-chave="mesma-foto-bio"]');
      confere(await chave.getAttribute('aria-checked') === 'true', 'config: a chave vem ligada (as redes têm a mesma foto e bio)');
      // sem perfil: TikTok é "Não configurado", em vermelho do token (contraste AA)
      await page.locator('[data-rede="TikTok"]').click();
      const nc = page.locator('[data-nao-configurado]');
      confere(await visivel(nc, 2000) && (await nc.innerText()).trim() === 'Não configurado', 'config: rede sem perfil mostra "Não configurado"');
      const cores = await nc.evaluate((e) => {
        // O fundo do app é oklch: o canvas converte qualquer cor do navegador em rgb para medir o contraste.
        const cv = document.createElement('canvas'); cv.width = cv.height = 1;
        const cx = cv.getContext('2d', { willReadFrequently: true });
        const rgb = (c) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); return [...cx.getImageData(0, 0, 1, 1).data].slice(0, 4); };
        const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        let bg = [0, 0, 0, 0];
        for (let x = e; x; x = x.parentElement) { const c = rgb(getComputedStyle(x).backgroundColor); if (c[3] === 255) { bg = c; break; } }
        const fgc = rgb(getComputedStyle(e).color);
        const [l1, l2] = [lum(fgc), lum(bg)];
        return { cor: `rgb(${fgc.slice(0, 3).join(', ')})`, fundo: `rgb(${bg.slice(0, 3).join(', ')})`, contraste: Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100 };
      });
      confere(cores.contraste >= 4.5, 'config: "Não configurado" tem contraste AA (>= 4,5:1)', cores);
      const vermelho = cores.cor.match(/[\d.]+/g).map(Number);
      confere(vermelho[0] > vermelho[1] + 60 && vermelho[0] > vermelho[2] + 60, 'config: "Não configurado" é vermelho (token text-queda)', cores.cor);
      // chave: ligar copia foto e bio da rede atual
      await page.locator('[data-rede="Instagram"]').click();
      await chave.click();
      confere(await chave.getAttribute('aria-checked') === 'false', 'config: a chave desliga');
      await page.getByLabel('Bio', { exact: true }).fill('Bio só do Instagram');
      await page.locator('[data-rede="Twitter"]').click();
      confere((await page.getByLabel('Bio', { exact: true }).inputValue()) === 'Cantora', 'config: com a chave desligada, a bio das outras redes não muda');
      await page.locator('[data-rede="Instagram"]').click();
      await chave.click();
      await page.locator('[data-rede="TikTok"]').click();
      confere((await page.getByLabel('Bio', { exact: true }).inputValue()) === 'Bio só do Instagram', 'config: ligar a chave copia a bio da rede atual para as outras');
      // Seguindo digitado vem do servidor (7), não a soma
      await page.locator('[data-rede="Instagram"]').click();
      await page.waitForTimeout(600);
      confere((await page.getByLabel('Seguindo', { exact: true }).inputValue()) === '7', 'config: "Seguindo" mostra o digitado, não a soma', await page.getByLabel('Seguindo', { exact: true }).inputValue());
      // tamanhos de toque
      const alvos = await page.locator('main[data-tela="social-config"] button, main[data-tela="social-config"] label:has(input[type=file]), main[data-tela="social-config"] input:not([type=file]), main[data-tela="social-config"] textarea').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [e.getAttribute('aria-label') || e.textContent.trim().slice(0, 20), r.width, r.height]; }));
      confere(alvos.length > 5 && alvos.every(([, w, h]) => w >= 43.5 && h >= 43.5), 'config: botões e campos têm 44 px', alvos.filter(([, w, h]) => w < 43.5 || h < 43.5));
      // Salvar: 44 px; manda só as redes configuradas e não manda "seguindo" de quem não mexeu
      const sb = await page.locator('[data-salvar-perfis]').boundingBox();
      confere(!!sb && sb.height >= 43.5, 'config: Salvar tem 44 px', sb);
      await page.locator('[data-rede="Instagram"]').click();
      await page.getByLabel('Bio', { exact: true }).fill('Nova bio');
      await page.locator('[data-salvar-perfis]').click();
      await page.waitForTimeout(1500);
      const ig = salvos.find((x) => x.rede === 'Instagram');
      confere(salvos.length === 2 && !!ig && ig.bio === 'Nova bio' && !('seguindo' in ig), 'config: salvou as 2 redes que existem, com a bio e sem mexer no "seguindo"', salvos);
      confere(erros.length === 0, 'config: sem erro no console', erros.slice(0, 3));
      await ctx.close();
    }
    {
      // Recorte da foto: com ele aberto, UM voltar fecha só o recorte; o seguinte fecha a tela
      const { page, ctx } = await abrir(390, { dados });
      await page.getByRole('button', { name: 'Perfis', exact: true }).click();
      await page.locator('[data-configurar-perfis]').click();
      await visivel(tela(page));
      const antes = await caminho(page);
      await page.locator('input[type=file]').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG });
      confere(await visivel(page.getByRole('button', { name: 'Usar original' }), 5000), 'config: o recorte abre ao escolher a foto');
      await voltarUma(page);
      confere(!(await page.getByRole('button', { name: 'Usar original' }).count()) && await visivel(tela(page)) && (await caminho(page)) === antes, 'config: um voltar fecha só o recorte (a tela continua)', await caminho(page));
      await page.locator('input[type=file]').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG });
      await page.getByRole('button', { name: 'Usar original' }).click();
      await page.waitForTimeout(800);
      await voltarUma(page);
      confere(!(await tela(page).count()) && await visivel(page.locator('[data-configurar-perfis]')), 'config: depois do recorte fechado pelo botão, um voltar fecha a tela (sem entrada órfã)', await caminho(page));
      await ctx.close();
    }
    {
      // Tela antiga (padrão `historico = false`): o recorte do perfil da versão anterior continua sem entrada própria no histórico
      const { page, ctx } = await abrir(390, { dados, rota: '/social', extra: { beta: { modo: 'todos', versao: 'anterior' } } });
      await page.getByRole('button', { name: 'Config', exact: true }).click().catch(() => {});
      const btn = page.getByRole('button', { name: 'Configurar Instagram' });
      if (await visivel(btn, 6000)) {
        await btn.click();
        await page.waitForTimeout(500);
        const n0 = await page.evaluate(() => history.length);
        await page.locator('input[type=file][accept="image/*"]').last().setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG });
        const abriu = await visivel(page.getByRole('button', { name: 'Usar original' }), 5000);
        const n1 = await page.evaluate(() => history.length);
        confere(abriu && n1 === n0, 'config: tela antiga: o recorte NÃO ganha entrada no histórico (padrão false, como hoje)', { n0, n1, abriu });
      } else confere(false, 'config: tela antiga: botão "Configurar Instagram" não apareceu');
      await ctx.close();
    }
    for (const largura of [768, 1300, 1893]) {
      const r = await abrir(largura, { dados, rota: '/social/perfis?artista=Artista%20Teste&rede=Instagram' });
      await visivel(r.page.locator('main[data-tela="social-config"]'));
      const ps = await conferirLayoutLargo(r.page, { tela: 'main[data-tela="social-config"]' });
      confere(ps.length === 0, `config: layout largo ${largura}`, ps);
      await r.ctx.close();
    }
  }

  if (quer('erros')) {
    // Falha nunca vira silêncio: curtir e comentar com resposta de erro e com a rede caída avisam por toast.
    let falha = 'resposta';
    const dados = {
      ...DADOS_SOCIAL,
      '/api/social/curtir': () => ({ ok: false, error: 'x' }),
      // sem mensagem do servidor: aviso genérico (com mensagem, a folha mostra a do servidor, ex.: comentários desativados)
      '/api/social/comentar': () => ({ ok: false }),
      '/api/social/comentarios': [],
    };
    const { page, ctx } = await abrir(390, { dados });
    const toastDe = (re) => visivel(page.locator('[data-sonner-toast]').filter({ hasText: re }), 2500);
    await visivel(page.locator('article[data-post-id]'));
    await page.locator('article[data-post-id="ig-1"]').getByRole('button', { name: 'Curtir' }).click();
    confere(await toastDe(/Não deu para curtir/), 'erros: curtir com resposta de erro avisa');
    // rede caída
    await page.route('**/api/social/curtir', (r) => r.abort());
    await page.waitForTimeout(4500);
    await page.locator('article[data-post-id="ig-1"]').getByRole('button', { name: 'Curtir' }).click();
    confere(await toastDe(/Confira a conexão/), 'erros: curtir com a rede caída avisa');
    // comentar
    await page.locator('article[data-post-id="ig-1"]').getByRole('button', { name: 'Comentários' }).click();
    await page.getByRole('dialog').waitFor({ timeout: 5000 });
    await page.getByRole('dialog').getByLabel('Escrever comentário').fill('olá mundo');
    await page.getByRole('dialog').getByRole('button', { name: /Enviar/ }).click();
    confere(await toastDe(/Não deu para enviar o comentário/), 'erros: comentar com resposta de erro avisa');
    confere((await page.getByRole('dialog').getByLabel('Escrever comentário').inputValue()) === 'olá mundo', 'erros: o texto do comentário continua na caixa');
    await page.route('**/api/social/comentar', (r) => r.abort());
    await page.waitForTimeout(4500);
    await page.getByRole('dialog').getByRole('button', { name: /Enviar/ }).click();
    confere(await toastDe(/Confira a conexão/), 'erros: comentar com a rede caída avisa');
    void falha;
    await ctx.close();
  }
} finally {
  await browser.close();
}
console.log(`\n${total - falhas}/${total} OK`);
process.exit(falhas ? 1 : 0);
