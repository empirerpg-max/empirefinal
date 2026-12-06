// Charts do Beta (fase 2+3, Tasks 3, 5 e 6): abas e ?tab=, Ao vivo (painel de hoje), pilha de voltar, estados,
// intervalos de 30 s, listas dos charts semanais, tocar/pular sem áudio, Compartilhar.
//
//   node scripts/navegador/charts-2-3.mjs        (BASE padrão :8799; BLOCOS=abas,pilha,... para rodar só alguns)
//
// Cada comportamento conferido imprime `INV <id>` (o inventario-2-3.mjs lê essas linhas do log da etapa).
import { carregarPlaywright, abrirPagina, BASE_PADRAO } from './comum.mjs';
import { DADOS_MEDIR } from './medir-pedidos.mjs';
import { chartsSimulados, playlistsSimuladas, INDICE_PLAYLISTS } from './dados-charts-2-3.mjs';

const BASE = BASE_PADRAO;
const BLOCOS = (process.env.BLOCOS || '').split(',').filter(Boolean);
const falhas = [];
const inv = (...ids) => ids.forEach((id) => console.log(`INV ${id}`));
const falhou = (m) => { falhas.push(m); console.log(`FALHA ${m}`); };
const confere = (cond, m) => { if (!cond) falhou(m); return !!cond; };
const quer = (b) => !BLOCOS.length || BLOCOS.includes(b);

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

/** Página do Beta com as respostas de `DADOS_MEDIR` + as trocas do roteiro. */
async function abrir(url, { dados = {}, largura = 390, altura = 844, real = false, perfil = 'jogador', antes } = {}) {
  const r = await abrirPagina(browser, { largura, altura, perfil, beta: { modo: 'todos', versao: 'beta' }, dados: { ...DADOS_MEDIR, ...dados }, base: BASE, ...(real ? { agora: null } : {}) });
  if (antes) await antes(r.page);
  await r.page.goto(BASE + url);
  await r.page.waitForLoadState('networkidle').catch(() => {});
  await r.page.waitForTimeout(800);
  return r;
}
const visivel = async (page, loc, ms = 4000) => { try { await loc.first().waitFor({ state: 'visible', timeout: ms }); return true; } catch { return false; } };
const textoVisivel = (page, t, ms) => visivel(page, page.getByText(t), ms);
const caminho = (page) => { const u = new URL(page.url()); return u.pathname + u.search; };
const voltar = async (page) => { await page.evaluate(() => history.back()); await page.waitForTimeout(700); };

