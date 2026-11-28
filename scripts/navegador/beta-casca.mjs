// Conferência no navegador da casca nova do Beta (fase 1b): topo, navegação
// por tamanho de tela, folha Criar, fileira do Início e a casca anterior.
// Mesmo mecanismo de beta-test-base.mjs (login guardado + /api/beta/estado
// interceptado + estado guardado no cache do aparelho).
//
// Uso:
//   1. bun run build
//   2. bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//   3. node scripts/navegador/beta-casca.mjs
//      (opcional: BASE=http://localhost:8799  FOTOS=pasta-para-screenshots)
//
// O resto de /api/ responde {} e qualquer host fora do localhost é bloqueado:
// nada sai para a internet. Termina com "OK" (código 0) ou "FALHOU" (código 1).

import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { join } from 'node:path';

async function carregarPlaywright() {
  try { return await import('playwright'); }
  catch { const g = execSync('npm root -g').toString().trim(); return createRequire(join(g, 'noop.js'))('playwright'); }
}
const { chromium } = await carregarPlaywright();
const BASE = process.env.BASE || 'http://localhost:8799';
const FOTOS = process.env.FOTOS || '';
const results = [];
const rec = (name, ok, ev) => { results.push({ name, ok: !!ok }); console.log(ok ? 'PASS' : 'FAIL', name, ev === undefined ? '' : JSON.stringify(ev)); };
const b = await chromium.launch();

const ANTERIOR = { modo: 'todos', podeVer: true, podeVoltar: true, versao: 'anterior', boasVindasVistas: true };
const BETA = { ...ANTERIOR, versao: 'beta' };

async function novaPagina(width, estado, { admin = false, vendoComo = false } = {}) {
  const ctx = await b.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(({ adm, est, vc }) => {
    try {
      const id = adm ? 'admin-teste' : 'jogador-teste';
      localStorage.setItem('empire_login_user', JSON.stringify(adm ? { id, usuario: 'Admin', tipoPerfil: 'Admin' } : { id, usuario: 'Jogador', tipoPerfil: 'Jogador' }));
      localStorage.setItem('empire_session_token', JSON.stringify('x'));
      // Estado do Beta no cache do aparelho (primeiro desenho já na versão certa).
      localStorage.setItem('empireBetaEstado:' + id, JSON.stringify(est));
      if (vc) localStorage.setItem('empire_admin_impersonate_backup', JSON.stringify({ user: { id: 'admin-real', usuario: 'Admin', tipoPerfil: 'Admin' }, token: 'y' }));
    } catch {}
  }, { adm: admin, est: estado, vc: vendoComo });
  const p = await ctx.newPage();
  await p.route('**/*', (r) => {
    const req = r.request(); const u = new URL(req.url());
    if (u.hostname !== 'localhost') return r.abort();
    const json = (o) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (u.pathname === '/api/beta/estado') return json({ ok: true, ...estado });
    if (u.pathname.startsWith('/api/')) return json({});
    return r.continue();
  });
  p.on('pageerror', (e) => console.log('PAGEERR', e.message));
  return p;
}
const foto = (p, nome, clip) => FOTOS ? p.screenshot({ path: join(FOTOS, nome), ...(clip ? { clip } : {}) }) : null;
async function ir(p, rota) { await p.goto(BASE + rota); await p.waitForTimeout(1500); }
const estadoHist = (p) => p.evaluate(() => ({ path: location.pathname, search: location.search, dialogos: document.querySelectorAll('[role=dialog]').length }));

