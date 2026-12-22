// Conferência no navegador das fileiras de seção (Início e Social › Imprensa).
// Uso: bun run build; bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799; node scripts/navegador/beta-fileiras.mjs
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
async function carregarPlaywright() {
  try { return await import('playwright'); }
  catch { const g = execSync('npm root -g').toString().trim(); return createRequire(join(g, 'noop.js'))('playwright'); }
}
const { chromium } = await carregarPlaywright();
const BASE = process.env.BASE || 'http://localhost:8799';
const b = await chromium.launch();
let falhas = 0;
const rec = (n, ok, ev) => { if (!ok) falhas++; console.log(ok ? 'PASS' : 'FAIL', n, ev === undefined ? '' : JSON.stringify(ev)); };

async function pagina(width, versao) {
  const ctx = await b.newContext({ viewport: { width, height: 800 } });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('empire_login_user', JSON.stringify({ id: 'admin-teste', usuario: 'nova.valente', tipoPerfil: 'Admin' }));
      localStorage.setItem('empire_session_token', JSON.stringify('x'));
    } catch {}
  });
  const p = await ctx.newPage();
  await p.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (u.hostname !== 'localhost') return r.abort();
    if (!u.pathname.startsWith('/api/')) return r.continue();
    const body = u.pathname === '/api/beta/estado'
      ? { ok: true, modo: 'todos', podeVer: true, podeVoltar: true, versao, boasVindasVistas: true } : {};
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  return p;
}
const aguarda = (p) => p.waitForTimeout(700);
const url = (p) => { const u = new URL(p.url()); return u.pathname + u.search; };
const fileira = (p, rot) => p.locator(`[role=group][aria-label="${rot}"]`);
async function pilulas(p, rot) {
  return fileira(p, rot).evaluate((g) => [...g.querySelectorAll('[data-scroll-item]')].map((it) => {
    const a = it.firstElementChild; const gr = g.getBoundingClientRect(); const r = a.getBoundingClientRect();
    return { t: a.textContent, sel: a.getAttribute('aria-current') === 'page' || a.getAttribute('aria-pressed') === 'true',
      // Mede o texto (o último span): o indicador da selecionada é um span absoluto que, enquanto
      // desliza até a pílula (layoutId), passa da caixa do link sem cortar texto nenhum.
      cortado: (() => { const t = a.lastElementChild ?? a; return t.scrollWidth > t.clientWidth + 0.5; })(), altura: Math.round(r.height), dentro: r.left >= gr.left - 1 && r.right <= gr.right + 1 };
  }));
}
const semScrollH = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth);

