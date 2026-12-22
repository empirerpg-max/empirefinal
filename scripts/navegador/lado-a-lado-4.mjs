// Capturas da fase 4 (Social no D1 + Imprensa), com legenda.
//  - "anterior | Beta": as duas versões do mesmo app (chave `versao`), mesmos dados falsos, relógio fixo.
//  - "protótipo | app": protótipo 2026-11-25-nova-navegacao.html (rede bloqueada) e o Beta.
// Um PNG por cena, 390 px (deviceScaleFactor 2 no app). Tela que não existe de um lado: só o outro, e a legenda diz isso.
//
//   CENAS=social-feed,imprensa-news FOTOS=pasta node scripts/navegador/lado-a-lado-4.mjs   (BASE padrão :8799)
//   LEGENDAS=arquivo.json  { "<cena>": { "confere": "...", "falta": ["..."] } }
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { carregarPlaywright, abrirPagina, BASE_PADRAO, simularFotosLook } from './comum.mjs';
import { DADOS_SOCIAL } from './dados-social-4.mjs';
import { DADOS as DADOS_IMPRENSA } from './dados-imprensa-4.mjs';
import { DADOS_SOCIAL_4B } from './dados-social-4b.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const PROTOTIPO = pathToFileURL(resolve(AQUI, '../../docs/superpowers/prototipos/2026-11-25-nova-navegacao.html')).href;
const BASE = BASE_PADRAO;
const FOTOS = process.env.FOTOS || join(process.cwd(), 'scripts/navegador/saida/lado-a-lado-4');
const LEGENDAS = process.env.LEGENDAS ? JSON.parse(readFileSync(process.env.LEGENDAS, 'utf8')) : {};
const LARGURA = 390, ALTURA = 844, DSF = 2;
const DADOS = { ...DADOS_SOCIAL, ...DADOS_IMPRENSA };
const esperar = (page, ms) => page.waitForTimeout(ms);
const clicar = async (page, nome) => { await page.getByRole('button', { name: nome, exact: true }).first().click(); await esperar(page, 900); };
const ver = (id) => async (page) => { await page.evaluate((k) => document.querySelector(`[data-ver="${k}"]`).click(), id); await esperar(page, 400); };
const chipProto = (texto) => async (page) => { await page.locator('#box button', { hasText: new RegExp(`^${texto}$`) }).first().click(); await esperar(page, 500); };

// ---- passos da fase 4b (mesmos caminhos do roteiro social-4b.mjs) ----
let FOTO_RECORTE; // PNG de verdade (gerado com sharp) para o recorte não ficar vazio
const artigo = (page, id) => page.locator(`article[data-post-id="${id}"]`).first();
const rolarAte = async (page, id) => { await artigo(page, id).waitFor({ state: 'visible', timeout: 9000 }); await artigo(page, id).scrollIntoViewIfNeeded(); await esperar(page, 800); };
const rolarPagina = async (page, px) => { await page.evaluate((y) => (document.querySelector('#app-scroll') || document.scrollingElement).scrollTo({ top: y }), px); await esperar(page, 900); };
const menuDoPost = async (page, id) => { await rolarAte(page, id); await page.locator(`article[data-post-id="${id}"] [data-mais]`).first().click(); await esperar(page, 800); };
const itemDoMenu = async (page, nome) => { await page.getByRole('dialog').getByRole('button', { name: nome, exact: true }).first().click(); await esperar(page, 1200); };
const abrirRecorte = async (page) => {
  const publicar = page.locator('[data-publicar]');
  if (await publicar.isVisible().catch(() => false)) await publicar.click();
  else await page.locator('button.fixed.size-14, [data-social-fab]').first().click();
  await page.waitForSelector('[data-peca-social="composer"]', { timeout: 10000 });
  await page.locator('[data-peca-social="composer"]').getByRole('button', { name: 'Instagram' }).first().click();
  await esperar(page, 500);
  await page.locator('[data-peca-social="composer"] input[type=file]').first().setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: FOTO_RECORTE });
  await esperar(page, 1400);
};

