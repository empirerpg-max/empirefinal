// Conferência no navegador das telas da fase 1c do Beta. Cada task soma uma
// parte (SO=paravoce,premiacoes,boasvindas,tutorial,...). Mesmo esquema do casca-beta.mjs: login falso,
// /api/* simulado (comum.mjs), hosts de fora bloqueados, tabela no fim.
//
// Parte `player` (Task 8): mini player, barra do computador, "Tocando agora", ⋯ da faixa e equalizador.
// Parte `pendencias` (Task 9): ?acao= sai da URL, deslizar entre as abas do Início, tocar na aba ativa
// sobe Charts/TV e "Post no Social" estando em News.
// Parte `fixos` (Task 10): botões flutuantes do Social e da Imprensa e a barra do álbum acima da barra de
// abas e do player; Meu Império e Como usar entram da direita; a folha Criar inclina ao arrastar de lado.
// Parte `ponto` (Task 10b): o Ponto do Beta como tela empilhada (protótipo `ponto()`), resumo, linhas e voltar.
// Parte `awards` (Task 13): /awards e /awards/$nome como telas empilhadas, grade, voltar estrito e estados.
// Parte `entradas` (Task 11): toca em toda entrada do Para você e nas pílulas Empire TV e Turnês.
// Parte `medidas` (Task 11): cada tela da 1c em 320/360/390/768/1300 e 390 com texto a 130 %, com música tocando.
//
// Uso:
//   1. bun run build
//   2. bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//   3. node scripts/navegador/casca-1c.mjs        (ou SO=paravoce)
//
// Saída: scripts/navegador/saida/casca-1c-resultado.md (ou -parcial com SO=)
// e um print por falha em scripts/navegador/saida/falhas-1c/.

import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { carregarPlaywright, abrirPagina, DADOS_INICIO, DADOS_PLAYER, DADOS_ALBUM, DADOS_PONTO, BASE_PADRAO, tocarFaixa, irNoApp } from './comum.mjs';

const { chromium } = await carregarPlaywright();
const BASE = BASE_PADRAO;
const SO = (process.env.SO || '').split(',').filter(Boolean);
const quer = (s) => !SO.length || SO.includes(s);
const AQUI = dirname(fileURLToPath(import.meta.url));
const SAIDA = join(AQUI, 'saida');
const FALHAS = join(SAIDA, 'falhas-1c');
rmSync(FALHAS, { recursive: true, force: true });
mkdirSync(FALHAS, { recursive: true });

const b = await chromium.launch();
const results = [];
let secao = '';
let nFalha = 0;
async function rec(p, nome, ok, ev) {
  ok = !!ok;
  let print = '';
  if (!ok && p) {
    nFalha++;
    print = `falhas-1c/${String(nFalha).padStart(3, '0')}-${nome.replace(/[^\wÀ-ſ-]+/g, '-').slice(0, 70)}.png`;
    await p.screenshot({ path: join(SAIDA, print) }).catch(() => { print = ''; });
  }
  results.push({ secao, nome, ok, ev: ok ? '' : JSON.stringify(ev ?? '').slice(0, 300), print });
  console.log(ok ? 'PASS' : 'FAIL', `[${secao}]`, nome, ok || ev === undefined ? '' : JSON.stringify(ev).slice(0, 400));
}

const BETA = { modo: 'todos', versao: 'beta', boasVindasVistas: true };
/** Página no Beta com os dados do Início; `falhar`: caminhos de /api que respondem 500; `atrasar`: caminho → ms. */
async function novaPagina({ largura = 390, altura, dados = {}, falhar = [], atrasar = {}, reduzir = false, toque = false, beta = BETA } = {}) {
  const { page } = await abrirPagina(b, { largura, altura, perfil: 'admin', beta, dados: { ...DADOS_INICIO, ...dados }, reduzir, toque });
  // Rotas registradas depois têm prioridade sobre as do abrirPagina.
  // `page.falhar` pode mudar depois (para o "Tentar de novo" ler de novo com sucesso).
  page.falhar = new Set(falhar);
  await page.route((u) => page.falhar.has(u.pathname), (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false,"error":"falha simulada"}' }));
  for (const [caminho, ms] of Object.entries(atrasar)) {
    await page.route((u) => u.pathname === caminho, async (r) => { await new Promise((res) => setTimeout(res, ms)); await r.fallback(); });
  }
  return page;
}
const fechar = (p) => p.context().close();
/** O ?acao= sai da URL da Gestão depois de aplicado (Task 9). */
const semAcao = (u) => u.replace(/([?&])acao=[^&]*&?/, '$1').replace(/[?&]$/, '');
const loc = (p) => p.evaluate(() => decodeURIComponent(location.pathname + location.search));
/** Erros reais: o aviso do navegador de uma resposta 500 simulada não conta. */
const errosApp = (p, m = 0) => p.erros.slice(m).filter((e) => !/status of 500/.test(e));
const semRolagemH = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && (() => { const s = document.getElementById('app-scroll'); return !s || s.scrollWidth <= s.clientWidth; })());
const secoes = (p) => p.evaluate(() => [...document.querySelectorAll('[data-secao]')].map((e) => e.getAttribute('data-secao')));
/** Estado da seção: o `data-estado` dela ou, se ela não tiver, o do primeiro filho que tiver (banners, ticker). */
const estadoDe = (p, s) => p.evaluate((s) => {
  const el = document.querySelector(`[data-secao="${s}"]`);
  return el?.querySelector('[data-estado]')?.getAttribute('data-estado') ?? el?.getAttribute('data-estado') ?? null;
}, s);
const linhasPraFazer = (p) => p.locator('[data-secao="praFazer"] a');
async function abrirInicio(p, ms = 2200) { await p.goto(BASE + '/'); await p.waitForSelector('[data-paravoce]', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(ms); }

const ORDEM = ['banners', 'aoVivo', 'cronometro', 'praFazer', 'meusArtistas', 'lancamentos', 'global100', 'topPlataformas', 'eventos', 'ticker', 'social', 'imprensa'];
// Destinos da tabela da Task 3, na ordem do "Pra fazer hoje".
const DESTINOS = [
  ['Ação do dia na turnê', '/tours/Artista Teste?id=t1'],
  ['Missão do pre-save · dia 2', '/empire-play/gestao-presave?aba=minhas'],
  ['Performance Award pendente', '/empire-play/gestao?acao=performance'],
  ['Complete o perfil de Artista Teste', '/artistas/Artista Teste?aba=gestao'],
  ['Distribuir seus pontos da semana', '/ponto'],
  ['Indicar ao VMA 2026', '/premiacoes/indicar'],
  ['Votação do VMA aberta', '/premiacoes/votacao'],
  ['Inscrição: Festival de Verão', '/festivais/inscricao'],
];

// =================================================================== Para você
if (quer('paravoce')) {
  secao = 'Para você';
  for (const w of [320, 390, 768, 1300]) {
    const p = await novaPagina({ largura: w });
    await abrirInicio(p);
    const ordem = await secoes(p);
    await rec(p, `${w}px seções na ordem de U8`, JSON.stringify(ordem) === JSON.stringify(ORDEM), ordem);
    const ola = await p.evaluate(() => {
      const o = [...document.querySelectorAll('[data-paravoce] p')].find((e) => /^Olá, /.test(e.textContent));
      const ban = document.querySelector('[data-secao="banners"]');
      return { texto: o?.textContent, antes: !!(o && ban && o.compareDocumentPosition(ban) & Node.DOCUMENT_POSITION_FOLLOWING) };
    });
    await rec(p, `${w}px "Olá, Nova Valente" antes dos banners`, ola.texto === 'Olá, Nova Valente' && ola.antes, ola);
    const titulos = await linhasPraFazer(p).evaluateAll((as) => as.map((a) => a.querySelector('b')?.textContent));
    await rec(p, `${w}px "Pra fazer hoje" com as 8 linhas na ordem`, JSON.stringify(titulos) === JSON.stringify(DESTINOS.map((d) => d[0])), titulos);
    const ao = await p.locator('[data-secao="aoVivo"]').innerText().catch(() => '');
    await rec(p, `${w}px faixa Ao vivo com título e espectadores`, /Ao vivo:\s*Red Carpet do VMA · 1,2 mil/.test(ao.replace(/\s+/g, ' ')) && /Entrar/.test(ao), ao);
    const ban = await p.locator('[data-secao="banners"]').innerText().catch(() => '');
    await rec(p, `${w}px banners: Spotlight e Pre-save na mesma prateleira`, /Patrocinado · toque para ver o tópico/.test(ban) && /Pre-save · faltam 4 dias · 2\.380 fãs/.test(ban), ban);
    await rec(p, `${w}px sem rolagem lateral`, await semRolagemH(p));
    const pequenos = await p.evaluate(() => [...document.querySelectorAll('[data-paravoce] a, [data-paravoce] button')].map((e) => {
      const r = e.getBoundingClientRect();
      return { t: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height), vis: r.width > 0 && getComputedStyle(e).visibility !== 'hidden' };
    }).filter((x) => x.vis && (x.w < 44 || x.h < 44)));
    await rec(p, `${w}px todo alvo de toque ≥ 44×44`, pequenos.length === 0, pequenos);
    const cortes = await p.evaluate(() => [...document.querySelectorAll('[data-secao] h3')].filter((h) => h.scrollWidth > h.clientWidth + 1).map((h) => h.textContent));
    await rec(p, `${w}px títulos de seção inteiros`, cortes.length === 0, cortes);
    await rec(p, `${w}px 0 erro de console`, errosApp(p).length === 0, p.erros);
    await fechar(p);
  }

  {
    // Cada linha do "Pra fazer hoje" abre o destino; 1 voltar volta ao Início.
    const p = await novaPagina({ largura: 390 });
    await abrirInicio(p);
    for (let i = 0; i < DESTINOS.length; i++) {
      const [titulo, destino] = DESTINOS[i];
      if ((await linhasPraFazer(p).count()) <= i) { await rec(p, `"${titulo}" existe para tocar`, false); continue; }
      const m = p.erros.length;
      await linhasPraFazer(p).nth(i).click();
      await p.waitForTimeout(900);
      const url = await loc(p);
      await rec(p, `"${titulo}" → ${destino}`, url === semAcao(destino), { url, erros: errosApp(p, m) });
      await p.goBack();
      await p.waitForSelector('[data-secao="praFazer"]', { timeout: 8000 }).catch(() => {});
      await p.waitForTimeout(500);
      await rec(p, `"${titulo}": 1 voltar volta ao Início`, (await loc(p)) === '/' && (await linhasPraFazer(p).count()) === 8, await loc(p));
    }
    const href = await p.locator('[data-secao="aoVivo"] a', { hasText: 'Entrar' }).getAttribute('href').catch(() => null);
    await p.locator('[data-secao="aoVivo"] a', { hasText: 'Entrar' }).click({ timeout: 5000 }).catch(() => {});
    await p.waitForTimeout(900);
    // Sala fixa (fase 1d): o "Entrar" sempre abre `?sala=ao-vivo` (o roteador pode escrever com aspas).
    const url = await loc(p);
    await rec(p, '"Entrar" abre /tv?sala=ao-vivo', href === '/tv?sala=ao-vivo' && /^\/tv\?sala=(%22)?"?ao-vivo"?(%22)?$/.test(url), { href, url });
    await fechar(p);
  }

  {
    // /api/ponto e /api/turnes/missoes em 500: o resto aparece, sem erro de console.
    const p = await novaPagina({ largura: 390, falhar: ['/api/ponto', '/api/turnes/missoes'] });
    await abrirInicio(p);
    const ordem = await secoes(p);
    const n = await linhasPraFazer(p).count();
    await rec(p, 'ponto e turnê em 500: as outras 6 linhas e todas as seções aparecem', n === 6 && JSON.stringify(ordem) === JSON.stringify(ORDEM), { n, ordem });
    await rec(p, 'ponto e turnê em 500: 0 erro de console', errosApp(p).length === 0, p.erros);
    await fechar(p);
  }

  {
    // Cada API em 500, uma por vez: a tela não quebra, o resto aparece e a seção dela fica no estado de erro ou some.
    const CASOS = [
      ['/api/market/banners/ativos', { secao: 'banners', resto: /Pre-save/ }],
      ['/api/presave/banners-ativos', { secao: 'banners', resto: /Patrocinado/ }],
      ['/api/tv/programas', { some: 'aoVivo', secao: 'eventos', resto: /Neon Tour/ }],
      ['/api/turnes/missoes', { linhas: 7 }],
      ['/api/presave/minhas-campanhas', { linhas: 7 }],
      ['/api/premiacoes/performance/pendentes', { linhas: 7 }],
      ['/api/artistas/meus-nomes', { linhas: 7, erro: 'meusArtistas', semTexto: /Você ainda não tem artistas/ }],
      ['/api/artistas/listar-todos', { linhas: 8 }],
      ['/api/artistas/perfil', { linhas: 7 }],
      ['/api/ponto', { linhas: 7 }],
      ['/api/premiacoes/indicar/awards', { linhas: 7 }],
      ['/api/premiacoes/indicar/minhas', { linhas: 8 }],
      ['/api/premiacoes/votacao/awards', { linhas: 7 }],
      ['/api/premiacoes/votacao/categorias', { linhas: 8 }],
      ['/api/festivais/inscricao', { linhas: 7 }],
      ['/api/empire-play/lancamentos-recentes', { erro: 'lancamentos' }],
      ['/api/charts', { erro: 'global100', erro2: 'topPlataformas' }],
      ['/api/turnes/proximas-globais', { secao: 'eventos', resto: /Red Carpet do VMA|VMA 2026/ }],
      ['/api/forum/atividade-recente', { erro: 'ticker' }],
      ['/api/social/posts', { secao: 'social', resto: /Íris Sol bate recorde/ }],
      ['/api/social/news', { secao: 'social', resto: /@kaimoreau/ }],
      ['/api/acervo/revistas', { secao: 'imprensa', resto: /Entrevista: Íris Sol/ }],
      ['/api/acervo/entrevistas', { secao: 'imprensa', resto: /Rolling Empire/ }],
    ];
    for (const [api, esp] of CASOS) {
      const p = await novaPagina({ largura: 390, falhar: [api] });
      await abrirInicio(p);
      const ordem = await secoes(p);
      const tela = await p.evaluate(() => document.body.innerText);
      const quebrou = /Algo deu errado|Essa tela não carregou/.test(tela);
      const faltando = ORDEM.filter((s) => !ordem.includes(s) && s !== esp.some);
      const motivos = [];
      if (quebrou) motivos.push('tela de erro');
      if (faltando.length) motivos.push(`faltam ${faltando.join(',')}`);
      if (esp.some && ordem.includes(esp.some)) motivos.push(`${esp.some} deveria sumir`);
      if (esp.linhas !== undefined) { const n = await linhasPraFazer(p).count(); if (n !== esp.linhas) motivos.push(`pra fazer ${n} linhas`); }
      if (esp.semTexto) { const t = await p.locator(`[data-secao="${esp.erro}"]`).innerText().catch(() => ''); if (esp.semTexto.test(t)) motivos.push(`${esp.erro} mostra o vazio em vez do erro`); }
      if (esp.secao) { const t = await p.locator(`[data-secao="${esp.secao}"]`).innerText().catch(() => ''); if (!esp.resto.test(t)) motivos.push(`${esp.secao} sem o resto: ${t.slice(0, 80)}`); }
      for (const s of [esp.erro, esp.erro2].filter(Boolean)) {
        const e = await estadoDe(p, s);
        const tenta = await p.locator(`[data-secao="${s}"] button`, { hasText: /Tentar (de novo|novamente)/ }).count();
        if (e !== 'erro' || !tenta) motivos.push(`${s} sem estado de erro (${e})`);
      }
      const erros = errosApp(p);
      if (erros.length) motivos.push(...erros);
      await rec(p, `${api} em 500: só a seção dela muda`, motivos.length === 0, motivos);
      await fechar(p);
    }
  }

  {
    // As duas fontes de banner em 500: a prateleira some (sem aviso de erro), o resto aparece.
    const p = await novaPagina({ largura: 390, falhar: ['/api/market/banners/ativos', '/api/presave/banners-ativos'] });
    await abrirInicio(p);
    const r = await p.evaluate(() => {
      const el = document.querySelector('[data-secao="banners"]');
      return { texto: el ? el.innerText.trim() : null, altura: el ? Math.round(el.getBoundingClientRect().height) : 0 };
    });
    const n = await linhasPraFazer(p).count();
    await rec(p, 'banners: as duas fontes em 500 → prateleira escondida, resto aparece', !r.texto && r.altura === 0 && n === 8 && errosApp(p).length === 0, { ...r, n, erros: errosApp(p) });
    await fechar(p);
  }

  {
    // Medidas do protótipo: títulos das linhas 14 px, título de seção 800 e 18 px da pílula até o "Olá"
    // (protótipo: margem 14 das pílulas + 4 do padding delas, medido no navegador).
    const p = await novaPagina({ largura: 390 });
    await abrirInicio(p);
    const m = await p.evaluate(() => {
      const px = (sel) => [...document.querySelectorAll(sel)].map((e) => getComputedStyle(e).fontSize);
      const abas = document.querySelector('[aria-label="Início"] a[aria-current="page"]')?.getBoundingClientRect();
      const ola = [...document.querySelectorAll('[data-paravoce] p')].find((e) => /^Olá, /.test(e.textContent))?.getBoundingClientRect();
      return {
        linhas: [...new Set([...px('[data-secao="praFazer"] a b'), ...px('[data-secao="topPlataformas"] a b'), ...px('[data-secao="eventos"] a b'), ...px('[data-secao="global100"] a b')])],
        pesoH3: [...new Set([...document.querySelectorAll('[data-secao] h3')].map((h) => getComputedStyle(h).fontWeight))],
        // pílula visível = alvo de 44 px menos 3,5 px em cima e embaixo
        folga: abas && ola ? Math.round(ola.top - (abas.bottom - 3.5)) : null,
      };
    });
    // Medido no protótipo (Playwright, celular/tablet/computador): título 14 px de toda linha (.todo e .row) e do #1 do Global 100.
    await rec(p, 'títulos das linhas em 14 px (protótipo)', JSON.stringify(m.linhas) === '["14px"]', m.linhas);
    await rec(p, 'títulos de seção em 800', JSON.stringify(m.pesoH3) === '["800"]', m.pesoH3);
    await rec(p, '18 px entre a pílula e o "Olá" (±1)', m.folga !== null && Math.abs(m.folga - 18) <= 1, m.folga);
    await fechar(p);
  }

  {
    // "Tentar de novo" relê só a seção que falhou.
    const p = await novaPagina({ largura: 390, falhar: ['/api/empire-play/lancamentos-recentes'] });
    await abrirInicio(p);
    const antes = await estadoDe(p, 'lancamentos');
    p.falhar.clear();
    let outras = 0;
    p.on('request', (r) => { const u = new URL(r.url()); if (u.pathname.startsWith('/api/') && u.pathname !== '/api/empire-play/lancamentos-recentes') outras++; });
    await p.locator('[data-secao="lancamentos"] button', { hasText: /Tentar (de novo|novamente)/ }).click({ timeout: 5000 }).catch(() => {});
    await p.waitForTimeout(1200);
    const depois = await estadoDe(p, 'lancamentos');
    await rec(p, '"Tentar de novo" relê só Lançamentos e a seção volta', antes === 'erro' && depois === 'ok' && outras === 0, { antes, depois, outras });
    await fechar(p);
  }

  {
    // Primeira pintura não espera todas as leituras: com os charts atrasados, o resto já aparece e os charts mostram o esqueleto.
    const p = await novaPagina({ largura: 390, atrasar: { '/api/charts': 6000 } });
    await abrirInicio(p, 1800);
    const ordem = await secoes(p);
    const e1 = await estadoDe(p, 'global100');
    const n = await linhasPraFazer(p).count();
    await rec(p, 'charts atrasados: o resto aparece e Global 100 fica no esqueleto', e1 === 'carregando' && n === 8 && ordem.includes('imprensa'), { e1, n, ordem });
    await p.waitForTimeout(5500);
    await rec(p, 'charts atrasados: depois chegam', (await estadoDe(p, 'global100')) === 'ok', await estadoDe(p, 'global100'));
    await fechar(p);
  }

  {
    // Nada pendente: a seção some.
    const vazio = { success: true, data: [] };
    const p = await novaPagina({ largura: 390, dados: {
      '/api/turnes/missoes': vazio, '/api/presave/minhas-campanhas': vazio, '/api/premiacoes/performance/pendentes': vazio,
      '/api/artistas/perfil': { success: true, data: { nome: 'Artista Teste', pais: 'Brasil', generoPrincipal: 'Pop' } },
      '/api/ponto': { artistas: [], grupos: [] }, '/api/premiacoes/indicar/awards': vazio, '/api/premiacoes/votacao/awards': vazio,
      '/api/festivais/inscricao': { success: true, data: { status: 'fechado', deadlineLabel: '' } },
    } });
    await abrirInicio(p);
    const ordem = await secoes(p);
    await rec(p, 'sem nada pendente o "Pra fazer hoje" some', !ordem.includes('praFazer') && ordem.includes('meusArtistas'), ordem);
    await fechar(p);
  }

  {
    // Sem artistas: "Você ainda não tem artistas." + "Gerenciar" abre o modal de vincular.
    const p = await novaPagina({ largura: 390, dados: { '/api/artistas/meus-nomes': { success: true, data: [] } } });
    await abrirInicio(p);
    const t = await p.locator('[data-secao="meusArtistas"]').innerText().catch(() => '');
    await rec(p, 'Meus artistas vazio: frase + Gerenciar', /Você ainda não tem artistas\./.test(t) && /Gerenciar/.test(t), t);
    await p.locator('[data-secao="meusArtistas"] button', { hasText: 'Gerenciar' }).first().click({ timeout: 5000 }).catch(() => {});
    await p.waitForTimeout(700);
    const modal = await p.evaluate(() => !!document.querySelector('[role=dialog], .fixed.inset-0'));
    await rec(p, '"Gerenciar" abre o modal de vincular artista', modal);
    await fechar(p);
  }

  {
    // Versão anterior: o / continua o Início de hoje (sem o Para você).
    const { page: p } = await abrirPagina(b, { largura: 390, perfil: 'admin', beta: { modo: 'todos', versao: 'anterior' }, dados: DADOS_INICIO });
    await p.goto(BASE + '/'); await p.waitForTimeout(2000);
    const r = await p.evaluate(() => ({ pv: !!document.querySelector('[data-paravoce]'), antigo: /Lançamentos Recentes/i.test(document.body.innerText) }));
    await rec(p, 'versão anterior: / mostra o Início de hoje', !r.pv && r.antigo, r);
    await fechar(p);
  }
}

