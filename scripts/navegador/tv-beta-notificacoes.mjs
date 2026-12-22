// Tela "Notificações" do BETA (fase 1d, Task 15, G8) e o sino da versão anterior.
//
//   A. sino (Beta) → /notificacoes (entrada nova no histórico), título "Notificações" com ‹; botões
//      "Marcar todas como lidas" e "Configurar"; cartão "Ao vivo · … começou na Empire TV · Entrar"
//      só com a sala no ar; lista com ícone por tipo (os 6 tipos, 6 desenhos diferentes), não lidas
//      em destaque; o número do sino continua igual (4).
//   B. leituras: 1 GET de notificações ao abrir (o do sino já existia) e a grade da TV NÃO é lida de
//      novo vindo do Início; nenhuma leitura repete sozinha (sem refetchInterval novo).
//   C. voltar = tela anterior: tocar numa notificação abre o destino e marca como lida SÓ ela (POST
//      /marcar-lida {id}; as outras seguem em destaque e o número do sino cai 1); abrir a tela não marca nada;
//      1 voltar → lista; 1 voltar → tela de antes. "Entrar" vai
//      para /tv?sala=ao-vivo (entrada nova); voltar → lista → Início.
//   D. "Configurar": folha com push e as 3 preferências (mesmas rotas do painel antigo); 1 voltar
//      fecha só a folha; ✕ não deixa entrada órfã; trocar uma preferência faz o POST certo.
//   E. "Marcar todas como lidas": POST, aviso, destaque some, botão desliga. Meu Império › Notificações
//      abre a tela e voltar volta ao Meu Império.
//   F. estados: carregando (esqueleto), vazio ("Nada por aqui ainda"), erro (Tentar de novo → carrega);
//      sem sala no ar não há cartão Ao vivo.
//   G. versão anterior: o sino abre o painel de sempre (marca como lidas, fecha ao tocar fora, URL
//      não muda) e /notificacoes volta ao Início.
//   H. medidas em 320/390/768/1300: sem rolagem lateral, alvos ≥ 44×44, 0 erro de console.
//
// Uso: bun run build && bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//      node scripts/navegador/tv-beta-notificacoes.mjs   (opcional BASE=..., FOTOS=<pasta>)

import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { carregarPlaywright, abrirPagina, simularFotosLook, DADOS_INICIO, BASE_PADRAO } from './comum.mjs';

const BASE = BASE_PADRAO;
const FOTOS = process.env.FOTOS || '';
if (FOTOS) mkdirSync(FOTOS, { recursive: true });
const BETA = { modo: 'todos', versao: 'beta' };
const ANTERIOR = { modo: 'todos', versao: 'anterior' };

const resultados = [];
function rec(nome, ok, extra) {
  resultados.push({ nome, ok: !!ok, extra });
  console.log(`${ok ? 'OK  ' : 'FALHA'} ${nome}${ok ? '' : '  ' + JSON.stringify(extra)}`);
}

const N = (id, evento, extra = {}) => ({ id, autorNome: 'Bia Kalli', tipoMedia: 'musica', tituloMedia: 'Ruído Branco', topicId: 'T' + id, comentario: 'Que faixa!', data: 'há 5 min', lida: false, evento, ...extra });
const LISTA = [
  N('n1', 'comentario_forum'),
  N('n2', 'curtida_social', { autorNome: 'Oruã', tipoMedia: 'social', tituloMedia: 'Foto do show', comentario: '', data: 'há 20 min' }),
  N('n3', 'comentario_social', { autorNome: 'Íris Sol', tipoMedia: 'social', tituloMedia: 'Foto do show', comentario: 'Linda!', data: 'há 1 h' }),
  N('n4', 'reporte_beta', { tipoMedia: 'beta', tituloMedia: '/', comentario: 'quebrou', data: 'há 2 h' }),
  N('n5', 'denuncia_tv', { autorNome: 'Kai Monroe', tipoMedia: 'tv', tituloMedia: 'Mensagem ofensiva', comentario: '', data: 'há 3 h', lida: true }),
  N('n6', 'lembrete_tv', { autorNome: 'Empire TV', tipoMedia: 'tv', tituloMedia: 'VMA 2026 · Cerimônia', comentario: 'começa às 21:30', topicId: 'row_11', data: 'ontem', lida: true }),
];

