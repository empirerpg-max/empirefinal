// Conferência no navegador da casca nova do Beta (fase 1b, Task 9).
// Clica em TODA entrada da casca (5 abas, Criar inteiro, Meu Império, barra
// lateral, fileiras do Início/Social, links diretos, ☰ da versão anterior) e
// confere: URL certa, nenhuma tela de erro/404, 0 erro de console e tela com
// conteúdo. Mais: medidas (rolagem lateral, sobreposição, alvos de 44 px,
// texto cortado), Vendo como, sino, troca beta ⇄ anterior com música tocando
// e texto digitado.
//
// Uso:
//   1. bun run build
//   2. bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//   3. node scripts/navegador/casca-beta.mjs
//      opcional: BASE=http://localhost:8799  FOTOS=pasta (capturas)  DSF=2 (escala das capturas)
//                SO=anterior,layout,abas,criar,imperio,lateral,fileiras,links,vendo,sino,troca,erro (só essas partes)
//
// Saída: tabela em scripts/navegador/saida/casca-beta-resultado.md e um print
// por falha em scripts/navegador/saida/falhas/ (a pasta saida/ não vai para o git,
// só a tabela).
//
// Como os outros roteiros (beta-test-base.mjs): login falso no localStorage,
// /api/* respondido aqui (dados mínimos), qualquer host fora do localhost
// bloqueado — nada sai para a internet. "Failed to load resource:
// net::ERR_FAILED" é o bloqueio desses hosts (fontes/imagens de fora), não
// erro do app, e não conta.

import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';

async function carregarPlaywright() {
  try { return await import('playwright'); }
  catch { const g = execSync('npm root -g').toString().trim(); return createRequire(join(g, 'noop.js'))('playwright'); }
}
const { chromium } = await carregarPlaywright();
const BASE = process.env.BASE || 'http://localhost:8799';
const FOTOS = process.env.FOTOS || '';
const DSF = Number(process.env.DSF || 1);
const SO = (process.env.SO || '').split(',').filter(Boolean);
const quer = (s) => !SO.length || SO.includes(s);
const AQUI = dirname(fileURLToPath(import.meta.url));
const SAIDA = join(AQUI, 'saida');
const FALHAS = join(SAIDA, 'falhas');
rmSync(FALHAS, { recursive: true, force: true });
mkdirSync(FALHAS, { recursive: true });
if (FOTOS) mkdirSync(FOTOS, { recursive: true });

const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const results = [];
let secao = '';
let nFalha = 0;
/** Registra um passo; na falha, guarda um print da página (se houver). */
async function rec(p, nome, ok, ev) {
  ok = !!ok;
  let print = '';
  if (!ok && p) {
    nFalha++;
    print = `falhas/${String(nFalha).padStart(3, '0')}-${nome.replace(/[^\wÀ-ſ-]+/g, '-').slice(0, 70)}.png`;
    await p.screenshot({ path: join(SAIDA, print) }).catch(() => { print = ''; });
  }
  results.push({ secao, nome, ok, ev: ok ? '' : JSON.stringify(ev ?? '').slice(0, 300), print });
  console.log(ok ? 'PASS' : 'FAIL', `[${secao}]`, nome, ok || ev === undefined ? '' : JSON.stringify(ev).slice(0, 400));
}
const foto = async (p, nome) => { if (FOTOS) await p.screenshot({ path: join(FOTOS, nome) }); };

// ---------------------------------------------------------------- dados falsos
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
/** WAV de 60 s de silêncio (8 kHz, 8 bits, mono): o <audio> toca de verdade. */
function wav(seg = 60) {
  const n = 8000 * seg; const buf = Buffer.alloc(44 + n, 128);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(8000, 24);
  buf.writeUInt32LE(8000, 28); buf.writeUInt16LE(1, 32); buf.writeUInt16LE(8, 34); buf.write('data', 36); buf.writeUInt32LE(n, 40);
  return buf;
}
const WAV = wav();
const FAIXA = { titulo: 'Faixa de Teste', artistas: 'Artista Teste', drive_url: '/teste-audio.wav', capa_url: '', duracao: '1:00' };
const PLAYLIST = { id: 'pl1', titulo: 'Minha playlist', owner: 'nova.valente', telegram_id: 'admin-teste', descricao: '', capa_url: '', tracks: [FAIXA, { ...FAIXA, titulo: 'Outra faixa' }] };
const ESTADOS = {
  beta: { modo: 'todos', podeVer: true, podeVoltar: true, versao: 'beta', boasVindasVistas: true },
  anterior: { modo: 'todos', podeVer: true, podeVoltar: true, versao: 'anterior', boasVindasVistas: true },
  desligado: { modo: 'desligado', podeVer: false, podeVoltar: false, versao: 'anterior', boasVindasVistas: true },
};

/**
 * Página nova. versao: 'beta' | 'anterior' | 'desligado' (estado do /api/beta/estado).
 * O POST /api/beta/escolha muda o estado (troca de versão de verdade, sem recarregar).
 */
async function novaPagina({ width = 390, height = 800, versao = 'beta', admin = true, impersonar = false, fonte130 = false,
  reduzir = false, naoLidas = 3, perfis = false, dsf = DSF } = {}) {
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: dsf, reducedMotion: reduzir ? 'reduce' : 'no-preference' });
  await ctx.addInitScript(({ adm, imp, f130 }) => {
    try {
      if (!sessionStorage.getItem('__t9_login_feito')) {
        sessionStorage.setItem('__t9_login_feito', '1');
        localStorage.setItem('empire_login_user', JSON.stringify(adm
          ? { id: 'admin-teste', usuario: 'nova.valente', nome: 'Nova Valente', tipoPerfil: 'Admin', aniversario: '12/03' }
          : { id: 'jogador-teste', usuario: 'joao.jogador', nome: 'João', tipoPerfil: 'Jogador' }));
        localStorage.setItem('empire_session_token', JSON.stringify('x'));
        if (imp) localStorage.setItem('empire_admin_impersonate_backup', JSON.stringify({ login: { id: 'admin-teste', usuario: 'nova.valente', tipoPerfil: 'Admin' }, token: 'x' }));
      }
    } catch {}
    if (f130) document.addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style'); s.textContent = 'html{font-size:130% !important}'; document.head.appendChild(s);
    });
  }, { adm: admin, imp: impersonar, f130: fonte130 });
  const p = await ctx.newPage();
  p.estado = { ...ESTADOS[versao] };
  p.erros = [];
  p.on('pageerror', (e) => p.erros.push('pageerror: ' + e.message.slice(0, 200)));
  p.on('console', (m) => { if (m.type() === 'error') p.erros.push('console: ' + m.text().slice(0, 200)); });
  await p.route('**/*', (r) => {
    const req = r.request(); const u = new URL(req.url());
    if (u.hostname !== 'localhost') return r.abort();
    const json = (o) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    const pth = u.pathname;
    if (pth === '/teste-audio.wav') return r.fulfill({ status: 200, contentType: 'audio/wav', body: WAV });
    if (pth === '/api/beta/estado') return json({ ok: true, ...p.estado });
    if (pth === '/api/beta/escolha') { const v = req.postDataJSON().versao; p.estado = { ...p.estado, versao: v }; return json({ ok: true, versao: v }); }
    if (pth === '/api/notificacoes') return json({ success: true, data: { items: [], unreadCount: naoLidas } });
    if (pth === '/api/artistas/meus-nomes') return json({ success: true, data: ['Artista Teste'] });
    if (pth === '/api/user/nivel') return json({ success: true, data: { prestigioAtual: 120, nivelAtual: { nivel: 2, fase: 'Ascensão', nome: 'Promessa', badge: '', prestigio: 100 }, proximoNivel: { nivel: 3, fase: 'Ascensão', nome: 'Estrela', badge: '', prestigio: 300 }, progresso: 0.4 } });
    if (pth === '/api/salvos') return json([FAIXA]);
    if (pth === '/api/playlists') return json([PLAYLIST]);
    if (pth === '/api/playlists/pl1') return json(PLAYLIST);
    if (pth === '/api/premiacoes/performance/pendentes') return json({ success: true, data: [] });
    if (pth === '/api/social/posts') return json([]);
    if (pth === '/api/empire-play/musicas') return json({ success: true, data: [{ id: 'abc', title: 'Tópico de Teste', artist: 'Artista Teste', telegramTopicId: 'abc' }] });
    if (perfis && pth === '/api/social/perfis') return json([{ telegramId: 'Todos', artista: 'Perfil Teste', rede: 'Instagram', handle: 'teste', foto: '' }]);
    if (pth.startsWith('/api/')) return json({});
    if (u.hostname === 'localhost' && /\.(png|jpe?g|webp)$/.test(pth) && pth.startsWith('/api')) return r.fulfill({ status: 200, contentType: 'image/png', body: PNG });
    return r.continue();
  });
  return p;
}
const fechar = (p) => p.context().close();