// ---------------------------------------------------------------- cenas
// `anterior`/`beta`: { url, passos }; `proto`: passos no protótipo (cena protótipo | app usa `beta` como app).
export const CENAS = {
  'social-feed': { rotulo: 'Social › Feed', anterior: { url: '/social' }, beta: { url: '/social' } },
  'social-videos': { rotulo: 'Social › Vídeos', anterior: null, beta: { url: '/social', passos: (p) => clicar(p, 'Vídeos') } },
  'social-perfis': { rotulo: 'Social › Perfis', anterior: { url: '/social', passos: (p) => clicar(p, 'Perfis') }, beta: { url: '/social', passos: (p) => clicar(p, 'Perfis') } },
  'social-perfil': { rotulo: 'Perfil do artista (uma página, redes dentro)', anterior: null, beta: { url: '/social/perfil/Kai%20Moreau?rede=Instagram' } },
  'social-config': { rotulo: 'Configurar meus perfis', anterior: null, beta: { url: '/social/perfis?artista=Artista%20Teste&rede=Instagram' } },
  'imprensa-news': { rotulo: 'Imprensa › News', anterior: { url: '/social', passos: (p) => clicar(p, 'News') }, beta: { url: '/acervo?aba=News' } },
  'imprensa-revistas': { rotulo: 'Imprensa › Revistas', anterior: { url: '/acervo' }, beta: { url: '/acervo?aba=Revistas' } },
  'imprensa-entrevistas': { rotulo: 'Imprensa › Entrevistas', anterior: { url: '/acervo?aba=entrevistas' }, beta: { url: '/acervo?aba=Entrevistas' } },
  'imprensa-revista-aberta': {
    rotulo: 'Imprensa › revista aberta',
    anterior: { url: '/acervo', passos: async (p) => { await p.getByText('Rolling Empire · Nov').first().click(); await esperar(p, 1200); } },
    beta: { url: '/acervo?aba=Revistas', passos: async (p) => { await p.getByText('Rolling Empire · Nov').first().click(); await esperar(p, 1200); } },
  },
  // ---------------- fase 4b: Social único (dados de `dados-social-4b.mjs`) ----------------
  'social4b-cartao-alta': {
    rotulo: 'Social › cartão de densidade alta (post com foto)', dados: DADOS_SOCIAL_4B,
    anterior: { url: '/social' }, beta: { url: '/social' },
  },
  'social4b-cartao-rente': {
    rotulo: 'Social › cartão rente (post só de texto)', dados: DADOS_SOCIAL_4B,
    // A versão anterior não tem `data-post-id` (é gancho só do Beta): lá a rolagem é por pixel, até a mesma altura.
    anterior: { url: '/social', passos: (p) => rolarPagina(p, 900) }, beta: { url: '/social', passos: (p) => rolarAte(p, 'b3') },
  },
  'social4b-trilho-320': {
    rotulo: 'Social › trilho de ações na tela mais estreita', dados: DADOS_SOCIAL_4B, largura: 320,
    anterior: { url: '/social' }, beta: { url: '/social' },
  },
  'social4b-barra-grudada': {
    rotulo: 'Social › barra de identidade grudada (depois de rolar)', dados: DADOS_SOCIAL_4B,
    anterior: { url: '/social', passos: (p) => rolarPagina(p, 1400) }, beta: { url: '/social', passos: (p) => rolarPagina(p, 1400) },
  },
  'social4b-ta-na-midia': {
    rotulo: 'Social › Tá na Mídia (grade alta)', dados: DADOS_SOCIAL_4B,
    anterior: null, beta: { url: '/social', passos: (p) => clicar(p, 'Tá na Mídia') },
  },
  'social4b-perfil': {
    rotulo: 'Perfil único do artista (capa, pílula e galeria)', dados: DADOS_SOCIAL_4B,
    anterior: null, beta: { url: '/social/perfil/Kai%20Moreau?rede=Instagram' },
  },
  'social4b-comentarios': {
    rotulo: 'Social › folha de comentários', dados: DADOS_SOCIAL_4B,
    anterior: null,
    beta: { url: '/social', passos: async (p) => { await rolarAte(p, 'b1'); await p.locator('article[data-post-id="b1"] [data-acao="comentar"]').first().click(); await esperar(p, 1300); } },
  },
  'social4b-tela-post': {
    rotulo: 'Social › tela do post (⋯ › Abrir o post)', dados: DADOS_SOCIAL_4B,
    anterior: null, beta: { url: '/social', passos: async (p) => { await menuDoPost(p, 'b1'); await itemDoMenu(p, 'Abrir o post'); } },
  },
  'social4b-curtidas-reais': {
    rotulo: 'Social › Quem curtiu de verdade', dados: DADOS_SOCIAL_4B,
    anterior: null, beta: { url: '/social', passos: async (p) => { await menuDoPost(p, 'b1'); await itemDoMenu(p, /^Quem curtiu de verdade/); } },
  },
  'social4b-recorte': {
    rotulo: 'Publicar › recortar a foto (Quadrado, Retrato, Alto)', dados: DADOS_SOCIAL_4B,
    anterior: { url: '/social', passos: abrirRecorte }, beta: { url: '/social', passos: abrirRecorte },
  },
  'social4b-videos-largo': {
    rotulo: 'Social › Vídeos no computador', dados: DADOS_SOCIAL_4B, largura: 1300, altura: 860,
    // A versão anterior não tem aba Vídeos (`MidiaSocial.tsx`): só o Beta, e o rótulo da imagem diz isso.
    anterior: null, beta: { url: '/social', passos: (p) => clicar(p, 'Vídeos') },
  },
  // protótipo | app
  'proto-feed': { rotulo: 'Social › Feed (protótipo | app)', proto: ver('social'), beta: { url: '/social' } },
  'proto-videos': { rotulo: 'Social › Vídeos (protótipo | app)', proto: async (p) => { await ver('social')(p); await chipProto('Vídeos')(p); }, beta: { url: '/social', passos: (p) => clicar(p, 'Vídeos') } },
  'proto-perfil': { rotulo: 'Perfil do artista (protótipo | app)', proto: ver('social-perfil'), beta: { url: '/social/perfil/Kai%20Moreau?rede=Instagram' } },
  'proto-config': {
    rotulo: 'Configurar meus perfis (protótipo | app)',
    proto: async (p) => { await ver('social')(p); await chipProto('Perfis')(p); await p.locator('#box [data-open="meuPerfilSocial"]').first().click(); await esperar(p, 700); },
    beta: { url: '/social/perfis?artista=Artista%20Teste&rede=Instagram' },
  },
};

