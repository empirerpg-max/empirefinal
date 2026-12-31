// Conferência no navegador da casca nova do Beta (fase 1b, Task 9).
// Clica em TODA entrada da casca (5 abas, Criar inteiro, Meu Império, barra
// lateral, fileiras do Início/Social, links diretos, ☰ da versão anterior) e
// confere: URL certa, nenhuma tela de erro/404, 0 erro de console e tela com
// conteúdo. Mais: medidas (rolagem lateral, sobreposição, alvos de 44 px,
// texto cortado), Vendo como, sino, troca beta ⇄ anterior com música tocando
// e texto digitado.
//
// Uso:
//   1. bun run build
//   2. bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//   3. node scripts/navegador/casca-beta.mjs
//      opcional: BASE=http://localhost:8799  FOTOS=pasta (capturas)  DSF=2 (escala das capturas)
//                SO=anterior,layout,abas,criar,imperio,lateral,fileiras,links,vendo,sino,troca,player,puxar (só essas partes)
//
// Saída: tabela em scripts/navegador/saida/casca-beta-resultado.md (rodada
// completa; é a única coisa de saida/ que vai para o git) ou
// saida/casca-beta-resultado-parcial.md (com SO=, para não sobrescrever a
// tabela completa) e um print por falha em scripts/navegador/saida/falhas/.
//
// Como os outros roteiros (beta-test-base.mjs): login falso no localStorage,
// /api/* respondido aqui (dados mínimos), qualquer host fora do localhost
// bloqueado — nada sai para a internet. "Failed to load resource:
// net::ERR_FAILED" de um host de fora é esse bloqueio (fontes/imagens de
// fora), não erro do app, e não conta; o mesmo erro vindo do localhost conta.

import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { carregarPlaywright, loginFalso, coletarErros, instalarRotas, estadoBeta, DADOS_PADRAO, POST, NOTIFICACAO } from './comum.mjs';
import { topicoSimulado } from './medir-pedidos.mjs';

const { chromium } = await carregarPlaywright();
const BASE = process.env.BASE || 'http://localhost:8799';
const FOTOS = process.env.FOTOS || '';
const DSF = Number(process.env.DSF || 1);
const SO = (process.env.SO || '').split(',').filter(Boolean);
const quer = (s) => !SO.length || SO.includes(s);
const AQUI = dirname(fileURLToPath(import.meta.url));
const SAIDA = join(AQUI, 'saida');
const FALHAS = join(SAIDA, 'falhas');
rmSync(FALHAS, { recursive: true, force: true });
mkdirSync(FALHAS, { recursive: true });
if (FOTOS) mkdirSync(FOTOS, { recursive: true });

const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const results = [];
// Pendências conhecidas: passos que falham por DEFEITO DO APP (não do roteiro), já medidos, já
// relatados ao dono e esperando a decisão dele. Saem como PENDENTE em vez de FALHA, para que uma
// falha NOVA não se esconda no meio delas (era o que acontecia com as 48 falhas de 21/12). A lista
// só pode encolher: quando um passo daqui volta a passar, o roteiro avisa para tirar o item.
const PENDENCIAS = [
  // (vazia desde 22/12: as duas de 21/12 foram embora — a do "Criar › Revista" consertada no app
  // (`src/lib/casca/criar.ts`), e a do voltar era erro de medição minha, não defeito: aquelas telas
  // abrem uma camada, e camada fecha na 1ª volta, como o item "letra" já dizia.)
];
let secao = '';
let nFalha = 0;
/** Registra um passo; na falha, guarda um print da página (se houver). */
async function rec(p, nome, ok, ev) {
  ok = !!ok;
  const pend = ok ? null : PENDENCIAS.find((x) => x.re.test(nome));
  if (pend) pend.bateu = true;
  let print = '';
  if (!ok && p) {
    nFalha++;
    print = `falhas/${String(nFalha).padStart(3, '0')}-${nome.replace(/[^\wÀ-ſ-]+/g, '-').slice(0, 70)}.png`;
    await p.screenshot({ path: join(SAIDA, print) }).catch(() => { print = ''; });
  }
  results.push({ secao, nome, ok, pend: pend ? pend.porque : '', ev: ok ? '' : JSON.stringify(ev ?? '').slice(0, 300), print });
  console.log(ok ? 'PASS' : pend ? 'PENDENTE' : 'FAIL', `[${secao}]`, nome, ok || ev === undefined ? '' : JSON.stringify(ev).slice(0, 400));
}
const foto = async (p, nome) => { if (FOTOS) await p.screenshot({ path: join(FOTOS, nome) }); };

// ---------------------------------------------------------------- dados falsos (peças em comum.mjs)
const ESTADOS = {
  beta: estadoBeta({ modo: 'todos', versao: 'beta' }),
  anterior: estadoBeta({ modo: 'todos', versao: 'anterior' }),
  desligado: estadoBeta({ modo: 'desligado', versao: 'anterior' }),
};

// Tópico do link direto do Fórum (`?tab=musicas&id=abc`): a tela nova do lançamento lê o tópico
// por id (`/api/empire-play/forum/musicas/abc`), não a lista. Mesma peça dos roteiros do Fórum,
// com o título que o `/api/empire-play/musicas` simulado usa.
const T_ABC = topicoSimulado('musica');
const TOPICO_ABC = { ...T_ABC, data: { ...T_ABC.data, media: { ...T_ABC.data.media, title: 'Tópico de Teste', artist: 'Artista Teste', displayArtists: 'Artista Teste' } } };

/**
 * Página nova. versao: 'beta' | 'anterior' | 'desligado' (estado do /api/beta/estado).
 * O POST /api/beta/escolha muda o estado (troca de versão de verdade, sem recarregar).
 */
async function novaPagina({ width = 390, height = 800, versao = 'beta', admin = true, impersonar = false, fonte130 = false,
  reduzir = false, naoLidas = 3, perfis = false, dsf = DSF, toque = false, backupRuim = false, comPost = false } = {}) {
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: dsf, reducedMotion: reduzir ? 'reduce' : 'no-preference', hasTouch: toque });
  await loginFalso(ctx, { perfil: admin ? 'admin' : 'jogador', impersonar, backupRuim, fonte130 });
  const p = await ctx.newPage();
  p.estado = { ...ESTADOS[versao] };
  p.erros = [];
  coletarErros(p, BASE, p.erros);
  await instalarRotas(p, BASE, {
    ...DADOS_PADRAO,
    '/api/notificacoes': { success: true, data: { items: naoLidas ? [NOTIFICACAO] : [], unreadCount: naoLidas } },
    '/api/social/posts': (req) => (req.method() === 'GET' ? (comPost ? [POST] : []) : { success: true }),
    // As telas novas da Gestão leem o chart (música/álbum) e os meus-álbuns (Substituir) ao abrir, e
    // a tela nova do lançamento lê o tópico por id. Sem estes três, elas mostram — com razão — o erro
    // de leitura e sujam o console, e a conferência acusava a tela em vez do buraco nos dados daqui.
    '/api/gestao/musicas-em-chart': { success: true, data: [] },
    // O painel de entrada e as telas de música/vídeo leem o perfil para saber os artistas do jogador.
    '/api/user/me': { success: true, data: { artistName: 'Artista Teste', associatedArtists: ['Artista Teste'] } },
    '/api/gestao/meus-albuns': { success: true, data: [] },
    // A tela nova da faixa de álbum lê as pendentes do artista ao abrir.
    '/api/gestao/faixas-pendentes': { success: true, data: [] },
    '/api/empire-play/forum/musicas/abc': TOPICO_ABC,
    ...(perfis ? { '/api/social/perfis': [{ telegramId: 'Todos', artista: 'Perfil Teste', rede: 'Instagram', handle: 'teste', foto: '' }] } : {}),
  });
  return p;
}
const fechar = (p) => p.context().close();

// ---------------------------------------------------------------- ajudantes
const loc = (p) => p.evaluate(() => location.pathname + location.search);
/** Erros reais desde a marca (o bloqueio de hosts de fora não conta). */
const errosDesde = (p, m = 0, extra = null) => p.erros.slice(m).filter((e) => !(extra && extra.test(e)));
const ir = async (p, rota, ms = 1600) => { await p.goto(BASE + rota); await p.waitForTimeout(ms); };
/** Tela carregou: sem "Algo deu errado"/404 e com conteúdo no #app-scroll. */
const telaOk = (p) => p.evaluate(() => {
  const t = document.body.innerText;
  const s = document.getElementById('app-scroll');
  const conteudo = (s ? s.innerText : t).replace(/\s+/g, ' ').trim();
  return { erro: /Algo deu errado|Página não encontrada|Essa tela não carregou/.test(t), tam: conteudo.length, inicio: conteudo.slice(0, 80) };
});
/** Confere uma tela aberta por um clique: URL, sem erro, com conteúdo, sem erro no console. */
async function conferir(p, nome, urlEsperada, marca, { minimo = 15, extraErro = null } = {}) {
  const url = await loc(p);
  const t = await telaOk(p);
  const erros = errosDesde(p, marca, extraErro);
  const urlOk = typeof urlEsperada === 'function' ? urlEsperada(url) : urlEsperada instanceof RegExp ? urlEsperada.test(url) : url === urlEsperada;
  await rec(p, `${nome} → ${urlEsperada instanceof RegExp ? urlEsperada.source : typeof urlEsperada === 'function' ? 'URL esperada' : urlEsperada}`, urlOk && !t.erro && t.tam >= minimo && erros.length === 0, { url, ...t, erros });
}
const semRolagemH = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.body.scrollWidth <= window.innerWidth && (() => { const s = document.getElementById('app-scroll'); return !s || s.scrollWidth <= s.clientWidth; })());
const abaAtiva = (p) => p.evaluate(() => [...document.querySelectorAll('nav[aria-label="Abas"] a[aria-current="page"]')].map((a) => a.textContent.trim()).filter(Boolean));
const tamanhoDe = (w) => (w >= 1000 ? 'computador' : w >= 700 ? 'tablet' : 'celular');
async function abrirCriar(p, w) {
  if (w < 1000) await p.click('header button[aria-label="Criar"]');
  else await p.locator('aside button', { hasText: 'Criar' }).first().click();
  await p.waitForSelector('[role=dialog][aria-label="Criar"]');
  await p.waitForTimeout(350);
}
/** O ?acao= sai da URL da Gestão depois de aplicado (Task 9 da 1c). */
const semAcao = (u) => u.replace(/([?&])acao=[^&]*&?/, '$1').replace(/[?&]$/, '');
const estadoHist = (p) => p.evaluate(() => ({ url: location.pathname + location.search, over: history.state?.__overlays || null, folha: !!document.querySelector('[role=dialog]'), len: history.length }));
const ROTULO_ABA = { inicio: 'Início', catalogo: 'Catálogo', forum: 'Fórum', charts: 'Charts', social: 'Social' };
const ABAS = [['inicio', '/'], ['catalogo', '/empire-play'], ['forum', '/empire-play/forum'], ['charts', '/charts'], ['social', '/social']];
/** Toque numa aba da navegação da casca (barra, trilho ou lateral). */
async function tocarAba(p, id) {
  await p.locator(`nav[aria-label="Abas"] a[href="${ABAS.find((a) => a[0] === id)[1]}"]`).first().click();
  await p.waitForTimeout(1300);
}

