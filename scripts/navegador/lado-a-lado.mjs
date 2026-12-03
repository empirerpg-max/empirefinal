// Capturas protótipo | app lado a lado, para conferir a fidelidade visual de cada tela.
// Um PNG por cena × largura: protótipo à esquerda, app à direita, rótulo em cima.
//
// Uso (app de pé em BASE, padrão http://localhost:8799):
//   CENAS=inicio,imperio FOTOS=pasta LARGURAS=390,768,1300 node scripts/navegador/lado-a-lado.mjs
//   (CENAS sem valor = todas as cenas da tabela CENAS abaixo)
//   opcional: LEGENDAS=arquivo.json — { "<cena>": { "confere": "o que a captura confere",
//   "falta": ["diferença que ficou (e a fase que resolve)", ...] } }: escreve essas linhas no
//   alto da própria captura, para quem a vê saber o que olhar e o que ainda é diferente.
//
// Protótipo: docs/superpowers/prototipos/2026-11-25-nova-navegacao.html aberto em file://
// com a rede bloqueada; tamanho pelo seletor do protótipo ([data-device="phone"|"tablet"|
// "desktop"]), fonte "Geist (escolhida)", tema escuro; tela pelo botão "Ver" da lista
// de telas (chama irPara(id) do protótipo) ou pelas funções do próprio protótipo.
// App: dados falsos de comum.mjs, relógio fixo, mesma altura da tela do protótipo.
//
// Cada task que cria tela soma uma cena em CENAS.

import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { carregarPlaywright, abrirPagina, instalarChatFalso, BASE_PADRAO, DADOS_INICIO, DADOS_PLAYER, DADOS_PONTO, AGORA_PADRAO, irNoApp } from './comum.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const PROTOTIPO = pathToFileURL(resolve(AQUI, '../../docs/superpowers/prototipos/2026-11-25-nova-navegacao.html')).href;
const FOTOS = process.env.FOTOS || join(AQUI, 'saida', 'lado-a-lado');
const LARGURAS = (process.env.LARGURAS || '390,768,1300').split(',').map(Number);
const BASE = BASE_PADRAO;

/** Abre a tela `id` do protótipo pelo botão "Ver" (irPara do protótipo). */
const ver = (id) => async (page) => { await page.evaluate((k) => document.querySelector(`[data-ver="${k}"]`).click(), id); };
const BETA = { modo: 'todos', versao: 'beta', boasVindasVistas: true };
/** App: toca "Vidro Quebrado" (lista de músicas) e vai ao Início sem recarregar; `aberto` abre o "Tocando agora". */
const tocarNoApp = (aberto) => async (page) => {
  await page.getByText('Vidro Quebrado', { exact: true }).first().click({ timeout: 15000 });
  await page.waitForTimeout(1200);
  await irNoApp(page, '/', 2200);
  if (aberto) { await page.click('[data-player-beta]', { position: { x: 120, y: 20 } }); await page.waitForSelector('[aria-label="Tocando agora"]'); }
};
const abrirCriarApp = async (page) => {
  const largo = page.viewportSize().width >= 1000;
  if (largo) await page.locator('aside button', { hasText: 'Criar' }).first().click();
  else await page.click('header button[aria-label="Criar"]');
  await page.waitForSelector('[role=dialog][aria-label="Criar"]');
};

/** Protótipo: Premiações › "Ver todos" e, com `detalhe`, o 2º pôster da vitrine. */
const abrirAwardsProto = (detalhe) => async (page) => {
  await ver('premiacoes')(page); await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('#box [data-open="awardsAll"]').click()); await page.waitForTimeout(700);
  if (detalhe) { await page.evaluate(() => [...document.querySelectorAll('#box .stackPage [data-open="award"]')].at(-5).click()); await page.waitForTimeout(700); }
};
/** App: Início › Premiações › "Ver todos" e, com `detalhe`, o 2º pôster da vitrine. */
const abrirAwardsApp = (detalhe) => async (page) => {
  await page.waitForSelector('[data-secao="awards"] a:has-text("Ver todos")', { timeout: 15000 });
  await page.locator('[data-secao="awards"] a:has-text("Ver todos")').click();
  await page.waitForSelector('[data-awards-beta][data-estado="ok"] a', { timeout: 15000 }); await page.waitForTimeout(600);
  if (detalhe) { await page.locator('[data-awards-beta] a').nth(1).click(); await page.getByText('Vencedor').first().waitFor({ timeout: 15000 }); await page.waitForTimeout(800); }
};