// Servidor simulado: notificações (GET/marcar-lidas), preferências e a grade da TV (com contagem de leituras).
function servidor({ items = LISTA, aoVivo = true, falhar = false } = {}) {
  const s = { items: items.map((n) => ({ ...n })), gets: 0, marcar: 0, uma: [], prefsGets: 0, prefsPosts: [], gradeGets: 0, falhar, prefs: { curtida_social: true, comentario_social: true, comentario_forum: true } };
  const grade = DADOS_INICIO['/api/tv/programas'];
  const sala = aoVivo ? grade.sala : { ...grade.sala, aoVivo: false, programaId: '8', grupoChave: null };
  const data = aoVivo ? grade.data : grade.data.map((p) => ({ ...p, ao_vivo: false }));
  s.dados = {
    '/api/notificacoes': () => { s.gets++; return s.falhar ? { success: false, error: 'Erro simulado' } : { success: true, data: { items: s.items, unreadCount: s.items.filter((n) => !n.lida).length } }; },
    '/api/notificacoes/marcar-lidas': () => { s.marcar++; s.items = s.items.map((n) => ({ ...n, lida: true })); return { success: true }; },
    '/api/notificacoes/marcar-lida': (req) => { const b = req.postDataJSON(); s.uma.push(b); const n = s.items.find((x) => x.id === b.id); if (!n) return { success: false, error: 'Notificação não encontrada.' }; n.lida = true; return { success: true }; },
    '/api/notificacoes/preferencias': (req) => {
      if (req.method() === 'POST') { const b = req.postDataJSON(); s.prefsPosts.push(b); s.prefs = { ...s.prefs, ...b.prefs }; return { success: true, data: { prefs: s.prefs } }; }
      s.prefsGets++; return { success: true, data: { prefs: s.prefs, vapidPublicKey: '', pushDisponivel: false, inscrito: false } };
    },
    '/api/tv/programas': () => { s.gradeGets++; return { ...grade, data, sala }; },
    '/api/tv/presenca': (req) => (req.method() === 'POST' ? { ok: true } : { success: true, data: [] }),
  };
  return s;
}

async function abrir(browser, { largura = 390, altura = 844, perfil = 'admin', beta = BETA, srv } = {}) {
  const r = await abrirPagina(browser, { largura, altura, perfil, beta, dados: { ...DADOS_INICIO, ...srv.dados } });
  const { page } = r;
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
  return r;
}

const loc = (p) => p.evaluate(() => decodeURIComponent(location.pathname + location.search));
const hist = (p) => p.evaluate(() => history.length);
const overlays = (p) => p.evaluate(() => history.state?.__overlays?.length ?? 0);
const foto = async (p, nome) => { if (FOTOS) await p.screenshot({ path: join(FOTOS, `${nome}.png`) }); };
const TELA = '[data-notificacoes-beta]';
const FOLHA = '[role=dialog][aria-label="Configurar notificações"]';
const sino = (p) => p.locator('header button[aria-label$="notificações não lidas"], header button[aria-label="Notificações"]').first();
const linhas = (p) => p.locator(`${TELA} [data-notificacao]`);
const naoLidas = (p) => p.locator(`${TELA} [data-notificacao][data-lida="nao"]`).count();
const voltar = async (p) => { await p.goBack(); await p.waitForTimeout(800); };
const nomeSino = (p) => sino(p).getAttribute('aria-label');
async function irParaTela(page) {
  await page.locator(TELA).waitFor({ timeout: 15000 });
  await page.waitForTimeout(700);
}
async function abrirPeloSino(page) {
  await page.goto(BASE + '/');
  await sino(page).waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500); // Início lê a grade da TV (cache de 30 s) e o sino lê as notificações
  await sino(page).click();
  await irParaTela(page);
}

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