// ---------------------------------------------------------------- ajudantes
const loc = (p) => p.evaluate(() => location.pathname + location.search);
/** Erros reais desde a marca (o bloqueio de hosts de fora não conta). */
const errosDesde = (p, m = 0, extra = null) => p.erros.slice(m).filter((e) => !/Failed to load resource: net::ERR_FAILED/.test(e) && !(extra && extra.test(e)));
const ir = async (p, rota, ms = 1600) => { await p.goto(BASE + rota); await p.waitForTimeout(ms); };
/** Tela carregou: sem "Algo deu errado"/404 e com conteúdo no #app-scroll. */
const telaOk = (p) => p.evaluate(() => {
  const t = document.body.innerText;
  const s = document.getElementById('app-scroll');
  const conteudo = (s ? s.innerText : t).replace(/\s+/g, ' ').trim();
  return { erro: /Algo deu errado|Página não encontrada|Essa tela não carregou/.test(t), tam: conteudo.length, inicio: conteudo.slice(0, 80) };
});
/** Confere uma tela aberta por um clique: URL, sem erro, com conteúdo, sem erro no console. */
async function conferir(p, nome, urlEsperada, marca, { minimo = 15, extraErro = null } = {}) {
  const url = await loc(p);
  const t = await telaOk(p);
  const erros = errosDesde(p, marca, extraErro);
  const urlOk = typeof urlEsperada === 'function' ? urlEsperada(url) : urlEsperada instanceof RegExp ? urlEsperada.test(url) : url === urlEsperada;
  await rec(p, `${nome} → ${urlEsperada instanceof RegExp ? urlEsperada.source : typeof urlEsperada === 'function' ? 'URL esperada' : urlEsperada}`, urlOk && !t.erro && t.tam >= minimo && erros.length === 0, { url, ...t, erros });
}
const semRolagemH = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.body.scrollWidth <= window.innerWidth && (() => { const s = document.getElementById('app-scroll'); return !s || s.scrollWidth <= s.clientWidth; })());
const abaAtiva = (p) => p.evaluate(() => [...document.querySelectorAll('nav[aria-label="Abas"] a[aria-current="page"]')].map((a) => a.textContent.trim()).filter(Boolean));
const tamanhoDe = (w) => (w >= 1000 ? 'computador' : w >= 700 ? 'tablet' : 'celular');
async function abrirCriar(p, w) {
  if (w < 1000) await p.click('header button[aria-label="Criar"]');
  else await p.locator('aside button', { hasText: 'Criar' }).first().click();
  await p.waitForSelector('[role=dialog][aria-label="Criar"]');
  await p.waitForTimeout(350);
}
const estadoHist = (p) => p.evaluate(() => ({ url: location.pathname + location.search, over: history.state?.__overlays || null, folha: !!document.querySelector('[role=dialog]'), len: history.length }));
const ROTULO_ABA = { inicio: 'Início', catalogo: 'Catálogo', forum: 'Fórum', charts: 'Charts', social: 'Social' };
const ABAS = [['inicio', '/'], ['catalogo', '/empire-play'], ['forum', '/empire-play/forum'], ['charts', '/charts'], ['social', '/social']];
/** Toque numa aba da navegação da casca (barra, trilho ou lateral). */
async function tocarAba(p, id) {
  await p.locator(`nav[aria-label="Abas"] a[href="${ABAS.find((a) => a[0] === id)[1]}"]`).first().click();
  await p.waitForTimeout(1300);
}