/** Grade da sala do Beta: o 1º programa vira premiação (Red Carpet), 1.214 assistindo, Kick ao vivo. */
const GRADE_TV = DADOS_INICIO['/api/tv/programas'];
const SALA_TV_PREMIACAO = {
  ...GRADE_TV,
  // O vídeo HLS do player do app vem da checagem da Kick (`playbackUrl`), não da grade.
  kick: { empiretv: { live: true, viewers: 1214, playbackUrl: 'https://video.kick.invalid/empiretv/master.m3u8' } },
  data: GRADE_TV.data.map((p, i) => (i === 0 ? { ...p, tipo_evento: 'EVENTOS OFICIAIS, PREMIAÇÕES, SUPERBOWL', espectadores: 1214, stream_url: 'https://kick.com/empiretv' } : p)),
};

/**
 * Chat da sala (Task 10), parecido com o do protótipo: papéis (equipe = id histórico do admin), dois
 * separadores de horário, chegada ao Red Carpet, resposta com citação, um GIF e o aviso da enquete
 * aberta (a faixa fixada vem de /api/tv/enquetes). Os 3 de "↓ 3 novas" chegam pelo Realtime falso.
 */
const T0 = Date.parse(AGORA_PADRAO);
const idChat = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const msgChat = (n, min, user_name, user_id, text, extra = {}) => ({ id: idChat(n), programa_id: 'sala-empire-tv', user_name, user_id, user_photo: null, text, reply_to: null, created_at: new Date(T0 - min * 60_000).toISOString(), ...extra });
const GIF_CHAT = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="180" height="110"><defs><linearGradient id="g" x2="1" y2="1"><stop offset="0" stop-color="#f43f5e"/><stop offset="1" stop-color="#4c1d95"/></linearGradient></defs><rect width="180" height="110" fill="url(#g)"/></svg>');
const CHAT_SALA = [
  msgChat(1, 38, 'Oruã', 'u-orua', 'chegando agora 👀'),
  msgChat(2, 37, 'Lumi Ray', 'u-lumi', 'boa noite, gente'),
  msgChat(3, 8, 'Oruã', 'u-orua', 'o vestido da Nova tá surreal'),
  msgChat(4, 7.5, 'Bia Kalli', 'u-bia', 'KAI CHEGOU 😱'),
  msgChat(5, 7, 'Empire TV', '810141686', 'Já já abrimos a enquete da noite 👀'),
  msgChat(6, 6.5, 'Lumi Ray', 'u-lumi', 'alguém sabe a ordem das apresentações?'),
  msgChat(7, 6, 'Íris Sol', null, 'RC_ARRIVAL::rc1::Íris Sol::Red Carpet do VMA'),
  msgChat(8, 5.5, 'Dante Cruz', 'u-dante', 'primeiro a Nova, depois o The Velvet Arc', { reply_to: { id: idChat(6), user: 'Lumi Ray', text: 'alguém sabe a ordem das apresentações?' } }),
  msgChat(9, 5, 'Íris Sol', 'u-iris', 'tô no backstage, já já entro'),
  msgChat(10, 4.5, 'Kai Monroe', 'u-kai', 'obrigado pelo carinho de vocês 🖤'),
  msgChat(11, 4, 'Bia Kalli', 'u-bia', 'GIF::' + GIF_CHAT),
  msgChat(12, 3, 'Empire TV', 'empire-tv', 'ENQ::e1'),
];
const ENQUETE_SALA = { id: 'e1', pergunta: 'Quem leva Clipe do Ano?', tipo: 'unica', opcoes: ['Nova Valente', 'Kai Monroe', 'Lumi Ray'], secreto: false, soFim: false, aberta: true, encerraEm: null, criadaEm: T0 - 180_000, encerradaEm: null, contagem: [5, 3, 2], pct: [50, 30, 20], total: 10, vencedores: [0], meuVoto: null };