// ---- A + B + C: sino → tela → destino → voltar → voltar.
{
  const srv = servidor();
  const { page, ctx } = await abrir(browser, { srv });
  await page.goto(BASE + '/');
  await sino(page).waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
  rec('A. o número do sino continua igual (4 não lidas)', (await nomeSino(page)) === '4 notificações não lidas', await nomeSino(page));
  const h0 = await hist(page);
  const gradeAntes = srv.gradeGets;
  const getsAntes = srv.gets;
  await sino(page).click();
  await irParaTela(page);
  rec('A. sino (Beta) abre /notificacoes (entrada nova, sem painel)', (await loc(page)) === '/notificacoes' && (await hist(page)) === h0 + 1 && (await page.locator('button[aria-label="Configurar notificações"]').count()) === 0, { url: await loc(page), h0, h: await hist(page) });
  rec('A. cabeçalho empilhado "Notificações" com ‹', (await page.locator('header h1').innerText()) === 'Notificações' && (await page.locator('header button[aria-label^="Voltar"]').count()) === 1, await page.locator('header h1').innerText());
  const tela = (await page.locator(TELA).innerText()).replace(/\s+/g, ' ');
  rec('A. botões "Marcar todas como lidas" e "Configurar"', tela.includes('Marcar todas como lidas') && tela.includes('Configurar'), tela.slice(0, 120));
  rec('A. cartão "Ao vivo · Red Carpet do VMA começou na Empire TV · Entrar"', /Ao vivo\s*Red Carpet do VMA começou na Empire TV\s*Entrar/i.test(tela), tela.slice(0, 200));
  rec('A. 6 notificações, as 4 primeiras não lidas em destaque', (await linhas(page).count()) === 6 && (await naoLidas(page)) === 4 && (await page.locator(`${TELA} [data-ponto-nao-lida]`).count()) === 4, { n: await linhas(page).count(), nao: await naoLidas(page) });
  const icones = await linhas(page).evaluateAll((ls) => ls.map((l) => l.querySelector('span[aria-hidden] svg')?.innerHTML ?? ''));
  rec('A. um ícone diferente para cada um dos 6 tipos', icones.every(Boolean) && new Set(icones).size === 6, icones.map((i) => i.length));
  const textos = await linhas(page).evaluateAll((ls) => ls.map((l) => l.innerText.replace(/\s+/g, ' ').trim()));
  rec('A. textos por tipo (Fórum, Social, Beta, TV)', textos[0].includes('Bia Kalli comentou em Ruído Branco') && textos[0].includes('Fórum · há 5 min')
    && textos[1].includes('Oruã curtiu sua publicação') && textos[1].includes('Social · há 20 min')
    && textos[2].includes('Íris Sol comentou sua publicação') && textos[2].includes('“Linda!”')
    && textos[3].includes('enviou um reporte do Beta') && textos[3].includes('Início') && textos[3].includes('Beta · há 2 h')
    && textos[4].includes('Kai Monroe denunciou uma mensagem na Empire TV') && textos[4].includes('Empire TV · há 3 h')
    && textos[5].includes('VMA 2026 · Cerimônia começa às 21:30') && textos[5].includes('Empire TV · ontem'), textos);
  rec('A. abrir a tela não marca nada como lida (0 POST)', srv.marcar === 0 && srv.uma.length === 0, { todas: srv.marcar, uma: srv.uma });
  await foto(page, 'A-tela');

  // B: leituras.
  await page.waitForTimeout(4000);
  rec('B. 1 leitura de notificações ao abrir a tela (a do sino já existia, sem repetir)', srv.gets - getsAntes <= 1, { antes: getsAntes, depois: srv.gets });
  rec('B. a grade da TV não é lida de novo (vem do cache do Início)', srv.gradeGets === gradeAntes, { antes: gradeAntes, depois: srv.gradeGets });
  const g1 = srv.gets, p1 = srv.gradeGets;
  await page.waitForTimeout(3000);
  rec('B. nada se repete sozinho (sem intervalo novo)', srv.gets === g1 && srv.gradeGets === p1, { gets: [g1, srv.gets], grade: [p1, srv.gradeGets] });

  // C: tocar numa notificação → destino → voltar → voltar (destino simples: painel do admin).
  const h1 = await hist(page);
  await page.locator(`${TELA} [data-notificacao="n4"]`).click();
  await page.waitForTimeout(1200);
  rec('C. tocar na notificação abre o destino (/beta-admin)', (await loc(page)) === '/beta-admin', await loc(page));
  rec('C. marcou como lida SÓ a tocada (1 POST /marcar-lida com o id; nenhum "marcar todas") e empurrou 1 entrada', srv.marcar === 0 && srv.uma.length === 1 && srv.uma[0].id === 'n4' && !!srv.uma[0].tgId && (await hist(page)) === h1 + 1, { todas: srv.marcar, uma: srv.uma, h1, h: await hist(page) });
  await voltar(page);
  rec('C. 1 voltar → de volta à lista (/notificacoes)', (await loc(page)) === '/notificacoes' && (await page.locator(TELA).isVisible()), await loc(page));
  rec('C. só a tocada perdeu o destaque; as outras 3 seguem não lidas', (await naoLidas(page)) === 3 && (await page.locator(`${TELA} [data-notificacao="n4"]`).getAttribute('data-lida')) === 'sim' && (await linhas(page).count()) === 6, await naoLidas(page));
  await voltar(page);
  rec('C. 1 voltar → tela de antes (Início)', (await loc(page)) === '/', await loc(page));
  await page.waitForTimeout(800);
  rec('C. número do sino caiu 1 (4 → 3)', (await nomeSino(page)) === '3 notificações não lidas', await nomeSino(page));

  // C2: Entrar na sala.
  await sino(page).click();
  await irParaTela(page);
  const h2 = await hist(page);
  await page.locator(`${TELA} [data-entrar-ao-vivo]`).click();
  await page.waitForTimeout(1800);
  rec('C. "Entrar" vai para /tv?sala=ao-vivo empurrando 1 entrada', (await loc(page)) === '/tv?sala=ao-vivo' && (await hist(page)) === h2 + 1, { url: await loc(page), h2, h: await hist(page) });
  await voltar(page);
  rec('C. voltar da sala → lista de notificações', (await loc(page)) === '/notificacoes' && (await page.locator(TELA).isVisible()), await loc(page));
  await voltar(page);
  rec('C. voltar da lista → Início', (await loc(page)) === '/', await loc(page));
  await ctx.close();
}

