// Captura e mede o Beta (mesma largura do celular do protótipo), reaproveitando
// o mecanismo de scripts/navegador/beta-casca.mjs e beta-charts.mjs.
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
const TURNES = JSON.parse(readFileSync(join(AQUI, '..', 'fixtures', 'turnes-beta.json'), 'utf8'));
const CAPA_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c3aed"/><stop offset="1" stop-color="#f43f5e"/></linearGradient></defs><rect width="600" height="600" fill="url(#g)"/><circle cx="300" cy="300" r="140" fill="#0008"/></svg>';
const BETA = { modo: 'todos', podeVer: true, podeVoltar: true, versao: 'beta', boasVindasVistas: true };
const brt = new Date(Date.now() - 3 * 3600e3);
const dd = (n) => String(n).padStart(2, '0');
const hojeBr = `${dd(brt.getUTCDate())}/${dd(brt.getUTCMonth() + 1)}/${brt.getUTCFullYear()}`;
const horaBr = `${dd(brt.getUTCHours())}:${dd(brt.getUTCMinutes())}`;
const TV = [{ id: 'p1', titulo: 'Red Carpet do VMA', data: hojeBr, horario: horaBr, ao_vivo: true, finalizado: false, espectadores: 1200 }, { id: 'p2', titulo: 'VMA 2026 · Cerimônia', data: hojeBr, horario: '23:30', ao_vivo: false, finalizado: false }];