// =================================================================== 1. versão anterior
if (quer('anterior')) {
  secao = 'Versão anterior';
  // jogador comum com a chave desligada e admin na anterior: casca de hoje em todas as larguras
  for (const [quem, versao, admin] of [['jogador comum (chave desligada)', 'desligado', false], ['admin na versão anterior', 'anterior', true]]) {
    for (const [w, f130] of [[320], [360], [390], [768], [1300], [390, true]]) {
      const p = await novaPagina({ width: w, versao, admin, fonte130: !!f130 });
      const m = p.erros.length;
      await ir(p, '/');
      const r = await p.evaluate(() => ({
        menu: !!document.querySelector('button[aria-label="Abrir menu"]'),
        classeBeta: document.documentElement.classList.contains('casca-beta') || !!document.querySelector('.casca-beta'),
        topoBeta: !!document.querySelector('header button[aria-label="Criar"], nav[aria-label="Abas"], aside[aria-label="Navegação"]'),
        navAntiga: !!document.querySelector('nav[aria-label="Navegação principal"]'),
        fileira: /Para você/.test(document.body.innerText),
        pad: parseFloat(getComputedStyle(document.getElementById('app-scroll')).paddingTop),
        rem: parseFloat(getComputedStyle(document.documentElement).fontSize),
        fonte: getComputedStyle(document.body).fontFamily,
      }));
      // Topo de hoje: 4rem; + a faixa "Versão anterior" (32 px) para quem pode ver o Beta.
      const padOk = Math.abs(r.pad - (4 * r.rem + (versao === 'anterior' ? 32 : 0))) < 0.5;
      await rec(p, `${quem} ${w}px${f130 ? ' texto 130%' : ''}: ☰ e barra de hoje, nada do Beta`, r.menu && r.navAntiga && !r.classeBeta && !r.topoBeta && !r.fileira && padOk && !/Geist/.test(r.fonte), r);
      await rec(p, `${quem} ${w}px${f130 ? ' 130%' : ''}: sem rolagem lateral e sem erro`, (await semRolagemH(p)) && errosDesde(p, m).length === 0, errosDesde(p, m));
      if (w === 390 && !f130 && !admin) await foto(p, 'anterior-jogador-390.png');
      const pedacos = await p.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name).filter((n) => /\/(CascaBeta|MeuImperio)-[^/]*\.js/.test(n)));
      await rec(p, `${quem} ${w}px${f130 ? ' 130%' : ''}: não baixa os pedaços do Beta (CascaBeta/MeuImperio)`, pedacos.length === 0, pedacos);
      await fechar(p);
    }
  }
  // ☰: cada item abre a tela dele (admin na anterior, 390)
  const MENU = [['Acesso Rápido', '/acesso-rapido'], ['Empire Artists', '/artistas?filter=all', 'Empire Studio'], ['Discografia', '/empire-play/albuns', 'Empire Studio'], ['Playlists', '/empire-play/playlists', 'Empire Studio'], ['Market', '/market', 'Negócios'], ['Guia de Sobrevivência', '/tutorial']];
  for (const [rot, url, cat] of MENU) {
    const p = await novaPagina({ width: 390, versao: 'anterior' });
    await ir(p, '/'); const m = p.erros.length;
    await p.click('button[aria-label="Abrir menu"]'); await p.waitForTimeout(500);
    if (cat) { await p.locator('button', { hasText: new RegExp(cat, 'i') }).first().click(); await p.waitForTimeout(400); }
    await p.locator('a', { hasText: new RegExp(rot, 'i') }).first().click(); await p.waitForTimeout(1500);
    await conferir(p, `☰ ${rot}`, url, m);
    await rec(p, `☰ ${rot}: menu fechou`, !(await p.locator('button[aria-label="Fechar menu"]').count()));
    // Na versão anterior o /tutorial continua a página de hoje (o Como usar novo é só do Beta).
    if (url === '/tutorial') {
      const t = await p.evaluate(() => document.body.innerText);
      await rec(p, '☰ Guia de Sobrevivência: página de hoje (Aprenda a dominar)', /Aprenda a dominar/.test(t) && !/Toque num tema para abrir/.test(t), t.slice(0, 120));
    }
    await fechar(p);
  }
  {
    const p = await novaPagina({ width: 390, versao: 'anterior' });
    await ir(p, '/');
    await p.click('button[aria-label="Abrir menu"]'); await p.waitForTimeout(500);
    await p.locator('button', { hasText: /^Sair$/i }).click(); await p.waitForTimeout(2000);
    const r = await p.evaluate(() => ({ login: localStorage.getItem('empire_login_user'), txt: document.body.innerText.slice(0, 120) }));
    await rec(p, '☰ Sair: limpa o login e recarrega', !r.login, r);
    await fechar(p);
  }
  // barra de baixo de hoje: cada item abre a tela
  const BARRA = [['Início', '/'], ['Catálogo', '/empire-play'], ['Tour', '/tours'], ['Empire TV', '/tv'], ['Charts', '/charts'], ['Ponto', '/ponto'], ['Social', '/social'], ['Acervo', '/acervo'], ['Perfil', '/perfil'], ['Criar', '/empire-play/gestao']];
  {
    const p = await novaPagina({ width: 390, versao: 'anterior' });
    await ir(p, '/perfil');
    for (const [rot, url] of BARRA) {
      const m = p.erros.length;
      const alvo = rot === 'Criar' ? p.locator('nav[aria-label="Navegação principal"] a[aria-label="Criar"]') : p.locator('nav[aria-label="Navegação principal"] a', { hasText: new RegExp(`^${rot}$`, 'i') });
      await alvo.first().click(); await p.waitForTimeout(1500);
      await conferir(p, `barra de hoje: ${rot}`, (u) => u.split('?')[0] === url, m);
    }
    await fechar(p);
  }
  // telas da anterior sem peças do Beta
  for (const rota of ['/', '/perfil', '/social', '/acervo', '/charts']) {
    const p = await novaPagina({ width: 390, versao: 'anterior' });
    const m = p.erros.length;
    await ir(p, rota, 2000);
    const r = await p.evaluate(() => ({
      fileiraBeta: !!document.querySelector('[data-scroll-item="tv"], [data-scroll-item="imprensa"]'),
      grupos: /Premiações e festivais/.test(document.body.innerText),
      geist: /Geist/.test(getComputedStyle(document.body).fontFamily),
      topoBeta: !!document.querySelector('header button[aria-label="Criar"]'),
    }));
    await rec(p, `anterior ${rota}: sem fileira/Meu Império/Geist/topo do Beta`, !r.fileiraBeta && !r.grupos && !r.geist && !r.topoBeta, r);
    await conferir(p, `anterior ${rota} abre`, (u) => u.split('?')[0] === rota, m);
    await fechar(p);
  }
}

// =================================================================== 2. medidas do Beta
if (quer('layout')) {
  secao = 'Medidas do Beta';
  for (const [w, f130] of [[320], [360], [390], [768], [1300], [390, true], [320, true]]) {
    const tag = `${w}px${f130 ? ' texto 130%' : ''}`;
    for (const rota of ['/', '/acervo', '/perfil']) {
      const p = await novaPagina({ width: w, fonte130: !!f130 });
      const m = p.erros.length;
      await ir(p, rota, 1800);
      await rec(p, `${tag} ${rota}: sem rolagem horizontal`, await semRolagemH(p), await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]));
      if (rota === '/') {
        const med = await p.evaluate(() => {
          const caixa = (e) => { const r = e.getBoundingClientRect(); return { n: (e.getAttribute('aria-label') || e.textContent).trim().slice(0, 24), l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
          const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
          const topo = [...document.querySelectorAll('header a, header button')].filter(vis).map(caixa);
          const nav = [...document.querySelectorAll('nav[aria-label="Abas"] a, aside a, aside button')].filter(vis).map(caixa);
          const sobre = (L) => { const o = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], c = L[j]; if (a.l < c.r - 0.5 && c.l < a.r - 0.5 && a.t < c.b - 0.5 && c.t < a.b - 0.5) o.push([a.n, c.n]); } return o; };
          const rotulos = [...document.querySelectorAll('nav[aria-label="Abas"] a span.truncate')].map((s) => ({ t: s.textContent, fs: parseFloat(getComputedStyle(s).fontSize), corta: s.scrollWidth > s.clientWidth + 0.5 }));
          const nome = [...document.querySelectorAll('header span')].find((s) => /^Empire\s*Hub$/i.test(s.textContent.trim()));
          return { topo, nav, sobreTopo: sobre(topo), sobreNav: sobre(nav), pequenos: [...topo, ...nav].filter((c) => c.w < 43.5 || c.h < 43.5), dentro: topo.every((c) => c.l >= -0.5 && c.r <= innerWidth + 0.5), rotulos, nomeVisivel: !!nome && nome.getBoundingClientRect().width > 0, larguraTopo: document.querySelector('header').getBoundingClientRect().width };
        });
        await rec(p, `${tag}: topo sem botões sobrepostos e dentro da tela (${med.topo.length} botões)`, med.topo.length >= 4 && med.sobreTopo.length === 0 && med.dentro, med.sobreTopo);
        await rec(p, `${tag}: barra/trilho/lateral sem itens sobrepostos (${med.nav.length} itens)`, med.nav.length >= 5 && med.sobreNav.length === 0, med.sobreNav);
        await rec(p, `${tag}: todo botão do topo/barra/lateral ≥ 44×44`, med.pequenos.length === 0, med.pequenos);
        if (w < 1000) await rec(p, `${tag}: rótulos da barra/trilho inteiros e ≤ 11,5 px`, med.rotulos.length === 5 && med.rotulos.every((r) => !r.corta && r.fs <= 11.5), med.rotulos);
        if (w < 1000) await rec(p, `${tag}: "EMPIRE HUB" só com topo ≥ 420 px`, med.nomeVisivel === (med.larguraTopo >= 420), { nome: med.nomeVisivel, larguraTopo: med.larguraTopo });
        const nav = await p.evaluate(() => ({ barra: !!document.querySelector('nav[aria-label="Abas"].fixed.inset-x-0'), trilho: !!document.querySelector('nav[aria-label="Abas"].w-\\[92px\\]'), lateral: document.querySelector('aside[aria-label="Navegação"]')?.getBoundingClientRect().width || 0, esquerda: getComputedStyle(document.querySelector('.casca-beta')).getPropertyValue('--casca-esquerda').trim() }));
        const cursor = await p.evaluate(() => [...document.querySelectorAll('header button, aside button')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => getComputedStyle(e).cursor));
        await rec(p, `${tag}: botões do topo/lateral com cursor de mãozinha`, cursor.length > 0 && cursor.every((c) => c === 'pointer'), cursor);
        const t = tamanhoDe(w);
        await rec(p, `${tag}: navegação de ${t}`, t === 'celular' ? nav.barra && !nav.trilho && !nav.lateral : t === 'tablet' ? nav.trilho && !nav.barra && !nav.lateral : nav.lateral === 240 && !nav.barra && !nav.trilho, nav);
        if (w === 1300) {
          const cont = await p.evaluate(() => { const s = document.getElementById('app-scroll'); const filho = s.querySelector('main') || s.firstElementChild; return Math.round(filho.getBoundingClientRect().width); });
          await rec(p, `${tag}: conteúdo ≤ ~1100 px`, cont <= 1110, { cont });
        }
      }
      const cortado = await p.evaluate(() => [...document.querySelectorAll('[data-scroll-item]')].flatMap((it) => [it, ...it.querySelectorAll('*')]).filter((e) => e.children.length === 0 && e.textContent.trim() && (e.scrollWidth > e.clientWidth + 0.5 || getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth)).map((e) => e.textContent.trim()));
      await rec(p, `${tag} ${rota}: nenhum texto cortado nas fileiras (ScrollRow)`, cortado.length === 0, cortado);
      await rec(p, `${tag} ${rota}: sem erro no console`, errosDesde(p, m).length === 0, errosDesde(p, m));
      if (FOTOS && rota === '/' && [320, 390, 768, 1300].includes(w)) await foto(p, `beta-${w}${f130 ? '-130' : ''}.png`);
      await fechar(p);
    }
  }
}

