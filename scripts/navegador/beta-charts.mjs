// Conferência no navegador dos Charts do Beta (fase 2): Ao vivo com o painel
// de playlists, lista com cabeçalho e Tocar, menu ⋯ e as camadas que ele abre
// (Adicionar à playlist, Compartilhar com prévia do cartão, Postar), voltar
// fechando só a camada de cima, fileiras sem texto cortado, aba na URL (voltar
// do Fórum cai no mesmo chart), Por país → Global 100 sem tela em branco e a
// versão anterior intocada. Mesmo mecanismo de beta-casca.mjs (login guardado + estado do Beta
// no cache do aparelho + /api/ interceptado).
//
// Uso:
//   1. bun run build
//   2. bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//   3. node scripts/navegador/beta-charts.mjs
//      (opcional: BASE=http://localhost:8799  FOTOS=pasta-para-screenshots)
//
// As respostas de /api/charts, /api/empire-play/playlists e
// /api/empire-play/tocaveis vêm de fixtures/charts-beta.json (respostas reais
// de leitura, cortadas; a linha 3 do Spotify está sem áudio de propósito).
// Capas (/api/media/image) recebem um SVG local. O resto de /api/ responde {}
// e qualquer host fora do localhost é bloqueado. Termina com "OK" (código 0)
// ou "FALHOU" (código 1).

import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

async function carregarPlaywright() {
  try { return await import('playwright'); }
  catch { const g = execSync('npm root -g').toString().trim(); return createRequire(join(g, 'noop.js'))('playwright'); }
}
const { chromium } = await carregarPlaywright();
const BASE = process.env.BASE || 'http://localhost:8799';
const FOTOS = process.env.FOTOS || '';
const FX = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'charts-beta.json'), 'utf8'));
const results = [];
const rec = (name, ok, ev) => { results.push({ name, ok: !!ok }); console.log(ok ? 'PASS' : 'FAIL', name, ev === undefined ? '' : JSON.stringify(ev)); };
const b = await chromium.launch();

const ANTERIOR = { modo: 'todos', podeVer: true, podeVoltar: true, versao: 'anterior', boasVindasVistas: true };
const BETA = { ...ANTERIOR, versao: 'beta' };
const CAPA_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c3aed"/><stop offset="1" stop-color="#f43f5e"/></linearGradient></defs><rect width="600" height="600" fill="url(#g)"/><circle cx="300" cy="300" r="140" fill="#0008"/></svg>';

const envios = [];
async function novaPagina(width, estado, escala = 1) {
  const ctx = await b.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: escala });
  await ctx.addInitScript((est) => {
    try {
      const id = 'jogador-teste';
      localStorage.setItem('empire_login_user', JSON.stringify({ id, usuario: 'Jogador', tipoPerfil: 'Jogador' }));
      localStorage.setItem('empire_session_token', JSON.stringify('x'));
      if (localStorage.getItem('empireBetaEstado:' + id) === null) localStorage.setItem('empireBetaEstado:' + id, JSON.stringify(est));
    } catch {}
  }, estado);
  const p = await ctx.newPage();
  await ctx.route('**/*', async (r) => {
    const req = r.request(); const u = new URL(req.url());
    if (u.hostname !== 'localhost') return r.abort();
    const json = (o, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    if (u.pathname === '/api/beta/estado') return json({ ok: true, ...estado });
    if (u.pathname === '/api/media/image') return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: CAPA_SVG });
    if (u.pathname === '/api/charts') {
      const a = u.searchParams.get('action');
      if (a === 'getFilters') return json(FX.filtros);
      if (a === 'getChart') return json(FX.chart);
      // Ao vivo da versão anterior: as mesmas linhas servem de amostra.
      if (a === 'getRealTime') return json({ spotify: FX.chart.slice(0, 5), apple: [], youtube: [] });
      return json({});
    }
    if (u.pathname === '/api/empire-play/playlists') return json(u.searchParams.get('id') ? FX.playlist : FX.playlists);
    if (u.pathname === '/api/empire-play/tocaveis' && req.method() === 'POST') {
      const n = JSON.parse(req.postData() || '{}').titulos?.length || 0;
      return json({ faixas: Array.from({ length: n }, (_, i) => FX.tocaveis.faixas[i] ?? { tocavel: false, musica: null }) });
    }
    // O composer sobe o cartão assim que abre (imagemInicial): finge o envio.
    if (u.pathname === '/api/gestao/upload' && req.method() === 'POST') { envios.push(req.postDataBuffer()?.length || 0); return json({ success: true, data: { fileUrl: '/api/media/image?id=cartao-teste' } }); }
    if (u.pathname === '/api/playlists' || u.pathname === '/api/salvos' || u.pathname === '/api/social/perfis') return json([]);
    if (u.pathname.startsWith('/api/')) return json({});
    return r.continue();
  });
  p.on('pageerror', (e) => console.log('PAGEERR', e.message));
  return p;
}
const foto = (p, nome) => FOTOS ? p.screenshot({ path: join(FOTOS, nome) }) : null;
async function ir(p, rota) { await p.goto(BASE + rota); await p.waitForTimeout(1500); }
const espera = (p, ms = 700) => p.waitForTimeout(ms);
const estado = (p) => p.evaluate(() => ({ url: location.pathname + location.search, dialogos: document.querySelectorAll('[role=dialog]').length }));