// Caixas (2D) de todos os botões/links visíveis do topo, e se alguma cruza outra.
async function caixasDoTopo(p) {
  return p.evaluate(() => {
    const h = document.querySelector('header');
    if (!h) return null;
    return [...h.querySelectorAll('a, button')].map((e) => { const r = e.getBoundingClientRect(); return { n: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 20), l: r.left, t: r.top, r: r.right, b: r.bottom }; }).filter((c) => c.r - c.l > 0 && c.b - c.t > 0);
  });
}
function cruzam(cs) {
  const ruins = [];
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
    const a = cs[i], c = cs[j];
    if (a.l < c.r - 0.5 && c.l < a.r - 0.5 && a.t < c.b - 0.5 && c.t < a.b - 0.5) ruins.push(`${a.n}×${c.n}`);
  }
  return ruins;
}
// Rótulos (folhas de texto) cortados dentro de um seletor.
const cortados = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].flatMap((root) => [...root.querySelectorAll('span, a, p')].filter((e) => e.children.length === 0 && e.textContent.trim() && e.getBoundingClientRect().width > 0 && e.scrollWidth > e.clientWidth + 0.5).map((e) => `${e.textContent.trim()}:${e.scrollWidth}>${e.clientWidth}`)), sel);
const semRolagemH = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

const NAV = 'nav[aria-label="Navegação principal"]';
const FILEIRA = '[aria-label="Seções do Início"]';

