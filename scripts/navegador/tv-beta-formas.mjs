// Sala da TV no BETA (fase 1d, Task 12) — formas da sala: em pé, deitado, coluna e teclado aberto.
//
// /api/* e o chat do Supabase simulados (comum.mjs), como em tv-beta-chat.mjs. Jogador comum, beta.
//   A. 390×844, 844×390, 768×1024, 1300×800: a forma certa (`data-layout`), nada cobre o vídeo
//      (pontos do vídeo caem no próprio vídeo; deitado: tudo fora da coluna do chat e a faixa
//      de cima com os botões), sem rolagem lateral, 0 erros no console.
//   B. Teclado em pé: `visualViewport` simulado com 500 px (como o iPhone, janela inteira) e a
//      janela encolhida para 390×508 com o campo em foco (como o Android): vídeo no topo à vista,
//      campo de mensagem visível acima do teclado, forma continua "retrato".
//   C. Girar 390×844 → 844×390 → 390×844 com texto digitado, leitura no meio do chat e a folha
//      Participantes aberta: o texto, a mensagem no alto da leitura e a folha continuam; nenhuma
//      entrada nova no histórico; voltar fecha só a folha.
//   D. Coluna (1300×800 e 768×1024): a sala fica ao lado do trilho/barra lateral, as abas trocam o
//      conteúdo dentro da coluna sem folha e sem entrada no histórico; "Sua participação" abre na
//      coluna; Chat volta com o texto digitado.
//
// Uso: bun run build && (servidor em BASE, padrão http://localhost:8799)
//      node scripts/navegador/tv-beta-formas.mjs   (opcional BASE=..., FOTOS=<pasta>)

import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { carregarPlaywright, loginFalso, coletarErros, instalarRotas, estadoBeta, simularChatSupabase, DADOS_PADRAO, BASE_PADRAO } from './comum.mjs';

const BASE = BASE_PADRAO;
const FOTOS = process.env.FOTOS || '';
if (FOTOS) mkdirSync(FOTOS, { recursive: true });

const GRADE = [{ id: 'row_10', titulo: 'Red Carpet do VMA', categoria: 'Premiações', ao_vivo: true, finalizado: false, espectadores: 1214, data: '03/12/2026', horario: '20:00', stream_url: '', tipo_evento: 'EVENTOS OFICIAIS, PREMIAÇÕES, SUPERBOWL' }];
const SALA = { programaId: 'row_10', grupoChave: '03/12/2026|Red Carpet do VMA', aoVivo: true, proximo: null };
const ENQUETE = { id: 'e1', pergunta: 'Melhor look da noite?', tipo: 'unica', opcoes: ['Nova Valente', 'Íris Sol'], secreto: true, soFim: false, aberta: true, encerraEm: null, criadaEm: Date.now(), encerradaEm: null, contagem: [3, 2], pct: [60, 40], total: 5, vencedores: [0], meuVoto: null };

const NOMES = ['Oruã', 'Bia Kalli', 'Lumi Ray', 'Dante Cruz', 'Íris Sol', 'Kai Monroe'];
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const agora0 = Date.now();
const todas = [];
for (let n = 0; n < 120; n++) {
  // Textos de tamanhos diferentes: ao girar, as linhas quebram diferente.
  const texto = n % 3 === 0 ? `mensagem número ${n} com um texto bem mais comprido para quebrar em duas ou três linhas no celular em pé` : `mensagem número ${n}`;
  todas.push({ id: uid(n), programa_id: 'sala-empire-tv', user_name: NOMES[n % NOMES.length], user_id: `u${n % NOMES.length}`, user_photo: null, text: texto, reply_to: null, created_at: new Date(agora0 - (120 - n) * 20_000).toISOString() });
}

const resultados = [];
function rec(nome, ok, extra) {
  resultados.push({ nome, ok: !!ok, extra });
  console.log(`${ok ? 'OK  ' : 'FALHA'} ${nome}${ok ? '' : '  ' + JSON.stringify(extra)}`);
}

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

