// Captura e mede o protótipo aprovado (celular, Geist, escuro).
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { inventario } = require('./medir.cjs');

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(AQUI, '../../..');
// Saída de rascunho (PNG em cores cheias + medidas.json). comparar.mjs passa OUT
// e TELAS (lista separada por vírgula; sem TELAS = todas).
const OUT = join(process.env.OUT || join(tmpdir(), 'empire-visual'), 'proto'); mkdirSync(OUT, { recursive: true });
const QUER = process.env.TELAS ? new Set(process.env.TELAS.split(',').filter(Boolean)) : null;
const quer = (...nomes) => !QUER || nomes.some((n) => QUER.has(n));
const FONTES = join(AQUI, 'fontes');
const HTML = join(RAIZ, 'docs/superpowers/prototipos/2026-11-25-nova-navegacao.html');

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 });
await ctx.route('**/*', (r) => {
  const u = new URL(r.request().url());
  if (u.protocol === 'file:' || u.protocol === 'data:') return r.continue();
  if (u.hostname === 'fonts.googleapis.com') return r.fulfill({ status: 200, contentType: 'text/css', body: readFileSync(join(FONTES, 'fonts.css'), 'utf8') });
  if (u.hostname === 'fonts.gstatic.com') {
    const f = join(FONTES, u.pathname.slice(1).replace(/\//g, '_'));
    if (existsSync(f)) return r.fulfill({ status: 200, contentType: 'font/woff2', body: readFileSync(f) });
  }
  return r.abort();
});
const p = await ctx.newPage();
p.on('pageerror', (e) => console.log('PAGEERR', e.message));
await p.goto('file://' + HTML);
await p.addStyleTag({ content: '#sheet,#scrim{display:none!important}' }).then((h) => h.evaluate((e) => (e.id = 'esconde-folha')));
await p.evaluate(() => document.fonts.ready);
await p.waitForTimeout(800);
for (const t of ['Celular', 'Geist (escolhida)', 'Escuro (atual)']) await p.locator('.modeSwitch button', { hasText: t }).click();
await p.waitForTimeout(500);

const box = async () => p.evaluate(() => { const r = document.getElementById('box').getBoundingClientRect(); return { x0: r.left, y0: r.top, w: r.width, h: r.height }; });
const B = await box();
console.log('screenBox', B);

const medidas = {};
async function tela(nome, { clip, raiz = '#box' } = {}) {
  if (!quer(nome)) return;
  await p.waitForTimeout(450);
  const g = await box();
  const c = clip ? { x: g.x0 + clip.x, y: g.y0 + clip.y, width: clip.w, height: clip.h } : { x: g.x0, y: g.y0, width: g.w, height: g.h };
  await p.screenshot({ path: join(OUT, nome + '.png'), clip: c });
  medidas[nome] = await p.evaluate(`(${inventario.toString()})(${JSON.stringify({ raiz, x0: c.x, y0: c.y, w: c.width, h: c.height })})`);
  console.log('ok', nome, medidas[nome].length);
}
const nav = (t) => p.locator('#tabbar .tab', { hasText: t }).click();
const chip = (t) => p.locator('#scroller .chip', { hasText: new RegExp('^' + t + '$') }).first().click();
const rolar = (y) => p.evaluate((y) => { document.getElementById('scroller').scrollTop = y; }, y);
const folhaVisivel = async (on) => p.evaluate((on) => { document.getElementById('esconde-folha').textContent = on ? '' : '#sheet,#scrim{display:none!important}'; }, on);

// Tokens
const tokens = await p.evaluate(() => {
  const ler = (el, nomes) => { const cs = getComputedStyle(el); return Object.fromEntries(nomes.map((n) => [n, cs.getPropertyValue(n).trim()])); };
  const css = [...document.styleSheets].flatMap((s) => { try { return [...s.cssRules]; } catch { return []; } });
  const vars = new Set();
  for (const r of css) { const t = r.cssText; for (const m of t.matchAll(/(--[a-z0-9-]+)\s*:/gi)) vars.add(m[1]); }
  const phone = document.getElementById('phone'), sb = document.getElementById('box');
  return { root: ler(document.documentElement, [...vars].filter((v) => !v.startsWith('--p-'))), phone: ler(phone, [...vars].filter((v) => v.startsWith('--p-'))), screenBox: { ff: getComputedStyle(sb).fontFamily, fs: getComputedStyle(sb).fontSize, ls: getComputedStyle(sb).letterSpacing, lh: getComputedStyle(sb).lineHeight, bg: getComputedStyle(sb).backgroundColor, ...ler(sb, ['--p-title-weight', '--p-title-track', '--p-title-style', '--p-title-case']) } };
});
writeFileSync(join(OUT, 'tokens.json'), JSON.stringify(tokens, null, 1));

// Início
if (quer('inicio-para-voce', 'casca-topo', 'casca-nav', 'inicio-para-voce-2', 'inicio-empire-tv', 'inicio-turnes', 'inicio-premiacoes')) {
await nav('Início'); await rolar(0);
await tela('inicio-para-voce');
await tela('casca-topo', { clip: { x: 0, y: 0, w: B.w, h: 72 } });
await tela('casca-nav', { clip: { x: 0, y: B.h - 150, w: B.w, h: 150 } });
await rolar(700); await tela('inicio-para-voce-2'); await rolar(0);
await chip('Empire TV'); await tela('inicio-empire-tv');
await chip('Turnês'); await tela('inicio-turnes');
await chip('Premiações'); await tela('inicio-premiacoes');
await chip('Para você');
}

// Folhas visíveis daqui em diante (Criar, ⋯, Compartilhar); fecha a de boas-vindas.
await folhaVisivel(true);
if (await p.locator('#scrim.in').count()) { await p.locator('#scrim').click({ position: { x: 20, y: 100 } }); await p.waitForTimeout(500); }
console.log('scrim depois', await p.locator('#scrim.in').count());

// Criar
if (quer('criar', 'criar-mais')) {
await p.locator('#openCreate').click(); await p.waitForTimeout(500);
await tela('criar');
await p.locator('[data-create-mais]').click(); await p.waitForTimeout(400);
await tela('criar-mais');
await p.locator('#sheet [data-close-sheet]').first().click(); await p.waitForTimeout(400);
}
// Subfolhas do Criar (Novo álbum, Pre-save)
if (quer('criar-album', 'criar-presave')) {
await p.locator('#openCreate').click(); await p.waitForTimeout(500);
await p.locator('#sheet [data-create-sub="album"]').click(); await p.waitForTimeout(400);
await tela('criar-album');
await p.locator('#sheet [data-create-back]').click(); await p.waitForTimeout(400);
await p.locator('#sheet [data-create-sub="presave"]').click(); await p.waitForTimeout(400);
await tela('criar-presave');
await p.locator('#sheet [data-close-sheet]').first().click(); await p.waitForTimeout(400);
}

// Meu Império
if (quer('meu-imperio', 'meu-imperio-atalhos')) {
await p.locator('#openMe').click(); await p.waitForTimeout(600);
await tela('meu-imperio');
await p.evaluate(() => { const s = [...document.querySelectorAll('.stackPage .stackBody')].pop(); const h = [...s.querySelectorAll('.h2 h3')].find((e) => e.textContent.trim() === 'Economia'); s.scrollTop = h.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop - 80; });
await tela('meu-imperio-atalhos');
await p.locator('.stackPage [data-back]').last().click(); await p.waitForTimeout(500);
}

// Notificações (o sino abre a página)
if (quer('notificacoes')) {
await p.locator('#openNotif').click(); await p.waitForTimeout(600);
await tela('notificacoes');
await p.locator('.stackPage [data-back]').last().click(); await p.waitForTimeout(500);
}

// Charts
if (quer('charts-ao-vivo', 'charts-global-100', 'charts-paradas', 'charts-spotify-global', 'charts-albuns', 'charts-spotify-pais', 'charts-spotify-mes', 'charts-menu', 'charts-compartilhar', 'charts-compartilhar-stories')) {
await nav('Charts'); await rolar(0);
await tela('charts-ao-vivo');
for (const [t, n] of [['Global 100', 'charts-global-100'], ['Paradas', 'charts-paradas'], ['Spotify', 'charts-spotify-global'], ['Álbuns', 'charts-albuns']]) {
  await chip(t); await rolar(0); await tela(n);
}
await chip('Spotify');
await p.locator('#scroller .chip[data-set="chartView"][data-val="pais"]').click(); await tela('charts-spotify-pais');
await p.locator('#scroller .chip[data-set="chartView"][data-val="mes"]').click(); await tela('charts-spotify-mes');
await p.locator('#scroller .chip[data-set="chartView"][data-val="global"]').click();
await rolar(0);
// ⋯ da 1ª linha
await p.locator('#scroller .row [data-actions]').first().click(); await p.waitForTimeout(500);
await tela('charts-menu');
await p.locator('#sheet [data-share-open]').click(); await p.waitForTimeout(500);
await tela('charts-compartilhar');
await p.locator('#sheet [data-share-fmt="story"]').click(); await p.waitForTimeout(500);
await tela('charts-compartilhar-stories');
}

writeFileSync(join(OUT, 'medidas.json'), JSON.stringify(medidas));
await b.close();
console.log('FIM');