// ---- C3: destino do Fórum (o tópico abre em cima da lista do Fórum: 2 voltar até a lista de notificações).
{
  const srv = servidor();
  const { page, ctx } = await abrir(browser, { srv });
  await abrirPeloSino(page);
  await page.locator(`${TELA} [data-notificacao="n1"]`).click();
  await page.waitForTimeout(1500);
  rec('C. Fórum: tocar abre o tópico (aba e id certos)', (await loc(page)).startsWith('/empire-play/forum?') && (await loc(page)).includes('id=Tn1'), await loc(page));
  let passos = 0;
  while ((await loc(page)) !== '/notificacoes' && passos < 4) { await voltar(page); passos++; }
  rec('C. Fórum: voltar chega à lista de notificações (tópico → lista do Fórum → notificações)', (await loc(page)) === '/notificacoes' && passos === 2, { passos, url: await loc(page) });
  await voltar(page);
  rec('C. Fórum: mais 1 voltar → Início', (await loc(page)) === '/', await loc(page));
  await ctx.close();
}

// ---- C4: atualização otimista e falha do servidor.
{
  const srv = servidor();
  const { page, ctx } = await abrir(browser, { srv });
  await abrirPeloSino(page);
  // servidor lento: o destaque some na hora, antes da resposta.
  await page.route('**/api/notificacoes/marcar-lida', async (r) => { await new Promise((x) => setTimeout(x, 1500)); await r.fallback(); });
  await page.locator(`${TELA} [data-notificacao="n2"]`).click();
  await page.waitForTimeout(300);
  await page.goBack(); await page.waitForTimeout(500);
  rec('C. otimista: ao voltar (antes do servidor responder) a tocada já não está em destaque', (await page.locator(`${TELA} [data-notificacao="n2"]`).getAttribute('data-lida')) === 'sim' && (await naoLidas(page)) === 3, await naoLidas(page));
  await ctx.close();
}
{
  // servidor recusa: o destaque volta.
  const srv = servidor();
  const { page, ctx } = await abrir(browser, { srv });
  await abrirPeloSino(page);
  await page.unroute('**/api/notificacoes/marcar-lida').catch(() => {});
  await page.route('**/api/notificacoes/marcar-lida', (r) => r.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ success: false, error: 'Notificação não encontrada.' }) }));
  await page.locator(`${TELA} [data-notificacao="n3"]`).click();
  await page.waitForTimeout(1200);
  await page.goBack(); await page.waitForTimeout(700);
  rec('C. servidor recusou: a notificação volta a não lida (nada de falso "lida")', (await page.locator(`${TELA} [data-notificacao="n3"]`).getAttribute('data-lida')) === 'nao' && (await naoLidas(page)) === 4, await naoLidas(page));
  await ctx.close();
}