// =================================================================== 1. versão anterior
if (quer('anterior')) {
  secao = 'Versão anterior';
  // jogador comum com a chave desligada e admin na anterior: casca de hoje em todas as larguras
  for (const [quem, versao, admin] of [['jogador comum (chave desligada)', 'desligado', false], ['admin na versão anterior', 'anterior', true]]) {
    for (const [w, f130] of [[320], [360], [390], [768], [1300], [390, true]]) {
      const p = await novaPagina({ width: w, versao, admin, fonte130: !!f130 });
      const m = p.erros.length;
      await ir(p, '/');
      const r = await p.evaluate(() => ({
        menu: !!document.querySelector('button[aria-label="Abrir menu"]'),
        classeBeta: document.documentElement.classList.contains('casca-beta') || !!document.querySelector('.casca-beta'),
        topoBeta: !!document.querySelector('header button[aria-label="Criar"], nav[aria-label="Abas"], aside[aria-label="Navegação"]'),
        navAntiga: !!document.querySelector('nav[aria-label="Navegação principal"]'),
        fileira: /Para você/.test(document.body.innerText),
        pad: parseFloat(getComputedStyle(document.getElementById('app-scroll')).paddingTop),
        rem: parseFloat(getComputedStyle(document.documentElement).fontSize),
        fonte: getComputedStyle(document.body).fontFamily,
      }));
      // Topo de hoje: 4rem; + a faixa "Versão anterior" (32 px) para quem pode ver o Beta.
      const padOk = Math.abs(r.pad - (4 * r.rem + (versao === 'anterior' ? 32 : 0))) < 0.5;
      await rec(p, `${quem} ${w}px${f130 ? ' texto 130%' : ''}: ☰ e barra de hoje, nada do Beta`, r.menu && r.navAntiga && !r.classeBeta && !r.topoBeta && !r.fileira && padOk && !/Geist/.test(r.fonte), r);
      await rec(p, `${quem} ${w}px${f130 ? ' 130%' : ''}: sem rolagem lateral e sem erro`, (await semRolagemH(p)) && errosDesde(p, m).length === 0, errosDesde(p, m));
      if (w === 390 && !f130 && !admin) await foto(p, 'anterior-jogador-390.png');
      await fechar(p);
    }
  }
  // ☰: cada item abre a tela dele (admin na anterior, 390)
  const MENU = [['Acesso Rápido', '/acesso-rapido'], ['Empire Artists', '/artistas?filter=all', 'Empire Studio'], ['Discografia', '/empire-play/albuns', 'Empire Studio'], ['Playlists', '/empire-play/playlists', 'Empire Studio'], ['Market', '/market', 'Negócios'], ['Guia de Sobrevivência', '/tutorial']];
  for (const [rot, url, cat] of MENU) {
    const p = await novaPagina({ width: 390, versao: 'anterior' });
    await ir(p, '/'); const m = p.erros.length;
    await p.click('button[aria-label="Abrir menu"]'); await p.waitForTimeout(500);
    if (cat) { await p.locator('button', { hasText: new RegExp(cat, 'i') }).first().click(); await p.waitForTimeout(400); }
    await p.locator('a', { hasText: new RegExp(rot, 'i') }).first().click(); await p.waitForTimeout(1500);
    await conferir(p, `☰ ${rot}`, url, m);
    await rec(p, `☰ ${rot}: menu fechou`, !(await p.locator('button[aria-label="Fechar menu"]').count()));
    await fechar(p);
  }
  {
    const p = await novaPagina({ width: 390, versao: 'anterior' });
    await ir(p, '/');
    await p.click('button[aria-label="Abrir menu"]'); await p.waitForTimeout(500);
    await p.locator('button', { hasText: /^Sair$/i }).click(); await p.waitForTimeout(2000);
    const r = await p.evaluate(() => ({ login: localStorage.getItem('empire_login_user'), txt: document.body.innerText.slice(0, 120) }));
    await rec(p, '☰ Sair: limpa o login e recarrega', !r.login, r);
    await fechar(p);
  }
  // barra de baixo de hoje: cada item abre a tela
  const BARRA = [['Início', '/'], ['Catálogo', '/empire-play'], ['Tour', '/tours'], ['Empire TV', '/tv'], ['Charts', '/charts'], ['Ponto', '/ponto'], ['Social', '/social'], ['Acervo', '/acervo'], ['Perfil', '/perfil'], ['Criar', '/empire-play/gestao']];
  {
    const p = await novaPagina({ width: 390, versao: 'anterior' });
    await ir(p, '/perfil');
    for (const [rot, url] of BARRA) {
      const m = p.erros.length;
      const alvo = rot === 'Criar' ? p.locator('nav[aria-label="Navegação principal"] a[aria-label="Criar"]') : p.locator('nav[aria-label="Navegação principal"] a', { hasText: new RegExp(`^${rot}$`, 'i') });
      await alvo.first().click(); await p.waitForTimeout(1500);
      await conferir(p, `barra de hoje: ${rot}`, (u) => u.split('?')[0] === url, m);
    }
    await fechar(p);
  }
  // telas da anterior sem peças do Beta
  for (const rota of ['/', '/perfil', '/social', '/acervo', '/charts']) {
    const p = await novaPagina({ width: 390, versao: 'anterior' });
    const m = p.erros.length;
    await ir(p, rota, 2000);
    const r = await p.evaluate(() => ({
      fileiraBeta: !!document.querySelector('[data-scroll-item="tv"], [data-scroll-item="imprensa"]'),
      grupos: /Premiações e festivais/.test(document.body.innerText),
      geist: /Geist/.test(getComputedStyle(document.body).fontFamily),
      topoBeta: !!document.querySelector('header button[aria-label="Criar"]'),
    }));
    await rec(p, `anterior ${rota}: sem fileira/Meu Império/Geist/topo do Beta`, !r.fileiraBeta && !r.grupos && !r.geist && !r.topoBeta, r);
    await conferir(p, `anterior ${rota} abre`, (u) => u.split('?')[0] === rota, m);
    await fechar(p);
  }
}

// =================================================================== 2. medidas do Beta
if (quer('layout')) {
  secao = 'Medidas do Beta';
  for (const [w, f130] of [[320], [360], [390], [768], [1300], [390, true]]) {
    const tag = `${w}px${f130 ? ' texto 130%' : ''}`;
    for (const rota of ['/', '/acervo', '/perfil']) {
      const p = await novaPagina({ width: w, fonte130: !!f130 });
      const m = p.erros.length;
      await ir(p, rota, 1800);
      await rec(p, `${tag} ${rota}: sem rolagem horizontal`, await semRolagemH(p), await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]));
      if (rota === '/') {
        const med = await p.evaluate(() => {
          const caixa = (e) => { const r = e.getBoundingClientRect(); return { n: (e.getAttribute('aria-label') || e.textContent).trim().slice(0, 24), l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
          const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
          const topo = [...document.querySelectorAll('header a, header button')].filter(vis).map(caixa);
          const nav = [...document.querySelectorAll('nav[aria-label="Abas"] a, aside a, aside button')].filter(vis).map(caixa);
          const sobre = (L) => { const o = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], c = L[j]; if (a.l < c.r - 0.5 && c.l < a.r - 0.5 && a.t < c.b - 0.5 && c.t < a.b - 0.5) o.push([a.n, c.n]); } return o; };
          const rotulos = [...document.querySelectorAll('nav[aria-label="Abas"] a span.truncate')].map((s) => ({ t: s.textContent, fs: parseFloat(getComputedStyle(s).fontSize), corta: s.scrollWidth > s.clientWidth + 0.5 }));
          const nome = [...document.querySelectorAll('header span')].find((s) => /^Empire\s*Hub$/i.test(s.textContent.trim()));
          return { topo, nav, sobreTopo: sobre(topo), sobreNav: sobre(nav), pequenos: [...topo, ...nav].filter((c) => c.w < 43.5 || c.h < 43.5), dentro: topo.every((c) => c.l >= -0.5 && c.r <= innerWidth + 0.5), rotulos, nomeVisivel: !!nome && nome.getBoundingClientRect().width > 0, larguraTopo: document.querySelector('header').getBoundingClientRect().width };
        });
        await rec(p, `${tag}: topo sem botões sobrepostos e dentro da tela (${med.topo.length} botões)`, med.topo.length >= 4 && med.sobreTopo.length === 0 && med.dentro, med.sobreTopo);
        await rec(p, `${tag}: barra/trilho/lateral sem itens sobrepostos (${med.nav.length} itens)`, med.nav.length >= 5 && med.sobreNav.length === 0, med.sobreNav);
        await rec(p, `${tag}: todo botão do topo/barra/lateral ≥ 44×44`, med.pequenos.length === 0, med.pequenos);
        if (w < 1000) await rec(p, `${tag}: rótulos da barra/trilho inteiros e ≤ 11,5 px`, med.rotulos.length === 5 && med.rotulos.every((r) => !r.corta && r.fs <= 11.5), med.rotulos);
        if (w < 1000) await rec(p, `${tag}: "EMPIRE HUB" só com topo ≥ 420 px`, med.nomeVisivel === (med.larguraTopo >= 420), { nome: med.nomeVisivel, larguraTopo: med.larguraTopo });
        const nav = await p.evaluate(() => ({ barra: !!document.querySelector('nav[aria-label="Abas"].fixed.inset-x-0'), trilho: !!document.querySelector('nav[aria-label="Abas"].w-\\[92px\\]'), lateral: document.querySelector('aside[aria-label="Navegação"]')?.getBoundingClientRect().width || 0, esquerda: getComputedStyle(document.querySelector('.casca-beta')).getPropertyValue('--casca-esquerda').trim() }));
        const cursor = await p.evaluate(() => [...document.querySelectorAll('header button, aside button')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => getComputedStyle(e).cursor));
        await rec(p, `${tag}: botões do topo/lateral com cursor de mãozinha`, cursor.length > 0 && cursor.every((c) => c === 'pointer'), cursor);
        const t = tamanhoDe(w);
        await rec(p, `${tag}: navegação de ${t}`, t === 'celular' ? nav.barra && !nav.trilho && !nav.lateral : t === 'tablet' ? nav.trilho && !nav.barra && !nav.lateral : nav.lateral === 240 && !nav.barra && !nav.trilho, nav);
        if (w === 1300) {
          const cont = await p.evaluate(() => { const s = document.getElementById('app-scroll'); const filho = s.querySelector('main') || s.firstElementChild; return Math.round(filho.getBoundingClientRect().width); });
          await rec(p, `${tag}: conteúdo ≤ ~1100 px`, cont <= 1110, { cont });
        }
      }
      const cortado = await p.evaluate(() => [...document.querySelectorAll('[data-scroll-item]')].flatMap((it) => [it, ...it.querySelectorAll('*')]).filter((e) => e.children.length === 0 && e.textContent.trim() && (e.scrollWidth > e.clientWidth + 0.5 || getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth)).map((e) => e.textContent.trim()));
      await rec(p, `${tag} ${rota}: nenhum texto cortado nas fileiras (ScrollRow)`, cortado.length === 0, cortado);
      await rec(p, `${tag} ${rota}: sem erro no console`, errosDesde(p, m).length === 0, errosDesde(p, m));
      if (FOTOS && rota === '/' && [320, 390, 768, 1300].includes(w)) await foto(p, `beta-${w}${f130 ? '-130' : ''}.png`);
      await fechar(p);
    }
  }
}

