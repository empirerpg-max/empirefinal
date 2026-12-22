// Sala da TV no BETA (fase 1d, Task 12) — formas da sala: em pé, deitado, coluna e teclado aberto.
//
// /api/* e o chat do Supabase simulados (comum.mjs), como em tv-beta-chat.mjs. Jogador comum, beta.
//   A. 390×844, 844×390, 768×1024 (retrato, decisão do dono 04/12), 1024×768, 1300×800: a forma certa (`data-layout`), nada cobre o vídeo
//      (pontos do vídeo caem no próprio vídeo; deitado: tudo fora da coluna do chat e a faixa
//      de cima com os botões), sem rolagem lateral, 0 erros no console.
//   B. Teclado em pé: `visualViewport` simulado com 500 px (como o iPhone, janela inteira) e a
//      janela encolhida para 390×508 com o campo em foco (como o Android): vídeo no topo à vista,
//      campo de mensagem visível acima do teclado, forma continua "retrato".
//   C. Girar 390×844 → 844×390 → 390×844 com texto digitado, leitura no meio do chat e a folha
//      Participantes aberta: o texto, a mensagem no alto da leitura e a folha continuam; nenhuma
//      entrada nova no histórico; voltar fecha só a folha.
//   D. Coluna (1300×800, 1024×768 com barra de 240 px e 960×600 com o trilho de 92 px): a sala fica ao lado do trilho/barra lateral; a fileira fica
//      embaixo do vídeo (correção 2, como no protótipo) e troca o conteúdo da coluna sem folha e
//      sem entrada no histórico; volta ao chat por "‹ Chat" e pelo item ativo; "Sua participação"
//      abre na coluna; o chat da coluna começa pela faixa da enquete.
//   E. (correção 1) Deitado: recuo do entalhe forçado por estilo (o Chromium não tem entalhe) — ⌄,
//      Ao vivo e o chat ficam fora dele; Aa, GIF e 📊 (admin) continuam na caixa com 44 px de toque;
//      o aviso de enquete no chat abre a folha Enquetes (é por ela que se vota deitado).
//   F. (correção 1) Toque no vídeo com o player do app (HLS segurado por page.route, nunca falha
//      no tempo do teste): `data-controles` alterna visiveis → limpo → visiveis, em pé e deitado.
//   G. (correção 1) Retrato com a folha Participantes aberta → janela de computador (1300): a
//      seção aparece na coluna, sem folha e sem marca de camada no histórico; Chat; volta ao
//      retrato e 1 voltar sai da sala. Variante sem trocar para Chat: a folha volta no retrato,
//      voltar fecha só ela e o voltar seguinte sai da sala.
//   H. (revisão final, M1) Recarga adiada (chunk desatualizado com a sala aberta) no DEITADO: depois
//      que o aviso some (15 s), o "Atualizar" aparece por cima do vídeo, no alto à esquerda, logo à
//      direita de ⌄/Ao vivo (como a versão anterior, `sobreVideo`), fora do entalhe e da coluna do
//      chat, com ≥ 44 px de toque, e continua à vista quando os controles do vídeo somem. Ao virar
//      para o retrato ele volta para a faixa (fora do vídeo).
//   I. (fase 1d.2) Tablet girando 768×1024 → 1024×768 → 768×1024 com texto digitado e leitura no
//      meio do chat: retrato → coluna → retrato, o chat não remonta (mesmas linhas), o texto e a
//      mensagem no alto da leitura continuam, nenhuma entrada nova no histórico.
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
// Aviso de enquete aberta no fim (abre a folha Enquetes).
todas.push({ id: uid(500), programa_id: 'sala-empire-tv', user_name: 'Empire TV', user_id: 'empire-tv', user_photo: null, text: 'ENQ::e1', reply_to: null, created_at: new Date(agora0 - 1000).toISOString() });