/** @type {Record<string, { rotulo: string, prototipo: (page: any) => Promise<void>, app: { caminho: string, beta: object, perfil?: 'admin'|'jogador', antes?: (page: any) => Promise<void>, passos?: (page: any) => Promise<void> } }>} */
export const CENAS = {
  inicio: { rotulo: 'Início (moldura 1b)', prototipo: ver('inicio'), app: { caminho: '/', beta: BETA } },
  imperio: { rotulo: 'Meu Império', prototipo: ver('imperio'), app: { caminho: '/perfil', beta: BETA } },
  criar: { rotulo: 'Criar', prototipo: ver('criar'), app: { caminho: '/', beta: BETA, passos: abrirCriarApp } },
  ponto: { rotulo: 'Ponto', prototipo: ver('ponto'), app: { caminho: '/ponto', beta: BETA, dados: DADOS_PONTO } },
  // Para você em 3 alturas: topo e rolado até os títulos "Meus artistas" e "Próximos eventos" (nos dois).
  'para-voce': {
    rotulo: 'Início › Para você', prototipo: ver('inicio'), ancoras: [null, 'Meus artistas', 'Próximos eventos'],
    app: { caminho: '/', beta: BETA, dados: DADOS_INICIO },
  },
  premiacoes: { rotulo: 'Início › Premiações', prototipo: ver('premiacoes'), app: { caminho: '/?aba=premiacoes', beta: BETA, dados: DADOS_INICIO } },
  // Meu Império rolado até o grupo "Premiações e festivais" (no protótipo é tela empilhada: rola o .stackBody).
  'imperio-premiacoes': {
    rotulo: 'Meu Império › Premiações e festivais', prototipo: ver('imperio'), ancoras: ['Premiações e festivais'],
    rolarProto: ['#box .stackPage.in .stackBody', '#box .stackPage.in .h2 h3'],
    app: { caminho: '/perfil', beta: BETA, dados: DADOS_INICIO, titulos: '#app-scroll h2' },
  },
  // Popup de boas-vindas: no protótipo, o "Ver de novo" das notas ([data-oque-ext]); no app, abre sozinho na 1ª vez.
  'boas-vindas': {
    rotulo: 'Boas-vindas do Beta',
    prototipo: async (page) => { await page.evaluate(() => document.querySelector('[data-oque-ext]').click()); },
    app: {
      caminho: '/', beta: { ...BETA, boasVindasVistas: false }, dados: DADOS_INICIO,
      passos: (page) => page.waitForSelector('[role=dialog][aria-label="Bem-vindo ao Beta test"]'),
    },
  },
  // Como usar (tutorial): protótipo irPara('tutorial') com o 1º tema aberto; no app, /tutorial do Beta.
  // Player (Task 8): no protótipo o #mini com a faixa já está no Início; "Tocando agora" = tocar no #mini.
  'player-mini': {
    rotulo: 'Mini player (barra no computador)', prototipo: ver('inicio'),
    app: { caminho: '/empire-play/musicas', beta: BETA, dados: { ...DADOS_INICIO, ...DADOS_PLAYER }, passos: tocarNoApp(false) },
  },
  'player-aberto': {
    rotulo: 'Tocando agora',
    prototipo: async (page) => { await ver('inicio')(page); await page.waitForTimeout(400); await page.click('#mini', { position: { x: 120, y: 20 } }); },
    app: { caminho: '/empire-play/musicas', beta: BETA, dados: { ...DADOS_INICIO, ...DADOS_PLAYER }, passos: tocarNoApp(true) },
  },
  // Fileira do Início (Task 9): as 4 pílulas (Para você, Empire TV, Turnês, Premiações); deslizar troca entre elas.
  'inicio-fileira': {
    rotulo: 'Início › fileira (4 pílulas)', prototipo: ver('inicio'),
    app: { caminho: '/', beta: BETA, dados: DADOS_INICIO, passos: (page) => page.waitForSelector('[data-scroll-item="premiacoes"]') },
  },
  // Botão flutuante ＋ do Social (Task 10): no app com uma faixa tocando, o ＋ fica acima do mini/barra do player.
  'social-fab': {
    rotulo: 'Social › botão ＋ acima do player', prototipo: ver('social'),
    app: {
      caminho: '/empire-play/musicas', beta: BETA, dados: { ...DADOS_INICIO, ...DADOS_PLAYER },
      passos: async (page) => { await page.getByText('Vidro Quebrado', { exact: true }).first().click({ timeout: 15000 }); await page.waitForTimeout(1200); await irNoApp(page, '/social', 2500); },
    },
  },
  // Awards (Task 13): no protótipo, Início › Premiações › "Ver todos" (awardsAll) e o 2º pôster (award);
  // no app, o mesmo caminho (o "‹" diz Início na vitrine e Voltar no detalhe).
  awards: {
    rotulo: 'Awards (vitrine empilhada)', prototipo: abrirAwardsProto(false),
    app: { caminho: '/?aba=premiacoes', beta: BETA, dados: DADOS_INICIO, passos: abrirAwardsApp(false) },
  },
  award: {
    rotulo: 'Award (detalhe empilhado)', prototipo: abrirAwardsProto(true),
    app: { caminho: '/?aba=premiacoes', beta: BETA, dados: DADOS_INICIO, passos: abrirAwardsApp(true) },
  },
  // Empire TV (fase 1d, Task 1): menu = Início › Empire TV; sala = "Entrar na sala" (protótipo pages.tv()).
  'tv-menu': {
    rotulo: 'Empire TV (menu)', prototipo: ver('tv'),
    app: { caminho: '/tv', beta: BETA, dados: DADOS_INICIO },
  },
  // Sala do Beta (Task 9): programa de premiação (tem Red Carpet), 1.214 assistindo, canal da Kick
  // ao vivo com vídeo HLS (player do app: ⇄, ⛶ e "Ativar som"; o vídeo fica preto sem rede). O mouse
  // passa pelo vídeo antes da foto (os controles somem 3,5 s sem toque).
  'tv-sala': {
    rotulo: 'Empire TV (sala aberta)',
    prototipo: async (page) => { await ver('tv')(page); await page.waitForTimeout(300); await page.evaluate(() => document.querySelector('[data-open="tv"]').click()); await page.waitForTimeout(700); },
    app: {
      caminho: '/tv?sala=ao-vivo', beta: BETA,
      dados: { ...DADOS_INICIO, '/api/tv/programas': SALA_TV_PREMIACAO, '/api/tv/enquetes': { ok: true, enquetes: [ENQUETE_SALA] }, '/api/tv/chat/admins': { ok: true, ids: ['810141686'] } },
      // Chat (Task 10): rola até o 2º separador no alto (como o protótipo, que mostra o começo) e
      // 3 mensagens chegam pelo Realtime → "↓ 3 novas".
      antes: async (page) => { page.chat = await instalarChatFalso(page, CHAT_SALA); },
      passos: async (page) => {
        await page.waitForSelector('[data-sala-beta] [data-video-sala]', { timeout: 15000 });
        await page.waitForSelector('[data-chat-msg]', { timeout: 15000 });
        await page.waitForTimeout(500);
        await page.$eval('[data-chat-rolagem]', (el) => {
          const sep = el.querySelectorAll('[data-chat-separador]')[1];
          el.scrollTop = sep.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 4;
        });
        await page.waitForTimeout(300);
        for (let i = 0; i < 3; i++) { page.chat.empurrar(msgChat(20 + i, -0.1 * (i + 1), 'Fã', `u-f${i}`, 'que noite!')); await page.waitForTimeout(200); }
        await page.waitForTimeout(400);
        const r = await page.locator('[data-video-sala]').boundingBox();
        await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
        await page.mouse.move(r.x + r.width / 2 + 5, r.y + r.height / 2 + 5);
      },
    },
  },
  tutorial: {
    rotulo: 'Como usar (tutorial)', prototipo: ver('tutorial'),
    app: { caminho: '/tutorial', beta: BETA, passos: (page) => page.waitForSelector('[data-tutorial-beta] details[open] img') },
  },
};