// =================================================================== Premiações
if (quer('premiacoes')) {
  secao = 'Premiações';
  const PREM = '/?aba=premiacoes';
  async function abrirPrem(p, caminho = PREM, ms = 2000) {
    await p.goto(BASE + caminho);
    await p.waitForSelector('[data-premiacoes]', { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(ms);
  }
  const voltarAPrem = async (p) => {
    await p.goBack();
    await p.waitForSelector('[data-premiacoes]', { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(500);
    return (await loc(p)) === PREM && (await p.locator('[data-premiacoes]').count()) === 1;
  };
  /** Pílula da fileira do Início: inteira e dentro da fileira visível. */
  const pilula = (p, rotulo) => p.evaluate((rotulo) => {
    const row = document.querySelector('div[aria-label="Início"]');
    const a = [...(row?.querySelectorAll('a') ?? [])].find((e) => e.textContent.trim() === rotulo);
    if (!a) return null;
    const r = a.getBoundingClientRect(); const s = row.getBoundingClientRect();
    const span = a.querySelector('span:last-child');
    return { atual: a.getAttribute('aria-current'), inteira: r.left >= s.left - 1 && r.right <= s.right + 1, corte: span ? span.scrollWidth > span.clientWidth + 1 : false, w: Math.round(r.width), h: Math.round(r.height) };
  }, rotulo);

  for (const w of [320, 390, 768, 1300]) {
    const p = await novaPagina({ largura: w });
    await abrirPrem(p);
    const ordem = await secoes(p);
    await rec(p, `${w}px seções: Abertas agora, Awards, Seus prêmios`, JSON.stringify(ordem) === '["abertas","awards","seusPremios"]', ordem);
    const pl = await pilula(p, 'Premiações');
    await rec(p, `${w}px "Premiações" selecionada, inteira e à vista na fileira`, pl?.atual === 'page' && pl.inteira && !pl.corte, pl);
    const titulos = await p.locator('[data-secao="abertas"] a b').allInnerTexts();
    await rec(p, `${w}px Abertas agora: indicar, votação, festival`, JSON.stringify(titulos) === JSON.stringify(['Indicar ao VMA 2026', 'Votação do VMA', 'Inscrição: Festival de Verão']), titulos);
    const apoio = await p.locator('[data-secao="abertas"] a small').allInnerTexts();
    await rec(p, `${w}px apoios das Abertas agora`, JSON.stringify(apoio) === JSON.stringify(['Indicações até 30/11 · 2 indicações suas', 'Termina em 28/11 · 6 categorias', 'Inscrições abertas até 05/12']), apoio);
    const posters = await p.locator('[data-secao="awards"] a[href^="/awards/"]').allInnerTexts();
    await rec(p, `${w}px Awards: os 4 primeiros pôsteres, 2 colunas`, posters.length === 4 && /VMA/i.test(posters[0]) && await p.evaluate(() => getComputedStyle(document.querySelector('[data-secao="awards"] .grid')).gridTemplateColumns.split(' ').length === 2), posters);
    const t = await p.locator('[data-secao="awards"]').innerText();
    await rec(p, `${w}px Awards: "Ver todos" e a frase da vitrine`, /Ver todos/.test(t) && /A vitrine de hoje: vencedores e indicados de cada premiação, todos os anos\./.test(t), t.slice(0, 200));
    const sp = await p.locator('[data-secao="seusPremios"]').innerText();
    await rec(p, `${w}px Seus prêmios: "Registrar prêmios já ganhos" · Retroativo`, /Registrar prêmios já ganhos\s*Retroativo/.test(sp), sp);
    await rec(p, `${w}px sem rolagem lateral`, await semRolagemH(p));
    const pequenos = await p.evaluate(() => [...document.querySelectorAll('[data-premiacoes] a, [data-premiacoes] button')].map((e) => {
      const r = e.getBoundingClientRect();
      return { t: (e.textContent || '').trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) };
    }).filter((x) => x.w < 44 || x.h < 44));
    await rec(p, `${w}px todo alvo de toque ≥ 44×44`, pequenos.length === 0, pequenos);
    const cortes = await p.evaluate(() => [...document.querySelectorAll('[data-premiacoes] h3')].filter((h) => h.scrollWidth > h.clientWidth + 1).map((h) => h.textContent));
    await rec(p, `${w}px títulos de seção inteiros`, cortes.length === 0, cortes);
    await rec(p, `${w}px 0 erro de console`, errosApp(p).length === 0, p.erros);
    await fechar(p);
  }

  {
    // Medidas do protótipo (390): 26 px da pílula ao título "Abertas agora" (±1,5: o título do app tem 28 px de linha, o do protótipo 26), frase 12,5 px.
    const p = await novaPagina({ largura: 390 });
    await abrirPrem(p);
    const m = await p.evaluate(() => {
      const a = [...document.querySelectorAll('div[aria-label="Início"] a')].find((e) => e.textContent.trim() === 'Premiações').getBoundingClientRect();
      const h = document.querySelector('[data-secao="abertas"] h3').getBoundingClientRect();
      const f = [...document.querySelectorAll('[data-premiacoes] p')].find((e) => /vitrine de hoje/.test(e.textContent));
      const fonte = (sel) => [...new Set([...document.querySelectorAll(sel)].map((e) => { const c = getComputedStyle(e); return `${c.fontSize}/${c.fontWeight}/${c.lineHeight}`; }))];
      const pos = document.querySelector('[data-secao="awards"] a[href^="/awards/"]');
      const nome = pos?.querySelector('b'); const img = pos?.querySelector('span'); const sombra = img?.nextElementSibling;
      return {
        folga: Math.round((h.top - (a.bottom - 3.5)) * 2) / 2, frase: getComputedStyle(f).fontSize,
        abertasB: fonte('[data-secao="abertas"] a b'), abertasS: fonte('[data-secao="abertas"] a small'),
        seusB: fonte('[data-secao="seusPremios"] a b'), seusS: fonte('[data-secao="seusPremios"] a small'),
        poster: pos && { fundo: getComputedStyle(pos).backgroundColor, raio: getComputedStyle(pos).borderTopLeftRadius, opac: getComputedStyle(img).opacity, sombra: sombra && getComputedStyle(sombra).backgroundImage,
          nome: `${getComputedStyle(nome).fontSize}/${getComputedStyle(nome).fontWeight}/${getComputedStyle(nome).lineHeight}/${getComputedStyle(nome).letterSpacing}`, sombraTexto: getComputedStyle(nome).textShadow + '|' + getComputedStyle(nome).filter },
      };
    });
    await rec(p, '26 px da pílula ao "Abertas agora" (±1,5) e frase em 12,5 px', Math.abs(m.folga - 26) <= 1.5 && m.frase === '12.5px', m);
    // Valores computados do protótipo: .todo b 14px/700/20.3px, .todo small 11.6667px/400/16.9167px, .row b 14px/700/20.3px, .row small 12.5px/400/18.125px.
    await rec(p, 'linhas no tamanho do protótipo (.todo e .row)', JSON.stringify([m.abertasB, m.abertasS, m.seusB, m.seusS]) === JSON.stringify([['14px/700/20.3px'], ['11.6667px/400/16.9167px'], ['14px/700/20.3px'], ['12.5px/400/18.125px']]), [m.abertasB, m.abertasS, m.seusB, m.seusS]);
    // .awPoster: fundo #111, raio 24, .awImg a .85, .awShade 0deg #000 → .4 a 45% → .1, nome 14px/900/15.4px/-0.14px sem sombra.
    await rec(p, 'pôster igual ao .awPoster do protótipo', m.poster && m.poster.fundo === 'rgb(17, 17, 17)' && m.poster.raio === '24px' && m.poster.opac === '0.85'
      && /linear-gradient\(0deg, rgb\(0, 0, 0\), rgba\(0, 0, 0, 0\.4\) 45%, rgba\(0, 0, 0, 0\.1\)\)/.test(m.poster.sombra) && m.poster.nome === '14px/900/15.4px/-0.14px' && m.poster.sombraTexto === 'none|none', m.poster);
    await fechar(p);
  }

  {
    // Cada destino abre a tela certa e 1 voltar volta à aba.
    const p = await novaPagina({ largura: 390 });
    await abrirPrem(p);
    const DEST = [
      ['[data-secao="abertas"] a >> nth=0', 'Indicar ao VMA 2026', '/premiacoes/indicar'],
      ['[data-secao="abertas"] a >> nth=1', 'Votação do VMA', '/premiacoes/votacao'],
      ['[data-secao="abertas"] a >> nth=2', 'Inscrição: Festival de Verão', '/festivais/inscricao'],
      ['[data-secao="awards"] a:has-text("Ver todos")', 'Ver todos', '/awards'],
      ['[data-secao="awards"] a[href^="/awards/"] >> nth=0', 'pôster VMA', '/awards/VMA'],
      ['[data-secao="seusPremios"] a', 'Registrar prêmios já ganhos', '/premiacoes'],
    ];
    for (const [sel, nome, destino] of DEST) {
      const m = p.erros.length;
      await p.locator(sel).click({ timeout: 5000 }).catch(() => {});
      await p.waitForTimeout(900);
      const url = await loc(p);
      await rec(p, `"${nome}" → ${destino}`, url === destino, { url, erros: errosApp(p, m) });
      await rec(p, `"${nome}": 1 voltar volta à aba Premiações`, await voltarAPrem(p), await loc(p));
    }
    // /awards é tela empilhada desde a Task 13 (sem fileira): o "‹ Início" do cabeçalho volta à aba.
    await p.locator('[data-secao="awards"] a:has-text("Ver todos")').click();
    await p.waitForTimeout(900);
    await rec(p, '/awards: tela empilhada, sem a fileira do Início', (await pilula(p, 'Premiações')) === null && (await p.locator('header h1', { hasText: 'Awards' }).count()) === 1);
    await p.locator('header button').first().click({ timeout: 5000 }).catch(() => {});
    await p.waitForTimeout(900);
    await rec(p, '/awards: o "‹" volta à aba (uma entrada)', (await loc(p)) === PREM && (await p.locator('[data-premiacoes]').count()) === 1, await loc(p));
    // Pílulas: Para você ⇄ Premiações.
    await p.locator('div[aria-label="Início"] a', { hasText: 'Para você' }).click();
    await p.waitForTimeout(1200);
    await rec(p, 'pílula "Para você" leva ao /', (await loc(p)) === '/' && (await p.locator('[data-paravoce]').count()) === 1, await loc(p));
    await p.locator('div[aria-label="Início"] a', { hasText: 'Premiações' }).click();
    await p.waitForTimeout(1200);
    await rec(p, 'pílula "Premiações" leva a /?aba=premiacoes', (await loc(p)) === PREM && (await p.locator('[data-premiacoes]').count()) === 1, await loc(p));
    await fechar(p);
  }

  // /awards e /awards/$nome abertos direto: parte `awards` (Task 13).

  {
    // 320: aberta direto, a fileira rola até "Premiações".
    const p = await novaPagina({ largura: 320 });
    await abrirPrem(p);
    const pl = await pilula(p, 'Premiações');
    await rec(p, '320px aberta direto: fileira rolada até "Premiações" (inteira)', pl?.inteira && !pl.corte, pl);
    await fechar(p);
  }

  {
    // Meu Império › Premiações e festivais.
    const p = await novaPagina({ largura: 390 });
    await p.goto(BASE + '/perfil'); await p.waitForTimeout(2200);
    const g = await p.locator('section[aria-label="Premiações e festivais"]').innerText().catch(() => '');
    const ok = /^Abrir Premiações\s*Abertas agora, resultados e seus prêmios/.test(g.trim().replace(/^Premiações e festivais\s*/, ''))
      && /Votação\s*6 categorias/.test(g) && /Inscrição em festival\s*Festival de Verão/.test(g) && /Indicar ao VMA 2026/.test(g) && /Prêmios já ganhos \(retroativo\)/.test(g);
    await rec(p, 'Meu Império: Abrir Premiações (1ª), Votação "6 categorias", festival com o nome', ok, g);
    await p.locator('section[aria-label="Premiações e festivais"] a', { hasText: 'Abrir Premiações' }).click({ timeout: 5000 }).catch(() => {});
    await p.waitForTimeout(1200);
    await rec(p, '"Abrir Premiações" abre a aba', (await loc(p)) === PREM && (await p.locator('[data-premiacoes]').count()) === 1, await loc(p));
    await p.goBack(); await p.waitForTimeout(1200);
    await rec(p, '"Abrir Premiações": 1 voltar volta ao Meu Império', (await loc(p)) === '/perfil', await loc(p));
    await fechar(p);
  }

  {
    // Award sem foto (ou foto quebrada): o pôster do Beta desenha o degradê, como o protótipo.
    const p = await novaPagina({ largura: 390, dados: { '/api/awards': { success: true, data: [{ nome: 'Sem Foto', foto: '' }, { nome: 'Foto Quebrada', foto: '/nao-existe.png' }] } } });
    await abrirPrem(p);
    const r = await p.evaluate(() => [...document.querySelectorAll('[data-secao="awards"] a[href^="/awards/"] > span:first-child')].map((s) => /radial-gradient/.test(getComputedStyle(s).backgroundImage) && !(s.querySelector('img') && getComputedStyle(s.querySelector('img')).display !== 'none')));
    await rec(p, 'pôster sem foto ou com foto quebrada mostra o degradê', r.length === 2 && r.every(Boolean), r);
    await fechar(p);
  }

  {
    // Nada aberto: o cartão vazio.
    const vazio = { success: true, data: [] };
    const p = await novaPagina({ largura: 390, dados: { '/api/premiacoes/indicar/awards': vazio, '/api/premiacoes/votacao/awards': vazio, '/api/festivais/inscricao': { success: true, data: { status: 'encerrado', nome: 'Festival de Verão', deadlineLabel: '' } } } });
    await abrirPrem(p);
    const t = await p.locator('[data-secao="abertas"]').innerText().catch(() => '');
    await rec(p, 'nada aberto: cartão "Nenhuma premiação aberta agora…"', /Nenhuma premiação aberta agora\. Quando abrir indicação, votação ou inscrição em festival, aparece aqui\./.test(t), t);
    await fechar(p);
  }

  {
    // Erros: cada fonte em 500 não derruba as outras; sem nada a mostrar, "Tentar de novo".
    const CASOS = [
      [['/api/premiacoes/indicar/awards'], { linhas: 2 }],
      [['/api/premiacoes/votacao/awards'], { linhas: 2 }],
      [['/api/festivais/inscricao'], { linhas: 2 }],
      [['/api/premiacoes/indicar/awards', '/api/premiacoes/votacao/awards', '/api/festivais/inscricao'], { erro: 'abertas' }],
      [['/api/awards'], { erro: 'awards', linhas: 3 }],
    ];
    for (const [apis, esp] of CASOS) {
      const p = await novaPagina({ largura: 390, falhar: apis });
      await abrirPrem(p);
      const motivos = [];
      const ordem = await secoes(p);
      if (ordem.length !== 3) motivos.push(`seções ${ordem}`);
      if (esp.linhas !== undefined) { const n = await p.locator('[data-secao="abertas"] a').count(); if (n !== esp.linhas) motivos.push(`abertas ${n} linhas`); }
      if (esp.erro) {
        const e = await estadoDe(p, esp.erro);
        const tenta = await p.locator(`[data-secao="${esp.erro}"] button`, { hasText: /Tentar (de novo|novamente)/ }).count();
        if (e !== 'erro' || !tenta) motivos.push(`${esp.erro} sem estado de erro (${e})`);
      }
      const erros = errosApp(p); if (erros.length) motivos.push(...erros);
      await rec(p, `${apis.join(' + ')} em 500`, motivos.length === 0, motivos);
      if (esp.erro === 'abertas') {
        p.falhar.clear();
        await p.locator('[data-secao="abertas"] button', { hasText: /Tentar (de novo|novamente)/ }).click({ timeout: 5000 }).catch(() => {});
        await p.waitForTimeout(1500);
        await rec(p, '"Tentar de novo" relê as Abertas agora', (await p.locator('[data-secao="abertas"] a').count()) === 3, await estadoDe(p, 'abertas'));
      }
      await fechar(p);
    }
  }

  {
    // Carregando: esqueleto no formato enquanto as leituras demoram (com uma só lenta, as outras já mostram o que está aberto).
    const p = await novaPagina({ largura: 390, atrasar: { '/api/awards': 5000, '/api/premiacoes/indicar/awards': 5000, '/api/premiacoes/votacao/awards': 5000, '/api/festivais/inscricao': 5000 } });
    await abrirPrem(p, PREM, 1200);
    await rec(p, 'leituras lentas: Abertas agora e Awards no esqueleto', (await estadoDe(p, 'abertas')) === 'carregando' && (await estadoDe(p, 'awards')) === 'carregando', [await estadoDe(p, 'abertas'), await estadoDe(p, 'awards')]);
    await fechar(p);
  }

  {
    // Versão anterior: /?aba=premiacoes continua o Início de hoje; /awards "‹" vai ao /acervo.
    const { page: p } = await abrirPagina(b, { largura: 390, perfil: 'admin', beta: { modo: 'todos', versao: 'anterior' }, dados: DADOS_INICIO });
    await p.goto(BASE + PREM); await p.waitForTimeout(2000);
    const r = await p.evaluate(() => ({ prem: !!document.querySelector('[data-premiacoes]'), antigo: /Lançamentos Recentes/i.test(document.body.innerText) }));
    await rec(p, 'versão anterior: /?aba=premiacoes mostra o Início de hoje', !r.prem && r.antigo, r);
    await p.goto(BASE + '/'); await p.waitForTimeout(800);
    await p.goto(BASE + '/awards'); await p.waitForTimeout(1500);
    await p.locator('button:has(svg.lucide-chevron-left)').first().click({ timeout: 5000 }).catch(() => {});
    await p.waitForTimeout(1200);
    await rec(p, 'versão anterior: /awards "‹" continua indo ao /acervo', (await loc(p)) === '/acervo', await loc(p));
    await fechar(p);
  }
}

// =================================================================== Boas-vindas
if (quer('boasvindas')) {
  secao = 'Boas-vindas';
  const NOVO = { modo: 'todos', versao: 'beta', boasVindasVistas: false };
  const DIALOGO = '[role=dialog][aria-label="Bem-vindo ao Beta test"]';
  const VOLTAR = '[role=dialog][aria-label="Voltar para a versão anterior?"]';
  const VMA = { '/api/premiacoes/indicar/popup-status': { success: true, data: { shouldShow: true, award: { id: 'a1', premiacao: 'VMA 2026', capaUrl: '', encerramento: '05/12/2026' } } } };
  async function pagina({ largura = 390, beta = NOVO, dados = {} } = {}) {
    const { page } = await abrirPagina(b, { largura, perfil: 'admin', beta, dados: { ...DADOS_INICIO, ...dados } });
    page.boasVindasPosts = 0;
    return page;
  }
  const aberto = (p, sel = DIALOGO) => p.locator(sel).count().then((n) => n === 1);
  const vma = (p) => p.getByText('Indicar já').count().then((n) => n > 0);
  /** Estado do Beta guardado no aparelho (antes de qualquer script do app). */
  const guardarNoAparelho = (p, e) => p.context().addInitScript((e) => { try { localStorage.setItem('empireBetaEstado:admin-teste', JSON.stringify(e)); } catch {} }, e);
  async function abrir(p) { await p.goto(BASE + '/'); await p.waitForSelector(DIALOGO, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(700); }
  const esperarFechar = (p, sel = DIALOGO) => p.waitForSelector(sel, { state: 'detached', timeout: 5000 }).then(() => true).catch(() => false);
  const botao = (p, t) => p.locator(`${DIALOGO} button`, { hasText: t });

  for (const w of [390, 768, 1300]) {
    const p = await pagina({ largura: w });
    await abrir(p);
    await rec(p, `${w}px abre sozinho no /`, await aberto(p));
    const t = await p.locator(DIALOGO).innerText().catch(() => '');
    const plano = t.replace(/\s+/g, ' ');
    const textos = [
      'BETA', 'Bem-vindo ao Beta test',
      'Esta é a versão nova do Empire Hub. Nada saiu do app: seus artistas, lançamentos e comentários estão aqui. Veja onde ficou cada coisa:',
      'Empire TV, Turnês e Premiações', 'Início › abas no topo', 'Acervo (agora Imprensa)', 'Social › Imprensa',
      'Gestão e Pre-save', 'botão ＋ Criar', 'Perfil, Ponto, Market, Premiações', 'sua foto, no topo', 'Fórum', 'aba própria na barra de baixo', 'Playlists ao vivo', 'Charts › Ao vivo',
      'Se algo der errado, toque em BETA no topo para reportar ou voltar para a versão anterior.',
      'Ver o tutorial', 'Começar no Beta', 'Prefiro a versão anterior',
    ];
    const faltam = textos.filter((x) => !plano.includes(x));
    await rec(p, `${w}px textos do protótipo (com "Playlists ao vivo › Charts › Ao vivo", que entrou na fase 2)`, faltam.length === 0 && /Playlists ao vivo/.test(plano), { faltam, plano });
    const m = await p.evaluate((sel) => {
      const d = document.querySelector(sel).getBoundingClientRect();
      const lateral = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--casca-folha-esquerda')) || 0;
      const linhas = document.querySelectorAll(`${sel} ul li`).length;
      const pequenos = [...document.querySelectorAll(`${sel} button`)].map((e) => { const r = e.getBoundingClientRect(); return { t: (e.getAttribute('aria-label') || e.textContent).trim(), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((x) => x.w < 44 || x.h < 44);
      const cortados = [...document.querySelectorAll(`${sel} button span, ${sel} li b, ${sel} li small`)].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent);
      return { largura: Math.round(d.width), centro: Math.round(d.left + d.width / 2), alvo: Math.round(lateral + (innerWidth - lateral) / 2), baixo: Math.round(innerHeight - d.bottom), linhas, pequenos, cortados };
    }, DIALOGO);
    await rec(p, `${w}px folha presa embaixo${w >= 700 ? ', centralizada sobre o conteúdo, até 560 px' : ''}`, m.baixo === 0 && (w < 700 ? m.largura === w : m.largura <= 560 && Math.abs(m.centro - m.alvo) <= 1), m);
    await rec(p, `${w}px 6 linhas de "onde ficou" (5 da 1c + Playlists ao vivo da fase 2), toques ≥ 44, nada cortado`, m.linhas === 6 && !m.pequenos.length && !m.cortados.length, m);
    await rec(p, `${w}px sem rolagem lateral`, await semRolagemH(p));
    await rec(p, `${w}px 0 erro de console`, errosApp(p).length === 0, p.erros);
    await fechar(p);
  }

  {
    // Começar: fecha, POST uma vez, recarregar não reabre.
    const p = await pagina();
    await abrir(p);
    const n0 = await p.evaluate(() => history.length);
    await botao(p, 'Começar no Beta').click();
    const fechou = await esperarFechar(p);
    await p.waitForTimeout(600);
    const n1 = await p.evaluate(() => history.length);
    await rec(p, '"Começar no Beta" fecha e fica no /', fechou && (await loc(p)) === '/', { fechou, url: await loc(p) });
    await rec(p, '"Começar no Beta": POST /api/beta/boas-vindas uma vez', p.boasVindasPosts === 1, p.boasVindasPosts);
    await p.reload(); await p.waitForTimeout(2500);
    await rec(p, 'recarregar não reabre (e não manda outro POST)', !(await aberto(p)) && p.boasVindasPosts === 1, { aberto: await aberto(p), posts: p.boasVindasPosts, n0, n1 });
    await fechar(p);
  }

  {
    // Mesmo com o servidor ainda dizendo "não viu" (POST falhou), nesta sessão não reabre.
    const p = await pagina();
    await p.route((u) => u.pathname === '/api/beta/boas-vindas', (r) => { p.boasVindasPosts++; return r.fulfill({ status: 500, contentType: 'application/json', body: '{"ok":false,"erro":"falha"}' }); });
    await abrir(p);
    await botao(p, 'Começar no Beta').click();
    await esperarFechar(p);
    // Força o app a reler o estado (sem recarregar a página).
    await p.evaluate(() => window.dispatchEvent(new Event('focus')));
    await p.waitForTimeout(1500);
    await rec(p, 'POST falhou: o popup não reabre nesta sessão', !(await aberto(p)) && p.boasVindasPosts === 1, p.boasVindasPosts);
    await fechar(p);
  }

  {
    // Ver o tutorial: marca, vai ao /tutorial; 1 voltar volta ao / sem o popup.
    const p = await pagina();
    await abrir(p);
    await botao(p, 'Ver o tutorial').click();
    await p.waitForTimeout(1500);
    await rec(p, '"Ver o tutorial" abre /tutorial e marca uma vez', (await loc(p)) === '/tutorial' && p.boasVindasPosts === 1 && !(await aberto(p)), { url: await loc(p), posts: p.boasVindasPosts });
    await p.goBack(); await p.waitForTimeout(1200);
    await rec(p, '"Ver o tutorial": 1 voltar volta ao / sem o popup', (await loc(p)) === '/' && !(await aberto(p)), await loc(p));
    await fechar(p);
  }

  {
    // Prefiro a versão anterior: marca e troca, no mesmo toque, para a folha de voltar; voltar fecha só ela.
    const p = await pagina();
    await abrir(p);
    const n0 = await p.evaluate(() => history.length);
    await botao(p, 'Prefiro a versão anterior').click();
    await p.waitForSelector(VOLTAR, { timeout: 5000 }).catch(() => {});
    await p.waitForTimeout(700);
    const n1 = await p.evaluate(() => history.length);
    await rec(p, '"Prefiro a versão anterior" marca e abre "Voltar para a versão anterior?"', (await aberto(p, VOLTAR)) && !(await aberto(p)) && p.boasVindasPosts === 1 && n1 === n0, { posts: p.boasVindasPosts, n0, n1 });
    await p.goBack(); await p.waitForTimeout(900);
    await rec(p, '"Prefiro…": voltar fecha só a folha de voltar, fica no / no Beta', !(await aberto(p, VOLTAR)) && !(await aberto(p)) && (await loc(p)) === '/' && p.estado.versao === 'beta', { url: await loc(p), versao: p.estado.versao });
    await fechar(p);
  }

  for (const [nome, acao] of [
    ['voltar do navegador', (p) => p.goBack()],
    ['✕', (p) => p.locator(`${DIALOGO} button[aria-label="Fechar"]`).click()],
    ['Esc', (p) => p.keyboard.press('Escape')],
    ['tocar fora', (p) => p.mouse.click(10, 10)],
  ]) {
    const p = await pagina();
    await abrir(p);
    const antes = await loc(p);
    await acao(p);
    const fechou = await esperarFechar(p);
    await p.waitForTimeout(700);
    await rec(p, `${nome}: fecha só o popup e marca uma vez`, fechou && (await loc(p)) === antes && p.boasVindasPosts === 1, { fechou, antes, url: await loc(p), posts: p.boasVindasPosts });
    await fechar(p);
  }

  {
    // "Vendo como" (admin simulando um jogador que nunca viu): o popup abre para o admin
    // conferir, mas fechar não marca o jogador (sem POST, nada no estado guardado dele);
    // nesta aba ele não reabre ao trocar de tela nem ao recarregar.
    const { page: p } = await abrirPagina(b, { largura: 390, perfil: 'jogador', impersonar: true, beta: NOVO, dados: DADOS_INICIO });
    p.boasVindasPosts = 0;
    await abrir(p);
    const abriu = await aberto(p);
    const faixa = await p.getByText('Vendo como').count();
    await botao(p, 'Começar no Beta').click();
    const fechou = await esperarFechar(p);
    await p.waitForTimeout(800);
    await irNoApp(p, '/perfil', 1500); await irNoApp(p, '/', 1500);
    const reabriuNavegando = await aberto(p);
    await p.reload(); await p.waitForTimeout(2500);
    const reabriuRecarregando = await aberto(p);
    const guardado = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('empireBetaEstado:jogador-teste'))?.boasVindasVistas ?? null; } catch { return 'erro'; } });
    await rec(p, 'Vendo como: abre para o admin; fechar não manda POST nem marca o jogador no aparelho; não reabre navegando nem recarregando',
      abriu && faixa > 0 && fechou && p.boasVindasPosts === 0 && guardado !== true && !reabriuNavegando && !reabriuRecarregando && errosApp(p).length === 0,
      { abriu, faixa, fechou, posts: p.boasVindasPosts, guardado, reabriuNavegando, reabriuRecarregando, erros: errosApp(p) });
    await fechar(p);
  }

  {
    // Modo obrigatório: sem "Prefiro a versão anterior".
    const p = await pagina({ beta: { modo: 'obrigatorio', versao: 'beta', boasVindasVistas: false } });
    await abrir(p);
    await rec(p, 'modo obrigatório: abre sem "Prefiro a versão anterior"', (await aberto(p)) && (await botao(p, 'Prefiro a versão anterior').count()) === 0);
    await fechar(p);
  }

  {
    // Popup diário do VMA: espera o de boas-vindas fechar (nunca os dois juntos).
    const p = await pagina({ dados: VMA });
    await abrir(p);
    await p.waitForTimeout(1200);
    await rec(p, 'VMA: não aparece com as boas-vindas abertas', (await aberto(p)) && !(await vma(p)));
    await p.goBack();
    await esperarFechar(p);
    await p.waitForTimeout(900);
    await rec(p, 'VMA: voltar fecha só as boas-vindas; o VMA aparece depois', !(await aberto(p)) && (await vma(p)) && (await loc(p)) === '/', await loc(p));
    await fechar(p);
  }

  {
    // VMA respondendo antes do estado do Beta, com o aparelho dizendo que vê o Beta
    // (o dia em que o Beta é ligado): segura até o servidor responder e as boas-vindas abrirem.
    const p = await pagina({ dados: VMA });
    await guardarNoAparelho(p, { modo: 'todos', podeVer: true, podeVoltar: true, versao: 'anterior', boasVindasVistas: true });
    await p.route((u) => u.pathname === '/api/beta/estado', async (r) => { await new Promise((res) => setTimeout(res, 1000)); await r.fallback(); });
    await p.goto(BASE + '/'); await p.waitForTimeout(700);
    const cedo = await vma(p);
    await p.waitForSelector(DIALOGO, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(500);
    await rec(p, 'estado do Beta lento (aparelho já vê o Beta): o VMA espera, não aparece antes nem junto', !cedo && (await aberto(p)) && !(await vma(p)), { cedo });
    await fechar(p);
  }

  for (const [nome, guardado, ms] of [
    ['nunca viu o Beta: VMA sem esperar', null, 2000],
    ['aparelho diz que vê o Beta: VMA depois do teto de 1,5 s', { modo: 'todos', podeVer: true, podeVoltar: true, versao: 'anterior', boasVindasVistas: true }, 4000],
  ]) {
    // /api/beta/estado que nunca responde: a versão anterior mostra o VMA mesmo assim.
    const p = await pagina({ beta: { modo: 'todos', versao: 'anterior', boasVindasVistas: true }, dados: VMA });
    if (guardado) await guardarNoAparelho(p, guardado);
    await p.route((u) => u.pathname === '/api/beta/estado', () => {});
    await p.goto(BASE + '/');
    const apareceu = await p.getByText('Indicar já').first().waitFor({ timeout: ms }).then(() => true).catch(() => false);
    await rec(p, `estado do Beta travado, ${nome}`, apareceu && !(await aberto(p)));
    await fechar(p);
  }

  {
    // Versão anterior: nenhum popup de boas-vindas; o VMA aparece como hoje.
    const p = await pagina({ beta: { modo: 'todos', versao: 'anterior', boasVindasVistas: false }, dados: VMA });
    await p.goto(BASE + '/'); await p.waitForTimeout(2500);
    await rec(p, 'versão anterior: sem boas-vindas, VMA como hoje, sem POST', !(await aberto(p)) && (await vma(p)) && p.boasVindasPosts === 0);
    await fechar(p);
  }

  {
    // Revisão ("Ver de novo o que mudou"): o evento reabre, sem "Prefiro…" e sem POST.
    const p = await pagina({ beta: { modo: 'todos', versao: 'beta', boasVindasVistas: true } });
    await p.goto(BASE + '/'); await p.waitForTimeout(2200);
    await rec(p, 'já visto: não abre sozinho', !(await aberto(p)));
    await p.evaluate(() => window.dispatchEvent(new Event('empire:abrir-boas-vindas')));
    await p.waitForSelector(DIALOGO, { timeout: 5000 }).catch(() => {});
    await p.waitForTimeout(500);
    await rec(p, 'evento de revisão reabre sem "Prefiro…"', (await aberto(p)) && (await botao(p, 'Prefiro a versão anterior').count()) === 0);
    await botao(p, 'Começar no Beta').click();
    await esperarFechar(p);
    await p.waitForTimeout(600);
    await rec(p, 'revisão: fechar não manda POST', !(await aberto(p)) && p.boasVindasPosts === 0, p.boasVindasPosts);
    await fechar(p);
  }
}

if (quer('tutorial')) {
  secao = 'Tutorial';
  const TUT = '[data-tutorial-beta]';
  const temas = (p) => p.locator(`${TUT} details`);
  async function abrirTutorial(p) { await p.goto(BASE + '/tutorial'); await p.waitForSelector(`${TUT} details`, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(900); }
  const dialogo = (p, nome) => p.locator(`[role=dialog][aria-label="${nome}"]`).count().then((n) => n === 1);
  /** Abre o tema i (se fechado) e devolve o botão "Abrir … ›" dele. */
  async function botaoDoTema(p, i) {
    const d = temas(p).nth(i);
    if (!(await d.evaluate((e) => e.open))) { await d.locator('summary').click(); await p.waitForTimeout(500); }
    return d.locator('button', { hasText: 'Abrir' });
  }
  const ROTAS_ATALHO = ['/', '/perfil', '/perfil', '/artistas?filter=mine', null, '/empire-play/gestao?acao=editar', '/empire-play', '/empire-play/forum', '/charts', '/social', '/?aba=premiacoes', '/perfil', null];

  for (const w of [320, 390, 768, 1300]) {
    const p = await novaPagina({ largura: w });
    await abrirTutorial(p);
    const m = await p.evaluate((TUT) => {
      const h1 = document.querySelector('header h1')?.textContent?.trim();
      const det = [...document.querySelectorAll(`${TUT} details`)];
      const alvo = (e) => { const r = e.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; };
      const pequenos = [...document.querySelectorAll(`${TUT} button, ${TUT} summary`)].filter((e) => e.getBoundingClientRect().height > 0 && !alvo(e) && !(e.matches('[aria-pressed]') && e.getBoundingClientRect().height >= 34)).map((e) => e.textContent.trim().slice(0, 40));
      const cortados = [...document.querySelectorAll(`${TUT} button span`)].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent);
      const barra = [...document.querySelectorAll('nav')].some((n) => { const r = n.getBoundingClientRect(); return r.height > 0 && r.bottom >= innerHeight - 2 && r.width >= innerWidth * 0.9; });
      return { h1, n: det.length, abertos: det.filter((d) => d.open).map((d) => d.querySelector('summary').textContent), pequenos, cortados, barra,
        link: document.querySelector(`${TUT} button`)?.textContent?.trim(), sub: document.querySelector(`${TUT} p`)?.textContent?.trim() };
    }, TUT);
    await rec(p, `${w}px tela empilhada "Como usar", 13 temas, só o 1º aberto`, m.h1?.includes('Como usar') && m.n === 13 && m.abertos.length === 1 && m.abertos[0].startsWith('1. Primeiros passos'), m);
    await rec(p, `${w}px "Ver de novo o que mudou" no topo e subtítulo do Beta`, m.link === 'Ver de novo o que mudou' && m.sub === 'Como usar a versão nova. Toque num tema para abrir.', m);
    if (w < 700) await rec(p, `${w}px celular: sem a barra de baixo (tela empilhada)`, !m.barra, m);
    await rec(p, `${w}px toques ≥ 44 px (escolha de versão: 34 visíveis + área de 44), nada cortado`, !m.pequenos.length && !m.cortados.length, m);
    await rec(p, `${w}px sem rolagem lateral`, await semRolagemH(p));
    await rec(p, `${w}px 0 erro de console`, errosApp(p).length === 0, p.erros);
    await fechar(p);
  }

  {
    // Fonte do sistema a 130 %: nada passa da largura.
    const { page: p } = await abrirPagina(b, { largura: 390, perfil: 'admin', beta: BETA, dados: DADOS_INICIO, fonte130: true });
    await abrirTutorial(p);
    await rec(p, '390px com texto a 130 %: sem rolagem lateral', await semRolagemH(p));
    await fechar(p);
  }

  {
    // Imagens: as 20 capturas existem e abrem (nenhuma quebrada), na versão nova e na anterior.
    const p = await novaPagina();
    await abrirTutorial(p);
    const quebradas = await p.evaluate(async () => {
      const nomes = ['beta/inicio', 'beta/imperio', 'beta/artista', 'beta/criar', 'beta/editar', 'beta/catalogo', 'beta/lanc-album', 'beta/charts', 'beta/social', 'beta/premiacoes', 'beta/beta',
        'anterior/org', 'anterior/perfil', 'anterior/artistas', 'anterior/gestao', 'anterior/forum'];
      const r = await Promise.all(nomes.map((n) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i.naturalWidth === 480 ? null : n + ' largura ' + i.naturalWidth); i.onerror = () => ok(n); i.src = `/tutorial/${n}.webp`; })));
      return r.filter(Boolean);
    });
    await rec(p, '16 capturas (20 temas) carregam, 480 px de largura', quebradas.length === 0, quebradas);
    const img = await p.evaluate((TUT) => { const i = document.querySelector(`${TUT} details[open] img`); return i && { alt: i.alt, lazy: i.loading, ok: i.complete && i.naturalWidth > 0, w: Math.round(i.getBoundingClientRect().width) }; }, TUT);
    await rec(p, 'captura do 1º tema: alt "Captura: …", lazy, 62 % até 240 px', img?.alt === 'Captura: 1. Primeiros passos' && img.lazy === 'lazy' && img.ok && img.w <= 240, img);
    // Abrir e fechar um tema: anima a altura e o <details> fecha no fim.
    await temas(p).nth(0).locator('summary').click();
    await p.waitForTimeout(150);
    const meio = await temas(p).nth(0).evaluate((d) => d.open);
    await p.waitForTimeout(900);
    const fim = await temas(p).nth(0).evaluate((d) => d.open);
    await temas(p).nth(6).locator('summary').click();
    await p.waitForTimeout(900);
    const sete = await temas(p).nth(6).evaluate((d) => ({ open: d.open, h: d.querySelector('[data-corpo-tutorial]').getBoundingClientRect().height }));
    await rec(p, 'tocar no tema fecha (com animação) e outro abre', meio === true && fim === false && sete.open && sete.h > 100, { meio, fim, sete });
    await fechar(p);
  }

  for (let i = 0; i < 13; i++) {
    const p = await novaPagina();
    await abrirTutorial(p);
    const botao = await botaoDoTema(p, i);
    const rotulo = (await botao.textContent().catch(() => '')).trim();
    await botao.click();
    await p.waitForTimeout(1300);
    const destino = ROTAS_ATALHO[i];
    if (destino) {
      // O Fórum completa a URL com a aba (?tab=musicas): basta o caminho.
      const chegou = await loc(p);
      await rec(p, `tema ${i + 1}: "${rotulo}" leva a ${destino}`, destino === '/empire-play/forum' ? chegou.startsWith(destino) : chegou === semAcao(destino), chegou);
      if (i === 5) {
        // O editor de Meus lançamentos é uma camada própria por cima da Gestão (manual, "Criar"; 2 voltar aceitos na revisão): o 1º voltar fecha só ele.
        await p.goBack(); await p.waitForTimeout(1000);
        await rec(p, `tema ${i + 1}: 1º voltar fecha só o editor (camada), na Gestão`, (await loc(p)).startsWith('/empire-play/gestao'), await loc(p));
      }
      await p.goBack(); await p.waitForTimeout(1200);
      await rec(p, `tema ${i + 1}: ${i === 5 ? 'o voltar seguinte' : '1 voltar'} volta ao tutorial`, (await loc(p)) === '/tutorial' && (await temas(p).count()) === 13, await loc(p));
    } else {
      const nome = i === 4 ? 'Criar' : 'Você está no Beta test';
      await rec(p, `tema ${i + 1}: "${rotulo}" abre a folha "${nome}" por cima do tutorial`, (await dialogo(p, nome)) && (await loc(p)) === '/tutorial', await loc(p));
      await p.goBack(); await p.waitForTimeout(900);
      await rec(p, `tema ${i + 1}: voltar fecha só a folha`, !(await dialogo(p, nome)) && (await loc(p)) === '/tutorial', await loc(p));
    }
    await rec(p, `tema ${i + 1}: 0 erro de console`, errosApp(p).length === 0, p.erros);
    await fechar(p);
  }

  const abertosDe = (p) => p.evaluate((TUT) => [...document.querySelectorAll(`${TUT} details`)].map((d, i) => (d.open ? i + 1 : 0)).filter(Boolean), TUT);
  const rolagem = (p) => p.evaluate(() => document.getElementById('app-scroll')?.scrollTop ?? 0);
  {
    // Voltar de um "Abrir …" reabre o tutorial como estava (temas abertos e rolagem).
    const p = await novaPagina();
    await abrirTutorial(p);
    const botao = await botaoDoTema(p, 8);
    await botao.scrollIntoViewIfNeeded();
    await p.waitForTimeout(500);
    const antes = { abertos: await abertosDe(p), rolagem: await rolagem(p) };
    await botao.click(); await p.waitForTimeout(1300);
    const foi = await loc(p);
    await p.goBack(); await p.waitForTimeout(1500);
    const depois = { url: await loc(p), abertos: await abertosDe(p), rolagem: await rolagem(p) };
    await rec(p, 'tema 9 › "Abrir os Charts" › voltar: tema 9 aberto, tema 1 como estava (aberto), mesma rolagem', foi === '/charts' && depois.url === '/tutorial' && JSON.stringify(depois.abertos) === JSON.stringify([1, 9]) && JSON.stringify(antes.abertos) === JSON.stringify([1, 9]) && Math.abs(depois.rolagem - antes.rolagem) <= 4 && antes.rolagem > 100, { antes, depois });
    // Fechar o tema 1, abrir o 9 e ir e voltar: o 1 continua fechado.
    await temas(p).nth(0).locator('summary').click(); await p.waitForTimeout(900);
    const b2 = temas(p).nth(8).locator('button', { hasText: 'Abrir' });
    await b2.scrollIntoViewIfNeeded(); await b2.click(); await p.waitForTimeout(1300);
    await p.goBack(); await p.waitForTimeout(1500);
    await rec(p, 'tema 1 fechado antes de sair: volta fechado (só o 9 aberto)', JSON.stringify(await abertosDe(p)) === JSON.stringify([9]), await abertosDe(p));
    await fechar(p);
  }

  {
    // Versão anterior escolhida e um tema aberto: sair pela barra lateral e voltar mantém os dois.
    const p = await novaPagina({ largura: 1300 });
    await abrirTutorial(p);
    await p.locator(`${TUT} button[aria-pressed]`, { hasText: 'Versão anterior' }).click(); await p.waitForTimeout(500);
    await temas(p).nth(2).locator('summary').click(); await p.waitForTimeout(900);
    await p.locator('aside a', { hasText: 'Charts' }).first().click(); await p.waitForTimeout(1300);
    const foi = await loc(p);
    await p.goBack(); await p.waitForTimeout(1500);
    const m = { url: await loc(p), pressionado: await p.locator(`${TUT} button[aria-pressed="true"]`).textContent().catch(() => ''), n: await temas(p).count(), abertos: await abertosDe(p) };
    await rec(p, '1300px Versão anterior + tema 3 › Charts pela lateral › voltar: mesma versão e temas', foi === '/charts' && m.url === '/tutorial' && m.pressionado.trim() === 'Versão anterior' && m.n === 7 && JSON.stringify(m.abertos) === JSON.stringify([1, 3]), { foi, ...m });
    // Entrar de novo por outro caminho (entrada nova): começa do jeito padrão.
    await p.goto(BASE + '/perfil'); await p.waitForTimeout(2000);
    await p.locator('a', { hasText: 'Como usar (tutorial)' }).first().click(); await p.waitForTimeout(1500);
    await rec(p, 'entrada nova no tutorial: Beta test e só o tema 1 aberto', (await temas(p).count()) === 13 && JSON.stringify(await abertosDe(p)) === JSON.stringify([1]), await abertosDe(p));
    await fechar(p);
  }

  for (const w of [768, 1300]) {
    // Tela empilhada: o trilho/barra lateral marca o Início (protótipo); tocar nele vai ao Início.
    const p = await novaPagina({ largura: w });
    await abrirTutorial(p);
    const marcada = await p.evaluate(() => [...document.querySelectorAll('[aria-current="page"]')].map((e) => e.textContent.trim()));
    await rec(p, `${w}px /tutorial: a navegação marca "Início"`, marcada.length === 1 && marcada[0].includes('Início'), marcada);
    await p.locator('[aria-current="page"]').first().click(); await p.waitForTimeout(1300);
    await rec(p, `${w}px tocar no Início marcado sai do tutorial para o /`, (await loc(p)) === '/', await loc(p));
    await fechar(p);
  }

  {
    // "Como usar" na folha do selo aberta do próprio tutorial: só fecha (sem /tutorial repetido).
    const p = await novaPagina();
    await abrirInicio(p, 1200);
    await p.click('button[aria-label="Beta test: abrir opções"]'); await p.waitForTimeout(600);
    await p.locator('[role=dialog] button', { hasText: 'Como usar' }).click(); await p.waitForTimeout(1500);
    const b13 = await botaoDoTema(p, 12);
    await b13.click(); await p.waitForTimeout(800);
    await p.locator('[role=dialog][aria-label="Você está no Beta test"] button', { hasText: 'Como usar' }).click(); await p.waitForTimeout(1200);
    const fechou = !(await dialogo(p, 'Você está no Beta test')) && (await loc(p)) === '/tutorial';
    await p.goBack(); await p.waitForTimeout(1200);
    await rec(p, 'folha do selo no tutorial › "Como usar": fecha, e 1 voltar já sai para o Início', fechou && (await loc(p)) === '/', { fechou, url: await loc(p) });
    await fechar(p);
  }

  {
    // Alternância: Versão anterior mostra os 7 temas, sem botões "Abrir".
    const p = await novaPagina();
    await abrirTutorial(p);
    await p.locator(`${TUT} button[aria-pressed]`, { hasText: 'Versão anterior' }).click();
    await p.waitForTimeout(600);
    const m = await p.evaluate((TUT) => ({
      n: document.querySelectorAll(`${TUT} details`).length,
      abrir: [...document.querySelectorAll(`${TUT} button`)].filter((b) => /Abrir/.test(b.textContent)).length,
      sub: [...document.querySelectorAll(`${TUT} p`)].map((e) => e.textContent.trim()).find((t) => t.startsWith('Como usar')),
      pressionado: document.querySelector(`${TUT} button[aria-pressed="true"]`)?.textContent.trim(),
      img: document.querySelector(`${TUT} details[open] img`)?.getAttribute('src'),
    }), TUT);
    await rec(p, 'Versão anterior: 7 temas, sem "Abrir …", subtítulo e captura da anterior', m.n === 7 && m.abrir === 0 && m.sub === 'Como usar a versão anterior (o app de hoje).' && m.pressionado === 'Versão anterior' && m.img === '/tutorial/anterior/org.webp', m);
    await p.locator(`${TUT} button[aria-pressed]`, { hasText: 'Beta test' }).click();
    await p.waitForTimeout(600);
    await rec(p, 'volta para Beta test: 13 temas', (await temas(p).count()) === 13);
    await fechar(p);
  }

  {
    // "Ver de novo o que mudou": popup de boas-vindas em revisão, sem POST; voltar fecha só ele.
    const p = await novaPagina();
    p.boasVindasPosts = 0;
    await abrirTutorial(p);
    await p.locator(`${TUT} button`, { hasText: 'Ver de novo o que mudou' }).click();
    await p.waitForTimeout(900);
    const aberto = await dialogo(p, 'Bem-vindo ao Beta test');
    const prefiro = await p.locator('[role=dialog] button', { hasText: 'Prefiro a versão anterior' }).count();
    await rec(p, '"Ver de novo o que mudou" abre as boas-vindas em revisão (sem "Prefiro…")', aberto && prefiro === 0);
    await p.goBack(); await p.waitForTimeout(900);
    await rec(p, 'revisão: voltar fecha só o popup, fica no tutorial, sem POST', !(await dialogo(p, 'Bem-vindo ao Beta test')) && (await loc(p)) === '/tutorial' && p.boasVindasPosts === 0, { url: await loc(p), posts: p.boasVindasPosts });
    await fechar(p);
  }

  {
    // Entradas: selo BETA › Como usar e Meu Império › Como usar (tutorial).
    const p = await novaPagina();
    await abrirInicio(p, 1200);
    await p.click('button[aria-label="Beta test: abrir opções"]');
    await p.waitForTimeout(600);
    await p.locator('[role=dialog] button', { hasText: 'Como usar' }).click();
    await p.waitForTimeout(1500);
    await rec(p, 'selo BETA › "Como usar" chega ao tutorial do Beta', (await loc(p)) === '/tutorial' && (await temas(p).count()) === 13, await loc(p));
    await p.goBack(); await p.waitForTimeout(1000);
    await rec(p, 'selo BETA › "Como usar": 1 voltar volta ao Início', (await loc(p)) === '/', await loc(p));
    await p.goto(BASE + '/perfil'); await p.waitForTimeout(2200);
    await p.locator('a', { hasText: 'Como usar (tutorial)' }).first().click();
    await p.waitForTimeout(1500);
    await rec(p, 'Meu Império › "Como usar (tutorial)" chega ao tutorial do Beta', (await loc(p)) === '/tutorial' && (await temas(p).count()) === 13, await loc(p));
    // Sem saber a tela de antes o rótulo é só "Voltar" (nunca "Voltar para Voltar").
    const rotulo = await p.locator('header button[aria-label^="Voltar"]').first().getAttribute('aria-label').catch(() => '');
    await rec(p, 'cabeçalho "‹" aponta para a tela de antes', rotulo === 'Voltar' || (/^Voltar para /.test(rotulo ?? '') && rotulo !== 'Voltar para Voltar'), rotulo);
    await fechar(p);
  }

  {
    // Versão anterior: /tutorial é a página de hoje.
    const { page: p } = await abrirPagina(b, { largura: 390, perfil: 'admin', beta: { modo: 'todos', versao: 'anterior' }, dados: DADOS_INICIO });
    await p.goto(BASE + '/tutorial'); await p.waitForTimeout(2200);
    const m = await p.evaluate(() => ({ novo: !!document.querySelector('[data-tutorial-beta]'), h1: [...document.querySelectorAll('h1')].map((h) => h.textContent.trim()) }));
    await rec(p, 'versão anterior: /tutorial continua a página de hoje', !m.novo && m.h1.includes('Tutorial'), m);
    await fechar(p);
  }
}