const resultados = [];
function rec(nome, ok, extra) {
  resultados.push({ nome, ok: !!ok, extra });
  console.log(`${ok ? 'OK  ' : 'FALHA'} ${nome}${ok ? '' : '  ' + JSON.stringify(extra)}`);
}

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

/** Página nova na sala, com o `visualViewport` falso (window.__vvAltura) instalado antes do app. */
async function abrirSala(largura, altura, o = {}) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, serviceWorkers: 'block', hasTouch: true });
  await loginFalso(ctx, { perfil: o.perfil ?? 'jogador' });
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
    '/api/tv/programas': () => ({ success: true, kick: o.kick ?? {}, data: o.grade ?? GRADE, sala: SALA }),
    '/api/tv/presenca': (req) => (req.method() === 'POST' ? { ok: true } : { success: true, data: [{ telegram_id: 'jogador-teste', nome: 'João', watched_seconds: 1500, percentual: 62 }] }),
    '/api/tv/enquetes': () => ({ ok: true, enquetes: [ENQUETE] }),
  });
  await simularChatSupabase(page, { mensagens: todas });
  if (o.antes) await o.antes(page);
  await page.goto(BASE + '/tv');
  await page.getByRole('button', { name: /Assistir agora|Entrar na sala/ }).first().waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: /Assistir agora|Entrar na sala/ }).first().click();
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
const FORMAS = [[390, 844, 'retrato'], [844, 390, 'deitado'], [768, 1024, 'retrato'], [1024, 768, 'coluna'], [960, 600, 'coluna'], [1300, 800, 'coluna']];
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
    const semCabecalho = await page.evaluate(() => document.querySelector('[data-sala-beta] header').getBoundingClientRect().height === 0);
    rec('A. deitado: sem cabeçalho', semCabecalho, null);
  }
  // A fileira (Red Carpet · Participantes · …) fica embaixo do vídeo em pé e na coluna (protótipo)
  // e some deitado. A mesma checagem dá "à vista" nas outras formas, então falharia se aparecesse deitado.
  const fileiraAlt = await page.locator('[data-sala-beta] [data-fileira-sala]').evaluate((el) => el.getBoundingClientRect().height);
  if (esperado === 'deitado') rec(`A. ${w}×${h}: sem a fileira`, fileiraAlt === 0, fileiraAlt);
  else rec(`A. ${w}×${h}: fileira à vista`, fileiraAlt > 40, fileiraAlt);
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
for (const [w, h, esquerda] of [[1300, 800, 240], [1024, 768, 240], [960, 600, 92]]) {
  const { ctx, page, erros } = await abrirSala(w, h);
  const sala = await page.locator('[data-sala-beta]').evaluate((el) => { const r = el.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right) }; });
  rec(`D. ${w}: sala ao lado da barra lateral (${esquerda} px), não de ponta a ponta`, sala.left === esquerda && sala.right === w, sala);
  const navVisivel = await page.evaluate((x) => { const el = document.elementFromPoint(x, 300); return !!el && !el.closest('[data-sala-beta]') && !!el.closest('nav, aside'); }, Math.floor(esquerda / 2));
  rec(`D. ${w}: trilho/barra lateral à vista`, navVisivel, null);
  const input = page.locator('[data-caixa-beta] input');
  await input.fill('texto da coluna');
  const hist0 = await page.evaluate(() => history.length);
  const fileira = page.locator('[data-sala-beta] [data-fileira-sala]');
  const abas = await fileira.locator('[data-scroll-item]').evaluateAll((els) => els.map((e) => e.getAttribute('data-scroll-item')));
  rec(`D. ${w}: fileira Red Carpet · Participantes · Enquetes · Sobre (sem Chat)`, abas.join(',') === 'redcarpet,participantes,enquetes,sobre', abas);
  const pos = await page.evaluate(() => {
    const sala = document.querySelector('[data-sala-beta]');
    const f = sala.querySelector('[data-fileira-sala]').getBoundingClientRect();
    const v = sala.querySelector('[data-video-caixa]').getBoundingClientRect();
    const c = sala.querySelector('[data-coluna-sala]').getBoundingClientRect();
    return { fTopo: Math.round(f.top), vFundo: Math.round(v.bottom), fDir: Math.round(f.right), cEsq: Math.round(c.left), dentroColuna: !!sala.querySelector('[data-coluna-sala] [data-fileira-sala]') };
  });
  rec(`D. ${w}: fileira embaixo do vídeo, à esquerda da coluna do chat`, pos.fTopo >= pos.vFundo && pos.fDir <= pos.cEsq + 1 && !pos.dentroColuna, pos);
  rec(`D. ${w}: chat da coluna começa pela faixa da enquete fixada`, await page.evaluate(() => {
    const col = document.querySelector('[data-coluna-sala]').getBoundingClientRect();
    const faixa = document.querySelector('[data-coluna-sala] [data-enquete-faixa]');
    return !!faixa && Math.abs(faixa.getBoundingClientRect().top - col.top) <= 1;
  }), null);
  for (const aba of ['participantes', 'enquetes', 'sobre', 'redcarpet']) {
    await fileira.locator(`[data-scroll-item="${aba}"] button`).click();
    await page.waitForTimeout(500);
    const secao = await page.locator('[data-coluna-sala] [data-secao-coluna]').getAttribute('data-secao-coluna').catch(() => null);
    const dialogos = await page.locator('[role=dialog]').count();
    rec(`D. ${w}: aba ${aba} troca o conteúdo na coluna, sem folha`, secao === aba && dialogos === 0, { secao, dialogos });
    rec(`D. ${w}: item ${aba} marcado`, (await fileira.locator(`[data-scroll-item="${aba}"] button`).getAttribute('aria-pressed')) === 'true', null);
  }
  // Tocar de novo no item ativo volta ao chat.
  await fileira.locator('[data-scroll-item="redcarpet"] button').click();
  await page.waitForTimeout(500);
  rec(`D. ${w}: tocar de novo no item ativo volta ao chat`, (await page.locator('[data-coluna-sala] [data-secao-coluna]').count()) === 0 && (await input.isVisible()) && (await fileira.locator('button[aria-pressed="true"]').count()) === 0, null);
  // "‹ Chat" no topo da coluna volta ao chat.
  await fileira.locator('[data-scroll-item="participantes"] button').click();
  await page.waitForTimeout(500);
  const voltarChat = page.locator('[data-coluna-sala] [data-voltar-chat]');
  const vc = await voltarChat.boundingBox();
  rec(`D. ${w}: "‹ Chat" no topo da coluna, com 44 px`, !!vc && vc.height >= 44 && (await voltarChat.innerText()).trim() === 'Chat', vc);
  await voltarChat.click();
  await page.waitForTimeout(500);
  rec(`D. ${w}: "‹ Chat" volta ao chat`, (await page.locator('[data-coluna-sala] [data-secao-coluna]').count()) === 0 && (await input.isVisible()), null);
  await foto(page, `D-${w}-redcarpet`);
  await page.locator('[data-sala-beta] [aria-label^="Sua participação"]').first().click();
  await page.waitForTimeout(500);
  rec(`D. ${w}: "Sua participação" abre na coluna`, (await page.locator('[data-coluna-sala] [data-secao-coluna="minha"]').count()) === 1 && (await page.locator('[role=dialog]').count()) === 0, null);
  await page.locator('[data-coluna-sala] [data-voltar-chat]').click();
  await page.waitForTimeout(500);
  rec(`D. ${w}: Chat volta, com o texto digitado`, (await page.locator('[data-coluna-sala] [data-secao-coluna]').count()) === 0 && (await input.inputValue()) === 'texto da coluna' && (await input.isVisible()), null);
  rec(`D. ${w}: trocar de seção não criou entrada no histórico`, (await page.evaluate(() => history.length)) === hist0, { antes: hist0, depois: await page.evaluate(() => history.length) });
  const lat = await semRolagemLateral(page);
  rec(`D. ${w}: sem rolagem lateral`, lat.ok, lat);
  rec(`D. ${w}: 0 erros no console`, erros.length === 0, erros);
  await ctx.close();
}