/**
 * Rola até o título `texto` (topo dele a 72 px do alto da área que rola), ou
 * não rola com `null`. `rolador`: seletor do elemento que rola; `titulos`: dos títulos.
 */
async function rolarAte(page, rolador, titulos, texto) {
  if (!texto) return;
  await page.evaluate(({ rolador, titulos, texto }) => {
    const r = document.querySelector(rolador);
    const t = [...document.querySelectorAll(titulos)].find((e) => e.textContent.trim().startsWith(texto));
    if (!r || !t) return;
    r.scrollTop += t.getBoundingClientRect().top - r.getBoundingClientRect().top - 72;
  }, { rolador, titulos, texto });
  await page.waitForTimeout(500);
}

async function carregarSharp() {
  try { return (await import('sharp')).default; }
  catch { const g = execSync('npm root -g').toString().trim(); return createRequire(join(g, 'noop.js'))('sharp'); }
}
const dispositivo = (w) => (w >= 1000 ? 'desktop' : w >= 700 ? 'tablet' : 'phone');
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** Tela (#box) do protótipo no tamanho certo; devolve o PNG e a altura. */
async function fotoPrototipo(browser, cena, largura, ancora = null) {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 1100 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.route('**/*', (r) => (r.request().url().startsWith('file:') || r.request().url().startsWith('data:') ? r.continue() : r.abort()));
  await page.clock.setFixedTime('2026-12-01T15:00:00Z');
  await page.addInitScript(() => { try { localStorage.setItem('ehp-boasvindas', '1'); localStorage.setItem('ehp-mode', 'dark'); localStorage.setItem('ehp-fonte2', 'geist'); } catch {} });
  await page.goto(PROTOTIPO);
  await page.addStyleTag({ content: '.wrap{max-width:1400px !important} #box{border-radius:0 !important}' });
  await page.click(`[data-device="${dispositivo(largura)}"]`);
  await page.click('[data-font="geist"]');
  await page.click('#mDark');
  await cena.prototipo(page);
  await page.waitForTimeout(900);
  const [rolador, titulos] = cena.rolarProto ?? ['#box .scroller', '#box .h2 h3'];
  await rolarAte(page, rolador, titulos, ancora);
  const box = page.locator('#box');
  const png = await box.screenshot({ animations: 'disabled' });
  const { height } = await box.boundingBox();
  await ctx.close();
  return { png, altura: Math.round(height) };
}

async function fotoApp(browser, cena, largura, altura, ancora = null) {
  const { page, ctx } = await abrirPagina(browser, { largura, altura, perfil: cena.app.perfil ?? 'admin', beta: cena.app.beta, base: BASE, dados: cena.app.dados });
  if (cena.app.antes) await cena.app.antes(page);
  await page.goto(BASE + cena.app.caminho);
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(1800);
  if (cena.app.passos) { await cena.app.passos(page); await page.waitForTimeout(700); }
  await rolarAte(page, '#app-scroll', cena.app.titulos ?? '#app-scroll h3', ancora);
  const png = await page.screenshot({ animations: 'disabled' });
  await ctx.close();
  return png;
}

const nomes = (process.env.CENAS || Object.keys(CENAS).join(',')).split(',').filter(Boolean);
for (const n of nomes) if (!CENAS[n]) { console.error(`Cena desconhecida: ${n} (existem: ${Object.keys(CENAS).join(', ')})`); process.exit(2); }

const LEGENDAS = process.env.LEGENDAS ? JSON.parse(readFileSync(process.env.LEGENDAS, 'utf8')) : {};
/** Quebra `t` em linhas de até `n` caracteres (por palavra). */
function quebrar(t, n) {
  const linhas = []; let atual = '';
  for (const p of t.split(/\s+/)) { if (atual && (atual + ' ' + p).length > n) { linhas.push(atual); atual = p; } else atual = atual ? `${atual} ${p}` : p; }
  if (atual) linhas.push(atual);
  return linhas;
}

const sharp = await carregarSharp();
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
mkdirSync(FOTOS, { recursive: true });
for (const n of nomes) for (const w of LARGURAS) for (const [k, ancora] of (CENAS[n].ancoras ?? [null]).entries()) {
  const cena = CENAS[n];
  const proto = await fotoPrototipo(browser, cena, w, ancora);
  const app = await fotoApp(browser, cena, w, proto.altura, ancora);
  const [mp, ma] = await Promise.all([sharp(proto.png).metadata(), sharp(app).metadata()]);
  const GAP = 24, MARGEM = 16;
  const largTotal = mp.width + ma.width + GAP + 2 * MARGEM;
  // Legenda (LEGENDAS): "Confere: …" e "Ainda diferente: …", quebradas na largura da captura.
  const leg = LEGENDAS[n];
  const porLinha = Math.max(40, Math.floor((largTotal - 2 * MARGEM) / 7.4));
  const linhasLeg = leg ? [
    ...quebrar(`Confere: ${leg.confere}`, porLinha).map((t) => ['c', t]),
    ...(leg.falta?.length ? leg.falta : ['nada além de larguras e dados simulados']).flatMap((f, i) => quebrar(`${i === 0 ? 'Ainda diferente: ' : ''}• ${f}`, porLinha).map((t) => ['f', t])),
  ] : [];
  const TOPO = 56 + linhasLeg.length * 18 + (linhasLeg.length ? 8 : 0);
  const altTotal = Math.max(mp.height, ma.height) + TOPO + MARGEM;
  const rotulo = `<svg xmlns="http://www.w3.org/2000/svg" width="${largTotal}" height="${TOPO}"><style>text{font:600 18px sans-serif;fill:#e2e8f0}.s{font-weight:400;font-size:14px;fill:#94a3b8}.c{font-weight:400;font-size:13px;fill:#a7f3d0}.f{font-weight:400;font-size:13px;fill:#fcd34d}</style>
    <text x="${MARGEM}" y="24">${esc(cena.rotulo)} · ${w} px${ancora ? ` · rolado até "${esc(ancora)}"` : ''}</text>
    ${linhasLeg.map(([c, t], i) => `<text class="${c}" x="${MARGEM}" y="${46 + i * 18}">${esc(t)}</text>`).join('')}
    <text class="s" x="${MARGEM}" y="${TOPO - 10}">Protótipo</text><text class="s" x="${MARGEM + mp.width + GAP}" y="${TOPO - 10}">App</text></svg>`;
  const arquivo = join(FOTOS, cena.ancoras ? `${n}-${w}-${k + 1}.png` : `${n}-${w}.png`);
  await sharp({ create: { width: largTotal, height: altTotal, channels: 4, background: '#0b1020' } })
    .composite([
      { input: Buffer.from(rotulo), left: 0, top: 0 },
      { input: proto.png, left: MARGEM, top: TOPO },
      { input: app, left: MARGEM + mp.width + GAP, top: TOPO },
    ]).png().toFile(arquivo);
  console.log('ok', arquivo, `(protótipo ${mp.width}x${mp.height}, app ${ma.width}x${ma.height})`);
}
await browser.close();
