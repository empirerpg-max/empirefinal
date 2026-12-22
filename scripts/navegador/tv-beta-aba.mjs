// Aba Início › Empire TV do BETA (fase 1d, Task 13): sala no alto, calendário e Red Carpet.
//
//   A. carregada: cartão "Ao vivo" com "1,2 mil assistindo" e Entrar na sala; calendário no mês de
//      hoje (Dezembro de 2026) com hoje selecionado e a lista do dia (passou apagado, Ao vivo, por vir);
//      ponto nos dias com programa; ‹ › muda o mês (e atravessa o ano); tocar num dia lista os
//      programas dele; dia cinza (de outro mês) leva ao mês dele; data quebrada na Agenda não aparece;
//      nenhum botão de ação na lista; alvos ≥ 44 px; trocar de mês não cria entrada no histórico.
//   B. Entrar na sala → `?sala=ao-vivo` (1 entrada) → 1 voltar volta à aba; avançar reabre a sala.
//   C. Red Carpet: galeria por programa; tocar numa foto abre a folha com o carrossel → 1 voltar
//      fecha só a folha (continua na aba, sem entrada a mais); ✕ também; depois Entrar na sala →
//      1 voltar → aba (a folha nova não se mistura com a entrada antiga da sala de tv.tsx).
//   D. estados: esqueleto (grade demorando), vazio (agenda e Red Carpet), erro (grade e galeria)
//      com "Tentar de novo" que carrega de verdade; "Próximo: …" sem nada no ar.
//   E. medidas: sem rolagem lateral em 320/390/768/1300; 0 erro de console.
//   F. versão anterior: /tv continua com o menu de antes (sem a aba nova).
// A galeria é pedida uma vez ao abrir (sem repetição sozinha).
//
// Uso: bun run build && bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//      node scripts/navegador/tv-beta-aba.mjs   (opcional BASE=..., FOTOS=<pasta>)

import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { carregarPlaywright, abrirPagina, simularFotosLook, DADOS_TV_ABA, BASE_PADRAO } from './comum.mjs';

const BASE = BASE_PADRAO;
const FOTOS = process.env.FOTOS || '';
if (FOTOS) mkdirSync(FOTOS, { recursive: true });
const BETA = { modo: 'todos', versao: 'beta' };

const resultados = [];
function rec(nome, ok, extra) {
  resultados.push({ nome, ok: !!ok, extra });
  console.log(`${ok ? 'OK  ' : 'FALHA'} ${nome}${ok ? '' : '  ' + JSON.stringify(extra)}`);
}