// ---- E: deitado — entalhe, caixa completa e votar
for (const perfil of ['jogador', 'admin']) {
  const { ctx, page, erros } = await abrirSala(844, 390, { perfil });
  const estilo = await page.locator('[data-sala-beta]').evaluate((el) => ({ esq: el.style.getPropertyValue('--recuo-esq'), dir: el.style.getPropertyValue('--recuo-dir') }));
  rec(`E. ${perfil}: recuo do entalhe vem de env(safe-area-inset-left/right)`, /safe-area-inset-left/.test(estilo.esq) && /safe-area-inset-right/.test(estilo.dir), estilo);
  await page.addStyleTag({ content: '[data-sala-beta]{--recuo-esq:47px !important;--recuo-dir:47px !important}' });
  await page.waitForTimeout(300);
  const m = await page.evaluate(() => {
    const sala = document.querySelector('[data-sala-beta]');
    const min = sala.querySelector('[aria-label="Minimizar (continua tocando)"]').getBoundingClientRect();
    const vid = sala.querySelector('[data-video-caixa]').getBoundingClientRect();
    const chat = sala.querySelector('[data-chat-beta]').closest('.absolute').getBoundingClientRect();
    return { minEsq: Math.round(min.left), vidEsq: Math.round(vid.left), vidDir: Math.round(innerWidth - vid.right), chatDir: Math.round(innerWidth - chat.right) };
  });
  rec(`E. ${perfil}: ⌄ minimizar, vídeo e chat fora do entalhe (47 px forçados)`, m.minEsq >= 47 && m.vidEsq === 47 && m.vidDir === 47 && m.chatDir === 47, m);
  const botoes = await page.locator('[data-caixa-beta] button').evaluateAll((bs) => bs.filter((b) => b.getBoundingClientRect().width > 0).map((b) => {
    const r = b.getBoundingClientRect(); const a = getComputedStyle(b, '::before');
    const alt = Math.max(r.height, parseFloat(a.height) || 0); const larg = Math.max(r.width, parseFloat(a.width) || 0);
    return { nome: b.getAttribute('aria-label'), alt: Math.round(alt), larg: Math.round(larg) };
  }));
  const nomes = botoes.map((b) => b.nome);
  const esperados = ['Negrito e itálico', 'GIF e stickers', ...(perfil === 'admin' ? ['Criar enquete (só admin)'] : []), 'Enviar'];
  rec(`E. ${perfil}: deitado mantém ${esperados.join(', ')}`, esperados.every((n) => nomes.includes(n)), nomes);
  rec(`E. ${perfil}: botões da caixa com ≥ 44 px de toque`, botoes.every((b) => b.alt >= 44 && b.larg >= 44), botoes);
  const campoL = await page.locator('[data-caixa-beta] input').evaluate((el) => Math.round(el.getBoundingClientRect().width));
  rec(`E. ${perfil}: campo de mensagem com espaço para digitar`, campoL >= 100, campoL);
  const lat = await semRolagemLateral(page);
  rec(`E. ${perfil}: sem rolagem lateral`, lat.ok, lat);
  await foto(page, `E-deitado-${perfil}`);
  if (perfil === 'jogador') {
    await page.locator('[data-chat-beta] [data-aviso-enquete="e1"] button').click();
    const folhaEnq = page.locator('[role=dialog][aria-label="📊 Enquetes desta sala"]');
    await folhaEnq.waitFor({ timeout: 5000 }).catch(() => {});
    rec('E. deitado: o aviso de enquete abre a folha Enquetes (votar)', await folhaEnq.isVisible().catch(() => false), null);
    await page.goBack();
    await page.waitForTimeout(800);
    rec('E. deitado: voltar fecha só a folha', !(await folhaEnq.isVisible().catch(() => false)) && (await page.locator('[data-sala-beta]').count()) === 1, null);
  }
  rec(`E. ${perfil}: 0 erros no console`, erros.length === 0, erros);
  await ctx.close();
}

