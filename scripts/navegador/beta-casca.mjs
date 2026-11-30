// Conferência no navegador da casca nova do Beta (fase 1b): topo, navegação
// por tamanho de tela, folha Criar, fileira do Início e a casca anterior.
// Fase 1c (Início do Beta): banners no topo + faixa Ao vivo, cronômetro da
// semana, Abertas agora/Seus prêmios, boas-vindas, selo neutro e painéis do topo.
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
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

async function carregarPlaywright() {
  try { return await import('playwright'); }
  catch { const g = execSync('npm root -g').toString().trim(); return createRequire(join(g, 'noop.js'))('playwright'); }
}
const { chromium } = await carregarPlaywright();
const BASE = process.env.BASE || 'http://localhost:8799';
const FOTOS = process.env.FOTOS || '';
const AQUI = dirname(fileURLToPath(import.meta.url));
const FX_TURNES = JSON.parse(readFileSync(join(AQUI, 'fixtures', 'turnes-beta.json'), 'utf8'));
const FX_CHARTS = JSON.parse(readFileSync(join(AQUI, 'fixtures', 'charts-beta.json'), 'utf8'));
const results = [];
const rec = (name, ok, ev) => { results.push({ name, ok: !!ok }); console.log(ok ? 'PASS' : 'FAIL', name, ev === undefined ? '' : JSON.stringify(ev)); };
const b = await chromium.launch();

const ANTERIOR = { modo: 'todos', podeVer: true, podeVoltar: true, versao: 'anterior', boasVindasVistas: true };
const BETA = { ...ANTERIOR, versao: 'beta' };