// =================================================================== 3. abas
if (quer('abas')) {
  secao = 'Abas';
  // Review Focus 3: rota → aba marcada
  const ROTAS = [
    ['/', 'inicio'], ['/tv', 'inicio'], ['/tours', 'inicio'], ['/empire-play', 'catalogo'], ['/empire-play/playlists/pl1', 'catalogo'],
    ['/artistas/Artista%20Teste', 'catalogo'], ['/empire-play/forum', 'forum'], ['/charts', 'charts'], ['/social', 'social'], ['/acervo', 'social'],
    ['/perfil', 'empilhada'], ['/empire-play/gestao', null], ['/empire-play/gestao-presave', null], ['/ponto', 'empilhada'], ['/market', null], ['/market/leilao', null],
    ['/premiacoes/votacao', null], ['/premiacoes/indicar', null], ['/beta-admin', null], ['/tutorial', 'empilhada'], ['/acoes/tour', null],
  ];
  // Tela empilhada (Meu Império, Como usar, Ponto — este desde a Task 10b da 1c): o trilho/barra lateral marca o Início, como no
  // protótipo; no celular a barra de baixo sai, então nada fica marcado.
  for (const w of [390, 768, 1300]) {
    const p = await novaPagina({ width: w });
    for (const [rota, abaDaTabela] of ROTAS) {
      const aba = abaDaTabela === 'empilhada' ? (w < 700 ? null : 'inicio') : abaDaTabela;
      const m = p.erros.length;
      await ir(p, rota, 1500);
      const a = await abaAtiva(p);
      await rec(p, `${w}px ${decodeURI(rota)} marca ${aba ? ROTULO_ABA[aba] : 'nenhuma aba'}`, aba ? a.length === 1 && a[0] === ROTULO_ABA[aba] : a.length === 0, a);
      await conferir(p, `${w}px ${decodeURI(rota)} abre`, (u) => u.split('?')[0] === decodeURI(rota) || u.split('?')[0] === rota, m);
    }
    await fechar(p);
  }
  // tocar cada aba; tocar a ativa sobe ao topo; memória do Catálogo
  for (const w of [320, 390, 768, 1300]) {
    const p = await novaPagina({ width: w });
    // Começa numa tela sem aba marcada e com a barra de abas (o /ponto virou tela empilhada na 1c).
    await ir(p, '/market');
    for (const [id, para] of ABAS) {
      const m = p.erros.length;
      await tocarAba(p, id);
      await conferir(p, `${w}px toque em ${ROTULO_ABA[id]}`, (u) => u.split('?')[0] === para, m);
      const a = await abaAtiva(p);
      await rec(p, `${w}px ${ROTULO_ABA[id]} fica marcada`, a.length === 1 && a[0] === ROTULO_ABA[id], a);
    }
    // aba ativa → topo
    await tocarAba(p, 'inicio');
    const desceu = await p.evaluate(() => { const s = document.getElementById('app-scroll'); s.scrollTop = 600; return s.scrollTop; });
    await p.waitForTimeout(200);
    await tocarAba(p, 'inicio');
    await p.waitForTimeout(600);
    const topo = await p.evaluate(() => document.getElementById('app-scroll').scrollTop);
    await rec(p, `${w}px tocar a aba ativa leva o #app-scroll ao topo`, desceu > 0 && topo === 0, { desceu, topo });
    // Catálogo → playlist, Início, Catálogo volta à playlist
    await tocarAba(p, 'catalogo');
    await p.evaluate(() => { history.pushState({}, '', '/empire-play/playlists/pl1'); dispatchEvent(new PopStateEvent('popstate', { state: history.state })); });
    await p.waitForTimeout(1500);
    const naPlaylist = await loc(p);
    await tocarAba(p, 'inicio');
    await tocarAba(p, 'catalogo');
    await rec(p, `${w}px Catálogo → playlist, Início, Catálogo volta à playlist`, naPlaylist === '/empire-play/playlists/pl1' && (await loc(p)) === '/empire-play/playlists/pl1', { naPlaylist, agora: await loc(p) });
    await fechar(p);
  }
}