// ---- F: toque no vídeo com o player do app
// O link do player do app vem da Kick ao vivo na resposta da grade (`kick.<canal>.playbackUrl`).
const GRADE_HLS = [{ ...GRADE[0], stream_url: 'https://kick.com/empiretv' }];
const KICK_HLS = { empiretv: { live: true, viewers: 1214, playbackUrl: `${BASE}/hls-teste/sala.m3u8` } };
const segurarHls = async (page) => {
  await page.addInitScript(() => { try { localStorage.setItem('tvPlayerModo', 'app'); } catch {} });
  // A lista do HLS nunca responde no tempo do teste: o player do app fica montado, sem falhar.
  await page.route('**/hls-teste/**', () => {});
};
for (const [w, h] of [[390, 844], [844, 390]]) {
  const { ctx, page, erros } = await abrirSala(w, h, { grade: GRADE_HLS, kick: KICK_HLS, antes: segurarHls });
  const video = page.locator('[data-video-sala]');
  rec(`F. ${w}×${h}: player do app montado`, (await page.locator('[data-video-sala] video').count()) === 1, null);
  rec(`F. ${w}×${h}: botões à vista ao abrir`, (await video.getAttribute('data-controles')) === 'visiveis', await video.getAttribute('data-controles'));
  const r = await page.locator('[data-video-caixa]').boundingBox();
  const ponto = { x: r.x + r.width * 0.3, y: r.y + r.height * 0.6 };
  await page.touchscreen.tap(ponto.x, ponto.y);
  await page.waitForTimeout(400);
  rec(`F. ${w}×${h}: toque no vídeo esconde os botões`, (await video.getAttribute('data-controles')) === 'limpo', await video.getAttribute('data-controles'));
  await page.touchscreen.tap(ponto.x, ponto.y);
  await page.waitForTimeout(400);
  rec(`F. ${w}×${h}: outro toque mostra de novo`, (await video.getAttribute('data-controles')) === 'visiveis', await video.getAttribute('data-controles'));
  rec(`F. ${w}×${h}: 0 erros no console`, erros.length === 0, erros);
  await ctx.close();
}