// =================================================================== 3. abas
if (quer('abas')) {
  secao = 'Abas';
  // Review Focus 3: rota → aba marcada
  const ROTAS = [
    ['/', 'inicio'], ['/tv', 'inicio'], ['/tours', 'inicio'], ['/empire-play', 'catalogo'], ['/empire-play/playlists/pl1', 'catalogo'],
    ['/artistas/Artista%20Teste', 'catalogo'], ['/empire-play/forum', 'forum'], ['/charts', 'charts'], ['/social', 'social'], ['/acervo', 'social'],
    ['/perfil', null], ['/empire-play/gestao', null], ['/empire-play/gestao-presave', null], ['/ponto', null], ['/market', null], ['/market/leilao', null],
    ['/premiacoes/votacao', null], ['/premiacoes/indicar', null], ['/beta-admin', null], ['/tutorial', null], ['/acoes/tour', null],
  ];
  for (const w of [390, 768, 1300]) {
    const p = await novaPagina({ width: w });
    for (const [rota, aba] of ROTAS) {
      const m = p.erros.length;
      await ir(p, rota, 1500);
      const a = await abaAtiva(p);
      await rec(p, `${w}px ${decodeURI(rota)} marca ${aba ? ROTULO_ABA[aba] : 'nenhuma aba'}`, aba ? a.length === 1 && a[0] === ROTULO_ABA[aba] : a.length === 0, a);
      await conferir(p, `${w}px ${decodeURI(rota)} abre`, (u) => u.split('?')[0] === decodeURI(rota) || u.split('?')[0] === rota, m);
    }
    await fechar(p);
  }
  // tocar cada aba; tocar a ativa sobe ao topo; memória do Catálogo
  for (const w of [320, 390, 768, 1300]) {
    const p = await novaPagina({ width: w });
    await ir(p, '/perfil');
    for (const [id, para] of ABAS) {
      const m = p.erros.length;
      await tocarAba(p, id);
      await conferir(p, `${w}px toque em ${ROTULO_ABA[id]}`, (u) => u.split('?')[0] === para, m);
      const a = await abaAtiva(p);
      await rec(p, `${w}px ${ROTULO_ABA[id]} fica marcada`, a.length === 1 && a[0] === ROTULO_ABA[id], a);
    }
    // aba ativa → topo
    await tocarAba(p, 'inicio');
    const desceu = await p.evaluate(() => { const s = document.getElementById('app-scroll'); s.scrollTop = 600; return s.scrollTop; });
    await p.waitForTimeout(200);
    await tocarAba(p, 'inicio');
    await p.waitForTimeout(600);
    const topo = await p.evaluate(() => document.getElementById('app-scroll').scrollTop);
    await rec(p, `${w}px tocar a aba ativa leva o #app-scroll ao topo`, desceu > 0 && topo === 0, { desceu, topo });
    // Catálogo → playlist, Início, Catálogo volta à playlist
    await tocarAba(p, 'catalogo');
    await p.evaluate(() => { history.pushState({}, '', '/empire-play/playlists/pl1'); dispatchEvent(new PopStateEvent('popstate', { state: history.state })); });
    await p.waitForTimeout(1500);
    const naPlaylist = await loc(p);
    await tocarAba(p, 'inicio');
    await tocarAba(p, 'catalogo');
    await rec(p, `${w}px Catálogo → playlist, Início, Catálogo volta à playlist`, naPlaylist === '/empire-play/playlists/pl1' && (await loc(p)) === '/empire-play/playlists/pl1', { naPlaylist, agora: await loc(p) });
    await fechar(p);
  }
}