async function abrir(browser, { versao, url, perfil = 'jogador', passos, dados = DADOS, largura = LARGURA, altura = ALTURA }) {
  const beta = { modo: 'todos', versao };
  for (let vez = 1; ; vez++) {
    const { page, ctx } = await abrirPagina(browser, { largura, altura, dsf: DSF, perfil, beta, dados, base: BASE });
    try {
      await simularFotosLook(page);
      await page.goto(BASE + '/notificacoes'); await esperar(page, 1200);
      await page.goto(BASE + url);
      await page.waitForLoadState('networkidle').catch(() => {});
      await esperar(page, 1800);
      if (passos) await passos(page);
      await esperar(page, 700);
      const png = await page.screenshot({ animations: 'disabled' });
      await ctx.close();
      return png;
    } catch (e) { await ctx.close(); if (vez >= 3) throw e; await esperar(page, 3000).catch(() => {}); }
  }
}

async function fotoPrototipo(browser, passos) {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 1100 }, deviceScaleFactor: DSF });
  const page = await ctx.newPage();
  await page.route('**/*', (r) => (r.request().url().startsWith('file:') || r.request().url().startsWith('data:') ? r.continue() : r.abort()));
  await page.clock.setFixedTime('2026-12-01T15:00:00Z');
  await page.addInitScript(() => { try { localStorage.setItem('ehp-boasvindas', '1'); localStorage.setItem('ehp-mode', 'dark'); localStorage.setItem('ehp-fonte2', 'geist'); } catch {} });
  await page.goto(PROTOTIPO);
  await page.addStyleTag({ content: '.wrap{max-width:1400px !important} #box{border-radius:0 !important}' });
  await page.click('[data-device="phone"]');
  await page.click('[data-font="geist"]');
  await page.click('#mDark');
  await passos(page);
  await esperar(page, 900);
  const png = await page.locator('#box').screenshot({ animations: 'disabled' });
  await ctx.close();
  return png;
}

async function carregarSharp() {
  try { return (await import('sharp')).default; }
  catch { const g = execSync('npm root -g').toString().trim(); return createRequire(join(g, 'noop.js'))('sharp'); }
}
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function quebrar(t, n) {
  const linhas = []; let atual = '';
  for (const p of t.split(/\s+/)) { if (atual && (atual + ' ' + p).length > n) { linhas.push(atual); atual = p; } else atual = atual ? `${atual} ${p}` : p; }
  if (atual) linhas.push(atual);
  return linhas;
}

const nomes = (process.env.CENAS || Object.keys(CENAS).join(',')).split(',').filter(Boolean);
for (const n of nomes) if (!CENAS[n]) { console.error(`Cena desconhecida: ${n} (existem: ${Object.keys(CENAS).join(', ')})`); process.exit(2); }

