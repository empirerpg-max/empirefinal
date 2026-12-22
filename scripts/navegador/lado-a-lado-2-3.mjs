// Capturas da Entrega 2 (fase 2+3): versão anterior | Beta, lado a lado, com legenda.
// Um PNG por cena, 390 px de largura, deviceScaleFactor 2 (imagem de 780 px por tela).
// Quando a tela não existe na versão anterior, a captura mostra só o Beta e diz isso na legenda.
//
//   CENAS=musica,album FOTOS=pasta node scripts/navegador/lado-a-lado-2-3.mjs     (BASE padrão :8799)
//   LEGENDAS=arquivo.json  { "<cena>": { "confere": "...", "falta": ["..."] } }
//
// As duas telas usam o MESMO dist (a versão anterior é o estado `anterior` do aparelho), os mesmos dados falsos e o relógio fixo.
import { join } from 'node:path';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { carregarPlaywright, abrirPagina, BASE_PADRAO, simularFotosLook } from './comum.mjs';
import { DADOS_MEDIR, topicoSimulado } from './medir-pedidos.mjs';
import { dadosDaTela as dadosEditor, ITENS, ENCARTE } from './dados-editor-2-3.mjs';

const BASE = BASE_PADRAO;
const FOTOS = process.env.FOTOS || join(process.cwd(), 'scripts/navegador/saida/lado-a-lado-2-3');
const LEGENDAS = process.env.LEGENDAS ? JSON.parse(readFileSync(process.env.LEGENDAS, 'utf8')) : {};
const LARGURA = 390, ALTURA = 844, DSF = 2;

const visivel = async (loc, ms = 5000) => { try { await loc.first().waitFor({ state: 'visible', timeout: ms }); return true; } catch { return false; } };
const esperar = (page, ms) => page.waitForTimeout(ms);
const ABAS = { musica: 'musicas', video: 'videos', album: 'albuns' };
const link = (tipo) => `/empire-play/forum?tab=${ABAS[tipo]}&id=abc`;

// ---------------------------------------------------------------- dados
const DADOS_TOPICO = (tipo) => {
  const dados = { ...DADOS_MEDIR };
  // O tópico é lido pelo id "abc"; o álbum "al1" serve o atalho "Do álbum" da música.
  if (tipo === 'musica') dados['/api/empire-play/forum/albuns/al1'] = { success: true, data: { ...topicoSimulado('album').data, media: { ...topicoSimulado('album').data.media, id: 'al1', telegramTopicId: 'al1', topicId: 'al1' } } };
  return dados;
};
const CAMPANHA = {
  id: 'c1', artista: 'Artista Teste', albumTituloFull: 'Prisma', capaUrl: '', modo: 'missao', tipoAlbum: 'Álbum', duracaoDias: 3, dataLancamento: '2027-01-10', status: 'ativa', acumuladoAtual: 2380,
  faixas: [{ num: 1, titulo: 'Faixa Um', inedita: true, revelada: true, instrumental: false, letra: '' }, { num: 2, titulo: 'Faixa Oculta', inedita: true, revelada: false, instrumental: false, letra: '' }],
  missoes: [{ dia: 1, tipo: 'post_anuncio', status: 'completa' }, { dia: 2, tipo: 'entrevista', status: 'pendente' }, { dia: 3, tipo: null, status: 'pendente' }],
  valoresPorDia: [{ dia: 1, valor: 120 }],
};
const LANCADA = { ...CAMPANHA, id: 'c2', albumTituloFull: 'Eclipse', modo: 'contagem', status: 'lancada', acumuladoAtual: 900, dataLancamento: '2026-10-01', missoes: [], faixas: [], valoresPorDia: [{ dia: 1, valor: 300 }, { dia: 2, valor: 600 }] };
const DADOS_MEUS = () => ({
  ...dadosEditor([]),
  '/api/user/me': { success: true, data: { artistName: 'Artista Teste', telegramId: 'jogador-teste', playerName: 'João', associatedArtists: ['Artista Teste', 'Íris Sol'] } },
  '/api/gestao/faixas-pendentes': { success: true, data: [{ musicaRowIndex: 12, titulo: 'Faixa Pendente', album: 'Prisma', tipoSingleAtual: 'TRACKLIST ALBUM', audioUrl: '', capaUrl: '', codigoUnico: 'EMP011' }] },
  '/api/albuns-antigos': [{ id: 'a1', titulo: 'Álbum Legado', artista: 'Artista Teste', capa_url: '', totalFaixas: 2 }],
  '/api/presave/minhas-campanhas': { success: true, data: [CAMPANHA, LANCADA] },
  '/api/presave/campanha': (req) => ({ success: true, data: new URL(req.url()).searchParams.get('id') === 'c2' ? LANCADA : CAMPANHA }),
  '/api/presave/leaderboard': { success: true, data: Array.from({ length: 3 }, (_, i) => ({ posicao: i + 1, artista: `Artista ${i + 1}`, totalPreSaves: 5000 - i * 100, campanhas: 1 })) },
});
const DADOS_FORUM_LISTA = {
  ...DADOS_MEDIR,
  '/api/empire-play/musicas': { success: true, data: [{ id: 'm1', telegramTopicId: 'm1', title: 'Vidro Quebrado', artist: 'Nova Valente', metacritic: '91', releaseDate: '10/11/2026', releaseDateIso: '2026-11-10' }] },
  '/api/empire-play/videos': { success: true, data: [{ id: 'v1', telegramTopicId: 'v1', title: 'Clipe Teste', artist: 'Nova Valente', tipo_video: 'Clipe', metacritic: '80', releaseDateIso: '2026-11-25' }] },
  '/api/empire-play/albuns': { success: true, data: [{ id: 'al1', telegramTopicId: 'al1', title: 'Álbum Teste', artist: 'Dante Cruz', metacriticAvg: '88', releaseDateIso: '2026-11-18', releaseDate: '18/11/2026' }, { id: 'al2', telegramTopicId: 'al2', title: 'Prisma', artist: 'Lumi Ray', releaseDateIso: '2026-11-02', releaseDate: '02/11/2026' }] },
  '/api/forum/meus-comentarios': { success: true, data: ['al1'] },
  '/api/presave/banners-ativos': { success: true, data: [{ id: 'c1', artista: 'Dante Cruz', albumTituloFull: 'Álbum Teste', capaUrl: '', modo: 'missao', dataLancamento: '2027-01-15', status: 'ativa', albumTopicId: 'al1', acumuladoAtual: 10 }] },
};