// =================================================================== 4. Criar
const G = '/empire-play/gestao';
const txt = (p) => p.evaluate(() => document.body.innerText);
const tituloForm = (t) => async (p) => (await p.locator('h2', { hasText: new RegExp('^' + t + '$', 'i') }).count()) > 0 && !(await txt(p)).includes('CENTRAL DO GRAVADOR');
const temTexto = (re) => async (p) => re.test(await txt(p));
const ITENS_CRIAR = [
  { id: 'musica', url: `${G}?tab=musica`, ok: tituloForm('Nova Música') },
  { id: 'video', url: `${G}?tab=video`, ok: tituloForm('Novo Vídeo') },
  { id: 'album-registrar', via: 'album', url: `${G}?tab=album`, ok: async (p) => (await tituloForm('Novo Álbum')(p)) && /Ativar →/i.test(await txt(p)) },
  { id: 'album-substituir', via: 'album', url: `${G}?tab=album&acao=substituir`, ok: async (p) => (await tituloForm('Novo Álbum')(p)) && await p.evaluate(() => { const s = [...document.querySelectorAll('span')].find((e) => e.textContent === 'Substituir nos Charts'); return !!s && s.parentElement.className.includes('border-emerald-500 '); }) },
  { id: 'album-retroativo', via: 'album', url: `${G}?tab=album&acao=retroativo`, ok: async (p) => (await tituloForm('Novo Álbum')(p)) && /Ativado ✓/i.test(await txt(p)) && /DATA REAL DE LANÇAMENTO/i.test(await txt(p)) },
  { id: 'presave-nova', via: 'presave', url: '/empire-play/gestao-presave?aba=nova', ok: async (p) => p.locator('h2', { hasText: 'Nova campanha de pre-save' }).isVisible() },
  { id: 'presave-minhas', via: 'presave', url: '/empire-play/gestao-presave?aba=minhas', ok: async (p) => (await p.locator('#minhas-campanhas').count()) === 1 },
  { id: 'post', url: '/social?novo=1', ok: temTexto(/Lançar Hype/i), perfis: true },
  { id: 'faixa-album', url: `${G}?acao=faixa-album`, ok: async (p) => p.locator('h2', { hasText: 'Lançar Faixa de Álbum' }).isVisible() },
  { id: 'editar', url: `${G}?acao=editar`, ok: temTexto(/EDITAR LANÇAMENTOS/), voltas: 2 },
  { id: 'antigo', mais: true, url: `${G}/album-antigo`, ok: async (p) => (await telaOk(p)).tam > 20 },
  { id: 'letra', mais: true, url: `${G}?acao=editar`, ok: temTexto(/EDITAR LANÇAMENTOS/), voltas: 2 },
  { id: 'performance', mais: true, url: `${G}?acao=performance`, ok: async (p) => p.locator('h3', { hasText: 'Performance Award' }).isVisible() },
  { id: 'noticia', mais: true, url: '/social?aba=News', ok: async (p) => p.locator('h2', { hasText: /Empire\s*News/ }).first().isVisible() },
  { id: 'revista', mais: true, url: '/acervo', ok: async (p) => p.evaluate(() => [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === 'Revistas')?.className.includes('text-primary-foreground')) },
  { id: 'entrevista', mais: true, url: '/acervo?aba=entrevistas', ok: async (p) => p.evaluate(() => [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === 'Entrevistas')?.className.includes('text-primary-foreground')) },
  { id: 'turne', mais: true, url: '/acoes/tour?nome=', ok: async (p) => (await telaOk(p)).tam > 20 },
  { id: 'playlist', mais: true, url: '/empire-play/playlists/nova', ok: async (p) => (await telaOk(p)).tam > 20 },
  { id: 'artista', mais: true, url: '/', ok: temTexto(/Gerenciar Artistas/), semRota: true },
  { id: 'banners', mais: true, url: `${G}?acao=banners`, ok: tituloForm('Banners do Catálogo') },
  { id: 'grade-tv', mais: true, url: `${G}?acao=empiretv`, ok: tituloForm('Gestão Empire TV') },
  { id: 'painel', mais: true, url: `${G}?acao=empiretv`, ok: tituloForm('Gestão Empire TV') },
];
if (quer('criar')) {
  secao = 'Criar';
  for (const w of [390, 768, 1300]) {
    for (const it of ITENS_CRIAR) {
      const p = await novaPagina({ width: w, perfis: !!it.perfis });
      await ir(p, '/');
      const origem = await loc(p);
      const m = p.erros.length;
      await abrirCriar(p, w);
      if (it.via) { await p.click(`[data-criar=${it.via}]`); await p.waitForTimeout(500); }
      if (it.mais) { await p.getByRole('button', { name: /Mais opções/ }).click(); await p.waitForTimeout(400); }
      await p.click(`[data-criar="${it.id}"]`);
      await p.waitForTimeout(2200);
      const okTela = await it.ok(p);
      const h = await estadoHist(p);
      const semFolhaCriar = (await p.locator('[role=dialog][aria-label="Criar"]').count()) === 0;
      await rec(p, `${w}px ${it.via ? it.via + ' › ' : it.mais ? 'Mais › ' : ''}${it.id}: URL ${it.url}, tela certa, folha fechada`, h.url === it.url && !!okTela && semFolhaCriar && !(await telaOk(p)).erro, { url: h.url, okTela, semFolhaCriar });
      if (!it.semRota) {
        for (let i = 0; i < (it.voltas || 1); i++) { await p.goBack(); await p.waitForTimeout(800); }
        const v = await estadoHist(p);
        await rec(p, `${w}px ${it.id}: ${it.voltas || 1} voltar → tela de origem sem folha`, v.url === origem && !v.folha && !(v.over && v.over.length), v);
      }
      await rec(p, `${w}px ${it.id}: sem erro no console`, errosDesde(p, m).length === 0, errosDesde(p, m));
      await fechar(p);
    }
    // ✕, Esc, Cinema em breve, Mais (13) com Só admin, subfolha ‹ Criar, voltar com subfolha
    const p = await novaPagina({ width: w });
    await ir(p, '/');
    const m = p.erros.length;
    await abrirCriar(p, w);
    if (w === 390) await foto(p, 'criar-390.png');
    await p.getByRole('button', { name: /Mais opções/ }).click(); await p.waitForTimeout(400);
    const cin = p.locator('[data-criar=cinema]');
    await rec(p, `${w}px Cinema desabilitado "em breve"`, (await cin.isDisabled()) && /em breve/.test(await cin.innerText()));
    await rec(p, `${w}px admin: Mais opções (13) com "Só admin"`, /Mais opções \(13\)|Menos opções/.test(await txt(p)) && (await p.getByText('Só admin', { exact: true }).isVisible()) && (await p.locator('[role=dialog] [data-criar]').count()) >= 13 + 6);
    const caixa = await p.locator('[role=dialog][aria-label="Criar"]').boundingBox();
    await rec(p, `${w}px folha ${w >= 700 ? 'centralizada ≤ 560 px' : 'na largura da tela'}`, w >= 700 ? caixa.width <= 560 && Math.abs(caixa.x + caixa.width / 2 - (w + (w >= 1000 ? 240 : 0) * 0) / 2) < 140 : Math.abs(caixa.width - w) < 1, caixa);
    await p.getByRole('button', { name: 'Fechar' }).click(); await p.waitForTimeout(600);
    let h = await estadoHist(p);
    await rec(p, `${w}px ✕ fecha sem entrada sobrando`, !h.folha && !(h.over && h.over.length), h);
    await abrirCriar(p, w); await p.keyboard.press('Escape'); await p.waitForTimeout(600);
    h = await estadoHist(p);
    await rec(p, `${w}px Esc fecha sem entrada sobrando`, !h.folha && !(h.over && h.over.length), h);
    await abrirCriar(p, w); await p.click('[data-criar=album]'); await p.waitForTimeout(500);
    const sub = await txt(p);
    await rec(p, `${w}px subfolha Novo álbum (Registrar, Substituir, Retroativo) com ‹ Criar`, /Registrar novo/.test(sub) && /Substituir nos Charts/.test(sub) && /Retroativo/.test(sub));
    await p.locator('[role=dialog]').getByRole('button', { name: 'Criar' }).click(); await p.waitForTimeout(500);
    await rec(p, `${w}px ‹ Criar volta à raiz`, await p.locator('[data-criar=musica]').isVisible());
    await p.click('[data-criar=presave]'); await p.waitForTimeout(500);
    await rec(p, `${w}px subfolha Pre-save com 2 itens`, (await p.locator('[data-criar=presave-nova]').isVisible()) && (await p.locator('[data-criar=presave-minhas]').isVisible()));
    await p.goBack(); await p.waitForTimeout(700);
    h = await estadoHist(p);
    await rec(p, `${w}px voltar com subfolha aberta fecha a folha e fica em /`, h.url === '/' && !h.folha && !(h.over && h.over.length), h);
    await rec(p, `${w}px ✕/Esc/subfolhas sem erro no console`, errosDesde(p, m).length === 0, errosDesde(p, m));
    await fechar(p);
  }
  // jogador comum: Mais opções sem os 3 de admin
  {
    const p = await novaPagina({ width: 390, admin: false });
    await ir(p, '/');
    await abrirCriar(p, 390);
    await p.getByRole('button', { name: /Mais opções/ }).click(); await p.waitForTimeout(400);
    const ids = await p.evaluate(() => [...document.querySelectorAll('[role=dialog] [data-criar]')].map((e) => e.dataset.criar));
    await rec(p, 'jogador comum: Mais opções (10), sem Banners/Grade da TV/Painel', /Mais opções \(10\)|Menos opções/.test(await txt(p)) && !ids.some((i) => ['banners', 'grade-tv', 'painel'].includes(i)) && !(await p.getByText('Só admin', { exact: true }).count()), ids);
    await fechar(p);
  }
}