// ---- D: Configurar (folha).
{
  const srv = servidor();
  const { page, ctx, erros } = await abrir(browser, { srv });
  await abrirPeloSino(page);
  const h0 = await hist(page);
  await page.locator(`${TELA} [data-configurar]`).click();
  await page.locator(FOLHA).waitFor({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(700);
  rec('D. "Configurar" abre a folha (1 entrada nova, camada do histórico)', (await page.locator(FOLHA).isVisible()) && (await hist(page)) === h0 + 1 && (await overlays(page)) === 1, { h0, h: await hist(page), o: await overlays(page) });
  const txt = (await page.locator(FOLHA).innerText()).replace(/\s+/g, ' ');
  rec('D. push + "O que receber no celular" com as 3 preferências', txt.includes('Notificações no celular') && txt.includes('O que receber no celular') && txt.includes('Curtidas nas minhas publicações') && txt.includes('Comentários nas minhas publicações') && txt.includes('Comentários nos meus lançamentos'), txt);
  rec('D. leu as preferências 1 vez (mesma rota do painel antigo)', srv.prefsGets === 1, srv.prefsGets);
  const sw = page.locator(`${FOLHA} [role=switch]`);
  rec('D. 3 chaves, todas ligadas', (await sw.count()) === 3 && (await sw.evaluateAll((s) => s.every((x) => x.getAttribute('aria-checked') === 'true'))), await sw.count());
  const alvos = await page.locator(`${FOLHA} button, ${FOLHA} label`).evaluateAll((bs) => bs.filter((b) => !b.closest('label') || b.tagName === 'LABEL').map((b) => { const r = b.getBoundingClientRect(); return { n: b.getAttribute('aria-label') || b.innerText.trim().slice(0, 18), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((x) => x.w < 44 || x.h < 44));
  rec('D. alvos da folha ≥ 44×44', alvos.length === 0, alvos);
  await foto(page, 'D-folha');
  await sw.first().click();
  await page.waitForTimeout(700);
  rec('D. trocar uma preferência faz o POST certo ({tgId, prefs:{curtida_social:false}})', srv.prefsPosts.length === 1 && srv.prefsPosts[0].prefs?.curtida_social === false && !!srv.prefsPosts[0].tgId, srv.prefsPosts);
  await voltar(page);
  rec('D. 1 voltar fecha só a folha (continua em /notificacoes)', !(await page.locator(FOLHA).isVisible().catch(() => false)) && (await loc(page)) === '/notificacoes', await loc(page));
  await page.locator(`${TELA} [data-configurar]`).click();
  await page.locator(FOLHA).waitFor({ timeout: 8000 });
  await page.waitForTimeout(600);
  await page.locator(`${FOLHA} button[aria-label="Fechar"]`).click().catch(async () => { await page.keyboard.press('Escape'); });
  await page.waitForTimeout(900);
  rec('D. fechar pelo ✕ fecha a folha e tira a entrada dela (nada de camada sobrando)', !(await page.locator(FOLHA).isVisible().catch(() => false)) && (await overlays(page)) === 0 && (await loc(page)) === '/notificacoes', { o: await overlays(page), url: await loc(page) });
  await voltar(page);
  rec('D. 1 voltar depois da folha → Início', (await loc(page)) === '/', await loc(page));
  rec('D. 0 erro de console', erros.length === 0, erros);
  await ctx.close();
}

// ---- E: marcar todas + Meu Império.
{
  const srv = servidor();
  const { page, ctx, erros } = await abrir(browser, { srv });
  await abrirPeloSino(page);
  await page.locator(`${TELA} [data-marcar-todas]`).click();
  await page.waitForTimeout(900);
  rec('E. "Marcar todas como lidas": 1 POST, destaque some, botão desliga', srv.marcar === 1 && (await naoLidas(page)) === 0 && (await page.locator(`${TELA} [data-marcar-todas]`).isDisabled()), { marcar: srv.marcar, nao: await naoLidas(page) });
  rec('E. aviso "Todas marcadas como lidas"', (await page.locator('[data-sonner-toast]').filter({ hasText: 'Todas marcadas como lidas' }).count()) > 0, null);
  await voltar(page);
  await page.waitForTimeout(600);
  rec('E. sino sem número ao voltar', (await nomeSino(page)) === 'Notificações', await nomeSino(page));

  await page.goto(BASE + '/perfil');
  await page.locator('#app-scroll button, #app-scroll a', { hasText: /^Notificações/ }).first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(600);
  const h0 = await hist(page);
  await page.locator('#app-scroll a', { hasText: /^Notificações/ }).first().click();
  await irParaTela(page);
  rec('E. Meu Império › Notificações abre a tela (1 entrada)', (await loc(page)) === '/notificacoes' && (await hist(page)) === h0 + 1, { url: await loc(page) });
  await voltar(page);
  rec('E. 1 voltar → Meu Império', (await loc(page)) === '/perfil', await loc(page));
  rec('E. 0 erro de console', erros.length === 0, erros);
  await ctx.close();
}

// ---- F: estados.
{
  // carregando (esqueleto): a leitura demora.
  const srv = servidor();
  const { page, ctx } = await abrir(browser, { srv });
  await page.route('**/api/notificacoes?*', async (r) => { await new Promise((x) => setTimeout(x, 2500)); await r.fallback(); });
  await page.goto(BASE + '/notificacoes');
  await page.locator(TELA).waitFor({ timeout: 30000 });
  await page.waitForTimeout(500);
  rec('F. carregando: esqueleto no lugar da lista', (await page.locator('[data-notificacoes-esqueleto]').isVisible().catch(() => false)) && (await page.locator(TELA).getAttribute('data-estado')) === 'carregando', await page.locator(TELA).getAttribute('data-estado'));
  await foto(page, 'F-carregando');
  await page.waitForTimeout(3500);
  rec('F. depois de ler: a lista aparece e o esqueleto some', (await linhas(page).count()) === 6 && !(await page.locator('[data-notificacoes-esqueleto]').count()), await linhas(page).count());
  await ctx.close();
}
{
  // vazio.
  const srv = servidor({ items: [] });
  const { page, ctx } = await abrir(browser, { srv });
  await page.goto(BASE + '/notificacoes');
  await page.locator(TELA).waitFor({ timeout: 30000 });
  await page.waitForTimeout(1200);
  rec('F. vazio: "Nada por aqui ainda"', (await page.locator('[data-notificacoes-vazio]').innerText().catch(() => '')).includes('Nada por aqui ainda'), await page.locator(TELA).getAttribute('data-estado'));
  rec('F. vazio: "Marcar todas como lidas" desligado', await page.locator(`${TELA} [data-marcar-todas]`).isDisabled(), null);
  await foto(page, 'F-vazio');
  await ctx.close();
}
{
  // erro → tentar de novo.
  const srv = servidor({ falhar: true });
  const { page, ctx } = await abrir(browser, { srv });
  await page.goto(BASE + '/notificacoes');
  await page.locator(TELA).waitFor({ timeout: 30000 });
  await page.waitForTimeout(1200);
  rec('F. erro: aviso com "Tentar de novo"', (await page.locator(`${TELA} [role=alert]`).innerText().catch(() => '')).match(/Tentar (de novo|novamente)/) !== null, await page.locator(TELA).getAttribute('data-estado'));
  await foto(page, 'F-erro');
  srv.falhar = false;
  await page.locator(`${TELA} [role=alert] button`).click();
  await page.waitForTimeout(1200);
  rec('F. "Tentar de novo" carrega a lista', (await linhas(page).count()) === 6, await linhas(page).count());
  await ctx.close();
}
{
  // sem sala no ar: nada de cartão Ao vivo.
  const srv = servidor({ aoVivo: false });
  const { page, ctx } = await abrir(browser, { srv });
  await page.goto(BASE + '/notificacoes');
  await page.locator(TELA).waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
  rec('F. sem sala no ar: sem cartão "Ao vivo"', (await page.locator('[data-cartao-ao-vivo]').count()) === 0 && (await linhas(page).count()) === 6, null);
  await ctx.close();
}

// ---- G: versão anterior.
{
  const srv = servidor();
  const { page, ctx, erros } = await abrir(browser, { srv, beta: ANTERIOR });
  await page.goto(BASE + '/');
  await page.locator('button[aria-label="4 notificações não lidas"]').waitFor({ timeout: 30000 });
  await page.waitForTimeout(800);
  const h0 = await hist(page);
  await page.locator('button[aria-label="4 notificações não lidas"]').click();
  await page.waitForTimeout(900);
  rec('G. anterior: o sino abre o painel (URL e histórico iguais)', (await page.locator('button[aria-label="Configurar notificações"]').count()) === 1 && (await loc(page)) === '/' && (await hist(page)) === h0, { url: await loc(page), h0, h: await hist(page) });
  rec('G. anterior: abrir marca como lidas (1 POST) e mostra as 6', srv.marcar === 1 && (await page.locator('ul li a').filter({ hasText: 'Bia Kalli' }).count()) >= 1, srv.marcar);
  await page.mouse.click(5, 400);
  await page.waitForTimeout(600);
  rec('G. anterior: tocar fora fecha o painel', (await page.locator('button[aria-label="Configurar notificações"]').count()) === 0, null);
  await page.goto(BASE + '/notificacoes');
  await page.waitForTimeout(1500);
  rec('G. anterior: /notificacoes volta ao Início', (await loc(page)) === '/', await loc(page));
  rec('G. anterior: 0 erro de console', erros.length === 0, erros);
  await ctx.close();
}

// ---- H: medidas.
for (const w of [320, 390, 768, 1300]) {
  const srv = servidor();
  const { page, ctx, erros } = await abrir(browser, { largura: w, altura: w >= 768 ? 900 : 800, srv });
  await page.goto(BASE + '/notificacoes');
  await irParaTela(page);
  const m = await page.evaluate(() => {
    const t = document.querySelector('[data-notificacoes-beta]');
    const pequenos = [...t.querySelectorAll('button, a')].filter((e) => !e.closest('[aria-hidden=true]')).map((e) => { const r = e.getBoundingClientRect(); return { n: (e.getAttribute('data-notificacao') || e.innerText.trim().slice(0, 18)), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((x) => x.w > 0 && (x.w < 44 || x.h < 44));
    const fora = [...t.querySelectorAll('[data-notificacao] b, [data-notificacao] small')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length;
    return { lateral: document.documentElement.scrollWidth > innerWidth + 1, pequenos, fora };
  });
  rec(`H. ${w}px: sem rolagem lateral, alvos ≥ 44×44, texto dentro da tela`, !m.lateral && m.pequenos.length === 0 && m.fora === 0, m);
  rec(`H. ${w}px: 0 erro de console`, erros.length === 0, erros);
  await foto(page, `H-${w}`);
  await ctx.close();
}

await browser.close();
const falhas = resultados.filter((r) => !r.ok);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} OK`);
process.exit(falhas.length ? 1 : 0);