// ---- G: retrato com folha → coluna → retrato
for (const variante of ['chat', 'folha']) {
  const { ctx, page, erros } = await abrirSala(390, 844);
  const hist0 = await page.evaluate(() => history.length);
  await page.locator('[data-sala-beta] [data-scroll-item="participantes"] button').click();
  const folha = page.locator('[role=dialog][aria-label="Participantes"]');
  await folha.waitFor({ timeout: 5000 });
  await page.waitForTimeout(400);
  await page.setViewportSize({ width: 1300, height: 800 });
  await page.waitForTimeout(1000);
  rec(`G(${variante}). 1300: forma coluna`, (await layout(page)) === 'coluna', await layout(page));
  rec(`G(${variante}). a seção Participantes aparece na coluna, sem folha`, (await page.locator('[data-coluna-sala] [data-secao-coluna="participantes"]').count()) === 1 && (await page.locator('[role=dialog]').count()) === 0, null);
  rec(`G(${variante}). item Participantes marcado na fileira`, (await page.locator('[data-fileira-sala] [data-scroll-item="participantes"] button').getAttribute('aria-pressed')) === 'true', null);
  const pilha = await page.evaluate(() => history.state?.__overlays ?? []);
  rec(`G(${variante}). a entrada da folha saiu (pilha de camadas vazia no estado atual)`, Array.isArray(pilha) && pilha.length === 0, pilha);
  if (variante === 'chat') {
    await page.locator('[data-coluna-sala] [data-voltar-chat]').click();
    await page.waitForTimeout(400);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1000);
  rec(`G(${variante}). voltou ao retrato`, (await layout(page)) === 'retrato', await layout(page));
  if (variante === 'chat') {
    rec('G(chat). sem folha no retrato', (await page.locator('[role=dialog]').count()) === 0, null);
    await page.goBack();
    await page.waitForTimeout(1000);
    rec('G(chat). 1 voltar sai da sala (sem entrada órfã)', (await page.locator('[data-sala-beta]').count()) === 0, null);
  } else {
    rec('G(folha). a folha Participantes volta no retrato', await folha.isVisible().catch(() => false), null);
    rec('G(folha). só a entrada da folha a mais no histórico', (await page.evaluate(() => history.length)) <= hist0 + 1, { hist0, agora: await page.evaluate(() => history.length) });
    await page.goBack();
    await page.waitForTimeout(800);
    rec('G(folha). voltar fecha só a folha', !(await folha.isVisible().catch(() => false)) && (await page.locator('[data-sala-beta]').count()) === 1, null);
    await page.goBack();
    await page.waitForTimeout(1000);
    rec('G(folha). o voltar seguinte sai da sala', (await page.locator('[data-sala-beta]').count()) === 0, null);
  }
  rec(`G(${variante}). 0 erros no console`, erros.length === 0, erros);
  await ctx.close();
}