// Opções da 1c: `servidor` = o que GET /api/beta/estado devolve (padrão: `estado`;
// muda para boasVindasVistas: true depois do POST), `atrasoEstado` (ms),
// `tv` = programas de /api/tv/programas, `banners` (Spotlight + pre-save),
// `posts` recebe cada POST /api/beta/boas-vindas, `falharBoasVindas` responde 500.
// Fase V: `charts` responde /api/charts com fixtures/charts-beta.json; `hora`
// congela o relógio da página (Date) nesse instante; `naoLidas` = contador do sino.
async function novaPagina(width, estado, { admin = false, vendoComo = false, servidor, atrasoEstado = 0, tv, banners = false, posts, falharBoasVindas = false, charts = false, hora, turnes = false, naoLidas = 0, notificacoes = [], marcadas, flags } = {}) {
  const ctx = await b.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 1 });
  if (hora) await ctx.clock.setFixedTime(hora);
  await ctx.addInitScript(({ adm, est, vc }) => {
    try {
      const id = adm ? 'admin-teste' : 'jogador-teste';
      localStorage.setItem('empire_login_user', JSON.stringify(adm ? { id, usuario: 'Admin', tipoPerfil: 'Admin' } : { id, usuario: 'Jogador', tipoPerfil: 'Jogador' }));
      localStorage.setItem('empire_session_token', JSON.stringify('x'));
      // Estado do Beta no cache do aparelho (primeiro desenho já na versão certa).
      // Só na 1ª carga do contexto: ao recarregar vale o que o app guardou.
      if (localStorage.getItem('empireBetaEstado:' + id) === null) localStorage.setItem('empireBetaEstado:' + id, JSON.stringify(est));
      if (vc) localStorage.setItem('empire_admin_impersonate_backup', JSON.stringify({ user: { id: 'admin-real', usuario: 'Admin', tipoPerfil: 'Admin' }, token: 'y' }));
    } catch {}
  }, { adm: admin, est: estado, vc: vendoComo });
  const srv = { ...(servidor || estado) };
  const p = await ctx.newPage();
  await ctx.route('**/*', async (r) => {
    const req = r.request(); const u = new URL(req.url());
    if (u.hostname !== 'localhost') return r.abort();
    const json = (o, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    if (u.pathname === '/api/beta/estado') { if (atrasoEstado) await new Promise((ok) => setTimeout(ok, atrasoEstado)); return json({ ok: true, ...srv }); }
    if (u.pathname === '/api/beta/boas-vindas' && req.method() === 'POST') {
      if (posts) posts.push({ corpo: req.postData(), t: Date.now() });
      if (falharBoasVindas) return json({ ok: false, erro: 'falha simulada' }, 500);
      srv.boasVindasVistas = true; return json({ ok: true });
    }
    if (turnes) {
      if (u.pathname === '/api/turnes') return json({ success: true, data: u.searchParams.get('telegramId') ? FX_TURNES.minhas : FX_TURNES.publicas });
      if (u.pathname === '/api/turnes/missoes') return json({ success: true, data: FX_TURNES.missoes });
      if (u.pathname === '/api/turnes/feed') return json({ success: true, data: FX_TURNES.feed });
      if (u.pathname === '/api/artistas/meus-nomes') return json({ success: true, data: ['Nova Valente'] });
    }
    if (flags && u.pathname === '/api/flags') return json(flags);
    if (tv && u.pathname === '/api/tv/programas') return json({ success: true, data: tv });
    if (u.pathname === '/api/notificacoes/marcar-lidas' && req.method() === 'POST') { if (marcadas) marcadas.push(Date.now()); naoLidas = 0; return json({ success: true }); }
    if ((naoLidas || notificacoes.length) && u.pathname === '/api/notificacoes') return json({ success: true, data: { items: notificacoes, unreadCount: naoLidas } });
    if (charts && u.pathname === '/api/charts') {
      const a = u.searchParams.get('action');
      if (a === 'getFilters') return json(FX_CHARTS.filtros);
      if (a === 'getChart') return json(FX_CHARTS.chart);
      if (a === 'getRealTime') return json({ spotify: FX_CHARTS.chart.slice(0, 5), apple: [], youtube: [] });
      return json({});
    }
    if (banners && u.pathname === '/api/market/banners/ativos') return json({ success: true, data: [{ id: 'b1', artista: 'Artista Teste', titulo: 'Banner Teste', imagemUrl: '', topicoId: '1', tab: 'musicas' }, ...(banners === 'base' ? [] : [{ id: 'b2', artista: 'Artista Dois', titulo: 'Banner Teste Dois', imagemUrl: '', topicoId: '7', tab: 'albuns' }])] });
    if (banners && banners !== 'base' && u.pathname === '/api/artistas/meus-nomes') return json({ success: true, data: ['Artista Teste', 'Artista Dois'] });
    if (banners && banners !== 'base' && u.pathname === '/api/user/nivel') return json({ success: true, data: { prestigioAtual: 1240, nivelAtual: { nivel: 7, fase: 'Fase 2', nome: 'Estrela em ascensão', badge: '', prestigio: 1000 }, proximoNivel: null, progresso: 0.6 } });
    if (banners && u.pathname === '/api/presave/banners-ativos') return json({ success: true, data: [{ id: 'ps1', artista: 'Artista Teste', albumTituloFull: 'Pre-save Teste', capaUrl: '', modo: 'contagem', dataLancamento: '2026-12-20', status: 'ativa', albumTopicId: '2', acumuladoAtual: 12 }, ...(banners === 'base' ? [] : [{ id: 'ps2', artista: 'Artista Dois', albumTituloFull: 'Pre-save Teste Dois', capaUrl: '', modo: 'missao', dataLancamento: '2026-12-24', status: 'ativa', albumTopicId: '8', acumuladoAtual: 3 }])] });
    if (u.pathname.startsWith('/api/')) return json({});
    return r.continue();
  });
  p.on('pageerror', (e) => console.log('PAGEERR', e.message));
  return p;
}
const foto = (p, nome, clip) => FOTOS ? p.screenshot({ path: join(FOTOS, nome), ...(clip ? { clip } : {}) }) : null;
async function ir(p, rota) { await p.goto(BASE + rota); await p.waitForTimeout(1500); }
const folhaAberta = (p, titulo) => p.locator(`[role=dialog][aria-label="${titulo}"]`).count();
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
  // Fase V: a fileira rola com a tela (fica no começo do #app-scroll, chips a
  // 18 px do topo, como no protótipo); o conteúdo começa abaixo dela.
  const geo = await p.evaluate(({ n, f }) => {
    const r = (e) => e && e.getBoundingClientRect();
    const nav = r(document.querySelector(n)); const h = r(document.querySelector('header'));
    const fil = document.querySelector(f); const filBox = r(fil);
    const chip = r(fil && fil.querySelector('a'));
    const sc = document.getElementById('app-scroll'); const cs = getComputedStyle(sc);
    const blocoFil = fil && fil.parentElement && fil.parentElement.parentElement;
    const depois = blocoFil && blocoFil.nextElementSibling;
    return { navR: nav.right, navW: nav.width, hL: h.left, hR: h.right, hB: h.bottom, filL: filBox && filBox.left, filT: filBox && filBox.top, filB: filBox && filBox.bottom, chipT: chip && chip.top, chipH: chip && chip.height, blocoB: blocoFil && r(blocoFil).bottom, depoisT: depois && r(depois).top, dentro: !!(fil && sc.contains(fil)), fixa: !!(fil && fil.closest('.fixed')), scL: r(sc).left, padT: parseFloat(cs.paddingTop) };
  }, { n: NAV, f: FILEIRA });
  if (tam === 'tablet') rec(`${w}px trilho de 92 px; topo, fileira e conteúdo começam depois dele`, Math.round(geo.navW) === 92 && geo.hL >= geo.navR - 0.5 && geo.filL >= geo.navR - 0.5 && geo.scL >= geo.navR - 0.5, geo);
  if (tam === 'computador') rec(`${w}px barra lateral de 240 px; topo, fileira e conteúdo começam depois dela`, Math.round(geo.navW) === 240 && geo.hL >= geo.navR - 0.5 && geo.filL >= geo.navR - 0.5 && geo.scL >= geo.navR - 0.5, geo);
  rec(`${w}px fileira do Início dentro da rolagem (não fixa), chip de 37 px a 18 px do topo, bloco de 73 px e conteúdo abaixo dela`, geo.dentro && !geo.fixa && Math.abs(geo.chipT - geo.hB - 18) <= 1 && Math.round(geo.chipH) === 37 && Math.abs(geo.blocoB - geo.hB - 73) <= 1 && geo.depoisT >= geo.blocoB - 0.5 && Math.abs(geo.padT - geo.hB) <= 1, geo);
  const rolou = await p.evaluate((f) => {
    const sc = document.getElementById('app-scroll'); const fil = document.querySelector(f);
    const antes = fil.getBoundingClientRect().top; sc.scrollTop = 60; const dy = sc.scrollTop;
    const depois = fil.getBoundingClientRect().top; sc.scrollTop = 0;
    return { antes, depois, dy };
  }, FILEIRA);
  rec(`${w}px fileira do Início sobe junto ao rolar a tela`, rolou.dy > 0 && Math.abs(rolou.antes - rolou.depois - rolou.dy) <= 0.5, rolou);
  const alvoChip = await p.evaluate((f) => { const a = document.querySelector(f + ' a'); const r = a.getBoundingClientRect(); const ok = [r.top - 1, r.bottom + 1].map((y) => a.contains(document.elementFromPoint(r.left + r.width / 2, y))); return ok; }, FILEIRA);
  rec(`${w}px chip da fileira: alvo de toque de 40 px (1,5 px além do desenho de 37)`, alvoChip.every(Boolean), alvoChip);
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
  const mais = dlg.getByRole('button', { name: /^Mais opções\s*\(10\)$/ });
  rec(`${w}px jogador vê "Mais opções (10)" fechado`, (await mais.count()) === 1 && (await mais.getAttribute('aria-expanded')) === 'false');
  await mais.click(); await p.waitForTimeout(300);
  rec(`${w}px "Material antigo" aparece após Mais opções`, await dlg.getByText('Material antigo', { exact: true }).isVisible());
  rec(`${w}px aberto, o botão vira "Menos opções (10)" e jogador não vê "Só admin"`, (await dlg.getByRole('button', { name: /^Menos opções\s*\(10\)$/ }).count()) === 1 && (await dlg.getByText('Só admin', { exact: true }).count()) === 0);
  const tamCriar = await p.evaluate(() => { const d = document.querySelector('[role=dialog]'); const r = d.getBoundingClientRect(); const t = d.querySelector('.grid-cols-3 > button').getBoundingClientRect(); return { bg: getComputedStyle(d).backgroundColor, rad: getComputedStyle(d).borderTopLeftRadius, l: r.left, w: r.width, tileH: Math.round(t.height) }; });
  const larguraFolha = tam === 'celular' ? w : tam === 'tablet' ? 520 : 560;
  rec(`${w}px folha do protótipo: --p-surface, raio 24, ${larguraFolha} px; cartões de 87 px`, tamCriar.bg === 'rgb(15, 23, 42)' && tamCriar.rad === '24px' && Math.round(tamCriar.w) === larguraFolha && tamCriar.tileH === 87, tamCriar);
  if (w === 360 || w === 1024) await foto(p, `casca-${w}-criar-mais.png`);
  await p.goBack(); await p.waitForTimeout(700);
  const depois = await estadoHist(p);
  rec(`${w}px voltar do navegador fecha só a folha (mesma URL)`, depois.dialogos === 0 && depois.path === antes.path && depois.search === antes.search, { antes, depois });
  await abrirCriar(); await p.waitForTimeout(600);
  rec(`${w}px reabrir mostra Mais opções fechado`, (await dlg.getByRole('button', { name: /^Mais opções\s*\(10\)$/ }).getAttribute('aria-expanded')) === 'false' && (await dlg.getByText('Material antigo', { exact: true }).count()) === 0);
  await dlg.getByRole('button', { name: 'Nova música' }).click(); await p.waitForTimeout(1200);
  const foi = await estadoHist(p);
  rec(`${w}px item do Criar navega para /empire-play/gestao?tab=musica`, foi.path === '/empire-play/gestao' && foi.search === '?tab=musica' && foi.dialogos === 0, foi);
  await p.goBack(); await p.waitForTimeout(1000);
  const volta = await estadoHist(p);
  rec(`${w}px voltar depois de navegar volta ao Início sem reabrir a folha`, volta.path === '/' && volta.dialogos === 0, volta);

  // Subfolhas do Criar: Novo álbum e Pre-save escolhem o destino; voltar volta ao Criar.
  await abrirCriar(); await p.waitForTimeout(600);
  await dlg.getByRole('button', { name: 'Novo álbum', exact: true }).click(); await p.waitForTimeout(500);
  const sub = await p.evaluate(() => [...document.querySelectorAll('[role=dialog] button')].map((b) => b.textContent.trim()));
  rec(`${w}px Novo álbum abre a subfolha (Registrar novo, Substituir nos Charts, Retroativo, ‹ Criar)`, (await folhaAberta(p, 'Novo álbum')) === 1 && ['Registrar novo', 'Substituir nos Charts', 'Retroativo', '‹ Criar'].every((t) => sub.some((x) => x.startsWith(t))), sub);
  rec(`${w}px subfolha: textos inteiros`, (await cortados(p, '[role=dialog]')).length === 0, await cortados(p, '[role=dialog]'));
  await p.goBack(); await p.waitForTimeout(700);
  rec(`${w}px voltar na subfolha volta ao Criar (folha continua aberta)`, (await folhaAberta(p, 'Criar')) === 1 && (await dlg.getByRole('button', { name: 'Nova música' }).count()) === 1);
  await dlg.getByRole('button', { name: 'Pre-save', exact: true }).click(); await p.waitForTimeout(500);
  rec(`${w}px Pre-save abre a subfolha (Nova campanha, Minhas campanhas)`, (await folhaAberta(p, 'Pre-save')) === 1 && (await dlg.getByRole('button', { name: /^Nova campanha/ }).count()) === 1 && (await dlg.getByRole('button', { name: /^Minhas campanhas/ }).count()) === 1);
  await dlg.getByRole('button', { name: '‹ Criar' }).click(); await p.waitForTimeout(600);
  rec(`${w}px "‹ Criar" volta ao Criar`, (await folhaAberta(p, 'Criar')) === 1);
  await dlg.getByRole('button', { name: 'Novo álbum', exact: true }).click(); await p.waitForTimeout(500);
  await dlg.getByRole('button', { name: /^Registrar novo/ }).click(); await p.waitForTimeout(1200);
  const foiSub = await estadoHist(p);
  rec(`${w}px Registrar novo navega para /empire-play/gestao?tab=album`, foiSub.path === '/empire-play/gestao' && foiSub.search === '?tab=album' && foiSub.dialogos === 0, foiSub);
  await p.goBack(); await p.waitForTimeout(1000);
  const voltaSub = await estadoHist(p);
  rec(`${w}px voltar depois da subfolha volta ao Início sem folha`, voltaSub.path === '/' && voltaSub.dialogos === 0, voltaSub);
  await abrirCriar(); await p.waitForTimeout(600);
  await dlg.getByRole('button', { name: 'Pre-save', exact: true }).click(); await p.waitForTimeout(500);
  await dlg.getByRole('button', { name: /^Minhas campanhas/ }).click(); await p.waitForTimeout(1200);
  const foiPs = await estadoHist(p);
  rec(`${w}px Minhas campanhas navega para /empire-play/gestao-presave`, foiPs.path === '/empire-play/gestao-presave' && foiPs.dialogos === 0, foiPs);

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
    const bloco = document.querySelector(f).parentElement.parentElement;
    const fb = bloco.getBoundingClientRect();
    const sc = document.getElementById('app-scroll');
    // Primeiro texto do conteúdo (fora da própria fileira).
    const primeiro = [...sc.querySelectorAll('*')].find((e) => { if (bloco.contains(e)) return false; const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0 && (e.textContent || '').trim(); });
    const pr = primeiro && primeiro.getBoundingClientRect();
    return { filB: fb.bottom, padT: parseFloat(getComputedStyle(sc).paddingTop), primeiroT: pr && pr.top, primeiroL: pr && pr.left, navR: document.querySelector('nav[aria-label="Navegação principal"]').getBoundingClientRect().right };
  }, FILEIRA);
  const sala = await p.evaluate(() => { const e = [...document.querySelectorAll('#app-scroll .fixed')].find((x) => x.getBoundingClientRect().height > 0); return e && e.getBoundingClientRect().top; });
  cobre.salaT = sala;
  rec(`${w}px /tv conteúdo (sala fixa) começa logo abaixo da fileira e ao lado da navegação`, sala != null && Math.abs(sala - cobre.filB) <= 1 && (cobre.primeiroT == null || cobre.primeiroT >= cobre.filB - 0.5) && (tam === 'celular' || cobre.primeiroL >= cobre.navR - 0.5), cobre);
  await foto(p, `casca-${w}-tv.png`);
  await ir(p, '/charts');
  rec(`${w}px /charts sem a fileira do Início`, (await p.locator(FILEIRA).count()) === 0);
  const padCharts = await p.evaluate(() => parseFloat(getComputedStyle(document.getElementById('app-scroll')).paddingTop));
  rec(`${w}px /charts conteúdo logo abaixo do topo (58 px)`, padCharts === 58, padCharts);
  // Charts é uma tela `fixed` (topo de 4rem da casca anterior): no Beta segue o topo e o trilho/barra.
  const fixa = await p.evaluate((n) => { const e = [...document.querySelectorAll('#app-scroll .fixed')].find((x) => x.className.includes('top-[calc(4rem')); if (!e) return null; const r = e.getBoundingClientRect(); const nav = document.querySelector(n).getBoundingClientRect(); return { t: r.top, l: r.left, b: r.bottom, navR: nav.right, navT: nav.top }; }, NAV);
  const esq = tam === 'tablet' ? 92 : tam === 'computador' ? 240 : 0;
  rec(`${w}px /charts tela fixa abaixo do topo, ao lado da navegação e acima da barra de baixo`, fixa && fixa.t === 58 && fixa.l === esq && (tam !== 'celular' || fixa.b <= fixa.navT + 0.5), fixa);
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