// =================================================================== 4. Criar
const G = '/empire-play/gestao';
const txt = (p) => p.evaluate(() => document.body.innerText);
const tituloForm = (t) => async (p) => (await p.locator('h2', { hasText: new RegExp('^' + t + '$', 'i') }).count()) > 0 && !(await txt(p)).includes('CENTRAL DO GRAVADOR');
const temTexto = (re) => async (p) => re.test(await txt(p));
// Telas novas da Gestão: a marca da própria tela. O `tituloForm` procura o <h2> da Gestão antiga,
// que elas não desenham (por isso acusavam falha desde a entrega 2 da fase 8); segue valendo para as
// telas que ainda são da Gestão de hoje (Banners, Gestão Empire TV).
/** Modo escolhido no seletor da tela nova do álbum ('registrar' | 'substituir'), ou null. */
const modoAlbum = (p) => p.locator('[data-seletor="modo-album"] [role="radio"][aria-checked="true"]').getAttribute('data-modo').catch(() => null);
/** Interruptor "Álbum retroativo" da tela nova: 'true' | 'false' | null (nem desenhado). */
const retroativoLigado = (p) => p.locator('[data-chave="retroativo"]').getAttribute('aria-checked').catch(() => null);
const telaBeta = (marca) => async (p) => (await p.locator(`[data-tela="${marca}"]`).count()) === 1 && !(await txt(p)).includes('CENTRAL DO GRAVADOR');
const ITENS_CRIAR = [
  { id: 'musica', url: `${G}?tab=musica`, ok: telaBeta('nova-musica') },
  { id: 'video', url: `${G}?tab=video`, ok: telaBeta('novo-video') },
  // Modo e retroativo pelas marcas da tela nova (as mesmas de gestao-novo-album.mjs e
  // gestao-substituir-album.mjs). O texto de antes ("Ativar →", "Ativado ✓", a pílula verde) era do
  // formulário da Gestão de hoje, que estas telas não desenham mais.
  { id: 'album-registrar', via: 'album', url: `${G}?tab=album`, ok: async (p) => (await telaBeta('novo-album')(p)) && (await modoAlbum(p)) === 'registrar' && (await retroativoLigado(p)) === 'false' },
  { id: 'album-substituir', via: 'album', url: `${G}?tab=album&acao=substituir`, ok: async (p) => (await telaBeta('novo-album')(p)) && (await modoAlbum(p)) === 'substituir' },
  { id: 'album-retroativo', via: 'album', url: `${G}?tab=album&acao=retroativo`, ok: async (p) => (await telaBeta('novo-album')(p)) && (await modoAlbum(p)) === 'registrar' && (await retroativoLigado(p)) === 'true' },
  // `?aba=nova` e `?novo=1` abrem uma CAMADA por cima da tela (useHistoryOverlay): a 1ª volta fecha
  // só a camada (medido em 22/12: o formulário some e fica a lista; o composer some e fica o Feed) e a
  // 2ª sai da tela. Antes o roteiro pedia uma volta só e acusava falha à toa.
  { id: 'presave-nova', via: 'presave', url: '/empire-play/gestao-presave?aba=nova', ok: async (p) => p.locator('h2', { hasText: 'Nova campanha de pre-save' }).isVisible(), voltas: 2 },
  { id: 'presave-minhas', via: 'presave', url: '/empire-play/gestao-presave?aba=minhas', ok: async (p) => (await p.locator('#minhas-campanhas').count()) === 1 },
  { id: 'post', url: '/social?novo=1', ok: temTexto(/Lançar Hype/i), perfis: true, voltas: 2 },
  // Tela nova do Beta (entrega 4a): a decisão sai da URL, então o `?acao=` FICA (`mantemAcao`).
  { id: 'faixa-album', url: `${G}?acao=faixa-album`, ok: telaBeta('faixa-album'), mantemAcao: true },
  { id: 'editar', url: '/meus-lancamentos', ok: temTexto(/MEUS LANÇAMENTOS/i), voltas: 1 },
  { id: 'antigo', mais: true, url: `${G}/album-antigo`, ok: async (p) => (await telaOk(p)).tam > 20 },
  // Pela marca da tela: "MEUS LANÇAMENTOS" também está na barra lateral, e no computador o texto passava com qualquer tela.
  { id: 'letra', mais: true, url: '/meus-lancamentos', ok: telaBeta('meus-lancamentos'), voltas: 1 },
  { id: 'performance', mais: true, url: `${G}?acao=performance`, ok: async (p) => p.locator('h3', { hasText: 'Performance Award' }).isVisible() },
  // O item aponta para /social?aba=News e o Social manda para a Imprensa (a News mudou de casa).
  { id: 'noticia', mais: true, url: '/acervo?aba=News', ok: async (p) => p.locator('h2', { hasText: /Empire\s*News/ }).first().isVisible() },
  // A pílula escolhida da Imprensa do Beta é a de `aria-pressed=true` (ScrollRow); o item só acerta se
  // o destino disser `?aba=revistas` — sem isso a Imprensa abre em News (era o defeito de 22/12).
  { id: 'revista', mais: true, url: '/acervo?aba=revistas', ok: async (p) => (await p.locator('[data-tela="imprensa"]').count()) === 1 && (await p.locator('button[aria-pressed]', { hasText: /^Revistas$/ }).first().getAttribute('aria-pressed')) === 'true' },
  { id: 'entrevista', mais: true, url: '/acervo?aba=entrevistas', ok: async (p) => p.evaluate(() => [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === 'Entrevistas')?.getAttribute('aria-pressed') === 'true') },
  { id: 'turne', mais: true, url: '/acoes/tour?nome=', ok: async (p) => (await telaOk(p)).tam > 20 },
  { id: 'playlist', mais: true, url: '/empire-play/playlists/nova', ok: async (p) => (await telaOk(p)).tam > 20 },
  { id: 'artista', mais: true, url: '/', ok: temTexto(/Gerenciar Artistas/), semRota: true },
  { id: 'banners', mais: true, url: `${G}?acao=banners`, ok: tituloForm('Banners do Catálogo') },
  { id: 'grade-tv', mais: true, url: `${G}?acao=empiretv`, ok: tituloForm('Gestão Empire TV') },
  { id: 'painel', mais: true, url: `${G}?acao=empiretv`, ok: tituloForm('Gestão Empire TV') },
];
if (quer('criar')) {
  secao = 'Criar';
  for (const w of [390, 768, 1300]) {
    for (const it of ITENS_CRIAR) {
      const p = await novaPagina({ width: w, perfis: !!it.perfis });
      await ir(p, '/');
      const origem = await loc(p);
      const m = p.erros.length;
      await abrirCriar(p, w);
      if (it.via) { await p.click(`[data-criar=${it.via}]`); await p.waitForTimeout(500); }
      if (it.mais) { await p.getByRole('button', { name: /Mais opções/ }).click(); await p.waitForTimeout(400); }
      await p.click(`[data-criar="${it.id}"]`);
      await p.waitForTimeout(2200);
      const okTela = await it.ok(p);
      const h = await estadoHist(p);
      const semFolhaCriar = (await p.locator('[role=dialog][aria-label="Criar"]').count()) === 0;
      const urlEsperada = it.mantemAcao ? it.url : semAcao(it.url);
      await rec(p, `${w}px ${it.via ? it.via + ' › ' : it.mais ? 'Mais › ' : ''}${it.id}: URL ${it.url}, tela certa, folha fechada`, h.url === urlEsperada && !!okTela && semFolhaCriar && !(await telaOk(p)).erro, { url: h.url, okTela, semFolhaCriar });
      if (!it.semRota) {
        const nVoltas = it.voltas || 1;
        for (let i = 0; i < nVoltas; i++) {
          await p.goBack();
          await p.waitForTimeout(800);
          // Camada aberta pela própria URL (voltas: 2): a 1ª volta fecha SÓ a camada e fica na mesma
          // tela. É o que prova "uma volta = um passo visível", em vez de só contar quantas voltas
          // levam de volta ao início (duas voltas chegam lá mesmo que a 1ª não tenha feito nada).
          if (nVoltas === 2 && i === 0) {
            const meio = await estadoHist(p);
            await rec(p, `${w}px ${it.id}: a 1ª volta fecha só a camada e fica em ${semAcao(it.url)}`, meio.url === semAcao(it.url) && !(await it.ok(p)), meio);
          }
        }
        const v = await estadoHist(p);
        await rec(p, `${w}px ${it.id}: ${nVoltas} voltar → tela de origem sem folha`, v.url === origem && !v.folha && !(v.over && v.over.length), v);
      } else {
        // Novo artista: o modal é uma camada; voltar fecha só ele e fica na tela de origem.
        await p.goBack(); await p.waitForTimeout(900);
        const v = await estadoHist(p);
        await rec(p, `${w}px ${it.id}: voltar fecha só o modal (fica em ${origem})`, v.url === origem && !/Gerenciar Artistas/.test(await txt(p)) && !(v.over && v.over.length), v);
      }
      await rec(p, `${w}px ${it.id}: sem erro no console`, errosDesde(p, m).length === 0, errosDesde(p, m));
      await fechar(p);
    }
    // ✕, Esc, Cinema em breve, Mais (13) com Só admin, subfolha ‹ Criar, voltar com subfolha
    const p = await novaPagina({ width: w });
    await ir(p, '/');
    const m = p.erros.length;
    await abrirCriar(p, w);
    if (w === 390) await foto(p, 'criar-390.png');
    await p.getByRole('button', { name: /Mais opções/ }).click(); await p.waitForTimeout(400);
    const cin = p.locator('[data-criar=cinema]');
    const antesCin = await estadoHist(p);
    await cin.click({ force: true }); await p.waitForTimeout(400);
    const depoisCin = await estadoHist(p);
    await rec(p, `${w}px "Cinema (em breve)" (protótipo) não navega nem fecha a folha`, (await cin.getAttribute('aria-disabled')) === 'true' && (await cin.innerText()).trim() === 'Cinema (em breve)' && depoisCin.url === antesCin.url && depoisCin.folha, { antesCin, depoisCin });
    // Rótulos e ícones do protótipo; sem "›" nos blocos; Só admin à vista no computador sem rolar.
    const crit = await p.evaluate(() => ({
      blocos: [...document.querySelectorAll('[role=dialog] .grid-cols-3 [data-criar]')].map((e) => e.textContent.trim()),
      mais: [...document.querySelectorAll('[role=dialog] .grid-cols-2 [data-criar]')].map((e) => e.textContent.trim()),
      svgs: [...document.querySelectorAll('[role=dialog] [data-criar] svg')].length,
    }));
    await rec(p, `${w}px rótulos do protótipo e sem "›" nos blocos`, JSON.stringify(crit.blocos) === JSON.stringify(['Nova música', 'Novo vídeo', 'Novo álbum', 'Pre-save', 'Post no Social', 'Faixa de álbum']) && crit.mais.includes('Notícia (News)') && crit.svgs >= 19, crit);
    if (w >= 1000) {
      const adm = await p.getByText('Só admin', { exact: true }).boundingBox();
      const painel = await p.locator('[role=dialog][aria-label="Criar"]').boundingBox();
      const ultimo = await p.locator('[data-criar=painel]').boundingBox();
      await rec(p, `${w}px computador: painel alto, "Só admin" e o último item à vista sem rolar`, adm && ultimo && ultimo.y + ultimo.height <= 748 + 52 && painel.height > 600, { adm, painel, ultimo });
    }
    await rec(p, `${w}px admin: Mais opções (13) com "Só admin"`, /Mais opções \(13\)|Menos opções/.test(await txt(p)) && (await p.getByText('Só admin', { exact: true }).isVisible()) && (await p.locator('[role=dialog] [data-criar]').count()) >= 13 + 6);
    const caixa = await p.locator('[role=dialog][aria-label="Criar"]').boundingBox();
    await rec(p, `${w}px folha ${w >= 700 ? 'centralizada ≤ 560 px' : 'na largura da tela'}`, w >= 700 ? caixa.width <= 560 && Math.abs(caixa.x + caixa.width / 2 - (w + (w >= 1000 ? 240 : 0) * 0) / 2) < 140 : Math.abs(caixa.width - w) < 1, caixa);
    await p.getByRole('button', { name: 'Fechar' }).click(); await p.waitForTimeout(600);
    let h = await estadoHist(p);
    await rec(p, `${w}px ✕ fecha sem entrada sobrando`, !h.folha && !(h.over && h.over.length), h);
    await abrirCriar(p, w); await p.keyboard.press('Escape'); await p.waitForTimeout(600);
    h = await estadoHist(p);
    await rec(p, `${w}px Esc fecha sem entrada sobrando`, !h.folha && !(h.over && h.over.length), h);
    await abrirCriar(p, w); await p.click('[data-criar=album]'); await p.waitForTimeout(500);
    const sub = await txt(p);
    await rec(p, `${w}px subfolha Novo álbum (Registrar, Substituir, Retroativo) com ‹ Criar`, /Registrar novo/.test(sub) && /Substituir nos Charts/.test(sub) && /Retroativo/.test(sub));
    await p.locator('[role=dialog]').getByRole('button', { name: 'Criar' }).click(); await p.waitForTimeout(500);
    await rec(p, `${w}px ‹ Criar volta à raiz`, await p.locator('[data-criar=musica]').isVisible());
    await p.click('[data-criar=presave]'); await p.waitForTimeout(500);
    await rec(p, `${w}px subfolha Pre-save com 2 itens`, (await p.locator('[data-criar=presave-nova]').isVisible()) && (await p.locator('[data-criar=presave-minhas]').isVisible()));
    await p.goBack(); await p.waitForTimeout(700);
    h = await estadoHist(p);
    await rec(p, `${w}px voltar com subfolha aberta fecha a folha e fica em /`, h.url === '/' && !h.folha && !(h.over && h.over.length), h);
    await rec(p, `${w}px ✕/Esc/subfolhas sem erro no console`, errosDesde(p, m).length === 0, errosDesde(p, m));
    await fechar(p);
  }
  // jogador comum: Mais opções sem os 3 de admin
  {
    const p = await novaPagina({ width: 390, admin: false });
    await ir(p, '/');
    await abrirCriar(p, 390);
    await p.getByRole('button', { name: /Mais opções/ }).click(); await p.waitForTimeout(400);
    const ids = await p.evaluate(() => [...document.querySelectorAll('[role=dialog] [data-criar]')].map((e) => e.dataset.criar));
    await rec(p, 'jogador comum: Mais opções (10), sem Banners/Grade da TV/Painel', /Mais opções \(10\)|Menos opções/.test(await txt(p)) && !ids.some((i) => ['banners', 'grade-tv', 'painel'].includes(i)) && !(await p.getByText('Só admin', { exact: true }).count()), ids);
    await fechar(p);
  }
}