for (const w of [320, 360, 700, 1024]) {
  const tam = w < 700 ? 'celular' : w < 1000 ? 'tablet' : 'computador';
  const p = await novaPagina(w, BETA);
  await ir(p, '/');
  await foto(p, `casca-${w}-inicio.png`);
  await foto(p, `casca-${w}-topo.png`, { x: 0, y: 0, width: w, height: 120 });

  rec(`${w}px [${tam}] exatamente uma ${NAV}`, (await p.locator(NAV).count()) === 1, await p.locator(NAV).count());
  rec(`${w}px sem ☰ ("Abrir menu") nem Recarregar no Beta`, (await p.getByRole('button', { name: 'Abrir menu' }).count()) === 0 && (await p.getByRole('button', { name: 'Recarregar tela' }).count()) === 0);
  const cs = await caixasDoTopo(p);
  const ruins = cs ? cruzam(cs) : ['sem header'];
  rec(`${w}px botões do topo não se cruzam e ficam dentro da tela`, ruins.length === 0 && cs.every((c) => c.l >= -0.5 && c.r <= w + 0.5), { ruins, cs: cs && cs.map((c) => `${c.n}:${Math.round(c.l)}-${Math.round(c.r)}`) });
  const botoesTopo = await p.evaluate(() => [...document.querySelectorAll('header button, header a[aria-label="Meu Império"]')].map((e) => Math.round(e.getBoundingClientRect().height)).filter((h) => h > 0));
  rec(`${w}px alvos do topo ≥ 40 px`, botoesTopo.every((h) => h >= 40), botoesTopo);
  const nome = await p.evaluate(() => { const s = [...document.querySelectorAll('header span')].find((e) => e.textContent.trim() === 'Empire Hub'); return s ? s.getBoundingClientRect().width > 0 : false; });
  const logoTopo = await p.locator('header a[aria-label="Início"]').count();
  const seloTopo = await p.locator('header').getByRole('button', { name: /Beta test: abrir/ }).isVisible();
  if (tam === 'computador') rec(`${w}px sem logo nem nome no topo (ficam na barra lateral); selo BETA continua no topo`, !nome && logoTopo === 0 && seloTopo, { nome, logoTopo, seloTopo });
  else rec(`${w}px nome "EMPIRE HUB" ${w < 370 ? 'some' : 'aparece'} no topo, logo e selo visíveis`, (w < 370 ? !nome : nome) && logoTopo === 1 && seloTopo, { nome, logoTopo, seloTopo });
  rec(`${w}px Criar no topo só fora do computador`, ((await p.locator('header button[aria-label="Criar"]').count()) === 1) === (tam !== 'computador'));
  rec(`${w}px nenhum rótulo de aba cortado (navegação)`, (await cortados(p, NAV)).length === 0, await cortados(p, NAV));
  rec(`${w}px nenhum rótulo cortado na fileira do Início`, (await cortados(p, FILEIRA)).length === 0, await cortados(p, FILEIRA));
  rec(`${w}px sem rolagem horizontal`, await semRolagemH(p));
  if (tam === 'celular') {
    const cat = await p.evaluate((n) => { const s = [...document.querySelectorAll(n + ' span')].find((e) => e.textContent.trim() === 'Catálogo'); return s && { sw: s.scrollWidth, cw: s.clientWidth, fs: getComputedStyle(s).fontSize }; }, NAV);
    rec(`${w}px "Catálogo" inteiro na barra de baixo`, cat && cat.sw <= cat.cw, cat);
    const nb = await p.locator(NAV).boundingBox();
    rec(`${w}px barra de baixo fica embaixo e na largura da tela`, nb && nb.y + nb.height <= 800 && nb.y > 600 && nb.width <= w, nb);
  }

  // Offsets: topo, fileira e conteúdo ao lado do trilho/barra lateral.
  const geo = await p.evaluate(({ n, f }) => {
    const r = (e) => e && e.getBoundingClientRect();
    const nav = r(document.querySelector(n)); const h = r(document.querySelector('header'));
    const fil = document.querySelector(f); const filBox = r(fil && fil.closest('.fixed'));
    const sc = document.getElementById('app-scroll'); const cs = getComputedStyle(sc);
    return { navR: nav.right, navW: nav.width, hL: h.left, hR: h.right, hB: h.bottom, filL: filBox && filBox.left, filT: filBox && filBox.top, filB: filBox && filBox.bottom, scL: r(sc).left, padT: parseFloat(cs.paddingTop) };
  }, { n: NAV, f: FILEIRA });
  if (tam === 'tablet') rec(`${w}px trilho de 88 px; topo, fileira e conteúdo começam depois dele`, Math.round(geo.navW) === 88 && geo.hL >= geo.navR - 0.5 && geo.filL >= geo.navR - 0.5 && geo.scL >= geo.navR - 0.5, geo);
  if (tam === 'computador') rec(`${w}px barra lateral de 240 px; topo, fileira e conteúdo começam depois dela`, Math.round(geo.navW) === 240 && geo.hL >= geo.navR - 0.5 && geo.filL >= geo.navR - 0.5 && geo.scL >= geo.navR - 0.5, geo);
  rec(`${w}px fileira do Início logo abaixo do topo e conteúdo abaixo da fileira`, geo.filT !== null && Math.abs(geo.filT - geo.hB) <= 1 && geo.padT >= geo.filB - 0.5, geo);
  rec(`${w}px topo vai até a borda direita`, Math.abs(geo.hR - w) <= 0.5, geo);

  // Criar: 6 principais, Mais opções, voltar fecha só a folha, reabre fechado, item navega.
  const abrirCriar = () => tam === 'computador' ? p.locator(NAV).getByRole('button', { name: 'Criar' }).click() : p.locator('header button[aria-label="Criar"]').click();
  const antes = await estadoHist(p);
  await abrirCriar(); await p.waitForTimeout(600);
  const dlg = p.locator('[role=dialog]');
  rec(`${w}px Criar abre a folha`, (await dlg.count()) === 1 && await dlg.getByText('Nova música', { exact: true }).isVisible());
  const principais = await dlg.locator('.grid-cols-3 > button').allInnerTexts();
  rec(`${w}px Criar com 6 principais`, principais.length === 6, principais);
  rec(`${w}px rótulos do Criar inteiros`, (await cortados(p, '[role=dialog]')).length === 0, await cortados(p, '[role=dialog]'));
  rec(`${w}px "Material antigo" escondido antes de Mais opções`, (await dlg.getByText('Material antigo', { exact: true }).count()) === 0);
  const mais = dlg.getByRole('button', { name: 'Mais opções (10)' });
  rec(`${w}px jogador vê "Mais opções (10)" fechado`, (await mais.count()) === 1 && (await mais.getAttribute('aria-expanded')) === 'false');
  await mais.click(); await p.waitForTimeout(300);
  rec(`${w}px "Material antigo" aparece após Mais opções`, await dlg.getByText('Material antigo', { exact: true }).isVisible());
  if (w === 360 || w === 1024) await foto(p, `casca-${w}-criar-mais.png`);
  await p.goBack(); await p.waitForTimeout(700);
  const depois = await estadoHist(p);
  rec(`${w}px voltar do navegador fecha só a folha (mesma URL)`, depois.dialogos === 0 && depois.path === antes.path && depois.search === antes.search, { antes, depois });
  await abrirCriar(); await p.waitForTimeout(600);
  rec(`${w}px reabrir mostra Mais opções fechado`, (await dlg.getByRole('button', { name: 'Mais opções (10)' }).getAttribute('aria-expanded')) === 'false' && (await dlg.getByText('Material antigo', { exact: true }).count()) === 0);
  await dlg.getByRole('button', { name: 'Nova música' }).click(); await p.waitForTimeout(1200);
  const foi = await estadoHist(p);
  rec(`${w}px item do Criar navega para /empire-play/gestao?tab=musica`, foi.path === '/empire-play/gestao' && foi.search === '?tab=musica' && foi.dialogos === 0, foi);
  await p.goBack(); await p.waitForTimeout(1000);
  const volta = await estadoHist(p);
  rec(`${w}px voltar depois de navegar volta ao Início sem reabrir a folha`, volta.path === '/' && volta.dialogos === 0, volta);

  // Fórum marcado e tocar na aba ativa sobe ao topo sem mudar a URL.
  await ir(p, '/empire-play/forum?tab=musicas');
  const atual = await p.locator(`${NAV} [aria-current="page"]`).allInnerTexts();
  rec(`${w}px /empire-play/forum?tab=musicas marca Fórum`, atual.length === 1 && atual[0].trim() === 'Fórum', atual);
  await p.evaluate(() => { const s = document.getElementById('app-scroll'); const d = document.createElement('div'); d.id = '__alto'; d.style.height = '3000px'; s.appendChild(d); s.scrollTop = 800; });
  const urlAntes = p.url();
  await p.locator(`${NAV} [aria-current="page"]`).click(); await p.waitForTimeout(1000);
  const top = await p.evaluate(() => document.getElementById('app-scroll').scrollTop);
  rec(`${w}px tocar na aba ativa sobe #app-scroll ao topo e não muda a URL`, top === 0 && p.url() === urlAntes, { top, url: p.url() });
  await p.evaluate(() => document.getElementById('__alto')?.remove());
  await foto(p, `casca-${w}-forum.png`);

  // Fileira do Início: na /tv marca Empire TV; some em /charts.
  await ir(p, '/tv');
  const filTv = await p.locator(`${FILEIRA} [aria-current="page"]`).allInnerTexts();
  rec(`${w}px /tv mostra a fileira com Empire TV marcada`, await p.locator(FILEIRA).isVisible() && filTv.length === 1 && filTv[0].trim() === 'Empire TV', filTv);
  const atualTv = await p.locator(`${NAV} [aria-current="page"]`).allInnerTexts();
  rec(`${w}px /tv marca Início na navegação`, atualTv.length === 1 && atualTv[0].trim() === 'Início', atualTv);
  const cobre = await p.evaluate((f) => {
    const fb = document.querySelector(f).closest('.fixed').getBoundingClientRect();
    const sc = document.getElementById('app-scroll');
    const primeiro = [...sc.querySelectorAll('*')].find((e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0 && (e.textContent || '').trim(); });
    const pr = primeiro && primeiro.getBoundingClientRect();
    return { filB: fb.bottom, padT: parseFloat(getComputedStyle(sc).paddingTop), primeiroT: pr && pr.top, primeiroL: pr && pr.left, navR: document.querySelector('nav[aria-label="Navegação principal"]').getBoundingClientRect().right };
  }, FILEIRA);
  rec(`${w}px /tv conteúdo (sala fixa) começa abaixo da fileira e ao lado da navegação`, cobre.padT >= cobre.filB - 0.5 && (cobre.primeiroT == null || cobre.primeiroT >= cobre.filB - 0.5) && (tam === 'celular' || cobre.primeiroL >= cobre.navR - 0.5), cobre);
  await foto(p, `casca-${w}-tv.png`);
  await ir(p, '/charts');
  rec(`${w}px /charts sem a fileira do Início`, (await p.locator(FILEIRA).count()) === 0);
  const padCharts = await p.evaluate(() => parseFloat(getComputedStyle(document.getElementById('app-scroll')).paddingTop));
  rec(`${w}px /charts conteúdo logo abaixo do topo (56 px)`, padCharts === 56, padCharts);
  // Charts é uma tela `fixed` (topo de 4rem da casca anterior): no Beta segue o topo e o trilho/barra.
  const fixa = await p.evaluate((n) => { const e = [...document.querySelectorAll('#app-scroll .fixed')].find((x) => x.className.includes('top-[calc(4rem')); if (!e) return null; const r = e.getBoundingClientRect(); const nav = document.querySelector(n).getBoundingClientRect(); return { t: r.top, l: r.left, b: r.bottom, navR: nav.right, navT: nav.top }; }, NAV);
  const esq = tam === 'tablet' ? 88 : tam === 'computador' ? 240 : 0;
  rec(`${w}px /charts tela fixa abaixo do topo, ao lado da navegação e acima da barra de baixo`, fixa && fixa.t === 56 && fixa.l === esq && (tam !== 'celular' || fixa.b <= fixa.navT + 0.5), fixa);
  await foto(p, `casca-${w}-charts.png`);

  // Social (Beta): aba Imprensa ao lado das irmãs.
  await ir(p, '/social');
  const alturas = await p.evaluate(() => {
    const im = [...document.querySelectorAll('button, a')].find((e) => e.textContent.trim() === 'Imprensa');
    if (!im) return null;
    const irmaos = [...im.parentElement.parentElement.querySelectorAll('button, a')].map((e) => ({ t: e.textContent.trim().slice(0, 14), h: Math.round(e.getBoundingClientRect().height) }));
    return irmaos;
  });
  console.log('INFO', `${w}px /social alturas das abas`, JSON.stringify(alturas));
  await foto(p, `casca-${w}-social.png`);
  await p.context().close();
}

