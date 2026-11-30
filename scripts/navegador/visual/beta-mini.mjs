// Captura e mede o mini player do Beta tocando (370 × 780, igual a beta.mjs):
// abre Charts › Spotify, aperta Tocar e fotografa a casca de baixo.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { inventario } = require('./medir.cjs');

const AQUI = dirname(fileURLToPath(import.meta.url));
// Saída de rascunho (PNG em cores cheias + medidas.json). comparar.mjs passa OUT
// e TELAS (lista separada por vírgula; sem TELAS = todas).
const OUT = join(process.env.OUT || join(tmpdir(), 'empire-visual'), 'beta'); mkdirSync(OUT, { recursive: true });
const QUER = process.env.TELAS ? new Set(process.env.TELAS.split(',').filter(Boolean)) : null;
const quer = (...nomes) => !QUER || nomes.some((n) => QUER.has(n));
const BASE = process.env.BASE || 'http://localhost:8799';
const W = Number(process.env.W || 370), H = Number(process.env.H || 780);
const FX = JSON.parse(readFileSync(join(AQUI, '..', 'fixtures', 'charts-beta.json'), 'utf8'));
const CAPA_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c3aed"/><stop offset="1" stop-color="#f43f5e"/></linearGradient></defs><rect width="600" height="600" fill="url(#g)"/><circle cx="300" cy="300" r="140" fill="#0008"/></svg>';
const BETA = { modo: 'todos', podeVer: true, podeVoltar: true, versao: 'beta', boasVindasVistas: true };
const brt = new Date(Date.now() - 3 * 3600e3);
const dd = (n) => String(n).padStart(2, '0');
const hojeBr = `${dd(brt.getUTCDate())}/${dd(brt.getUTCMonth() + 1)}/${brt.getUTCFullYear()}`;
const horaBr = `${dd(brt.getUTCHours())}:${dd(brt.getUTCMinutes())}`;
const TV = [{ id: 'p1', titulo: 'Red Carpet do VMA', data: hojeBr, horario: horaBr, ao_vivo: true, finalizado: false, espectadores: 1200 }, { id: 'p2', titulo: 'VMA 2026 · Cerimônia', data: hojeBr, horario: '23:30', ao_vivo: false, finalizado: false }];

const b = await chromium.launch();
async function novaPagina() {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await ctx.addInitScript((est) => {
    try {
      const id = 'jogador-teste';
      localStorage.setItem('empire_login_user', JSON.stringify({ id, usuario: 'Revisor', tipoPerfil: 'Jogador' }));
      localStorage.setItem('empire_session_token', JSON.stringify('x'));
      if (localStorage.getItem('empireBetaEstado:' + id) === null) localStorage.setItem('empireBetaEstado:' + id, JSON.stringify(est));
    } catch {}
  }, BETA);
  await ctx.route('**/*', async (r) => {
    const req = r.request(); const u = new URL(req.url());
    if (u.hostname !== 'localhost') return r.abort();
    const json = (o, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    if (u.pathname === '/api/beta/estado') return json({ ok: true, ...BETA });
    if (u.pathname === '/api/media/image') return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: CAPA_SVG });
    if (u.pathname === '/api/tv/programas') return json({ success: true, data: TV });
    // 3 não lidas: o sino mostra a bolinha do protótipo com o número.
    if (u.pathname === '/api/notificacoes') return json({ success: true, data: { items: [], unreadCount: 3 } });
    if (u.pathname === '/api/market/banners/ativos') return json({ success: true, data: [{ id: 'b1', artista: 'Nova Valente', titulo: 'Vidro Quebrado', imagemUrl: '', topicoId: '1', tab: 'musicas' }] });
    if (u.pathname === '/api/presave/banners-ativos') return json({ success: true, data: [{ id: 'ps1', artista: 'Lumi Ray', albumTituloFull: 'Prisma', capaUrl: '', modo: 'contagem', dataLancamento: '2026-12-20', status: 'ativa', albumTopicId: '2', acumuladoAtual: 2380 }] });
    if (u.pathname === '/api/charts') {
      const a = u.searchParams.get('action');
      if (a === 'getFilters') return json(FX.filtros);
      if (a === 'getChart') return json(FX.chart);
      if (a === 'getMonthlyYears') return json(['2026', '2025']);
      if (a === 'getMonthlyDates') return json(['Novembro', 'Outubro']);
      if (a === 'getArtists') return json(['Nova Valente', 'Lumi Ray']);
      if (a === 'getRealTime') return json({ spotify: FX.chart.slice(0, 5), apple: [], youtube: [] });
      return json({});
    }
    if (u.pathname === '/api/empire-play/playlists') return json(u.searchParams.get('id') ? FX.playlist : FX.playlists);
    if (u.pathname === '/api/empire-play/tocaveis' && req.method() === 'POST') {
      const n = JSON.parse(req.postData() || '{}').titulos?.length || 0;
      return json({ faixas: Array.from({ length: n }, (_, i) => FX.tocaveis.faixas[i] ?? { tocavel: false, musica: null }) });
    }
    if (u.pathname === '/api/gestao/upload' && req.method() === 'POST') return json({ success: true, data: { fileUrl: '/api/media/image?id=cartao-teste' } });
    if (u.pathname === '/api/playlists' || u.pathname === '/api/salvos' || u.pathname === '/api/social/perfis') return json([]);
    if (u.pathname.startsWith('/api/')) return json({});
    return r.continue();
  });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('PAGEERR', e.message));
  return p;
}
const medidas = {};
async function tela(p, nome, { clip } = {}) {
  if (!quer(nome)) return;
  await p.waitForTimeout(500);
  const c = clip ? { x: clip.x, y: clip.y, width: clip.w, height: clip.h } : { x: 0, y: 0, width: W, height: H };
  await p.screenshot({ path: join(OUT, nome + '.png'), clip: c });
  medidas[nome] = await p.evaluate(`(${inventario.toString()})(${JSON.stringify({ raiz: null, x0: c.x, y0: c.y, w: c.width, h: c.height })})`);
  console.log('ok', nome, medidas[nome].length);
}
async function ir(p, rota) { await p.goto(BASE + rota); await p.waitForTimeout(1800); }
const rolar = (p, y) => p.evaluate((y) => { document.getElementById('app-scroll').scrollTop = y; }, y);
const espera = (p, ms = 700) => p.waitForTimeout(ms);

const p = await novaPagina();
await ir(p, '/charts?tab=spotify'); await espera(p, 1500);
await p.waitForFunction(() => { const b = [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === 'Tocar'); return b && !b.disabled; }, null, { timeout: 8000 }).catch(() => {});
await p.getByRole('button', { name: 'Tocar', exact: true }).click(); await espera(p, 2500);
await tela(p, 'mini-player');
await tela(p, 'casca-nav-tocando', { clip: { x: 0, y: H - 200, w: W, h: 200 } });
await tela(p, 'casca-mini-player', { clip: { x: 0, y: H - 150, w: W, h: 150 } });
writeFileSync(join(OUT, 'medidas-mini.json'), JSON.stringify(medidas));
await b.close();
console.log('FIM');
