// Sala da Empire TV no BETA (fase 1d, Task 9): voltar = tela anterior com as folhas da sala.
//
// A entrada da sala é empurrada pela camada antiga de tv.tsx (`empurrarEntradaDaSala`, marca
// `tvSala` no state); as folhas do Beta usam `useHistoryOverlay`. Este roteiro prova que as duas
// convivem na ordem pedida pelo brief:
//   A. entrar na sala → abrir a folha Enquetes → 1 voltar fecha só a folha → 1 voltar sai da sala
//      → avançar (2×) não reabre a folha.
//   B. abrir a folha Participantes e fechar pelo ✕ → 1 voltar sai da sala (sem entrada órfã).
//   C. ⌄ minimizar com a sala aberta → menu com o mini player; 1 voltar não reabre a sala.
// Jogador comum na versão beta (chave "todos") e admin (A também como admin).
//
// Uso: bun run build && bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//      node scripts/navegador/tv-beta-voltar.mjs   (opcional BASE=..., FOTOS=<pasta>)

import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { carregarPlaywright, loginFalso, coletarErros, instalarRotas, estadoBeta, simularFotosLook, DADOS_PADRAO, DADOS_TV_ABA, BASE_PADRAO } from './comum.mjs';

const BASE = BASE_PADRAO;
const FOTOS = process.env.FOTOS || '';
if (FOTOS) mkdirSync(FOTOS, { recursive: true });

const linha = (id, titulo, horario, ao_vivo, categoria = 'Especial') => ({ id, titulo, categoria, ao_vivo, finalizado: false, espectadores: ao_vivo ? 1214 : 0, data: '03/12/2026', horario, stream_url: '' });
// Programa A é de premiação (tem Red Carpet).
const GRADE = [linha('row_10', 'Red Carpet do VMA', '20:00', true, 'Premiações'), linha('row_12', 'Programa B', '21:20', false)];
GRADE[0].tipo_evento = 'EVENTOS OFICIAIS, PREMIAÇÕES, SUPERBOWL';
const SALA = { programaId: 'row_10', grupoChave: '03/12/2026|Red Carpet do VMA', aoVivo: true, proximo: { programaId: 'row_12', titulo: 'Programa B', data: '03/12/2026', horario: '21:20' } };

const resultados = [];
function rec(nome, ok, extra) {
  resultados.push({ nome, ok: !!ok, extra });
  console.log(`${ok ? 'OK  ' : 'FALHA'} ${nome}${ok ? '' : '  ' + JSON.stringify(extra)}`);
}

async function abrir(browser, perfil) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await loginFalso(ctx, { perfil });
  const page = await ctx.newPage();
  page.estado = estadoBeta({ modo: 'todos', versao: 'beta' });
  const erros = [];
  coletarErros(page, BASE, erros);
  await instalarRotas(page, BASE, {
    ...DADOS_PADRAO,
    '/api/tv/programas': () => ({ success: true, kick: {}, data: GRADE, sala: SALA }),
    '/api/tv/presenca': (req) => (req.method() === 'POST' ? { ok: true } : { success: true, data: [] }),
    // Um look no Red Carpet da sala (Task 13: tela cheia da foto com voltar próprio).
    '/api/tv/red-carpet': (req) => (req.method() === 'GET' ? { success: true, data: [{ ...DADOS_TV_ABA['/api/tv/red-carpet/galeria'].grupos[0].posts[0], programaId: 'row_10' }] } : { success: true }),
  });
  await simularFotosLook(page);
  await page.route('**/rest/v1/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': '0-0/*' }, body: '[]' }));
  await page.routeWebSocket(/\/realtime\/v1\/websocket/, (ws) => {
    ws.onMessage((raw) => {
      let m; try { m = JSON.parse(String(raw)); } catch { return; }
      const [joinRef, ref, topic, event, payload] = m;
      const resp = (r) => ws.send(JSON.stringify([joinRef, ref, topic, 'phx_reply', { status: 'ok', response: r }]));
      if (event === 'phx_join') return resp({ postgres_changes: (payload?.config?.postgres_changes || []).map((f, i) => ({ ...f, id: 100 + i })) });
      resp({});
    });
  });
  return { page, ctx, erros };
}

const loc = (p) => p.evaluate(() => decodeURIComponent(location.pathname + location.search));
const naSala = (p) => p.locator('button[aria-label="Minimizar (continua tocando)"]').isVisible().catch(() => false);
const noMenu = (p) => p.getByRole('button', { name: /Assistir agora|Entrar na sala/ }).first().isVisible().catch(() => false);
const folha = (p, nome) => p.locator(`[role=dialog][aria-label="${nome}"]`);
const folhaAberta = async (p, nome) => (await folha(p, nome).count()) > 0 && (await folha(p, nome).first().isVisible().catch(() => false));
const chip = (p, texto) => p.locator('[data-sala-beta] [data-scroll-item] button', { hasText: texto }).first();
const foto = async (p, nome) => { if (FOTOS) await p.screenshot({ path: join(FOTOS, `${nome}.png`) }); };
const URL_SALA = /^\/tv\?sala="?ao-vivo"?$/;
const ENQ = '📊 Enquetes desta sala';