const sharp = await carregarSharp();
FOTO_RECORTE = await sharp({ create: { width: 1080, height: 1080, channels: 3, background: '#7c3aed' } })
  .composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080"><circle cx="540" cy="460" r="200" fill="#22d3ee"/><rect y="880" width="1080" height="200" fill="#f8fafc"/></svg>`), top: 0, left: 0 }])
  .png().toBuffer();
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
mkdirSync(FOTOS, { recursive: true });
// Uma cena que falha NÃO derruba as outras (12/12: `cartao-rente` jogou fora 10 cenas boas e ~10 min de CPU).
const falhasCenas = [];
for (const n of nomes) {
 try {
  const c = CENAS[n];
  const L = c.largura || LARGURA, A = c.altura || ALTURA;
  const comuns = { dados: c.dados, largura: L, altura: A };
  const esq = c.proto ? await fotoPrototipo(browser, c.proto) : (c.anterior ? await abrir(browser, { versao: 'anterior', ...comuns, ...c.anterior }) : null);
  const dir = await abrir(browser, { versao: 'beta', ...comuns, ...c.beta });
  const md = await sharp(dir).metadata();
  const me = esq ? await sharp(esq).metadata() : null;
  const S = DSF, GAP = 24 * S, MARGEM = 16 * S;
  // Cena de um lado só não ganha a largura de duas (sobrava metade da imagem vazia, 12/12):
  // a tela fica à esquerda e o resto era fundo. Com dois lados, a largura mínima mantém os pares alinhados.
  const largTotal = me
    ? Math.max(me.width + GAP + md.width + 2 * MARGEM, 2 * (MARGEM + L * S) + GAP)
    : md.width + 2 * MARGEM;
  const leg = LEGENDAS[n];
  const porLinha = Math.max(40, Math.floor((largTotal - 2 * MARGEM) / (7.4 * S)));
  const linhasLeg = leg ? [
    ...quebrar(`Confere: ${leg.confere}`, porLinha).map((t) => ['c', t]),
    ...(leg.falta?.length ? leg.falta : ['nada além de larguras e dados simulados']).flatMap((f, i) => quebrar(`${i === 0 ? 'Ainda diferente: ' : ''}• ${f}`, porLinha).map((t) => ['f', t])),
  ] : [];
  const LIN = 18 * S;
  const TOPO = 56 * S + linhasLeg.length * LIN + (linhasLeg.length ? 8 * S : 0);
  const altTotal = Math.max(md.height, me?.height ?? 0) + TOPO + MARGEM;
  const xDir = MARGEM + (me ? me.width + GAP : 0);
  const nomeEsq = c.proto ? 'Protótipo' : 'Versão anterior';
  const nomeDir = c.proto ? 'App (Beta)' : 'Beta';
  const rotulo = `<svg xmlns="http://www.w3.org/2000/svg" width="${largTotal}" height="${TOPO}"><style>text{font:600 ${18 * S}px sans-serif;fill:#e2e8f0}.s{font-weight:400;font-size:${14 * S}px;fill:#94a3b8}.c{font-weight:400;font-size:${13 * S}px;fill:#a7f3d0}.f{font-weight:400;font-size:${13 * S}px;fill:#fcd34d}</style>
    <text x="${MARGEM}" y="${24 * S}">${esc(c.rotulo)} · ${L} px</text>
    ${linhasLeg.map(([k, t], i) => `<text class="${k}" x="${MARGEM}" y="${(46 * S) + i * LIN}">${esc(t)}</text>`).join('')}
    ${me ? `<text class="s" x="${MARGEM}" y="${TOPO - 10 * S}">${nomeEsq}</text>` : ''}<text class="s" x="${xDir}" y="${TOPO - 10 * S}">${me ? nomeDir : `${nomeDir} (não existe na versão anterior)`}</text></svg>`;
  const arquivo = join(FOTOS, `${n}-${L}.png`);
  const camadas = [{ input: Buffer.from(rotulo), left: 0, top: 0 }, { input: dir, left: xDir, top: TOPO }];
  if (esq) camadas.push({ input: esq, left: MARGEM, top: TOPO });
  await sharp({ create: { width: largTotal, height: altTotal, channels: 4, background: '#0b1020' } }).composite(camadas).png().toFile(arquivo);
  console.log('ok', arquivo);
 } catch (e) {
  falhasCenas.push(n);
  console.log('FALHOU', n, '-', String(e?.message || e).split('\n')[0]);
 }
}
await browser.close();
console.log(`\ncapturas: ${nomes.length - falhasCenas.length}/${nomes.length} ok${falhasCenas.length ? ` — falharam: ${falhasCenas.join(', ')}` : ''}`);
if (falhasCenas.length) process.exit(1);
