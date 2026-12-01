// Conferência no navegador das telas da fase 1c do Beta. Cada task soma uma
// parte (SO=paravoce,...). Mesmo esquema do casca-beta.mjs: login falso,
// /api/* simulado (comum.mjs), hosts de fora bloqueados, tabela no fim.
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
import { carregarPlaywright, abrirPagina, DADOS_INICIO, BASE_PADRAO } from './comum.mjs';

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
async function novaPagina({ largura = 390, dados = {}, falhar = [], atrasar = {}, reduzir = false } = {}) {
  const { page } = await abrirPagina(b, { largura, perfil: 'admin', beta: BETA, dados: { ...DADOS_INICIO, ...dados }, reduzir });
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
      await rec(p, `"${titulo}" → ${destino}`, url === destino, { url, erros: errosApp(p, m) });
      await p.goBack();
      await p.waitForSelector('[data-secao="praFazer"]', { timeout: 8000 }).catch(() => {});
      await p.waitForTimeout(500);
      await rec(p, `"${titulo}": 1 voltar volta ao Início`, (await loc(p)) === '/' && (await linhasPraFazer(p).count()) === 8, await loc(p));
    }
    const href = await p.locator('[data-secao="aoVivo"] a', { hasText: 'Entrar' }).getAttribute('href').catch(() => null);
    await p.locator('[data-secao="aoVivo"] a', { hasText: 'Entrar' }).click({ timeout: 5000 }).catch(() => {});
    await p.waitForTimeout(900);
    // O /tv reescreve `?sala=7` como `?sala="7"` (validateSearch devolve texto; já era assim ao abrir /tv?sala=7 direto).
    const url = await loc(p);
    await rec(p, '"Entrar" abre /tv?sala=7', href === '/tv?sala=7' && /^\/tv\?sala="?7"?$/.test(url), { href, url });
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
        const tenta = await p.locator(`[data-secao="${s}"] button`, { hasText: 'Tentar de novo' }).count();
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
    // Medidas do protótipo: títulos das linhas 15 px, título de seção 800 e 18 px da pílula até o "Olá"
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
    await rec(p, 'títulos das linhas em 15 px', JSON.stringify(m.linhas) === '["15px"]', m.linhas);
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
    await p.locator('[data-secao="lancamentos"] button', { hasText: 'Tentar de novo' }).click({ timeout: 5000 }).catch(() => {});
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