// =================================================================== 5. Meu Império
if (quer('imperio')) {
  secao = 'Meu Império';
  const LINHAS = [
    ['Ponto', '/ponto'], ['Market', '/market'], ['Leilão', '/market/leilao'], ['Como ganhar prestígio', '/market/regras'],
    ['Meus lançamentos', `${G}?acao=editar`], ['Meus Spotlight Banners', G],
    ['Indicar', '/premiacoes/indicar'], ['Votação', '/premiacoes/votacao'], ['Prêmios já ganhos', '/premiacoes'], ['Inscrição em festival', '/festivais/inscricao'],
    ['Gestão de usuários', '/gestao-usuarios'], ['Uso do app', '/uso-do-app'], ['Beta test', '/beta-admin'], ['Banners', `${G}?acao=banners`],
    ['Programação da Empire TV', `${G}?acao=empiretv`], ['Painel do catálogo', `${G}?acao=empiretv`],
    ['Canais oficiais', '/acesso-rapido'], ['Como usar', '/tutorial'], ['Todos os Artistas do Empire', '/artistas?filter=all'],
  ];
  for (const w of [390, 1300]) {
    for (const [rot, url] of LINHAS) {
      const p = await novaPagina({ width: w });
      await ir(p, '/perfil', 1800);
      const m = p.erros.length;
      await p.locator('#app-scroll a', { hasText: new RegExp(`^${rot}`) }).first().click(); await p.waitForTimeout(1600);
      await conferir(p, `${w}px linha "${rot}"`, url, m);
      // ?acao=editar abre o editor por cima (entrada própria): 2 voltar, como no Criar.
      for (let i = 0; i < (url.endsWith('acao=editar') ? 2 : 1); i++) { await p.goBack(); await p.waitForTimeout(900); }
      await rec(p, `${w}px "${rot}": voltar → /perfil`, (await loc(p)) === '/perfil', await loc(p));
      await fechar(p);
    }
    // artista, Gerenciar, Adicionar, Editar, Biblioteca, Entrar como usuário, Notificações, Sair
    const p = await novaPagina({ width: w });
    await ir(p, '/perfil', 1800);
    let m = p.erros.length;
    await p.locator('#app-scroll a[href*="/artistas/"]').first().click(); await p.waitForTimeout(1500);
    await conferir(p, `${w}px foto do artista`, (u) => decodeURIComponent(u) === '/artistas/Artista Teste', m);
    await p.goBack(); await p.waitForTimeout(1000);
    for (const nome of ['Gerenciar', 'Adicionar']) {
      m = p.erros.length;
      await p.locator('#app-scroll button', { hasText: new RegExp(`^${nome}$`) }).first().click(); await p.waitForTimeout(700);
      await rec(p, `${w}px "${nome}" abre o modal Gerenciar Artistas`, /Gerenciar Artistas/.test(await txt(p)) && errosDesde(p, m).length === 0, errosDesde(p, m));
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      const fecharModal = p.locator('button[aria-label="Fechar"], button:has-text("Fechar")');
      if (/Gerenciar Artistas/.test(await txt(p)) && await fecharModal.count()) await fecharModal.first().click().catch(() => {});
      if (/Gerenciar Artistas/.test(await txt(p))) await p.evaluate(() => window.setShowLinkModal?.(false));
      await p.waitForTimeout(300);
    }
    m = p.erros.length;
    await p.locator('#app-scroll button', { hasText: /^Editar$/ }).first().click(); await p.waitForTimeout(500);
    await rec(p, `${w}px "Editar" abre a edição do perfil`, (await p.locator('#app-scroll button', { hasText: /^(Salvar|Cancelar)/ }).count()) > 0 && errosDesde(p, m).length === 0, errosDesde(p, m));
    await p.locator('#app-scroll button', { hasText: /^Cancelar/ }).first().click().catch(() => {}); await p.waitForTimeout(300);
    // Biblioteca
    await p.locator('#biblioteca').scrollIntoViewIfNeeded();
    await p.locator('#biblioteca button', { hasText: /playlists/i }).first().click(); await p.waitForTimeout(400);
    const temPl = await p.locator('#biblioteca a', { hasText: 'Minha playlist' }).count();
    m = p.erros.length;
    await p.locator('#biblioteca a', { hasText: 'Minha playlist' }).first().click(); await p.waitForTimeout(1500);
    await conferir(p, `${w}px Biblioteca › Playlists › "Minha playlist" (${temPl})`, '/empire-play/playlists/pl1', m);
    await p.goBack(); await p.waitForTimeout(1000);
    await p.locator('#biblioteca button', { hasText: /Salvos/ }).first().click(); await p.waitForTimeout(400);
    await rec(p, `${w}px Biblioteca › Salvos mostra a faixa salva`, await p.locator('#biblioteca', { hasText: 'Faixa de Teste' }).isVisible());
    // Entrar como usuário: abre os campos
    m = p.erros.length;
    await p.locator('#app-scroll button', { hasText: /^Entrar como usuário/ }).first().click(); await p.waitForTimeout(400);
    await rec(p, `${w}px "Entrar como usuário" abre os campos`, (await p.locator('#app-scroll input').count()) > 0 && errosDesde(p, m).length === 0);
    // Notificações → painel do sino
    m = p.erros.length;
    await p.locator('#app-scroll button', { hasText: /^Notificações/ }).first().click(); await p.waitForTimeout(700);
    await rec(p, `${w}px "Notificações" abre o painel do sino`, (await p.locator('button[aria-label="Configurar notificações"]').count()) > 0 && errosDesde(p, m).length === 0, errosDesde(p, m));
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await ir(p, '/perfil', 1800);
    // Sair
    await p.locator('#app-scroll button', { hasText: /^Sair$/ }).first().click(); await p.waitForTimeout(2000);
    await rec(p, `${w}px "Sair" limpa o login`, !(await p.evaluate(() => localStorage.getItem('empire_login_user'))));
    await fechar(p);
  }
  // jogador comum: sem grupo Admin
  {
    const p = await novaPagina({ width: 390, admin: false });
    await ir(p, '/perfil', 1800);
    const t = await txt(p);
    await rec(p, 'jogador comum: Meu Império sem o grupo Admin', !/Gestão de usuários|Entrar como usuário/.test(t) && /Economia/.test(t), t.slice(0, 120));
    await fechar(p);
  }
}

