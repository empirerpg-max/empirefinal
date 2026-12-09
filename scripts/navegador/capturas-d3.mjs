// Capturas antes | depois da Entrega D-III (percepção de velocidade).
//
// O que a captura mostra: a MESMA tela, no MESMO instante (700 ms depois de abrir), com
// `/api/*` respondendo em 3 s. À esquerda a versão de antes da fase D (servidor :8796,
// merge-base `0e56c0a7`), que mostrava caixa vazia enquanto o pedaço (`lazy`) da tela
// chegava; à direita o app de hoje (:8799), com `EsqueletoTela`.
//
// É antes/depois de verdade, não simulação: os dois servidores rodam código de commits
// diferentes, e o "antes" é o que estava publicado.
//
// Uso (os dois servidores de pé — scripts/laco.sh):
//   node scripts/navegador/capturas-d3.mjs
//   opcional: ANTES=http://localhost:8796  FOTOS=pasta  CEDO_MS=700  ATRASO_API_MS=3000
//             TELAS=charts,empire-play     LEGENDAS=arquivo.json
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { carregarPlaywright, abrirPagina, BASE_PADRAO, DADOS_INICIO, DADOS_ALBUM } from './comum.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const ANTES = process.env.ANTES || 'http://localhost:8796';
const DEPOIS = process.env.DEPOIS || BASE_PADRAO;
const FOTOS = process.env.FOTOS || join(AQUI, '../../docs/superpowers/capturas/fase-d-entrega-3');
const CEDO_MS = Number(process.env.CEDO_MS) || 700;
const ATRASO_API_MS = Number(process.env.ATRASO_API_MS) || 3000;
const LARGURA = Number(process.env.LARGURA) || 390;
const LEGENDAS = process.env.LEGENDAS
  ? JSON.parse(readFileSync(process.env.LEGENDAS, 'utf8'))
  : JSON.parse(readFileSync(join(FOTOS, 'legendas.json'), 'utf8'));

// Só as telas em que o VISUAL mudou (regra da fase: captura só onde mudou).
const TELAS = {
  charts: { rota: '/charts', rotulo: 'Charts' },
  'empire-play': { rota: '/empire-play', rotulo: 'Catálogo › Início' },
  forum: { rota: '/empire-play/forum', rotulo: 'Fórum (lista)' },
  'meus-lancamentos': { rota: '/meus-lancamentos', rotulo: 'Meus lançamentos' },
};
const nomes = process.env.TELAS ? process.env.TELAS.split(',').filter((n) => TELAS[n]) : Object.keys(TELAS);
if (!nomes.length) { console.error('nenhuma tela casou com TELAS'); process.exit(2); }

const DADOS = { ...DADOS_INICIO, ...DADOS_ALBUM };
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function quebrar(t, n) {
  const linhas = []; let atual = '';
  for (const p of t.split(/\s+/)) { if (atual && (atual + ' ' + p).length > n) { linhas.push(atual); atual = p; } else atual = atual ? `${atual} ${p}` : p; }
  if (atual) linhas.push(atual);
  return linhas;
}
async function carregarSharp() {
  try { return (await import('sharp')).default; }
  catch { const g = execSync('npm root -g').toString().trim(); return createRequire(join(g, 'noop.js'))('sharp'); }
}

/** Foto da tela `rota` no servidor `base`, aos CEDO_MS, com `/api/*` lento. */
async function foto(browser, rota, base) {
  const { page, ctx } = await abrirPagina(browser, {
    largura: LARGURA, altura: 844, perfil: 'jogador',
    beta: { modo: 'todos', versao: 'beta' }, dados: DADOS, base, atrasoApiMs: ATRASO_API_MS,
  });
  try {
    // `commit`: esperar o carregamento inteiro esconderia a janela que a captura quer mostrar.
    await page.goto(`${base}${rota}`, { waitUntil: 'commit' });
    await page.waitForTimeout(CEDO_MS);
    return await page.screenshot();
  } finally { await ctx.close(); }
}

const sharp = await carregarSharp();
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
mkdirSync(FOTOS, { recursive: true });
try {
  for (const n of nomes) {
    const t = TELAS[n];
    const [a, d] = [await foto(browser, t.rota, ANTES), await foto(browser, t.rota, DEPOIS)];
    const [ma, md] = await Promise.all([sharp(a).metadata(), sharp(d).metadata()]);
    const GAP = 24, MARGEM = 16;
    const largTotal = ma.width + md.width + GAP + 2 * MARGEM;
    const leg = LEGENDAS[n];
    const porLinha = Math.max(40, Math.floor((largTotal - 2 * MARGEM) / 7.4));
    const linhasLeg = leg ? [
      ...quebrar(`Confere: ${leg.confere}`, porLinha).map((x) => ['c', x]),
      ...(leg.falta?.length ? leg.falta : []).flatMap((f, i) => quebrar(`${i === 0 ? 'Ainda diferente: ' : ''}• ${f}`, porLinha).map((x) => ['f', x])),
    ] : [];
    const TOPO = 56 + linhasLeg.length * 18 + (linhasLeg.length ? 8 : 0);
    const altTotal = Math.max(ma.height, md.height) + TOPO + MARGEM;
    const rotulo = `<svg xmlns="http://www.w3.org/2000/svg" width="${largTotal}" height="${TOPO}"><style>text{font:600 18px sans-serif;fill:#e2e8f0}.s{font-weight:400;font-size:14px;fill:#94a3b8}.c{font-weight:400;font-size:13px;fill:#a7f3d0}.f{font-weight:400;font-size:13px;fill:#fcd34d}</style>
      <text x="${MARGEM}" y="24">${esc(t.rotulo)} · ${LARGURA} px · ${CEDO_MS} ms depois de abrir, servidor a ${ATRASO_API_MS} ms</text>
      ${linhasLeg.map(([c, x], i) => `<text class="${c}" x="${MARGEM}" y="${46 + i * 18}">${esc(x)}</text>`).join('')}
      <text class="s" x="${MARGEM}" y="${TOPO - 10}">Antes (0e56c0a7): caixa vazia</text><text class="s" x="${MARGEM + ma.width + GAP}" y="${TOPO - 10}">Depois: EsqueletoTela</text></svg>`;
    const arquivo = join(FOTOS, `${n}-${LARGURA}.png`);
    await sharp({ create: { width: largTotal, height: altTotal, channels: 4, background: '#0b1020' } })
      .composite([
        { input: Buffer.from(rotulo), left: 0, top: 0 },
        { input: a, left: MARGEM, top: TOPO },
        { input: d, left: MARGEM + ma.width + GAP, top: TOPO },
      ]).png().toFile(arquivo);
    console.log('ok', arquivo);
  }
} finally { await browser.close(); }