// =================================================================== 5. Meu Império
if (quer('imperio')) {
  secao = 'Meu Império';
  // [rótulo, URL, texto que só a tela de destino tem]
  const LINHAS = [
    ['Ponto', '/ponto', /Distribuir pontos/], ['Market', '/market', /EMPIRE MARKET/], ['Leilão', '/market/leilao', /LEILÃO/], ['Como ganhar prestígio', '/market/regras', /COMO GANHAR PRESTÍGIO/],
    ['Meus lançamentos', '/meus-lancamentos', /MEUS LANÇAMENTOS/i], ['Meus Spotlight Banners', G, /Cadastre músicas, vídeos/],
    ['Indicar', '/premiacoes/indicar', /Indique seus materiais/], ['Votação', '/premiacoes/votacao', /VOTAÇÃO/], ['Prêmios já ganhos', '/premiacoes', /Preencha as categorias/], ['Inscrição em festival', '/festivais/inscricao', /INSCRIÇÃO — FESTIVAIS/],
    ['Gestão de usuários', '/gestao-usuarios', /DESLOGAR, BLOQUEAR/], ['Uso do app', '/uso-do-app', /USO DO APP/], ['Beta test', '/beta-admin', /Beta test \(admin\)/], ['Banners', `${G}?acao=banners`, /Banners do Catálogo/i],
    ['Programação da Empire TV', `${G}?acao=empiretv`, /Gestão Empire TV/i], ['Painel do catálogo', `${G}?acao=empiretv`, /Gestão Empire TV/i],
    ['Canais oficiais', '/acesso-rapido', /CANAIS OFICIAIS/], ['Como usar', '/tutorial', /Toque num tema para abrir/], ['Todos os Artistas do Empire', '/artistas?filter=all', /EMPIRE ARTISTS/],
  ];
  for (const w of [390, 1300]) {
    for (const [rot, url, marca] of LINHAS) {
      const p = await novaPagina({ width: w });
      await ir(p, '/perfil', 1800);
      const m = p.erros.length;
      await p.locator('#app-scroll a', { hasText: new RegExp(`^${rot}`) }).first().click(); await p.waitForTimeout(1600);
      await conferir(p, `${w}px linha "${rot}"`, semAcao(url), m);
      await rec(p, `${w}px linha "${rot}" mostra a tela dela (${marca.source})`, marca.test(await txt(p)), (await txt(p)).slice(0, 120));
      // ?acao=editar abre o editor por cima (entrada própria): 2 voltar, como no Criar.
      for (let i = 0; i < (url.endsWith('acao=editar') ? 2 : 1); i++) { await p.goBack(); await p.waitForTimeout(900); }
      await rec(p, `${w}px "${rot}": voltar → /perfil`, (await loc(p)) === '/perfil', await loc(p));
      await fechar(p);
    }
    // artista, Gerenciar, Adicionar, Editar, Biblioteca, Entrar como usuário, Notificações, Sair
    const p = await novaPagina({ width: w });
    await ir(p, '/perfil', 1800);
    let m = p.erros.length;
    await p.locator('#app-scroll a[href*="/artistas/"]').first().click(); await p.waitForTimeout(1500);
    await conferir(p, `${w}px foto do artista`, (u) => decodeURIComponent(u) === '/artistas/Artista Teste', m);
    await p.goBack(); await p.waitForTimeout(1000);
    for (const nome of ['Gerenciar', 'Adicionar']) {
      m = p.erros.length;
      await p.locator('#app-scroll button', { hasText: new RegExp(`^${nome}$`) }).first().click(); await p.waitForTimeout(700);
      await rec(p, `${w}px "${nome}" abre o modal Gerenciar Artistas`, /Gerenciar Artistas/.test(await txt(p)) && errosDesde(p, m).length === 0, errosDesde(p, m));
      await p.goBack(); await p.waitForTimeout(900);
      const h = await estadoHist(p);
      await rec(p, `${w}px "${nome}": voltar fecha só o modal (fica em /perfil, sem entrada sobrando)`, !/Gerenciar Artistas/.test(await txt(p)) && h.url === '/perfil' && !(h.over && h.over.length), h);
    }
    m = p.erros.length;
    await p.locator('#app-scroll button', { hasText: /^Editar$/ }).first().click(); await p.waitForTimeout(500);
    await rec(p, `${w}px "Editar" abre a edição do perfil`, (await p.locator('#app-scroll button', { hasText: /^(Salvar|Cancelar)/ }).count()) > 0 && errosDesde(p, m).length === 0, errosDesde(p, m));
    await p.locator('#app-scroll button', { hasText: /^Cancelar/ }).first().click().catch(() => {}); await p.waitForTimeout(300);
    // Biblioteca (decisão do dono, 06/12): uma linha só, que leva à Biblioteca do Catálogo; 1 voltar volta ao Meu Império.
    await p.locator('#biblioteca').scrollIntoViewIfNeeded();
    const linhasBib = await p.evaluate(() => [...document.querySelectorAll('#biblioteca a, #biblioteca button')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
    await rec(p, `${w}px Biblioteca: uma linha "Biblioteca"`, JSON.stringify(linhasBib) === JSON.stringify(['Biblioteca Playlists, salvos e mais']), linhasBib);
    m = p.erros.length;
    await p.locator('#biblioteca a').first().click(); await p.waitForTimeout(1500);
    await conferir(p, `${w}px Meu Império › Biblioteca`, '/empire-play/biblioteca', m);
    await p.goBack(); await p.waitForTimeout(1000);
    const hb = await estadoHist(p);
    await rec(p, `${w}px 1 voltar da Biblioteca → Meu Império`, hb.url === '/perfil' && !hb.folha && !(hb.over && hb.over.length), hb);
    // Entrar como usuário: abre os campos
    m = p.erros.length;
    await p.locator('#app-scroll button', { hasText: /^Entrar como usuário/ }).first().click(); await p.waitForTimeout(400);
    await rec(p, `${w}px "Entrar como usuário" abre os campos`, (await p.locator('#app-scroll input').count()) > 0 && errosDesde(p, m).length === 0);
    // Notificações → tela empilhada /notificacoes (Task 15)
    m = p.erros.length;
    await p.locator('#app-scroll a', { hasText: /^Notificações/ }).first().click(); await p.waitForTimeout(900);
    await rec(p, `${w}px "Notificações" abre a tela /notificacoes`, (await loc(p)) === '/notificacoes' && (await p.locator('[data-notificacoes-beta]').count()) > 0 && errosDesde(p, m).length === 0, errosDesde(p, m));
    await p.goBack(); await p.waitForTimeout(800);
    {
      const h = await estadoHist(p);
      await rec(p, `${w}px voltar da tela Notificações volta ao Meu Império (/perfil)`, h.url === '/perfil' && !(h.over && h.over.length), h);
    }
    await ir(p, '/perfil', 1800);
    // Sair
    await p.locator('#app-scroll button', { hasText: /^Sair$/ }).first().click(); await p.waitForTimeout(2000);
    await rec(p, `${w}px "Sair" limpa o login`, !(await p.evaluate(() => localStorage.getItem('empire_login_user'))));
    await fechar(p);
  }
  // Tela empilhada (protótipo): "‹ tela anterior | Meu Império", sem o topo do app; no celular sem a barra de baixo
  for (const w of [390, 768, 1300]) {
    const p = await novaPagina({ width: w });
    await ir(p, '/perfil', 1800);
    const cab = await p.evaluate(() => ({
      topo: !!document.querySelector('header button[aria-label="Criar"], header button[aria-label="Pesquisar"], header a[aria-label="Perfil"]'),
      titulo: document.querySelector('header h1')?.textContent.trim(),
      voltar: document.querySelector('header button[aria-label^="Voltar para"]')?.textContent.trim(),
      barra: !!document.querySelector('nav[aria-label="Abas"].fixed.inset-x-0'),
      trilho: !!document.querySelector('nav[aria-label="Abas"].w-\\[92px\\]'),
      lateral: !!document.querySelector('aside[aria-label="Navegação"]'),
    }));
    const t = tamanhoDe(w);
    await rec(p, `${w}px /perfil: cabeçalho "‹ Início | Meu Império", sem o topo do app, ${t === 'celular' ? 'sem a barra de baixo' : t === 'tablet' ? 'com o trilho' : 'com a barra lateral'}`, !cab.topo && /^Meu Império/.test(cab.titulo || '') && cab.voltar === 'Início' && (t === 'celular' ? !cab.barra : t === 'tablet' ? cab.trilho : cab.lateral), cab);
    await p.click('header button[aria-label^="Voltar para"]'); await p.waitForTimeout(1200);
    await rec(p, `${w}px /perfil aberto direto: "‹ Início" leva ao Início`, (await loc(p)) === '/', await loc(p));
    // vindo do Fórum: "‹ Fórum" volta UMA tela
    await tocarAba(p, 'forum');
    await p.click('header a[aria-label="Perfil"]'); await p.waitForTimeout(1500);
    const rot = await p.evaluate(() => document.querySelector('header button[aria-label^="Voltar para"]')?.textContent.trim());
    await p.click('header button[aria-label^="Voltar para"]'); await p.waitForTimeout(1200);
    await rec(p, `${w}px Fórum → foto → "‹ Fórum" volta ao Fórum`, rot === 'Fórum' && (await loc(p)).split('?')[0] === '/empire-play/forum', { rot, url: await loc(p) });
    // Início → Meu Império → Gestão → voltar: o "‹" nomeia a entrada para onde volta (Início), não a última tela vista
    await tocarAba(p, 'inicio');
    await p.click('header a[aria-label="Perfil"]'); await p.waitForTimeout(1500);
    await p.locator('#app-scroll a', { hasText: /^Meus Spotlight Banners/ }).first().click(); await p.waitForTimeout(1500);
    await p.goBack(); await p.waitForTimeout(1200);
    const rot2 = await p.evaluate(() => document.querySelector('header button[aria-label^="Voltar para"]')?.textContent.trim());
    await p.click('header button[aria-label^="Voltar para"]'); await p.waitForTimeout(1200);
    await rec(p, `${w}px Início → Meu Império → Gestão → voltar: "‹ Início" e ele volta ao Início`, rot2 === 'Início' && (await loc(p)) === '/', { rot2, url: await loc(p) });
    // texto longo no "‹": não escapa do botão (padding e truncate)
    const bt = await p.evaluate(() => { const b = document.querySelector('header button[aria-label^="Voltar para"]'); if (!b) return null; const cs = getComputedStyle(b); return { pl: parseFloat(cs.paddingLeft), pr: parseFloat(cs.paddingRight) }; });
    await rec(p, `${w}px "‹" com padding ≥ 4 px dos dois lados`, !bt || (bt.pl >= 4 && bt.pr >= 4), bt);
    if (w !== 1300) {
      const cel = await p.evaluate(() => !!document.querySelector('nav[aria-label="Abas"]'));
      await rec(p, `${w}px de volta ao Fórum: navegação de baixo/trilho de volta`, cel);
    }
    await fechar(p);
  }
  // jogador comum: sem grupo Admin
  {
    const p = await novaPagina({ width: 390, admin: false });
    await ir(p, '/perfil', 1800);
    const t = await txt(p);
    await rec(p, 'jogador comum: Meu Império sem o grupo Admin', !/Gestão de usuários|Entrar como usuário/.test(t) && /Economia/.test(t), t.slice(0, 120));
    await fechar(p);
  }
}

// =================================================================== 6. barra lateral (computador) e trilho
if (quer('lateral')) {
  secao = 'Barra lateral';
  const ATALHOS = [['Minhas playlists', '/empire-play/biblioteca?lista=minhas'], ['Salvos', '/empire-play/biblioteca?lista=salvos'], ['Ponto', '/ponto'], ['Perfil e economia', '/perfil'], ['Meus lançamentos', `${G}?acao=editar`]];
  const p = await novaPagina({ width: 1300 });
  await ir(p, '/');
  for (const [rot, url] of ATALHOS) {
    const m = p.erros.length;
    await p.locator('aside a', { hasText: new RegExp(`^${rot}$`) }).first().click(); await p.waitForTimeout(1500);
    // Atalhos da Biblioteca: a tela tira o ?lista= da URL e abre a folha da lista (não ficam "marcados": são atalhos de folha).
    const bib = url.includes('biblioteca');
    await conferir(p, `atalho "${rot}"`, bib ? '/empire-play/biblioteca' : semAcao(url), m);
    if (!bib) {
      const ativo = await p.locator('aside a', { hasText: new RegExp(`^${rot}$`) }).first().getAttribute('aria-current');
      await rec(p, `atalho "${rot}" marcado`, ativo === 'page', ativo);
    }
    if (bib) {
      const nome = rot;
      await rec(p, `"${rot}" abre a lista dele na folha da Biblioteca`, await p.getByRole('dialog', { name: nome }).isVisible());
      await p.goBack(); await p.waitForTimeout(800);
      await rec(p, `"${rot}": voltar fecha só a folha`, !(await p.locator('[role=dialog]').count()) && (await loc(p)) === '/empire-play/biblioteca', await loc(p));
    }
    if (url.endsWith('acao=editar')) {
      await rec(p, 'atalho "Meus lançamentos" abre o editor', /EDITAR LANÇAMENTOS/.test(await txt(p)));
      await p.goBack(); await p.waitForTimeout(800); // fecha o editor (camada própria)
    }
  }
  for (const [id, para] of ABAS) {
    const m = p.erros.length;
    await tocarAba(p, id);
    // O atalho "Salvos" (acima) deixa o Catálogo em Biblioteca: a aba volta onde o jogador parou nela (memória da aba).
    const esperado = id === 'catalogo' ? (u) => ['/empire-play', '/empire-play/biblioteca'].includes(u.split('?')[0]) : (u) => u.split('?')[0] === para;
    await conferir(p, `lateral: aba ${ROTULO_ABA[id]}`, esperado, m);
  }
  {
    const m = p.erros.length;
    await p.locator('aside a[aria-label="Início"]').first().click(); await p.waitForTimeout(1200);
    await conferir(p, 'lateral: logo → Início', '/', m);
    await p.locator('aside button', { hasText: 'Criar' }).first().click(); await p.waitForTimeout(500);
    await rec(p, 'lateral: Criar abre a folha', await p.locator('[role=dialog][aria-label="Criar"]').isVisible());
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  }
  // topo do computador: campo de busca, sino, foto, selo
  {
    let m = p.erros.length;
    await p.click('header button[aria-label="Pesquisar"]'); await p.waitForTimeout(500);
    await rec(p, 'computador: campo de busca abre a busca', await p.getByPlaceholder('Buscar músicas, vídeos, álbuns, artistas…').isVisible());
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    await p.click('header a[aria-label="Perfil"]'); await p.waitForTimeout(1500);
    await conferir(p, 'computador: foto → Meu Império', '/perfil', m);
  }
  await fechar(p);
}

// =================================================================== 7. topo (celular/tablet) e fileiras
if (quer('fileiras')) {
  secao = 'Topo e fileiras';
  for (const w of [390, 768]) {
    const p = await novaPagina({ width: w });
    await ir(p, '/tv');
    let m = p.erros.length;
    await p.click('header a[aria-label="Início"]'); await p.waitForTimeout(1200);
    await conferir(p, `${w}px logo → Início`, '/', m);
    await p.click('header button[aria-label="Pesquisar"]'); await p.waitForTimeout(500);
    await rec(p, `${w}px lupa abre a busca`, await p.getByPlaceholder('Buscar músicas, vídeos, álbuns, artistas…').isVisible());
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    await p.click('header button[aria-label="Beta test: abrir opções"]'); await p.waitForTimeout(500);
    await rec(p, `${w}px selo BETA abre a folha do Beta`, await p.getByRole('dialog', { name: 'Você está no Beta test' }).isVisible());
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    m = p.erros.length;
    await p.click('header a[aria-label="Perfil"]'); await p.waitForTimeout(1500);
    await conferir(p, `${w}px foto → Meu Império`, '/perfil', m);
    // fileira do Início
    await ir(p, '/');
    for (const [rot, url] of [['Empire TV', '/tv'], ['Turnês', '/tours'], ['Para você', '/']]) {
      m = p.erros.length;
      await p.locator('[data-scroll-item] a, [data-scroll-item] button', { hasText: new RegExp(`^${rot}$`) }).first().click(); await p.waitForTimeout(1500);
      await conferir(p, `${w}px Início › ${rot}`, url, m);
      const sel = await p.evaluate(() => [...document.querySelectorAll('[data-scroll-item] [aria-current="page"], [data-scroll-item] [aria-pressed="true"]')].map((e) => e.textContent.trim()));
      await rec(p, `${w}px Início › ${rot} selecionada`, sel.includes(rot), sel);
    }
    // Fileira do Social (aparece em /acervo). A lista é a de `src/lib/casca/fileiras.ts`
    // (ITENS_SOCIAL): Feed · Vídeos · Tá na Mídia · Imprensa · Perfis. Antes de clicar item por
    // item, confere a fileira INTEIRA: quando ela muda — foi o que aconteceu em `2f3e3d8e`, que
    // tirou "News" (foi para a Imprensa, em /acervo) e "Config" (ficou só na barra de abas da
    // própria tela do Social) e pôs "Vídeos" e "Perfis" — isto reprova mostrando a lista na mão,
    // em vez de estourar 30 s esperando um rótulo que não existe mais.
    const FILEIRA_SOCIAL = [['Feed', '/social?aba=Feed'], ['Vídeos', '/social?aba=Videos'], ['Tá na Mídia', '/social?aba=Midia'], ['Imprensa', '/acervo'], ['Perfis', '/social?aba=Perfis']];
    await ir(p, '/acervo');
    const rotulosSocial = await p.evaluate(() => [...document.querySelectorAll('[role=group][aria-label="Social"] [data-scroll-item]')].map((e) => e.textContent.trim()));
    const fileiraSocialIgual = JSON.stringify(rotulosSocial) === JSON.stringify(FILEIRA_SOCIAL.map(([r]) => r));
    await rec(p, `${w}px fileira do Social: ${FILEIRA_SOCIAL.map(([r]) => r).join(' · ')}`, fileiraSocialIgual, rotulosSocial);
    for (const [rot, url] of fileiraSocialIgual ? FILEIRA_SOCIAL : []) {
      await ir(p, '/acervo');
      m = p.erros.length;
      await p.locator('[data-scroll-item] a, [data-scroll-item] button', { hasText: new RegExp(`^${rot}$`) }).first().click(); await p.waitForTimeout(1500);
      await conferir(p, `${w}px Social › ${rot}`, url, m);
    }
    await ir(p, '/social');
    const imp = p.locator('[data-scroll-item] a, [data-scroll-item] button', { hasText: /^Imprensa$/ }).first();
    m = p.erros.length;
    await imp.click(); await p.waitForTimeout(1500);
    await conferir(p, `${w}px /social › Imprensa`, '/acervo', m);
    await fechar(p);
  }
}

// =================================================================== 8. links diretos (Review Focus 5)
if (quer('links')) {
  secao = 'Links diretos';
  const LINKS = [
    ['/empire-play/forum?tab=musicas&id=abc', (p) => temTexto(/Tópico de Teste/)(p), '/empire-play/forum?tab=musicas&id=abc'],
    // A folha de comentários é um [role=dialog] com o nome "Comentários · N" (o número entrou depois); heading não tem.
    ['/social?postId=p1', async (p) => (await p.getByRole('dialog', { name: /^Comentários/ }).isVisible()) && /Post de teste p1/.test(await txt(p)), '/social?postId=p1'],
    [`${G}?tab=album&nome=Teste`, telaBeta('novo-album'), `${G}?tab=album&nome=Teste`],
    [`${G}?acao=xyz`, temTexto(/Cadastre músicas, vídeos/), (u) => u.startsWith(G)],
    [`${G}?acao=editar`, temTexto(/EDITAR LANÇAMENTOS/), G],
    [`${G}?tab=musica`, telaBeta('nova-musica'), `${G}?tab=musica`],
    ['/empire-play/gestao-presave?aba=nova', async (p) => p.locator('h2', { hasText: 'Nova campanha de pre-save' }).isVisible(), '/empire-play/gestao-presave?aba=nova'],
    // `?aba=News` é link antigo: a News foi para a Imprensa e o Social manda para lá (replace).
    ['/social?aba=News', async (p) => p.locator('h2', { hasText: /Empire\s*News/ }).first().isVisible(), '/acervo?aba=News'],
    ['/acervo?aba=entrevistas', temTexto(/ENTREVISTAS/i), '/acervo?aba=entrevistas'],
    ['/perfil?biblioteca=salvos', async (p) => p.getByRole('dialog', { name: 'Salvos' }).getByText('Faixa de Teste').isVisible(), '/empire-play/biblioteca'],
    // Sala inexistente (sem programa no ar na grade simulada): a TV volta à aba Empire TV do Beta (Task 13), sem `?sala=`, com o
    // cartão da sala "vazio" ("Nada no ar agora") logo abaixo da fileira do Início.
    ['/tv?sala=x', async (p) => {
      const r = await p.evaluate(() => {
        const aba = document.querySelector('[data-aba-empire-tv]');
        const cartao = aba?.querySelector('[data-cartao-sala]');
        const fileira = document.querySelector('[data-scroll-item="tv"]')?.parentElement;
        return {
          aba: !!aba,
          cartao: cartao?.getAttribute('data-cartao-sala') ?? null,
          apoio: aba?.querySelector('[data-apoio-sala]')?.textContent ?? '',
          semSala: !new URLSearchParams(location.search).has('sala'),
          abaAbaixo: !!aba && !!fileira && Math.round(aba.getBoundingClientRect().top) >= Math.round(fileira.getBoundingClientRect().bottom) - 1,
        };
      });
      return r.aba && r.cartao === 'vazio' && /Nada no ar agora/.test(r.apoio) && r.semSala && r.abaAbaixo;
    }, '/tv'],
  ];
  for (const w of [390, 1300]) {
    for (const [rota, ok, url] of LINKS) {
      // Só o link do post tem um post no feed (Social › Imprensa a 390 px às vezes dá um erro
      // interno do roteador — `_nonReactive`, corrida do pré-carregamento; ver pendências no manual).
      const p = await novaPagina({ width: w, comPost: rota.includes('postId') });
      const m = p.erros.length;
      await ir(p, rota, 2200);
      await rec(p, `${w}px ${rota} abre a tela esperada`, await ok(p));
      await conferir(p, `${w}px ${rota}`, url, m, { minimo: 1 });
      await fechar(p);
    }
  }
  // 404 em português
  const p = await novaPagina({ width: 390 });
  const m = p.erros.length;
  await ir(p, '/nao-existe-xyz');
  await rec(p, '404 em português com "Voltar ao Início"', /Página não encontrada/.test(await txt(p)) && /Voltar ao Início/.test(await txt(p)) && errosDesde(p, m, /404 \(Not Found\)/).length === 0, errosDesde(p, m, /404/));
  await fechar(p);
}

// =================================================================== 9. Vendo como
if (quer('vendo')) {
  secao = 'Vendo como';
  for (const w of [320, 390, 1300]) {
    const p = await novaPagina({ width: w, impersonar: true });
    await ir(p, '/');
    const faixa = p.locator('[role=status]', { hasText: 'Vendo como' });
    const r = await p.evaluate(() => ({ classe: document.documentElement.classList.contains('casca-vendo-como'), pad: parseFloat(getComputedStyle(document.getElementById('app-scroll')).paddingTop) }));
    await rec(p, `${w}px com backup: faixa "Vendo como" aparece`, (await faixa.isVisible()) && r.classe, r);
    const bt = await p.getByRole('button', { name: 'Voltar a ser admin' }).first().boundingBox();
    await rec(p, `${w}px "Voltar a ser admin" ≥ 44 px de alto e na tela`, bt && bt.height >= 44 && bt.x + bt.width <= w, bt);
    await rec(p, `${w}px sem rolagem lateral com a faixa`, await semRolagemH(p));
    for (const rota of ['/perfil', '/charts', '/social']) {
      await ir(p, rota, 1200);
      await rec(p, `${w}px faixa em ${rota}`, await faixa.isVisible());
    }
    if (w === 390) await foto(p, 'vendo-como-390.png');
    await fechar(p);
  }
  for (const w of [390, 1300]) {
    const p = await novaPagina({ width: w, impersonar: true });
    await ir(p, '/');
    await p.getByRole('button', { name: 'Voltar a ser admin' }).first().click(); await p.waitForTimeout(2200);
    const r = await p.evaluate(() => ({ faixa: /Vendo como/.test(document.body.innerText), backup: localStorage.getItem('empire_admin_impersonate_backup'), usuario: JSON.parse(localStorage.getItem('empire_login_user') || '{}').usuario, nav: performance.getEntriesByType('navigation')[0].type }));
    await rec(p, `${w}px "Voltar a ser admin": recarrega como admin, sem faixa`, !r.faixa && !r.backup && r.usuario === 'nova.valente' && r.nav === 'reload', r);
    await fechar(p);
  }
  {
    const p = await novaPagina({ width: 390, impersonar: true, backupRuim: true });
    await ir(p, '/');
    const m = p.erros.length;
    await p.getByRole('button', { name: 'Voltar a ser admin' }).first().click(); await p.waitForTimeout(900);
    const r = await p.evaluate(() => ({ faixa: /Vendo como/.test(document.body.innerText), aviso: /Não foi possível voltar a ser admin\. Saia e entre de novo\./.test(document.body.innerText), pad: parseFloat(getComputedStyle(document.getElementById('app-scroll')).paddingTop) }));
    await rec(p, '"Voltar a ser admin" com a cópia do login ilegível: a faixa some, o topo sobe e aparece o aviso', !r.faixa && r.aviso && r.pad < 60 && errosDesde(p, m).length === 0, r);
    await fechar(p);
  }
  for (const [nome, opts] of [['Beta sem backup', {}], ['jogador comum', { admin: false }], ['versão anterior com backup', { versao: 'anterior', impersonar: true }]]) {
    const p = await novaPagina({ width: 390, ...opts });
    await ir(p, '/');
    await rec(p, `${nome}: sem faixa "Vendo como"`, !(await p.locator('[role=status]', { hasText: 'Vendo como' }).count()));
    await fechar(p);
  }
}

// =================================================================== 10. sino
if (quer('sino')) {
  secao = 'Sino';
  for (const [n, esperado] of [[3, '3'], [12, '9+'], [0, null]]) {
    const p = await novaPagina({ width: 390, naoLidas: n });
    await ir(p, '/', 2200);
    const r = await p.evaluate(() => { const bt = document.querySelector('header button[aria-label*="otificações"]'); return bt && { label: bt.getAttribute('aria-label'), txt: bt.innerText.trim() }; });
    await rec(p, `sino com ${n} não lidas mostra ${esperado ?? 'nada'}`, r && (esperado ? r.txt.includes(esperado) && r.label === `${n} notificações não lidas` : r.txt === '' && r.label === 'Notificações'), r);
    if (n === 12) await foto(p, 'sino-9mais-390.png');
    if (n === 3) {
      await p.click('header button[aria-label*="otificações"]'); await p.waitForTimeout(900);
      await rec(p, 'tocar no sino abre a tela /notificacoes (sem painel)', (await loc(p)) === '/notificacoes' && (await p.locator('button[aria-label="Configurar notificações"]').count()) === 0);
      await p.goBack(); await p.waitForTimeout(700);
      let h = await estadoHist(p);
      await rec(p, 'voltar da tela Notificações volta ao Início (/), sem camada sobrando', h.url === '/' && !(h.over && h.over.length), h);
      await p.click('header button[aria-label*="otificações"]'); await p.waitForTimeout(900);
      await p.locator('a', { hasText: 'Bia Teste' }).first().click(); await p.waitForTimeout(1500);
      h = await estadoHist(p);
      await rec(p, 'tocar numa notificação abre o tópico', h.url.startsWith('/empire-play/forum?'), h);
      // O tópico do Fórum é uma camada própria por cima da lista: 1 voltar fecha o tópico, o 2º volta às Notificações, o 3º ao Início.
      await p.goBack(); await p.waitForTimeout(900);
      const meio = (await estadoHist(p)).url;
      await p.goBack(); await p.waitForTimeout(900);
      const meio2 = (await estadoHist(p)).url;
      await p.goBack(); await p.waitForTimeout(900);
      h = await estadoHist(p);
      h.meio = meio; h.meio2 = meio2;
      await rec(p, 'voltar do tópico → lista do Fórum → Notificações → Início', meio.startsWith('/empire-play/forum') && meio2 === '/notificacoes' && h.url === '/' && !(h.over && h.over.length), h);
      await tocarAba(p, 'charts');
      await rec(p, 'toque seguinte em Charts vai para Charts', (await loc(p)) === '/charts', await loc(p));
    }
    await fechar(p);
  }
}

// =================================================================== 11. troca beta ⇄ anterior sem parar o player nem perder texto
if (quer('troca')) {
  secao = 'Troca de versão';
  for (const w of [390, 1300]) {
    const p = await novaPagina({ width: w });
    await ir(p, '/empire-play/playlists/pl1', 1800);
    const m = p.erros.length;
    await p.locator('li', { hasText: 'Faixa de Teste' }).first().click(); await p.waitForTimeout(1500);
    const tocando = await p.evaluate(() => { const a = [...document.querySelectorAll('audio')].find((x) => x.src.includes('teste-audio')); return a && { paused: a.paused, t: a.currentTime }; });
    await rec(p, `${w}px faixa tocando`, tocando && !tocando.paused, tocando);
    // O texto digitado tem de sobreviver à troca de versão sem remontar a tela. O Fórum deixou de servir para isso
    // (a lista do Beta e a de hoje são componentes diferentes, fase 2+3); a lista de Artistas é a mesma tela nas duas
    // versões, então o mesmo campo de busca continua provando que a troca não perde texto. O Fórum é conferido à parte (abaixo).
    await p.evaluate(() => { history.pushState({}, '', '/artistas'); dispatchEvent(new PopStateEvent('popstate', { state: history.state })); });
    await p.waitForTimeout(1500);
    const busca = p.getByPlaceholder(/Buscar artista/);
    await busca.fill('rascunho');
    await p.evaluate(() => { document.querySelectorAll('audio').forEach((a) => { a.__marca = 'mesmo-audio'; }); });
    const url0 = await loc(p);
    const nav0 = await p.evaluate(() => performance.getEntriesByType('navigation').length);
    // Beta → anterior pelo selo
    await p.click('header button[aria-label="Beta test: abrir opções"]'); await p.waitForTimeout(500);
    await p.getByRole('button', { name: 'Voltar para a versão anterior' }).click(); await p.waitForTimeout(500);
    await p.getByRole('button', { name: 'Voltar agora' }).click(); await p.waitForTimeout(1500);
    const st = async () => p.evaluate(() => { const a = [...document.querySelectorAll('audio')].find((x) => x.src.includes('teste-audio')); const i = [...document.querySelectorAll('input')].find((x) => /Buscar artista/.test(x.placeholder)); return { paused: a ? a.paused : null, mesmo: a?.__marca === 'mesmo-audio', t: a?.currentTime, url: location.pathname + location.search, campo: i?.value, beta: document.documentElement.classList.contains('casca-beta'), menu: !!document.querySelector('button[aria-label="Abrir menu"]') }; });
    const a1 = await st();
    await rec(p, `${w}px Beta → anterior: na versão anterior (☰), áudio tocando (mesmo <audio>), URL igual, "rascunho" no campo`, !a1.beta && a1.menu && a1.paused === false && a1.mesmo && a1.url === url0 && a1.campo === 'rascunho', a1);
    // anterior → Beta pela faixa
    await p.getByRole('button', { name: 'Ir para o Beta test' }).click(); await p.waitForTimeout(1500);
    const a2 = await st();
    await rec(p, `${w}px anterior → Beta: áudio tocando, URL igual, "rascunho" no campo`, a2.beta && a2.paused === false && a2.mesmo && a2.url === url0 && a2.campo === 'rascunho' && a2.t > tocando.t, a2);
    // Fórum depois da troca: no Beta abre a lista nova (campo "Pesquisar tópicos"), na versão anterior a de hoje ("Pesquisar tópicos em …").
    await tocarAba(p, 'forum'); await p.waitForTimeout(1200);
    await rec(p, `${w}px Fórum no Beta: lista nova (campo "Pesquisar tópicos"), no mesmo caminho /empire-play/forum`, (await p.getByRole('textbox', { name: 'Pesquisar tópicos' }).count()) === 1 && (await loc(p)).startsWith('/empire-play/forum'), await loc(p));
    await rec(p, `${w}px troca sem recarregar a página`, (await p.evaluate(() => performance.getEntriesByType('navigation').length)) === nav0 && (await p.evaluate(() => performance.getEntriesByType('navigation')[0].type)) !== 'reload');
    await rec(p, `${w}px troca sem erro no console`, errosDesde(p, m).length === 0, errosDesde(p, m));
    await fechar(p);
  }
}

// =================================================================== 12. mini player não cobre o conteúdo (A3)
if (quer('player')) {
  secao = 'Mini player';
  for (const w of [390, 768, 1300]) {
    const p = await novaPagina({ width: w, height: 700 });
    await ir(p, '/empire-play/playlists/pl1', 1800);
    const m = p.erros.length;
    await p.locator('li', { hasText: 'Faixa de Teste' }).first().click(); await p.waitForTimeout(1200);
    for (const rota of ['/empire-play/playlists/pl1', '/ponto', '/perfil']) {
      if (rota !== '/empire-play/playlists/pl1') {
        // navegação dentro do app (o player continua)
        await p.evaluate((r) => { history.pushState({}, '', r); dispatchEvent(new PopStateEvent('popstate', { state: history.state })); }, rota);
        await p.waitForTimeout(1600);
      }
      await p.evaluate(() => { const s = document.getElementById('app-scroll'); s.scrollTop = s.scrollHeight; });
      await p.waitForTimeout(500);
      const r = await p.evaluate(() => {
        const mini = document.querySelector('[data-player-beta]');
        const s = document.getElementById('app-scroll');
        const filhos = [...s.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.height > 0 && r.width > 0 && cs.position !== 'fixed' && cs.visibility !== 'hidden' && e.children.length === 0 && (e.textContent.trim() || e.tagName === 'IMG' || e.tagName === 'svg'); });
        const fundo = Math.max(...filhos.map((e) => e.getBoundingClientRect().bottom));
        const barra = document.querySelector('nav[aria-label="Abas"].fixed.inset-x-0');
        return { mini: mini ? Math.round(mini.getBoundingClientRect().top) : null, miniBase: mini ? Math.round(mini.getBoundingClientRect().bottom) : null, barra: barra ? Math.round(barra.getBoundingClientRect().top) : null, fundo: Math.round(fundo), alt: innerHeight };
      });
      const limite = Math.min(r.mini ?? Infinity, r.barra ?? Infinity);
      await rec(p, `${w}px ${rota} com faixa tocando: o último item fica todo acima do player${r.barra !== null ? ' e da barra' : ''}`, r.mini !== null && r.fundo <= limite && (r.barra === null || r.miniBase <= r.barra), r);
    }
    if (w >= 700) {
      // Tablet: mini flutuante 12 px acima da borda; computador: barra de 84 px colada embaixo (Task 8 da 1c).
      const r = await p.evaluate(() => { const m = document.querySelector('[data-player-beta]').getBoundingClientRect(); const lado = document.querySelector('aside[aria-label="Navegação"]'); return { base: innerHeight - m.bottom, alt: m.height, lado: lado ? Math.round(lado.getBoundingClientRect().bottom) : null, topo: Math.round(m.top) }; });
      if (w < 1000) await rec(p, `${w}px mini player 12 px acima da borda de baixo`, Math.abs(r.base - 12) < 1.5 && Math.abs(r.alt - 54) < 1.5, r);
      else await rec(p, `${w}px barra do player colada embaixo (84 px) e a barra lateral termina em cima dela`, Math.abs(r.base) < 1.5 && Math.abs(r.alt - 84) < 1.5 && r.lado !== null && r.lado <= r.topo, r);
    }
    await rec(p, `${w}px mini player sem erro no console`, errosDesde(p, m).length === 0, errosDesde(p, m));
    await fechar(p);
  }
}

// =================================================================== 13. puxar para atualizar (A2)
if (quer('puxar')) {
  secao = 'Puxar para atualizar';
  /** Arrasta o dedo de (x, y) para baixo `dy` px (CDP); `soltar` = touchEnd (senão touchCancel). */
  async function puxar(p, x, y, dy, soltar) {
    const cdp = await p.context().newCDPSession(p);
    const t = (type, yy) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x, y: yy }] });
    await t('touchStart', y);
    for (let i = 1; i <= 12; i++) { await t('touchMove', y + (dy * i) / 12); await p.waitForTimeout(16); }
    const texto = await p.evaluate(() => document.querySelector('[role=status][aria-live=polite]')?.textContent.trim() || '');
    await t(soltar ? 'touchEnd' : 'touchCancel', y + dy);
    return texto;
  }
  for (const [w, rota, espera, nome] of [
    [390, '/', 'Solte para atualizar', 'celular, Início'],
    [768, '/', 'Solte para atualizar', 'tablet, Início'],
    [768, '/charts', 'Solte para atualizar', 'tablet, Charts (rolagem interna no topo)'],
    [390, '/charts', 'Solte para atualizar', 'celular, Charts (rolagem interna no topo)'],
    [1300, '/', '', 'computador: não puxa'],
  ]) {
    const p = await novaPagina({ width: w, toque: true });
    await ir(p, rota, 2000);
    const x = w >= 700 ? Math.round((w + (w >= 1000 ? 240 : 92)) / 2) : Math.round(w / 2);
    const texto = await puxar(p, x, 260, 220, false);
    await rec(p, `${nome}: ${espera ? `"${espera}"` : 'nenhum indicador'}`, texto === espera, { texto });
    await fechar(p);
  }
  {
    // soltar depois do limiar recarrega
    const p = await novaPagina({ width: 768, toque: true });
    await ir(p, '/', 2000);
    await puxar(p, 430, 260, 220, true);
    await p.waitForTimeout(2500);
    const tipo = await p.evaluate(() => performance.getEntriesByType('navigation')[0].type);
    await rec(p, 'tablet: soltar depois de 70 px recarrega a página', tipo === 'reload', { tipo });
    await fechar(p);
  }
  {
    // item de fileira (ScrollRow) não puxa
    const p = await novaPagina({ width: 390, toque: true });
    await ir(p, '/', 2000);
    const bx = await p.locator('[data-scroll-item]').first().boundingBox();
    const texto = await puxar(p, Math.round(bx.x + bx.width / 2), Math.round(bx.y + bx.height / 2), 220, false);
    await rec(p, 'toque que começa num item da fileira não puxa', texto === '', { texto });
    await fechar(p);
  }
}