for (const w of [320, 390, 1300]) {
  const p = await pagina(w, 'beta');
  const T = (n) => `[${w}] ${n}`;
  // 4 pílulas desde a Task 5 da 1c (Premiações).
  for (const [rota, sel] of [['/', 'Para você'], ['/tv', 'Empire TV'], ['/tours', 'Turnês']]) {
    await p.goto(BASE + rota); await aguarda(p);
    const ps = await pilulas(p, 'Início');
    rec(T(`${rota}: fileira Início, selecionada "${sel}"`), ps.length === 4 && ps.filter((x) => x.sel).map((x) => x.t).join() === sel, ps.map((x) => x.t + (x.sel ? '*' : '')));
    rec(T(`${rota}: texto inteiro, 44px, sem scroll horizontal`), ps.every((x) => !x.cortado && x.altura >= 44) && await semScrollH(p), { ps: ps.filter((x) => x.cortado || x.altura < 44), largura: await p.evaluate(() => [document.documentElement.scrollWidth, document.body.scrollWidth, innerWidth]) });
    if (rota === '/') rec(T('/: selecionada visível'), ps.find((x) => x.sel).dentro);
  }
  // cada pílula navega; 1 voltar
  await p.goto(BASE + '/'); await aguarda(p);
  await p.getByRole('link', { name: 'Empire TV' }).click(); await aguarda(p);
  const naTv = url(p) === '/tv';
  await p.getByRole('link', { name: 'Turnês' }).click(); await aguarda(p);
  const naTour = url(p) === '/tours';
  await p.goBack(); await aguarda(p);
  const volta1 = url(p) === '/tv';
  await p.goBack(); await aguarda(p);
  rec(T('pílulas navegam e 1 voltar = tela anterior'), naTv && naTour && volta1 && url(p) === '/', url(p));
  // sala inexistente: o app tira ?sala= da URL depois de ~1 s (sem programas no mock); confere enquanto ela está na URL.
  await p.goto(BASE + '/tv?sala=x'); await p.waitForTimeout(150);
  rec(T('/tv?sala=x sem fileira'), url(p).includes('sala=x') && await fileira(p, 'Início').count() === 0);
  await p.goto(BASE + '/tours/x'); await aguarda(p);
  rec(T('/tours/x sem fileira'), await fileira(p, 'Início').count() === 0);

  // Social
  await p.goto(BASE + '/social'); await aguarda(p);
  const ps = await pilulas(p, 'Social');
  rec(T('/social: Imprensa por último, nada cortado'), ps.length === 6 && ps[5].t === 'Imprensa' && ps.every((x) => !x.cortado && x.altura >= 44) && await semScrollH(p), ps.map((x) => x.t));
  await p.getByRole('link', { name: 'Imprensa' }).click(); await aguarda(p);
  const t = (await p.locator('h1').first().textContent()).trim();
  const ps2 = await pilulas(p, 'Social');
  rec(T('Imprensa abre /acervo, título "Imprensa", Imprensa selecionada e inteira'), url(p) === '/acervo' && t === 'Imprensa' && ps2.filter((x) => x.sel).map((x) => x.t).join() === 'Imprensa' && ps2.find((x) => x.sel).dentro && ps2.every((x) => !x.cortado), { u: url(p), t });
  await p.getByRole('link', { name: 'News' }).click(); await aguarda(p);
  const ps3 = await pilulas(p, 'Social');
  rec(T('/acervo -> News abre /social?aba=News com News ativa'), url(p) === '/social?aba=News' && ps3.filter((x) => x.sel).map((x) => x.t).join() === 'News', { u: url(p), sel: ps3.filter((x) => x.sel).map((x) => x.t) });
  await p.goBack(); await aguarda(p);
  const v1 = url(p) === '/acervo';
  await p.goBack(); await aguarda(p);
  rec(T('voltar: News->Imprensa->Social'), v1 && url(p) === '/social', url(p));
  await p.context().close();
}

// Versão anterior: nada muda
{
  const p = await pagina(390, 'anterior');
  await p.goto(BASE + '/social'); await aguarda(p);
  const html = await p.evaluate(() => {
    const el = [...document.querySelectorAll('div')].find((d) => d.className.includes('bg-white/5') && d.className.includes('rounded-2xl p-1'));
    return { txt: el?.textContent, cls: [...el.querySelectorAll('button')].map((x) => x.className.slice(0, 40)).length, grupo: !!document.querySelector('[role=group]') };
  });
  rec('anterior: /social sem ScrollRow, 5 abas (Feed...Config)', html.txt.includes('Feed') && !html.txt.includes('Imprensa') && html.cls === 5 && !html.grupo, html);
  await p.goto(BASE + '/acervo'); await aguarda(p);
  const t = (await p.locator('h1').first().textContent()).trim();
  rec('anterior: /acervo título "Acervo", sem fileira', t === 'Acervo' && await p.locator('[role=group]').count() === 0, t);
  await p.goto(BASE + '/'); await aguarda(p);
  rec('anterior: / sem fileira', await p.locator('[role=group][aria-label="Início"]').count() === 0);
}
await b.close();
console.log(falhas ? `${falhas} FALHA(S)` : 'TUDO OK');
process.exit(falhas ? 1 : 0);