// Sino do protótipo: bolinha vermelha com o número de não lidas (função de hoje).
{
  const p = await novaPagina(360, BETA, { naoLidas: 3 });
  await ir(p, '/');
  const sino = await p.evaluate(() => {
    const bt = document.querySelector('header button[aria-label="3 notificações não lidas"]');
    const bola = bt && bt.querySelector('[data-nao-lidas]');
    if (!bola) return null;
    const a = bt.getBoundingClientRect(), r = bola.getBoundingClientRect();
    return { txt: bola.textContent.trim(), bg: getComputedStyle(bola).backgroundColor, dentro: r.left >= a.left && r.right <= a.right + 0.5 && r.top >= a.top, h: Math.round(a.height) };
  });
  rec('360px sino mostra a bolinha vermelha com o número de não lidas (3)', sino && sino.txt === '3' && sino.bg === 'rgb(239, 68, 68)' && sino.dentro && sino.h >= 40, sino);
  await p.context().close();
}

// Notificações (fase V): mesmos dados e ações do painel de hoje, na página do protótipo.
{
  const marcadas = [];
  const NOTIF = [
    { id: 'n1', autorNome: 'Fulano', tipoMedia: 'musica', tituloMedia: 'Faixa Teste', topicId: '11', comentario: 'Muito bom', data: '30/11 10:00', lida: false, evento: 'comentario_forum' },
    { id: 'n2', autorNome: 'Ciclana', tipoMedia: '', tituloMedia: 'Meu post', topicId: '22', comentario: '', data: '30/11 09:00', lida: false, evento: 'curtida_social' },
  ];
  const p = await novaPagina(360, BETA, { naoLidas: 2, notificacoes: NOTIF, marcadas });
  await ir(p, '/charts');
  await p.locator('header button[aria-label="2 notificações não lidas"]').click(); await p.waitForTimeout(900);
  const pgN = p.locator('section[aria-label="Notificações"]');
  const t = await pgN.innerText();
  rec('360px Notificações lista os itens com as frases de hoje (comentário, curtida, trecho, origem · data)', /Fulano comentou Faixa Teste/.test(t) && /Ciclana curtiu sua publicação/.test(t) && /"Muito bom"/.test(t) && /Fórum · 30\/11 10:00/.test(t) && /Social · 30\/11 09:00/.test(t), t);
  rec('360px abrir a página marca como lidas (como o painel de hoje) e o "‹" diz Charts', marcadas.length === 1 && (await p.locator('header [data-nao-lidas]').count()) === 0 && (await pgN.locator('header button').innerText()).trim() === 'Charts', marcadas.length);
  await pgN.getByRole('button', { name: 'Marcar todas como lidas' }).click(); await p.waitForTimeout(500);
  rec('360px "Marcar todas como lidas" chama o mesmo POST', marcadas.length === 2, marcadas.length);
  // (o Fórum tira o id da URL quando não acha o tópico no fixture: confere a URL que foi aberta)
  const urls = []; const ouvir = (f) => { if (f === p.mainFrame()) urls.push(f.url()); }; p.on('framenavigated', ouvir);
  await pgN.getByRole('button', { name: /Fulano comentou/ }).click(); await p.waitForTimeout(1300);
  p.off('framenavigated', ouvir);
  const foi = await estadoHist(p);
  rec('360px tocar na notificação abre o tópico do Fórum (como hoje)', foi.path === '/empire-play/forum' && urls.some((u) => /\/empire-play\/forum\?tab=musicas&id=(%22)?11(%22)?$/.test(u)) && (await pgN.count()) === 0, { foi, urls });
  await p.goBack(); await p.waitForTimeout(1000);
  rec('360px voltar do tópico volta ao Charts sem a página aberta', new URL(p.url()).pathname === '/charts' && (await pgN.count()) === 0, p.url());
  // Meu Império › Notificações: abre direto a configuração; voltar volta ao Meu Império.
  await p.locator('header a[aria-label="Meu Império"]').click(); await p.waitForTimeout(1200);
  await p.locator('section[aria-label="Meu Império"]').getByRole('button', { name: /^Notificações/ }).click(); await p.waitForTimeout(800);
  const pgC = p.locator('section[aria-label="Configurar notificações"]');
  rec('360px Meu Império › Notificações abre a configuração por cima', (await pgC.count()) === 1 && await pgC.getByText('O que receber no celular').isVisible());
  await p.goBack(); await p.waitForTimeout(800);
  rec('360px voltar fecha a configuração e fica no Meu Império', (await pgC.count()) === 0 && new URL(p.url()).pathname === '/perfil' && (await p.locator('section[aria-label="Meu Império"]').count()) === 1);
  await p.context().close();
}
{
  // Computador: com a página aberta, a barra lateral continua à mostra; trocar de tela por ela fecha a página.
  const p = await novaPagina(1024, BETA, { naoLidas: 1 }); await ir(p, '/');
  await p.locator('header button[aria-label="1 notificações não lidas"]').click(); await p.waitForTimeout(800);
  const l = await p.evaluate(() => { const s = document.querySelector('section[aria-label="Notificações"]'); return s && s.getBoundingClientRect().left; });
  await p.locator(`${NAV} a`).filter({ hasText: 'Charts' }).first().click(); await p.waitForTimeout(1200);
  rec('1024px Notificações ao lado da barra lateral (240) e fecha ao trocar de tela pela barra', l === 240 && (await p.locator('section[aria-label="Notificações"]').count()) === 0 && new URL(p.url()).pathname === '/charts', { l, url: p.url() });
  await p.context().close();
}
{
  // Versão anterior: o sino continua abrindo o painel de hoje (não a página).
  const p = await novaPagina(360, ANTERIOR, { naoLidas: 1 }); await ir(p, '/');
  await p.locator('button[aria-label="1 notificações não lidas"]').first().click(); await p.waitForTimeout(600);
  rec('anterior 360px sino abre o painel de hoje (sem a página do Beta)', (await p.locator('section[aria-label="Notificações"]').count()) === 0 && await p.getByText('Notificações', { exact: true }).first().isVisible());
  await p.context().close();
}

// Admin: Mais opções (10) e, sob "Só admin", Banners, Grade da TV e Painel do catálogo.
{
  const p = await novaPagina(360, BETA, { admin: true }); await ir(p, '/');
  await p.locator('header button[aria-label="Criar"]').click(); await p.waitForTimeout(600);
  const mais = p.locator('[role=dialog]').getByRole('button', { name: /^Mais opções\s*\(10\)$/ });
  rec('admin 360px vê "Mais opções (10)"', (await mais.count()) === 1);
  if (await mais.count()) { await mais.click(); await p.waitForTimeout(300); }
  rec('admin vê "Só admin" com Banners, Grade da TV e Painel do catálogo', await p.getByText('Só admin', { exact: true }).isVisible() && await p.getByText('Banners', { exact: true }).isVisible() && await p.getByText('Grade da TV', { exact: true }).isVisible() && await p.getByText('Painel do catálogo', { exact: true }).isVisible());
  await p.locator('[role=dialog]').getByRole('button', { name: 'Painel do catálogo' }).click(); await p.waitForTimeout(1200);
  const foi = await estadoHist(p);
  rec('admin: Painel do catálogo abre a Gestão › Empire TV (onde o painel fica hoje)', foi.path === '/empire-play/gestao' && foi.search === '?tab=empiretv' && foi.dialogos === 0, foi);
  await p.context().close();
}