// ---------------------------------------------------------------- abrir uma tela nas duas versões
async function abrir(browser, { versao, url, perfil = 'jogador', dados, passos }) {
  const beta = versao === 'beta' ? { modo: 'todos', versao: 'beta' } : { modo: 'desligado', versao: 'anterior' };
  const { page, ctx } = await abrirPagina(browser, { largura: LARGURA, altura: ALTURA, dsf: DSF, perfil, beta, dados, base: BASE });
  await simularFotosLook(page);
  // Uma visita rápida a uma tela leve grava o estado do Beta no aparelho (sem ele o 1º desenho seria o da versão anterior).
  if (versao === 'beta') { await page.goto(BASE + '/notificacoes'); await esperar(page, 1200); }
  await page.goto(BASE + url);
  await page.waitForLoadState('networkidle').catch(() => {});
  await esperar(page, 1500);
  if (passos) await passos(page);
  await esperar(page, 700);
  const png = await page.screenshot({ animations: 'disabled' });
  await ctx.close();
  return png;
}

const rolarLancamento = (page, y) => page.evaluate((v) => document.getElementById('lancamento-rolagem')?.scrollBy(0, v), y);
const mostrar = async (page, texto, topo = 120) => {
  await page.evaluate(({ texto, topo }) => {
    const alvo = [...document.querySelectorAll('h1,h2,h3,h4,p,span,button,div')].filter((e) => e.children.length === 0 && (e.textContent || '').includes(texto)).find((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0; });
    if (!alvo) return;
    let pai = alvo.parentElement;
    while (pai && !(pai.scrollHeight > pai.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(pai).overflowY))) pai = pai.parentElement;
    if (pai) pai.scrollTop += alvo.getBoundingClientRect().top - pai.getBoundingClientRect().top - topo;
    else alvo.scrollIntoView({ block: 'center' });
  }, { texto, topo });
  await esperar(page, 500);
};