// Computador largo: conteúdo com no máximo ~1100 px, centrado ao lado da barra.
{
  const p = await novaPagina(1600, BETA); await ir(p, '/charts');
  const g = await p.evaluate(() => { const s = document.getElementById('app-scroll'); const cs = getComputedStyle(s); return { l: s.getBoundingClientRect().left, pl: parseFloat(cs.paddingLeft), pr: parseFloat(cs.paddingRight), w: s.clientWidth }; });
  const util = g.w - g.pl - g.pr;
  rec('1600px conteúdo com ~1100 px centrado depois da barra de 240', g.l === 240 && Math.abs(g.pl - g.pr) <= 1 && util <= 1101 && util >= 1080, { ...g, util });
  rec('1600px sem rolagem horizontal', await semRolagemH(p));
  await foto(p, 'casca-1600-charts.png');
  await p.context().close();
}

// Admin: Mais opções (12) com Banners e Grade da TV.
{
  const p = await novaPagina(360, BETA, { admin: true }); await ir(p, '/');
  await p.locator('header button[aria-label="Criar"]').click(); await p.waitForTimeout(600);
  const mais = p.locator('[role=dialog]').getByRole('button', { name: 'Mais opções (12)' });
  rec('admin 360px vê "Mais opções (12)"', (await mais.count()) === 1);
  if (await mais.count()) { await mais.click(); await p.waitForTimeout(300); }
  rec('admin vê Banners e Grade da TV em Mais opções', await p.getByText('Banners', { exact: true }).isVisible() && await p.getByText('Grade da TV', { exact: true }).isVisible());
  await p.context().close();
}