async function entrar(page) {
  await page.goto(BASE + '/tv');
  await page.getByRole('button', { name: /Assistir agora|Entrar na sala/ }).first().waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: /Assistir agora|Entrar na sala/ }).first().click();
  await page.locator('button[aria-label="Minimizar (continua tocando)"]').waitFor({ timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
}

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

for (const perfil of ['jogador', 'admin']) {
  // ---- A: Enquetes, voltar, voltar, avançar.
  {
    const { page, ctx, erros } = await abrir(browser, perfil);
    await entrar(page);
    rec(`[${perfil}] A. entrou na sala (?sala=ao-vivo)`, URL_SALA.test(await loc(page)) && (await naSala(page)), await loc(page));
    rec(`[${perfil}] A. sala do Beta (fileira de folhas)`, (await page.locator('[data-sala-beta]').count()) > 0, null);
    await chip(page, 'Enquetes').click({ timeout: 5000 }).catch((e) => rec(`[${perfil}] A. toque em Enquetes`, false, String(e).slice(0, 120)));
    await page.waitForTimeout(700);
    rec(`[${perfil}] A. folha Enquetes aberta`, await folhaAberta(page, ENQ), null);
    await foto(page, `${perfil}-A-folha`);
    await page.goBack();
    await page.waitForTimeout(900);
    rec(`[${perfil}] A. 1 voltar fecha só a folha`, !(await folhaAberta(page, ENQ)) && (await naSala(page)) && URL_SALA.test(await loc(page)), { url: await loc(page), sala: await naSala(page) });
    await page.goBack();
    await page.waitForTimeout(1200);
    rec(`[${perfil}] A. 1 voltar sai da sala`, (await loc(page)) === '/tv' && !(await naSala(page)) && (await noMenu(page)), await loc(page));
    await page.goForward();
    await page.waitForTimeout(1200);
    rec(`[${perfil}] A. avançar não reabre a folha`, !(await folhaAberta(page, ENQ)), { url: await loc(page) });
    await page.goForward();
    await page.waitForTimeout(1200);
    rec(`[${perfil}] A. avançar de novo não reabre a folha`, !(await folhaAberta(page, ENQ)), { url: await loc(page) });
    rec(`[${perfil}] A. sem erro no console`, erros.length === 0, erros);
    await ctx.close();
  }
  if (perfil === 'admin') {
    // ---- D (admin): "Nova enquete" na folha Enquetes fecha a folha e só depois abre a folha antiga
    // (camada que troca o state inteiro): voltar fecha a Nova enquete, voltar de novo sai da sala.
    const { page, ctx, erros } = await abrir(browser, perfil);
    await entrar(page);
    rec('D. fileira tem Red Carpet (programa de premiação)', (await chip(page, 'Red Carpet').count()) === 1, null);
    rec('D. barra só-admin na sala', (await page.locator('[data-admin-evento]').count()) === 1, null);
    rec('D. "Término" escondido antes do Início', (await page.locator('[data-admin-evento]').getByRole('button', { name: /Término/ }).count()) === 0 && (await page.locator('[data-admin-evento]').getByRole('button', { name: /Início do evento/ }).isVisible()), null);
    await chip(page, 'Red Carpet').click();
    await page.waitForTimeout(900);
    rec('D. folha Red Carpet aberta', await folhaAberta(page, 'Red Carpet'), null);
    await foto(page, 'admin-D-redcarpet');
    // Tela cheia da foto (variante do Beta): 1 voltar fecha só ela; a folha continua.
    const rc = folha(page, 'Red Carpet');
    await rc.locator('[aria-label^="Ver foto do look 1 de 3"]').first().click({ timeout: 8000 }).catch((e) => rec('D. toque na foto do look', false, String(e).slice(0, 120)));
    await page.waitForTimeout(700);
    rec('D. foto abre a tela cheia', await page.locator('[data-rc-tela-cheia]').isVisible().catch(() => false), null);
    const setasRc = await rc.locator('button[aria-label="Próxima foto"]').evaluateAll((bs) => bs.map((b) => Math.round(Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height))));
    rec('D. seta do carrossel da sala com alvo ≥ 44', setasRc.length >= 1 && setasRc.every((x) => x >= 44), setasRc);
    await page.goBack();
    await page.waitForTimeout(900);
    rec('D. 1 voltar fecha só a tela cheia (folha Red Carpet continua)', !(await page.locator('[data-rc-tela-cheia]').isVisible().catch(() => false)) && (await folhaAberta(page, 'Red Carpet')) && (await naSala(page)), null);
    await page.goBack();
    await page.waitForTimeout(900);
    rec('D. voltar fecha só a folha Red Carpet', !(await folhaAberta(page, 'Red Carpet')) && (await naSala(page)), null);
    await chip(page, 'Enquetes').click();
    await page.waitForTimeout(700);
    await folha(page, ENQ).getByRole('button', { name: /Nova enquete/ }).click().catch((e) => rec('D. toque em Nova enquete', false, String(e).slice(0, 120)));
    await page.waitForTimeout(1500);
    rec('D. Nova enquete aberta e a folha Enquetes fechada', (await page.locator('[role=dialog][aria-label="Nova enquete"]').isVisible().catch(() => false)) && !(await folhaAberta(page, ENQ)), null);
    await page.goBack();
    await page.waitForTimeout(900);
    rec('D. 1 voltar fecha a Nova enquete (sala continua)', !(await page.locator('[role=dialog][aria-label="Nova enquete"]').isVisible().catch(() => false)) && (await naSala(page)), await loc(page));
    await page.goBack();
    await page.waitForTimeout(1200);
    rec('D. 1 voltar sai da sala', (await loc(page)) === '/tv' && !(await naSala(page)), await loc(page));
    rec('D. sem erro no console', erros.length === 0, erros);
    await ctx.close();
    continue;
  }
  // ---- B: folha fechada pelo ✕ não deixa entrada órfã.
  {
    const { page, ctx, erros } = await abrir(browser, perfil);
    await entrar(page);
    await chip(page, 'Participantes').click({ timeout: 5000 }).catch((e) => rec('B. toque em Participantes', false, String(e).slice(0, 120)));
    await page.waitForTimeout(700);
    rec('B. folha Participantes aberta', await folhaAberta(page, 'Participantes'), null);
    await folha(page, 'Participantes').getByRole('button', { name: 'Fechar' }).click().catch((e) => rec('B. toque no ✕ da folha', false, String(e).slice(0, 120)));
    await page.waitForTimeout(900);
    rec('B. ✕ fecha a folha e a sala continua', !(await folhaAberta(page, 'Participantes')) && (await naSala(page)), null);
    await page.goBack();
    await page.waitForTimeout(1200);
    rec('B. 1 voltar depois do ✕ sai da sala', (await loc(page)) === '/tv' && !(await naSala(page)), await loc(page));
    // Sobre pela faixa fina (nome do programa).
    await entrar(page);
    await page.locator('[data-sala-beta] [data-faixa-programa]').click().catch((e) => rec('B. toque na faixa fina', false, String(e).slice(0, 120)));
    await page.waitForTimeout(700);
    rec('B. faixa fina abre a folha Sobre', await folhaAberta(page, 'Red Carpet do VMA'), null);
    await page.goBack();
    await page.waitForTimeout(900);
    rec('B. voltar fecha a folha Sobre', !(await folhaAberta(page, 'Red Carpet do VMA')) && (await naSala(page)), null);
    // Círculo de participação abre a folha "Sua participação" (6.19.1); 1 voltar fecha só ela.
    const SUA = /^Sua participação/;
    const suaAberta = async () => (await page.locator('[role=dialog]').filter({ hasText: SUA }).first().isVisible().catch(() => false));
    await page.locator('[data-sala-beta] button[aria-label^="Sua participação"]').click({ timeout: 5000 }).catch((e) => rec('B. toque no círculo de participação', false, String(e).slice(0, 120)));
    await page.waitForTimeout(700);
    rec('B. círculo abre a folha "Sua participação"', await suaAberta(), null);
    rec('B. folha "Sua participação" traz o prestígio', await page.getByText(/para o prestígio "Assistir TV"/).first().isVisible().catch(() => false), null);
    await page.goBack();
    await page.waitForTimeout(900);
    rec('B. 1 voltar fecha só a folha "Sua participação"', !(await suaAberta()) && (await naSala(page)) && URL_SALA.test(await loc(page)), { url: await loc(page) });
    rec('B. sem erro no console', erros.length === 0, erros);
    await ctx.close();
  }
  // ---- C: minimizar.
  {
    const { page, ctx, erros } = await abrir(browser, perfil);
    await entrar(page);
    await page.locator('button[aria-label="Minimizar (continua tocando)"]').click();
    await page.waitForTimeout(1200);
    rec('C. ⌄ minimizar sai da sala para o menu', (await loc(page)) === '/tv' && !(await naSala(page)), await loc(page));
    rec('C. sem erro no console', erros.length === 0, erros);
    await ctx.close();
  }
}

await browser.close();
const falhas = resultados.filter((r) => !r.ok);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} OK`);
process.exit(falhas.length ? 1 : 0);