/** Página nova na sala, com o `visualViewport` falso (window.__vvAltura) instalado antes do app. */
async function abrirSala(largura, altura) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, serviceWorkers: 'block', hasTouch: true });
  await loginFalso(ctx, { perfil: 'jogador' });
  await ctx.addInitScript(() => {
    // Teclado do iPhone: a janela não encolhe; só visualViewport.height cai. Ligado com
    // window.__vvTeclado(altura) e desligado com window.__vvTeclado(null).
    const real = window.visualViewport;
    if (!real) return;
    const alvo = new EventTarget();
    let altura = null;
    const falso = {
      get height() { return altura ?? real.height; },
      get width() { return real.width; },
      get offsetTop() { return 0; },
      get offsetLeft() { return 0; },
      get pageTop() { return real.pageTop; },
      get pageLeft() { return real.pageLeft; },
      get scale() { return 1; },
      addEventListener: (t, f, o) => { alvo.addEventListener(t, f, o); real.addEventListener(t, f, o); },
      removeEventListener: (t, f, o) => { alvo.removeEventListener(t, f, o); real.removeEventListener(t, f, o); },
    };
    Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => falso });
    window.__vvTeclado = (a) => { altura = a; alvo.dispatchEvent(new Event('resize')); };
  });
  const page = await ctx.newPage();
  page.estado = estadoBeta({ modo: 'todos', versao: 'beta' });
  const erros = [];
  coletarErros(page, BASE, erros);
  await instalarRotas(page, BASE, {
    ...DADOS_PADRAO,
    '/api/tv/programas': () => ({ success: true, kick: {}, data: GRADE, sala: SALA }),
    '/api/tv/presenca': (req) => (req.method() === 'POST' ? { ok: true } : { success: true, data: [{ telegram_id: 'jogador-teste', nome: 'João', watched_seconds: 1500, percentual: 62 }] }),
    '/api/tv/enquetes': () => ({ ok: true, enquetes: [ENQUETE] }),
  });
  await simularChatSupabase(page, { mensagens: todas });
  await page.goto(BASE + '/tv');
  await page.getByRole('button', { name: /Assistir agora/ }).first().waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: /Assistir agora/ }).first().click();
  await page.locator('[data-chat-beta] [id^="tvmsg-"]').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1200);
  return { ctx, page, erros };
}
const foto = async (page, nome) => { if (FOTOS) await page.screenshot({ path: join(FOTOS, `${nome}.png`) }); };
const layout = (page) => page.locator('[data-sala-beta]').getAttribute('data-layout');

/** Pontos do vídeo que caem em outra coisa (nada cobre o vídeo). Deitado: fora da coluna do chat e a faixa de cima. */
async function pontosCobertos(page) {
  return page.evaluate(() => {
    const caixa = document.querySelector('[data-video-caixa]');
    const sala = document.querySelector('[data-sala-beta]');
    const r = caixa.getBoundingClientRect();
    const deitado = sala.getAttribute('data-layout') === 'deitado';
    const chat = deitado ? sala.querySelector('[data-chat-beta]').closest('.absolute').getBoundingClientRect() : null;
    const ruins = [];
    for (let i = 1; i < 10; i++) for (let j = 1; j < 6; j++) {
      const x = r.left + (r.width * i) / 10;
      const y = r.top + (r.height * j) / 6;
      if (deitado && x >= chat.left && y >= chat.top) continue; // a coluna do chat por cima é o desenho do deitado
      const el = document.elementFromPoint(x, y);
      if (!el || !caixa.contains(el)) ruins.push({ x: Math.round(x), y: Math.round(y), em: el ? `${el.tagName}.${String(el.className).slice(0, 40)}` : null });
    }
    if (r.top < 0 || r.left < 0 || r.right > innerWidth + 0.5 || r.height < 100) ruins.push({ caixa: { top: r.top, left: r.left, right: r.right, h: r.height } });
    return ruins;
  });
}
const semRolagemLateral = (page) => page.evaluate(() => {
  const sala = document.querySelector('[data-sala-beta]').getBoundingClientRect();
  return { doc: document.documentElement.scrollWidth, janela: innerWidth, salaDireita: Math.round(sala.right), ok: document.documentElement.scrollWidth <= innerWidth && sala.right <= innerWidth + 0.5 };
});
const campoVisivel = (page, limite) => page.locator('[data-caixa-beta] input').evaluate((el, lim) => {
  const r = el.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const topo = document.elementFromPoint(x, y);
  return { topo: Math.round(r.top), fundo: Math.round(r.bottom), limite: lim, ok: r.top >= 0 && r.bottom <= lim + 0.5 && (topo === el || el.contains(topo)) };
}, limite);