// =================================================================== 6. barra lateral (computador) e trilho
if (quer('lateral')) {
  secao = 'Barra lateral';
  const ATALHOS = [['Minhas playlists', '/perfil?biblioteca=playlists'], ['Salvos', '/perfil?biblioteca=salvos'], ['Ponto', '/ponto'], ['Perfil e economia', '/perfil'], ['Meus lançamentos', `${G}?acao=editar`]];
  const p = await novaPagina({ width: 1300 });
  await ir(p, '/');
  for (const [rot, url] of ATALHOS) {
    const m = p.erros.length;
    await p.locator('aside a', { hasText: new RegExp(`^${rot}$`) }).first().click(); await p.waitForTimeout(1500);
    await conferir(p, `atalho "${rot}"`, url, m);
    const ativo = await p.locator('aside a', { hasText: new RegExp(`^${rot}$`) }).first().getAttribute('aria-current');
    await rec(p, `atalho "${rot}" marcado`, ativo === 'page', ativo);
    if (url.includes('biblioteca')) {
      const y = await p.evaluate(() => { const e = document.getElementById('biblioteca'); return e && Math.round(e.getBoundingClientRect().top); });
      await rec(p, `"${rot}" rola até a Biblioteca`, y !== null && y >= 0 && y < 300, { y });
    }
    if (url.endsWith('acao=editar')) {
      await rec(p, 'atalho "Meus lançamentos" abre o editor', /EDITAR LANÇAMENTOS/.test(await txt(p)));
      await p.goBack(); await p.waitForTimeout(800); // fecha o editor (camada própria)
    }
  }
  for (const [id, para] of ABAS) {
    const m = p.erros.length;
    await tocarAba(p, id);
    await conferir(p, `lateral: aba ${ROTULO_ABA[id]}`, (u) => u.split('?')[0] === para, m);
  }
  {
    const m = p.erros.length;
    await p.locator('aside a[aria-label="Início"]').first().click(); await p.waitForTimeout(1200);
    await conferir(p, 'lateral: logo → Início', '/', m);
    await p.locator('aside button', { hasText: 'Criar' }).first().click(); await p.waitForTimeout(500);
    await rec(p, 'lateral: Criar abre a folha', await p.locator('[role=dialog][aria-label="Criar"]').isVisible());
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  }
  // topo do computador: campo de busca, sino, foto, selo
  {
    let m = p.erros.length;
    await p.click('header button[aria-label="Pesquisar"]'); await p.waitForTimeout(500);
    await rec(p, 'computador: campo de busca abre a busca', await p.getByPlaceholder('Buscar músicas, vídeos, álbuns, artistas…').isVisible());
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    await p.click('header a[aria-label="Perfil"]'); await p.waitForTimeout(1500);
    await conferir(p, 'computador: foto → Meu Império', '/perfil', m);
  }
  await fechar(p);
}

// =================================================================== 7. topo (celular/tablet) e fileiras
if (quer('fileiras')) {
  secao = 'Topo e fileiras';
  for (const w of [390, 768]) {
    const p = await novaPagina({ width: w });
    await ir(p, '/tv');
    let m = p.erros.length;
    await p.click('header a[aria-label="Início"]'); await p.waitForTimeout(1200);
    await conferir(p, `${w}px logo → Início`, '/', m);
    await p.click('header button[aria-label="Pesquisar"]'); await p.waitForTimeout(500);
    await rec(p, `${w}px lupa abre a busca`, await p.getByPlaceholder('Buscar músicas, vídeos, álbuns, artistas…').isVisible());
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    await p.click('header button[aria-label="Beta test: abrir opções"]'); await p.waitForTimeout(500);
    await rec(p, `${w}px selo BETA abre a folha do Beta`, await p.getByRole('dialog', { name: 'Você está no Beta test' }).isVisible());
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    m = p.erros.length;
    await p.click('header a[aria-label="Perfil"]'); await p.waitForTimeout(1500);
    await conferir(p, `${w}px foto → Meu Império`, '/perfil', m);
    // fileira do Início
    await ir(p, '/');
    for (const [rot, url] of [['Empire TV', '/tv'], ['Turnês', '/tours'], ['Para você', '/']]) {
      m = p.erros.length;
      await p.locator('[data-scroll-item] a, [data-scroll-item] button', { hasText: new RegExp(`^${rot}$`) }).first().click(); await p.waitForTimeout(1500);
      await conferir(p, `${w}px Início › ${rot}`, url, m);
      const sel = await p.evaluate(() => [...document.querySelectorAll('[data-scroll-item] [aria-current="page"], [data-scroll-item] [aria-pressed="true"]')].map((e) => e.textContent.trim()));
      await rec(p, `${w}px Início › ${rot} selecionada`, sel.includes(rot), sel);
    }
    // fileira do Social (em /acervo) e abas do Social
    for (const [rot, url] of [['Feed', '/social?aba=Feed'], ['Tá na Mídia', '/social?aba=Midia'], ['Perfis', '/social?aba=Industry'], ['News', '/social?aba=News'], ['Config', '/social?aba=Settings'], ['Imprensa', '/acervo']]) {
      await ir(p, '/acervo');
      m = p.erros.length;
      await p.locator('[data-scroll-item] a, [data-scroll-item] button', { hasText: new RegExp(`^${rot}$`) }).first().click(); await p.waitForTimeout(1500);
      await conferir(p, `${w}px Social › ${rot}`, url, m);
    }
    await ir(p, '/social');
    const imp = p.locator('[data-scroll-item] a, [data-scroll-item] button', { hasText: /^Imprensa$/ }).first();
    m = p.erros.length;
    await imp.click(); await p.waitForTimeout(1500);
    await conferir(p, `${w}px /social › Imprensa`, '/acervo', m);
    await fechar(p);
  }
}

// =================================================================== 8. links diretos (Review Focus 5)
if (quer('links')) {
  secao = 'Links diretos';
  const LINKS = [
    ['/empire-play/forum?tab=musicas&id=abc', (p) => temTexto(/Tópico de Teste/)(p), '/empire-play/forum?tab=musicas&id=abc'],
    ['/social?postId=p1', async (p) => /EMPIRE|Feed/.test(await txt(p)), '/social?postId=p1'],
    [`${G}?tab=album&nome=Teste`, tituloForm('Novo Álbum'), `${G}?tab=album&nome=Teste`],
    [`${G}?acao=xyz`, temTexto(/CENTRAL DO GRAVADOR/), (u) => u.startsWith(G)],
    [`${G}?acao=editar`, temTexto(/EDITAR LANÇAMENTOS/), `${G}?acao=editar`],
    [`${G}?tab=musica`, tituloForm('Nova Música'), `${G}?tab=musica`],
    ['/empire-play/gestao-presave?aba=nova', async (p) => p.locator('h2', { hasText: 'Nova campanha de pre-save' }).isVisible(), '/empire-play/gestao-presave?aba=nova'],
    ['/social?aba=News', async (p) => p.locator('h2', { hasText: /Empire\s*News/ }).first().isVisible(), '/social?aba=News'],
    ['/acervo?aba=entrevistas', temTexto(/ENTREVISTAS/i), '/acervo?aba=entrevistas'],
    ['/perfil?biblioteca=salvos', temTexto(/Faixa de Teste/), '/perfil?biblioteca=salvos'],
    ['/tv?sala=x', async () => true, (u) => u.startsWith('/tv')],
  ];
  for (const w of [390, 1300]) {
    for (const [rota, ok, url] of LINKS) {
      const p = await novaPagina({ width: w });
      const m = p.erros.length;
      await ir(p, rota, 2200);
      await rec(p, `${w}px ${rota} abre a tela esperada`, await ok(p));
      await conferir(p, `${w}px ${rota}`, url, m, { minimo: 1 });
      await fechar(p);
    }
  }
  // 404 em português
  const p = await novaPagina({ width: 390 });
  const m = p.erros.length;
  await ir(p, '/nao-existe-xyz');
  await rec(p, '404 em português com "Voltar ao Início"', /Página não encontrada/.test(await txt(p)) && /Voltar ao Início/.test(await txt(p)) && errosDesde(p, m, /404 \(Not Found\)/).length === 0, errosDesde(p, m, /404/));
  await fechar(p);
}