// Meu Império (fase V): página empilhada do protótipo por cima do topo e da
// barra; "‹ <aba de baixo>" volta para a tela anterior; nada da tela de hoje some.
for (const w of [360, 1024]) {
  const p = await novaPagina(w, BETA, { charts: true }); await ir(p, '/charts');
  await p.locator('header a[aria-label="Meu Império"]').click(); await p.waitForTimeout(1200);
  const pg = p.locator('section[aria-label="Meu Império"]');
  const geo = await p.evaluate(() => {
    const s = document.querySelector('section[aria-label="Meu Império"]'); if (!s) return null;
    const r = s.getBoundingClientRect(); const h = s.querySelector('header').getBoundingClientRect();
    const voltar = s.querySelector('header button');
    return { l: r.left, t: r.top, cobreTopo: s.contains(document.elementFromPoint(r.left + r.width - 20, 20)), hH: h.height, voltar: voltar.textContent.trim(), cor: getComputedStyle(voltar).color, vH: voltar.getBoundingClientRect().height };
  });
  const esq = w >= 1000 ? 240 : 0;
  rec(`${w}px Meu Império abre como página por cima do topo (cabeçalho 58, "‹ Charts" roxo)`, geo && geo.l === esq && geo.t === 0 && geo.cobreTopo && Math.round(geo.hH) === 58 && geo.voltar === 'Charts' && geo.cor === 'rgb(149, 122, 248)' && geo.vH >= 40, geo);
  if (w < 700) rec(`${w}px Meu Império cobre a barra de baixo`, await p.evaluate(() => document.querySelector('section[aria-label="Meu Império"]').contains(document.elementFromPoint(20, window.innerHeight - 20))));
  const textos = await pg.innerText();
  const faltam = ['Editar', 'Gerenciar', 'Economia', 'Ponto', 'Market', 'Leilão', 'Estúdio', 'Meus lançamentos', 'Meus Spotlight Banners', 'Biblioteca', 'Salvos', 'Minhas playlists', 'Artistas', 'Discografia', 'Premiações e festivais', 'Abrir Premiações', 'Indicar', 'Votação', 'Prêmios já ganhos (retroativo)', 'Inscrição em festival', 'App', 'Notificações', 'Canais oficiais', 'Guia de Sobrevivência', 'Onde ficou cada coisa', 'Beta test', 'Sair', 'build'].filter((t) => !textos.includes(t));
  rec(`${w}px Meu Império tem tudo da tela de hoje (grupos do protótipo)`, faltam.length === 0, faltam);
  rec(`${w}px Meu Império: jogador não vê o grupo Admin`, !/Gestão de usuários|Entrar como usuário/.test(textos));
  rec(`${w}px Meu Império: textos sem corte fora do lugar`, await semRolagemH(p));
  const salvos = pg.getByRole('button', { name: /^Salvos/ });
  await salvos.click(); await p.waitForTimeout(300);
  rec(`${w}px Salvos abre a lista (vazia: texto de hoje)`, (await salvos.getAttribute('aria-expanded')) === 'true' && await pg.getByText(/Nenhuma faixa salva ainda/).isVisible());
  const pls = pg.getByRole('button', { name: /^Minhas playlists/ });
  await pls.click(); await p.waitForTimeout(300);
  rec(`${w}px Minhas playlists abre (Crie sua primeira playlist + Ver todas)`, (await pls.getAttribute('aria-expanded')) === 'true' && (await pg.getByRole('link', { name: 'Crie sua primeira playlist' }).count()) === 1 && (await pg.getByRole('link', { name: 'Ver todas as playlists' }).count()) === 1);
  await pg.getByRole('button', { name: /^Beta test/ }).click(); await p.waitForTimeout(600);
  rec(`${w}px item Beta test abre a folha do selo BETA`, (await folhaAberta(p, 'Você está no Beta test')) === 1);
  await p.goBack(); await p.waitForTimeout(700);
  rec(`${w}px voltar fecha só a folha (Meu Império continua)`, (await p.locator('[role=dialog]').count()) === 0 && new URL(p.url()).pathname === '/perfil' && (await pg.count()) === 1);
  await pg.locator('header button').click(); await p.waitForTimeout(1000);
  rec(`${w}px "‹ Charts" volta para /charts`, new URL(p.url()).pathname === '/charts' && (await pg.count()) === 0, p.url());
  await p.goForward(); await p.waitForTimeout(1000);
  await pg.getByRole('link', { name: /^Ponto/ }).click(); await p.waitForTimeout(1200);
  rec(`${w}px item Ponto navega para /ponto`, new URL(p.url()).pathname === '/ponto' && (await pg.count()) === 0, p.url());
  await p.goBack(); await p.waitForTimeout(1000);
  rec(`${w}px voltar de /ponto volta ao Meu Império`, new URL(p.url()).pathname === '/perfil' && (await pg.count()) === 1);
  // Gerenciar abre o modal de vínculo de hoje POR CIMA da página (e usável); voltar fecha só ele.
  await pg.getByRole('button', { name: 'Gerenciar' }).click(); await p.waitForTimeout(700);
  const modal = await p.evaluate(() => { const m = document.querySelector('[role=dialog][aria-label="Vincular artista"]'); if (!m) return null; const c = m.firstElementChild.getBoundingClientRect(); const x = c.left + c.width / 2, y = c.top + c.height / 2; const el = document.elementFromPoint(x, y); const campo = m.querySelector('input, button'); const rc = campo && campo.getBoundingClientRect(); return { emCima: m.contains(el), campoEmCima: !!campo && m.contains(document.elementFromPoint(rc.left + rc.width / 2, rc.top + rc.height / 2)) }; });
  rec(`${w}px Gerenciar abre o modal de vínculo por cima do Meu Império (usável)`, modal && modal.emCima && modal.campoEmCima, modal);
  await p.goBack(); await p.waitForTimeout(800);
  rec(`${w}px voltar fecha só o modal de vínculo (fica no Meu Império)`, (await p.locator('[role=dialog][aria-label="Vincular artista"]').count()) === 0 && new URL(p.url()).pathname === '/perfil' && (await pg.count()) === 1);
  await pg.getByRole('button', { name: /(Adicionar|Vincular)$/ }).click(); await p.waitForTimeout(700);
  rec(`${w}px Adicionar também abre o modal por cima`, await p.evaluate(() => { const m = document.querySelector('[role=dialog][aria-label="Vincular artista"]'); const c = m && m.firstElementChild.getBoundingClientRect(); return !!m && m.contains(document.elementFromPoint(c.left + c.width / 2, c.top + 20)); }));
  await p.locator('[role=dialog][aria-label="Vincular artista"] button').first().click(); await p.waitForTimeout(800);
  rec(`${w}px fechar o modal pelo X não deixa entrada órfã (voltar sai do Meu Império)`, (await p.locator('[role=dialog][aria-label="Vincular artista"]').count()) === 0 && await (async () => { await p.goBack(); await p.waitForTimeout(1000); return new URL(p.url()).pathname !== '/perfil'; })(), p.url());
  await p.goForward(); await p.waitForTimeout(1000);
  await foto(p, `meu-imperio-${w}.png`);
  await p.context().close();
}
{
  // Direto em /perfil (sem tela embaixo): "‹ Início" leva ao Início.
  const p = await novaPagina(360, BETA); await ir(p, '/perfil');
  const pg = p.locator('section[aria-label="Meu Império"]');
  const rot = (await pg.locator('header button').innerText()).trim();
  await pg.locator('header button').click(); await p.waitForTimeout(1000);
  rec('360px /perfil direto: "‹ Início" leva ao Início', rot === 'Início' && new URL(p.url()).pathname === '/', { rot, url: p.url() });
  await p.context().close();
}
{
  // Admin: grupo Admin com Entrar como usuário (formulário de hoje), Gestão de usuários, Uso do app, Beta test.
  const p = await novaPagina(360, BETA, { admin: true }); await ir(p, '/perfil');
  const pg = p.locator('section[aria-label="Meu Império"]');
  const t = await pg.innerText();
  const faltam = ['Admin', 'Beta test (reportes e chave)', 'Uso do app', 'Entrar como usuário', 'Gestão de usuários', 'Banners do Catálogo', 'Programação da Empire TV', 'Painel do catálogo'].filter((x) => !t.includes(x));
  rec('admin 360px Meu Império com o grupo Admin completo', faltam.length === 0, faltam);
  await pg.getByRole('button', { name: /^Entrar como usuário/ }).click(); await p.waitForTimeout(300);
  rec('admin: Entrar como usuário abre o campo e o botão Entrar', await pg.getByPlaceholder('usuário do jogador').isVisible() && (await pg.getByRole('button', { name: 'Entrar', exact: true }).count()) === 1);
  await p.context().close();
}
{
  // Versão anterior: /perfil continua a tela de hoje (sem página empilhada).
  const p = await novaPagina(360, ANTERIOR); await ir(p, '/perfil');
  rec('anterior 360px /perfil sem a página do Beta, com Premiações e Sair de hoje', (await p.locator('section[aria-label="Meu Império"]').count()) === 0 && await p.getByText('Premiações', { exact: true }).isVisible() && (await p.getByRole('button', { name: 'Sair' }).count()) === 1);
  await p.context().close();
}