// Folhas de texto (sem filhos) de botões/abas dentro de `sel` que não cabem no próprio botão.
const cortados = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].flatMap((root) =>
  [...root.querySelectorAll('button, span, a')].filter((e) => e.children.length === 0 && e.textContent.trim() && e.getBoundingClientRect().width > 0 && e.scrollWidth > e.clientWidth + 0.5)
    .map((e) => `${e.textContent.trim()}:${e.scrollWidth}>${e.clientWidth}`)), sel);
const reticencias = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].flatMap((root) =>
  [...root.querySelectorAll('button, span')].filter((e) => getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 0.5).map((e) => e.textContent.trim())), sel);
const ABAS = '.fixed.inset-0 .h-12.overflow-x-auto';
const FILEIRAS = '[data-scroll-item]';

// A camada (raiz `fixed inset-0` que contém `marca`) é a de cima no topo, na
// barra de baixo e no último botão dela?
async function porCima(p, marca) {
  return p.evaluate((m) => {
    const todos = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && e.textContent.trim() === m && e.getBoundingClientRect().width > 0);
    const alvo = todos[todos.length - 1];
    if (!alvo) return { erro: 'sem ' + m };
    let raiz = alvo; while (raiz && !(raiz.classList && raiz.classList.contains('fixed') && raiz.classList.contains('inset-0'))) raiz = raiz.parentElement;
    if (!raiz) return { erro: 'sem raiz' };
    const botoes = [...raiz.querySelectorAll('button, a')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom <= innerHeight; });
    const ultimo = botoes.sort((a, c) => c.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom)[0];
    const pontos = { topo: [innerWidth / 2, 28] };
    const nav = document.querySelector('nav[aria-label="Navegação principal"]');
    if (nav) { const r = nav.getBoundingClientRect(); pontos.nav = [r.left + r.width / 2, r.top + r.height / 2]; }
    if (ultimo) { const r = ultimo.getBoundingClientRect(); pontos.botao = [r.left + r.width / 2, r.top + r.height / 2]; }
    const fora = Object.entries(pontos).filter(([, [x, y]]) => !raiz.contains(document.elementFromPoint(x, y))).map(([k, [x, y]]) => { const e = document.elementFromPoint(x, y); return `${k}:${e && (e.tagName + '.' + String(e.className).slice(0, 40) + ' "' + (e.closest('li') || e).textContent.trim().slice(0, 60) + '"')}`; });
    return { fora, pontos: Object.keys(pontos) };
  }, marca);
}
const okPorCima = (r) => r && !r.erro && r.fora.length === 0 && r.pontos.includes('botao');

