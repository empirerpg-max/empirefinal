// Prova que a versão anterior continua IDÊNTICA: compara o app de hoje (ANTES, a base
// sem código novo) com o app em desenvolvimento (DEPOIS), rota × largura × perfil:
// HTML (document.documentElement.outerHTML normalizado, sem a lista de modulepreload) igual e PNG da tela inteira
// com 0 pixel diferente.
//
// Uso (dois servidores de pé):
//   ANTES  = base sem o código novo: worktree no MERGE-BASE da branch com o main
//            (`git merge-base HEAD origin/main`; na fase D, 0e56c0a7), padrão http://localhost:8796.
//            Base de fase antiga NÃO serve: passar nela prova "igual à versão de duas fases atrás".
//   DEPOIS = este repositório (bun run build + wrangler dev),        padrão http://localhost:8799
//   node scripts/navegador/anterior-igual.mjs
//   opcional: ROTAS=/,/perfil,/empire-play/gestao,/social,/ponto  LARGURAS=390,1300
//   (/album/a1 é um álbum simulado: a 1ª faixa toca antes da foto, com a barra fixa do álbum)
//   opcional: SINO=aberto — toca no sino antes da foto (painel das notificações aberto).
//   opcional: ATRASO_ESTADO_MS=2000 — o aparelho já tem o estado do Beta guardado (visita antes uma tela leve) e a resposta do
//   /api/beta/estado demora esse tempo; a versão anterior tem de desenhar a rota na hora, sem esperar o servidor do Beta
//   (foto "cedo" = 700 ms depois de abrir; nas duas versões nenhum <main> pode estar vazio, ex.: link direto do Fórum `?id=`).
//   opcional: PLAYER=mini|aberto — antes, toca uma faixa (playlist pl1) e vai à rota sem
//   recarregar, com o mini player de hoje na tela (ou o expandido aberto); o áudio é pausado
//   no início (0:00) antes da foto, para as duas fotos serem iguais.
//
// Perfis: jogador com a chave do Beta desligada; admin na versão anterior (com a faixa
// do Beta). Sai com código 1 e grava em saida/anterior-diff/<rota>-<largura>-<perfil>.{html.diff,png}.

import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { vereditoDePixels } from './veredito-pixels.mjs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { carregarPlaywright, abrirPagina, normalizarHtml, DADOS_INICIO, DADOS_ALBUM } from './comum.mjs';

const ANTES = process.env.ANTES || 'http://localhost:8796';
const DEPOIS = process.env.DEPOIS || 'http://localhost:8799';
const ROTAS = (process.env.ROTAS || '/,/perfil,/empire-play/gestao,/social,/ponto').split(',').filter(Boolean);
const LARGURAS = (process.env.LARGURAS || '390,1300').split(',').map(Number);
const PLAYER = process.env.PLAYER || '';
// Maior diferença (em pixels) que ainda pode ser ruído de pintura e merece recaptura.
const RUIDO_MAX_PX = Number(process.env.RUIDO_MAX_PX) || 50;
const ATRASO = Number(process.env.ATRASO_ESTADO_MS) || 0;
// SINO=aberto: antes da foto, toca no sino (painel de notificações aberto, igual nas duas versões).
const SINO = process.env.SINO || '';
if (PLAYER && !['mini', 'aberto'].includes(PLAYER)) { console.error('PLAYER deve ser mini ou aberto'); process.exit(2); }
const PERFIS = [
  { nome: 'jogador', perfil: 'jogador', beta: { modo: 'desligado', versao: 'anterior' } },
  { nome: 'admin', perfil: 'admin', beta: { modo: 'todos', versao: 'anterior' } },
];
// Respostas a mais (por cima de DADOS_PADRAO) para as telas mostrarem as peças que as
// tasks extraíram: o aviso "Complete o perfil" da Gestão (AvisoPerfilArtistas) e uma
// campanha de pre-save com missões (GestaoPreSave). Mais os dados do Início
// (DADOS_INICIO): o `/` desenha os carrosséis de Spotlight e Pre-save e o
// ticker, que a Task 4 da 1c passou a compartilhar com o Para você.
const DADOS = {
  ...DADOS_INICIO,
  ...DADOS_ALBUM,
  '/api/user/me': { success: true, data: { artistName: 'Artista Teste', telegramId: 'jogador-teste', playerName: 'João', associatedArtists: ['Artista Teste'] } },
  '/api/artistas/perfil': { success: true, data: { nome: 'Artista Teste', pais: '', generoPrincipal: '' } },
  '/api/presave/minhas-campanhas': { success: true, data: [{
    id: 'c1', artista: 'Artista Teste', albumTituloFull: 'Prisma', capaUrl: '', modo: 'missao', tipoAlbum: 'Álbum',
    duracaoDias: 3, dataLancamento: '2026-12-10', status: 'ativa', acumuladoAtual: 120, faixas: [],
    missoes: [{ dia: 1, tipo: 'post_anuncio', status: 'completa' }, { dia: 2, tipo: 'tracklist_reveal', status: 'pendente' }, { dia: 3, tipo: null, status: 'pendente' }],
    valoresPorDia: [] }] },
};
const SAIDA = join(dirname(fileURLToPath(import.meta.url)), 'saida', 'anterior-diff');
rmSync(SAIDA, { recursive: true, force: true });
mkdirSync(SAIDA, { recursive: true });