// Vendo como: faixa de 32 px; fileira e conteúdo descem junto.
for (const w of [360, 1024]) {
  const p = await novaPagina(w, BETA, { vendoComo: true }); await ir(p, '/tv');
  const g = await p.evaluate((f) => {
    const h = document.querySelector('header').getBoundingClientRect();
    const fb = document.querySelector(f).parentElement.parentElement.getBoundingClientRect();
    const sala = [...document.querySelectorAll('#app-scroll .fixed')].find((x) => x.getBoundingClientRect().height > 0);
    return { hH: h.height, hB: h.bottom, filT: fb.top, filB: fb.bottom, salaT: sala && sala.getBoundingClientRect().top, padT: parseFloat(getComputedStyle(document.getElementById('app-scroll')).paddingTop), faixa: /Vendo como @/.test(document.querySelector('header').innerText) };
  }, FILEIRA);
  rec(`${w}px Vendo como: topo 58+32 (com a borda), fileira logo abaixo (na rolagem), sala da TV abaixo da fileira`, g.faixa && Math.round(g.hH) === 90 && Math.abs(g.filT - g.hB) <= 1 && g.padT === 90 && g.salaT != null && Math.abs(g.salaT - g.filB) <= 1, g);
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

// ===================== Fase 1c: Início do Beta =====================
const DIR_1C = FOTOS ? join(FOTOS, 'beta-inicio') : '';
if (DIR_1C) execSync(`mkdir -p "${DIR_1C}"`);
const foto1c = (p, nome, clip) => DIR_1C ? p.screenshot({ path: join(DIR_1C, nome), ...(clip ? { clip } : {}) }) : null;
// Programa da TV de hoje, no horário de Brasília.
const brt = new Date(Date.now() - 3 * 3600e3);
const dd = (n) => String(n).padStart(2, '0');
const hojeBr = `${dd(brt.getUTCDate())}/${dd(brt.getUTCMonth() + 1)}/${brt.getUTCFullYear()}`;
const horaBr = `${dd(brt.getUTCHours())}:${dd(brt.getUTCMinutes())}`;
const TV_NO_AR = [{ id: 'p1', titulo: 'Programa Teste no Ar', data: hojeBr, horario: horaBr, ao_vivo: true, finalizado: false, espectadores: 23 }];
const TV_FORA_DO_AR = [{ id: 'p2', titulo: 'Programa Teste Depois', data: hojeBr, horario: '23:59', ao_vivo: false, finalizado: false }];
// Fase V: cronômetro em cartão (relógio em SVG, sem emoji): "Semana dd/mm – dd/mm" + "fecha em …".
const RE_CRONO = /^Semana \d{2}\/\d{2} – \d{2}\/\d{2} \| fecha em (\d+d \d{2}h \d{2}min|\d{2}:\d{2}:\d{2})$/;
const cronometro = (p) => p.evaluate(() => { const e = document.querySelector('#app-scroll [data-cronometro-semana]'); if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { texto: `${e.querySelector('span').textContent.trim()} | ${e.querySelector('b').textContent.replace(/\s+/g, ' ').trim()}`, relogio: !!e.querySelector('svg'), emoji: /⏱/.test(e.textContent), bg: cs.backgroundColor, raio: cs.borderTopLeftRadius, h: Math.round(r.height), inteiro: [...e.querySelectorAll('span, b')].every((x) => x.scrollWidth <= x.clientWidth + 0.5 && x.getBoundingClientRect().right <= r.right + 0.5), t: r.top, l: r.left, r: r.right, vis: r.width > 0 && r.height > 0 }; });
// Topos (px) das peças da Início, na ordem em que devem aparecer.
const posInicio = (p) => p.evaluate(() => {
  const sc = document.getElementById('app-scroll');
  const t = (e) => (e ? Math.round(e.getBoundingClientRect().top + sc.scrollTop) : null);
  const porTexto = (txt) => [...sc.querySelectorAll('*')].find((e) => e.children.length === 0 && e.textContent.trim().startsWith(txt));
  const faixa = [...sc.querySelectorAll('a[href="/tv"]')].find((a) => /Ao vivo/i.test(a.textContent) && /Entrar/.test(a.textContent));
  const crono = sc.querySelector('[data-cronometro-semana]');
  return {
    ola: t(porTexto('Olá,')),
    spotlight: t(porTexto('Banner Teste')),
    presave: t(porTexto('Pre-save Teste')),
    faixa: t(faixa),
    crono: t(crono),
    cabecalho: t(sc.querySelector('header')),
    lancamentos: t(document.getElementById('lancamentos-recentes-h')),
  };
});
const crescente = (xs) => xs.every((x, i) => i === 0 || (x !== null && xs[i - 1] !== null && x > xs[i - 1]));

for (const w of [360, 1024]) {
  // Início: banners no topo, faixa Ao vivo e cronômetro.
  {
    const p = await novaPagina(w, BETA, { tv: TV_NO_AR, banners: true });
    await ir(p, '/'); await p.waitForTimeout(800);
    const pos = await posInicio(p);
    rec(`1c ${w}px Início (protótipo): Olá › Spotlight › Pre-save › Ao vivo › cronômetro › Lançamentos`, crescente([pos.ola, pos.spotlight, pos.faixa, pos.crono, pos.lancamentos]) && pos.presave === pos.spotlight, pos);
    // Prateleira única com TODOS os Spotlight e Pre-save ativos (2 + 2 no fixture).
    const prat = await p.evaluate(() => { const g = document.querySelector('#app-scroll [aria-label="Destaques"]'); if (!g) return null; return { itens: [...g.children].map((b) => b.querySelector('b').textContent.trim()), tops: [...g.children].map((b) => Math.round(b.getBoundingClientRect().top)), larg: [...g.children].map((b) => Math.round(b.getBoundingClientRect().width)), capa: (() => { const c = g.querySelector('button > span'); const r = c.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), getComputedStyle(c).borderTopLeftRadius]; })() }; });
    rec(`1c ${w}px banners numa prateleira só: 2 Spotlight + 2 Pre-save lado a lado (300×120, raio 18)`, prat && prat.itens.length === 4 && /^Banner Teste ·/.test(prat.itens[0]) && /^Banner Teste Dois ·/.test(prat.itens[1]) && /^Pre-save Teste ·/.test(prat.itens[2]) && /^Pre-save Teste Dois ·/.test(prat.itens[3]) && new Set(prat.tops).size === 1 && prat.larg.every((x) => x === 300) && prat.capa[0] === 300 && prat.capa[1] === 120 && prat.capa[2] === '18px', prat);
    // Selo de nível ao lado do "Olá" (função de hoje).
    const nivelTxt = await p.evaluate(() => { const o = [...document.querySelectorAll('#app-scroll p')].find((e) => e.textContent.startsWith('Olá,')); return o && o.parentElement.textContent; });
    rec(`1c ${w}px "Olá" com o nível ao lado (Nv 7 · Estrela em ascensão)`, nivelTxt && /Nv 7 · Estrela em ascensão/.test(nivelTxt), nivelTxt);
    const faixa = p.locator('#app-scroll a[href="/tv"]').filter({ hasText: 'Entrar' });
    const ft = (await faixa.count()) ? (await faixa.first().innerText()).replace(/\s+/g, ' ') : null;
    rec(`1c ${w}px faixa Ao vivo com o programa e "Entrar"`, ft && /Ao vivo/i.test(ft) && /Programa Teste no Ar/.test(ft) && /Entrar/.test(ft), ft);
    rec(`1c ${w}px faixa Ao vivo mostra "· 23 assistindo"`, ft && /· 23 assistindo/.test(ft), ft);
    const umaLinha = (await faixa.count()) ? await faixa.first().evaluate((a) => { const spans = [...a.querySelectorAll('span')].filter((e) => !e.classList.contains('sr-only')); const conta = spans.find((e) => /assistindo/.test(e.textContent)); const tops = spans.map((e) => Math.round(e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2)); return { conta: conta && conta.scrollWidth <= conta.clientWidth + 1, tops }; }) : null;
    rec(`1c ${w}px faixa Ao vivo em uma linha e contagem inteira`, umaLinha && umaLinha.conta && Math.max(...umaLinha.tops) - Math.min(...umaLinha.tops) <= 2, umaLinha);
    const fb = (await faixa.count()) ? await faixa.first().boundingBox() : null;
    rec(`1c ${w}px faixa Ao vivo: alvo ≥ 40 px e sem texto cortado fora`, fb && fb.height >= 40, fb);
    const visual = (await faixa.count()) ? await faixa.first().evaluate((a) => { const cs = getComputedStyle(a); const ent = [...a.querySelectorAll('span')].find((e) => e.textContent.trim() === 'Entrar'); const ce = getComputedStyle(ent); return { bg: cs.backgroundColor, raio: cs.borderTopLeftRadius, h: Math.round(a.getBoundingClientRect().height), entrarBg: ce.backgroundColor, entrarH: Math.round(ent.getBoundingClientRect().height) }; }) : null;
    rec(`1c ${w}px faixa Ao vivo no cartão neutro (#0f172a, raio 12, 48 px) com "Entrar" roxo de 32 px`, visual && visual.bg === 'rgb(15, 23, 42)' && visual.raio === '12px' && visual.h === 48 && visual.entrarBg === 'rgb(149, 122, 248)' && visual.entrarH === 32, visual);
    const c = await cronometro(p);
    rec(`1c ${w}px cronômetro na Início em cartão com relógio (sem emoji): "Semana dd/mm – dd/mm" + "fecha em …", sem "…" (34 px numa linha ou 2 linhas)`, c && c.vis && RE_CRONO.test(c.texto) && c.relogio && !c.emoji && c.bg === 'rgb(15, 23, 42)' && c.raio === '12px' && (c.h === 34 || c.h > 34) && c.inteiro, c);
    rec(`1c ${w}px Início sem rolagem horizontal`, await semRolagemH(p));
    await foto1c(p, `inicio-${w}-ao-vivo.png`);
    await faixa.first().click(); await p.waitForTimeout(1200);
    rec(`1c ${w}px "Entrar" leva a /tv`, new URL(p.url()).pathname === '/tv', p.url());
    await p.context().close();
  }
  {
    const p = await novaPagina(w, BETA, { tv: TV_FORA_DO_AR, banners: true });
    await ir(p, '/'); await p.waitForTimeout(800);
    const n = await p.locator('#app-scroll a[href="/tv"]').filter({ hasText: 'Entrar' }).count();
    const aoVivo = await p.evaluate(() => [...document.querySelectorAll('#app-scroll span')].some((e) => e.textContent.trim().toLowerCase() === 'ao vivo'));
    rec(`1c ${w}px sem programa no ar (ao_vivo: false) a faixa some`, n === 0 && !aoVivo, { n, aoVivo });
    const pos = await posInicio(p);
    rec(`1c ${w}px sem faixa: Olá › banners › cronômetro › Lançamentos`, crescente([pos.ola, pos.spotlight, pos.crono, pos.lancamentos]) && pos.presave === pos.spotlight, pos);
    // Seções do painel: ordem padrão = a do protótipo (charts antes de Próximos eventos, Social e Imprensa no fim).
    const ids = (pp) => pp.evaluate(() => [...document.querySelectorAll('#app-scroll h2[id]')].map((h) => h.id));
    const padrao = await ids(p);
    rec(`1c ${w}px ordem padrão das seções = protótipo`, padrao.join() === 'meus-artistas-h,lancamentos-recentes-h,billboard-h,platforms-h,proximos-eventos-h,ultimas-postagens-h,acervo-recente-h', padrao);
    // Meus artistas (protótipo): entre o cronômetro e Lançamentos; círculos de 96; toque abre a página do artista.
    const ma = await p.evaluate(() => { const g = document.querySelector('#app-scroll [aria-label="Meus artistas"]'); const h = document.getElementById('meus-artistas-h'); const crono = document.querySelector('#app-scroll [data-cronometro-semana]'); const lanc = document.getElementById('lancamentos-recentes-h'); if (!g || !h) return null; const f = g.querySelector('a > *'); const r = f.getBoundingClientRect(); return { nomes: [...g.querySelectorAll('a b')].map((b) => b.textContent.trim()), hrefs: [...g.querySelectorAll('a')].map((a) => decodeURIComponent(a.getAttribute('href'))), foto: [Math.round(r.width), Math.round(r.height), getComputedStyle(f).borderTopLeftRadius], ordem: crono.getBoundingClientRect().top < h.getBoundingClientRect().top && h.getBoundingClientRect().top < lanc.getBoundingClientRect().top, gerenciar: [...h.parentElement.querySelectorAll('a')].map((a) => a.getAttribute('href')) }; });
    rec(`1c ${w}px "Meus artistas" com os artistas do jogador (96 px redondos), entre cronômetro e Lançamentos, "Gerenciar" → Meu Império`, ma && ma.nomes.join() === 'Artista Teste,Artista Dois' && ma.hrefs.join() === '/artistas/Artista Teste,/artistas/Artista Dois' && ma.foto[0] === 96 && ma.foto[1] === 96 && (ma.foto[2] === '50%' || parseFloat(ma.foto[2]) >= 48) && ma.ordem && ma.gerenciar.includes('/perfil'), ma);
    await p.locator('#app-scroll [aria-label="Meus artistas"] a').first().click(); await p.waitForTimeout(1200);
    rec(`1c ${w}px toque no artista abre a página dele`, decodeURIComponent(new URL(p.url()).pathname) === '/artistas/Artista Teste', p.url());
    await p.goBack(); await p.waitForTimeout(1500);
    // Toque nos banners: Spotlight abre o tópico do Fórum; Pre-save abre a campanha (como hoje).
    // O Fórum tira o id da URL depois de abrir o tópico: guarda as URLs por onde passou.
    const urls = []; const marcar = (f) => { if (f === p.mainFrame()) urls.push(f.url()); }; p.on('framenavigated', marcar);
    await p.locator('#app-scroll [aria-label="Destaques"] button').nth(1).click(); await p.waitForTimeout(1200);
    p.off('framenavigated', marcar);
    const uS = new URL(urls.find((x) => x.includes('/empire-play/forum')) || p.url());
    rec(`1c ${w}px toque no Spotlight abre o tópico (/empire-play/forum?tab=albuns&id=7)`, uS.pathname === '/empire-play/forum' && ['7', '"7"'].includes(uS.searchParams.get('id')) && uS.searchParams.get('tab') === 'albuns', urls);
    await p.goBack(); await p.waitForTimeout(1500);
    await p.locator('#app-scroll [aria-label="Destaques"] button').nth(3).click(); await p.waitForTimeout(1200);
    rec(`1c ${w}px toque no Pre-save abre a campanha (/empire-play/presave/ps2)`, new URL(p.url()).pathname === '/empire-play/presave/ps2', p.url());
    await p.goBack(); await p.waitForTimeout(1500);
    await foto1c(p, `inicio-${w}-sem-ao-vivo.png`);

    // Selo neutro (cinza, sem âmbar).
    const selo = await p.evaluate(() => { const bt = document.querySelector('header button[aria-label="Beta test: abrir opções"]'); const s = bt && bt.querySelector('span'); if (!s) return null; const cs = getComputedStyle(s); return { cls: s.className, bg: cs.backgroundColor, cor: cs.color, borda: cs.borderTopColor }; });
    rec(`1c ${w}px selo BETA neutro: sem bg-amber, fundo transparente`, selo && !/amber/.test(selo.cls) && /rgba\(0, 0, 0, 0\)|transparent/.test(selo.bg), selo);
    await foto1c(p, `selo-${w}.png`, { x: 0, y: 0, width: w, height: 64 });

    // Painéis da lupa e do sino logo abaixo do topo (58 + 8), não abaixo da fileira.
    const hB = await p.evaluate(() => document.querySelector('header').getBoundingClientRect().bottom);
    await p.locator('header button[aria-label="Pesquisar"]').click(); await p.waitForTimeout(600);
    const lupa = await p.evaluate(() => { const d = [...document.querySelectorAll('[role=dialog]')].find((e) => e.querySelector('[cmdk-input]')); return d && Math.round(d.getBoundingClientRect().top); });
    // O topo tem 58 px (com a borda); o painel começa em --casca-topo-barra (58) + 8.
    rec(`1c ${w}px painel da lupa começa em 58 + 8 (logo abaixo do topo)`, lupa === 66, { lupa, hB });
    const lupaLivre = await p.evaluate(() => { const d = [...document.querySelectorAll('[role=dialog]')].find((e) => e.querySelector('[cmdk-input]')); if (!d) return null; const r = d.getBoundingClientRect(); return [0.25, 0.5, 0.75].map((f) => d.contains(document.elementFromPoint(r.left + r.width * f, r.top + 12))); });
    rec(`1c ${w}px painel da lupa não fica embaixo da fileira`, lupaLivre && lupaLivre.every(Boolean), lupaLivre);
    await foto1c(p, `painel-lupa-${w}.png`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(500);
    // Fase V: o sino abre a página Notificações do protótipo (por cima do topo), não mais o painel.
    const sino = p.locator('header button[aria-label="Notificações"], header button[aria-label$="notificações não lidas"]');
    if (await sino.count()) {
      const antesSino = await estadoHist(p);
      await sino.first().click(); await p.waitForTimeout(700);
      const pgN = p.locator('section[aria-label="Notificações"]');
      const gN = await p.evaluate(() => { const s = document.querySelector('section[aria-label="Notificações"]'); if (!s) return null; const r = s.getBoundingClientRect(); return { t: r.top, cobre: s.contains(document.elementFromPoint(r.left + r.width / 2, 30)), voltar: s.querySelector('header button').textContent.trim() }; });
      rec(`1c ${w}px sino abre a página Notificações por cima do topo ("‹ Início")`, gN && gN.t === 0 && gN.cobre && gN.voltar === 'Início', gN);
      rec(`1c ${w}px Notificações: "Marcar todas como lidas" e "Configurar"`, (await pgN.getByRole('button', { name: 'Marcar todas como lidas' }).count()) === 1 && (await pgN.getByRole('button', { name: 'Configurar', exact: true }).count()) === 1);
      rec(`1c ${w}px Notificações: vazio mostra o texto de hoje e "Receber no celular"`, await pgN.getByText(/Nenhuma notificação ainda/).isVisible() && (await pgN.getByRole('button', { name: 'Receber no celular' }).count()) === 1);
      await pgN.getByRole('button', { name: 'Configurar', exact: true }).click(); await p.waitForTimeout(700);
      const pgC = p.locator('section[aria-label="Configurar notificações"]');
      rec(`1c ${w}px Configurar abre a configuração de hoje ("O que receber no celular", 3 chaves)`, (await pgC.count()) === 1 && await pgC.getByText('O que receber no celular').isVisible() && (await pgC.getByRole('switch').count()) === 3);
      await p.goBack(); await p.waitForTimeout(700);
      rec(`1c ${w}px voltar na configuração volta à lista de Notificações`, (await pgN.count()) === 1 && (await pgC.count()) === 0);
      await p.goBack(); await p.waitForTimeout(700);
      const depoisSino = await estadoHist(p);
      rec(`1c ${w}px voltar de novo fecha só a página (mesma URL)`, (await pgN.count()) === 0 && depoisSino.path === antesSino.path && depoisSino.search === antesSino.search, { antesSino, depoisSino });
      await sino.first().click(); await p.waitForTimeout(700);
      await pgN.locator('header button').click(); await p.waitForTimeout(700);
      rec(`1c ${w}px "‹ Início" fecha a página sem sobrar entrada (voltar sai da Início só depois)`, (await pgN.count()) === 0 && (await estadoHist(p)).path === antesSino.path);
      await foto1c(p, `pagina-notificacoes-${w}.png`);
    } else rec(`1c ${w}px sino no topo`, false, 'sem botão do sino');
    if (w === 360) {
      // Tela cheia z-[60] dentro da tela (como o zoom de foto da TV e a confirmação
      // do Fórum): cobre o topo e a fileira do Início.
      await p.keyboard.press('Escape'); await p.waitForTimeout(400);
      const cobre = await p.evaluate(() => {
        const cont = document.getElementById('app-scroll');
        const d = document.createElement('div');
        d.id = 'teste-tela-cheia'; d.className = 'fixed inset-0 z-[60]';
        cont.appendChild(d);
        const pts = [[window.innerWidth - 4, 4], [window.innerWidth / 2, 28], [window.innerWidth - 4, 58 + 20]];
        const r = pts.map(([x, y]) => document.elementFromPoint(x, y) === d);
        d.remove();
        return r;
      });
      rec(`1c 360px tela cheia z-[60] fica por cima do topo e da fileira`, cobre.every(Boolean), cobre);
    }
    await p.context().close();
  }

  // Ordem escolhida pelo admin (painel Empire Admin) vale inteira no Beta; desligada some.
  {
    const p = await novaPagina(w, BETA, { flags: { order: ['acervoRecente', 'topPlataformas', 'meusArtistas', 'billboard'], sections: { billboard: { enabled: false } } } });
    await ir(p, '/'); await p.waitForTimeout(800);
    const ordem = await p.evaluate(() => [...document.querySelectorAll('#app-scroll h2[id]')].map((h) => h.id));
    rec(`1c ${w}px ordem do admin respeitada (Imprensa › Plataformas › Social), Global 100 desligado some e sem artistas some "Meus artistas"`, ordem.join() === 'lancamentos-recentes-h,acervo-recente-h,platforms-h,ultimas-postagens-h,proximos-eventos-h', ordem);
    await p.context().close();
  }

  // Cronômetro em /charts e /ponto; Premiações em /awards.
  {
    const p = await novaPagina(w, BETA);
    for (const rota of ['/charts', '/ponto']) {
      await ir(p, rota);
      const c = await cronometro(p);
      rec(`1c ${w}px cronômetro em ${rota} no formato certo`, c && c.vis && RE_CRONO.test(c.texto) && c.l >= 0 && c.r <= w + 0.5, c);
      await foto1c(p, `cronometro-${w}${rota.replace('/', '-')}.png`);
    }
    await ir(p, '/awards');
    const aw = await p.evaluate(() => {
      const sc = document.getElementById('app-scroll');
      const h2 = (txt) => [...sc.querySelectorAll('h2')].find((e) => e.textContent.trim() === txt);
      const ab = h2('Abertas agora'); const seus = h2('Seus prêmios'); const vitr = h2('Awards');
      // Cada grupo é o primeiro .p-group depois do título, na ordem do documento.
      const grupoDepois = (t) => t && [...sc.querySelectorAll('.p-group')].find((g) => t.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING);
      const lista = (g) => (g ? [...g.querySelectorAll('a')].map((a) => ({ txt: a.querySelector('b').textContent.trim(), href: a.getAttribute('href'), h: Math.round(a.getBoundingClientRect().height) })) : []);
      const links = lista(grupoDepois(ab));
      const seusLink = lista(grupoDepois(seus));
      return { ab: ab && ab.getBoundingClientRect().top, seus: seus && seus.getBoundingClientRect().top, vit: vitr && vitr.getBoundingClientRect().top, links, seusLink };
    });
    const esperado = [['Indicar', '/premiacoes/indicar'], ['Votação', '/premiacoes/votacao'], ['Inscrição em festival', '/festivais/inscricao']];
    rec(`1c ${w}px /awards "Abertas agora" com os 3 links`, aw.links.length === 3 && esperado.every(([t, h], i) => aw.links[i].txt.startsWith(t) && aw.links[i].href === h) && aw.links.every((l) => l.h >= 40), aw.links);
    rec(`1c ${w}px /awards "Seus prêmios" abaixo de Abertas e da vitrine (ordem do protótipo)`, aw.ab !== null && aw.vit > aw.ab && aw.seus > aw.vit && aw.seusLink.length === 1 && aw.seusLink[0].href === '/premiacoes', aw);
    rec(`1c ${w}px /awards rótulos inteiros`, (await cortados(p, '#app-scroll .p-group')).length === 0, await cortados(p, '#app-scroll .p-group'));
    await foto1c(p, `awards-${w}.png`);
    await p.context().close();
  }

  // Boas-vindas: abre sozinha, Começar → POST, não volta ao recarregar nem numa aba nova.
  {
    const posts = [];
    const NOVO = { ...BETA, boasVindasVistas: false };
    const p = await novaPagina(w, NOVO, { posts });
    await ir(p, '/');
    rec(`1c ${w}px boas-vindas abre sozinha com boasVindasVistas: false`, (await folhaAberta(p, 'Bem-vindo ao Beta test')) === 1);
    rec(`1c ${w}px boas-vindas: rótulos inteiros`, (await cortados(p, '[role=dialog]')).length === 0, await cortados(p, '[role=dialog]'));
    const botoes = await p.locator('[role=dialog] button').evaluateAll((bs) => bs.map((x) => ({ t: (x.getAttribute('aria-label') || x.textContent).trim().slice(0, 30), h: Math.round(x.getBoundingClientRect().height) })));
    rec(`1c ${w}px boas-vindas: alvos ≥ 40 px`, botoes.every((x) => x.h >= 40), botoes);
    await foto1c(p, `boas-vindas-${w}.png`);
    const antes = await estadoHist(p);
    await p.getByRole('button', { name: 'Começar no Beta' }).click(); await p.waitForTimeout(900);
    const depois = await estadoHist(p);
    rec(`1c ${w}px "Começar no Beta" fecha a folha sem mudar a URL`, depois.dialogos === 0 && depois.path === antes.path, { antes, depois });
    rec(`1c ${w}px "Começar no Beta" dispara 1 POST /api/beta/boas-vindas`, posts.length === 1, posts);
    await p.reload(); await p.waitForTimeout(1800);
    rec(`1c ${w}px boas-vindas não volta ao recarregar`, (await p.locator('[role=dialog]').count()) === 0 && posts.length === 1, posts.length);
    const p2 = await p.context().newPage(); await ir(p2, '/');
    rec(`1c ${w}px boas-vindas não volta numa aba nova (servidor já marca vista)`, (await p2.locator('[role=dialog]').count()) === 0 && posts.length === 1, posts.length);
    await p.context().close();
  }

  // Voltar do navegador fecha só a folha; não reabre na sessão; Meu Império reabre.
  {
    const posts = [];
    const p = await novaPagina(w, { ...BETA, boasVindasVistas: false }, { posts, falharBoasVindas: true });
    await ir(p, '/charts');
    rec(`1c ${w}px boas-vindas abre sozinha também fora da Início (/charts)`, (await folhaAberta(p, 'Bem-vindo ao Beta test')) === 1);
    const antes = await estadoHist(p);
    await p.goBack(); await p.waitForTimeout(800);
    const depois = await estadoHist(p);
    rec(`1c ${w}px voltar do navegador fecha só a boas-vindas (mesma URL)`, depois.dialogos === 0 && depois.path === antes.path && depois.search === antes.search, { antes, depois });
    rec(`1c ${w}px fechar pelo voltar também marca vista (POST)`, posts.length === 1, posts.length);
    // POST falhou (500): não reabre na sessão, nem navegando nem recarregando.
    await p.locator(`${NAV} a`).filter({ hasText: 'Início' }).first().click(); await p.waitForTimeout(1200);
    rec(`1c ${w}px POST falhou: não reabre navegando na sessão`, (await p.locator('[role=dialog]').count()) === 0);
    await p.reload(); await p.waitForTimeout(1800);
    rec(`1c ${w}px POST falhou: não reabre ao recarregar (sessão + pendente)`, (await p.locator('[role=dialog]').count()) === 0, { posts: posts.length });
    rec(`1c ${w}px POST que falhou é reenviado na próxima abertura`, posts.length === 2, posts.length);
    // Meu Império › Onde ficou cada coisa reabre só a lista, sem novo POST
    // (o reenvio pendente ao carregar /perfil é contado antes do toque).
    await ir(p, '/perfil');
    const nPosts = posts.length;
    const item = p.getByRole('button', { name: 'Onde ficou cada coisa' });
    rec(`1c ${w}px Meu Império tem "Onde ficou cada coisa"`, (await item.count()) === 1);
    if (await item.count()) {
      await item.scrollIntoViewIfNeeded(); await item.click(); await p.waitForTimeout(700);
      const n = await folhaAberta(p, 'Onde ficou cada coisa');
      const semBotoes = (await p.locator('[role=dialog]').getByRole('button', { name: 'Começar no Beta' }).count()) === 0;
      rec(`1c ${w}px "Onde ficou cada coisa" reabre a folha (só a lista, sem os botões)`, n === 1 && semBotoes, { n, semBotoes });
      await foto1c(p, `onde-ficou-${w}.png`);
      const a2 = await estadoHist(p);
      await p.goBack(); await p.waitForTimeout(800);
      const d2 = await estadoHist(p);
      rec(`1c ${w}px voltar fecha só a reaberta (fica em /perfil)`, d2.dialogos === 0 && d2.path === a2.path && d2.path === '/perfil', { a2, d2 });
      rec(`1c ${w}px reabrir pelo Meu Império não faz POST`, posts.length === nPosts, posts.length);
    }
    await p.context().close();
  }
}

