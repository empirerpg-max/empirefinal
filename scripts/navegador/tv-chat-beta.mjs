// Chat compacto da sala da TV no Beta (fase 1d, Task 10). Supabase simulado (instalarChatFalso).
//
//   A. Abre no fim (6 aberturas seguidas, com a faixa da enquete e GIFs): distância até o fundo ≤ 2 px.
//   B. 210 mensagens: abre com as 150 mais recentes; rolar até o topo carrega 50 antigas
//      (`offset=0&limit=50`, o `range` do Supabase) sem pular a posição (a mensagem que estava no
//      topo fica no mesmo lugar, ± 2 px); de novo, as 10 últimas; depois não há mais.
//   C. Rolado para cima, 3 mensagens chegando → "↓ 3 novas"; a lista não é puxada; tocar leva ao
//      fim e o botão some. No fim, uma nova desce sozinha (sem botão).
//   D. Arrastar a linha para a esquerda (toque): 40 px não responde; 80 px abre "Respondendo a …"
//      com a citação; enviar grava `reply_to` e a resposta aparece com a citação em cima.
//   E. Segurar abre o menu (Responder, Copiar texto); 1 voltar fecha só o menu (continua na sala).
//   F. Papéis e avisos: admin (id histórico) com selo "equipe"; fã na cor do nome; aviso de enquete
//      do bot vira pílula que abre a folha Enquetes; o mesmo texto de outra pessoa some; a chegada
//      ao Red Carpet abre a folha Red Carpet.
//   G. Linhas não remontam quando chega mensagem nova (o nó da 1ª linha continua o mesmo).
//
// Uso: app de pé em BASE (padrão :8799). `FOTOS=<pasta>` grava capturas.

import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { carregarPlaywright, abrirPagina, instalarChatFalso, DADOS_INICIO, BASE_PADRAO } from './comum.mjs';

const BASE = BASE_PADRAO;
const FOTOS = process.env.FOTOS || '';
if (FOTOS) mkdirSync(FOTOS, { recursive: true });
const CHAVE = 'sala-empire-tv';
const AGORA = Date.parse('2026-12-01T15:00:00Z');

const GRADE = DADOS_INICIO['/api/tv/programas'];
const PROGRAMAS = {
  ...GRADE,
  data: GRADE.data.map((p, i) => (i === 0 ? { ...p, tipo_evento: 'EVENTOS OFICIAIS, PREMIAÇÕES, SUPERBOWL' } : p)),
};
const ENQUETE = { id: 'e1', pergunta: 'Quem leva Clipe do Ano?', tipo: 'unica', opcoes: ['Nova Valente', 'Kai Monroe'], secreto: false, soFim: false, aberta: true, encerraEm: null, criadaEm: AGORA - 60_000, encerradaEm: null, contagem: [3, 2], pct: [60, 40], total: 5, vencedores: [0], meuVoto: null };
let pedidosAdmins = 0;
const DADOS = {
  ...DADOS_INICIO,
  '/api/tv/programas': PROGRAMAS,
  '/api/tv/enquetes': { ok: true, enquetes: [ENQUETE] },
  '/api/tv/red-carpet': { success: true, data: [] },
  // Equipe: lista do servidor (id histórico + Tipo de Perfil = Admin).
  '/api/tv/chat/admins': () => { pedidosAdmins++; return { ok: true, ids: ['810141686', 'adm-2'] }; },
};

const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const linha = (n, ts, extra = {}) => ({ id: uid(n), programa_id: CHAVE, user_name: `Fã ${n}`, user_id: `u${n % 7}`, user_photo: null, text: `mensagem ${n}`, reply_to: null, created_at: new Date(ts).toISOString(), ...extra });
const GIF = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="180" height="120"><rect width="180" height="120" fill="#7c3aed"/></svg>');

const resultados = [];
function rec(nome, ok, extra) {
  resultados.push({ nome, ok: !!ok });
  console.log(`${ok ? 'OK  ' : 'FALHA'} ${nome}${ok ? '' : '  ' + JSON.stringify(extra)}`);
}
const foto = async (p, nome) => { if (FOTOS) await p.screenshot({ path: join(FOTOS, `${nome}.png`) }); };