async function carregarSharp() {
  try { return (await import('sharp')).default; }
  catch { const g = execSync('npm root -g').toString().trim(); return createRequire(join(g, 'noop.js'))('sharp'); }
}
const sharp = await carregarSharp();
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

/** Abre a rota, espera assentar e devolve HTML + PNG da tela inteira. */
async function capturar(base, rota, largura, perfil) {
  const { page, ctx, erros } = await abrirPagina(browser, { largura, perfil: perfil.perfil, beta: perfil.beta, base, dados: DADOS });
  let cedo = null;
  if (ATRASO) {
    // Aparelho que já abriu o app: o estado do Beta fica guardado. Depois a resposta dele passa a demorar.
    await page.goto(base + '/notificacoes');
    await page.waitForTimeout(1500);
    page.atrasoEstadoMs = ATRASO;
    await page.goto(base + rota, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(700);
    cedo = await page.evaluate(() => ![...document.querySelectorAll('main')].some((m) => !m.children.length));
  } else if (PLAYER) {
    await page.goto(base + '/empire-play/playlists/pl1');
    await page.locator('li', { hasText: 'Faixa de Teste' }).first().click({ timeout: 15000 });
    await page.waitForFunction(() => [...document.querySelectorAll('audio')].some((a) => !a.paused), null, { timeout: 10000 });
    // Para a rota sem recarregar (o player continua montado na raiz).
    await page.evaluate((r) => { history.pushState({}, '', r); dispatchEvent(new PopStateEvent('popstate', { state: history.state })); }, rota);
  } else {
    await page.goto(base + rota);
  }
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(ATRASO ? 3000 : 2500);
  // /album/a1 (simulado): toca a 1ª faixa para a barra fixa do álbum aparecer na foto.
  if (/^\/album\//.test(rota)) {
    await page.locator('li', { hasText: 'Primeira' }).locator('button').first().click({ timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(1200);
  }
  if (PLAYER) {
    if (PLAYER === 'aberto') {
      await page.locator('h4', { hasText: 'Faixa de Teste' }).first().click();
      await page.waitForTimeout(800);
    }
    await page.evaluate(() => document.querySelectorAll('audio').forEach((a) => { a.pause(); a.currentTime = 0; }));
    await page.waitForTimeout(600);
  }
  if (SINO === 'aberto') {
    await page.locator('button[aria-label*="otificações"]').first().click({ timeout: 10000 });
    await page.waitForTimeout(900);
  }
  const html = await page.evaluate(() => document.documentElement.outerHTML);
  const png = await page.screenshot({ fullPage: true, animations: 'disabled' });
  await ctx.close();
  return { html, png, erros, cedo };
}

/** Id do build que o app mostra no rodapé do perfil ("build 1796146021601"), se houver. */
const idDoBuild = (html) => html.match(/build (\d{8,})/)?.[1];

/** Linhas diferentes entre dois HTMLs (um diff simples, uma linha por tag). */
function diffHtml(a, b) {
  const la = a.replace(/></g, '>\n<').split('\n');
  const lb = b.replace(/></g, '>\n<').split('\n');
  const out = [];
  const n = Math.max(la.length, lb.length);
  for (let i = 0; i < n; i++) if (la[i] !== lb[i]) out.push(`@@ linha ${i + 1}\n- ${la[i] ?? ''}\n+ ${lb[i] ?? ''}`);
  return out.join('\n');
}

/** Quantidade de pixels diferentes entre dois PNGs (tamanho diferente = tudo). */
async function pixelsDiferentes(pngA, pngB) {
  const [a, b] = await Promise.all([pngA, pngB].map((p) => sharp(p).ensureAlpha().raw().toBuffer({ resolveWithObject: true })));
  if (a.info.width !== b.info.width || a.info.height !== b.info.height) return { n: -1, motivo: `tamanho ${a.info.width}x${a.info.height} vs ${b.info.width}x${b.info.height}` };
  let n = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2] || a.data[i + 3] !== b.data[i + 3]) n++;
  }
  return { n };
}