// =================================================================== Player (mini, barra, Tocando agora, ⋯)
if (quer('player')) {
  secao = 'Player';
  /** Página no Beta com as faixas do player e a 1ª tocando. */
  async function comFaixa(largura, { reduzir = false, altura = 800 } = {}) {
    const { page } = await abrirPagina(b, { largura, altura, perfil: 'admin', beta: BETA, dados: { ...DADOS_INICIO, ...DADOS_PLAYER }, reduzir });
    page.posts = [];
    page.on('request', (r) => { if (r.method() === 'POST') page.posts.push(new URL(r.url()).pathname); });
    await tocarFaixa(page, BASE);
    await page.waitForTimeout(900);
    return page;
  }
  const caixa = (p, sel) => p.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), base: Math.round(innerHeight - r.bottom), dir: Math.round(innerWidth - r.right), bottom: Math.round(r.bottom) }; }, sel);
  const MINI = '[data-player-beta]';
  const CAMADA = '[role=dialog][aria-label="Tocando agora"]';
  const audio = (p) => p.evaluate(() => { const a = [...document.querySelectorAll('audio')].find((x) => x.src.includes('teste-audio')); return a ? { paused: a.paused, mesmo: a.__marca === 'mesmo', t: a.currentTime } : null; });
  const marcarAudio = (p) => p.evaluate(() => document.querySelectorAll('audio').forEach((a) => { a.__marca = 'mesmo'; }));
  const abrirTocando = async (p) => { await p.click(MINI, { position: { x: 120, y: 20 } }); await p.waitForSelector(CAMADA); await p.waitForTimeout(600); };
  const abrirMenu = async (p, dentro = false) => {
    await p.locator(`${dentro ? CAMADA : MINI} button[aria-label="Opções da faixa"]`).click();
    await p.waitForSelector('[role=dialog][aria-label="Vidro Quebrado"]'); await p.waitForTimeout(450);
  };
  const itensMenu = (p) => p.locator('[role=dialog][aria-label="Vidro Quebrado"] button').evaluateAll((bs) => bs.map((x) => x.textContent.trim()));
  const tocarItem = async (p, rotulo) => { await p.locator('[role=dialog][aria-label="Vidro Quebrado"] button', { hasText: rotulo }).click(); await p.waitForTimeout(900); };

  for (const w of [390, 768, 1300]) {
    const p = await comFaixa(w);
    const m0 = p.erros.length;
    await irNoApp(p, '/', 2200);
    // Posição e tamanho (±1 px).
    const mini = await caixa(p, MINI);
    const nav = await caixa(p, 'nav[aria-label="Abas"].fixed');
    const esperado = w < 700
      ? mini && nav && Math.abs(mini.x - 8) <= 1 && Math.abs(mini.dir - 8) <= 1 && Math.abs(mini.h - 54) <= 1 && Math.abs(nav.y - mini.bottom - 6) <= 1
      : w < 1000
        ? mini && Math.abs(mini.x - 104) <= 1 && Math.abs(mini.dir - 12) <= 1 && Math.abs(mini.base - 12) <= 1 && Math.abs(mini.h - 54) <= 1
        : mini && mini.x === 0 && mini.dir === 0 && mini.base === 0 && Math.abs(mini.h - 84) <= 1;
    await rec(p, `${w}px ${w < 1000 ? 'mini flutuante' : 'barra de ponta a ponta'} na posição e no tamanho do protótipo`, esperado, { mini, nav });
    if (w < 700) {
      // Tela empilhada (Meu Império) não tem a barra de abas: o mini fica 12 px da borda, como no tablet.
      await irNoApp(p, '/perfil', 1500);
      const semBarra = await caixa(p, MINI);
      await rec(p, `${w}px tela empilhada (sem barra de abas): mini 12 px da borda de baixo`, semBarra && Math.abs(semBarra.base - 12) <= 1 && semBarra.x === 8, semBarra);
      await irNoApp(p, '/', 1500);
    }
    const desenho = await p.evaluate((sel) => {
      const m = document.querySelector(sel); const cs = getComputedStyle(m);
      const capa = m.querySelector('[data-abrir-player]').firstElementChild.getBoundingClientRect(); const b = getComputedStyle(m.querySelector('b')); const sm = getComputedStyle(m.querySelector('small'));
      const [b1, b2] = [...m.querySelectorAll('button:not([data-abrir-player])')].map((x) => x.getBoundingClientRect());
      return { raio: cs.borderRadius, fundo: cs.backgroundColor, capa: Math.round(capa.width), titulo: `${b.fontSize}/${b.fontWeight}`, artista: sm.fontSize, alvos: [b1, b2].map((x) => Math.round(x.width) + 'x' + Math.round(x.height)), entreAlvos: Math.round(b2.left - b1.right), dentro: b2.right <= m.getBoundingClientRect().right + 0.5 };
    }, MINI);
    const barra = w >= 1000;
    await rec(p, `${w}px desenho: raio ${barra ? 0 : 14}, fundo opaco #1e293b, capa ${barra ? 56 : 38}, título 13/700, artista 11,5, alvos 44×44 com ≥ 8 px entre eles`,
      desenho.raio === (barra ? '0px' : '14px') && desenho.fundo === 'rgb(30, 41, 59)' && desenho.capa === (barra ? 56 : 38) && desenho.titulo === '13px/700' && desenho.artista === '11.5px' && desenho.alvos.every((a) => a === '44x44') && desenho.entreAlvos >= 8 && desenho.dentro, desenho);
    const eq = await p.evaluate(() => { const e = document.querySelector('[data-equalizador]'); return { estado: e?.dataset.equalizador, anim: [...(e?.children ?? [])].map((i) => getComputedStyle(i).animationName) }; });
    await rec(p, `${w}px equalizador animando com a música tocando`, eq.estado === 'tocando' && eq.anim.length === 3 && eq.anim.every((a) => a === 'eq-beta'), eq);
    // Fim do conteúdo (e da barra lateral) visível acima do player.
    await p.evaluate(() => { const s = document.getElementById('app-scroll'); s.scrollTop = s.scrollHeight; });
    await p.waitForTimeout(500);
    const fim = await p.evaluate((sel) => {
      const s = document.getElementById('app-scroll');
      const folhas = [...s.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.height > 0 && r.width > 0 && cs.position !== 'fixed' && cs.visibility !== 'hidden' && e.children.length === 0 && (e.textContent.trim() || e.tagName === 'IMG' || e.tagName === 'svg'); });
      const lado = document.querySelector('aside[aria-label="Navegação"]');
      const ultimoLado = lado ? Math.max(...[...lado.querySelectorAll('a,button')].map((e) => e.getBoundingClientRect().bottom)) : null;
      return { fundo: Math.round(Math.max(...folhas.map((e) => e.getBoundingClientRect().bottom))), topo: Math.round(document.querySelector(sel).getBoundingClientRect().top), lado: lado ? Math.round(lado.getBoundingClientRect().bottom) : null, ultimoLado: ultimoLado && Math.round(ultimoLado) };
    }, MINI);
    await rec(p, `${w}px fim do conteúdo${barra ? ' e da barra lateral' : ''} acima do player`, fim.fundo <= fim.topo && (!barra || (fim.lado <= fim.topo && fim.ultimoLado <= fim.topo)), fim);
    // Tocar no mini abre o "Tocando agora"; 1 voltar fecha só ele.
    const url0 = await loc(p);
    const len0 = await p.evaluate(() => history.length);
    await abrirTocando(p);
    const cam = await caixa(p, CAMADA);
    const camOk = barra ? cam.x === 240 && cam.y === 0 && cam.base === 84 && cam.dir === 0 : w >= 700 ? cam.x === 92 && cam.y === 0 && cam.base === 0 : cam.x === 0 && cam.y === 0 && cam.base === 0;
    await rec(p, `${w}px "Tocando agora" ${barra ? 'à direita da barra lateral e acima da barra' : w >= 700 ? 'à direita do trilho' : 'na tela inteira'}`, camOk, cam);
    const tela = await p.evaluate((sel) => { const c = document.querySelector(sel); const t = c.querySelector('h2'); const play = c.querySelector('button[aria-label="Pausar"]'); const r = play.getBoundingClientRect(); return { titulo: t.textContent, tam: getComputedStyle(t).fontSize + '/' + getComputedStyle(t).fontWeight, play: Math.round(r.width) + 'x' + Math.round(r.height), cor: getComputedStyle(play).color, fundo: getComputedStyle(play).backgroundColor, botoes: [...c.querySelectorAll('button')].map((b) => (b.getAttribute('aria-label') || b.textContent).trim()), voltar: c.querySelector('header button').textContent.trim() }; }, CAMADA);
    await rec(p, `${w}px "Tocando agora": título 22/800, ▶/⏸ de 64 verde com ícone #03140d, Letra · Ver no Fórum · ⋯, "‹ Início"`,
      tela.titulo === 'Vidro Quebrado' && tela.tam === '22px/800' && tela.play === '64x64' && tela.cor === 'rgb(3, 20, 13)' && tela.fundo === 'rgb(16, 185, 129)' && JSON.stringify(tela.botoes) === JSON.stringify(['Voltar para Início', 'Anterior', 'Pausar', 'Próxima', 'Letra', 'Ver no Fórum', 'Opções da faixa']) && tela.voltar === 'Início', tela);
    await rec(p, `${w}px abrir empurra 1 entrada no histórico`, (await p.evaluate(() => history.length)) === len0 + 1 && (await loc(p)) === url0, await p.evaluate(() => history.length));
    // Esta checagem reprova de vez em quando (15/12: ~3 em 13 rodadas, a 768 e 1300 px) e a
    // evidência "camada: 1" não diz se a camada NUNCA fechou ou se fechou e REABRIU — causas
    // opostas, em lugares opostos do código. O que separa as duas é a IDENTIDADE do nó: antes do
    // voltar marcamos o nó da camada; se o que sobrou ainda tem a marca, é o mesmo nó e ele nunca
    // desmontou; se não tem, a camada fechou e uma nova abriu.
    // Medir isto NÃO pode mexer no tempo: uma primeira versão vigiava a camada de 50 em 50 ms e a
    // reprovação sumiu (0 em 6 rodadas, contra ~3 em 13 sem vigia) — a vigia mascarava a corrida.
    // Por isso aqui não há vigia nenhuma: uma marca escrita no nó (uma atribuição), um ouvinte de
    // popstate que só empilha o state, e toda a leitura depois, e só se tiver reprovado.
    const histAntes = await p.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (el) el.__diagMarcado = true;
      window.__pop = [];
      addEventListener('popstate', (e) => window.__pop.push(JSON.stringify(e.state ?? null).slice(0, 90)));
      // Estilo ANTES do fechamento: `filter: none` significa que a entrada
      // completou (o `transitionEnd` da entrada o põe); `blur(...)` significa
      // que ela ainda estava em curso. E amostra o estilo a cada 50 ms, para
      // ver se a saída progride e para, ou nunca anda.
      window.__am = [];
      if (el) {
        const t0 = performance.now();
        window.__amT = setInterval(() => {
          if (!el.isConnected) { window.__am.push({ t: Math.round(performance.now() - t0), ido: true }); clearInterval(window.__amT); return; }
          window.__am.push({ t: Math.round(performance.now() - t0), o: el.style.opacity, f: el.style.filter, tr: el.style.transform });
        }, 50);
      }
      return { len: history.length, state: JSON.stringify(history.state ?? null).slice(0, 90), estilo: el ? { o: el.style.opacity, f: el.style.filter, tr: el.style.transform } : null };
    }, CAMADA);
    await p.goBack(); await p.waitForTimeout(700);
    const depois = { camada: await p.locator(CAMADA).count(), url: await loc(p), mini: await p.locator(MINI).count(), tela: await p.locator('#app-scroll').innerText().then((t) => t.slice(0, 40)), audio: await audio(p) };
    if (depois.camada !== 0) {
      const d1 = await p.evaluate((sel) => {
        const el = document.querySelector(sel);
        const cs = el ? getComputedStyle(el) : null;
        return {
          mesmoNo: !!el?.__diagMarcado, pop: window.__pop,
          len: history.length, state: JSON.stringify(history.state ?? null).slice(0, 90),
          estilo: cs ? { opacity: cs.opacity, visibility: cs.visibility, pointerEvents: cs.pointerEvents, escala: cs.transform.replace(/matrix\(|\)|\s/g, '').split(',')[0] } : null,
        };
      }, CAMADA);
      await p.waitForTimeout(2500);
      const d2 = await p.evaluate((sel) => { const el = document.querySelector(sel); const cs = el ? getComputedStyle(el) : null; return { camada: el ? 1 : 0, mesmoNo: !!el?.__diagMarcado, pop: window.__pop.length, escala: cs ? cs.transform.replace(/matrix\(|\)|\s/g, '').split(',')[0] : '', opacity: cs ? cs.opacity : '' }; }, CAMADA);
      // Fechou só TARDE, ou travou de vez? E a linha principal da página estava passando fome?
      // (rAF é o relógio das molas do framer-motion: atraso grande aqui = main thread sem rodar,
      // e aí a troca de estado do popstate também não foi aplicada ainda — é ambiente, não o app.)
      const raf = await p.evaluate(() => new Promise((ok) => { const t = performance.now(); requestAnimationFrame(() => ok(Math.round(performance.now() - t))); }));
      const t0 = Date.now();
      const fechouTarde = await p.locator(CAMADA).waitFor({ state: 'detached', timeout: 10000 }).then(() => Date.now() - t0).catch(() => null);
      console.log(`DIAG voltar ${w}px: ${d1.mesmoNo ? 'MESMO nó (nunca desmontou)' : 'nó NOVO (fechou e reabriu)'}; +2,5 s: camada=${d2.camada} mesmoNo=${d2.mesmoNo} escala=${d2.escala} opacity=${d2.opacity}`);
      console.log(`  rAF levou ${raf} ms; depois disso a camada ${fechouTarde === null ? 'NAO fechou em 10 s (travada)' : `fechou sozinha em ${fechouTarde} ms (so estava atrasada)`}`);
      if (fechouTarde === null) {
        // Travada de vez. Falta separar: o React ainda acha a camada ABERTA (o estado nao trocou),
        // ou ela ja esta "fechada" e o nó ficou órfão (o AnimatePresence nunca desmontou)? O botao
        // "‹" do cabeçalho chama o `fechar` do próprio hook: se ele fecha, o estado estava vivo e
        // aberto; se não fecha nada, o nó é órfão. O `style` inline é o que o framer-motion
        // escreveu por último — diz se a animação parou na entrada ou na saída.
        const antesClique = await p.evaluate((sel) => {
          const el = document.querySelector(sel);
          return { quantos: document.querySelectorAll(sel).length, inline: el?.getAttribute('style')?.slice(0, 260) ?? null };
        }, CAMADA);
        const fechouNoBotao = await p.locator(`${CAMADA} header button`).first().click({ timeout: 5000 })
          .then(() => p.locator(CAMADA).waitFor({ state: 'detached', timeout: 5000 }).then(() => true).catch(() => false))
          .catch(() => null);
        console.log(`  nós com esse rótulo: ${antesClique.quantos}; style inline: ${antesClique.inline}`);
        console.log(`  clicar no "‹" do cabeçalho ${fechouNoBotao === null ? 'nem foi possível' : fechouNoBotao ? 'FECHOU (o estado estava vivo e aberto: o popstate é que não fechou)' : 'não fechou (o React já a considera fechada: aoFechar() não muda nada)'}`);
        if (fechouNoBotao === false) {
          // Nó órfão: a árvore React ainda está viva? Reabrir pelo mini monta
          // OUTRO nó (2 = o velho foi abandonado, o React segue bom) ou reusa
          // o mesmo (1 = o React ainda tem este nó e só não o remove).
          await p.evaluate((sel) => { document.querySelector(sel)?.setAttribute('data-diag-velho', '1'); }, CAMADA);
          const reabriu = await p.locator(MINI).click({ position: { x: 120, y: 20 }, timeout: 5000 }).then(() => true).catch(() => false);
          await p.waitForTimeout(900);
          const depoisReabrir = await p.evaluate((sel) => {
            const todos = [...document.querySelectorAll(sel)];
            return { quantos: todos.length, velhos: todos.filter((e) => e.hasAttribute('data-diag-velho')).length };
          }, CAMADA);
          console.log(`  reabrir pelo mini ${reabriu ? 'deu' : 'NÃO deu'}: ${depoisReabrir.quantos} nó(s), ${depoisReabrir.velhos} deles o antigo` +
            (depoisReabrir.quantos > 1 ? ' → o React montou outro e ABANDONOU o antigo (nó órfão)' : depoisReabrir.velhos === 1 ? ' → o React reusou o antigo: NÃO é nó órfão, é a animação de saída que não termina (AnimatePresence segura o nó)' : ''));
        }
      }
      console.log(`  popstate vistos: ${JSON.stringify(d1.pop)} (mais ${d2.pop - d1.pop.length} depois)`);
      console.log(`  history antes ${JSON.stringify(histAntes)} → depois {"len":${d1.len},"state":${JSON.stringify(d1.state)}}`);
      console.log(`  estilo: ${JSON.stringify(d1.estilo)}`);
      console.log(`  estilo ANTES de fechar: ${JSON.stringify(histAntes.estilo)}` +
        (histAntes.estilo?.f === 'none' ? ' (entrada COMPLETOU: transitionEnd pôs filter:none)' : ' (entrada NÃO completou: o filter ainda é blur)'));
      const amostras = await p.evaluate(() => { clearInterval(window.__amT); return window.__am ?? []; });
      let antA = null;
      const mudancas = amostras.filter((a) => { const k = a.ido ? 'ido' : `${a.o}|${a.f}|${a.tr}`; const nova = k !== antA; antA = k; return nova; });
      console.log(`  saída, amostrada de 50 em 50 ms (${amostras.length} amostras, ${mudancas.length} mudança(s)):`);
      for (const a of mudancas.slice(0, 8)) console.log(`    ${String(a.t).padStart(5)} ms: ${a.ido ? 'REMOVIDA' : `opacity=${a.o} filter=${a.f} transform=${a.tr}`}`);
    }
    await rec(p, `${w}px 1 voltar fecha só o "Tocando agora" (mesma tela embaixo, música tocando)`, depois.camada === 0 && depois.url === url0 && depois.mini === 1 && depois.audio && !depois.audio.paused, depois);
    // Leitor de tela e teclado: capa + título são um <button> de verdade (nome com a faixa), irmão
    // de ⏸ e ⋯ (nada de role=button com botões dentro); Tab passa abrir → ⏸ → ⋯; Enter abre,
    // com o anel de foco na caixa do mini; tocar na folga entre o título e o ⏸ também abre.
    const a11y = await p.evaluate((sel) => {
      const m = document.querySelector(sel); const ab = m.querySelector('[data-abrir-player]'); const r = ab.getBoundingClientRect();
      const antes = document.createElement('button'); antes.id = '__antes'; m.parentElement.insertBefore(antes, m); antes.focus();
      return { role: m.getAttribute('role'), tab: m.getAttribute('tabindex'), tag: ab.tagName, nome: ab.getAttribute('aria-label'), alvo: `${Math.round(r.width)}x${Math.round(r.height)}`, irmaos: ab.parentElement === m && m.querySelectorAll(':scope > button').length === 3 };
    }, MINI);
    const semAnel = await p.evaluate((sel) => getComputedStyle(document.querySelector(sel)).boxShadow, MINI);
    const ordem = [];
    for (let i = 0; i < 3; i++) { await p.keyboard.press('Tab'); ordem.push(await p.evaluate(() => document.activeElement?.getAttribute('aria-label'))); }
    await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Shift+Tab');
    const anel = await p.evaluate((sel) => getComputedStyle(document.querySelector(sel)).boxShadow, MINI);
    await p.keyboard.press('Enter'); await p.waitForTimeout(700);
    const abriuEnter = await p.locator(CAMADA).count();
    await p.evaluate(() => document.getElementById('__antes')?.remove());
    if (abriuEnter) { await p.goBack(); await p.waitForTimeout(700); }
    const folga = await p.evaluate((sel) => { const m = document.querySelector(sel); const t = m.querySelector('[data-abrir-player] b').getBoundingClientRect(); const pa = m.querySelector('button[aria-label="Pausar"]').getBoundingClientRect(); return { x: Math.round(t.right + Math.max(1, (pa.left - t.right) / 2)) , y: Math.round(m.getBoundingClientRect().top + 4) }; }, MINI);
    await p.mouse.click(folga.x, folga.y); await p.waitForTimeout(700);
    const abriuFolga = await p.locator(CAMADA).count();
    if (abriuFolga) { await p.goBack(); await p.waitForTimeout(700); }
    await rec(p, `${w}px mini acessível: <button> "Abrir player: Vidro Quebrado — Nova Valente" (alvo ≥ 44) irmão de ⏸ e ⋯, Tab abrir → ⏸ → ⋯, Enter abre com anel na caixa, folga abre`,
      a11y.role === null && a11y.tab === null && a11y.tag === 'BUTTON' && a11y.nome === 'Abrir player: Vidro Quebrado — Nova Valente' && a11y.irmaos && Number(a11y.alvo.split('x')[1]) >= 44
        && JSON.stringify(ordem) === JSON.stringify([a11y.nome, 'Pausar', 'Opções da faixa']) && anel !== semAnel && anel.includes('0px 0px 0px 2px') && abriuEnter === 1 && abriuFolga === 1 && !(await audio(p)).paused,
      { ...a11y, ordem, semAnel, anel, abriuEnter, abriuFolga });
    await rec(p, `${w}px player sem erro no console`, errosApp(p, m0).length === 0, errosApp(p, m0));
    await fechar(p);
  }

  {
    // Letra, Ver no Fórum e o ⋯ (dentro do "Tocando agora" e no mini).
    const p = await comFaixa(390);
    const m0 = p.erros.length;
    await irNoApp(p, '/perfil', 1800);
    await abrirTocando(p);
    await p.locator(CAMADA).getByRole('button', { name: 'Letra' }).click(); await p.waitForTimeout(2500);
    const letra = await p.evaluate(() => { const l = document.querySelector('[data-letra-beta]'); const atual = l && [...l.querySelectorAll('p')].find((x) => x.classList.contains('font-bold')); return { tem: !!l, atual: atual?.textContent ?? null, pressionado: document.querySelector('[aria-label="Tocando agora"] button[aria-pressed]')?.getAttribute('aria-pressed') }; });
    await rec(p, '"Letra" troca a capa pela letra sincronizada (linha atual em destaque)', letra.tem && /^Linha \d+ da letra$/.test(letra.atual ?? '') && letra.pressionado === 'true', letra);
    await p.locator(CAMADA).getByRole('button', { name: 'Letra' }).click(); await p.waitForTimeout(400);
    await rec(p, '"Letra" de novo volta para a capa', (await p.locator('[data-letra-beta]').count()) === 0);
    await p.locator(CAMADA).getByRole('button', { name: 'Ver no Fórum' }).click(); await p.waitForTimeout(1800);
    await rec(p, '"Ver no Fórum" fecha a camada e abre o tópico', (await loc(p)) === '/empire-play/forum?tab=musicas&id=abc' && (await p.locator(CAMADA).count()) === 0, await loc(p));
    // O Fórum abre o tópico como camada dele (já era assim): 1 voltar fecha o tópico, o 2º volta ao Meu Império.
    await p.goBack(); await p.waitForTimeout(1000);
    const v1 = await loc(p);
    await p.goBack(); await p.waitForTimeout(1200);
    await rec(p, '"Ver no Fórum": voltar fecha o tópico e depois volta ao Meu Império, sem passar pelo "Tocando agora"', v1 === '/empire-play/forum?tab=musicas' && (await loc(p)) === '/perfil' && (await p.locator(CAMADA).count()) === 0, { v1, v2: await loc(p) });

    await abrirTocando(p);
    await abrirMenu(p, true);
    const itens = await itensMenu(p);
    const ESPERADO = ['Adicionar à playlist', 'Salvar nos Salvos', 'Abrir discussão no Fórum', 'Compartilhar', 'Reportar conteúdo errado', 'Próxima faixa', 'Fechar player', 'Cancelar'];
    await rec(p, '⋯ da faixa: itens do protótipo sem Compartilhar, Próxima e Fechar no fim, Cancelar', JSON.stringify(itens) === JSON.stringify(ESPERADO), itens);
    await tocarItem(p, 'Adicionar à playlist');
    const pl = await p.evaluate(() => ({ folha: /Minha playlist/.test(document.body.innerText), camada: !!document.querySelector('[aria-label="Tocando agora"]') }));
    await rec(p, '"Adicionar à playlist" troca pela folha de playlists', pl.folha && pl.camada, pl);
    await p.goBack(); await p.waitForTimeout(700);
    const pl2 = await p.evaluate(() => ({ folha: /Minha playlist/.test(document.body.innerText), camada: !!document.querySelector('[aria-label="Tocando agora"]') }));
    await rec(p, '1 voltar fecha só a folha de playlists (o "Tocando agora" continua)', !pl2.folha && pl2.camada, pl2);
    await abrirMenu(p, true); await tocarItem(p, 'Salvar nos Salvos');
    await rec(p, '"Salvar nos Salvos" chama o salvar de hoje (POST /api/salvos) e avisa', p.posts.includes('/api/salvos') && /Salvo nos Salvos/.test(await p.evaluate(() => document.body.innerText)), p.posts);
    await abrirMenu(p, true); await tocarItem(p, 'Reportar conteúdo errado');
    await rec(p, '"Reportar conteúdo errado" chama o reportar de hoje', p.posts.includes('/api/empire-play/report-wrong-content') && /Reportado!/.test(await p.evaluate(() => document.body.innerText)), p.posts);
    await abrirMenu(p, true); await tocarItem(p, 'Próxima faixa');
    await rec(p, '"Próxima faixa" toca a próxima', (await p.locator(`${CAMADA} h2`).textContent()) === 'Neon Catedral', await p.locator(`${CAMADA} h2`).textContent());
    await p.locator(MINI).getByRole('button', { name: 'Opções da faixa' }).click({ force: true }).catch(() => {});
    await p.waitForTimeout(300);
    // Fechar o menu que talvez tenha aberto por baixo da camada (o mini fica coberto no celular).
    if (await p.locator('[role=dialog][aria-label="Neon Catedral"]').count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(400); }
    await p.locator(CAMADA).getByRole('button', { name: 'Opções da faixa' }).click(); await p.waitForTimeout(450);
    await p.locator('[role=dialog][aria-label="Neon Catedral"] button', { hasText: 'Abrir discussão no Fórum' }).click(); await p.waitForTimeout(2200);
    await rec(p, '"Abrir discussão no Fórum" (⋯ do Tocando agora) fecha as camadas e abre o tópico', (await loc(p)) === '/empire-play/forum?tab=musicas&id=def' && (await p.locator(CAMADA).count()) === 0, await loc(p));
    await p.goBack(); await p.waitForTimeout(1000);
    const f1 = await loc(p);
    await p.goBack(); await p.waitForTimeout(1200);
    await rec(p, '… e voltar fecha o tópico e depois volta ao Meu Império, sem camada no caminho', f1 === '/empire-play/forum?tab=musicas' && (await loc(p)) === '/perfil' && (await p.locator(CAMADA).count()) === 0, { f1, f2: await loc(p) });
    await p.locator(MINI).getByRole('button', { name: 'Opções da faixa' }).click(); await p.waitForTimeout(450);
    await p.locator('[role=dialog][aria-label="Neon Catedral"] button', { hasText: 'Fechar player' }).click(); await p.waitForTimeout(900);
    await rec(p, '"Fechar player" (⋯ do mini) some com o player e para a música', (await p.locator(MINI).count()) === 0 && (await audio(p)) === null, await audio(p));
    await rec(p, 'Letra/Fórum/⋯ sem erro no console', errosApp(p, m0).length === 0, errosApp(p, m0));
    await fechar(p);
  }


  {
    // Computador: com o "Tocando agora" aberto, tocar na barra lateral fecha a camada e vai; 1 voltar volta à tela de antes.
    const p = await comFaixa(1300);
    const m0 = p.erros.length;
    await irNoApp(p, '/', 2000);
    await abrirTocando(p);
    await p.locator('aside[aria-label="Navegação"] a', { hasText: 'Charts' }).click(); await p.waitForTimeout(1800);
    const ida = { url: await loc(p), camada: await p.locator(CAMADA).count() };
    await rec(p, '1300px "Tocando agora" aberto › Charts na barra lateral: fecha a camada e abre Charts', ida.url.startsWith('/charts') && ida.camada === 0, ida);
    await p.goBack(); await p.waitForTimeout(1500);
    const volta = await p.evaluate(() => ({ url: location.pathname + location.search, camadas: history.state?.__overlays ?? null, dialogo: !!document.querySelector('[aria-label="Tocando agora"]') }));
    await rec(p, '… 1 voltar volta ao Início (sem entrada morta da camada)', volta.url === '/' && volta.camadas === null && !volta.dialogo, volta);
    await p.locator('aside[aria-label="Navegação"] a', { hasText: 'Ponto' }).click(); await p.waitForTimeout(1500);
    await rec(p, '… e a navegação segue normal sem camada aberta', (await loc(p)) === '/ponto', await loc(p));
    await rec(p, 'barra lateral com camada sem erro no console', errosApp(p, m0).length === 0, errosApp(p, m0));
    await fechar(p);
  }

  {
    // Faixa do YouTube (API e iframe simulados; o host de verdade fica bloqueado): o vídeo aparece no lugar da
    // capa e, rolando, nunca pinta por cima do cabeçalho.
    const ytFaixa = { id: 'ytx', title: 'Clipe Teste', artist: 'Nova Valente', audioUrl: 'https://www.youtube.com/watch?v=abcdefghijk', type: 'musicas' };
    const { page: p } = await abrirPagina(b, { largura: 390, altura: 560, perfil: 'admin', beta: BETA, dados: { ...DADOS_INICIO, ...DADOS_PLAYER, '/api/empire-play/musicas': { success: true, data: [ytFaixa] } } });
    await p.route('https://www.youtube.com/iframe_api', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: `
      window.YT = { PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2 }, Player: function (el, o) {
        const f = document.createElement('iframe'); f.setAttribute('data-yt-stub', ''); f.srcdoc = '<body style="margin:0;background:#e11d48"></body>'; el.replaceWith(f);
        let t = 0; const self = this;
        this.playVideo = () => o.events.onStateChange({ data: 1 }); this.pauseVideo = () => o.events.onStateChange({ data: 2 });
        this.getCurrentTime = () => t; this.getDuration = () => 60; this.seekTo = (s) => { t = s; }; this.loadVideoById = () => {}; this.destroy = () => {};
        setTimeout(() => o.events.onReady({ target: self }), 50);
      } };
      setTimeout(() => window.onYouTubeIframeAPIReady && window.onYouTubeIframeAPIReady(), 0);` }));
    const m0 = p.erros.length;
    await p.goto(BASE + '/empire-play/musicas');
    await p.getByText('Clipe Teste', { exact: true }).first().click({ timeout: 15000 });
    await p.waitForSelector('iframe[data-yt-stub]', { state: 'attached', timeout: 10000 });
    await p.waitForTimeout(800);
    const fechado = await p.evaluate(() => getComputedStyle(document.querySelector('iframe[data-yt-stub]').parentElement).opacity);
    await rec(p, 'YouTube: com o "Tocando agora" fechado, o contêiner segue invisível (como hoje)', fechado === '0', fechado);
    await abrirTocando(p); await p.waitForTimeout(500);
    const medir = () => p.evaluate(() => {
      const c = document.querySelector('iframe[data-yt-stub]').parentElement; const r = c.getBoundingClientRect(); const cs = getComputedStyle(c);
      const corte = /inset\(([\d.]+)px 0px ([\d.]+)px/.exec(cs.clipPath) || /inset\(([\d.]+)px ([\d.]+)px/.exec(cs.clipPath);
      const camada = document.querySelector('[aria-label="Tocando agora"]');
      const cab = camada.querySelector('header').getBoundingClientRect();
      // O LUGAR do vídeo (o `LugarDoVideo`, que o vídeo em posição fixa cobre): achado pela COR
      // PINTADA, não pelo nome da classe. Isto era `.bg-black`; a fase 5 trocou por `bg-veu-100`
      // (preto nos dois temas) e esta checagem passou a estourar com "null.getBoundingClientRect",
      // sem ninguém ver, porque este roteiro só roda com LONGOS=1. Mesmo remédio que o
      // `forum-abre-na-hora.mjs` já usa: cor pintada não depende de como a classe se chama na
      // próxima rodada.
      const elLugar = [...camada.querySelectorAll('div')].find((x) => {
        const r2 = x.getBoundingClientRect();
        return getComputedStyle(x).backgroundColor === 'rgb(0, 0, 0)' && r2.width > 100 && r2.height > 100;
      });
      if (!elLugar) return { ERRO: 'não achei o lugar do vídeo (nenhum <div> preto grande dentro do "Tocando agora")' };
      const lugar = elLugar.getBoundingClientRect();
      return { opacidade: cs.opacity, topo: Math.round(r.top), alt: Math.round(r.height), lugarTopo: Math.round(lugar.top), lugarAlt: Math.round(lugar.height), visivelTopo: Math.round(r.top + (corte ? parseFloat(corte[1]) : 0)), cabBase: Math.round(cab.bottom), clip: cs.clipPath };
    });
    const v1 = await medir();
    await rec(p, 'YouTube: o vídeo aparece no lugar da capa (mesmo contêiner, sem sair do lugar na árvore)', v1.opacidade === '1' && Math.abs(v1.topo - v1.lugarTopo) <= 1 && Math.abs(v1.alt - v1.lugarAlt) <= 1, v1);
    await p.evaluate(() => { document.querySelector('[aria-label="Tocando agora"] .overflow-y-auto').scrollTop = 120; }); await p.waitForTimeout(400);
    const v2 = await medir();
    await rec(p, 'YouTube: rolando a camada, o vídeo é cortado na base do cabeçalho (nunca pinta por cima)', v2.opacidade === '1' && v2.topo < v2.cabBase && v2.visivelTopo >= v2.cabBase - 1, v2);
    await p.goBack(); await p.waitForTimeout(600);
    const v3 = await p.evaluate(() => getComputedStyle(document.querySelector('iframe[data-yt-stub]').parentElement).opacity);
    await rec(p, 'YouTube: fechar o "Tocando agora" esconde o vídeo de novo', v3 === '0', v3);
    await rec(p, 'YouTube sem erro no console', errosApp(p, m0).length === 0, errosApp(p, m0));
    await fechar(p);
  }
  {
    // Mini da TV acima do player.
    const p = await comFaixa(390);
    await irNoApp(p, '/tv?sala=7', 2500);
    await irNoApp(p, '/perfil', 1800);
    const tv = await caixa(p, '[role=dialog][aria-label^="Transmissão flutuante"]');
    const mini = await caixa(p, MINI);
    await rec(p, 'mini da TV fica acima do player (12 px + 1rem)', tv && mini && mini.y - tv.bottom >= 27, { tv, mini });
    await fechar(p);
  }

  {
    // Troca beta ⇄ anterior com a música tocando e o "Tocando agora" aberto; e 390 → 1300.
    const p = await comFaixa(390);
    const m0 = p.erros.length;
    await irNoApp(p, '/perfil', 1800);
    await marcarAudio(p);
    await abrirTocando(p);
    await p.evaluate(() => dispatchEvent(new Event('empire:abrir-folha-beta'))); await p.waitForTimeout(600);
    await p.getByRole('button', { name: 'Voltar para a versão anterior' }).click(); await p.waitForTimeout(500);
    await p.getByRole('button', { name: 'Voltar agora' }).click(); await p.waitForTimeout(1500);
    const a1 = { audio: await audio(p), beta: await p.evaluate(() => document.documentElement.classList.contains('casca-beta')), url: await loc(p) };
    await rec(p, 'Beta → anterior com o "Tocando agora" aberto: mesmo <audio> tocando', !a1.beta && a1.audio?.mesmo && a1.audio.paused === false && a1.url === '/perfil', a1);
    // Na anterior o expandido de hoje fica aberto: recolhe e volta ao Beta pela faixa.
    await p.locator('button:has(svg.lucide-minimize2)').first().click().catch(() => {}); await p.waitForTimeout(400);
    await p.getByRole('button', { name: 'Ir para o Beta test' }).click(); await p.waitForTimeout(1500);
    const a2 = { audio: await audio(p), beta: await p.evaluate(() => document.documentElement.classList.contains('casca-beta')), mini: await p.locator(MINI).count() };
    await rec(p, 'anterior → Beta: mesmo <audio> tocando, mini do Beta', a2.beta && a2.audio?.mesmo && a2.audio.paused === false && a2.mini === 1, a2);
    await abrirTocando(p);
    await p.setViewportSize({ width: 1300, height: 800 }); await p.waitForTimeout(1200);
    const a3 = { audio: await audio(p), layout: await p.locator(MINI).getAttribute('data-player-beta'), camada: await caixa(p, CAMADA) };
    await rec(p, '390 → 1300 com música e "Tocando agora": mesmo <audio> tocando, vira barra', a3.audio?.mesmo && a3.audio.paused === false && a3.layout === 'barra' && a3.camada?.x === 240, a3);
    await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(1000);
    const a4 = { audio: await audio(p), layout: await p.locator(MINI).getAttribute('data-player-beta') };
    await rec(p, '1300 → 390: mesmo <audio> tocando, volta a flutuar', a4.audio?.mesmo && a4.audio.paused === false && a4.layout === 'flutuante', a4);
    await rec(p, 'trocas sem erro no console', errosApp(p, m0).length === 0, errosApp(p, m0));
    await fechar(p);
  }

  {
    // Reduzir movimento: equalizador parado; pausado também.
    const p = await comFaixa(390, { reduzir: true });
    const eq = await p.evaluate(() => [...document.querySelector('[data-equalizador]').children].map((i) => getComputedStyle(i).animationName + ' ' + getComputedStyle(i).height));
    await rec(p, 'reduzir movimento: equalizador parado (8 px)', eq.every((x) => x === 'none 8px'), eq);
    await p.locator(MINI).getByRole('button', { name: 'Pausar' }).click(); await p.waitForTimeout(500);
    const pausado = await p.evaluate(() => ({ estado: document.querySelector('[data-equalizador]').dataset.equalizador, audio: [...document.querySelectorAll('audio')][0]?.paused }));
    await rec(p, '⏸ no mini pausa e para o equalizador', pausado.estado === 'parado' && pausado.audio === true, pausado);
    await fechar(p);
  }
}