// =================================================================== tabela
await b.close();
const falhas = results.filter((r) => !r.ok && !r.pend);
const pendentes = results.filter((r) => !r.ok && r.pend);
const sobrando = PENDENCIAS.filter((x) => !x.bateu);
const porSecao = {};
for (const r of results) { (porSecao[r.secao] ||= { ok: 0, falha: 0, pend: 0 }); r.ok ? porSecao[r.secao].ok++ : r.pend ? porSecao[r.secao].pend++ : porSecao[r.secao].falha++; }
const md = [
  '# Casca nova do Beta — conferência no navegador',
  '',
  `Gerado por \`node scripts/navegador/casca-beta.mjs\`${SO.length ? ` (SO=${SO.join(',')})` : ''} contra ${BASE}. Login e \`/api/*\` simulados, hosts de fora bloqueados.`,
  '',
  `**${results.length - falhas.length - pendentes.length}/${results.length} ok**${falhas.length ? ` — ${falhas.length} falha(s); prints em \`saida/falhas/\`` : ''}${pendentes.length ? ` — ${pendentes.length} pendência(s) conhecida(s) (defeito do app, à espera de decisão)` : ''}.`,
  '',
  ...(pendentes.length ? ['Pendências conhecidas:', '', ...[...new Set(pendentes.map((r) => r.pend))].map((t) => `- ${t}`), ''] : []),
  '| Parte | ok | falha | pendência |',
  '|---|---|---|---|',
  ...Object.entries(porSecao).map(([s, c]) => `| ${s} | ${c.ok} | ${c.falha} | ${c.pend} |`),
  '',
  '| # | Parte | Passo | Resultado |',
  '|---|---|---|---|',
  ...results.map((r, i) => `| ${i + 1} | ${r.secao} | ${r.nome.replace(/\|/g, '\\|')} | ${r.ok ? 'ok' : `**${r.pend ? 'PENDENTE' : 'FALHA'}** ${r.ev.replace(/\|/g, '\\|')}${r.print ? ` ([print](${r.print}))` : ''}`} |`),
  '',
].join('\n');
// Rodada parcial (SO=) vai para outro arquivo: a tabela do git é sempre a completa.
writeFileSync(join(SAIDA, SO.length ? 'casca-beta-resultado-parcial.md' : 'casca-beta-resultado.md'), md);
console.log(`\n${results.length - falhas.length - pendentes.length}/${results.length} ok${pendentes.length ? ` (+${pendentes.length} pendência(s) conhecida(s))` : ''}`);
if (pendentes.length) console.log('PENDÊNCIAS CONHECIDAS (defeito do app, não do roteiro):\n' + [...new Set(pendentes.map((r) => r.pend))].map((t) => `  - ${t}`).join('\n'));
if (sobrando.length && !SO.length) console.log('PENDÊNCIAS QUE NÃO FALHARAM MAIS (tirar da lista PENDENCIAS):\n' + sobrando.map((x) => `  - ${x.porque}`).join('\n'));
if (falhas.length) console.log('FALHAS:\n' + falhas.map((f) => `  [${f.secao}] ${f.nome}`).join('\n'));
process.exit(falhas.length ? 1 : 0);