async function abrirSala(browser, mensagens, { largura = 390, altura = 844, perfil = 'jogador' } = {}) {
  const { page, ctx, erros } = await abrirPagina(browser, {
    largura, altura, perfil, toque: true, beta: { modo: 'todos', versao: 'beta', boasVindasVistas: true }, dados: DADOS,
  });
  const s = await instalarChatFalso(page, mensagens);
  await page.goto(BASE + '/tv?sala=ao-vivo');
  await page.waitForSelector('[data-chat-beta] [data-chat-msg]', { timeout: 30000 });
  await page.waitForTimeout(900);
  return { page, ctx, erros, s };
}
const distFundo = (p) => p.$eval('[data-chat-rolagem]', (el) => el.scrollHeight - el.scrollTop - el.clientHeight);
const novasTxt = (p) => p.locator('[data-chat-novas]').textContent({ timeout: 500 }).catch(() => null);

/** Arrasto de toque (CDP: vira pointer events `touch`). */
async function arrastar(page, el, dx, { segurarMs = 0 } = {}) {
  const b = await el.boundingBox();
  const x = b.x + b.width * 0.6; const y = b.y + Math.min(b.height / 2, 12);
  const cdp = await page.context().newCDPSession(page);
  const ponto = (px) => [{ x: px, y, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: ponto(x) });
  if (segurarMs) await page.waitForTimeout(segurarMs);
  const passos = 8;
  for (let i = 1; i <= passos && dx; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: ponto(x + (dx * i) / passos) });
    await page.waitForTimeout(16);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
  await page.waitForTimeout(350);
}

/** Segurar (toque, 700 ms) no ponto (x, y) da tela. */
async function segurarEm(page, x, y) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  await page.waitForTimeout(700);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
  await page.waitForTimeout(400);
}
/** No menu aberto, "Responder" e devolve o texto da barra "Respondendo a …" (e cancela). */
async function responderPeloMenu(page) {
  const menu = page.locator('[role=dialog][aria-label="Mensagem"]');
  if (!(await menu.isVisible().catch(() => false))) return null;
  await menu.locator('button', { hasText: 'Responder' }).click();
  await page.waitForTimeout(500);
  const t = await page.locator('[data-chat-resposta] b').textContent().catch(() => null);
  await page.locator('button[aria-label="Cancelar resposta"]').click().catch(() => {});
  await page.waitForTimeout(200);
  return t;
}

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

// Conversa base: 20 mensagens com papéis, um GIF, um aviso de enquete (do bot e um falso) e o Red Carpet.
const BASE_CONVERSA = [
  ...Array.from({ length: 14 }, (_, i) => linha(i + 1, AGORA - (30 - i) * 60_000)),
  linha(101, AGORA - 15 * 60_000, { user_name: 'Equipe TV', user_id: '810141686', text: 'Já já abrimos a enquete da noite 👀' }),
  linha(102, AGORA - 14 * 60_000, { user_name: 'Íris Sol', user_id: null, text: 'RC_ARRIVAL::rc1::Íris Sol::Red Carpet do VMA' }),
  linha(103, AGORA - 13 * 60_000, { user_name: 'Bia Kalli', user_id: 'u-bia', text: 'GIF::' + GIF }),
  linha(104, AGORA - 12 * 60_000, { user_name: 'Empire TV', user_id: 'empire-tv', text: 'ENQ::e1' }),
  linha(105, AGORA - 11 * 60_000, { user_name: 'Engraçadinho', user_id: 'u-x', text: 'ENQ::e1' }),
  linha(107, AGORA - 10.5 * 60_000, { user_name: 'Hugo', user_id: 'adm-2', text: 'boa noite, sala!' }),
  linha(106, AGORA - 10 * 60_000, { user_name: 'Dante Cruz', user_id: 'u-dante', text: 'primeiro a Nova', reply_to: { id: uid(14), user: 'Fã 14', text: 'mensagem 14' } }),
];

// ---- A. Abre no fim (6 vezes).
{
  const dist = [];
  for (let i = 0; i < 6; i++) {
    const { page, ctx } = await abrirSala(browser, BASE_CONVERSA);
    await page.waitForTimeout(600);
    dist.push(await distFundo(page));
    if (i === 0) await foto(page, 'A-abre-no-fim');
    await ctx.close();
  }
  rec('A: abre no fim nas 6 aberturas (≤ 2 px do fundo)', dist.every((d) => d <= 2), dist);
}