// ---------------------------------------------------------------- cenas
export const CENAS = {
  'lancamento-album': {
    rotulo: 'Página do lançamento › álbum',
    antigo: { url: link('album'), dados: DADOS_TOPICO('album') },
    beta: { url: link('album'), dados: DADOS_TOPICO('album') },
  },
  'lancamento-musica': {
    rotulo: 'Página do lançamento › música',
    antigo: { url: link('musica'), dados: DADOS_TOPICO('musica') },
    beta: { url: link('musica'), dados: DADOS_TOPICO('musica') },
  },
  'lancamento-video': {
    rotulo: 'Página do lançamento › vídeo',
    antigo: { url: link('video'), dados: DADOS_TOPICO('video') },
    beta: { url: link('video'), dados: DADOS_TOPICO('video') },
  },
  'lancamento-menu': {
    rotulo: 'Página do lançamento › menu ⋯ (admin)',
    perfil: 'admin',
    antigo: { url: link('album'), dados: DADOS_TOPICO('album') },
    beta: { url: link('album'), dados: DADOS_TOPICO('album'), passos: async (page) => { await page.getByRole('button', { name: 'Mais opções' }).click(); await esperar(page, 700); } },
  },
  'lancamento-letra': {
    rotulo: 'Página do lançamento › letra da música',
    antigo: { url: link('musica'), dados: DADOS_TOPICO('musica'), passos: async (page) => { await mostrar(page, 'Letra da Música', 200); await page.getByText('Letra da Música').first().click().catch(() => {}); await esperar(page, 600); await mostrar(page, 'Letra da Música', 200); } },
    beta: { url: link('musica'), dados: DADOS_TOPICO('musica'), passos: (page) => mostrar(page, 'Eu juntei os cacos do chão', 200) },
  },
  'lancamento-letra-album': {
    rotulo: 'Página do lançamento › álbum com a letra de uma faixa aberta',
    antigo: { url: link('album'), dados: DADOS_TOPICO('album'), passos: async (page) => { await page.getByText('Faixa Um', { exact: true }).first().click().catch(() => {}); await esperar(page, 500); await mostrar(page, 'FAIXAS DO ÁLBUM', 80); } },
    beta: { url: link('album'), dados: DADOS_TOPICO('album'), passos: async (page) => { await page.getByRole('button', { name: 'Letra de Faixa Um' }).click(); await esperar(page, 500); await mostrar(page, 'Primeira linha da faixa um', 300); } },
  },
  'lancamento-encarte': {
    rotulo: 'Página do lançamento › encarte aberto',
    antigo: { url: link('album'), dados: DADOS_TOPICO('album'), passos: async (page) => { await mostrar(page, 'Encarte', 100); await page.locator('img[alt*="ncarte"]').first().click().catch(() => {}); await esperar(page, 700); } },
    beta: { url: link('album'), dados: DADOS_TOPICO('album'), passos: async (page) => { const m = page.locator('[data-encarte-pagina]').first(); await m.scrollIntoViewIfNeeded(); await m.click(); await esperar(page, 800); } },
  },
  'meus-lancamentos': {
    rotulo: 'Meus lançamentos › Músicas (a lista de editar)',
    antigo: { url: '/empire-play/gestao?acao=editar', dados: DADOS_MEUS() },
    beta: { url: '/meus-lancamentos', dados: DADOS_MEUS() },
  },
  'meus-lancamentos-presave': {
    rotulo: 'Meus lançamentos › aba Pre-save',
    antigo: { url: '/empire-play/gestao-presave', dados: DADOS_MEUS() },
    beta: { url: '/meus-lancamentos', dados: DADOS_MEUS(), passos: async (page) => { await page.getByRole('group', { name: 'Categoria' }).getByRole('button', { name: /^Pre-save$/ }).click(); await esperar(page, 1500); } },
  },
  'publicar-faixa': {
    rotulo: 'Publicar uma faixa pendente (folha)',
    antigo: null,
    beta: { url: '/meus-lancamentos', dados: DADOS_MEUS(), passos: async (page) => { await page.getByRole('button', { name: 'Publicar Faixa Pendente' }).click(); await esperar(page, 900); } },
  },
  'editor-musica': {
    rotulo: 'Editor › música',
    antigo: { url: '/empire-play/gestao?acao=editar', dados: DADOS_MEUS(), passos: async (page) => { const l = page.locator('div.group', { hasText: 'Vidro Quebrado' }).first(); await l.locator('button[title="Editar esta mídia"]').click(); await esperar(page, 1000); } },
    beta: { url: '/meus-lancamentos', dados: DADOS_MEUS(), passos: async (page) => { await page.getByRole('button', { name: 'Editar Vidro Quebrado' }).click(); await esperar(page, 1200); } },
  },
  'editor-album': {
    rotulo: 'Editor › álbum (faixas e encarte)',
    antigo: { url: '/empire-play/gestao?acao=editar', dados: DADOS_MEUS(), passos: async (page) => { await page.getByRole('button', { name: 'Álbuns', exact: true }).first().click(); await esperar(page, 800); const l = page.locator('div.group', { hasText: 'Prisma' }).first(); await l.locator('button[title="Editar esta mídia"]').click(); await esperar(page, 1200); } },
    beta: { url: '/meus-lancamentos', dados: DADOS_MEUS(), passos: async (page) => { await page.getByRole('group', { name: 'Categoria' }).getByRole('button', { name: /^Álbuns$/ }).first().click(); await esperar(page, 800); await page.getByRole('button', { name: 'Editar Prisma' }).click(); await esperar(page, 1500); } },
  },
  'forum-foguete': {
    rotulo: 'Fórum › lista com o 🚀 pre-save',
    antigo: { url: '/empire-play/forum', dados: DADOS_FORUM_LISTA },
    beta: { url: '/empire-play/forum', dados: DADOS_FORUM_LISTA, passos: (page) => esperar(page, 1200) },
  },
};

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
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
mkdirSync(FOTOS, { recursive: true });
for (const n of nomes) {
  const c = CENAS[n];
  const perfil = c.perfil ?? 'jogador';
  const antigo = c.antigo ? await abrir(browser, { versao: 'anterior', perfil, ...c.antigo }) : null;
  const beta = await abrir(browser, { versao: 'beta', perfil, ...c.beta });
  const mb = await sharp(beta).metadata();
  const ma = antigo ? await sharp(antigo).metadata() : null;
  const S = DSF, GAP = 24 * S, MARGEM = 16 * S;
  const larg = (ma ? ma.width + GAP : 0) + mb.width + 2 * MARGEM;
  const largTotal = Math.max(larg, 2 * (MARGEM + 390 * S) + GAP);
  const leg = LEGENDAS[n];
  const porLinha = Math.max(40, Math.floor((largTotal - 2 * MARGEM) / (7.4 * S)));
  const linhasLeg = leg ? [
    ...quebrar(`Confere: ${leg.confere}`, porLinha).map((t) => ['c', t]),
    ...(leg.falta?.length ? leg.falta : ['nada além de larguras e dados simulados']).flatMap((f, i) => quebrar(`${i === 0 ? 'Ainda diferente: ' : ''}• ${f}`, porLinha).map((t) => ['f', t])),
  ] : [];
  const LIN = 18 * S;
  const TOPO = 56 * S + linhasLeg.length * LIN + (linhasLeg.length ? 8 * S : 0);
  const altTotal = Math.max(mb.height, ma?.height ?? 0) + TOPO + MARGEM;
  const xBeta = MARGEM + (ma ? ma.width + GAP : 0);
  const rotulo = `<svg xmlns="http://www.w3.org/2000/svg" width="${largTotal}" height="${TOPO}"><style>text{font:600 ${18 * S}px sans-serif;fill:#e2e8f0}.s{font-weight:400;font-size:${14 * S}px;fill:#94a3b8}.c{font-weight:400;font-size:${13 * S}px;fill:#a7f3d0}.f{font-weight:400;font-size:${13 * S}px;fill:#fcd34d}</style>
    <text x="${MARGEM}" y="${24 * S}">${esc(c.rotulo)} · 390 px</text>
    ${linhasLeg.map(([k, t], i) => `<text class="${k}" x="${MARGEM}" y="${(46 * S) + i * LIN}">${esc(t)}</text>`).join('')}
    ${ma ? `<text class="s" x="${MARGEM}" y="${TOPO - 10 * S}">Versão anterior</text>` : ''}<text class="s" x="${xBeta}" y="${TOPO - 10 * S}">${ma ? 'Beta' : 'Beta (sem equivalente na versão anterior)'}</text></svg>`;
  const arquivo = join(FOTOS, `${n}-390.png`);
  await sharp({ create: { width: largTotal, height: altTotal, channels: 4, background: '#0b1020' } })
    .composite([
      { input: Buffer.from(rotulo), left: 0, top: 0 },
      ...(antigo ? [{ input: antigo, left: MARGEM, top: TOPO }] : []),
      { input: beta, left: xBeta, top: TOPO },
    ]).png().toFile(arquivo);
  console.log('ok', arquivo);
}
await browser.close();