let total = 0;
const falhas = [];
for (const rota of ROTAS) for (const largura of LARGURAS) for (const perfil of PERFIS) {
  total++;
  const id = `${rota.replace(/\W+/g, '_').replace(/^_|_$/g, '') || 'inicio'}-${largura}-${perfil.nome}${PLAYER ? `-player-${PLAYER}` : ''}${SINO ? '-sino' : ''}`;
  let antes = await capturar(ANTES, rota, largura, perfil);
  let depois = await capturar(DEPOIS, rota, largura, perfil);
  // A lista de modulepreload do <head> não conta (ver normalizarHtml).
  const hA = normalizarHtml(antes.html, { buildId: idDoBuild(antes.html), semPreload: true }); const hD = normalizarHtml(depois.html, { buildId: idDoBuild(depois.html), semPreload: true });
  const htmlIgual = hA === hD;
  let px = await pixelsDiferentes(antes.png, depois.png);
  // O Chrome sem tela (rasterização por software) às vezes pinta a MESMA página com 9 px de diferença na curva de uma borda
  // (/artistas: o campo "Buscar artista…"), até comparando o mesmo servidor com ele mesmo (8 cargas: 0 9 9 9 0 0 0; sem mudança
  // no DOM depois de 2 s). Diferença real aparece em TODA captura; ruído de pintura some em alguma. Por isso, se só os pixels
  // diferem (HTML igual e mesmo tamanho), recaptura os dois lados até 3 vezes e só reprova se nenhuma rodada der 0 pixel.
  let tentativas = 1;
  // Só recaptura diferença PEQUENA (até 50 px; o ruído conhecido é 9 px): acima disso, ou de tamanho diferente (n < 0), reprova direto,
  // para uma diferença real que aparece só em parte das cargas não passar como "ruído de pintura".
  while (htmlIgual && px.n > 0 && px.n <= RUIDO_MAX_PX && tentativas < 4) {
    tentativas++;
    antes = await capturar(ANTES, rota, largura, perfil);
    depois = await capturar(DEPOIS, rota, largura, perfil);
    px = await pixelsDiferentes(antes.png, depois.png);
  }
  // Se as 4 capturas deram diferença pequena, repetir mais vezes só diminuiria a chance sem
  // decidir nada. O CONTROLE decide: o mesmo servidor contra ele mesmo. Ver veredito-pixels.mjs.
  let controle = null;
  if (htmlIgual && px.n > 0 && px.n <= RUIDO_MAX_PX) {
    const [c1, c2] = [await capturar(DEPOIS, rota, largura, perfil), await capturar(DEPOIS, rota, largura, perfil)];
    controle = await pixelsDiferentes(c1.png, c2.png);
  }
  const cedoIgual = antes.cedo === depois.cedo;
  const veredito = vereditoDePixels({ htmlIgual, px, controle, ruidoMaxPx: RUIDO_MAX_PX });
  const ok = veredito.ok && cedoIgual;
  const corpo = (h) => h.slice(h.indexOf('<body'));
  const soHead = !htmlIgual && corpo(hA) === corpo(hD);
  console.log(ok ? 'IGUAL ' : 'DIFERE', id, htmlIgual ? '' : soHead ? 'html (só <head>)' : 'html', cedoIgual ? '' : `na foto cedo (700 ms, estado do Beta atrasado) a versão anterior ${antes.cedo ? 'já mostra' : 'não mostra'} a tela e a nova ${depois.cedo ? 'já mostra' : 'não mostra'}`, veredito.motivo, tentativas > 1 ? `(captura repetida ${tentativas - 1}x: ${px.n === 0 ? 'ruído de pintura' : controle ? 'controle decidiu' : 'persiste'})` : '');
  if (!ok) {
    falhas.push(id);
    if (!htmlIgual) writeFileSync(join(SAIDA, `${id}.html.diff`), diffHtml(hA, hD));
    writeFileSync(join(SAIDA, `${id}-antes.png`), antes.png);
    writeFileSync(join(SAIDA, `${id}.png`), depois.png);
  }
}
await browser.close();
console.log(falhas.length ? `\n${falhas.length} diferença(s) em ${total} combinações: ${falhas.join(', ')} (veja saida/anterior-diff/)` : `\n0 diferenças (${total} combinações)`);
process.exit(falhas.length ? 1 : 0);