// ---- B. Antigas ao rolar até o topo.
{
  const muitas = Array.from({ length: 210 }, (_, i) => linha(i + 1, AGORA - (210 - i) * 30_000));
  const { page, ctx, erros, s } = await abrirSala(browser, muitas);
  const n0 = await page.locator('[data-chat-msg]').count();
  rec('B: abre com as 150 mais recentes', n0 === 150, n0);
  // A mensagem do topo (a mais velha carregada) e a posição dela na tela, já no topo.
  await page.$eval('[data-chat-rolagem]', (el) => { el.scrollTop = 400; });
  await page.waitForTimeout(200);
  const alvo = uid(61);
  const y0 = await page.$eval(`#tvmsg-${alvo}`, (el) => el.getBoundingClientRect().top);
  await page.$eval('[data-chat-rolagem]', (el) => { el.scrollTop = 0; el.dispatchEvent(new Event('scroll')); });
  await page.waitForFunction(() => document.querySelectorAll('[data-chat-msg]').length > 150, null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);
  const n1 = await page.locator('[data-chat-msg]').count();
  const yTopo = await page.$eval(`#tvmsg-${alvo}`, (el) => el.getBoundingClientRect().top);
  const scrollDepois = await page.$eval('[data-chat-rolagem]', (el) => el.scrollTop);
  const pedidoAntigas = s.pedidos.find((q) => q.includes('created_at=lt.'));
  rec('B: rolar ao topo carrega 50 antigas', n1 === 200, n1);
  rec('B: pedido com range (offset=0&limit=50)', !!pedidoAntigas && pedidoAntigas.includes('offset=0') && pedidoAntigas.includes('limit=50'), pedidoAntigas);
  // Posição: a mensagem que estava no topo (antes de pedir) fica onde estava no momento do pedido (topo = scrollTop 0).
  const yAntesDoPedido = y0 + 400; // com scrollTop 0 ela fica 400 px mais abaixo
  rec('B: sem pular a posição (mensagem do topo no mesmo lugar ± 2 px)', Math.abs(yTopo - yAntesDoPedido) <= 2 && scrollDepois > 0, { y0, yTopo, yAntesDoPedido, scrollDepois });
  await foto(page, 'B-antigas');
  await page.$eval('[data-chat-rolagem]', (el) => { el.scrollTop = 0; el.dispatchEvent(new Event('scroll')); });
  await page.waitForFunction(() => document.querySelectorAll('[data-chat-msg]').length >= 210, null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);
  const n2 = await page.locator('[data-chat-msg]').count();
  const temBotao = await page.getByText('↑ Ver mensagens anteriores').count();
  rec('B: de novo traz as 10 restantes e não há mais anteriores', n2 === 210 && temBotao === 0, { n2, temBotao });
  rec('B: sem erro de console', erros.length === 0, erros);
  await ctx.close();
}

// ---- C. "↓ N novas".
{
  const { page, ctx, s } = await abrirSala(browser, Array.from({ length: 60 }, (_, i) => linha(i + 1, AGORA - (60 - i) * 20_000)));
  await page.$eval('[data-chat-rolagem]', (el) => { el.scrollTop = el.scrollHeight - el.clientHeight - 600; });
  await page.waitForTimeout(300);
  const antes = await page.$eval('[data-chat-rolagem]', (el) => el.scrollTop);
  for (let i = 0; i < 3; i++) { s.empurrar(linha(500 + i, AGORA + i * 1000, { user_name: 'Kai Monroe', user_id: 'u-kai' })); await page.waitForTimeout(250); }
  await page.waitForTimeout(400);
  const txt = await novasTxt(page);
  const depois = await page.$eval('[data-chat-rolagem]', (el) => el.scrollTop);
  rec('C: aparece "↓ 3 novas"', txt === '↓ 3 novas', txt);
  rec('C: a lista não é puxada para o fim', Math.abs(depois - antes) <= 2, { antes, depois });
  await foto(page, 'C-novas');
  await page.click('[data-chat-novas]');
  await page.waitForTimeout(1200);
  rec('C: tocar leva ao fim e o botão some', (await distFundo(page)) <= 2 && (await novasTxt(page)) === null, { d: await distFundo(page) });
  s.empurrar(linha(600, AGORA + 9000, { user_name: 'Oruã', user_id: 'u-orua' }));
  await page.waitForTimeout(600);
  rec('C: no fim, a nova desce sozinha (sem botão)', (await distFundo(page)) <= 2 && (await novasTxt(page)) === null, await distFundo(page));
  await ctx.close();
}