// ---- H: "Atualizar" da recarga adiada no deitado (M1)
{
  const { ctx, page, erros } = await abrirSala(844, 390);
  await page.addStyleTag({ content: '[data-sala-beta]{--recuo-esq:47px !important;--recuo-dir:47px !important}' });
  // Chunk desatualizado com a sala aberta: a recarga fica adiada (staleChunk → salaAtiva).
  await page.evaluate(() => window.dispatchEvent(new Event('vite:preloadError')));
  const nome = 'Nova versão disponível — atualizar agora';
  const visiveis = () => page.locator(`[data-sala-beta] button[aria-label="${nome}"]`).evaluateAll((bs) => bs.filter((b) => b.getBoundingClientRect().width > 0).length);
  rec('H. antes do aviso sumir, ainda sem o botão', (await visiveis()) === 0, await visiveis());
  await page.waitForTimeout(15_800); // DURACAO_AVISO_MS (15 s) + folga
  const med = async () => page.evaluate((nome) => {
    const sala = document.querySelector('[data-sala-beta]');
    const b = [...sala.querySelectorAll(`button[aria-label="${nome}"]`)].find((x) => x.getBoundingClientRect().width > 0);
    if (!b) return null;
    const r = b.getBoundingClientRect();
    const vid = sala.querySelector('[data-video-caixa]').getBoundingClientRect();
    const min = sala.querySelector('[aria-label="Minimizar (continua tocando)"]').getBoundingClientRect();
    const aoVivo = [...sala.querySelectorAll('[data-video-sala] span')].find((s) => s.textContent.trim() === 'Ao vivo')?.getBoundingClientRect();
    const chat = sala.querySelector('[data-chat-beta]').closest('.absolute').getBoundingClientRect();
    const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const cruza = (a, c) => !!a && !!c && a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom;
    return {
      noVideo: r.left >= vid.left && r.right <= vid.right && r.top >= vid.top && r.bottom <= vid.bottom,
      altoEsq: r.top - vid.top <= 12 && r.left - vid.left <= 160,
      esq: Math.round(r.left), alt: Math.round(r.height), larg: Math.round(r.width),
      depoisDoMin: r.left >= min.right, cruzaMin: cruza(r, min), cruzaAoVivo: cruza(r, aoVivo), cruzaChat: cruza(r, chat),
      noTopo: !!topo && b.contains(topo),
      naFaixa: !!b.closest('[data-faixa-programa]')?.parentElement || !!b.parentElement?.querySelector('[data-faixa-programa]'),
    };
  }, nome);
  const m = await med();
  rec('H. deitado: o "Atualizar" aparece (um só, à vista)', m != null && (await visiveis()) === 1, { m, n: await visiveis() });
  if (m) {
    rec('H. deitado: por cima do vídeo, no alto à esquerda', m.noVideo && m.altoEsq, m);
    rec('H. deitado: logo à direita de ⌄/Ao vivo, sem cobrir nenhum dos dois', m.depoisDoMin && !m.cruzaMin && !m.cruzaAoVivo, m);
    rec('H. deitado: fora do entalhe (47 px forçados) e fora da coluna do chat', m.esq >= 47 && !m.cruzaChat, m);
    rec('H. deitado: toque ≥ 44 px', m.alt >= 44 && m.larg >= 44, m);
    rec('H. deitado: nada por cima dele (o toque chega no botão)', m.noTopo, m);
  }
  await foto(page, 'H-deitado-atualizar');
  // Controles do vídeo somem (3,5 s sem toque): o "Atualizar" continua (como na versão anterior).
  await page.waitForTimeout(4_200);
  const m2 = await med();
  rec('H. deitado: continua à vista e tocável com os controles apagados', !!m2 && m2.noTopo, m2);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1000);
  const m3 = await med();
  rec('H. retrato: o "Atualizar" volta para a faixa (fora do vídeo)', !!m3 && !m3.noVideo && m3.naFaixa && (await visiveis()) === 1, m3);
  rec('H. 0 erros no console', erros.length === 0, erros);
  await ctx.close();
}