// Vendo como: faixa de 32 px; fileira e conteúdo descem junto.
for (const w of [360, 1024]) {
  const p = await novaPagina(w, BETA, { vendoComo: true }); await ir(p, '/tv');
  const g = await p.evaluate((f) => {
    const h = document.querySelector('header').getBoundingClientRect();
    const fb = document.querySelector(f).closest('.fixed').getBoundingClientRect();
    return { hH: h.height, hB: h.bottom, filT: fb.top, filB: fb.bottom, padT: parseFloat(getComputedStyle(document.getElementById('app-scroll')).paddingTop), faixa: /Vendo como @/.test(document.querySelector('header').innerText) };
  }, FILEIRA);
  rec(`${w}px Vendo como: topo 56+32 (+1 px de borda), fileira logo abaixo, conteúdo abaixo da fileira`, g.faixa && [88, 89].includes(Math.round(g.hH)) && Math.abs(g.filT - g.hB) <= 1 && g.padT >= g.filB - 0.5 && g.padT === 88 + 48, g);
  const cs = await caixasDoTopo(p);
  rec(`${w}px Vendo como: botões do topo não se cruzam`, cruzam(cs).length === 0, cruzam(cs));
  await foto(p, `casca-${w}-vendo-como-tv.png`);
  await p.context().close();
}