// ---- A: as quatro formas
const FORMAS = [[390, 844, 'retrato'], [844, 390, 'deitado'], [768, 1024, 'coluna'], [1300, 800, 'coluna']];
for (const [w, h, esperado] of FORMAS) {
  const { ctx, page, erros } = await abrirSala(w, h);
  rec(`A. ${w}×${h} → ${esperado}`, (await layout(page)) === esperado, await layout(page));
  const cob = await pontosCobertos(page);
  rec(`A. ${w}×${h}: nada cobre o vídeo`, cob.length === 0, cob.slice(0, 4));
  const lat = await semRolagemLateral(page);
  rec(`A. ${w}×${h}: sem rolagem lateral`, lat.ok, lat);
  const campo = await campoVisivel(page, h);
  rec(`A. ${w}×${h}: campo de mensagem visível`, campo.ok, campo);
  if (esperado === 'deitado') {
    const larg = await page.evaluate(() => { const c = document.querySelector('[data-chat-beta]').closest('.absolute').getBoundingClientRect(); return Math.round((c.width / innerWidth) * 100); });
    rec('A. deitado: chat na direita com ~38% da largura', larg >= 36 && larg <= 40, larg);
    const escondidos = await page.evaluate(() => ['header', '[data-abas-coluna]'].map((s) => { const el = document.querySelector(`[data-sala-beta] ${s}`); return !el || el.getBoundingClientRect().height === 0; }));
    rec('A. deitado: sem cabeçalho e sem fileira', escondidos.every(Boolean), escondidos);
  }
  await foto(page, `A-${w}x${h}`);
  rec(`A. ${w}×${h}: 0 erros no console`, erros.length === 0, erros);
  await ctx.close();
}

// ---- B: teclado aberto em pé
{
  const { ctx, page, erros } = await abrirSala(390, 844);
  const input = page.locator('[data-caixa-beta] input');
  await input.click();
  await page.evaluate(() => window.__vvTeclado(500));
  await page.waitForTimeout(500);
  rec('B. iPhone (visualViewport 500 px): continua retrato', (await layout(page)) === 'retrato', await layout(page));
  rec('B. iPhone: sala com a altura visível (500 px)', Math.round(await page.locator('[data-sala-beta]').evaluate((el) => el.getBoundingClientRect().height)) === 500, null);
  const campoI = await campoVisivel(page, 500);
  rec('B. iPhone: campo de mensagem visível acima do teclado', campoI.ok, campoI);
  const cobI = await pontosCobertos(page);
  rec('B. iPhone: vídeo no topo, nada o cobre', cobI.length === 0 && (await page.locator('[data-video-caixa]').evaluate((el) => el.getBoundingClientRect().top)) >= 0, cobI.slice(0, 3));
  const chatAlt = await page.locator('[data-chat-beta]').evaluate((el) => el.getBoundingClientRect().height);
  rec('B. iPhone: quem encolhe é o chat (vídeo 16:9 inteiro)', Math.round(await page.locator('[data-video-caixa]').evaluate((el) => el.getBoundingClientRect().height)) >= 219 && chatAlt > 60, { chatAlt });
  await foto(page, 'B-teclado-iphone');
  await page.evaluate(() => window.__vvTeclado(null));
  await page.waitForTimeout(300);
  // Android: a janela encolhe com o campo em foco.
  await input.focus();
  await page.setViewportSize({ width: 390, height: 508 });
  await page.waitForTimeout(600);
  rec('B. Android (janela 390×508 com foco): continua retrato', (await layout(page)) === 'retrato', await layout(page));
  const campoA = await campoVisivel(page, 508);
  rec('B. Android: campo de mensagem visível acima do teclado', campoA.ok, campoA);
  rec('B. Android: nada cobre o vídeo', (await pontosCobertos(page)).length === 0, null);
  await foto(page, 'B-teclado-android');
  rec('B. 0 erros no console', erros.length === 0, erros);
  await ctx.close();
}