// `exact`: a linha inteira também é role=button e o nome dela contém "Mais opções".
async function abrirMenu(p, i = 0) {
  await p.getByRole('button', { name: 'Mais opções', exact: true }).nth(i).click(); await espera(p);
}
async function previa(p) {
  await p.waitForFunction(() => { const i = document.querySelector('img[alt="Prévia do cartão"]'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 10000 }).catch(() => {});
  return p.evaluate(() => { const i = document.querySelector('img[alt="Prévia do cartão"]'); return i && { blob: i.src.startsWith('blob:'), w: i.naturalWidth, h: i.naturalHeight }; });
}

for (const w of [360, 1280]) {
  const p = await novaPagina(w, BETA, w === 360 ? 2 : 1);

  // --- Ao vivo: painel de playlists; playlist abre por cima e voltar fecha só ela
  await ir(p, '/');
  await ir(p, '/charts');
  const painel = await p.getByText('Top 100 Spotify Global').first().isVisible().catch(() => false);
  rec(`${w}px /charts abre em Ao vivo com o painel de playlists`, painel && (await p.getByText('Por país', { exact: true }).count()) === 0);
  rec(`${w}px nenhuma aba dos Charts cortada`, (await cortados(p, ABAS)).length === 0, await cortados(p, ABAS));
  rec(`${w}px sem rolagem horizontal (Ao vivo)`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (w === 360) await foto(p, 'charts-beta-ao-vivo.png');
  const antes = await estado(p);
  await p.getByText('Top 100 Spotify Global').first().click(); await espera(p, 1500);
  const aberta = await p.getByText('Theatrical').first().isVisible().catch(() => false);
  rec(`${w}px Ao vivo: playlist abre por cima`, aberta);
  await p.goBack(); await espera(p, 1000);
  const depois = await estado(p);
  rec(`${w}px Ao vivo: voltar fecha só a playlist`, !(await p.getByText('Theatrical').first().isVisible().catch(() => false)) && depois.url === antes.url && await p.getByText('Top 100 Spotify Global').first().isVisible(), { antes, depois });

  // --- Aba na URL (Beta): trocar de aba grava ?tab= sem entrada nova no histórico
  const hist0 = await p.evaluate(() => history.length);
  await p.locator(ABAS).getByRole('button', { name: 'Spotify Global' }).click(); await espera(p, 1200);
  const aba = await p.evaluate(() => ({ url: location.pathname + location.search, hist: history.length }));
  rec(`${w}px trocar para Spotify grava a aba na URL (replace)`, aba.url === '/charts?tab=spotify' && aba.hist === hist0, { hist0, ...aba });

  // --- Spotify › Por país e depois Global 100: a lista aparece (não fica em branco)
  await p.locator(FILEIRAS).getByText('Por país', { exact: true }).click(); await espera(p, 1200);
  await p.locator(ABAS).getByRole('button', { name: 'Global 100' }).click(); await espera(p, 600);
  await p.waitForFunction(() => document.querySelectorAll('.space-y-1\\.5 > div').length > 0, null, { timeout: 8000 }).catch(() => {});
  const g100 = await p.evaluate(() => ({
    url: location.pathname + location.search,
    linhas: document.querySelectorAll('.space-y-1\\.5 > div').length,
  }));
  rec(`${w}px Spotify › Por país e depois Global 100 mostra a lista`, g100.linhas === FX.chart.length && g100.url === '/charts?tab=hot100', g100);

  // --- Abrir no Fórum e voltar cai no mesmo chart (aba na URL)
  await p.locator(ABAS).getByRole('button', { name: 'Spotify Global' }).click(); await espera(p, 600);
  await p.waitForFunction(() => { const b = [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === 'Tocar'); return b && !b.disabled; }, null, { timeout: 8000 }).catch(() => {});
  await abrirMenu(p);
  await p.locator('[role=dialog]').getByRole('button', { name: 'Abrir no Fórum' }).click(); await espera(p, 1500);
  const noForum = await p.evaluate(() => location.pathname);
  await p.goBack(); await espera(p, 1500);
  const deVolta = await p.evaluate(() => ({ url: location.pathname + location.search, h1: [...document.querySelectorAll('h1')].map((h) => h.textContent.trim()) }));
  rec(`${w}px Abrir no Fórum e voltar cai no Spotify (não no Ao vivo)`, noForum === '/empire-play/forum' && deVolta.url === '/charts?tab=spotify' && deVolta.h1.includes('Spotify Global'), { noForum, ...deVolta });

  // --- Spotify: cabeçalho, Tocar, linha sem áudio apagada
  await ir(p, '/');
  await ir(p, '/charts?tab=spotify');
  await p.waitForSelector('text=Atualiza toda quinta', { timeout: 8000 }).catch(() => {});
  await p.waitForFunction(() => { const b = [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === 'Tocar'); return b && !b.disabled; }, null, { timeout: 8000 }).catch(() => {});
  const cab = await p.evaluate(() => {
    const t = [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === 'Tocar');
    const a = [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === 'Aleatório');
    const linhas = [...document.querySelectorAll('.space-y-1\\.5 > div')];
    return { quinta: !!document.evaluate("//p[text()='Atualiza toda quinta']", document, null, 9, null).singleNodeValue, nome: [...document.querySelectorAll('h1')].some((h) => h.textContent.trim() === 'Spotify Global'), tocar: t && !t.disabled, aleatorio: a && !a.disabled, linhas: linhas.length, apagadas: linhas.map((l, i) => l.className.includes('opacity-45') && !l.getAttribute('role') ? i : -1).filter((i) => i >= 0) };
  });
  rec(`${w}px Spotify: cabeçalho com nome e "Atualiza toda quinta"`, cab.quinta && cab.nome, cab);
  rec(`${w}px Spotify: Tocar e Aleatório habilitados`, cab.tocar && cab.aleatorio, cab);
  rec(`${w}px Spotify: só a linha sem áudio (3ª) apagada`, cab.linhas === FX.chart.length && cab.apagadas.length === 1 && cab.apagadas[0] === 2, cab);
  const titulo0 = await p.evaluate(() => document.querySelector('.space-y-1\\.5 > div .min-w-0 > div')?.textContent.trim());
  rec(`${w}px Spotify: título da linha sem o artista repetido`, titulo0 === FX.chart[0].tit.replace(`${FX.chart[0].art} - `, ''), titulo0);
  // Nenhuma palavra do título quebrada no meio: cada palavra (ou parte entre hífens) fica numa linha só.
  const partidas = await p.evaluate(() => [...document.querySelectorAll('.space-y-1\\.5 > div .min-w-0 > div:first-child')].flatMap((el) => {
    const no = el.firstChild; if (!no || no.nodeType !== 3) return [];
    const txt = no.textContent; const out = []; const re = /[^\s-]+-?/g; let m; // hífen é ponto de quebra válido
    while ((m = re.exec(txt))) {
      const r = document.createRange(); r.setStart(no, m.index); r.setEnd(no, m.index + m[0].length);
      const linhas = new Set([...r.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top)));
      if (linhas.size > 1) out.push(m[0]);
    }
    return out;
  }));
  rec(`${w}px Spotify: nenhuma palavra do título quebrada no meio`, partidas.length === 0, partidas);
  const rotulos = await p.evaluate(() => ({ cabecalho: [...document.querySelectorAll('div')].filter((d) => d.children.length === 0 && /^SEMANA( · Total)?$/i.test(d.textContent.trim())).length, porLinha: [...document.querySelectorAll('.space-y-1\\.5 > div')].filter((l) => /SEMANA|TOTAL/.test(l.textContent)).length }));
  rec(`${w}px Spotify: rótulo do valor uma vez só, acima da lista`, rotulos.cabecalho === 1 && rotulos.porLinha === 0, rotulos);
  rec(`${w}px Spotify: nenhuma aba nem pílula cortada`, (await cortados(p, ABAS)).length === 0 && (await cortados(p, FILEIRAS)).length === 0 && (await reticencias(p, `${ABAS}, ${FILEIRAS}`)).length === 0, { abas: await cortados(p, ABAS), fileiras: await cortados(p, FILEIRAS) });
  rec(`${w}px sem rolagem horizontal (Spotify)`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (w === 360) await foto(p, 'charts-beta-spotify.png');

  // --- Menu ⋯ da 1ª linha: por cima, voltar fecha só ele
  const base = await estado(p);
  await abrirMenu(p);
  const menu = p.locator('[role=dialog]');
  const itens = await menu.locator('button').allInnerTexts();
  rec(`${w}px ⋯ mostra Adicionar à playlist, Abrir no Fórum e Compartilhar`, ['Adicionar à playlist', 'Abrir no Fórum', 'Compartilhar'].every((t) => itens.some((i) => i.trim() === t)), itens);
  rec(`${w}px ⋯ por cima do topo e da barra de baixo`, okPorCima(await porCima(p, 'Compartilhar')), await porCima(p, 'Compartilhar'));
  if (w === 360) await foto(p, 'charts-beta-menu.png');
  await p.goBack(); await espera(p);
  let e = await estado(p);
  rec(`${w}px voltar fecha só o ⋯`, e.dialogos === 0 && e.url === base.url, e);

  // ⋯ da linha sem áudio: sem "Adicionar à playlist"
  await abrirMenu(p, 2);
  const itensSemAudio = await p.locator('[role=dialog] button').allInnerTexts();
  rec(`${w}px ⋯ da linha sem áudio sem "Adicionar à playlist"`, !itensSemAudio.some((i) => i.trim() === 'Adicionar à playlist') && itensSemAudio.some((i) => i.trim() === 'Compartilhar'), itensSemAudio);
  await p.goBack(); await espera(p);

  // --- Adicionar à playlist
  await abrirMenu(p);
  await p.locator('[role=dialog]').getByRole('button', { name: 'Adicionar à playlist' }).click(); await espera(p, 1000);
  const titulo1 = FX.tocaveis.faixas[0].musica.title;
  rec(`${w}px Adicionar à playlist por cima do topo e da barra de baixo`, okPorCima(await porCima(p, 'Salvar em Suas Curtidas')), await porCima(p, 'Salvar em Suas Curtidas'));
  await p.goBack(); await espera(p, 1000);
  e = await estado(p);
  rec(`${w}px voltar fecha só Adicionar à playlist`, e.dialogos === 0 && e.url === base.url && (await p.getByText('Salvar em Suas Curtidas').count()) === 0, { e, titulo1 });

  // --- Compartilhar: prévia Feed/Stories, por cima, voltar fecha só a folha
  await abrirMenu(p);
  await p.locator('[role=dialog]').getByRole('button', { name: 'Compartilhar' }).click(); await espera(p, 1000);
  const folha = p.locator('[role=dialog][aria-label="Compartilhar"]');
  rec(`${w}px Compartilhar abre a folha (e só ela)`, (await folha.count()) === 1 && (await estado(p)).dialogos === 1);
  let pv = await previa(p);
  rec(`${w}px Compartilhar: prévia Feed (blob, 1080 de largura)`, pv && pv.blob && pv.w === 1080 && pv.h === 1350, pv);
  rec(`${w}px Compartilhar por cima do topo e da barra de baixo`, okPorCima(await porCima(p, 'Copiar link')), await porCima(p, 'Copiar link'));
  rec(`${w}px Compartilhar: pílulas e botões inteiros`, (await cortados(p, '[role=dialog]')).length === 0, await cortados(p, '[role=dialog]'));
  rec(`${w}px Compartilhar: Postar no Feed, Baixar imagem, Copiar link`, (await folha.getByText('Postar no Feed', { exact: true }).count()) === 1 && (await folha.getByText('Baixar imagem', { exact: true }).count()) === 1 && (await folha.getByText('Copiar link', { exact: true }).count()) === 1);
  if (w === 360) await foto(p, 'charts-beta-compartilhar-feed.png');
  await folha.getByRole('button', { name: 'Stories (9:16)' }).click(); await espera(p, 600);
  await p.waitForFunction(() => { const i = document.querySelector('img[alt="Prévia do cartão"]'); return i && i.naturalHeight === 1920; }, null, { timeout: 10000 }).catch(() => {});
  pv = await previa(p);
  rec(`${w}px Compartilhar: troca para Stories (1080×1920) e botão "Postar nos Stories"`, pv && pv.blob && pv.w === 1080 && pv.h === 1920 && (await folha.getByText('Postar nos Stories', { exact: true }).count()) === 1, pv);
  if (w === 360) await foto(p, 'charts-beta-compartilhar-stories.png');
  await p.goBack(); await espera(p, 1000);
  e = await estado(p);
  rec(`${w}px voltar fecha só a folha Compartilhar (⋯ não volta)`, e.dialogos === 0 && e.url === base.url, e);

  // --- Postar: Compartilhar → Postar no Feed abre o composer; voltar fecha só ele
  await abrirMenu(p);
  await p.locator('[role=dialog]').getByRole('button', { name: 'Compartilhar' }).click(); await espera(p, 1000);
  await previa(p);
  await folha.getByRole('button', { name: 'Postar no Feed' }).click(); await espera(p, 1500);
  const composer = (await p.getByText('Lançar Hype', { exact: true }).count()) === 1;
  rec(`${w}px Postar no Feed abre o composer (folha fechada) e envia o cartão`, composer && (await folha.count()) === 0 && envios.length > 0, envios);
  envios.length = 0;
  rec(`${w}px composer por cima do topo e da barra de baixo`, okPorCima(await porCima(p, 'Lançar Hype')), await porCima(p, 'Lançar Hype'));
  await p.goBack(); await espera(p, 1000);
  e = await estado(p);
  rec(`${w}px voltar fecha só o composer`, (await p.getByText('Lançar Hype', { exact: true }).count()) === 0 && e.dialogos === 0 && e.url === base.url, e);

  // Nenhuma entrada órfã: mais um voltar sai dos Charts para a tela anterior.
  await espera(p, 2500);
  await p.goBack(); await espera(p, 1200);
  e = await estado(p);
  rec(`${w}px sem entrada órfã: voltar de novo sai para a tela anterior (/)`, e.url === '/', e);
  await p.context().close();
}

// --- Mini player do Beta (visual do protótipo): posição por tamanho de tela e
// as funções de hoje (abrir o player, tocar/pausar, próxima, fechar no ⋯).
const MINI = '[data-mini-player-beta]';
const NAV_PRINCIPAL = 'nav[aria-label="Navegação principal"]';
for (const w of [360, 800, 1280]) {
  const tam = w < 700 ? 'celular' : w < 1000 ? 'tablet' : 'computador';
  const p = await novaPagina(w, BETA);
  await ir(p, '/');
  await ir(p, '/charts?tab=spotify');
  await p.waitForFunction(() => { const b = [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === 'Tocar'); return b && !b.disabled; }, null, { timeout: 8000 }).catch(() => {});
  await p.getByRole('button', { name: 'Tocar', exact: true }).click(); await espera(p, 1500);
  const mini = p.locator(MINI);
  rec(`${w}px mini do Beta aparece ao tocar (e o de antes não)`, (await mini.count()) === 1 && (await p.locator('[title="Expandir Player"]').count()) === 0);
  const g = await p.evaluate(({ m, n }) => {
    const r = document.querySelector(m).getBoundingClientRect(); const nav = document.querySelector(n).getBoundingClientRect();
    const alvos = [...document.querySelectorAll(m + ' button')].map((e) => { const q = e.getBoundingClientRect(); return Math.round(Math.min(q.width, q.height)); });
    return { l: r.left, r: r.right, t: r.top, b: r.bottom, h: r.height, navT: nav.top, navB: nav.bottom, alvos, baixo: getComputedStyle(document.documentElement).getPropertyValue('--casca-baixo').trim() };
  }, { m: MINI, n: NAV_PRINCIPAL });
  if (tam === 'celular') rec(`${w}px mini 54 px, 8 px dos lados, 6 px acima da barra de baixo`, g.h === 54 && g.l === 8 && g.r === w - 8 && Math.abs(g.navT - g.b - 6) <= 0.5, g);
  if (tam === 'tablet') rec(`${w}px mini 54 px depois do trilho (+12) e 12 px do chão`, g.h === 54 && g.l === 92 + 12 && g.r === w - 12 && g.b === 800 - 12, g);
  if (tam === 'computador') rec(`${w}px player fixo de 84 px na largura toda; barra lateral e --casca-baixo acima dele`, g.h === 84 && g.l === 0 && g.r === w && g.b === 800 && g.navB === 800 - 84 && g.baixo === '84px', g);
  rec(`${w}px botões do mini com alvo ≥ 40 px`, g.alvos.length >= 3 && g.alvos.every((a) => a >= 40), g.alvos);
  // Nada embaixo do mini: a tela fixa do Charts termina acima dele e a última
  // linha da lista, rolada até o fim, fica inteira acima do mini.
  const livre = await p.evaluate((m) => {
    const mini = document.querySelector(m).getBoundingClientRect();
    const fixa = [...document.querySelectorAll('#app-scroll .fixed')].find((x) => x.className.includes('top-[calc(4rem'));
    const linhas = [...document.querySelectorAll('.space-y-1\\.5 > div')];
    const ultima = linhas[linhas.length - 1];
    if (!fixa || !ultima) return null;
    ultima.scrollIntoView({ block: 'end' });
    return { miniT: mini.top, fixaB: fixa.getBoundingClientRect().bottom, ultimaB: ultima.getBoundingClientRect().bottom };
  }, MINI);
  rec(`${w}px Charts: tela fixa e última linha acima do mini`, livre && livre.fixaB <= livre.miniT + 0.5 && livre.ultimaB <= livre.miniT + 0.5, livre);
  if (tam !== 'computador') {
    // Página longa (Início): rolada até o fim, o conteúdo termina acima do mini.
    await p.locator(NAV_PRINCIPAL).getByRole('link', { name: 'Início' }).first().click(); await espera(p, 1500);
    const pag = await p.evaluate((m) => {
      const sc = document.getElementById('app-scroll'); sc.scrollTop = sc.scrollHeight;
      const mini = document.querySelector(m); if (!mini) return null;
      const folhas = [...sc.querySelectorAll('*')].filter((e) => e.children.length === 0 && !e.closest('.fixed') && e.getBoundingClientRect().height > 0);
      const fim = Math.max(...folhas.map((e) => e.getBoundingClientRect().bottom));
      return { miniT: mini.getBoundingClientRect().top, fim, rolou: sc.scrollTop > 0 };
    }, MINI);
    rec(`${w}px Início rolada até o fim: último conteúdo acima do mini`, pag && pag.fim <= pag.miniT + 0.5, pag);
    await p.goBack(); await espera(p, 1500);
  }
  const tocarPausar = mini.getByRole('button', { name: /^(Pausar|Tocar)$/ });
  rec(`${w}px mini tem tocar/pausar`, (await tocarPausar.count()) === 1);
  await tocarPausar.click(); await espera(p, 400);
  const titulo = async () => (await mini.locator('b').innerText()).trim();
  const t1 = await titulo();

  // ⋯ do mini: Próxima faixa, Abrir player, Fechar player; voltar fecha só a folha.
  const base = await estado(p);
  await mini.getByRole('button', { name: 'Opções da faixa' }).click(); await espera(p);
  const dlg = p.locator('[role=dialog]');
  const itens = (await dlg.locator('button').allInnerTexts()).map((x) => x.trim());
  rec(`${w}px ⋯ do mini com Próxima faixa, Abrir player e Fechar player`, ['Próxima faixa', 'Abrir player', 'Fechar player'].every((x) => itens.includes(x)), itens);
  await p.goBack(); await espera(p);
  let e = await estado(p);
  rec(`${w}px voltar fecha só a folha do mini`, e.dialogos === 0 && e.url === base.url && (await mini.count()) === 1, e);
  await mini.getByRole('button', { name: 'Opções da faixa' }).click(); await espera(p);
  await dlg.getByRole('button', { name: 'Próxima faixa' }).click(); await espera(p, 1200);
  const t2 = await titulo();
  rec(`${w}px Próxima faixa troca a música do mini`, t2 && t2 !== t1, { t1, t2 });

  // Tocar no mini abre o player; minimizar volta o mini.
  await mini.getByRole('button', { name: 'Abrir player' }).click(); await espera(p, 800);
  const aberto = p.locator('.fixed.inset-0.z-\\[120\\]');
  rec(`${w}px tocar no mini abre o player (e o mini some)`, (await aberto.count()) === 1 && (await mini.count()) === 0);
  await aberto.locator('button').first().click(); await espera(p, 800);
  rec(`${w}px minimizar volta ao mini`, (await aberto.count()) === 0 && (await mini.count()) === 1);

  // Fechar no ⋯ tira o mini (e, no computador, a barra lateral volta até o chão).
  await mini.getByRole('button', { name: 'Opções da faixa' }).click(); await espera(p);
  await dlg.getByRole('button', { name: 'Fechar player' }).click(); await espera(p, 1000);
  const navB = await p.evaluate((n) => document.querySelector(n).getBoundingClientRect().bottom, NAV_PRINCIPAL);
  rec(`${w}px Fechar player tira o mini`, (await mini.count()) === 0 && (tam !== 'computador' || navB === 800), { navB });
  await p.context().close();
}

// --- Versão anterior: /charts igual a hoje (Ao vivo em grade, Mundo/Por país)
{
  const p = await novaPagina(360, ANTERIOR);
  await ir(p, '/charts');
  rec('anterior 360px /charts sem o painel de playlists do Beta', (await p.getByText('Top 100 Spotify Global').count()) === 0);
  await p.getByText('Spotify', { exact: true }).first().click(); await espera(p, 800);
  rec('anterior 360px Ao vivo mostra Mundo/Por país', (await p.getByText('Mundo', { exact: true }).count()) === 1 && (await p.getByText('Por país', { exact: true }).count()) === 1);
  await ir(p, '/charts?tab=spotify');
  rec('anterior 360px Spotify sem "Atualiza toda quinta"', (await p.getByText('Atualiza toda quinta').count()) === 0);
  await p.context().close();
}

await b.close();
const falhas = results.filter((r) => !r.ok);
console.log(`\n${results.length - falhas.length}/${results.length} passaram`);
if (falhas.length) { console.log('FALHOU'); for (const f of falhas) console.log(' -', f.name); process.exit(1); }
console.log('OK');