// =================================================================== Pendências da 1b (navegação)
if (quer('pendencias')) {
  secao = 'Pendências 1b';
  const G = '/empire-play/gestao';
  const PERFIS = { '/api/social/perfis': [{ telegramId: 'Todos', artista: 'Perfil Teste', rede: 'Instagram', handle: 'teste', foto: '' }] };
  const txt = (p) => p.evaluate(() => document.body.innerText);
  const ir = async (p, rota, ms = 1600) => { await p.goto(BASE + rota); await p.waitForTimeout(ms); };
  const hist = (p) => p.evaluate(() => ({ url: decodeURIComponent(location.pathname + location.search), state: history.state, dialogo: !!document.querySelector('[role=dialog]') }));
  async function abrirCriar(p, w) {
    if (w < 1000) await p.click('header button[aria-label="Criar"]');
    else await p.locator('aside button', { hasText: 'Criar' }).first().click();
    await p.waitForSelector('[role=dialog][aria-label="Criar"]');
    await p.waitForTimeout(350);
  }
  const editorAberto = async (p) => /EDITAR LANÇAMENTOS/.test(await txt(p));
  /** ✕ do editor (o botão de fechar do modal de edição). */
  const fecharEditor = (p) => p.evaluate(() => {
    const t = [...document.querySelectorAll('h2, h3')].find((e) => /Editar Lançamentos/i.test(e.textContent));
    let el = t;
    while (el && !el.querySelector('button')) el = el.parentElement;
    el?.querySelector('button')?.click();
    return !!el;
  });
  /** Desliza o dedo de (x, y) por (dx, dy) com eventos de toque de verdade (CDP). */
  async function deslizar(p, x, y, dx, dy = 0) {
    const cdp = await p.context().newCDPSession(p);
    const t = (type, xx, yy) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: xx, y: yy }] });
    await t('touchStart', x, y);
    for (let i = 1; i <= 10; i++) { await t('touchMove', x + (dx * i) / 10, y + (dy * i) / 10); await p.waitForTimeout(16); }
    await t('touchEnd', x + dx, y + dy);
    await cdp.detach();
    await p.waitForTimeout(1300);
  }
  /** Um ponto no meio da tela que não está em fileira, campo nem nada que rola de lado. */
  const pontoLivre = (p) => p.evaluate(() => {
    const raiz = document.getElementById('app-scroll');
    for (let y = 260; y < innerHeight - 120; y += 20) {
      for (const x of [innerWidth / 2, innerWidth / 3]) {
        const el = document.elementFromPoint(x, y);
        if (!el || !raiz.contains(el)) continue;
        if (el.closest('[data-scroll-item], input, textarea, select, a, button, [role=dialog]')) continue;
        let ok = true;
        for (let e = el; e && e !== raiz; e = e.parentElement) {
          const s = getComputedStyle(e);
          if (e.querySelector(':scope > [data-scroll-item]') || (/(auto|scroll)/.test(s.overflowX) && e.scrollWidth > e.clientWidth)) { ok = false; break; }
        }
        if (ok) return { x, y };
      }
    }
    return null;
  });

  for (const w of [390, 1300]) {
    // Criar › Editar meus lançamentos: o ?acao= sai da URL; ✕, recarregar, voltar.
    const p = await novaPagina({ largura: w });
    await ir(p, '/', 1500);
    const m = p.erros.length;
    await abrirCriar(p, w);
    await p.click('[data-criar="editar"]');
    await p.waitForTimeout(2200);
    let h = await hist(p);
    await rec(p, `${w}px Criar › Editar: editor aberto e URL sem ?acao (marca da camada mantida)`, (await editorAberto(p)) && h.url === G && h.state?.__backClose === true, h);
    await fecharEditor(p); await p.waitForTimeout(1200);
    h = await hist(p);
    await rec(p, `${w}px ✕ fecha o editor e a URL continua sem ?acao`, !(await editorAberto(p)) && h.url === G, h);
    await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
    h = await hist(p);
    await rec(p, `${w}px recarregar depois de fechar: editor fechado, sem ?acao`, !(await editorAberto(p)) && h.url === G && /CENTRAL DO GRAVADOR/.test(await txt(p)), h);
    await p.goBack(); await p.waitForTimeout(1200);
    h = await hist(p);
    await rec(p, `${w}px 1 voltar → tela de origem (/)`, h.url === '/', h);
    await rec(p, `${w}px Editar: sem erro no console`, errosApp(p, m).length === 0, errosApp(p, m));
    await fechar(p);
  }
  {
    // Fechar o editor pelo voltar do celular; Faixa de álbum (modal sem entrada); "Meus lançamentos" de novo.
    const p = await novaPagina({ largura: 1300 });
    await ir(p, '/', 1500);
    const m = p.erros.length;
    await abrirCriar(p, 1300);
    await p.click('[data-criar="editar"]'); await p.waitForTimeout(2200);
    await p.goBack(); await p.waitForTimeout(1200);
    let h = await hist(p);
    await rec(p, 'voltar fecha só o editor; URL sem ?acao', !(await editorAberto(p)) && h.url === G, h);
    await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
    await rec(p, 'recarregar depois do voltar: editor fechado', !(await editorAberto(p)) && (await loc(p)) === G, await loc(p));
    await p.goBack(); await p.waitForTimeout(1200);
    await rec(p, 'mais 1 voltar → /', (await loc(p)) === '/', await loc(p));
    // Barra lateral "Meus lançamentos" duas vezes: o editor abre nas duas.
    for (const vez of [1, 2]) {
      await p.locator('aside a', { hasText: /^Meus lançamentos$/ }).first().click(); await p.waitForTimeout(2000);
      await rec(p, `"Meus lançamentos" (${vez}ª vez) abre o editor, URL sem ?acao`, (await editorAberto(p)) && (await loc(p)) === G, await loc(p));
      await fecharEditor(p); await p.waitForTimeout(1000);
    }
    await abrirCriar(p, 1300);
    await p.click('[data-criar="faixa-album"]'); await p.waitForTimeout(2200);
    h = await hist(p);
    const faixa = () => p.locator('h2', { hasText: 'Lançar Faixa de Álbum' }).isVisible();
    await rec(p, 'Criar › Faixa de álbum: modal aberto e URL sem ?acao', (await faixa()) && h.url === G, h);
    await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
    await rec(p, 'Faixa de álbum: recarregar não reabre o modal', !(await faixa()) && (await loc(p)) === G, await loc(p));
    await abrirCriar(p, 1300);
    await p.click('[data-criar=album]'); await p.waitForTimeout(500);
    await p.click('[data-criar="album-retroativo"]'); await p.waitForTimeout(2200);
    await rec(p, 'Novo álbum › Retroativo: aba Álbum com Retroativo ativado, URL só com ?tab=album', /Ativado ✓/i.test(await txt(p)) && (await loc(p)) === `${G}?tab=album`, await loc(p));
    await rec(p, 'atalhos sem erro no console', errosApp(p, m).length === 0, errosApp(p, m));
    await fechar(p);
  }
  {
    // Versão anterior: o ?acao= fica na URL (como hoje).
    const p = await novaPagina({ largura: 390, beta: { modo: 'todos', versao: 'anterior', boasVindasVistas: true } });
    await ir(p, `${G}?acao=editar`, 2500);
    await rec(p, 'versão anterior: ?acao=editar continua na URL e abre o editor', (await loc(p)) === `${G}?acao=editar` && (await editorAberto(p)), await loc(p));
    await fechar(p);
  }

  {
    // Deslizar entre as abas do Início (U11), com toque de verdade.
    const p = await novaPagina({ largura: 390, toque: true });
    await abrirInicio(p, 1500);
    const m = p.erros.length;
    const passos = [['/', '/tv'], ['/tv', '/tours'], ['/tours', '/?aba=premiacoes']];
    for (const [de, para] of passos) {
      const pt = await pontoLivre(p);
      if (!pt) { await rec(p, `deslizar em ${de}: ponto livre na tela`, false); break; }
      await deslizar(p, pt.x + 80, pt.y, -160, 8);
      await rec(p, `deslizar para a esquerda em ${de} → ${para}`, (await loc(p)) === para, { url: await loc(p), pt });
    }
    let pt = await pontoLivre(p);
    if (pt) await deslizar(p, pt.x + 80, pt.y, -160, 8);
    await rec(p, 'em Premiações deslizar para a esquerda não faz nada (sem volta circular)', (await loc(p)) === '/?aba=premiacoes', await loc(p));
    for (let i = 0; i < 3; i++) { await p.goBack(); await p.waitForTimeout(900); }
    await rec(p, 'voltar 3× → Para você', (await loc(p)) === '/', await loc(p));
    await p.waitForTimeout(800);
    pt = await pontoLivre(p);
    if (pt) await deslizar(p, pt.x - 80, pt.y, 160, 8);
    await rec(p, 'em Para você deslizar para a direita não faz nada', (await loc(p)) === '/', await loc(p));
    pt = await pontoLivre(p);
    if (pt) await deslizar(p, pt.x + 30, pt.y, -40, 0);
    await rec(p, 'arrasto curto (40 px) não troca de aba', (await loc(p)) === '/', await loc(p));
    pt = await pontoLivre(p);
    if (pt) await deslizar(p, pt.x + 80, pt.y - 40, -100, 80);
    await rec(p, 'arrasto mais vertical que lateral não troca de aba', (await loc(p)) === '/', await loc(p));
    // Prateleira (rola de lado): só ela rola.
    const prat = await p.evaluate(() => {
      const el = [...document.querySelectorAll('[data-paravoce] *')].find((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 40 && e.getBoundingClientRect().top > 150 && e.getBoundingClientRect().bottom < innerHeight - 80);
      if (!el) return null;
      el.setAttribute('data-teste-prateleira', '');
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width * 0.75, y: r.top + r.height / 2, antes: el.scrollLeft };
    });
    if (!prat) await rec(p, 'prateleira que rola de lado no Para você', false);
    else {
      await deslizar(p, prat.x, prat.y, -160, 4);
      const depois = await p.evaluate(() => document.querySelector('[data-teste-prateleira]').scrollLeft);
      await rec(p, 'deslizar numa prateleira só rola a prateleira', (await loc(p)) === '/' && depois > prat.antes, { url: await loc(p), antes: prat.antes, depois });
    }
    // Fileira do Início (pílulas): também não troca de aba.
    const pil = await p.locator('[data-scroll-item="tv"]').first().boundingBox();
    await deslizar(p, pil.x + pil.width - 4, pil.y + pil.height / 2, -120, 0);
    await rec(p, 'deslizar na fileira de pílulas não troca de aba', (await loc(p)) === '/', await loc(p));
    await rec(p, 'deslizar sem erro no console', errosApp(p, m).length === 0, errosApp(p, m));
    await fechar(p);
  }
  {
    // Folha antiga de estado local (fixa, sem role=dialog): "Criar turnê" em /tours. Deslizar não troca de aba.
    const p = await novaPagina({ largura: 390, toque: true });
    await ir(p, '/tours', 2500);
    await p.locator('#app-scroll button', { hasText: /^Criar$/ }).first().click(); await p.waitForTimeout(900);
    const folha = () => p.getByText('Planeje sua turnê').isVisible();
    const aberta = await folha();
    await deslizar(p, 300, 420, -120, 4);
    await rec(p, '/tours com "Criar turnê" aberta: deslizar 120 px não troca de aba e a folha fica', aberta && (await loc(p)) === '/tours' && (await folha()), { aberta, url: await loc(p) });
    await fechar(p);
  }
  {
    // Reduzir movimento: o deslize troca de aba igual (só a opacidade de sempre na troca de tela).
    const p = await novaPagina({ largura: 390, toque: true, reduzir: true });
    await abrirInicio(p, 1500);
    const pt = await pontoLivre(p);
    if (pt) await deslizar(p, pt.x + 80, pt.y, -160, 8);
    await rec(p, 'reduzir movimento: deslizar troca para a Empire TV', (await loc(p)) === '/tv', await loc(p));
    await fechar(p);
  }
  {
    // Sala da TV aberta (?sala=): sem fileira, deslizar não troca de aba.
    const p = await novaPagina({ largura: 390, toque: true });
    await ir(p, '/tv?sala=7', 2500);
    const antes = await loc(p);
    await deslizar(p, 300, 400, -160, 6);
    await rec(p, 'na sala da TV deslizar não troca de aba', (await loc(p)) === antes && antes.startsWith('/tv?sala='), { antes, depois: await loc(p) });
    await fechar(p);
  }

  /** Rola o elemento interno da tela (com os dados simulados pode faltar altura: um espaçador garante a rolagem). */
  const rolarTela = (y) => {
    const e = document.querySelector('[data-rolagem-tela]');
    if (!e) return null;
    if (e.scrollHeight - e.clientHeight < y) { const d = document.createElement('div'); d.style.height = `${y + 200}px`; e.appendChild(d); }
    e.scrollTop = y;
    return e.scrollTop;
  };
  for (const w of [390, 1300]) {
    // Tocar na aba ativa sobe Charts e a TV (o elemento interno que rola).
    const p = await novaPagina({ largura: w, altura: 600 });
    await ir(p, '/charts', 2500);
    const m = p.erros.length;
    const rolarCharts = await p.evaluate(rolarTela, 400);
    await p.locator('nav[aria-label="Abas"] a[href="/charts"]').first().click(); await p.waitForTimeout(1200);
    const topoCharts = await p.evaluate(() => document.querySelector('[data-rolagem-tela]')?.scrollTop);
    await rec(p, `${w}px tocar em Charts com Charts rolado → topo`, rolarCharts > 0 && topoCharts === 0 && (await loc(p)) === '/charts', { rolarCharts, topoCharts });
    await ir(p, '/tv', 2500);
    const rolarTv = await p.evaluate(rolarTela, 300);
    await p.locator('nav[aria-label="Abas"] a[href="/"]').first().click(); await p.waitForTimeout(1200);
    const topoTv = await p.evaluate(() => document.querySelector('[data-rolagem-tela]')?.scrollTop);
    await rec(p, `${w}px tocar em Início com a TV rolada → topo (fica na TV)`, rolarTv > 0 && topoTv === 0 && (await loc(p)) === '/tv', { rolarTv, topoTv, url: await loc(p) });
    await rec(p, `${w}px sem erro no console`, errosApp(p, m).length === 0, errosApp(p, m));
    await fechar(p);
  }
  {
    const p = await novaPagina({ largura: 390, beta: { modo: 'todos', versao: 'anterior', boasVindasVistas: true } });
    await ir(p, '/charts', 2000);
    const c = await p.locator('[data-rolagem-tela]').count();
    await ir(p, '/tv', 2000);
    const t = await p.locator('[data-rolagem-tela]').count();
    await rec(p, 'versão anterior: Charts e TV sem data-rolagem-tela', c === 0 && t === 0, { c, t });
    await fechar(p);
  }

  for (const w of [390, 1300]) {
    // "Post no Social" estando em News: o composer abre sobre o Feed.
    const p = await novaPagina({ largura: w, dados: PERFIS });
    await ir(p, '/social', 2500);
    const m = p.erros.length;
    await p.locator('button[aria-pressed]', { hasText: /^News$/ }).first().click(); await p.waitForTimeout(600);
    const emNews = await p.locator('button[aria-pressed="true"]', { hasText: /^News$/ }).count();
    await abrirCriar(p, w);
    await p.click('[data-criar="post"]'); await p.waitForTimeout(2200);
    const feed = await p.locator('button[aria-pressed="true"]', { hasText: /^Feed$/ }).count();
    await rec(p, `${w}px "Post no Social" estando em News abre o composer no Feed`, emNews === 1 && feed === 1 && /Lançar Hype/i.test(await txt(p)), { emNews, feed, url: await loc(p) });
    await rec(p, `${w}px Post no Social: sem erro no console`, errosApp(p, m).length === 0, errosApp(p, m));
    await fechar(p);
  }
}