// ---- I: tablet girando (768 ↔ 1024)
{
  const { ctx, page, erros } = await abrirSala(768, 1024);
  rec('I. 768×1024 em pé: retrato', (await layout(page)) === 'retrato', await layout(page));
  const input = page.locator('[data-caixa-beta] input');
  await input.fill('texto do tablet');
  await page.locator('[data-chat-beta]').evaluate((el) => { el.scrollTop = el.scrollHeight / 2; el.dispatchEvent(new Event('scroll')); });
  await page.waitForTimeout(400);
  const ancora = await page.locator('[data-chat-beta]').evaluate((el) => {
    const topo = el.getBoundingClientRect().top;
    const linha = [...el.querySelectorAll('[id^="tvmsg-"]')].find((l) => l.getBoundingClientRect().bottom > topo);
    return { id: linha.id, d: linha.getBoundingClientRect().top - topo };
  });
  const dist = () => page.evaluate((id) => document.getElementById(id).getBoundingClientRect().top - document.querySelector('[data-chat-beta]').getBoundingClientRect().top, ancora.id);
  const hist0 = await page.evaluate(() => history.length);
  const linhas0 = await page.locator('[data-chat-beta] [id^="tvmsg-"]').count();
  for (const [w, h, esperado] of [[1024, 768, 'coluna'], [768, 1024, 'retrato']]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(1000);
    rec(`I. girou para ${w}×${h}: ${esperado}`, (await layout(page)) === esperado, await layout(page));
    rec(`I. ${w}×${h}: texto digitado continua`, (await input.inputValue()) === 'texto do tablet', await input.inputValue());
    const d = await dist();
    rec(`I. ${w}×${h}: a mesma mensagem no alto da leitura`, Math.abs(d - ancora.d) <= 2, { antes: ancora.d, depois: d });
    rec(`I. ${w}×${h}: chat não remontado (mesmas linhas)`, (await page.locator('[data-chat-beta] [id^="tvmsg-"]').count()) === linhas0, null);
    rec(`I. ${w}×${h}: girar não criou entrada no histórico`, (await page.evaluate(() => history.length)) === hist0, null);
  }
  rec('I. 0 erros no console', erros.length === 0, erros);
  await ctx.close();
}

await browser.close();
const falhas = resultados.filter((r) => !r.ok);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} OK`);
process.exit(falhas.length ? 1 : 0);