// ---- C: girar sem perder nada
{
  const { ctx, page, erros } = await abrirSala(390, 844);
  const input = page.locator('[data-caixa-beta] input');
  await input.fill('texto digitado antes de girar');
  await page.locator('[data-chat-beta]').evaluate((el) => { el.scrollTop = el.scrollHeight / 2; el.dispatchEvent(new Event('scroll')); });
  await page.waitForTimeout(400);
  const ancora = await page.locator('[data-chat-beta]').evaluate((el) => {
    const topo = el.getBoundingClientRect().top;
    const linha = [...el.querySelectorAll('[id^="tvmsg-"]')].find((l) => l.getBoundingClientRect().bottom > topo);
    return { id: linha.id, d: linha.getBoundingClientRect().top - topo };
  });
  const distAncora = () => page.evaluate((id) => {
    const el = document.querySelector('[data-chat-beta]');
    return document.getElementById(id).getBoundingClientRect().top - el.getBoundingClientRect().top;
  }, ancora.id);
  const hist0 = await page.evaluate(() => history.length);
  const linhas0 = await page.locator('[data-chat-beta] [id^="tvmsg-"]').count();

  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(700);
  rec('C. girou para deitado', (await layout(page)) === 'deitado', await layout(page));
  rec('C. deitado: texto digitado continua', (await input.inputValue()) === 'texto digitado antes de girar', await input.inputValue());
  const dDeitado = await distAncora();
  rec('C. deitado: a mesma mensagem no alto da leitura', Math.abs(dDeitado - ancora.d) <= 2, { antes: ancora.d, depois: dDeitado });
  await foto(page, 'C-deitado');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(700);
  rec('C. voltou para retrato', (await layout(page)) === 'retrato', await layout(page));
  rec('C. retrato: texto digitado continua', (await input.inputValue()) === 'texto digitado antes de girar', await input.inputValue());
  const dVolta = await distAncora();
  rec('C. retrato: a leitura voltou para a mesma mensagem', Math.abs(dVolta - ancora.d) <= 2, { antes: ancora.d, depois: dVolta });
  rec('C. o chat não foi remontado (mesmas linhas)', (await page.locator('[data-chat-beta] [id^="tvmsg-"]').count()) === linhas0, null);
  rec('C. girar não criou entrada no histórico', (await page.evaluate(() => history.length)) === hist0, { antes: hist0, depois: await page.evaluate(() => history.length) });

  // Folha aberta durante o giro.
  await page.locator('[data-sala-beta] [data-scroll-item="participantes"] button').click();
  const folha = page.locator('[role=dialog][aria-label="Participantes"]');
  await folha.waitFor({ timeout: 5000 });
  await page.waitForTimeout(500);
  const hist1 = await page.evaluate(() => history.length);
  rec('C. folha Participantes empurrou 1 entrada', hist1 === hist0 + 1, { hist0, hist1 });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(700);
  rec('C. deitado: a folha continua aberta', await folha.isVisible(), null);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(700);
  rec('C. retrato: a folha continua aberta', await folha.isVisible(), null);
  rec('C. girar com a folha não criou entrada', (await page.evaluate(() => history.length)) === hist1, await page.evaluate(() => history.length));
  await page.goBack();
  await page.waitForTimeout(800);
  rec('C. voltar fecha só a folha (sala continua)', !(await folha.isVisible().catch(() => false)) && (await page.locator('[data-sala-beta]').count()) === 1, null);
  await page.goBack();
  await page.waitForTimeout(1000);
  rec('C. voltar de novo sai da sala (nenhuma entrada órfã)', (await page.locator('[data-sala-beta]').count()) === 0, null);
  rec('C. 0 erros no console', erros.length === 0, erros);
  await ctx.close();
}

