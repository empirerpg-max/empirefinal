// Sininho "Lembrar" do BETA (fase 1d, Task 14, G7).
//
//   A. cartão "Próximo" da aba Empire TV tem o sino (toque ≥ 44 px, sem colidir com o texto); cartão
//      "ao vivo" e o calendário não têm; versão anterior não tem nada.
//   B. folha "Me avise antes de começar": título, "{programa} · Empire TV · hoje 21:30", 5 opções,
//      nota; sem lembrete não há ✓ nem "Não avisar mais"; "30 minutos antes" → POST certo (só
//      programa_id + antecedencia_min), folha fecha, sino preenchido (aria-pressed + glifo cheio),
//      toast "Combinado: aviso 30 minutos antes"; reabrir mostra ✓ só na escolhida e "Não avisar
//      mais" em vermelho; trocar para 10 min; "Não avisar mais" → POST null, sino vazio, toast
//      "Lembrete removido".
//   C. voltar: folha empurra 1 entrada; 1 voltar fecha só a folha (continua na aba); ✕ e Esc também;
//      escolher uma opção não deixa entrada órfã.
//   D. o lembrete sobrevive à recarga (vem do servidor, GET único, sem repetição sozinha).
//   E. Início › Para você › Próximos eventos: sino só nos programas da TV que ainda não começaram;
//      show de turnê sem sino; tocar no sino não navega; tocar no texto continua abrindo a tela.
//   F. servidor recusa → o sino volta e aparece o aviso de erro.
//   G. medidas: sem rolagem lateral em 320/390/768/1300; botões com min-w-0, ícone shrink-0;
//      sino sem sobrepor o texto do cartão com título longo; 0 erro de console.
//
// Uso: bun run build && bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//      VERSAO=beta node scripts/navegador/tv-beta-lembrar.mjs   (opcional BASE=..., FOTOS=<pasta>)

import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { carregarPlaywright, abrirPagina, simularFotosLook, DADOS_TV_ABA, DADOS_INICIO, BASE_PADRAO } from './comum.mjs';

const BASE = BASE_PADRAO;
const FOTOS = process.env.FOTOS || '';
if (FOTOS) mkdirSync(FOTOS, { recursive: true });
const BETA = { modo: 'todos', versao: 'beta' };

const resultados = [];
function rec(nome, ok, extra) {
  resultados.push({ nome, ok: !!ok, extra });
  console.log(`${ok ? 'OK  ' : 'FALHA'} ${nome}${ok ? '' : '  ' + JSON.stringify(extra)}`);
}

// Servidor de lembretes simulado: guarda o que foi gravado e conta as leituras.
function servidorLembretes({ inicial = [], falhar = false } = {}) {
  const s = { lista: [...inicial], posts: [], gets: 0, falhar };
  s.rota = (req) => {
    if (req.method() === 'POST') {
      const b = req.postDataJSON();
      s.posts.push(b);
      if (s.falhar) return { ok: false, erro: 'Erro simulado.' };
      s.lista = s.lista.filter((l) => l.programaId !== b.programa_id);
      if (b.antecedencia_min != null) s.lista.push({ programaId: b.programa_id, antecedenciaMin: b.antecedencia_min });
      return { ok: true };
    }
    s.gets++;
    return { ok: true, lembretes: s.lista };
  };
  return s;
}

// Aba da TV sem nada no ar: cartão "Próximo: VMA 2026 · Cerimônia · 01/12 21:30".
const GRADE = DADOS_TV_ABA['/api/tv/programas'];
const SEM_NO_AR = { ...GRADE, data: GRADE.data.map((p) => ({ ...p, ao_vivo: false })), sala: { programaId: 'row_11', grupoChave: null, aoVivo: false, proximo: { programaId: 'row_11', titulo: 'VMA 2026 · Cerimônia', data: '01/12/2026', horario: '21:30' } } };