// =================================================================== fixos (Task 10)
if (quer('fixos')) {
  secao = 'Fixos e movimento';
  const caixaDe = (p, sel) => p.evaluate((sel) => { const e = typeof sel === 'string' ? document.querySelector(sel) : null; if (!e) return null; const r = e.getBoundingClientRect(); return { left: Math.round(r.left), top: Math.round(r.top), bottom: Math.round(r.bottom), right: Math.round(r.right) }; }, sel);
  /** Caixas da barra de abas, do mini player/barra do computador e da barra/trilho lateral (o que existir). */
  const casca = (p) => p.evaluate(() => {
    const cx = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width && r.height ? { left: Math.round(r.left), top: Math.round(r.top), bottom: Math.round(r.bottom), right: Math.round(r.right) } : null; };
    return { nav: cx(document.querySelector('nav[aria-label="Abas"].fixed')), player: cx(document.querySelector('[data-player-beta]')), lateral: cx(document.querySelector('aside')) };
  });
  /** `a` não encosta em cima de `b` (a acima de b, ou sem sobreposição horizontal). */
  const acimaDe = (a, b) => !b || !a || a.bottom <= b.top || a.right <= b.left || a.left >= b.right;
  /** Folga vertical entre `a` (em cima) e `b`; sem sobreposição horizontal não há conflito (Infinity). */
  const folga = (a, b) => (!b || a.right <= b.left || a.left >= b.right ? Infinity : b.top - a.bottom);
  /** Botão flutuante (＋) da tela: o fixo com size-14 dentro do #app-scroll. */
  const fab = (p) => p.evaluate(() => {
    const e = [...document.querySelectorAll('#app-scroll button.fixed.size-14')].find((x) => x.getBoundingClientRect().width > 0);
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { left: Math.round(r.left), top: Math.round(r.top), bottom: Math.round(r.bottom), right: Math.round(r.right), base: Math.round(innerHeight - r.bottom) };
  });
  const barraAlbum = (p) => p.evaluate(() => {
    const e = document.querySelector('iframe[title="player"]')?.closest('.fixed');
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { left: Math.round(r.left), top: Math.round(r.top), bottom: Math.round(r.bottom), right: Math.round(r.right), base: Math.round(innerHeight - r.bottom) };
  });
  const tocarAlbum = async (p) => { await p.locator('li', { hasText: 'Primeira' }).locator('button').first().click(); await p.waitForTimeout(700); };

  for (const w of [390, 768, 1300]) {
    for (const comPlayer of [false, true]) {
      const { page: p } = await abrirPagina(b, { largura: w, perfil: 'admin', beta: BETA, dados: { ...DADOS_INICIO, ...DADOS_PLAYER, ...DADOS_ALBUM } });
      const m = p.erros.length;
      const rot = `${w}px ${comPlayer ? 'com o player' : 'sem player'}`;
      if (comPlayer) await tocarFaixa(p, BASE);
      for (const [rota, nome] of [['/social', 'Social'], ['/acervo', 'Imprensa']]) {
        if (comPlayer) await irNoApp(p, rota, 2500); else { await p.goto(BASE + rota); await p.waitForTimeout(2500); }
        const f = await fab(p);
        const c = await casca(p);
        // Task 10b: no computador o ＋ do Social some (protótipo `.fab{display:none}` ≥ 1000 px; o post sai pelo Criar).
        if (nome === 'Social' && w >= 1000) { await rec(p, `${rot}: ＋ do Social escondido no computador`, f === null, f); continue; }
        await rec(p, `${rot}: ＋ do ${nome} acima da barra de abas e do player, ≥ 16 px de folga`, f && folga(f, c.nav) >= 16 && folga(f, c.player) >= 16 && f.base >= 16, { f, c });
      }
      if (comPlayer) await irNoApp(p, '/album/a1', 2500); else { await p.goto(BASE + '/album/a1'); await p.waitForTimeout(2500); }
      await tocarAlbum(p);
      const a = await barraAlbum(p);
      const c = await casca(p);
      const esq = w < 700 ? 0 : w < 1000 ? 92 : 240;
      await rec(p, `${rot}: barra do álbum acima da barra de abas, fora do trilho/barra lateral (left ${esq})`, a && acimaDe(a, c.nav) && a.left === esq && a.right === w, { a, c });
      if (comPlayer) await rec(p, `${rot}: barra do álbum não fica por baixo do player`, a && acimaDe(a, c.player), { a, c });
      await rec(p, `${rot}: sem erro no console`, errosApp(p, m).length === 0, errosApp(p, m));
      await fechar(p);
    }
  }

  /** Grava, a cada quadro, o deslocamento lateral da raiz da tela empilhada (null = ainda não existe). */
  const gravarDeslize = (p) => p.evaluate(() => {
    // A raiz da tela de agora (se houver) não conta: só a que vai montar.
    document.querySelectorAll('[data-entrada-empilhada]').forEach((e) => e.setAttribute('data-teste-velha', ''));
    window.__deslize = [];
    const t0 = performance.now();
    const passo = () => {
      const e = document.querySelector('[data-entrada-empilhada]:not([data-teste-velha])');
      const tf = e ? getComputedStyle(e).transform : null;
      const tx = !e ? null : tf === 'none' ? 0 : new DOMMatrixReadOnly(tf).m41;
      window.__deslize.push({ t: Math.round(performance.now() - t0), tx, op: e ? Number(getComputedStyle(e).opacity) : null });
      if (performance.now() - t0 < 1500) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  });
  /** Resumo: maior deslocamento, duração do deslize (do 1º quadro com a raiz até o 1º com tx 0) e se terminou em `none`.
   *  O 1º quadro pode já vir adiantado (a montagem da tela segura alguns quadros): por isso 75 % e 0,18 s no mínimo. */
  const lerDeslize = async (p) => {
    await p.waitForTimeout(1600);
    return p.evaluate(() => {
      const q = window.__deslize.filter((x) => x.tx !== null);
      if (!q.length) return null;
      const fim = q.find((x) => Math.abs(x.tx) < 0.5);
      const e = document.querySelector('[data-entrada-empilhada]:not([data-teste-velha])');
      return { max: Math.round(Math.max(...q.map((x) => x.tx))), primeiro: Math.round(q[0].tx), dur: fim ? (fim.t - q[0].t) / 1000 : null, opMin: Math.min(...q.map((x) => x.op)), final: getComputedStyle(e).transform, largura: Math.round(e.getBoundingClientRect().width) };
    });
  };
  for (const w of [390, 768, 1300]) {
    const p = await novaPagina({ largura: w });
    await p.goto(BASE + '/'); await p.waitForTimeout(2000);
    const m = p.erros.length;
    // Meu Império pelo ícone do perfil (navegação normal, sem recarregar).
    await gravarDeslize(p);
    await p.locator('header a[href="/perfil"]').first().click();
    let d = await lerDeslize(p);
    await rec(p, `${w}px Meu Império entra da direita (x 100% → 0 em 0,25–0,3 s) e termina sem transform`, d && d.max >= d.largura * 0.75 && d.dur >= 0.18 && d.dur <= 0.34 && d.final === 'none', d);
    // Como usar pela linha do Meu Império.
    const linha = p.locator('#app-scroll a[href="/tutorial"]').first();
    await linha.scrollIntoViewIfNeeded();
    await gravarDeslize(p);
    await linha.click();
    d = await lerDeslize(p);
    await rec(p, `${w}px Como usar entra da direita (0,25–0,3 s) e termina sem transform`, d && d.max >= d.largura * 0.75 && d.dur >= 0.18 && d.dur <= 0.34 && d.final === 'none', d);
    // Voltar ao Meu Império: a tela já existia, aparece sem deslizar.
    await gravarDeslize(p);
    await p.goBack();
    d = await lerDeslize(p);
    await rec(p, `${w}px voltar ao Meu Império: sem deslize`, d && d.max === 0 && (await loc(p)) === '/perfil', d);
    await rec(p, `${w}px telas empilhadas: sem rolagem lateral e sem erro no console`, (await semRolagemH(p)) && errosApp(p, m).length === 0, errosApp(p, m));
    await fechar(p);
  }
  {
    // Como usar: a rolagem e os temas guardados sobrevivem ao deslize (ir a um "Abrir …", voltar, recarregar).
    const p = await novaPagina({ largura: 390 });
    await p.goto(BASE + '/perfil'); await p.waitForTimeout(2000);
    const linha = p.locator('#app-scroll a[href="/tutorial"]').first();
    await linha.scrollIntoViewIfNeeded(); await linha.click(); await p.waitForTimeout(1500);
    const tema = p.locator('[data-tutorial-beta] details').nth(8);
    await tema.locator('summary').click(); await p.waitForTimeout(600);
    const botao = tema.locator('button', { hasText: 'Abrir' });
    await botao.scrollIntoViewIfNeeded(); await p.waitForTimeout(500);
    const rolagem = () => p.evaluate(() => document.getElementById('app-scroll').scrollTop);
    const antes = await rolagem();
    await botao.click(); await p.waitForTimeout(1300);
    await p.goBack(); await p.waitForTimeout(1500);
    const depois = await rolagem();
    await rec(p, 'Como usar: ir a um "Abrir …" e voltar mantém a rolagem', antes > 100 && Math.abs(depois - antes) <= 4, { antes, depois });
    await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
    const recarregado = await rolagem();
    const d = await p.evaluate(() => getComputedStyle(document.querySelector('[data-entrada-empilhada]')).transform);
    await rec(p, 'Como usar: recarregar (entra deslizando) devolve a mesma rolagem', Math.abs(recarregado - antes) <= 4 && d === 'none', { antes, recarregado, d });
    await fechar(p);
  }
  {
    // Reduzir movimento: só opacidade (≤ 0,15 s), sem deslize.
    const p = await novaPagina({ largura: 390, reduzir: true });
    await p.goto(BASE + '/'); await p.waitForTimeout(2000);
    await gravarDeslize(p);
    await p.locator('header a[href="/perfil"]').first().click();
    const d = await lerDeslize(p);
    const dur = await p.evaluate(() => { const q = window.__deslize.filter((x) => x.op !== null); const fim = q.find((x) => x.op >= 0.999); return fim ? (fim.t - q[0].t) / 1000 : null; });
    await rec(p, 'reduzir movimento: Meu Império sem deslize, só opacidade em ≤ 0,15 s', d && d.max === 0 && d.opMin < 0.5 && dur !== null && dur <= 0.2, { ...d, dur });
    await fechar(p);
  }

  /** Arrasta a alça da folha Criar de lado, rápido, com o mouse; devolve o maior ângulo visto durante e o ângulo depois de soltar. */
  async function arrastarFolha(p, dx) {
    const alca = await p.locator('[role=dialog][aria-label="Criar"] [data-folha-alca]').boundingBox();
    const x = alca.x + alca.width / 2; const y = alca.y + alca.height / 2;
    const angulo = () => p.evaluate(() => { const tf = getComputedStyle(document.querySelector('[role=dialog][aria-label="Criar"]')).transform; if (tf === 'none') return 0; const mm = new DOMMatrixReadOnly(tf); return Math.round(Math.atan2(mm.m12, mm.m11) * 180 / Math.PI * 10) / 10; });
    await p.mouse.move(x, y); await p.mouse.down();
    let max = 0;
    for (let i = 1; i <= 12; i++) { await p.mouse.move(x + (dx * i) / 12, y + 2, { steps: 1 }); await p.waitForTimeout(16); const a = await angulo(); if (Math.abs(a) > Math.abs(max)) max = a; }
    await p.mouse.up();
    await p.waitForTimeout(700);
    return { max, depois: await angulo(), aberta: await p.locator('[role=dialog][aria-label="Criar"]').count() };
  }
  for (const w of [390, 1300]) {
    const p = await novaPagina({ largura: w });
    await p.goto(BASE + '/'); await p.waitForTimeout(2000);
    const m = p.erros.length;
    if (w < 1000) await p.click('header button[aria-label="Criar"]'); else await p.locator('aside button', { hasText: 'Criar' }).first().click();
    await p.waitForSelector('[role=dialog][aria-label="Criar"]'); await p.waitForTimeout(500);
    const origem = () => p.evaluate(() => document.querySelector('[role=dialog][aria-label="Criar"]')?.style.transformOrigin ?? null);
    const origemAbertura = await origem();
    const dir = await arrastarFolha(p, 160);
    await rec(p, `${w}px folha Criar arrastada de lado para a direita inclina (> 2°, ≤ 8°) e volta a 0° ao soltar, sem fechar`, dir.max > 2 && dir.max <= 8 && dir.depois === 0 && dir.aberta === 1, dir);
    const esq = await arrastarFolha(p, -160);
    await rec(p, `${w}px para a esquerda inclina para o outro lado`, esq.max < -2 && esq.max >= -8 && esq.depois === 0, esq);
    // Task 10b: depois de um arrasto curto que não fecha, fechar pelo ✕ volta para o botão que abriu (não para o dedo).
    const arrastada = await origem();
    await p.locator('[role=dialog][aria-label="Criar"] button[aria-label="Fechar"]').click();
    await p.waitForTimeout(30);
    const fechando = await origem();
    await rec(p, `${w}px arrastar pouco, soltar e fechar no ✕: a folha volta à origem do gatilho`, !!origemAbertura && arrastada !== origemAbertura && fechando === origemAbertura, { origemAbertura, arrastada, fechando });
    await rec(p, `${w}px inclinar sem erro no console`, errosApp(p, m).length === 0, errosApp(p, m));
    await fechar(p);
  }
  {
    const p = await novaPagina({ largura: 390, reduzir: true });
    await p.goto(BASE + '/'); await p.waitForTimeout(2000);
    await p.click('header button[aria-label="Criar"]');
    await p.waitForSelector('[role=dialog][aria-label="Criar"]'); await p.waitForTimeout(500);
    const r = await arrastarFolha(p, 160);
    await rec(p, 'reduzir movimento: a folha não inclina', r.max === 0 && r.depois === 0, r);
    await fechar(p);
  }
  {
    // Versão anterior: os ＋ e a barra do álbum como hoje (bottom-24 / bottom-20 inset-x-0, sem style).
    const p = await novaPagina({ largura: 390, beta: { modo: 'todos', versao: 'anterior', boasVindasVistas: true }, dados: DADOS_ALBUM });
    const r = {};
    for (const rota of ['/social', '/acervo']) {
      await p.goto(BASE + rota); await p.waitForTimeout(2500);
      r[rota] = await p.evaluate(() => { const e = document.querySelector('#app-scroll button.fixed.size-14'); return e && { classe: e.classList.contains('bottom-24'), style: e.getAttribute('style') }; });
    }
    await p.goto(BASE + '/album/a1'); await p.waitForTimeout(2500); await tocarAlbum(p);
    r.album = await p.evaluate(() => { const e = document.querySelector('iframe[title="player"]')?.closest('.fixed'); return e && { classe: e.className.includes('bottom-20 inset-x-0'), style: e.getAttribute('style') }; });
    r.perfil = await (async () => { await p.goto(BASE + '/perfil'); await p.waitForTimeout(2000); return p.locator('[data-entrada-empilhada]').count(); })();
    await rec(p, 'versão anterior: ＋ e barra do álbum sem style novo; /perfil sem a raiz que desliza', Object.values(r).slice(0, 3).every((x) => x && x.classe && x.style === null) && r.perfil === 0, r);
    await fechar(p);
  }
}