// ---- D: coluna
for (const [w, h, esquerda] of [[1300, 800, 240], [768, 1024, 92]]) {
  const { ctx, page, erros } = await abrirSala(w, h);
  const sala = await page.locator('[data-sala-beta]').evaluate((el) => { const r = el.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right) }; });
  rec(`D. ${w}: sala ao lado da barra lateral (${esquerda} px), não de ponta a ponta`, sala.left === esquerda && sala.right === w, sala);
  const navVisivel = await page.evaluate((x) => { const el = document.elementFromPoint(x, 300); return !!el && !el.closest('[data-sala-beta]') && !!el.closest('nav, aside'); }, Math.floor(esquerda / 2));
  rec(`D. ${w}: trilho/barra lateral à vista`, navVisivel, null);
  const input = page.locator('[data-caixa-beta] input');
  await input.fill('texto da coluna');
  const hist0 = await page.evaluate(() => history.length);
  const abas = await page.locator('[data-abas-coluna] [data-scroll-item]').evaluateAll((els) => els.map((e) => e.getAttribute('data-scroll-item')));
  rec(`D. ${w}: abas Chat · Red Carpet · Participantes · Enquetes · Sobre`, abas.join(',') === 'chat,redcarpet,participantes,enquetes,sobre', abas);
  rec(`D. ${w}: sem a fileira de folhas embaixo do vídeo`, await page.locator('[data-sala-beta] > div:not([data-coluna-sala]) [data-scroll-item="participantes"]').evaluate((el) => el.getBoundingClientRect().height === 0).catch(() => true), null);
  for (const aba of ['participantes', 'enquetes', 'sobre', 'redcarpet']) {
    await page.locator(`[data-abas-coluna] [data-scroll-item="${aba}"] button`).click();
    await page.waitForTimeout(500);
    const secao = await page.locator('[data-coluna-sala] [data-secao-coluna]').getAttribute('data-secao-coluna').catch(() => null);
    const dialogos = await page.locator('[role=dialog]').count();
    rec(`D. ${w}: aba ${aba} troca o conteúdo na coluna, sem folha`, secao === aba && dialogos === 0, { secao, dialogos });
    rec(`D. ${w}: aba ${aba} marcada`, (await page.locator(`[data-abas-coluna] [data-scroll-item="${aba}"] button`).getAttribute('aria-pressed')) === 'true', null);
  }
  await foto(page, `D-${w}-redcarpet`);
  await page.locator('[data-sala-beta] [aria-label^="Sua participação"]').first().click();
  await page.waitForTimeout(500);
  rec(`D. ${w}: "Sua participação" abre na coluna`, (await page.locator('[data-coluna-sala] [data-secao-coluna="minha"]').count()) === 1 && (await page.locator('[role=dialog]').count()) === 0, null);
  await page.locator('[data-abas-coluna] [data-scroll-item="chat"] button').click();
  await page.waitForTimeout(500);
  rec(`D. ${w}: Chat volta, com o texto digitado`, (await page.locator('[data-coluna-sala] [data-secao-coluna]').count()) === 0 && (await input.inputValue()) === 'texto da coluna' && (await input.isVisible()), null);
  rec(`D. ${w}: trocar de aba não criou entrada no histórico`, (await page.evaluate(() => history.length)) === hist0, { antes: hist0, depois: await page.evaluate(() => history.length) });
  const lat = await semRolagemLateral(page);
  rec(`D. ${w}: sem rolagem lateral`, lat.ok, lat);
  rec(`D. ${w}: 0 erros no console`, erros.length === 0, erros);
  await ctx.close();
}

await browser.close();
const falhas = resultados.filter((r) => !r.ok);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} OK`);
process.exit(falhas.length ? 1 : 0);