async function abrir(browser, { largura = 390, altura = 844, perfil = 'jogador', dados = {}, beta = BETA, srv } = {}) {
  const r = await abrirPagina(browser, { largura, altura, perfil, beta, dados: { ...DADOS_INICIO, ...DADOS_TV_ABA, '/api/tv/programas': SEM_NO_AR, '/api/tv/presenca': (req) => (req.method() === 'POST' ? { ok: true } : { success: true, data: [] }), '/api/tv/lembretes': srv.rota, ...dados } });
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
const naAba = (p) => p.locator('[data-aba-empire-tv]').isVisible().catch(() => false);
const foto = async (p, nome) => { if (FOTOS) await p.screenshot({ path: join(FOTOS, `${nome}.png`) }); };
const FOLHA = '[role=dialog][aria-label="Me avise antes de começar"]';
const folhaVisivel = (p) => p.locator(FOLHA).isVisible().catch(() => false);
const sino = (p, id = 'row_11') => p.locator(`[data-sino-lembrar="${id}"]`);
const pressionado = (p, id) => sino(p, id).getAttribute('aria-pressed');
const cheio = (p, id) => sino(p, id).locator('svg').getAttribute('fill');
const opcoes = (p) => p.locator(`${FOLHA} [data-lembrar-op]`);

async function irParaAba(page) {
  await page.goto(BASE + '/tv');
  await page.locator('[data-aba-empire-tv] [data-cartao-sala]').first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(600);
}
async function abrirFolha(page, id = 'row_11') {
  await sino(page, id).click();
  await page.locator(FOLHA).waitFor({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
}
async function fecharFolhaComEsc(page) {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);
}

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

// ---- A + B + C + D: aba da TV (Beta).
{
  const srv = servidorLembretes();
  const { page, ctx, erros } = await abrir(browser, { srv });
  await irParaAba(page);
  const cartao = page.locator('[data-cartao-sala]');
  rec('A. cartão "Próximo" tem o sino do programa', (await cartao.getAttribute('data-cartao-sala')) === 'proximo' && (await cartao.locator('[data-sino-lembrar="row_11"]').count()) === 1, await cartao.getAttribute('data-cartao-sala'));
  rec('A. sino vazio no começo (aria-pressed=false, glifo sem preenchimento)', (await pressionado(page, 'row_11')) === 'false' && (await cheio(page, 'row_11')) === 'none', null);
  rec('A. nome acessível "Lembrar: VMA 2026 · Cerimônia"', (await sino(page).getAttribute('aria-label')) === 'Lembrar: VMA 2026 · Cerimônia', null);
  const caixa = await sino(page).boundingBox();
  rec('A. toque do sino ≥ 44×44', caixa.width >= 44 && caixa.height >= 44, caixa);
  const circulo = await sino(page).locator('span').first().boundingBox();
  rec('A. círculo visual de 36 px (protótipo .bellBtn)', Math.round(circulo.width) === 36 && Math.round(circulo.height) === 36, circulo);
  rec('A. calendário não tem sino (só visualização)', (await page.locator('[data-calendario-tv] [data-sino-lembrar]').count()) === 0, null);
  await foto(page, 'A-cartao');

  // B: folha.
  const h0 = await hist(page);
  await abrirFolha(page);
  rec('B. sino abre a folha "Me avise antes de começar"', await folhaVisivel(page), null);
  rec('C. a folha empurra 1 entrada (useHistoryOverlay)', (await hist(page)) === h0 + 1 && (await overlays(page)) === 1, { h0, h: await hist(page), o: await overlays(page) });
  const txt = (await page.locator(FOLHA).innerText()).replace(/\s+/g, ' ');
  rec('B. linha "VMA 2026 · Cerimônia · Empire TV · hoje 21:30"', txt.includes('VMA 2026 · Cerimônia · Empire TV · hoje 21:30'), txt);
  const rotulos = await opcoes(page).evaluateAll((bs) => bs.filter((b) => b.dataset.lembrarOp !== 'nenhum').map((b) => b.innerText.replace(/[✓\s]+$/u, '').trim()));
  rec('B. as 5 opções, na ordem', JSON.stringify(rotulos) === JSON.stringify(['Quando começar', '10 minutos antes', '30 minutos antes', '1 hora antes', '1 dia antes']), rotulos);
  rec('B. nota do aviso (sino e celular)', txt.includes('O aviso chega no sino e, se você ativou, como notificação no celular, por volta da hora escolhida.'), txt);
  rec('B. sem lembrete: nenhum ✓ e sem "Não avisar mais"', !txt.includes('✓') && !txt.includes('Não avisar mais'), txt);
  const alvos = await page.locator(`${FOLHA} button`).evaluateAll((bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return { n: b.getAttribute('aria-label') || b.innerText.trim().slice(0, 20), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((x) => x.w < 44 || x.h < 44));
  rec('B. todos os botões da folha com alvo ≥ 44×44', alvos.length === 0, alvos);
  const forma = await opcoes(page).first().evaluate((b) => ({ minW: getComputedStyle(b).minWidth, pad: parseFloat(getComputedStyle(b).paddingLeft), trunc: getComputedStyle(b.querySelector('b')).textOverflow }));
  rec('B. opção: min-w-0, padding real, texto com truncate', forma.minW === '0px' && forma.pad >= 4 && forma.trunc === 'ellipsis', forma);
  await foto(page, 'B-folha');

  // Escolher "30 minutos antes".
  await page.locator(`${FOLHA} [data-lembrar-op="30"]`).click();
  await page.waitForTimeout(900);
  rec('B. "30 minutos antes" manda só { programa_id, antecedencia_min } (sem início nem título)', srv.posts.length === 1 && JSON.stringify(srv.posts[0]) === JSON.stringify({ programa_id: 'row_11', antecedencia_min: 30 }), srv.posts);
  rec('B. a folha fecha ao escolher', !(await folhaVisivel(page)), null);
  rec('C. escolher não deixa entrada órfã (continua na aba, 0 camadas)', (await overlays(page)) === 0 && (await loc(page)) === '/tv' && (await naAba(page)), { o: await overlays(page), url: await loc(page) });
  rec('B. sino preenchido (aria-pressed=true, glifo cheio)', (await pressionado(page, 'row_11')) === 'true' && (await cheio(page, 'row_11')) === 'currentColor', null);
  rec('B. toast "Combinado: aviso 30 minutos antes"', await page.getByText('Combinado: aviso 30 minutos antes').isVisible().catch(() => false), null);
  await foto(page, 'B-sino-cheio');

  // Reabrir: ✓ só na escolhida e "Não avisar mais" em vermelho.
  await abrirFolha(page);
  const ops = await opcoes(page).evaluateAll((bs) => bs.map((b) => ({ op: b.dataset.lembrarOp, check: b.innerText.includes('✓'), pressed: b.getAttribute('aria-pressed') })));
  rec('B. reabrir: ✓ só em "30 minutos antes"', ops.filter((o) => o.check).length === 1 && ops.find((o) => o.op === '30')?.check === true, ops);
  const nao = page.locator(`${FOLHA} [data-lembrar-op="nenhum"]`);
  rec('B. reabrir: "Não avisar mais" aparece', (await nao.count()) === 1 && (await nao.innerText()).trim() === 'Não avisar mais', null);
  const corNao = await nao.locator('span').first().evaluate((s) => getComputedStyle(s).color);
  rec('B. "Não avisar mais" em vermelho (token queda #f87171)', corNao === 'rgb(248, 113, 113)', corNao);
  const corCheck = await page.locator(`${FOLHA} [data-lembrar-op="30"] b`).last().evaluate((s) => getComputedStyle(s).color);
  rec('B. ✓ na cor de destaque (não vermelho)', corCheck !== 'rgb(248, 113, 113)' && corCheck !== 'rgba(0, 0, 0, 0)', corCheck);
  await foto(page, 'B-folha-com-lembrete');

  // Trocar para 10 minutos.
  await page.locator(`${FOLHA} [data-lembrar-op="10"]`).click();
  await page.waitForTimeout(900);
  rec('B. trocar para 10 min: POST com 10 e o servidor fica com 1 só lembrete', JSON.stringify(srv.posts.at(-1)) === JSON.stringify({ programa_id: 'row_11', antecedencia_min: 10 }) && srv.lista.length === 1 && srv.lista[0].antecedenciaMin === 10, srv);
  rec('B. toast "Combinado: aviso 10 minutos antes"', await page.getByText('Combinado: aviso 10 minutos antes').isVisible().catch(() => false), null);
  await abrirFolha(page);
  const ops2 = await opcoes(page).evaluateAll((bs) => bs.filter((b) => b.innerText.includes('✓')).map((b) => b.dataset.lembrarOp));
  rec('B. reabrir depois de trocar: ✓ só em 10 min', JSON.stringify(ops2) === JSON.stringify(['10']), ops2);

  // C: voltar / ✕ / Esc com a folha aberta.
  const hAberta = await hist(page);
  await page.goBack();
  await page.waitForTimeout(900);
  rec('C. 1 voltar fecha só a folha (continua na aba, mesma URL)', !(await folhaVisivel(page)) && (await naAba(page)) && (await loc(page)) === '/tv' && (await overlays(page)) === 0, { url: await loc(page), o: await overlays(page) });
  await abrirFolha(page);
  await page.locator(FOLHA).getByRole('button', { name: 'Fechar' }).click();
  await page.waitForTimeout(900);
  rec('C. ✕ fecha a folha sem sobrar entrada', !(await folhaVisivel(page)) && (await overlays(page)) === 0 && (await naAba(page)), await overlays(page));
  await abrirFolha(page);
  await fecharFolhaComEsc(page);
  rec('C. Esc fecha a folha', !(await folhaVisivel(page)) && (await naAba(page)) && (await overlays(page)) === 0, null);
  await abrirFolha(page);
  await page.mouse.click(195, 60); // fundo escurecido
  await page.waitForTimeout(900);
  rec('C. tocar fora fecha a folha', !(await folhaVisivel(page)) && (await naAba(page)), null);
  rec('C. abrir e fechar não acumula entradas no histórico', (await hist(page)) <= hAberta, { hAberta, h: await hist(page) });
  rec('C. fechar a folha sem escolher não grava nada', srv.posts.length === 2, srv.posts);

  // Não avisar mais.
  await abrirFolha(page);
  await page.locator(`${FOLHA} [data-lembrar-op="nenhum"]`).click();
  await page.waitForTimeout(900);
  rec('B. "Não avisar mais" manda antecedencia_min null', JSON.stringify(srv.posts.at(-1)) === JSON.stringify({ programa_id: 'row_11', antecedencia_min: null }) && srv.lista.length === 0, srv.posts.at(-1));
  rec('B. sino volta a vazio', (await pressionado(page, 'row_11')) === 'false' && (await cheio(page, 'row_11')) === 'none', null);
  rec('B. toast "Lembrete removido"', await page.getByText('Lembrete removido').isVisible().catch(() => false), null);
  await abrirFolha(page);
  const t3 = await page.locator(FOLHA).innerText();
  rec('B. depois de remover: sem ✓ e sem "Não avisar mais"', !t3.includes('✓') && !t3.includes('Não avisar mais'), t3);
  await fecharFolhaComEsc(page);

  // D: persistência. Grava de novo, recarrega: vem do servidor.
  await abrirFolha(page);
  await page.locator(`${FOLHA} [data-lembrar-op="60"]`).click();
  await page.waitForTimeout(900);
  const getsAntes = srv.gets;
  await page.waitForTimeout(3500);
  rec('D. sem repetição sozinha: nenhuma leitura nova em 3,5 s parado', srv.gets === getsAntes, { getsAntes, gets: srv.gets });
  await page.reload();
  await page.locator('[data-aba-empire-tv] [data-cartao-sala]').first().waitFor({ timeout: 30000 });
  await page.locator('[data-sino-lembrar="row_11"][aria-pressed="true"]').waitFor({ timeout: 8000 }).catch(() => {});
  rec('D. depois de recarregar o sino continua preenchido (vem do servidor)', (await pressionado(page, 'row_11')) === 'true', await pressionado(page, 'row_11'));
  await abrirFolha(page);
  rec('D. e a folha mostra ✓ em "1 hora antes"', (await opcoes(page).evaluateAll((bs) => bs.filter((b) => b.innerText.includes('✓')).map((b) => b.dataset.lembrarOp))).join() === '60', null);
  rec('D. uma leitura só por carga da página (todos os sinos dividem)', srv.gets === getsAntes + 1, { getsAntes, gets: srv.gets });
  rec('A/B/C/D. sem erro no console', erros.length === 0, erros);
  await ctx.close();
}

// ---- A (cartão ao vivo): sem sino quando há programa no ar.
{
  const srv = servidorLembretes();
  const { page, ctx, erros } = await abrir(browser, { srv, dados: { '/api/tv/programas': GRADE } });
  await irParaAba(page);
  rec('A. cartão "ao vivo": sem sino', (await page.locator('[data-cartao-sala]').getAttribute('data-cartao-sala')) === 'ao-vivo' && (await page.locator('[data-sino-lembrar]').count()) === 0, null);
  rec('A. (ao vivo) sem erro no console', erros.length === 0, erros);
  await ctx.close();
}

// ---- A (programa que já começou): sem sino no "Próximo" quando o horário já passou.
{
  const srv = servidorLembretes();
  const atrasado = { ...SEM_NO_AR, sala: { ...SEM_NO_AR.sala, proximo: { programaId: 'row_9', titulo: 'Empire News #46', data: '01/12/2026', horario: '09:00' }, programaId: 'row_9' } };
  const { page, ctx } = await abrir(browser, { srv, dados: { '/api/tv/programas': atrasado } });
  await irParaAba(page);
  rec('A. "Próximo" cujo horário já passou: sem sino', (await page.locator('[data-cartao-sala]').getAttribute('data-cartao-sala')) === 'proximo' && (await page.locator('[data-sino-lembrar]').count()) === 0, null);
  await ctx.close();
}

// ---- E: Início › Para você › Próximos eventos.
{
  const srv = servidorLembretes();
  const { page, ctx, erros } = await abrir(browser, { srv, dados: { '/api/tv/programas': DADOS_INICIO['/api/tv/programas'] } });
  await page.goto(BASE + '/');
  await page.locator('[data-sino-lembrar]').first().waitFor({ timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(600);
  const sinos = await page.locator('[data-sino-lembrar]').evaluateAll((bs) => bs.map((b) => b.dataset.sinoLembrar));
  rec('E. Próximos eventos: sino nos 2 programas da TV (7 e 8)', JSON.stringify(sinos.sort()) === JSON.stringify(['7', '8']), sinos);
  const linhas = await page.evaluate(() => {
    const titulo = [...document.querySelectorAll('h2,h3')].find((h) => h.textContent.trim() === 'Próximos eventos');
    const grupo = titulo?.closest('section')?.querySelector('div.divide-y');
    return [...(grupo?.children ?? [])].map((r) => ({ t: r.innerText.replace(/\s+/g, ' ').trim(), sino: !!r.querySelector('[data-sino-lembrar]') }));
  });
  const show = linhas.find((l) => /Neon Tour/.test(l.t));
  rec('E. show de turnê (Neon Tour) fica sem sino', !!show && show.sino === false, linhas);
  rec('E. as linhas da TV têm sino', linhas.filter((l) => /Empire TV/.test(l.t) && l.sino).length === 2, linhas);
  await foto(page, 'E-inicio');
  const h0 = await hist(page);
  await sino(page, '7').click();
  await page.locator(FOLHA).waitFor({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
  rec('E. tocar no sino abre a folha e NÃO navega', (await folhaVisivel(page)) && (await loc(page)) === '/' && (await hist(page)) === h0 + 1, { url: await loc(page) });
  const t = (await page.locator(FOLHA).innerText()).replace(/\s+/g, ' ');
  rec('E. folha: "Red Carpet do VMA · Empire TV · hoje 20:00"', t.includes('Red Carpet do VMA · Empire TV · hoje 20:00'), t);
  await page.locator(`${FOLHA} [data-lembrar-op="0"]`).click();
  await page.waitForTimeout(900);
  rec('E. "Quando começar" grava o programa 7 com 0', JSON.stringify(srv.posts.at(-1)) === JSON.stringify({ programa_id: '7', antecedencia_min: 0 }), srv.posts);
  rec('E. toast "Combinado: aviso quando começar" e sino 7 preenchido, 8 vazio', (await page.getByText('Combinado: aviso quando começar').isVisible().catch(() => false)) && (await pressionado(page, '7')) === 'true' && (await pressionado(page, '8')) === 'false', null);
  const caixa = await sino(page, '7').boundingBox();
  rec('E. toque do sino ≥ 44×44 na linha', caixa.width >= 44 && caixa.height >= 44, caixa);
  const alturaLinha = await page.evaluate(() => { const b = document.querySelector('[data-sino-lembrar="7"]'); return Math.round(b.closest('div.flex').getBoundingClientRect().height); });
  rec('E. linha com sino ≈ altura do protótipo (62 px, ±3)', Math.abs(alturaLinha - 62) <= 3, alturaLinha);
  // Tocar no texto da linha continua abrindo a tela da TV.
  await page.getByText('Red Carpet do VMA', { exact: true }).first().click();
  await page.waitForTimeout(1200);
  rec('E. tocar no texto da linha abre a Empire TV (não a folha)', (await loc(page)).startsWith('/tv') && !(await folhaVisivel(page)), await loc(page));
  rec('E. sem erro no console', erros.length === 0, erros);
  await ctx.close();
}

// ---- E (versão anterior): nenhum sino.
{
  const srv = servidorLembretes();
  const { page, ctx } = await abrir(browser, { srv, beta: { modo: 'todos', versao: 'anterior' }, dados: { '/api/tv/programas': DADOS_INICIO['/api/tv/programas'] } });
  await page.goto(BASE + '/');
  await page.waitForTimeout(2500);
  rec('E. versão anterior: nenhum sino no Início', (await page.locator('[data-sino-lembrar]').count()) === 0, null);
  rec('E. versão anterior: nenhuma leitura de lembretes', srv.gets === 0, srv.gets);
  await page.goto(BASE + '/tv');
  await page.waitForTimeout(2500);
  rec('E. versão anterior: /tv sem sino e sem leitura', (await page.locator('[data-sino-lembrar]').count()) === 0 && srv.gets === 0, srv.gets);
  await ctx.close();
}

// ---- F: o servidor recusa.
{
  const srv = servidorLembretes({ falhar: true });
  const { page, ctx } = await abrir(browser, { srv });
  await irParaAba(page);
  await abrirFolha(page);
  await page.locator(`${FOLHA} [data-lembrar-op="30"]`).click();
  await page.waitForTimeout(1200);
  rec('F. servidor recusou: sino volta a vazio', (await pressionado(page, 'row_11')) === 'false', await pressionado(page, 'row_11'));
  rec('F. aparece o aviso "Não deu para salvar o lembrete. Tente de novo."', await page.getByText('Não deu para salvar o lembrete. Tente de novo.').isVisible().catch(() => false), null);
  rec('F. e não aparece "Combinado"', !(await page.getByText(/Combinado:/).isVisible().catch(() => false)), null);
  await ctx.close();
}

// ---- G: medidas.
for (const w of [320, 390, 768, 1300]) {
  const srv = servidorLembretes();
  const longo = { ...SEM_NO_AR, data: SEM_NO_AR.data.map((p) => (p.id === 'row_11' ? { ...p, titulo: 'VMA 2026 · Cerimônia de premiação com um nome muito muito longo mesmo' } : p)) };
  const { page, ctx, erros } = await abrir(browser, { largura: w, altura: w >= 768 ? 900 : 800, srv, dados: { '/api/tv/programas': longo } });
  await irParaAba(page);
  const m = await page.evaluate(() => {
    const aba = document.querySelector('[data-aba-empire-tv]');
    const cartao = document.querySelector('[data-cartao-sala]').getBoundingClientRect();
    const b = document.querySelector('[data-sino-lembrar]').getBoundingClientRect();
    const textos = [...document.querySelectorAll('[data-cartao-sala] h4, [data-cartao-sala] [data-apoio-sala]')].map((e) => { const r = e.getBoundingClientRect(); return !(r.right <= b.left || r.left >= b.right || r.bottom <= b.top || r.top >= b.bottom); });
    return {
      lateral: document.documentElement.scrollWidth > innerWidth + 1 || aba.scrollWidth > aba.clientWidth + 1,
      dentro: b.left >= cartao.left && b.right <= cartao.right && b.top >= cartao.top && b.bottom <= cartao.bottom,
      colide: textos.some(Boolean),
    };
  });
  rec(`G. ${w}px: sem rolagem lateral, sino dentro do cartão e sem cobrir o título/apoio`, !m.lateral && m.dentro && !m.colide, m);
  await abrirFolha(page);
  const f = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    const r = el.getBoundingClientRect();
    return { dentro: r.left >= 0 && r.right <= innerWidth + 1, lateral: el.scrollWidth > el.clientWidth + 1 };
  }, FOLHA);
  rec(`G. ${w}px: folha inteira na tela, sem rolagem lateral, título longo sem estourar`, f.dentro && !f.lateral, f);
  await foto(page, `G-folha-${w}`);
  rec(`G. ${w}px: sem erro no console`, erros.length === 0, erros);
  await ctx.close();
}

await browser.close();
const falhas = resultados.filter((r) => !r.ok);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} OK`);
process.exit(falhas.length ? 1 : 0);