// ---- D, E, F, G.
{
  pedidosAdmins = 0;
  const { page, ctx, erros, s } = await abrirSala(browser, BASE_CONVERSA);
  const linha14 = page.locator(`#tvmsg-${uid(14)}`);
  await linha14.scrollIntoViewIfNeeded();
  await arrastar(page, linha14, -40);
  rec('D: arrastar 40 px não responde', (await page.locator('[data-chat-resposta]').count()) === 0);
  await arrastar(page, linha14, -80);
  const barra = await page.locator('[data-chat-resposta]').textContent().catch(() => '');
  rec('D: arrastar 80 px abre "Respondendo a Fã 14" com a citação', /Respondendo a Fã 14/.test(barra) && /Fã 14: mensagem 14/.test(barra), barra);
  await page.waitForTimeout(500);
  const transf = await linha14.locator('> div').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
  rec('D: a linha volta ao lugar (mola) depois de soltar', Math.abs(transf) < 0.5, transf);
  await foto(page, 'D-respondendo');
  await page.fill('input[aria-label="Mensagem do chat"]', 'concordo!');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  const enviada = s.enviadas.at(-1);
  rec('D: envio grava reply_to', enviada?.reply_to?.id === uid(14) && enviada?.text === 'concordo!', enviada);
  const ultima = page.locator('[data-chat-msg]').last();
  const txtUltima = await ultima.textContent();
  rec('D: resposta aparece com a citação em cima', /^.?Fã 14: mensagem 14/.test(txtUltima.trim().replace(/^[A-Z]/, '')) || txtUltima.includes('Fã 14: mensagem 14'), txtUltima);
  rec('D: barra de resposta some depois de enviar', (await page.locator('[data-chat-resposta]').count()) === 0);

  // E. Segurar → menu; voltar fecha só ele.
  const linha13 = page.locator(`#tvmsg-${uid(13)}`);
  await linha13.scrollIntoViewIfNeeded();
  await arrastar(page, linha13, 0, { segurarMs: 700 });
  const menu = page.locator('[role=dialog][aria-label="Mensagem"]');
  const temMenu = await menu.isVisible().catch(() => false);
  const itensMenu = temMenu ? await menu.locator('button').allTextContents() : [];
  rec('E: segurar abre o menu com Responder e Copiar texto', temMenu && itensMenu.some((t) => t.includes('Responder')) && itensMenu.some((t) => t.includes('Copiar texto')), itensMenu);
  await foto(page, 'E-menu');
  await page.goBack();
  await page.waitForTimeout(600);
  rec('E: 1 voltar fecha só o menu (continua na sala)', !(await menu.isVisible().catch(() => false)) && (await page.locator('[data-sala-beta]').count()) === 1 && /sala=/.test(page.url()), page.url());

  // F. Papéis e avisos.
  const equipe = page.locator(`#tvmsg-${uid(101)}`);
  rec('F: admin (id histórico) com selo "equipe"', (await equipe.getAttribute('data-papel')) === 'equipe' && (await equipe.locator('i', { hasText: 'equipe' }).count()) === 1);
  rec('F: admin da planilha (lista do servidor) também é equipe', (await page.locator(`#tvmsg-${uid(107)}`).getAttribute('data-papel')) === 'equipe');
  rec('F: lista de admins pedida 1× na sala (não por mensagem)', pedidosAdmins === 1, pedidosAdmins);
  const cor = await page.locator(`#tvmsg-${uid(1)} b`).first().getAttribute('class');
  rec('F: usuário com a cor do nome de hoje (papel usuario)', /text-(rose|amber|emerald|sky|violet|pink|orange|teal)-400/.test(cor), cor);
  rec('F: aviso falso de enquete (de outra pessoa) some', (await page.locator(`#tvmsg-${uid(105)}`).count()) === 0 && (await page.locator('[data-chat-enquete]').count()) === 1);
  rec('F: faixa da enquete fixada no topo', (await page.locator('[data-enquete-faixa="e1"]').count()) === 1);
  rec('F: separador de horário', (await page.locator('[data-chat-separador]').count()) >= 1);
  await page.locator('[data-chat-enquete] button').scrollIntoViewIfNeeded();
  await page.locator('[data-chat-enquete] button').click();
  await page.waitForTimeout(900);
  await foto(page, 'F-enquete');
  rec('F: aviso de enquete abre a folha Enquetes', await page.locator('[role=dialog]').filter({ hasText: 'Enquetes desta sala' }).first().isVisible().catch(() => false));
  await page.goBack(); await page.waitForTimeout(700);
  await page.locator('[data-chat-redcarpet] button').scrollIntoViewIfNeeded();
  await page.locator('[data-chat-redcarpet] button').click();
  await page.waitForTimeout(700);
  const rc = await page.locator('[role=dialog]').filter({ hasText: 'Red Carpet' }).first().isVisible().catch(() => false);
  rec('F: chegada ao Red Carpet abre a folha Red Carpet', rc);
  await page.goBack(); await page.waitForTimeout(700);
  rec('F: 1 voltar fecha a folha (continua na sala)', (await page.locator('[data-sala-beta]').count()) === 1 && /sala=/.test(page.url()), page.url());

  // I. A citação (alvo de 44 px) não rouba o toque da mensagem de cima nem o gesto da própria linha.
  {
    const acima = page.locator(`#tvmsg-${uid(107)}`);
    const resposta = page.locator(`#tvmsg-${uid(106)}`);
    await resposta.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const ba = await acima.boundingBox();
    const pX = ba.x + ba.width / 2, pY = ba.y + ba.height - 5; // 10 px de baixo da de cima
    const noPonto = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[data-chat-msg]')?.id ?? null, [pX, pY]);
    await segurarEm(page, pX, pY);
    const quem = await responderPeloMenu(page);
    rec('I: segurar a base da mensagem de cima abre o menu DELA (e ele fica aberto ao soltar)', quem === 'Respondendo a Hugo' && noPonto === `tvmsg-${uid(107)}`, { quem, noPonto });
    const bq = await resposta.locator('button[data-arrastavel]').boundingBox();
    const posAntes = await page.$eval('[data-chat-rolagem]', (el) => el.scrollTop);
    await segurarEm(page, bq.x + bq.width / 2, bq.y + bq.height / 2);
    const posDepois = await page.$eval('[data-chat-rolagem]', (el) => el.scrollTop);
    rec('I: segurar a citação abre o menu da resposta (sem pular até a citada)', (await responderPeloMenu(page)) === 'Respondendo a Dante Cruz' && Math.abs(posDepois - posAntes) <= 2, { posAntes, posDepois });
    const alvo = await resposta.locator('button[data-arrastavel]').evaluate((el) => {
      const r = el.getBoundingClientRect(); const a = getComputedStyle(el, '::after');
      return { h: r.height + parseFloat(a.top) * -1 + parseFloat(a.bottom) * -1, linhaTopo: el.closest('[data-chat-msg]').getBoundingClientRect().top, alvoTopo: r.top + parseFloat(a.top) };
    });
    rec('I: alvo da citação ≥ 44 px e sem passar do topo da própria linha', alvo.h >= 43.5 && alvo.alvoTopo >= alvo.linhaTopo - 0.5, alvo);
  }

  // G. A 1ª linha não remonta quando chega mensagem nova.
  await page.$eval(`#tvmsg-${uid(1)}`, (el) => { el.__marca = 1; });
  s.empurrar(linha(700, AGORA + 20_000, { user_name: 'Kai Monroe', user_id: 'u-kai' }));
  await page.waitForTimeout(600);
  rec('G: linhas não remontam com mensagem nova', await page.$eval(`#tvmsg-${uid(1)}`, (el) => el.__marca === 1));
  rec('D–G: sem erro de console', erros.length === 0, erros);
  await ctx.close();
}