try {
  // ---- Abas e ?tab= (CH-ge-3) ----
  if (quer('abas')) {
    const { page, ctx, erros } = await abrir('/charts');
    const rotulos = ['Ao vivo', 'Global 100', 'Paradas', 'Spotify', 'Apple Music', 'YouTube', 'Álbuns', 'Sales'];
    const tabs = ['live', 'hot100', 'paradas', 'spotify', 'apple', 'youtube', 'albums', 'sales'];
    confere(await textoVisivel(page, 'Mais quente agora'), 'abas: /charts sem tab não abriu no Ao vivo');
    const pilulas = page.getByRole('group', { name: 'Abas do Charts' }).getByRole('button');
    confere((await pilulas.count()) === 8, 'abas: esperava 8 abas');
    for (let i = 0; i < rotulos.length; i++) {
      await pilulas.filter({ hasText: new RegExp(`^${rotulos[i]}$`) }).first().click();
      await page.waitForTimeout(500);
      const esperado = tabs[i] === 'live' ? '/charts' : `/charts?tab=${tabs[i]}`;
      confere(caminho(page) === esperado, `abas: clicar ${rotulos[i]} deixou ${caminho(page)} (esperava ${esperado})`);
      confere((await pilulas.filter({ hasText: new RegExp(`^${rotulos[i]}$`) }).first().getAttribute('aria-pressed')) === 'true', `abas: ${rotulos[i]} sem aria-pressed`);
    }
    await ctx.close();
    let todas = true;
    for (const t of ['hot100', 'paradas', 'sales']) {
      const r = await abrir(`/charts?tab=${t}`);
      const rot = rotulos[tabs.indexOf(t)];
      const ok = (await r.page.getByRole('group', { name: 'Abas do Charts' }).getByRole('button').filter({ hasText: new RegExp(`^${rot}$`) }).first().getAttribute('aria-pressed')) === 'true';
      if (!confere(ok, `abas: /charts?tab=${t} não abriu na aba ${rot}`)) todas = false;
      await r.ctx.close();
    }
    confere(erros.length === 0, `abas: erros de página ${JSON.stringify(erros).slice(0, 200)}`);
    if (todas) inv('CH-ge-3');
  }

  // ---- Voltar: playlist → clipe (AV-67) ----
  if (quer('pilha')) {
    const antes = falhas.length;
    const { page, ctx } = await abrir('/charts');
    const entradas0 = await page.evaluate(() => history.length);
    await page.getByText('Top 100 YouTube Hits').first().click();
    const abriu = await textoVisivel(page, 'Playlist de clipes');
    confere(abriu, 'pilha: a playlist do YouTube não abriu');
    await page.locator('ol li button').first().click();
    const clipe = await textoVisivel(page, 'Nesta playlist', 6000);
    confere(clipe, 'pilha: o clipe não abriu por cima da playlist');
    await voltar(page);
    confere(!(await visivel(page, page.getByText('Nesta playlist'), 800)), 'pilha: voltar 1 não fechou o clipe');
    confere(await textoVisivel(page, 'Playlist de clipes', 1500), 'pilha: voltar 1 também fechou a playlist');
    await voltar(page);
    confere(!(await visivel(page, page.getByText('Playlist de clipes'), 800)), 'pilha: voltar 2 não fechou a playlist');
    confere(await textoVisivel(page, 'Mais quente agora', 1500), 'pilha: depois de fechar tudo o painel não está na tela');
    confere(caminho(page) === '/charts', `pilha: caminho final ${caminho(page)}`);
    // X da playlist (sem clipe) não deixa entrada órfã.
    await page.getByText('Top 100 Spotify Global').first().click();
    await page.getByLabel('Fechar').first().click();
    await page.waitForTimeout(600);
    confere((await page.evaluate(() => history.length)) >= entradas0, 'pilha: histórico encolheu');
    confere(!(await visivel(page, page.getByLabel('Tocar playlist'), 500)), 'pilha: o X não fechou a playlist');
    // AV-11: barra proporcional ao maior valor, sob cada linha da playlist de áudio.
    await page.getByText('Top 100 Spotify Global').first().click();
    await page.waitForTimeout(800);
    const larg = await page.evaluate(() => [...document.querySelectorAll('[data-inv="AV-11"] > span')].map((e) => parseFloat(e.style.width)));
    confere(larg.length === 3 && larg[0] === 100 && larg[1] < 100 && larg[2] >= 4, `pilha: barras do AV-11 ${JSON.stringify(larg)} (esperava [100, <100, >=4])`);
    if (larg.length === 3 && larg[0] === 100) inv('AV-11');
    await ctx.close();
    if (falhas.length === antes) inv('AV-67');
  }

  // ---- Estados do painel, da playlist e da vitrine ----
  if (quer('estados')) {
    // Painel vazio / com prateleira só.
    const vazio = await abrir('/charts', { dados: { '/api/empire-play/playlists': playlistsSimuladas({ responder: (id) => (id ? undefined : { success: true, data: { destaque: null, globais: [], paises: { spotify: [], apple: [], youtube: [] }, paradas: [], generos: [] } }) }) } });
    const okVazio = await textoVisivel(vazio.page, 'Sem dados agora.');
    confere(okVazio, 'estados: painel sem dados não mostrou "Sem dados agora."');
    await vazio.ctx.close();
    const parcial = await abrir('/charts', { dados: { '/api/empire-play/playlists': playlistsSimuladas({ responder: (id) => (id ? undefined : { success: true, data: { ...INDICE_PLAYLISTS, destaque: null, globais: [], generos: [] } }) }) } });
    const temParadas = await textoVisivel(parcial.page, 'Paradas oficiais');
    const semGlobais = !(await visivel(parcial.page, parcial.page.getByText('Charts globais'), 600));
    confere(temParadas && semGlobais, 'estados: prateleira sem cartões deveria sumir e as outras ficar');
    await parcial.ctx.close();
    if (okVazio && temParadas && semGlobais) inv('AV-5', 'AV-29');

    // Esqueleto enquanto o índice não chega (a resposta demora no navegador).
    const esq = await abrirPagina(browser, { largura: 390, altura: 844, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta' }, dados: DADOS_MEDIR, base: BASE });
    await esq.page.route('**/api/empire-play/playlists', async (r) => { await new Promise((ok) => setTimeout(ok, 2500)); await r.fallback(); });
    await esq.page.goto(BASE + '/charts');
    const temEsq = await visivel(esq.page, esq.page.locator('[aria-busy="true"]'), 2000);
    confere(temEsq, 'estados: o esqueleto do painel não apareceu enquanto carrega');
    await esq.ctx.close();
    if (temEsq) inv('AV-13', 'AV-30');

    // Países: um cartão por país (Spotify inicial).
    const pa = await abrir('/charts');
    const n = await pa.page.getByText(/^Top 50 (Brasil|Estados Unidos)$/).count();
    confere(n === 2, `estados: Top 50 por país mostrou ${n} cartões (esperava 2)`);
    if (n === 2) inv('AV-9');
    await pa.ctx.close();

    // Playlist: carregando, erro com "Tentar de novo", vazio (lista de áudio e vitrine). Uma página nova por
    // situação: depois de uma resposta boa o cliente guarda o "último bom" daquela playlist (como hoje).
    const vaziaDe = (id, titulo) => ({ success: true, data: { id, titulo, subtitulo: '', plataforma: null, aoVivo: false, capa_url: null, faixas: [] } });
    for (const [id, nome, ids] of [['ao-vivo:spotify', 'Top 100 Spotify Global', ['AV-12', 'AV-51']], ['ao-vivo:youtube', 'Top 100 YouTube Hits', ['AV-68']]]) {
      const antes = falhas.length;
      const comModo = async (modo) => {
        const ctl = { modo };
        const r = await abrir('/charts', { dados: { '/api/empire-play/playlists': playlistsSimuladas({ responder: (pid) => (pid !== id ? undefined : ctl.modo === 'erro' ? { success: false, error: 'x' } : ctl.modo === 'vazio' ? vaziaDe(id, nome) : undefined) }) } });
        r.ctl = ctl;
        return r;
      };
      // carregando: a resposta demora no navegador.
      const L = await comModo('ok');
      await L.page.route(`**/api/empire-play/playlists?id=*`, async (rt) => { await new Promise((ok) => setTimeout(ok, 2500)); await rt.fallback(); });
      await L.page.getByText(nome).first().click();
      confere(await textoVisivel(L.page, /Carregando playlist/i, 2000), `estados: ${nome} sem "Carregando playlist..."`);
      await L.ctx.close();
      // erro e tentar de novo.
      const E = await comModo('erro');
      await E.page.getByText(nome).first().click();
      const tentar = E.page.getByRole('button', { name: /Tentar (de novo|novamente)/ });
      confere((await textoVisivel(E.page, 'Não foi possível carregar a playlist.')) && (await visivel(E.page, tentar, 800)), `estados: ${nome} sem erro com "Tentar de novo"`);
      E.ctl.modo = 'ok';
      await tentar.first().click().catch(() => {});
      confere(await visivel(E.page, E.page.getByLabel('Tocar playlist').or(E.page.getByText('Ver primeiro clipe')), 5000), `estados: ${nome} não recarregou depois de "Tentar de novo"`);
      await E.ctx.close();
      // vazio.
      const V = await comModo('vazio');
      await V.page.getByText(nome).first().click();
      confere(await textoVisivel(V.page, 'Sem dados agora.', 5000), `estados: ${nome} vazia sem "Sem dados agora."`);
      await V.ctx.close();
      if (falhas.length === antes) inv(...ids);
    }
  }

  // ---- Intervalos de 30 s (AV-14, AV-31, AV-52) ----
  if (quer('intervalos')) {
    const pedidos = { visivel: [], aberta: [], semana: [], escondida: [] };
    const abrirCom = async (chave, url, aoCarregar) => {
      const ctl = { pedidos: pedidos[chave] };
      const r = await abrir(url, { real: true, dados: { '/api/empire-play/playlists': playlistsSimuladas(ctl) } });
      if (aoCarregar) await aoCarregar(r.page);
      return r;
    };
    const A = await abrirCom('visivel', '/charts');
    const B = await abrirCom('aberta', '/charts', async (p) => { await p.getByText('Top 100 Spotify Global').first().click(); await p.waitForTimeout(800); });
    const C = await abrirCom('semana', '/charts', async (p) => { await p.getByText('Global 100').first().click(); await p.waitForTimeout(800); });
    const D = await abrirCom('escondida', '/charts', async (p) => {
      await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
    });
    const base = Object.fromEntries(Object.entries(pedidos).map(([k, v]) => [k, v.length]));
    await A.page.waitForTimeout(66_000);
    const novos = (k) => pedidos[k].slice(base[k]);
    const aVis = novos('visivel').filter((x) => x === 'indice').length;
    confere(aVis >= 2, `intervalos: painel visível pediu o índice ${aVis}x em 66 s (esperava 2 ou mais)`);
    confere(aVis <= 3, `intervalos: painel visível pediu o índice ${aVis}x em 66 s (mais que a cada 30 s)`);
    const bIdx = novos('aberta').filter((x) => x === 'indice').length;
    const bPl = novos('aberta').filter((x) => x === 'ao-vivo:spotify').length;
    confere(bIdx === 0, `intervalos: com a playlist aberta o índice foi pedido ${bIdx}x (esperava 0)`);
    confere(bPl >= 2 && bPl <= 3, `intervalos: playlist ao vivo aberta pediu a lista ${bPl}x em 66 s (esperava 2 ou 3)`);
    const cPl = novos('semana').filter((x) => x === 'semana:global100').length;
    confere(cPl === 0, `intervalos: playlist da semana recarregou ${cPl}x (esperava 0)`);
    const dTot = novos('escondida').length;
    confere(dTot === 0, `intervalos: com a aba escondida houve ${dTot} pedido(s) em 66 s (esperava 0)`);
    // Fechou a playlist: o painel atualiza na hora.
    const antes = pedidos.aberta.length;
    await B.page.getByLabel('Fechar').first().click();
    await B.page.waitForTimeout(1500);
    const apos = pedidos.aberta.slice(antes).filter((x) => x === 'indice').length;
    confere(apos >= 1, 'intervalos: ao fechar a playlist o painel não atualizou na hora');
    // Aba escondida volta a ficar visível: atualiza.
    const antesD = pedidos.escondida.length;
    await D.page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
    await D.page.waitForTimeout(1500);
    confere(pedidos.escondida.length > antesD, 'intervalos: ao voltar a aba o painel não atualizou');
    for (const x of [A, B, C, D]) await x.ctx.close();
    if (!falhas.some((f) => f.startsWith('intervalos'))) inv('AV-14', 'AV-31', 'AV-52');
  }

  // ---- Charts semanais no formato de playlist (Task 5) ----
  if (quer('listas')) {
    const linhasDe = (page) => page.locator('[data-lista-chart] > [role=button]');
    const nLinhas = (page) => linhasDe(page).count();
    const tocando = (page) => page.evaluate(() => [...document.querySelectorAll('audio')].some((a) => a.src.includes('teste-audio') && !a.paused));
    const abas = [['hot100', 'Global 100'], ['spotify', 'Spotify Global'], ['apple', 'Apple Music'], ['youtube', 'YouTube'], ['albums', 'Álbuns'], ['sales', 'Sales']];
    for (const [t, nome] of abas) {
      const antes = falhas.length;
      const { page, ctx } = await abrir(`/charts?tab=${t}`);
      confere(await visivel(page, page.locator('[data-inv="CH-ge-2"]'), 5000), `listas ${t}: sem o título do chart`);
      confere(((await page.locator('[data-inv="CH-ge-2"]').first().textContent()) || '').trim() === nome, `listas ${t}: título diferente de "${nome}"`);
      confere((await nLinhas(page)) === 4, `listas ${t}: esperava 4 linhas, veio ${await nLinhas(page)}`);
      // ordem da API (CH-gl-14) e posição, movimento, total, unidade.
      const titulos = await page.locator('[data-lista-chart] [data-inv="CH-gl-6"]').allTextContents();
      confere(titulos.length === 1, `listas ${t}: data-inv da 1ª linha`);
      const ordem = await linhasDe(page).evaluateAll((els) => els.map((e) => e.querySelector('b')?.textContent));
      confere(JSON.stringify(ordem) === JSON.stringify(['Nova Valente - Vidro Quebrado', 'Lumi Ray - Neon Catedral', 'Kai Moreau - Coroa de Papel', 'Íris Sol - Febre de Maio']), `listas ${t}: ordem das linhas mudou ${JSON.stringify(ordem)}`);
      const linha2 = ((await linhasDe(page).nth(1).textContent()) || '');
      confere(linha2.includes('▲'), `listas ${t}: sem ▲ na linha 2 (st ↑)`);
      confere(((await linhasDe(page).nth(2).textContent()) || '').includes('▼'), `listas ${t}: sem ▼ na linha 3`);
      confere(((await linhasDe(page).nth(0).textContent()) || '').includes('NEW'), `listas ${t}: sem NEW na linha 1`);
      const unid = { hot100: 'PTS SEMANA', youtube: 'VIEWS SEMANA', albums: 'UNIDADES SEMANA', spotify: 'SEMANA', apple: 'SEMANA', sales: 'SEMANA' }[t];
      confere(linha2.includes(unid), `listas ${t}: unidade "${unid}" ausente`);
      const temTotal = linha2.includes('980.000.000');
      confere(temTotal === (t !== 'hot100'), `listas ${t}: total ${temTotal ? 'apareceu' : 'sumiu'} (Global 100 nunca mostra)`);
      if (t === 'hot100' || t === 'albums') confere(await visivel(page, page.locator('[data-inv="CH-gl-11"]'), 1000), `listas ${t}: sem o seletor de estilo`);
      // semana: trocar a data recarrega a lista (a 2ª data tem 2 linhas).
      await page.locator('[data-inv="CH-gl-1"]').click();
      await page.getByRole('dialog').getByText('27/11/2026').or(page.getByText('27/11/2026', { exact: true })).last().click();
      await page.waitForTimeout(700);
      confere((await nLinhas(page)) === 2, `listas ${t}: trocar a semana não recarregou (${await nLinhas(page)} linhas)`);
      await page.locator('[data-inv="CH-gl-1"]').click();
      await page.getByText('04/11/2026').count();
      await page.getByText('04/12/2026', { exact: true }).last().click();
      await page.waitForTimeout(500);
      // estilo (Global 100 e Álbuns).
      if (t === 'hot100' || t === 'albums') {
        await page.locator('[data-inv="CH-gl-11"]').click();
        await page.getByText('Pop', { exact: true }).last().click();
        await page.waitForTimeout(400);
        confere((await nLinhas(page)) === 3, `listas ${t}: filtro de estilo Pop deu ${await nLinhas(page)} linhas (esperava 3)`);
      }
      // busca com limpar.
      const campo = page.getByLabel('Buscar neste chart');
      await campo.fill('vidro');
      confere((await nLinhas(page)) === 1, `listas ${t}: busca "vidro" deu ${await nLinhas(page)} linhas`);
      await campo.fill('zzz');
      confere(await textoVisivel(page, 'Nenhum resultado encontrado.', 1500), `listas ${t}: busca sem resultado sem mensagem`);
      await page.getByLabel('Limpar busca').click();
      await page.waitForTimeout(300);
      confere(((await campo.inputValue()) === '') && (await nLinhas(page)) >= 3, `listas ${t}: limpar busca não voltou a lista`);
      // Tocar toca a 1ª com áudio; Aleatório; linha sem áudio avisa.
      if (t !== 'albums') {
        await page.getByRole('button', { name: /Tocar/ }).first().click();
        await page.waitForFunction(() => [...document.querySelectorAll('audio')].some((a) => a.src.includes('teste-audio') && !a.paused), null, { timeout: 8000 }).catch(() => {});
        confere(await tocando(page), `listas ${t}: Tocar não tocou`);
        confere(await textoVisivel(page, 'Sem áudio no catálogo', 1000), `listas ${t}: linha sem áudio sem a etiqueta`);
        await linhasDe(page).nth(2).click();
        confere(await textoVisivel(page, 'Sem áudio no catálogo', 1500), `listas ${t}: tocar linha sem áudio sem aviso`);
        confere(await page.getByRole('button', { name: /Aleatório/ }).isEnabled(), `listas ${t}: Aleatório desligado`);
      } else {
        confere(await page.getByRole('button', { name: /^Tocar$/ }).isDisabled(), 'listas albums: Tocar deveria ficar desligado (álbuns não tocam na lista)');
      }
      // ⋯ da linha: itens e ordem.
      await linhasDe(page).nth(0).getByLabel('Opções').click();
      const itens = await page.getByRole('dialog').getByRole('button').allTextContents().catch(() => []);
      const esperado = t === 'albums' ? [] : ['Adicionar à playlist', 'Salvar'];
      for (const e of esperado) confere(itens.some((x) => x.includes(e)), `listas ${t}: ⋯ sem "${e}" (${JSON.stringify(itens)})`);
      if (t === 'albums') confere(!itens.some((x) => x.includes('Adicionar à playlist')), 'listas albums: ⋯ não pode ter "Adicionar à playlist"');
      await page.keyboard.press('Escape');
      await ctx.close();
      if (falhas.length === antes && t === 'hot100') inv('CH-gl-14');
    }

    // Álbuns: tocar na linha abre o álbum de hoje (Fórum na aba de álbuns).
    {
      const antes = falhas.length;
      const { page, ctx } = await abrir('/charts?tab=albums', { dados: { '/api/charts': chartsSimulados({ responder: (a, u) => (a === 'getChart' ? [{ pos: '1', tit: 'Álbum Teste', art: 'Artista Teste', val: '10', st: 'NEW' }] : undefined) }) } });
      await page.locator('[data-lista-chart] > [role=button]').first().click();
      await page.waitForTimeout(1200);
      confere(caminho(page) === '/empire-play/forum?tab=albuns&id=al1', `listas albums: abriu ${caminho(page)} (esperava o álbum al1 no Fórum)`);
      await ctx.close();
    }

    // Estados: carregando, vazio e erro (CH-gl-12), recomeçar limpo (CH-ge-4).
    {
      const antes = falhas.length;
      const lentoFiltros = await abrir('/charts?tab=hot100', { antes: (p) => p.route('**/api/charts?action=getFilters*', async (r) => { await new Promise((ok) => setTimeout(ok, 2500)); await r.fallback(); }) }).catch(() => null);
      const a = lentoFiltros && (await textoVisivel(lentoFiltros.page, 'Carregando...', 100)) ;
      if (lentoFiltros) await lentoFiltros.ctx.close();
      const L2 = await abrirPagina(browser, { largura: 390, altura: 844, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta' }, dados: DADOS_MEDIR, base: BASE });
      await L2.page.route('**/api/charts?action=getChart*', async (r) => { await new Promise((ok) => setTimeout(ok, 2500)); await r.fallback(); });
      await L2.page.goto(BASE + '/charts?tab=hot100');
      const b = await textoVisivel(L2.page, 'Carregando chart...', 4000);
      await L2.ctx.close();
      confere(b, 'listas: sem "Carregando chart..."');
      const V = await abrir('/charts?tab=spotify', { dados: { '/api/charts': chartsSimulados({ responder: (acao) => (acao === 'getFilters' ? { dates: [], styles: [] } : undefined) }) } });
      const c = await textoVisivel(V.page, 'Nenhuma data encontrada pra "Spotify Global".', 4000);
      confere(c, 'listas: sem "Nenhuma data encontrada pra ..."');
      await V.ctx.close();
      const E = await abrir('/charts?tab=hot100', { dados: { '/api/charts': chartsSimulados({ responder: (acao) => (acao === 'getFilters' ? { error: 'x' } : undefined) }) } });
      // erro de verdade = HTTP 500
      await E.ctx.close();
      const E2 = await abrirPagina(browser, { largura: 390, altura: 844, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta' }, dados: DADOS_MEDIR, base: BASE });
      let falhar = true;
      await E2.page.route('**/api/charts?action=getChart*', async (r) => { if (falhar) return r.fulfill({ status: 500, body: 'erro' }); await r.fallback(); });
      await E2.page.goto(BASE + '/charts?tab=hot100');
      const d = await textoVisivel(E2.page, 'Não foi possível carregar o chart.', 5000);
      falhar = false;
      await E2.page.getByRole('button', { name: /Tentar (de novo|novamente)/ }).click().catch(() => {});
      const e = await visivel(E2.page, E2.page.locator('[data-lista-chart]'), 5000);
      confere(d && e, 'listas: erro do chart sem "Tentar de novo" que recarrega');
      await E2.ctx.close();
      if (falhas.length === antes) inv('CH-gl-12');

      // CH-ge-4: trocar de aba recomeça limpo.
      const R = await abrir('/charts?tab=spotify');
      await R.page.locator('[data-inv="CH-gl-1"]').click();
      await R.page.getByText('27/11/2026', { exact: true }).last().click();
      await R.page.getByLabel('Buscar neste chart').fill('neon');
      await R.page.getByRole('button', { name: 'Por país', exact: true }).click();
      await R.page.waitForTimeout(500);
      const pilulas = R.page.getByRole('group', { name: 'Abas do Charts' }).getByRole('button');
      await pilulas.filter({ hasText: /^Apple Music$/ }).click();
      await R.page.waitForTimeout(500);
      await pilulas.filter({ hasText: /^Spotify$/ }).click();
      await R.page.waitForTimeout(800);
      const dataTxt = (await R.page.locator('[data-inv="CH-gl-1"]').textContent()) || '';
      const buscaTxt = await R.page.getByLabel('Buscar neste chart').inputValue();
      const globalOn = await R.page.getByRole('button', { name: 'Global', exact: true }).getAttribute('aria-pressed');
      confere(dataTxt.includes('04/12/2026') && buscaTxt === '' && globalOn === 'true', `listas: trocar de aba não recomeçou limpo (data "${dataTxt}", busca "${buscaTxt}", Global ${globalOn})`);
      await R.ctx.close();
      if (!falhas.slice(antes).some((f) => f.startsWith('listas: trocar'))) inv('CH-ge-4');
    }

    // Por país e Paradas.
    {
      const antes = falhas.length;
      const P = await abrir('/charts?tab=spotify');
      await P.page.getByRole('button', { name: 'Por país', exact: true }).click();
      await P.page.waitForTimeout(800);
      confere(await visivel(P.page, P.page.locator('[data-inv="CH-pp-3"]'), 3000), 'pais: sem a fileira de países');
      confere((await nLinhas(P.page)) === 3, `pais: "Todos os países" deveria ter 3 linhas, veio ${await nLinhas(P.page)}`);
      confere(await textoVisivel(P.page, 'BRASIL', 1000), 'pais: sem o nome do país sob o valor');
      await P.page.getByRole('button', { name: 'BRASIL', exact: true }).click();
      await P.page.waitForTimeout(400);
      confere((await nLinhas(P.page)) === 2, `pais: BRASIL deveria ter 2 linhas, veio ${await nLinhas(P.page)}`);
      await P.page.getByLabel('Buscar neste chart').fill('zzz');
      confere(await textoVisivel(P.page, 'Nenhum resultado encontrado.', 1500), 'pais: busca sem resultado sem mensagem');
      await P.ctx.close();
      const PA = await abrir('/charts?tab=paradas');
      confere(await visivel(PA.page, PA.page.locator('[data-inv="CH-pa-3"]'), 4000), 'paradas: sem a fileira de paradas');
      const chips = await PA.page.locator('[data-inv="CH-pa-3"] [aria-pressed]').allTextContents();
      confere(JSON.stringify(chips) === JSON.stringify(['Reino Unido', 'Japão']), `paradas: ordem da planilha ${JSON.stringify(chips)}`);
      confere(await visivel(PA.page, PA.page.locator('[data-inv="CH-pa-4"]'), 1000), 'paradas: sem a descrição da parada');
      confere((await nLinhas(PA.page)) === 2, `paradas: a 1ª parada deveria ter 2 linhas, veio ${await nLinhas(PA.page)}`);
      await PA.page.getByRole('button', { name: 'Japão', exact: true }).click();
      await PA.page.waitForTimeout(400);
      confere((await nLinhas(PA.page)) === 1, 'paradas: Japão deveria ter 1 linha');
      await PA.page.getByLabel('Buscar neste chart').fill('zzz');
      confere(await textoVisivel(PA.page, 'Nenhum resultado encontrado.', 1500), 'paradas: busca sem resultado sem mensagem');
      await PA.ctx.close();
      if (falhas.length === antes) inv('CH-pp-5', 'CH-pa-6');
    }

    // Artistas do mês.
    {
      const antes = falhas.length;
      const M = await abrir('/charts?tab=spotify', { antes: (p) => p.route('**/api/charts?action=getMonthlyStats*', async (r) => { await new Promise((ok) => setTimeout(ok, 2500)); await r.fallback(); }) });
      await M.page.getByRole('button', { name: 'Artistas do mês', exact: true }).click();
      await M.page.locator('[data-inv="CH-am-1"]').click();
      await M.page.locator('[data-inv="CH-am-2"]').click();
      await M.page.locator('[data-inv="CH-am-3"]').click();
      const carregando = await textoVisivel(M.page, 'Carregando perfil...', 2000);
      confere(carregando, 'mes: sem "Carregando perfil..."');
      confere(await visivel(M.page, M.page.locator('[data-inv="CH-am-4"]'), 6000), 'mes: sem o cartão do artista');
      for (const id of ['CH-am-5', 'CH-am-6', 'CH-am-7']) confere(await visivel(M.page, M.page.locator(`[data-inv="${id}"]`), 800), `mes: sem ${id}`);
      confere(await textoVisivel(M.page, '12.345.678 ouvintes mensais', 800), 'mes: sem "ouvintes mensais"');
      await M.ctx.close();
      if (falhas.length === antes) inv('CH-am-8');
    }
  }

  // ---- Compartilhar (Task 6): ⋯ → Compartilhar → Feed/Stories → Baixar / Postar / Copiar link ----
  if (quer('compartilhar')) {
    const antes = falhas.length;
    const { page, ctx } = await abrir('/charts?tab=spotify', { dados: { '/api/gestao/upload': { success: true, data: { fileUrl: 'https://exemplo.test/cartao.png' } } } });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
    const linha = page.locator('[data-lista-chart] > [role=button]').nth(1);
    await linha.getByLabel('Opções').click();
    confere(await visivel(page, page.getByRole('button', { name: 'Compartilhar' }), 3000), 'compartilhar: o ⋯ não tem "Compartilhar"');
    await page.getByRole('button', { name: 'Compartilhar' }).first().click();
    const cv = page.locator('[data-cartao-canvas]');
    confere(await visivel(page, cv, 4000), 'compartilhar: sem a prévia do cartão');
    await page.waitForTimeout(1200);
    const medida = () => cv.evaluate((c) => `${c.width}x${c.height}`);
    confere((await medida()) === '1080x1350', `compartilhar: Feed deveria ser 1080x1350, veio ${await medida()}`);
    await page.getByRole('tab', { name: 'Stories' }).click();
    await page.waitForTimeout(1200);
    confere((await medida()) === '1080x1920', `compartilhar: Stories deveria ser 1080x1920, veio ${await medida()}`);
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }).catch(() => null), page.getByRole('button', { name: 'Baixar' }).click()]);
    confere(!!dl && /^empire-.*-stories\.png$/.test(dl.suggestedFilename()), `compartilhar: Baixar não gerou o arquivo (${dl && dl.suggestedFilename()})`);
    await page.getByRole('button', { name: 'Copiar link' }).click();
    confere(await textoVisivel(page, 'Link copiado', 2000), 'compartilhar: sem "Link copiado"');
    // voltar fecha só a folha (a lista continua)
    await voltar(page);
    confere((await cv.count()) === 0 && caminho(page).startsWith('/charts'), 'compartilhar: voltar não fechou só a folha');
    // Postar: envia a imagem, guarda o rascunho e abre o Social no composer
    await linha.getByLabel('Opções').click();
    await page.getByRole('button', { name: 'Compartilhar' }).first().click();
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: 'Postar' }).click();
    await page.waitForURL(/\/social/, { timeout: 6000 }).catch(() => {});
    confere(caminho(page).startsWith('/social') && /novo=1/.test(caminho(page)), `compartilhar: Postar foi para ${caminho(page)}`);
    await ctx.close();
    if (falhas.length === antes) console.log('compartilhar: OK');
  }
} finally {
  await browser.close();
}
console.log(falhas.length ? `charts-2-3: ${falhas.length} falha(s)` : 'charts-2-3: OK');
process.exit(falhas.length ? 1 : 0);