async function abrir(browser, { largura = 390, altura = 844, perfil = 'jogador', dados = {}, beta = BETA, antes } = {}) {
  const r = await abrirPagina(browser, { largura, altura, perfil, beta, dados: { ...DADOS_TV_ABA, '/api/tv/presenca': (req) => (req.method() === 'POST' ? { ok: true } : { success: true, data: [] }), ...dados } });
  const { page } = r;
  page.pedidosGaleria = 0;
  page.on('request', (req) => { if (new URL(req.url()).pathname === '/api/tv/red-carpet/galeria') page.pedidosGaleria++; });
  await page.route('**/rest/v1/**', (x) => x.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': '0-0/*' }, body: '[]' }));
  await page.routeWebSocket(/\/realtime\/v1\/websocket/, (ws) => {
    ws.onMessage((raw) => {
      let m; try { m = JSON.parse(String(raw)); } catch { return; }
      const [joinRef, ref, topic, event, payload] = m;
      const resp = (x) => ws.send(JSON.stringify([joinRef, ref, topic, 'phx_reply', { status: 'ok', response: x }]));
      if (event === 'phx_join') return resp({ postgres_changes: (payload?.config?.postgres_changes || []).map((f, i) => ({ ...f, id: 100 + i })) });
      resp({});
    });
  });
  await simularFotosLook(page);
  if (antes) await antes(page);
  return r;
}

const loc = (p) => p.evaluate(() => decodeURIComponent(location.pathname + location.search));
const hist = (p) => p.evaluate(() => history.length);
const naSala = (p) => p.locator('button[aria-label="Minimizar (continua tocando)"]').isVisible().catch(() => false);
const naAba = (p) => p.locator('[data-aba-empire-tv]').isVisible().catch(() => false);
const mes = (p) => p.locator('[data-mes-tv]').innerText().then((t) => t.trim().split('\n')[0]).catch(() => '');
const dia = (p, d) => p.locator(`[data-dia="${d}"]`);
const lista = (p) => p.locator('[data-dia-tv] li').evaluateAll((els) => els.map((e) => ({ t: e.innerText.replace(/\s+/g, ' ').trim(), estado: e.dataset.estado, op: getComputedStyle(e).opacity })));
const foto = async (p, nome) => { if (FOTOS) await p.screenshot({ path: join(FOTOS, `${nome}.png`) }); };
const URL_SALA = /^\/tv\?sala="?ao-vivo"?$/;
const temPonto = (p, d) => dia(p, d).locator('span.absolute').count().then((n) => n > 0);

async function irParaAba(page) {
  await page.goto(BASE + '/tv');
  await page.locator('[data-aba-empire-tv] [data-cartao-sala], [data-erro-tv], [data-esqueleto-tv]').first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(600);
}

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

// ---- A: carregada, calendário.
{
  const { page, ctx, erros } = await abrir(browser);
  await irParaAba(page);
  const cartao = page.locator('[data-cartao-sala]');
  rec('A. cartão do alto "ao vivo"', (await cartao.getAttribute('data-cartao-sala')) === 'ao-vivo', null);
  const txt = (await cartao.innerText()).replace(/\s+/g, ' ');
  rec('A. cartão: Ao vivo, nome, 1,2 mil assistindo, Entrar na sala', /AO VIVO · EMPIRE TV/i.test(txt) && /Red Carpet do VMA/i.test(txt) && txt.includes('1,2 mil assistindo') && /Entrar na sala/.test(txt), txt);
  rec('A. abre no mês de hoje', (await mes(page)) === 'Dezembro de 2026', await mes(page));
  rec('A. hoje selecionado (01/12)', (await dia(page, '2026-12-01').getAttribute('aria-pressed')) === 'true' && (await dia(page, '2026-12-01').getAttribute('aria-current')) === 'date', null);
  rec('A. 35 dias, começando no domingo 29/11', (await page.locator('[data-dia]').count()) === 35 && (await page.locator('[data-dia]').first().getAttribute('data-dia')) === '2026-11-29', await page.locator('[data-dia]').count());
  let l = await lista(page);
  rec('A. lista de hoje: 09:00 passou (apagado), 20:00 Ao vivo, 21:30 e 23:00 por vir',
    l.length === 4 && l[0].t.startsWith('09:00 Empire News #46') && l[0].estado === 'passou' && Number(l[0].op) < 0.8 && /passou$/.test(l[0].t)
      && l[1].t.startsWith('20:00 Red Carpet do VMA') && l[1].estado === 'ao-vivo' && /AO VIVO$/i.test(l[1].t)
      && l[2].estado === 'vem' && l[3].t.startsWith('23:00 Empire News'), l);
  rec('A. lista sem botão de ação', (await page.locator('[data-dia-tv] button, [data-dia-tv] a').count()) === 0, null);
  rec('A. ponto nos dias com programa (01, 02) e não nos outros (03)', (await temPonto(page, '2026-12-01')) && (await temPonto(page, '2026-12-02')) && !(await temPonto(page, '2026-12-03')), null);
  await foto(page, 'A-aba');
  const h0 = await hist(page);
  await dia(page, '2026-12-02').click();
  await page.waitForTimeout(300);
  l = await lista(page);
  rec('A. tocar no dia 02 lista "00:00 · Acústico: Oruã"', l.length === 1 && l[0].t.startsWith('00:00 Acústico: Oruã') && l[0].estado === 'vem', l);
  await dia(page, '2026-12-03').click();
  await page.waitForTimeout(300);
  rec('A. dia sem programa: "Nada na agenda neste dia"', (await page.locator('[data-dia-tv]').innerText()).includes('Nada na agenda neste dia'), null);
  await page.getByRole('button', { name: 'Mês anterior' }).click();
  await page.waitForTimeout(500);
  rec('A. ‹ vai para Novembro de 2026', (await mes(page)) === 'Novembro de 2026', await mes(page));
  rec('A. novembro tem ponto no 24', await temPonto(page, '2026-11-24'), null);
  await dia(page, '2026-11-24').click();
  await page.waitForTimeout(300);
  l = await lista(page);
  rec('A. 24/11: "19:00 · Entrevista: Kai Moreau" passou', l.length === 1 && l[0].t.startsWith('19:00 Entrevista: Kai Moreau') && l[0].estado === 'passou', l);
  await page.getByRole('button', { name: 'Próximo mês' }).click();
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: 'Próximo mês' }).click();
  await page.waitForTimeout(500);
  rec('A. › › atravessa o ano (Janeiro de 2027)', (await mes(page)) === 'Janeiro de 2027', await mes(page));
  await dia(page, '2027-01-08').click();
  await page.waitForTimeout(300);
  l = await lista(page);
  rec('A. 08/01: "22:00 · Acústico: Bia Kalli"', l.length === 1 && l[0].t.startsWith('22:00 Acústico: Bia Kalli'), l);
  // Dia cinza (31/12 na grade de janeiro) leva a dezembro.
  await dia(page, '2026-12-31').click();
  await page.waitForTimeout(500);
  rec('A. dia cinza de outro mês leva ao mês dele', (await mes(page)) === 'Dezembro de 2026' && (await dia(page, '2026-12-31').getAttribute('aria-pressed')) === 'true', await mes(page));
  rec('A. data quebrada da Agenda não aparece', !(await page.locator('[data-calendario-tv]').innerText()).includes('Data quebrada'), null);
  rec('A. trocar de mês/dia não cria entrada no histórico', (await hist(page)) === h0 && (await loc(page)) === '/tv', { antes: h0, depois: await hist(page) });
  // Alvos de toque.
  const alvos = await page.evaluate(() => {
    const sel = ['[data-cartao-sala] button', '[data-calendario-tv] button'];
    return sel.flatMap((s) => [...document.querySelectorAll(s)]).map((b) => { const r = b.getBoundingClientRect(); return { n: b.getAttribute('aria-label') || b.innerText.trim(), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((x) => x.w < 44 || x.h < 44);
  });
  rec('A. alvos ≥ 44 px (Entrar, ‹ ›, dias)', alvos.length === 0, alvos.slice(0, 5));
  // Botões com texto: min-w-0 e ícone shrink-0 (regra do CLAUDE.md).
  const entrar = await page.locator('[data-cartao-sala] button').evaluate((b) => ({ minW: getComputedStyle(b).minWidth, ic: getComputedStyle(b.querySelector('svg')).flexShrink, pad: getComputedStyle(b.querySelector('span')).paddingLeft }));
  rec('A. Entrar na sala: min-w-0, ícone shrink-0, padding real', entrar.minW === '0px' && entrar.ic === '0' && parseFloat(entrar.pad) >= 4, entrar);
  rec('A. sem erro no console', erros.length === 0, erros);
  await ctx.close();
}

// ---- B: Entrar na sala → 1 voltar volta à aba.
for (const perfil of ['jogador', 'admin']) {
  const { page, ctx, erros } = await abrir(browser, { perfil });
  await irParaAba(page);
  const h0 = await hist(page);
  await page.getByRole('button', { name: 'Entrar na sala' }).click();
  await page.locator('button[aria-label="Minimizar (continua tocando)"]').waitFor({ timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
  rec(`[${perfil}] B. Entrar na sala abre ?sala=ao-vivo empurrando 1 entrada`, URL_SALA.test(await loc(page)) && (await naSala(page)) && (await hist(page)) === h0 + 1, { url: await loc(page), h0, h: await hist(page) });
  rec(`[${perfil}] B. sala do Beta`, (await page.locator('[data-sala-beta]').count()) > 0, null);
  await page.goBack();
  await page.waitForTimeout(1200);
  rec(`[${perfil}] B. 1 voltar volta à aba`, (await loc(page)) === '/tv' && !(await naSala(page)) && (await naAba(page)), await loc(page));
  await page.goForward();
  await page.waitForTimeout(1200);
  rec(`[${perfil}] B. avançar reabre a sala`, URL_SALA.test(await loc(page)) && (await naSala(page)), await loc(page));
  await page.goBack();
  await page.waitForTimeout(1200);
  rec(`[${perfil}] B. voltar de novo → aba`, (await loc(page)) === '/tv' && (await naAba(page)), await loc(page));
  rec(`[${perfil}] B. sem erro no console`, erros.length === 0, erros);
  await ctx.close();
}

// ---- C: Red Carpet → folha.
{
  const { page, ctx, erros } = await abrir(browser);
  await irParaAba(page);
  await page.locator('[data-galeria-rc="ok"]').waitFor({ timeout: 15000 });
  const grupos = await page.locator('[data-grupo-rc]').evaluateAll((els) => els.map((e) => e.innerText.split('\n')[0].trim()));
  rec('C. galeria por programa (VMA, depois Grammy)', grupos.length === 2 && /Red Carpet do VMA/.test(grupos[0]) && /Grammy/.test(grupos[1]), grupos);
  rec('C. fotos na fileira (ScrollRow)', (await page.locator('[data-grupo-rc] [data-scroll-item] [data-foto-rc]').count()) === 5, null);
  const folha = page.locator('[role=dialog][aria-label="Íris Sol"]');
  const h0 = await hist(page);
  await page.locator('[data-foto-rc="RC-4"]').scrollIntoViewIfNeeded();
  await page.locator('[data-foto-rc="RC-4"]').click();
  await page.waitForTimeout(800);
  rec('C. foto abre a folha com o carrossel', (await folha.isVisible().catch(() => false)) && (await folha.locator('[aria-label^="Ver foto do look 1 de 3"]').count()) === 1, null);
  rec('C. folha empurra 1 entrada (useHistoryOverlay)', (await hist(page)) === h0 + 1, { h0, h: await hist(page) });
  await foto(page, 'C-folha');
  await folha.getByRole('button', { name: 'Próxima foto' }).first().click().catch(() => {});
  await page.waitForTimeout(300);
  rec('C. carrossel passa de foto', (await folha.locator('[aria-label^="Ver foto do look 2 de 3"]').count()) === 1, null);
  // Setas do carrossel com alvo de 44×44.
  const setas = await folha.locator('button[aria-label="Foto anterior"], button[aria-label="Próxima foto"]').evaluateAll((bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
  rec('C. setas do carrossel com alvo ≥ 44×44', setas.length === 2 && setas.every(([w, h]) => w >= 44 && h >= 44), setas);
  // Tela cheia da foto: camada própria (voltar fecha só ela), fora da folha.
  const telaCheia = page.locator('[data-rc-tela-cheia]');
  const hFolha = await hist(page);
  await folha.locator('[aria-label^="Ver foto do look 2 de 3"]').click();
  await page.waitForTimeout(600);
  rec('C. tocar na foto abre a tela cheia (+1 entrada), fora da folha', (await telaCheia.isVisible().catch(() => false)) && (await hist(page)) === hFolha + 1 && (await page.evaluate(() => !document.querySelector('[data-rc-tela-cheia]').closest('[role=dialog][aria-label="Íris Sol"]'))), { h: await hist(page), hFolha });
  const setasTc = await telaCheia.locator('button[aria-label="Foto anterior"], button[aria-label="Próxima foto"], button[aria-label="Fechar"]').evaluateAll((bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
  rec('C. tela cheia: setas e ✕ com alvo ≥ 44×44', setasTc.length === 3 && setasTc.every(([w, h]) => w >= 44 && h >= 44), setasTc);
  // Arrastar para baixo na tela cheia não puxa a folha.
  const caixa0 = await folha.boundingBox();
  await page.mouse.move(195, 300); await page.mouse.down(); await page.mouse.move(195, 420, { steps: 8 }); await page.mouse.move(195, 600, { steps: 8 }); await page.mouse.up();
  await page.waitForTimeout(700);
  const caixa1 = await folha.boundingBox().catch(() => null);
  rec('C. arrastar na tela cheia não mexe na folha', (await telaCheia.isVisible().catch(() => false)) && caixa1 && Math.abs(caixa1.y - caixa0.y) < 2, { caixa0, caixa1 });
  await foto(page, 'C-tela-cheia');
  await page.goBack();
  await page.waitForTimeout(900);
  rec('C. 1 voltar fecha só a tela cheia (folha continua)', !(await telaCheia.isVisible().catch(() => false)) && (await folha.isVisible().catch(() => false)) && (await page.evaluate(() => history.state?.__overlays?.length ?? 0)) === 1, { overlays: await page.evaluate(() => history.state?.__overlays) });
  await folha.locator('[aria-label^="Ver foto do look"]').click();
  await page.waitForTimeout(600);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(900);
  rec('C. Esc fecha só a tela cheia', !(await telaCheia.isVisible().catch(() => false)) && (await folha.isVisible().catch(() => false)), null);
  await page.goBack();
  await page.waitForTimeout(900);
  rec('C. 1 voltar fecha só a folha (continua na aba, sem sala)', !(await folha.isVisible().catch(() => false)) && (await naAba(page)) && (await loc(page)) === '/tv' && !(await naSala(page)), await loc(page));
  // ✕ fecha sem deixar entrada órfã; depois a sala: 1 voltar → aba.
  await page.locator('[data-foto-rc="RC-1"]').scrollIntoViewIfNeeded();
  await page.locator('[data-foto-rc="RC-1"]').click();
  await page.waitForTimeout(800);
  const folha2 = page.locator('[role=dialog][aria-label="Bia Kalli"]');
  rec('C. 2ª foto abre a folha', await folha2.isVisible().catch(() => false), null);
  await folha2.getByRole('button', { name: 'Fechar' }).click();
  await page.waitForTimeout(900);
  rec('C. ✕ fecha a folha sem sobrar entrada', !(await folha2.isVisible().catch(() => false)) && (await hist(page)) >= h0 && (await page.evaluate(() => !(history.state && history.state.__overlays && history.state.__overlays.length))), await page.evaluate(() => history.state));
  await page.getByRole('button', { name: 'Entrar na sala' }).click();
  await page.locator('button[aria-label="Minimizar (continua tocando)"]').waitFor({ timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
  rec('C. depois da folha, Entrar na sala abre a sala', URL_SALA.test(await loc(page)) && (await naSala(page)), await loc(page));
  await page.goBack();
  await page.waitForTimeout(1200);
  rec('C. 1 voltar sai da sala para a aba (sem folha reaberta)', (await loc(page)) === '/tv' && (await naAba(page)) && (await page.locator('[role=dialog]').count()) === 0, await loc(page));
  // Sala e depois folha: a ordem inversa também.
  await page.locator('[data-foto-rc="RC-3"]').scrollIntoViewIfNeeded();
  await page.locator('[data-foto-rc="RC-3"]').click();
  await page.waitForTimeout(800);
  rec('C. folha abre depois de sair da sala', await page.locator('[role=dialog][aria-label="Nova Valente"]').isVisible().catch(() => false), null);
  await page.goBack();
  await page.waitForTimeout(900);
  rec('C. voltar fecha só a folha', (await page.locator('[role=dialog]').count()) === 0 && (await naAba(page)) && (await loc(page)) === '/tv', await loc(page));
  rec('C. galeria pedida uma vez só', page.pedidosGaleria === 1, page.pedidosGaleria);
  rec('C. sem erro no console', erros.length === 0, erros);
  await ctx.close();
}

// ---- D: estados.
{
  // Esqueleto: a grade demora.
  let soltar;
  const espera = new Promise((r) => { soltar = r; });
  const { page, ctx, erros } = await abrir(browser, {
    antes: (p) => p.route('**/api/tv/programas*', async (r) => { await espera; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DADOS_TV_ABA['/api/tv/programas']) }); }),
  });
  await page.goto(BASE + '/tv');
  await page.locator('[data-esqueleto-tv]').waitFor({ timeout: 30000 }).catch(() => {});
  rec('D. esqueleto enquanto a grade carrega', await page.locator('[data-esqueleto-tv]').isVisible().catch(() => false), null);
  await foto(page, 'D-esqueleto');
  soltar();
  await page.locator('[data-cartao-sala]').waitFor({ timeout: 15000 }).catch(() => {});
  rec('D. esqueleto some quando a grade chega', (await page.locator('[data-cartao-sala]').isVisible().catch(() => false)) && (await page.locator('[data-esqueleto-tv]').count()) === 0, null);
  rec('D. (esqueleto) sem erro no console', erros.length === 0, erros);
  await ctx.close();
}
{
  // Vazio: nada na agenda, nada no Red Carpet.
  const { page, ctx, erros } = await abrir(browser, { dados: { '/api/tv/programas': { success: true, kick: {}, data: [], sala: { programaId: null, grupoChave: null, aoVivo: false, proximo: null } }, '/api/tv/red-carpet/galeria': { success: true, grupos: [] } } });
  await irParaAba(page);
  await page.locator('[data-galeria-rc="vazio"]').waitFor({ timeout: 15000 }).catch(() => {});
  const t = await page.locator('[data-aba-empire-tv]').innerText();
  rec('D. vazio: "Nenhum programa na agenda"', t.includes('Nenhum programa na agenda'), null);
  rec('D. vazio: "Nenhum Red Carpet guardado ainda"', t.includes('Nenhum Red Carpet guardado ainda'), null);
  rec('D. vazio: cartão sem botão Entrar ("Nada no ar agora")', (await page.locator('[data-cartao-sala]').getAttribute('data-cartao-sala')) === 'vazio' && t.includes('Nada no ar agora') && (await page.getByRole('button', { name: 'Entrar na sala' }).count()) === 0, null);
  await foto(page, 'D-vazio');
  rec('D. (vazio) sem erro no console', erros.length === 0, erros);
  await ctx.close();
}
{
  // Erro: a grade e a galeria falham; "Tentar de novo" carrega de verdade.
  let falha = true;
  const { page, ctx, erros } = await abrir(browser, {
    antes: async (p) => {
      await p.route('**/api/tv/programas*', (r) => (falha ? r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' }) : r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DADOS_TV_ABA['/api/tv/programas']) })));
      await p.route('**/api/tv/red-carpet/galeria', (r) => (falha ? r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' }) : r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DADOS_TV_ABA['/api/tv/red-carpet/galeria']) })));
    },
  });
  await irParaAba(page);
  await page.locator('[data-erro-tv]').waitFor({ timeout: 15000 }).catch(() => {});
  rec('D. erro da grade: LoadErrorState', await page.locator('[data-erro-tv]').isVisible().catch(() => false), null);
  await page.locator('[data-galeria-rc="erro"]').waitFor({ timeout: 15000 }).catch(() => {});
  rec('D. erro da galeria: aviso compacto', await page.locator('[data-galeria-rc="erro"] [role=alert]').isVisible().catch(() => false), null);
  await foto(page, 'D-erro');
  falha = false;
  await page.locator('[data-erro-tv]').getByRole('button', { name: /Tentar/ }).click();
  await page.locator('[data-cartao-sala]').waitFor({ timeout: 15000 }).catch(() => {});
  rec('D. "Tentar novamente" carrega a aba', await page.locator('[data-cartao-sala]').isVisible().catch(() => false), null);
  await page.locator('[data-galeria-rc="erro"]').getByRole('button', { name: /Tentar/ }).click();
  await page.locator('[data-galeria-rc="ok"]').waitFor({ timeout: 15000 }).catch(() => {});
  rec('D. "Tentar de novo" carrega a galeria', await page.locator('[data-galeria-rc="ok"]').isVisible().catch(() => false), null);
  // Os 500 simulados aparecem como "Failed to load resource" do próprio app: esperados aqui.
  const outros = erros.filter((e) => !/status of 500/.test(e));
  rec('D. (erro) sem outro erro no console', outros.length === 0, outros);
  await ctx.close();
}
{
  // Sem nada no ar: "Próximo: …".
  const g = DADOS_TV_ABA['/api/tv/programas'];
  const semNoAr = { ...g, data: g.data.map((p) => ({ ...p, ao_vivo: false })), sala: { programaId: 'row_11', grupoChave: null, aoVivo: false, proximo: { programaId: 'row_11', titulo: 'VMA 2026 · Cerimônia', data: '01/12/2026', horario: '21:30' } } };
  const { page, ctx, erros } = await abrir(browser, { dados: { '/api/tv/programas': semNoAr } });
  await irParaAba(page);
  const t = (await page.locator('[data-cartao-sala]').innerText()).replace(/\s+/g, ' ');
  rec('D. sem nada no ar: "Próximo: VMA 2026 · Cerimônia · 01/12 21:30" sem "Ao vivo"', (await page.locator('[data-cartao-sala]').getAttribute('data-cartao-sala')) === 'proximo' && t.includes('Próximo: VMA 2026 · Cerimônia · 01/12 21:30') && !/AO VIVO/i.test(t), t);
  rec('D. sem nada no ar: a lista de hoje não tem "Ao vivo"', (await page.locator('[data-dia-tv] li[data-estado="ao-vivo"]').count()) === 0, null);
  await foto(page, 'D-proximo');
  rec('D. (próximo) sem erro no console', erros.length === 0, erros);
  await ctx.close();
}

{
  // "No ar" só pela sala: linhas com ao_vivo=true (janela de 6 h / mesmo canal da Kick) não ficam "Ao vivo".
  const g = DADOS_TV_ABA['/api/tv/programas'];
  const kick = g.data.map((p) => (['row_10', 'row_11', 'row_13', 'row_8'].includes(p.id) ? { ...p, ao_vivo: true, finalizado: false } : p));
  // (1) sala sem nada no ar: cartão "Próximo", nenhum "Ao vivo" no calendário.
  {
    const { page, ctx, erros } = await abrir(browser, { dados: { '/api/tv/programas': { ...g, data: kick, sala: { ...g.sala, aoVivo: false, programaId: 'row_11' } } } });
    await irParaAba(page);
    rec('D. Kick/linha ao vivo sem Início real: cartão "Próximo", sem "Ao vivo"', (await page.locator('[data-cartao-sala]').getAttribute('data-cartao-sala')) === 'proximo' && !/AO VIVO/i.test(await page.locator('[data-cartao-sala]').innerText()), null);
    rec('D. Kick/linha ao vivo sem Início real: nenhuma linha "Ao vivo" hoje', (await page.locator('[data-dia-tv] li[data-estado="ao-vivo"]').count()) === 0, await lista(page));
    await page.getByRole('button', { name: 'Mês anterior' }).click(); await page.waitForTimeout(400);
    await dia(page, '2026-11-24').click(); await page.waitForTimeout(300);
    const l = await lista(page);
    rec('D. dia passado com ao_vivo na linha fica "passou"', l.length === 1 && l[0].estado === 'passou', l);
    rec('D. (Kick sem sala) sem erro no console', erros.length === 0, erros);
    await ctx.close();
  }
  // (2) sala no ar com row_10: só ela é "Ao vivo"; row_11 (mesmo dia) e row_13 (amanhã) não.
  {
    const { page, ctx, erros } = await abrir(browser, { dados: { '/api/tv/programas': { ...g, data: kick } } });
    await irParaAba(page);
    const l = await lista(page);
    rec('D. só o programa da sala fica "Ao vivo"', l.filter((x) => x.estado === 'ao-vivo').length === 1 && l.find((x) => x.estado === 'ao-vivo').t.startsWith('20:00 Red Carpet do VMA'), l);
    await dia(page, '2026-12-02').click(); await page.waitForTimeout(300);
    const l2 = await lista(page);
    rec('D. programa de outro dia com ao_vivo na linha não fica "Ao vivo"', l2.length === 1 && l2[0].estado === 'vem', l2);
    rec('D. (sala no ar) sem erro no console', erros.length === 0, erros);
    await ctx.close();
  }
}

// ---- E: medidas.
for (const [w, h] of [[320, 700], [390, 844], [768, 1024], [1300, 800]]) {
  const { page, ctx, erros } = await abrir(browser, { largura: w, altura: h });
  await irParaAba(page);
  await page.locator('[data-galeria-rc="ok"]').waitFor({ timeout: 15000 }).catch(() => {});
  const m = await page.evaluate(() => {
    const aba = document.querySelector('[data-aba-empire-tv]');
    const r = aba.getBoundingClientRect();
    const fora = [...aba.querySelectorAll('[data-cartao-sala], [data-calendario-tv] > div, [data-dia-tv] ul')].filter((e) => { const b = e.getBoundingClientRect(); return b.left < r.left - 1 || b.right > r.right + 1; }).length;
    return { lateral: document.documentElement.scrollWidth > innerWidth + 1 || aba.scrollWidth > aba.clientWidth + 1, fora, nomeMes: document.querySelector('[data-mes-tv]').scrollWidth <= document.querySelector('[data-mes-tv]').clientWidth + 1 };
  });
  rec(`E. ${w}px: sem rolagem lateral, nada fora da aba, nome do mês inteiro`, !m.lateral && m.fora === 0 && m.nomeMes, m);
  const celula = await page.locator('[data-dia]').first().boundingBox();
  rec(`E. ${w}px: dia do calendário com toque ≥ 44 px de altura e ≥ 40 px de largura (${Math.round(celula.width)}×${Math.round(celula.height)})`, celula.height >= 44 && celula.width >= 40, celula);
  await foto(page, `E-${w}`);
  rec(`E. ${w}px: sem erro no console`, erros.length === 0, erros);
  await ctx.close();
}

// ---- F: versão anterior sem mudança.
{
  const { page, ctx, erros } = await abrir(browser, { beta: { modo: 'todos', versao: 'anterior' } });
  await page.goto(BASE + '/tv');
  await page.getByRole('button', { name: /Assistir agora/ }).first().waitFor({ timeout: 30000 }).catch(() => {});
  rec('F. versão anterior: menu de antes, sem a aba nova', (await page.getByRole('button', { name: /Assistir agora/ }).first().isVisible().catch(() => false)) && (await page.locator('[data-aba-empire-tv]').count()) === 0, null);
  rec('F. versão anterior não pede a galeria', page.pedidosGaleria === 0, page.pedidosGaleria);
  rec('F. sem erro no console', erros.length === 0, erros);
  await ctx.close();
}

await browser.close();
const falhas = resultados.filter((r) => !r.ok);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} OK`);
process.exit(falhas.length ? 1 : 0);