// =================================================================== Awards (Task 13)
// /awards e /awards/$nome como telas empilhadas do protótipo (`awardsAll()` e `award(id)`): cabeçalho,
// grade, pôsteres, voltar estrito (índice e tamanho do histórico), estados, movimento e versão anterior.
if (quer('awards')) {
  secao = 'Awards';
  const PREM = '/?aba=premiacoes';
  const NOMES = ['VMA', 'Empire Music Awards', 'Grammy Empire', 'BET Empire', 'Latin Empire', 'Brit Empire'];
  const hist = (p) => p.evaluate(() => ({ url: decodeURIComponent(location.pathname + location.search), n: history.length, i: history.state?.__TSR_index ?? null }));
  const cab = (p) => p.evaluate(() => {
    const h = document.querySelector('header');
    // Título sem as cópias aria-hidden do TextoTroca (medidor e o texto que sai).
    const t = h?.querySelector('h1')?.cloneNode(true); t?.querySelectorAll('[aria-hidden="true"]').forEach((e) => e.remove());
    return { voltar: h?.querySelector('button')?.textContent?.trim(), titulo: t?.textContent?.trim() };
  });
  async function abrirPremAw(p, ms = 1800) { await p.goto(BASE + PREM); await p.waitForSelector('[data-premiacoes]', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(ms); }
  const esperarGrade = (p) => p.waitForSelector('[data-awards-beta][data-estado="ok"] a', { timeout: 8000 }).catch(() => {});
  const esperarDetalhe = (p) => p.getByText('Vencedor').first().waitFor({ timeout: 8000 }).catch(() => {});
  const medirGrade = (p) => p.evaluate(() => {
    const raiz = document.querySelector('[data-awards-beta]');
    const header = document.querySelector('header').getBoundingClientRect();
    const grade = raiz?.querySelector('.grid');
    const posters = [...(raiz?.querySelectorAll('a[href^="/awards/"]') ?? [])];
    const barra = [...document.querySelectorAll('nav[aria-label="Abas"]')].some((n) => { const r = n.getBoundingClientRect(); return r.height > 0 && r.bottom >= innerHeight - 2 && r.width >= innerWidth * 0.5; });
    // Nome do pôster: inteiro (sem "…", sem passar da caixa do pôster nem do topo dele).
    const cortados = posters.filter((a) => { const b = a.querySelector('b'); const rb = b.getBoundingClientRect(); const ra = a.getBoundingClientRect(); return b.scrollWidth > b.clientWidth + 1 || /…$/.test(b.textContent) || rb.top < ra.top + 4 || rb.right > ra.right + 0.5; }).map((a) => a.textContent);
    const pequenos = [...(raiz?.querySelectorAll('a, button') ?? [])].map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((x) => x.w < 44 || x.h < 44);
    const sub = raiz?.querySelector('p');
    return {
      sub: sub?.textContent.trim(), subFonte: sub && getComputedStyle(sub).fontSize, subTopo: sub && Math.round(sub.getBoundingClientRect().top - header.bottom),
      colunas: grade ? getComputedStyle(grade).gridTemplateColumns.split(' ').length : 0, gap: grade && getComputedStyle(grade).columnGap,
      nomes: posters.map((a) => a.textContent.trim()), cortados, pequenos, barra,
      inicioMarcado: [...document.querySelectorAll('nav[aria-label="Abas"] [aria-current="page"], aside [aria-current="page"]')].some((e) => /Início/.test(e.textContent)),
      raio: posters[0] && getComputedStyle(posters[0]).borderTopLeftRadius,
      proporcao: posters[0] && Math.round((posters[0].getBoundingClientRect().height / posters[0].getBoundingClientRect().width) * 100) / 100,
    };
  });
  const COLUNAS = { 390: 2, 768: 3, 1300: 4 };

  for (const w of [390, 768, 1300]) {
    for (const como of ['‹', 'goBack']) {
      if (w === 768 && como === 'goBack') continue;
      const p = await novaPagina({ largura: w });
      await abrirPremAw(p);
      const m0 = p.erros.length;
      const h0 = await hist(p);
      // Início › Premiações › "Ver todos".
      await p.locator('[data-secao="awards"] a:has-text("Ver todos")').click();
      await esperarGrade(p); await p.waitForTimeout(600);
      const h1 = await hist(p);
      const c1 = await cab(p);
      const g = await medirGrade(p);
      if (como === '‹') {
        await rec(p, `${w}px "Ver todos" → /awards (uma entrada nova): "‹ Início" + "Awards"`, h1.url === '/awards' && h1.i === h0.i + 1 && h1.n === h0.n + 1 && c1.voltar === 'Início' && c1.titulo === 'Awards', { h0, h1, c1 });
        if (w < 700) await rec(p, `${w}px celular: sem a barra de abas (tela empilhada)`, !g.barra, g);
        else await rec(p, `${w}px tablet/computador: trilho/barra lateral fica, com o Início marcado`, (await p.locator('nav[aria-label="Abas"], aside[aria-label="Navegação"]').count()) > 0 && g.inicioMarcado, g);
        await rec(p, `${w}px texto de apoio do protótipo (13 px), logo abaixo do cabeçalho`, g.sub === 'Histórico completo de vencedores e indicados de cada premiação.' && g.subFonte === '13px' && g.subTopo >= 8 && g.subTopo <= 24, g);
        await rec(p, `${w}px grade com os 6 pôsteres em ${COLUNAS[w]} colunas, gap 12, raio 24, 4:5`, g.colunas === COLUNAS[w] && g.gap === '12px' && JSON.stringify(g.nomes) === JSON.stringify(NOMES) && g.raio === '24px' && g.proporcao === 1.25, g);
        await rec(p, `${w}px nomes das premiações inteiros`, g.cortados.length === 0, g.cortados);
        await rec(p, `${w}px alvos ≥ 44×44`, g.pequenos.length === 0, g.pequenos);
        await rec(p, `${w}px sem rolagem lateral`, await semRolagemH(p));
      }
      // Um pôster (o 2º) → detalhe empilhado com o nome da premiação.
      await p.locator('[data-awards-beta] a').nth(1).click();
      await esperarDetalhe(p); await p.waitForTimeout(600);
      const h2 = await hist(p);
      const c2 = await cab(p);
      const d = await p.evaluate(() => {
        const header = document.querySelector('header').getBoundingClientRect();
        const raiz = document.querySelector('[data-entrada-empilhada]');
        const hero = raiz?.firstElementChild?.firstElementChild?.getBoundingClientRect();
        return { voltarProprio: !!raiz?.querySelector('button:has(svg.lucide-chevron-left)'), heroTopo: hero && Math.round(hero.top - header.bottom), h1: raiz?.querySelector('h1')?.textContent };
      });
      if (como === '‹') {
        await rec(p, `${w}px pôster → /awards/Empire Music Awards (uma entrada nova): "‹ Voltar" + o nome da premiação`, h2.url === '/awards/Empire Music Awards' && h2.i === h1.i + 1 && h2.n === h1.n + 1 && c2.voltar === 'Voltar' && c2.titulo === 'Empire Music Awards', { h2, c2 });
        await rec(p, `${w}px detalhe: conteúdo de hoje, sem o "‹" redondo da capa, nada por baixo do cabeçalho`, !d.voltarProprio && d.heroTopo >= 0 && d.heroTopo <= 1 && /EMPIRE MUSIC AWARDS|Empire Music Awards/.test(d.h1 ?? ''), d);
        await rec(p, `${w}px detalhe: sem rolagem lateral`, await semRolagemH(p));
      }
      const voltar = async () => { if (como === '‹') await p.locator('header button').first().click(); else await p.goBack(); };
      await voltar(); await esperarGrade(p); await p.waitForTimeout(800);
      const h3 = await hist(p);
      const c3 = await cab(p);
      await rec(p, `${w}px ${como}: do detalhe volta UMA entrada aos Awards (mesmo índice, sem entrada nova), "‹ Início"`, h3.url === '/awards' && h3.i === h1.i && h3.n === h2.n && c3.voltar === 'Início' && c3.titulo === 'Awards', { h1, h2, h3, c3 });
      await voltar(); await p.waitForSelector('[data-premiacoes]', { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(800);
      const h4 = await hist(p);
      await rec(p, `${w}px ${como}: dos Awards volta à aba Premiações (${PREM}, índice do início)`, h4.url === PREM && h4.i === h0.i && h4.n === h2.n && (await p.locator('[data-premiacoes]').count()) === 1, h4);
      await rec(p, `${w}px ${como}: 0 erro de console`, errosApp(p, m0).length === 0, errosApp(p, m0));
      await fechar(p);
    }
  }

  for (const w of [390, 1300]) {
    for (const como of ['‹', 'goBack']) {
      // Pôster do Início › Premiações direto ao detalhe.
      const p = await novaPagina({ largura: w });
      await abrirPremAw(p);
      const m0 = p.erros.length;
      const h0 = await hist(p);
      await p.locator('[data-secao="awards"] a[href^="/awards/"]').first().click();
      await esperarDetalhe(p); await p.waitForTimeout(600);
      const h1 = await hist(p);
      const c1 = await cab(p);
      await rec(p, `${w}px ${como}: pôster do Início → /awards/VMA com "‹ Início" + "VMA"`, h1.url === '/awards/VMA' && h1.i === h0.i + 1 && c1.voltar === 'Início' && c1.titulo === 'VMA', { h0, h1, c1 });
      if (como === '‹') await p.locator('header button').first().click(); else await p.goBack();
      await p.waitForSelector('[data-premiacoes]', { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(800);
      const h2 = await hist(p);
      await rec(p, `${w}px ${como}: volta à aba Premiações (mesmo índice, sem entrada nova)`, h2.url === PREM && h2.i === h0.i && h2.n === h1.n, h2);
      await rec(p, `${w}px ${como}: 0 erro de console`, errosApp(p, m0).length === 0, errosApp(p, m0));
      await fechar(p);
    }
  }

  for (const caminho of ['/awards', '/awards/VMA']) {
    // Aberto direto: "‹ Início" vai à aba Premiações.
    const p = await novaPagina({ largura: 390 });
    await p.goto(BASE + caminho); await p.waitForTimeout(2200);
    const c = await cab(p);
    await p.locator('header button').first().click(); await p.waitForTimeout(1500);
    await rec(p, `${caminho} aberto direto: "‹ Início" vai a ${PREM}`, c.voltar === 'Início' && (await loc(p)) === PREM && (await p.locator('[data-premiacoes]').count()) === 1, { c, url: await loc(p) });
    await fechar(p);
  }

  {
    // Entra deslizando da direita (EntradaEmpilhada) e termina sem transform; reduzir movimento = só opacidade 0,15 s.
    for (const reduzir of [false, true]) {
      const p = await novaPagina({ largura: 390, reduzir });
      await abrirPremAw(p, 1200);
      await p.locator('[data-secao="awards"] a:has-text("Ver todos")').click(); await p.waitForTimeout(150);
      const a1 = await p.evaluate(() => document.querySelector('[data-entrada-empilhada]')?.style.animation ?? '');
      await esperarGrade(p); await p.waitForTimeout(500);
      await p.locator('[data-awards-beta] a').first().click(); await p.waitForTimeout(150);
      const a2 = await p.evaluate(() => document.querySelector('[data-entrada-empilhada]')?.style.animation ?? '');
      await p.waitForTimeout(800);
      const tf = await p.evaluate(() => getComputedStyle(document.querySelector('[data-entrada-empilhada]')).transform);
      if (!reduzir) await rec(p, 'Awards e detalhe entram da direita e terminam sem transform', /casca-entrar-direita/.test(a1) && /casca-entrar-direita/.test(a2) && tf === 'none', { a1, a2, tf });
      else await rec(p, 'reduzir movimento: Awards e detalhe só com opacidade ≤ 0,15 s', [a1, a2].every((a) => /casca-aparecer/.test(a) && /\b0\.15s\b/.test(a) && !/entrar-direita/.test(a)), { a1, a2 });
      await fechar(p);
    }
  }

  {
    // Estados: carregando (esqueleto no formato), erro ("Tentar de novo" lê de novo), vazio (frase + ação).
    const p = await novaPagina({ largura: 390, atrasar: { '/api/awards': 4000 } });
    await p.goto(BASE + '/awards'); await p.waitForTimeout(1500);
    const car = await p.evaluate(() => ({ estado: document.querySelector('[data-awards-beta]')?.dataset.estado, esq: document.querySelectorAll('[data-awards-beta] [aria-hidden="true"] .aspect-\\[4\\/5\\]').length }));
    await rec(p, 'carregando: esqueleto de pôsteres 4:5', car.estado === 'carregando' && car.esq === 6, car);
    await fechar(p);
    const e = await novaPagina({ largura: 390, falhar: ['/api/awards'] });
    await e.goto(BASE + '/awards'); await e.waitForTimeout(2000);
    const temErro = await e.locator('[data-awards-beta] button', { hasText: /Tentar (de novo|novamente)/ }).count();
    e.falhar.clear();
    if (temErro) { await e.locator('[data-awards-beta] button', { hasText: /Tentar (de novo|novamente)/ }).click(); await esperarGrade(e); await e.waitForTimeout(500); }
    await rec(e, 'erro: "Tentar de novo", que lê de novo e mostra a grade', temErro === 1 && (await medirGrade(e)).nomes.length === 6, { temErro });
    await fechar(e);
    const v = await novaPagina({ largura: 390, dados: { '/api/awards': { success: true, data: [] } } });
    await v.goto(BASE + '/awards'); await v.waitForTimeout(2000);
    const t = await v.locator('[data-awards-beta]').innerText();
    await v.locator('[data-awards-beta] a', { hasText: 'Ver premiações abertas' }).click({ timeout: 5000 }).catch(() => {});
    await v.waitForTimeout(1200);
    await rec(v, 'vazio: frase + "Ver premiações abertas" (vai à aba Premiações)', /Nenhum award cadastrado ainda\./.test(t) && (await loc(v)) === PREM, { t, url: await loc(v) });
    await fechar(v);
  }

  {
    // Vindo do Início › Premiações, a vitrine não lê /api/awards de novo (mesma chave de consulta).
    const p = await novaPagina({ largura: 390 });
    let leituras = 0;
    p.on('request', (r) => { if (new URL(r.url()).pathname === '/api/awards') leituras++; });
    await abrirPremAw(p);
    await p.locator('[data-secao="awards"] a:has-text("Ver todos")').click(); await esperarGrade(p); await p.waitForTimeout(800);
    await rec(p, 'Início › Premiações → Awards: /api/awards lido uma vez só (sem leitura nova)', leituras === 1, { leituras });
    await fechar(p);
  }

  {
    // Nome longo: o pôster quebra em linhas (inteiro); o título do cabeçalho corta com "…" e mostra o começo legível.
    const LONGO = 'Prêmio Internacional da Música Independente Brasileira';
    const p = await novaPagina({ largura: 320, dados: { '/api/awards': { success: true, data: [{ nome: LONGO, foto: '' }, { nome: 'VMA', foto: '' }] } } });
    await p.goto(BASE + '/awards'); await esperarGrade(p); await p.waitForTimeout(600);
    const g = await medirGrade(p);
    await p.locator('[data-awards-beta] a').first().click(); await p.waitForTimeout(1500);
    const t = { ...(await cab(p)), w: await p.evaluate(() => Math.round(document.querySelector('header h1').getBoundingClientRect().width)) };
    await rec(p, '320px nome longo: inteiro no pôster; no cabeçalho, ≥ 180 px de título visível', g.cortados.length === 0 && t.titulo === LONGO && t.w >= 180, { cortados: g.cortados, t });
    await rec(p, '320px nome longo: sem rolagem lateral', await semRolagemH(p));
    await fechar(p);
  }

  {
    // Versão anterior: as telas de hoje (cabeçalho próprio, "‹" redondo; o do detalhe vai a /awards).
    const p = await novaPagina({ largura: 390, beta: { modo: 'todos', versao: 'anterior', boasVindasVistas: true } });
    await p.goto(BASE + '/awards'); await p.waitForTimeout(2000);
    const r = await p.evaluate(() => ({ raiz: document.querySelectorAll('[data-entrada-empilhada], [data-awards-beta]').length, h1: document.querySelector('#app-scroll h1')?.textContent.trim(), redondo: !!document.querySelector('#app-scroll header button:has(svg.lucide-chevron-left)') }));
    await rec(p, 'versão anterior: /awards de hoje (título "Awards" na página, "‹" redondo), nada do Beta', r.raiz === 0 && r.h1 === 'Awards' && r.redondo, r);
    await p.goto(BASE + '/awards/VMA'); await p.waitForTimeout(2000);
    const r2 = await p.evaluate(() => ({ raiz: document.querySelectorAll('[data-entrada-empilhada]').length, redondo: !!document.querySelector('#app-scroll button:has(svg.lucide-chevron-left)') }));
    await p.locator('#app-scroll button:has(svg.lucide-chevron-left)').first().click({ timeout: 5000 }).catch(() => {}); await p.waitForTimeout(1200);
    await rec(p, 'versão anterior: /awards/VMA com o "‹" redondo da capa, que vai a /awards', r2.raiz === 0 && r2.redondo && (await loc(p)) === '/awards', { r2, url: await loc(p) });
    await fechar(p);
  }
}

// =================================================================== ponto (Task 10b)
if (quer('ponto')) {
  secao = 'Ponto';
  const RESUMO = 'Saldo: 60.000 pontos · distribuídos 83%'; // DADOS_PONTO: textos da coluna F como na planilha
  const LINHAS = [['Distribuir pontos', '/ponto/distribuir'], ['Aplicar playlists', '/ponto/playlists'], ['O que vale ponto', '/ponto/valores']];
  const RAIZ = '[data-entrada-empilhada]';
  const medirPonto = (p) => p.evaluate((RAIZ) => {
    const raiz = document.querySelector(RAIZ);
    const header = document.querySelector('header');
    const barra = [...document.querySelectorAll('nav[aria-label="Abas"]')].some((n) => { const r = n.getBoundingClientRect(); return r.height > 0 && r.bottom >= innerHeight - 2 && r.width >= innerWidth * 0.5; });
    const links = raiz ? [...raiz.querySelectorAll('a, button')] : [];
    const pequenos = links.map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((x) => x.w < 44 || x.h < 44);
    // Títulos: o do cartão e os rótulos das 3 linhas (1º span do texto de cada linha).
    const titulos = raiz ? [raiz.querySelector('section b'), ...[...raiz.querySelectorAll('a')].map((a) => a.querySelector('span.flex-1 > span'))].filter(Boolean) : [];
    return {
      voltar: header?.querySelector('button')?.textContent?.trim(),
      titulo: header?.querySelector('h1')?.textContent?.trim(),
      barra,
      resumo: raiz?.querySelector('[data-ponto-resumo]')?.textContent?.replace(/\s+/g, ' ').trim(),
      artistas: raiz ? [...raiz.querySelectorAll('ul[aria-label="Seus artistas"] li')].map((li) => li.textContent.trim()) : [],
      linhas: raiz ? [...raiz.querySelectorAll('a')].map((a) => [a.querySelector('span.flex-1 > span')?.textContent, a.getAttribute('href')]) : [],
      cortados: titulos.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent),
      pequenos,
      sub: [...(raiz?.querySelectorAll('p') ?? [])].map((e) => e.textContent.trim()),
    };
  }, RAIZ);

  for (const w of [390, 768, 1300]) {
    const p = await novaPagina({ largura: w, dados: DADOS_PONTO });
    await abrirInicio(p, 1500);
    const m0 = p.erros.length;
    // Pelo atalho do Início (Para você › Pra fazer hoje), navegação de verdade.
    await linhasPraFazer(p).filter({ hasText: 'Distribuir seus pontos da semana' }).click();
    await p.waitForSelector('[data-ponto-resumo]', { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(800);
    const m = await medirPonto(p);
    await rec(p, `${w}px cabeçalho "‹ Início" + "Ponto"`, m.voltar === 'Início' && m.titulo?.includes('Ponto'), m);
    if (w < 700) await rec(p, `${w}px celular: sem a barra de abas (tela empilhada)`, !m.barra, m);
    else await rec(p, `${w}px tablet/computador: trilho/barra lateral fica`, (await p.locator('nav[aria-label="Abas"]').count()) > 0, m);
    await rec(p, `${w}px saldo e percentual batem com os dados (${RESUMO})`, m.resumo === RESUMO, m.resumo);
    await rec(p, `${w}px chips dos artistas vinculados`, JSON.stringify(m.artistas) === JSON.stringify(['AArtista Teste', 'NNova Valente']), m.artistas);
    await rec(p, `${w}px "O que você quer fazer?" e as 3 linhas na ordem`, m.sub.includes('O que você quer fazer?') && JSON.stringify(m.linhas) === JSON.stringify(LINHAS), m);
    await rec(p, `${w}px sem a nota do protótipo nem a saudação`, !(await p.locator(RAIZ, { hasText: 'continuam as de hoje' }).count()) && !(await p.locator(RAIZ, { hasText: 'Oi, ' }).count()));
    await rec(p, `${w}px títulos inteiros (sem "…")`, m.cortados.length === 0, m.cortados);
    await rec(p, `${w}px alvos ≥ 44×44`, m.pequenos.length === 0, m.pequenos);
    await rec(p, `${w}px sem rolagem lateral`, await semRolagemH(p));
    for (const [rotulo, destino] of LINHAS) {
      await p.locator(`${RAIZ} a`, { hasText: rotulo }).click();
      await p.waitForTimeout(1200);
      const ida = await loc(p);
      await p.goBack();
      await p.waitForSelector('[data-ponto-resumo]', { timeout: 8000 }).catch(() => {});
      await p.waitForTimeout(400);
      await rec(p, `${w}px "${rotulo}" → ${destino}; voltar volta ao Ponto`, ida === destino && (await loc(p)) === '/ponto', { ida, volta: await loc(p) });
    }
    await p.locator('header button').first().click(); await p.waitForTimeout(1200);
    await rec(p, `${w}px "‹ Início" volta ao Início`, (await loc(p)) === '/', await loc(p));
    await rec(p, `${w}px 0 erro de console`, errosApp(p, m0).length === 0, errosApp(p, m0));
    await fechar(p);
  }


  // Rodada 1: o "Voltar" das subtelas volta UMA entrada (não empilha outro /ponto). Estrito: índice e tamanho do histórico.
  const hist = (p) => p.evaluate(() => ({ url: decodeURIComponent(location.pathname + location.search), n: history.length, i: history.state?.__TSR_index ?? null }));
  const SUBTELAS = [
    ['Distribuir pontos', '/ponto/distribuir', '#app-scroll a[href="/ponto"]'],
    ['Aplicar playlists', '/ponto/playlists', '#app-scroll a[href="/ponto"]'],
    ['O que vale ponto', '/ponto/valores', '#app-scroll header button'],
  ];
  for (const w of [390, 1300]) {
    for (const [rotulo, destino, voltarSel] of SUBTELAS) {
      for (const como of ['‹', 'goBack']) {
        const p = await novaPagina({ largura: w, dados: DADOS_PONTO });
        await abrirInicio(p, 1500);
        const m0 = p.erros.length;
        const h0 = await hist(p);
        await linhasPraFazer(p).filter({ hasText: 'Distribuir seus pontos da semana' }).click();
        await p.waitForSelector('[data-ponto-resumo]', { timeout: 8000 }).catch(() => {});
        await p.waitForTimeout(600);
        const h1 = await hist(p);
        await p.locator(`${RAIZ} a`, { hasText: rotulo }).click(); await p.waitForTimeout(1200);
        const h2 = await hist(p);
        await p.locator(voltarSel).first().click();
        await p.waitForSelector('[data-ponto-resumo]', { timeout: 8000 }).catch(() => {});
        await p.waitForTimeout(800);
        const h3 = await hist(p);
        const rot = await p.evaluate(() => document.querySelector('header button')?.textContent?.trim());
        const ok3 = h2.url === destino && h3.url === '/ponto' && h3.i === h1.i && h3.n === h2.n;
        await rec(p, `${w}px ${rotulo}: "Voltar" da subtela volta UMA entrada ao Ponto (mesmo índice, sem entrada nova) e o "‹" diz Início`, ok3 && rot === 'Início', { h0, h1, h2, h3, rot });
        if (como === '‹') await p.locator('header button').first().click(); else await p.goBack();
        await p.waitForTimeout(1200);
        const h4 = await hist(p);
        await rec(p, `${w}px ${rotulo}: depois, ${como === '‹' ? 'o "‹"' : 'o voltar do navegador'} chega ao Início (não à subtela)`, h4.url === '/' && h4.i === h0.i, h4);
        await rec(p, `${w}px ${rotulo} (${como}): 0 erro de console`, errosApp(p, m0).length === 0, errosApp(p, m0));
        await fechar(p);
      }
    }
  }
  // Planilhas: o "Voltar" de dentro volta UMA entrada à subtela; depois o voltar do navegador chega ao Ponto.
  const PLANILHAS = [
    ['Distribuir pontos', '/ponto/distribuir', (p) => p.locator('#app-scroll button', { hasText: 'Manualmente' }).click(), '/ponto/distribuir/planilha'],
    ['Aplicar playlists', '/ponto/playlists', (p) => p.locator('#app-scroll a[href="/ponto/playlists/planilha"]').first().click(), '/ponto/playlists/planilha'],
  ];
  for (const w of [390, 1300]) {
    for (const [rotulo, subtela, abrir, planilha] of PLANILHAS) {
      const p = await novaPagina({ largura: w, dados: DADOS_PONTO });
      await p.goto(BASE + '/ponto'); await p.waitForSelector('[data-ponto-resumo]', { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(600);
      const m0 = p.erros.length;
      const h0 = await hist(p);
      await p.locator(`${RAIZ} a`, { hasText: rotulo }).click(); await p.waitForTimeout(1200);
      const h1 = await hist(p);
      await abrir(p); await p.waitForTimeout(1500);
      const h2 = await hist(p);
      await p.locator(`#app-scroll a[href="${subtela}"]`).first().click({ timeout: 8000 }).catch(() => {});
      await p.waitForTimeout(1200);
      const h3 = await hist(p);
      await rec(p, `${w}px planilha de ${rotulo}: "Voltar" volta UMA entrada a ${subtela} (mesmo índice, sem entrada nova)`, h2.url === planilha && h3.url === subtela && h3.i === h1.i && h3.n === h2.n, { h0, h1, h2, h3 });
      await p.goBack(); await p.waitForTimeout(1200);
      const h4 = await hist(p);
      await rec(p, `${w}px planilha de ${rotulo}: depois, voltar do navegador chega ao Ponto`, h4.url === '/ponto' && h4.i === h0.i, h4);
      await rec(p, `${w}px planilha de ${rotulo}: 0 erro de console`, errosApp(p, m0).length === 0, errosApp(p, m0));
      await fechar(p);
    }
  }
  // Task 12: a planilha de Distribuir lê o texto da coluna F ("U pontos utilizados de D pontos disponíveis.")
  // nas DUAS versões: disponível = D, utilizado = U (+ % da G), barra = U / (U + D). Nada passa da caixa.
  for (const versao of ['anterior', 'beta']) {
    for (const w of [390, 1300]) {
      const p = await novaPagina({ largura: w, dados: DADOS_PONTO, beta: { ...BETA, versao } });
      await p.goto(BASE + '/ponto/distribuir/planilha');
      await p.getByText('Faixa B').first().waitFor({ timeout: 15000 }).catch(() => {});
      await p.waitForTimeout(600);
      const m0 = p.erros.length;
      const lerCard = (musica) => p.evaluate((musica) => {
        const card = [...document.querySelectorAll('#app-scroll button')].find((b) => b.querySelector('h3')?.textContent === musica);
        if (!card) return null;
        const vazou = [...card.querySelectorAll('[data-ponto-disponivel], [data-ponto-utilizado]')].some((e) => {
          const caixa = e.parentElement.getBoundingClientRect(); const r = e.getBoundingClientRect();
          return e.scrollWidth > e.clientWidth + 1 || r.right > caixa.right + 0.5 || r.left < caixa.left - 0.5;
        });
        const barra = card.querySelector('[data-ponto-barra]');
        const fill = barra?.firstElementChild;
        return {
          disponivel: card.querySelector('[data-ponto-disponivel]')?.textContent.trim(),
          utilizado: card.querySelector('[data-ponto-utilizado]')?.textContent.replace(/\s+/g, ' ').trim(),
          barra: barra ? Math.round((fill.getBoundingClientRect().width / barra.getBoundingClientRect().width) * 100) : null,
          vazou,
        };
      }, musica);
      const brida = await lerCard('Faixa A');
      const eduarda = await lerCard('Faixa B');
      // "Vidro Quebrado" (F e G vazios) é de outro artista: troca o artista e volta.
      await p.locator('#app-scroll button', { hasText: 'Nova Valente' }).first().click(); await p.waitForTimeout(500);
      const semPontos = await lerCard('Vidro Quebrado');
      await p.locator('#app-scroll button', { hasText: 'Artista Teste' }).first().click(); await p.waitForTimeout(500);
      await rec(p, `${versao} ${w}px planilha Distribuir: "300.000 usados de 00" → disponível 0, utilizado 300.000 · 100%, barra 100%`, brida?.disponivel === '0' && brida.utilizado === '300.000 · 100%' && brida.barra === 100 && !brida.vazou, brida);
      await rec(p, `${versao} ${w}px planilha Distribuir: "00 usados de 60.000" → disponível 60.000, barra 0%`, eduarda?.disponivel === '60.000' && eduarda.utilizado === '0 · 0%' && eduarda.barra === 0 && !eduarda.vazou, eduarda);
      await rec(p, `${versao} ${w}px planilha Distribuir: F e G vazios → 0% e sem barra (como antes)`, semPontos?.disponivel === '0%' && semPontos.utilizado === '0%' && semPontos.barra === null, semPontos);
      await p.getByText('Faixa A').first().click(); await p.waitForTimeout(800);
      const det = await p.evaluate(() => {
        const d = document.querySelector('[data-ponto-disponivel]'); const u = document.querySelector('[data-ponto-utilizado]'); const pc = document.querySelector('[data-ponto-percentual]');
        const fora = (e) => { const c = e.parentElement.getBoundingClientRect(); const r = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 || r.right > c.right + 0.5; };
        return { disponivel: d?.textContent.trim(), utilizado: u?.textContent.trim(), percentual: pc?.textContent.trim(), vazou: [d, u, pc].filter(Boolean).some(fora) };
      });
      await rec(p, `${versao} ${w}px detalhe da música: disponível 0, utilizado 300.000 e 100%, nada passa da caixa`, det.disponivel === '0' && det.utilizado === '300.000' && det.percentual === '100%' && !det.vazou, det);
      await rec(p, `${versao} ${w}px planilha Distribuir: sem rolagem lateral e 0 erro de console`, (await semRolagemH(p)) && errosApp(p, m0).length === 0, errosApp(p, m0));
      await fechar(p);
    }
  }
  // Detalhe da música em tela estreita: nos 3 cards (Disponível, Utilizado, Soma), ícone, rótulo e
  // valor ficam dentro da área do card (sem o padding), o ícone não é espremido e nenhum rótulo é cortado ("…" ou scroll).
  for (const versao of ['anterior', 'beta']) {
    for (const w of [320, 360, 390]) {
      const p = await novaPagina({ largura: w, dados: DADOS_PONTO, beta: { ...BETA, versao } });
      await p.goto(BASE + '/ponto/distribuir/planilha');
      await p.getByText('Faixa A').first().waitFor({ timeout: 15000 }).catch(() => {});
      await p.waitForTimeout(600);
      await p.getByText('Faixa A').first().click(); await p.waitForTimeout(800);
      const cards = await p.evaluate(() => {
        const grade = document.querySelector('[data-ponto-disponivel]')?.closest('.grid');
        if (!grade) return null;
        return [...grade.children].map((card) => {
          const cs = getComputedStyle(card); const c = card.getBoundingClientRect();
          const area = { l: c.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft), r: c.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight) };
          const pecas = [...card.querySelectorAll('svg, p')];
          const fora = pecas.filter((e) => { const r = e.getBoundingClientRect(); return r.left < area.l - 0.5 || r.right > area.r + 0.5 || e.scrollWidth > e.clientWidth + 1 || getComputedStyle(e).textOverflow === 'ellipsis'; })
            .map((e) => e.textContent.trim() || e.tagName);
          const icone = Math.round(card.querySelector('svg').getBoundingClientRect().width * 10) / 10;
          if (icone < 13.5) fora.push(`ícone espremido (${icone} px)`);
          return { rotulo: card.querySelector('p')?.textContent.trim(), largura: Math.round(area.r - area.l), icone, linhas: Math.round(card.firstElementChild.getBoundingClientRect().height), fora };
        });
      });
      await rec(p, `${versao} ${w}px detalhe da música: rótulos e valores dos 3 cards dentro da caixa, "Disponível" inteiro`,
        cards?.length === 3 && cards.every((c) => c.fora.length === 0) && cards[0].rotulo === 'Disponível'
          // de 360 px pra cima ícone e rótulo cabem numa linha só (em 320 o rótulo desce pra baixo do ícone)
          && (w < 360 || cards.every((c) => c.linhas < 20)), cards);
      await fechar(p);
    }
  }
  {
    // Subtela aberta direto pela URL: o "Voltar" navega ao Ponto como hoje.
    const p = await novaPagina({ largura: 390, dados: DADOS_PONTO });
    await p.goto(BASE + '/ponto/distribuir'); await p.waitForTimeout(2000);
    const h0 = await hist(p);
    await p.locator('#app-scroll a[href="/ponto"]').first().click(); await p.waitForTimeout(1200);
    const h1 = await hist(p);
    await rec(p, 'subtela aberta direto: "Voltar" navega ao Ponto (entrada nova, como hoje)', h1.url === '/ponto' && h1.n === h0.n + 1, { h0, h1 });
    await fechar(p);
  }
  {
    // Barra da semana urgente (relógio fixo: 12:00:00): "fecha em …" inteiro em vermelho, como o protótipo.
    const p = await novaPagina({ largura: 390, dados: DADOS_PONTO });
    await p.goto(BASE + '/ponto'); await p.waitForTimeout(2000);
    const c = await p.evaluate(() => { const t = document.querySelector('[data-entrada-empilhada] [role=timer]'); const b = t?.querySelector('b'); return { span: b && getComputedStyle(b.parentElement).color, b: b && getComputedStyle(b).color, texto: b?.parentElement.textContent }; });
    await rec(p, 'semana urgente: "fecha em" e a hora em vermelho (protótipo .semana.urgente b)', c.span === 'rgb(248, 113, 113)' && c.b === c.span, c);
    await fechar(p);
  }
  {
    // Entra deslizando da direita (mesmo EntradaEmpilhada do Meu Império) e pela barra lateral.
    const p = await novaPagina({ largura: 1300, dados: DADOS_PONTO });
    await abrirInicio(p, 1500);
    await p.locator('aside a[href="/ponto"]').first().click(); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => ({ raiz: document.querySelectorAll('[data-entrada-empilhada]').length, anim: document.querySelector('[data-entrada-empilhada]')?.style.animation ?? '', tf: getComputedStyle(document.querySelector('[data-entrada-empilhada]') ?? document.body).transform }));
    await rec(p, 'barra lateral › Ponto abre a tela empilhada, que entra da direita e termina sem transform', (await loc(p)) === '/ponto' && r.raiz === 1 && /casca-entrar-direita/.test(r.anim) && r.tf === 'none', r);
    await fechar(p);
  }
  {
    const p = await novaPagina({ largura: 390, dados: DADOS_PONTO, reduzir: true });
    await p.goto(BASE + '/ponto'); await p.waitForTimeout(2000);
    const anim = await p.evaluate(() => document.querySelector('[data-entrada-empilhada]')?.style.animation ?? '');
    await rec(p, 'reduzir movimento: só opacidade ≤ 0,15 s', /casca-aparecer/.test(anim) && /\b0\.15s\b/.test(anim) && !/entrar-direita/.test(anim), anim);
    await rec(p, 'aberto direto: "‹ Início"', (await medirPonto(p)).voltar === 'Início');
    await fechar(p);
  }
  {
    // Erro: "Tentar de novo" lê de novo; vazio: cartão sem números ("—"), nunca NaN.
    // Falha de rede (um 500 com JSON já vira "sem dados" no api.listarPontos, como hoje).
    const p = await novaPagina({ largura: 390, dados: DADOS_PONTO });
    let cair = true;
    await p.route((u) => u.pathname === '/api/ponto', (r) => (cair ? r.abort('failed') : r.fallback()));
    await p.goto(BASE + '/ponto'); await p.waitForTimeout(2000);
    const temErro = await p.locator(`${RAIZ} button`, { hasText: /Tentar (de novo|novamente)/ }).count();
    cair = false;
    if (temErro) { await p.locator(`${RAIZ} button`, { hasText: /Tentar (de novo|novamente)/ }).click(); await p.waitForTimeout(1500); }
    await rec(p, 'erro ao ler: "Tentar de novo", que lê de novo e mostra o resumo', temErro === 1 && (await medirPonto(p)).resumo === RESUMO, { temErro });
    await fechar(p);
    const v = await novaPagina({ largura: 390, dados: { '/api/ponto': { artistas: [], grupos: [] } } });
    await v.goto(BASE + '/ponto'); await v.waitForTimeout(2000);
    const mv = await medirPonto(v);
    await rec(v, 'sem artistas/músicas: "Saldo: —", sem chips, sem NaN', mv.resumo === 'Saldo: —' && mv.artistas.length === 0 && !(await v.content()).includes('NaN'), mv);
    await fechar(v);
  }
  {
    // Versão anterior: o Ponto de hoje (saudação, sem raiz que desliza, sem cabeçalho empilhado).
    const p = await novaPagina({ largura: 390, dados: DADOS_PONTO, beta: { modo: 'todos', versao: 'anterior', boasVindasVistas: true } });
    await p.goto(BASE + '/ponto'); await p.waitForTimeout(2200);
    const r = await p.evaluate(() => ({ raiz: document.querySelectorAll('[data-entrada-empilhada]').length, resumo: document.querySelectorAll('[data-ponto-resumo]').length, oi: [...document.querySelectorAll('h1')].some((h) => /^Oi, /.test(h.textContent)) }));
    await rec(p, 'versão anterior: o Ponto de hoje ("Oi, …"), sem nada do Beta', r.raiz === 0 && r.resumo === 0 && r.oi, r);
    await fechar(p);
  }
}

// =================================================================== Entradas novas (Task 11)
// Toca em TODA entrada do Para você (cada link/botão de cada seção, inclusive a ação do título)
// e nas pílulas que as outras partes não tocam (Empire TV, Turnês): cada uma abre algo (outra
// tela ou uma camada), sem tela de erro/404 e sem erro de console; 1 voltar volta ao Para você.
if (quer('entradas')) {
  secao = 'Entradas';
  const SEL = '[data-paravoce] [data-secao] a, [data-paravoce] [data-secao] button';
  /** Alvos visíveis do Para você (menos "Tentar de novo"), na ordem da tela. */
  const alvos = (p) => p.evaluate((sel) => [...document.querySelectorAll(sel)].map((e, i) => {
    const r = e.getBoundingClientRect();
    return { i, secao: e.closest('[data-secao]').getAttribute('data-secao'), rotulo: (e.getAttribute('aria-label') || e.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40), href: e.getAttribute('href'), vis: r.width > 0 && r.height > 0 };
  }).filter((a) => a.vis && !/^Tentar (de novo|novamente)$/.test(a.rotulo)), SEL);
  const telaDeErro = (p) => p.evaluate(() => /Algo deu errado|Página não encontrada|Essa tela não carregou/.test(document.body.innerText));
  // O mini da TV (sair da sala com a transmissão aberta) é o de hoje e fica flutuando: não conta como camada.
  // Camada = diálogo ou modal de tela inteira (o modal de vincular artista de hoje não tem role=dialog).
  const camadas = (p) => p.evaluate(() => [...document.querySelectorAll('[role=dialog], .fixed.inset-0')].filter((d) => !/^Transmissão flutuante/.test(d.getAttribute('aria-label') || '')).length);
  // A sala da TV tenta abrir o WebSocket do Supabase, que o roteiro bloqueia (host de fora): não é erro do app.
  const errosEntrada = (p, m) => errosApp(p, m).filter((e) => !/WebSocket connection to 'wss:\/\/[^']*supabase\.co/.test(e));
  const p = await novaPagina({ largura: 390 });
  await abrirInicio(p);
  const lista = await alvos(p);
  const porSecao = ORDEM.map((s) => [s, lista.filter((a) => a.secao === s).length]);
  // Ao vivo, Pra fazer e banners já têm cada toque conferido acima; aqui entram também, uma vez mais, para fechar a conta.
  // Ações dos títulos com nome acessível próprio (auditoria da Task 11: dois "Charts" e dois "Abrir" para lugares diferentes).
  const nomesAcao = await p.evaluate(() => [...document.querySelectorAll('[data-paravoce] section > div:has(> h3) > :is(a, button)')].map((e) => ({ visivel: e.textContent.trim(), nome: e.getAttribute('aria-label') })));
  const nomesRepetidos = nomesAcao.map((n) => n.nome).filter((n, i, a) => a.indexOf(n) !== i);
  await rec(p, `ações dos títulos com nome acessível único que começa pelo texto visível (${nomesAcao.length})`, nomesAcao.length >= 6 && !nomesRepetidos.length && nomesAcao.every((n) => n.nome?.startsWith(n.visivel + ': ')), nomesAcao);
  await rec(p, `todas as seções com conteúdo têm entrada para tocar (${lista.length} no total)`, porSecao.filter(([s]) => !['cronometro', 'ticker'].includes(s)).every(([, n]) => n > 0), porSecao);
  for (const alvo of lista) {
    if (!(await p.locator('[data-paravoce]').count())) { await abrirInicio(p); }
    const m = p.erros.length;
    const cam0 = await camadas(p);
    const atual = await alvos(p);
    const el = atual.find((a) => a.secao === alvo.secao && a.rotulo === alvo.rotulo && a.href === alvo.href);
    const nome = `${alvo.secao} › "${alvo.rotulo}"`;
    if (!el) { await rec(p, `${nome}: existe para tocar`, false, atual.length); continue; }
    await p.locator(SEL).nth(el.i).click({ timeout: 5000 }).catch(() => {});
    await p.waitForTimeout(1100);
    const url = await loc(p);
    const nCam = (await camadas(p)) - cam0;
    const abriu = url !== '/' || nCam > 0;
    await rec(p, `${nome} → ${url !== '/' ? url : nCam ? 'camada por cima' : 'nada'}`, abriu && !(await telaDeErro(p)) && errosEntrada(p, m).length === 0, { url, nCam, erros: errosEntrada(p, m) });
    // Tópico do Fórum aberto pelo id (banner Spotlight): o tópico é camada por cima da lista do Fórum,
    // então são 2 voltar (fecha o tópico, depois sai do Fórum) — mesma regra do "Ver no Fórum" (Task 8).
    const topico = /^\/empire-play\/forum\?.*\bid=/.test(url);
    await p.goBack().catch(() => {});
    await p.waitForTimeout(900);
    const meio = topico ? await loc(p) : null;
    if (topico) { await p.goBack().catch(() => {}); await p.waitForTimeout(900); }
    const volta = { meio, url: await loc(p), pv: await p.locator('[data-paravoce]').count(), cam: (await camadas(p)) - cam0 };
    await rec(p, `${nome}: ${topico ? 'voltar fecha o tópico (fica no Fórum) e o seguinte' : '1 voltar'} volta ao Para você`, volta.url === '/' && volta.pv === 1 && volta.cam === 0 && (!topico || /^\/empire-play\/forum\?/.test(meio) && !/\bid=/.test(meio)), volta);
    if (volta.url !== '/' || volta.cam) { await p.goto(BASE + '/'); await p.waitForTimeout(1500); }
    // Saiu da sala da TV com a transmissão aberta: fecha o mini da TV (de hoje) para ele não cobrir as próximas entradas.
    const fecharTv = p.locator('button[aria-label="Fechar transmissão"]');
    if (await fecharTv.count()) { await fecharTv.click(); await p.waitForTimeout(500); }
  }
  for (const [rotulo, destino] of [['Empire TV', '/tv'], ['Turnês', '/tours']]) {
    if (!(await p.locator('[data-paravoce]').count())) await abrirInicio(p);
    const m = p.erros.length;
    await p.locator('div[aria-label="Início"] a', { hasText: rotulo }).click({ timeout: 5000 }).catch(() => {});
    await p.waitForTimeout(1300);
    const url = await loc(p);
    const sel = await p.locator('div[aria-label="Início"] a[aria-current="page"]').innerText().catch(() => null);
    await rec(p, `pílula "${rotulo}" → ${destino}, selecionada na fileira`, url === destino && sel?.trim() === rotulo && !(await telaDeErro(p)) && errosApp(p, m).length === 0, { url, sel, erros: errosApp(p, m) });
    await p.goBack(); await p.waitForTimeout(1000);
    await rec(p, `pílula "${rotulo}": 1 voltar volta ao Para você`, (await loc(p)) === '/' && (await p.locator('[data-paravoce]').count()) === 1, await loc(p));
  }
  await fechar(p);
}

// =================================================================== Medidas (Task 11)
// Em 320, 360, 390, 768, 1300 e 390 com texto a 130 %, com uma música tocando (mini player/barra na tela),
// em cada tela da 1c: sem rolagem lateral, nada fixo sobreposto (topo, barra de abas, player, ＋), nenhum
// toque coberto na parte livre da tela, fim do conteúdo acima do player, alvos ≥ 44 nas peças do Beta,
// nenhum texto com "…" numa fileira (ScrollRow), 0 erro de console e nenhuma tela de erro/404.
if (quer('medidas')) {
  secao = 'Medidas';
  const ROTAS_MEDIDAS = ['/', '/?aba=premiacoes', '/awards', '/awards/VMA', '/tutorial', '/perfil', '/ponto', '/ponto/distribuir', '/ponto/playlists', '/ponto/valores', '/ponto/distribuir/planilha', '/ponto/playlists/planilha'];
  // Peças do Beta (as telas de hoje que o Beta só emoldura — o detalhe do Award, subtelas e planilhas do Ponto — ficam para as fases delas).
  const PECAS_BETA = 'header:not(#app-scroll header), nav[aria-label="Abas"], aside[aria-label="Navegação"], [data-player-beta], [data-paravoce], [data-premiacoes], [data-entrada-empilhada], [data-tutorial-beta], div[aria-label="Início"]';
  for (const [w, f130] of [[320], [360], [390], [768], [1300], [390, true]]) {
    const tag = `${w}px${f130 ? ' texto 130%' : ''}`;
    const { page: p } = await abrirPagina(b, { largura: w, perfil: 'admin', beta: BETA, fonte130: !!f130, dados: { ...DADOS_INICIO, ...DADOS_PLAYER, ...DADOS_PONTO } });
    await tocarFaixa(p, BASE);
    await p.waitForTimeout(700);
    for (const rota of ROTAS_MEDIDAS) {
      const m = p.erros.length;
      await irNoApp(p, rota, 2000);
      const r = await p.evaluate(({ pecas }) => {
        const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0; };
        const caixa = (e, n) => { const r = e.getBoundingClientRect(); return { n, l: r.left, r: r.right, t: r.top, b: r.bottom }; };
        const sobre = (a, c) => a.l < c.r - 0.5 && c.l < a.r - 0.5 && a.t < c.b - 0.5 && c.t < a.b - 0.5;
        // Camadas fixas da casca.
        const fixos = [
          ['topo', document.querySelector('header')],
          ['barra de abas', document.querySelector('nav[aria-label="Abas"].fixed')],
          ['player', document.querySelector('[data-player-beta]')],
          ...[...document.querySelectorAll('button, a')].filter((e) => getComputedStyle(e).position === 'fixed' && /^(Criar|Novo|＋|\+)/.test((e.getAttribute('aria-label') || e.textContent || '').trim())).map((e) => ['＋', e]),
        ].filter(([, e]) => e && vis(e)).map(([n, e]) => caixa(e, n));
        const fixosSobre = [];
        for (let i = 0; i < fixos.length; i++) for (let j = i + 1; j < fixos.length; j++) if (sobre(fixos[i], fixos[j])) fixosSobre.push([fixos[i].n, fixos[j].n]);
        // Parte livre: abaixo do topo e acima do que fica fixo embaixo.
        const topo = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
        const baixo = Math.min(innerHeight, ...fixos.filter((f) => f.n !== 'topo' && f.t > innerHeight / 2).map((f) => f.t));
        const esq = document.querySelector('aside[aria-label="Navegação"]')?.getBoundingClientRect().right ?? document.querySelector('nav[aria-label="Abas"]:not(.fixed.inset-x-0)')?.getBoundingClientRect().right ?? 0;
        const s = document.getElementById('app-scroll');
        const toques = [...(s?.querySelectorAll('a, button, [role=button], input, select, textarea') ?? [])].filter(vis);
        const cobertos = toques.filter((e) => {
          const r = e.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
          if (y < topo + 2 || y > baixo - 2 || x < Math.max(esq, 0) + 2 || x > innerWidth - 2) return false;
          const h = document.elementFromPoint(x, y);
          // Item de fileira passando por baixo da seta da própria fileira (ScrollRow) é o desenho dela.
          const fileira = e.closest('[data-scroll-item]')?.parentElement?.parentElement;
          return h && !e.contains(h) && !h.contains(e) && !(fileira && fileira.contains(h));
        }).map((e) => (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 30));
        // Alvo ≥ 44: a caixa visível ou, se ela for menor, a área de toque (pseudo-elemento) — conferida
        // tocando (elementFromPoint) nas bordas de uma caixa de 44×44 em volta do centro.
        const acerta = (e, x, y) => { const h = document.elementFromPoint(x, y); return !!h && (h === e || e.contains(h)); };
        const pequenos = [...new Set([...document.querySelectorAll(pecas)].flatMap((raiz) => [...raiz.querySelectorAll('a, button, [role=button]')]))].filter(vis).filter((e) => !e.closest('[aria-hidden="true"]')).map((e) => {
          let r = e.getBoundingClientRect();
          const t = (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30);
          if (r.width >= 43.5 && r.height >= 43.5) return null;
          const fixo = (() => { for (let n = e; n; n = n.parentElement) if (getComputedStyle(n).position === 'fixed') return true; return false; })();
          if (!fixo) { e.scrollIntoView({ block: 'center', inline: 'nearest' }); r = e.getBoundingClientRect(); }
          const cx = r.left + r.width / 2, cy = r.top + r.height / 2, m = 21;
          const area = acerta(e, cx - m, cy) && acerta(e, cx + m, cy) && acerta(e, cx, cy - m) && acerta(e, cx, cy + m);
          return area ? null : { t, w: Math.round(r.width), h: Math.round(r.height) };
        }).filter(Boolean);
        document.getElementById('app-scroll')?.scrollTo(0, 0);
        const cortado = [...document.querySelectorAll('[data-scroll-item]')].flatMap((it) => [it, ...it.querySelectorAll('*')]).filter((e) => e.children.length === 0 && e.textContent.trim() && vis(e) && (e.scrollWidth > e.clientWidth + 0.5 || /…$/.test(e.textContent.trim()))).map((e) => e.textContent.trim());
        const erro = /Algo deu errado|Página não encontrada|Essa tela não carregou/.test(document.body.innerText);
        return { fixosSobre, cobertos: [...new Set(cobertos)], pequenos, cortado, erro, conteudo: (s?.innerText || '').trim().length };
      }, { pecas: rota.startsWith('/awards/') ? PECAS_BETA.replace(', [data-entrada-empilhada]', '') : PECAS_BETA });
      // Fim do conteúdo acima do player e da barra de abas (rola até o fim).
      await p.evaluate(() => { const s = document.getElementById('app-scroll'); if (s) s.scrollTop = s.scrollHeight; });
      await p.waitForTimeout(400);
      const fim = await p.evaluate(() => {
        const s = document.getElementById('app-scroll');
        const baixos = ['[data-player-beta]', 'nav[aria-label="Abas"].fixed.inset-x-0'].map((q) => document.querySelector(q)).filter(Boolean).map((e) => e.getBoundingClientRect().top);
        const limite = Math.min(innerHeight, ...baixos);
        // Só o que se vê (fora de <details> fechado e de content-visibility escondido).
        const folhas = [...(s?.querySelectorAll('a, button, input, p, h1, h2, h3, li, img') ?? [])].filter((e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0 && e.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true }) && !e.closest('details:not([open]) > :not(summary)') && !e.closest('[style*="position: fixed"], .fixed'); });
        const fundo = Math.max(0, ...folhas.map((e) => e.getBoundingClientRect().bottom));
        s && (s.scrollTop = 0);
        return { fundo: Math.round(fundo), limite: Math.round(limite) };
      });
      const ok = !r.erro && r.conteudo > 20 && (await semRolagemH(p)) && !r.fixosSobre.length && !r.cobertos.length && !r.pequenos.length && !r.cortado.length && fim.fundo <= fim.limite + 0.5 && errosApp(p, m).length === 0;
      await rec(p, `${tag} ${rota}: sem rolagem lateral, nada sobreposto, fim acima do player, alvos ≥ 44, fileiras inteiras, sem erro`, ok,
        { erro: r.erro, rolagemH: !(await semRolagemH(p)), fixosSobre: r.fixosSobre, cobertos: r.cobertos, pequenos: r.pequenos, cortado: r.cortado, fim, console: errosApp(p, m) });
    }
    await fechar(p);
  }
}

// =================================================================== tabela
await b.close();
const falhas = results.filter((r) => !r.ok);
const md = [
  '# Fase 1c do Beta — conferência no navegador',
  '',
  `Gerado por \`node scripts/navegador/casca-1c.mjs\`${SO.length ? ` (SO=${SO.join(',')})` : ''} contra ${BASE}. Login e \`/api/*\` simulados, hosts de fora bloqueados.`,
  '',
  `**${results.length - falhas.length}/${results.length} ok**.`,
  '',
  '| # | Parte | Passo | Resultado |',
  '|---|---|---|---|',
  ...results.map((r, i) => `| ${i + 1} | ${r.secao} | ${r.nome.replace(/\|/g, '\\|')} | ${r.ok ? 'ok' : `**FALHA** ${r.ev.replace(/\|/g, '\\|')}${r.print ? ` ([print](${r.print}))` : ''}`} |`),
  '',
].join('\n');
writeFileSync(join(SAIDA, SO.length ? 'casca-1c-resultado-parcial.md' : 'casca-1c-resultado.md'), md);
console.log(`\n${results.length - falhas.length}/${results.length} ok`);
if (falhas.length) console.log('FALHAS:\n' + falhas.map((f) => `  [${f.secao}] ${f.nome}`).join('\n'));
process.exit(falhas.length ? 1 : 0);