// Boas-vindas só depois de carregar: cache diz "não vista", servidor (atrasado) diz "vista" → nunca abre.
{
  const p = await novaPagina(360, { ...BETA, boasVindasVistas: false }, { servidor: BETA, atrasoEstado: 2500 });
  await p.goto(BASE + '/'); await p.waitForTimeout(1200);
  const cedo = await p.locator('[role=dialog]').count();
  await p.waitForTimeout(2500);
  const tarde = await p.locator('[role=dialog]').count();
  rec('1c 360px boas-vindas espera o estado do servidor (cache "não vista", servidor "vista": não abre)', cedo === 0 && tarde === 0, { cedo, tarde });
  await p.context().close();
}
{
  const p = await novaPagina(360, { ...BETA, boasVindasVistas: false }, { atrasoEstado: 2500 });
  await p.goto(BASE + '/'); await p.waitForTimeout(1200);
  const cedo = await p.locator('[role=dialog]').count();
  await p.waitForTimeout(2500);
  const tarde = await folhaAberta(p, 'Bem-vindo ao Beta test');
  rec('1c 360px boas-vindas só abre depois que o estado chega do servidor', cedo === 0 && tarde === 1, { cedo, tarde });
  await p.context().close();
}
// Vendo como: não abre.
{
  const posts = [];
  const p = await novaPagina(360, { ...BETA, boasVindasVistas: false }, { vendoComo: true, posts });
  await ir(p, '/'); await p.waitForTimeout(800);
  rec('1c 360px Vendo como: boas-vindas não abre e não faz POST', (await p.locator('[role=dialog]').count()) === 0 && posts.length === 0, posts.length);
  await p.context().close();
}