// Notificações de exemplo (como as do protótipo; o conteúdo não importa).
const NOTIFICACOES = [
  { id: 'n1', autorNome: 'Bia Kalli', tipoMedia: 'musica', tituloMedia: 'Ruído Branco', topicId: '1', comentario: '', data: '30/11 · 5 min', lida: false, evento: 'comentario_forum' },
  { id: 'n2', autorNome: 'Oruã', tipoMedia: '', tituloMedia: '', topicId: '2', comentario: '', data: '30/11 · 20 min', lida: false, evento: 'curtida_social' },
  { id: 'n3', autorNome: 'Lia', tipoMedia: '', tituloMedia: '', topicId: '3', comentario: '', data: '30/11 · 1 h', lida: true, evento: 'comentario_social' },
  { id: 'n4', autorNome: 'Kai', tipoMedia: 'album', tituloMedia: 'Prisma', topicId: '4', comentario: '', data: '30/11 · 3 h', lida: true, evento: 'comentario_forum' },
];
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
    if (u.pathname === '/api/notificacoes') return json({ success: true, data: { items: NOTIFICACOES, unreadCount: 3 } });
    // Meu Império: nível e artistas de exemplo (como no protótipo).
    if (u.pathname === '/api/user/nivel') return json({ success: true, data: { prestigioAtual: 1240, nivelAtual: { nivel: 7, fase: 'Fase 2', nome: 'Estrela em ascensão', badge: '', prestigio: 1000 }, proximoNivel: { nivel: 8, fase: 'Fase 2', nome: 'Estrela', badge: '', prestigio: 2000 }, progresso: 0.62 } });
    if (u.pathname === '/api/artistas/meus-nomes') return json({ success: true, data: ['Nova Valente', 'Íris Sol'] });
    if (u.pathname === '/api/market/banners/ativos') return json({ success: true, data: [{ id: 'b1', artista: 'Nova Valente', titulo: 'Vidro Quebrado', imagemUrl: '/api/media/image?id=banner1', topicoId: '1', tab: 'musicas' }] });
    if (u.pathname === '/api/presave/banners-ativos') return json({ success: true, data: [{ id: 'ps1', artista: 'Lumi Ray', albumTituloFull: 'Prisma', capaUrl: '/api/media/image?id=banner2', modo: 'contagem', dataLancamento: '2026-12-20', status: 'ativa', albumTopicId: '2', acumuladoAtual: 2380 }] });
    // Início › Para você: lançamentos, #1 por plataforma, atividade, Social e Imprensa de exemplo.
    if (u.pathname === '/api/empire-play/lancamentos-recentes') return json({ success: true, data: [['Ruído Branco', 'Dante Cruz'], ['Neon Catedral', 'Nova Valente'], ['Maré Alta', 'Íris Sol'], ['Prisma', 'Lumi Ray']].map(([titulo, artista], i) => ({ id: 'l' + i, titulo, artista, coverUrl: '/api/media/image?id=l' + i, dataIso: '2026-11-28', tipo: 'album' })) });
    if (u.pathname === '/api/forum/atividade-recente') return json({ success: true, data: [{ jogador: 'Bia Kalli', titulo: 'Ruído Branco', tipo: 'musica' }, { jogador: 'Oruã', titulo: 'Prisma', tipo: 'album' }] });
    if (u.pathname === '/api/social/posts') return json([['Nova Valente', 'novavalente'], ['Kai Moreau', 'kaimoreau'], ['Íris Sol', 'irissol']].map(([autor, handle], i) => ({ id: 's' + i, tipo: 'Instagram', autor, handle, texto: 'Bastidores', media_url: '/api/media/image?id=s' + i, data: `2026-11-2${8 - i}T12:00:00Z` })));
    if (u.pathname === '/api/social/news') return json([]);
    if (u.pathname === '/api/acervo/revistas') return json([{ id: 'r1', titulo: 'Rolling Empire · Nov', artista: 'Nova Valente', capa: '/api/media/image?id=r1', data: '2026-11-20' }]);
    if (u.pathname === '/api/acervo/entrevistas') return json([{ id: 'e1', titulo: 'Entrevista: Íris Sol', artista: 'Íris Sol', capa: '/api/media/image?id=e1', data: '2026-11-18' }]);
    if (u.pathname === '/api/charts') {
      const a = u.searchParams.get('action');
      if (a === 'getBannerN1s') return json(Object.fromEntries(['hot100', 'spotify', 'apple', 'youtube', 'bb200', 'sales'].map((k) => [k, { tit: 'Vidro Quebrado', art: 'Nova Valente', capa: '/api/media/image?id=n1' }])));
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
    // Início › Turnês: minhas, públicas, missões e notícias de exemplo.
    if (u.pathname === '/api/turnes') return json({ success: true, data: u.searchParams.get('telegramId') ? TURNES.minhas : TURNES.publicas });
    if (u.pathname === '/api/turnes/missoes') return json({ success: true, data: TURNES.missoes });
    if (u.pathname === '/api/turnes/feed') return json({ success: true, data: TURNES.feed });
    if (u.pathname === '/api/awards') return json({ success: true, data: ['MTV VMA', 'Empire Music Awards', 'Grammy', 'Brit Awards', 'Billboard Music Awards', 'AMA'].map((nome, i) => ({ nome, foto: '/api/media/image?id=aw' + i })) });
    if (u.pathname === '/api/premiacoes/indicar/awards') return json({ success: true, data: [{ id: 'a1', premiacao: 'VMA 2026', abertura: '', encerramento: '30/11', inicioElegibilidade: '', terminoElegibilidade: '', tipoMaterial: '', capaUrl: '', status: 'aberto' }] });
    if (u.pathname === '/api/premiacoes/indicar/minhas') return json({ success: true, data: [{ linha: 2, categoria: 'Música', titulo: 'Vidro Quebrado', artista: 'Nova Valente' }, { linha: 3, categoria: 'Álbum', titulo: 'Prisma', artista: 'Lumi Ray' }] });
    if (u.pathname === '/api/premiacoes/votacao/awards') return json({ success: true, data: [{ id: 'v1', premiacao: 'Empire Music Awards', abertura: '', encerramento: '28/11', capaUrl: '', status: 'aberto' }] });
    if (u.pathname === '/api/festivais/inscricao') return json({ success: true, data: { status: 'aberto', deadlineLabel: '05/12', artistas: [], generos: [], inscricoes: [] } });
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
if (quer('inicio-para-voce', 'casca-topo', 'casca-nav', 'inicio-para-voce-2')) {
await ir(p, '/'); await espera(p, 1500);
await tela(p, 'inicio-para-voce');
await tela(p, 'casca-topo', { clip: { x: 0, y: 0, w: W, h: 72 } });
await tela(p, 'casca-nav', { clip: { x: 0, y: H - 150, w: W, h: 150 } });
await rolar(p, 700); await tela(p, 'inicio-para-voce-2'); await rolar(p, 0);
}
if (quer('inicio-empire-tv')) { await ir(p, '/tv'); await espera(p, 1500); await tela(p, 'inicio-empire-tv'); }
if (quer('inicio-turnes')) { await ir(p, '/tours'); await tela(p, 'inicio-turnes'); }
if (quer('inicio-premiacoes')) { await ir(p, '/awards'); await tela(p, 'inicio-premiacoes'); }

if (quer('criar', 'criar-mais')) {
await ir(p, '/');
await p.locator('header button[aria-label="Criar"]').click(); await espera(p, 600);
await tela(p, 'criar');
await p.locator('[role=dialog]').getByRole('button', { name: /Mais opções/ }).click(); await espera(p, 400);
await tela(p, 'criar-mais');
await p.goBack(); await espera(p);
}
if (quer('criar-album', 'criar-presave')) {
await ir(p, '/');
await p.locator('header button[aria-label="Criar"]').click(); await espera(p, 600);
await p.locator('[role=dialog]').getByRole('button', { name: 'Novo álbum' }).click(); await espera(p, 400);
await tela(p, 'criar-album');
await p.locator('[role=dialog]').getByRole('button', { name: '‹ Criar' }).click(); await espera(p, 400);
await p.locator('[role=dialog]').getByRole('button', { name: 'Pre-save', exact: true }).click(); await espera(p, 400);
await tela(p, 'criar-presave');
await p.goBack(); await espera(p); await p.goBack(); await espera(p);
}

if (quer('meu-imperio', 'meu-imperio-atalhos')) {
await ir(p, '/'); await p.locator('header a[aria-label="Meu Império"]').click(); await espera(p, 1500);
await tela(p, 'meu-imperio');
// Como no protótipo: rola até o título "Economia" ficar a 80 px do alto da página.
await p.evaluate(() => { const s = document.getElementById('meu-imperio-corpo'); const h = [...s.querySelectorAll('h2')].find((e) => e.textContent.trim() === 'Economia'); s.scrollTop = h.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop - 80; });
await tela(p, 'meu-imperio-atalhos');
}

if (quer('notificacoes')) {
await ir(p, '/'); await espera(p, 800);
await p.locator('header button[aria-label$="notificações não lidas"], header button[aria-label="Notificações"]').first().click(); await espera(p, 1000);
await tela(p, 'notificacoes');
await p.goBack(); await espera(p);
}

const ABAS = '.fixed.inset-0 .h-12.overflow-x-auto';
if (quer('charts-ao-vivo')) { await ir(p, '/charts'); await espera(p, 1200); await tela(p, 'charts-ao-vivo'); }
for (const [t, n] of [['hot100', 'charts-global-100'], ['paradas', 'charts-paradas'], ['spotify', 'charts-spotify-global'], ['albums', 'charts-albuns']]) {
  if (quer(n)) { await ir(p, '/charts?tab=' + t); await espera(p, 1500); await tela(p, n); }
}
if (quer('charts-spotify-pais', 'charts-spotify-mes', 'charts-menu', 'charts-compartilhar', 'charts-compartilhar-stories')) {
await ir(p, '/charts?tab=spotify'); await espera(p, 1500);
await p.locator('[data-scroll-item="country"] button').click(); await espera(p, 1500); await tela(p, 'charts-spotify-pais');
await p.locator('[data-scroll-item="monthly"] button').click(); await espera(p, 1500);
await p.getByRole('button', { name: '2026', exact: true }).click().catch((e) => console.log('sem 2026')); await espera(p, 800);
await p.getByRole('button', { name: 'Novembro', exact: true }).click().catch((e) => console.log('sem Novembro')); await espera(p, 800);
await tela(p, 'charts-spotify-mes');
await p.locator('[data-scroll-item="global"] button').click(); await espera(p, 1500);
await p.waitForFunction(() => { const b = [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === 'Tocar'); return b && !b.disabled; }, null, { timeout: 8000 }).catch(() => {});
await p.getByRole('button', { name: 'Mais opções', exact: true }).first().click(); await espera(p);
await tela(p, 'charts-menu');
await p.locator('[role=dialog]').getByRole('button', { name: 'Compartilhar' }).click(); await espera(p, 1500);
await p.waitForFunction(() => { const i = document.querySelector('img[alt="Prévia do cartão"]'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 10000 }).catch(() => {});
await tela(p, 'charts-compartilhar');
await p.locator('[role=dialog][aria-label="Compartilhar"]').getByRole('button', { name: 'Stories (9:16)' }).click(); await espera(p, 1500);
await tela(p, 'charts-compartilhar-stories');
}

// Tokens do Beta (computados no <html> com data-versao=beta)
const tokens = await p.evaluate(() => {
  const nomes = ['--background', '--foreground', '--card', '--muted', '--muted-foreground', '--primary', '--primary-foreground', '--secondary', '--accent', '--border', '--input', '--ring', '--destructive', '--radius', '--superficie-1', '--superficie-2', '--texto-secundario', '--linha', '--destaque', '--ao-vivo', '--alta', '--queda', '--ouro', '--casca-topo', '--casca-topo-barra', '--casca-esquerda', '--casca-baixo'];
  const el = document.querySelector('.dark') || document.documentElement;
  const cs = getComputedStyle(el);
  const cor = (v) => { const d = document.createElement('div'); d.style.color = v; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; };
  const o = {};
  for (const n of nomes) { const v = cs.getPropertyValue(n).trim() || getComputedStyle(document.documentElement).getPropertyValue(n).trim(); o[n] = { v, rgb: v && !/px|rem|calc|^\d/.test(v) ? cor(`var(${n})`) : '' }; }
  const body = getComputedStyle(document.body);
  return { versao: document.documentElement.dataset.versao, darkEm: el.tagName + '.' + el.className.slice(0, 30), vars: o, body: { ff: body.fontFamily, fs: body.fontSize, bg: body.backgroundColor, cor: body.color, ls: body.letterSpacing } };
});
writeFileSync(join(OUT, 'tokens.json'), JSON.stringify(tokens, null, 1));
writeFileSync(join(OUT, 'medidas.json'), JSON.stringify(medidas));
await b.close();
console.log('FIM');