// ---- H. Volta do 2º plano lendo mais acima: junta por id (as antigas ficam) e conta as novas.
{
  const muitas = Array.from({ length: 210 }, (_, i) => linha(i + 1, AGORA - (210 - i) * 30_000));
  const { page, ctx, s } = await abrirSala(browser, muitas);
  await page.$eval('[data-chat-rolagem]', (el) => { el.scrollTop = 0; el.dispatchEvent(new Event('scroll')); });
  await page.waitForFunction(() => document.querySelectorAll('[data-chat-msg]').length > 150, null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);
  const antes = await page.locator('[data-chat-msg]').count();
  // Duas chegam enquanto a aba estava escondida (sem Realtime) e a aba volta.
  s.mensagens.push(linha(801, AGORA + 1000, { user_name: 'Kai Monroe', user_id: 'u-kai' }), linha(802, AGORA + 2000, { user_name: 'Oruã', user_id: 'u-orua' }));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.waitForTimeout(1200);
  const depois = await page.locator('[data-chat-msg]').count();
  rec('H: volta do 2º plano mantém as antigas e junta as novas', antes === 200 && depois === 202 && (await page.locator(`#tvmsg-${uid(1)}`).count()) === 0 && (await page.locator(`#tvmsg-${uid(11)}`).count()) === 1, { antes, depois });
  rec('H: e conta "↓ 2 novas"', (await novasTxt(page)) === '↓ 2 novas', await novasTxt(page));
  await ctx.close();
}

await browser.close();
const falhas = resultados.filter((r) => !r.ok).length;
console.log(`\n${resultados.length - falhas}/${resultados.length} OK`);
process.exit(falhas ? 1 : 0);