// Fase V · Início › Turnês: cada bloco e ação de hoje tem lugar no Beta.
{
  const p = await novaPagina(360, BETA, { turnes: true });
  await ir(p, '/tours'); await p.waitForTimeout(800);
  const t = await p.evaluate(() => {
    const sc = document.getElementById('app-scroll');
    const h2s = [...sc.querySelectorAll('h2')].map((e) => e.textContent.trim());
    const minha = sc.querySelector('[data-bloco="minha-turne"]');
    const href = (el) => [...el.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    return {
      h2s,
      acao: !!minha && [...minha.querySelectorAll('a')].some((a) => a.textContent.includes('Fazer a ação do dia')),
      arrecadado: !!minha && /Arrecadado/.test(minha.textContent) && /sold out/.test(minha.textContent),
      missoes: minha ? minha.querySelectorAll('[data-bloco="missoes"] a').length : 0,
      missoesTexto: minha ? /Suas próximas missões/.test(minha.textContent) && /Qualquer ação = sold out/.test(minha.textContent) : false,
      noticias: sc.querySelectorAll('[data-bloco="noticias"] a').length,
      noticiaHref: href(sc.querySelector('[data-bloco="noticias"]') || sc).filter((h) => h && h.includes('central-noticias')).length,
      finalizadas: sc.querySelectorAll('[data-bloco="finalizadas"] a').length,
      rentaveis: sc.querySelectorAll('[data-bloco="rentaveis"] a').length,
      alturas: [...sc.querySelectorAll('a')].map((a) => Math.round(a.getBoundingClientRect().height)).filter((h) => h > 0 && h < 40).length,
    };
  });
  rec('turnês 360px blocos na ordem do protótipo', JSON.stringify(t.h2s) === JSON.stringify(['Minha turnê', 'Em andamento', 'Notícias das turnês', 'Finalizadas', 'Mais rentáveis']), t.h2s);
  rec('turnês 360px "Minha turnê" tem Fazer a ação do dia, Arrecadado e sold outs', t.acao && t.arrecadado, t);
  rec('turnês 360px próximas missões dentro do cartão (2 shows, "Qualquer ação = sold out")', t.missoes === 2 && t.missoesTexto, t);
  rec('turnês 360px notícias (3 de 4 + Ver mais), cada uma abre a Central da turnê', t.noticias === 3 && t.noticiaHref === 3, t);
  rec('turnês 360px Finalizadas e Mais rentáveis listam as turnês', t.finalizadas === 3 && t.rentaveis === 5, t);
  rec('turnês 360px Em andamento lista as outras turnês (não a minha)', (await p.locator('#app-scroll a[href*="Kai%20Moreau"], #app-scroll a[href*="Kai Moreau"]').count()) >= 2);
  const pa = await p.evaluate(() => {
    const sc = document.getElementById('app-scroll');
    const linhas = [...sc.querySelectorAll('a')].filter((a) => a.textContent.includes('Kingdom Tour'));
    return { porte: linhas.length > 0 && linhas[0].textContent.includes('Arena'), minhaPorte: sc.querySelector('[data-bloco="minha-turne"]').textContent.includes('Estádio'), vivos: sc.querySelectorAll('[data-selo="ao-vivo"]').length, vivoNaFinalizada: !!sc.querySelector('[data-bloco="finalizadas"] [data-selo="ao-vivo"]') };
  });
  rec('turnês 360px porte no subtítulo e selo "Ao vivo" só nas turnês em andamento (cartão + 2 linhas)', pa.porte && pa.minhaPorte && pa.vivos === 3 && !pa.vivoNaFinalizada, pa);
  await p.getByRole('button', { name: /Ver mais \(1\)/ }).click();
  rec('turnês 360px "Ver mais" mostra a 4ª notícia', (await p.locator('#app-scroll [data-bloco="noticias"] a').count()) === 4);
  await p.getByRole('button', { name: 'Ver todas' }).click();
  rec('turnês 360px Mais rentáveis "Ver todas" mostra o ranking inteiro (6 turnês)', (await p.locator('#app-scroll [data-bloco="rentaveis"] a').count()) === 6);
  rec('turnês 360px textos inteiros', (await cortados(p, '#app-scroll')).length === 0, await cortados(p, '#app-scroll'));
  rec('turnês 360px sem rolagem horizontal', await semRolagemH(p));
  await p.getByRole('button', { name: 'Nova turnê' }).click(); await p.waitForTimeout(500);
  rec('turnês 360px "Nova turnê" abre o formulário de criar', (await p.getByText(/Criar|Nova turnê|Escolha/i).count()) > 1);
  await foto1c(p, 'turnes-360.png');
  await p.context().close();
}
// Versão anterior em /tours: segue a tela de hoje.
{
  const p = await novaPagina(360, ANTERIOR, { turnes: true });
  await ir(p, '/tours'); await p.waitForTimeout(800);
  rec('turnês anterior 360px segue a tela de hoje (Empire Tours + Central/Finalizados/Mais Rentáveis)', (await p.getByText('Empire Tours', { exact: true }).count()) === 1 && (await p.getByRole('button', { name: 'Mais Rentáveis' }).count()) === 1 && (await p.getByText('Minha turnê', { exact: true }).count()) === 0);
  await p.context().close();
}

// Versão anterior em 360: nada da 1c; ordem da Início igual à de hoje.
{
  const posts = [];
  const p = await novaPagina(360, { ...ANTERIOR, boasVindasVistas: false }, { tv: TV_NO_AR, banners: true, posts });
  await ir(p, '/'); await p.waitForTimeout(800);
  rec('1c anterior 360px sem cronômetro na Início', (await cronometro(p)) === null);
  rec('1c anterior 360px sem faixa Ao vivo', (await p.locator('#app-scroll a[href="/tv"]').filter({ hasText: 'Entrar' }).count()) === 0);
  rec('1c anterior 360px sem folha de boas-vindas (nem POST)', (await p.locator('[role=dialog]').count()) === 0 && posts.length === 0);
  const pos = await posInicio(p);
  rec('1c anterior 360px ordem de hoje: cabeçalho › banners › Lançamentos', crescente([pos.cabecalho, pos.spotlight, pos.presave, pos.lancamentos]), pos);
  await foto1c(p, 'anterior-360-inicio.png');
  for (const rota of ['/charts', '/ponto']) { await ir(p, rota); rec(`1c anterior 360px sem cronômetro em ${rota}`, (await cronometro(p)) === null); }
  await ir(p, '/awards');
  rec('1c anterior 360px /awards sem "Abertas agora" nem "Seus prêmios"', (await p.getByText('Abertas agora', { exact: true }).count()) === 0 && (await p.getByText('Seus prêmios', { exact: true }).count()) === 0);
  await foto1c(p, 'anterior-360-awards.png');
  await p.context().close();
}

// Fase V: a versão anterior não pode mudar de visual. Captura /, /charts e
// /social na versão anterior (360×800, dados de exemplo fixos, relógio parado,
// animações desligadas) e compara pixel a pixel com a captura-base guardada em
// fixtures/anterior-base/ (gerada antes de mexer no CSS do Beta). Falha se mais
// de 0,5 % dos pixels mudar. Para gerar a base de novo (só quando a mudança na
// versão anterior for de propósito): GERAR_BASE=1 node scripts/navegador/beta-casca.mjs
{
  const PASTA_BASE = join(AQUI, 'fixtures', 'anterior-base');
  const GERAR = process.env.GERAR_BASE === '1';
  const TOLERANCIA = 0.005;
  const SEM_ANIMACAO = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important}';
  const HORA = new Date('2026-11-25T15:00:00-03:00');
  const TV_BASE = [{ id: 'p1', titulo: 'Programa Teste no Ar', data: '25/11/2026', horario: '15:00', ao_vivo: true, finalizado: false, espectadores: 23 }];
  // Fração de pixels diferentes entre dois PNG (canal com diferença > 8 conta).
  const comparador = await (await b.newContext()).newPage();
  const fracaoDiferente = (a, c) => comparador.evaluate(async ([a, c]) => {
    const carregar = (src) => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error('png inválido')); i.src = 'data:image/png;base64,' + src; });
    const [ia, ic] = await Promise.all([carregar(a), carregar(c)]);
    if (ia.width !== ic.width || ia.height !== ic.height) return { fracao: 1, motivo: `tamanho ${ia.width}x${ia.height} × ${ic.width}x${ic.height}` };
    const px = (i) => { const cv = document.createElement('canvas'); cv.width = i.width; cv.height = i.height; const g = cv.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; };
    const da = px(ia), dc = px(ic); let n = 0;
    for (let k = 0; k < da.length; k += 4) if (Math.abs(da[k] - dc[k]) > 8 || Math.abs(da[k + 1] - dc[k + 1]) > 8 || Math.abs(da[k + 2] - dc[k + 2]) > 8) n++;
    return { fracao: n / (da.length / 4), pixels: n };
  }, [a.toString('base64'), c.toString('base64')]);
  if (GERAR) mkdirSync(PASTA_BASE, { recursive: true });
  for (const [nome, rota] of [['inicio', '/'], ['charts', '/charts'], ['social', '/social']]) {
    // banners: 'base' = os dados de exemplo de quando a captura-base foi gerada.
    const p = await novaPagina(360, ANTERIOR, { tv: TV_BASE, banners: 'base', charts: true, hora: HORA });
    await p.goto(BASE + rota);
    await p.addStyleTag({ content: SEM_ANIMACAO });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(2500);
    const png = await p.screenshot({ animations: 'disabled', caret: 'hide' });
    const arq = join(PASTA_BASE, `${nome}.png`);
    if (GERAR) { writeFileSync(arq, png); console.log('INFO captura-base gravada', arq); }
    else if (!existsSync(arq)) rec(`anterior 360px ${rota} igual à captura-base (falta ${arq}; gerar com GERAR_BASE=1)`, false);
    else {
      const d = await fracaoDiferente(readFileSync(arq), png);
      rec(`anterior 360px ${rota} igual à captura-base (≤ 0,5 % de pixels diferentes)`, d.fracao <= TOLERANCIA, { ...d, fracao: Math.round(d.fracao * 10000) / 100 + '%' });
      if (d.fracao > TOLERANCIA && FOTOS) writeFileSync(join(FOTOS, `anterior-base-${nome}-agora.png`), png);
    }
    await p.context().close();
  }
  await comparador.context().close();
}

await b.close();
const falhas = results.filter((r) => !r.ok);
console.log(`\n${results.length - falhas.length}/${results.length} passaram`);
if (falhas.length) { console.log('FALHOU'); for (const f of falhas) console.log(' -', f.name); process.exit(1); }
console.log('OK');