// =================================================================== 9. Vendo como
if (quer('vendo')) {
  secao = 'Vendo como';
  for (const w of [320, 390, 1300]) {
    const p = await novaPagina({ width: w, impersonar: true });
    await ir(p, '/');
    const faixa = p.locator('[role=status]', { hasText: 'Vendo como' });
    const r = await p.evaluate(() => ({ classe: document.documentElement.classList.contains('casca-vendo-como'), pad: parseFloat(getComputedStyle(document.getElementById('app-scroll')).paddingTop) }));
    await rec(p, `${w}px com backup: faixa "Vendo como" aparece`, (await faixa.isVisible()) && r.classe, r);
    const bt = await p.getByRole('button', { name: 'Voltar a ser admin' }).first().boundingBox();
    await rec(p, `${w}px "Voltar a ser admin" ≥ 44 px de alto e na tela`, bt && bt.height >= 44 && bt.x + bt.width <= w, bt);
    await rec(p, `${w}px sem rolagem lateral com a faixa`, await semRolagemH(p));
    for (const rota of ['/perfil', '/charts', '/social']) {
      await ir(p, rota, 1200);
      await rec(p, `${w}px faixa em ${rota}`, await faixa.isVisible());
    }
    if (w === 390) await foto(p, 'vendo-como-390.png');
    await fechar(p);
  }
  for (const [nome, opts] of [['Beta sem backup', {}], ['jogador comum', { admin: false }], ['versão anterior com backup', { versao: 'anterior', impersonar: true }]]) {
    const p = await novaPagina({ width: 390, ...opts });
    await ir(p, '/');
    await rec(p, `${nome}: sem faixa "Vendo como"`, !(await p.locator('[role=status]', { hasText: 'Vendo como' }).count()));
    await fechar(p);
  }
}

// =================================================================== 10. sino
if (quer('sino')) {
  secao = 'Sino';
  for (const [n, esperado] of [[3, '3'], [12, '9+'], [0, null]]) {
    const p = await novaPagina({ width: 390, naoLidas: n });
    await ir(p, '/', 2200);
    const r = await p.evaluate(() => { const bt = document.querySelector('header button[aria-label*="otificações"]'); return bt && { label: bt.getAttribute('aria-label'), txt: bt.innerText.trim() }; });
    await rec(p, `sino com ${n} não lidas mostra ${esperado ?? 'nada'}`, r && (esperado ? r.txt.includes(esperado) && r.label === `${n} notificações não lidas` : r.txt === '' && r.label === 'Notificações'), r);
    if (n === 12) await foto(p, 'sino-9mais-390.png');
    if (n === 3) {
      await p.click('header button[aria-label*="otificações"]'); await p.waitForTimeout(600);
      await rec(p, 'tocar no sino abre o painel', (await p.locator('button[aria-label="Configurar notificações"]').count()) > 0);
    }
    await fechar(p);
  }
}

// =================================================================== 11. troca beta ⇄ anterior sem parar o player nem perder texto
if (quer('troca')) {
  secao = 'Troca de versão';
  for (const w of [390, 1300]) {
    const p = await novaPagina({ width: w });
    await ir(p, '/empire-play/playlists/pl1', 1800);
    const m = p.erros.length;
    await p.locator('li', { hasText: 'Faixa de Teste' }).first().click(); await p.waitForTimeout(1500);
    const tocando = await p.evaluate(() => { const a = [...document.querySelectorAll('audio')].find((x) => x.src.includes('teste-audio')); return a && { paused: a.paused, t: a.currentTime }; });
    await rec(p, `${w}px faixa tocando`, tocando && !tocando.paused, tocando);
    await tocarAba(p, 'forum');
    const busca = p.getByPlaceholder(/Pesquisar tópicos em/);
    await busca.fill('rascunho');
    await p.evaluate(() => { document.querySelectorAll('audio').forEach((a) => { a.__marca = 'mesmo-audio'; }); });
    const url0 = await loc(p);
    const nav0 = await p.evaluate(() => performance.getEntriesByType('navigation').length);
    // Beta → anterior pelo selo
    await p.click('header button[aria-label="Beta test: abrir opções"]'); await p.waitForTimeout(500);
    await p.getByRole('button', { name: 'Voltar para a versão anterior' }).click(); await p.waitForTimeout(500);
    await p.getByRole('button', { name: 'Voltar agora' }).click(); await p.waitForTimeout(1500);
    const st = async () => p.evaluate(() => { const a = [...document.querySelectorAll('audio')].find((x) => x.src.includes('teste-audio')); const i = [...document.querySelectorAll('input')].find((x) => /Pesquisar tópicos/.test(x.placeholder)); return { paused: a ? a.paused : null, mesmo: a?.__marca === 'mesmo-audio', t: a?.currentTime, url: location.pathname + location.search, campo: i?.value, beta: document.documentElement.classList.contains('casca-beta'), menu: !!document.querySelector('button[aria-label="Abrir menu"]') }; });
    const a1 = await st();
    await rec(p, `${w}px Beta → anterior: na versão anterior (☰), áudio tocando (mesmo <audio>), URL igual, "rascunho" no campo`, !a1.beta && a1.menu && a1.paused === false && a1.mesmo && a1.url === url0 && a1.campo === 'rascunho', a1);
    // anterior → Beta pela faixa
    await p.getByRole('button', { name: 'Ir para o Beta test' }).click(); await p.waitForTimeout(1500);
    const a2 = await st();
    await rec(p, `${w}px anterior → Beta: áudio tocando, URL igual, "rascunho" no campo`, a2.beta && a2.paused === false && a2.mesmo && a2.url === url0 && a2.campo === 'rascunho' && a2.t > tocando.t, a2);
    await rec(p, `${w}px troca sem recarregar a página`, (await p.evaluate(() => performance.getEntriesByType('navigation').length)) === nav0 && (await p.evaluate(() => performance.getEntriesByType('navigation')[0].type)) !== 'reload');
    await rec(p, `${w}px troca sem erro no console`, errosDesde(p, m).length === 0, errosDesde(p, m));
    await fechar(p);
  }
}

// =================================================================== tabela
await b.close();
const falhas = results.filter((r) => !r.ok);
const porSecao = {};
for (const r of results) { (porSecao[r.secao] ||= { ok: 0, falha: 0 }); r.ok ? porSecao[r.secao].ok++ : porSecao[r.secao].falha++; }
const md = [
  '# Casca nova do Beta — conferência no navegador',
  '',
  `Gerado por \`node scripts/navegador/casca-beta.mjs\`${SO.length ? ` (SO=${SO.join(',')})` : ''} contra ${BASE}. Login e \`/api/*\` simulados, hosts de fora bloqueados.`,
  '',
  `**${results.length - falhas.length}/${results.length} ok**${falhas.length ? ` — ${falhas.length} falha(s); prints em \`saida/falhas/\`` : ''}.`,
  '',
  '| Parte | ok | falha |',
  '|---|---|---|',
  ...Object.entries(porSecao).map(([s, c]) => `| ${s} | ${c.ok} | ${c.falha} |`),
  '',
  '| # | Parte | Passo | Resultado |',
  '|---|---|---|---|',
  ...results.map((r, i) => `| ${i + 1} | ${r.secao} | ${r.nome.replace(/\|/g, '\\|')} | ${r.ok ? 'ok' : `**FALHA** ${r.ev.replace(/\|/g, '\\|')}${r.print ? ` ([print](${r.print}))` : ''}`} |`),
  '',
].join('\n');
writeFileSync(join(SAIDA, 'casca-beta-resultado.md'), md);
console.log(`\n${results.length - falhas.length}/${results.length} ok`);
if (falhas.length) console.log('FALHAS:\n' + falhas.map((f) => `  [${f.secao}] ${f.nome}`).join('\n'));
process.exit(falhas.length ? 1 : 0);