// Versão anterior em 360: ☰, Recarregar, nenhum Criar no topo, nenhuma navegação nova.
{
  const p = await novaPagina(360, ANTERIOR); await ir(p, '/');
  rec('anterior 360px tem o ☰ ("Abrir menu")', (await p.getByRole('button', { name: 'Abrir menu' }).count()) === 1);
  rec('anterior 360px tem Recarregar', (await p.getByRole('button', { name: 'Recarregar tela' }).count()) === 1);
  // (o "Criar" do BottomNav de hoje fica embaixo; aqui só o topo com ☰)
  const topoAnt = p.locator('nav.top-0').filter({ has: p.getByRole('button', { name: 'Abrir menu' }) });
  rec('anterior 360px sem "Criar" no topo', (await topoAnt.count()) === 1 && (await topoAnt.locator('[aria-label="Criar"]').count()) === 0 && !/Criar/.test(await topoAnt.innerText()));
  // O BottomNav de hoje também se chama "Navegação principal": confere que é ele (10 itens, sem as 5 abas novas sozinhas).
  const navAnt = await p.evaluate((n) => [...document.querySelectorAll(n)].map((e) => e.querySelectorAll('a, button').length), NAV);
  console.log('INFO anterior: itens da navegação de baixo', JSON.stringify(navAnt));
  rec('anterior 360px sem o topo novo nem a fileira do Início', (await p.locator('header.fixed').count()) === 0 && (await p.locator(FILEIRA).count()) === 0);
  const varsCasca = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--casca-topo'));
  rec('anterior 360px sem as variáveis da casca nova no <html>', varsCasca.trim() === '', varsCasca);
  const pad = await p.evaluate(() => parseFloat(getComputedStyle(document.getElementById('app-scroll')).paddingTop));
  rec('anterior 360px paddingTop do conteúdo 64+32 (faixa Versão anterior)', pad === 96, pad);
  rec('anterior 360px sem rolagem horizontal', await semRolagemH(p));
  await foto(p, 'casca-anterior-360.png');
  await p.context().close();
}

await b.close();
const falhas = results.filter((r) => !r.ok);
console.log(`\n${results.length - falhas.length}/${results.length} passaram`);
if (falhas.length) { console.log('FALHOU'); for (const f of falhas) console.log(' -', f.name); process.exit(1); }
console.log('OK');
