// O som da transmissão sai com UM toque, dentro da sala?
//
// RELATO DO DONO (30/12/2026): "ao acessar pelo app, o pessoal precisa deixar
// em tela cheia > mexer no som > voltar > apertar play de novo. preciso de uma
// solução definitiva sobre isso pq já conversamos."
//
// Este roteiro prova as quatro pontas do conserto, na tela de verdade, com uma
// transmissão HLS local tocando no player do app:
//   1. existe um convite CLICÁVEL sobre o vídeo (não só o ícone do canto);
//   2. UM clique nele já deixa com som e tocando;
//   3. sair da tela cheia NÃO pausa (era o "apertar play de novo");
//   4. quem já liberou o som não vê o convite de novo;
//   5. endereço guardado velho (404) desiste uma vez e não fica em laço.
//
// Uso (servidor de pé — scripts/laco.sh): node scripts/navegador/tv-som-um-toque.mjs
//   opcional: BASE=http://localhost:8799  FOTOS=pasta
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { carregarPlaywright, loginFalso, instalarRotas, estadoBeta, DADOS_PADRAO, BASE_PADRAO } from './comum.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE || BASE_PADRAO;
const FOTOS = process.env.FOTOS || join(AQUI, 'saida/tv-som-um-toque');
const MIDIA = join(FOTOS, 'midia');
mkdirSync(FOTOS, { recursive: true });

const falhas = [];
const conferir = (ok, oque, detalhe) => {
  if (!ok) falhas.push(oque);
  console.log(`${ok ? 'OK  ' : 'FALHOU'}  ${oque}${detalhe === undefined ? '' : ` — ${JSON.stringify(detalhe)}`}`);
};

// ---------------------------------------------------------- transmissão de teste (ffmpeg)
function gerarHls() {
  const dir = join(MIDIA, 'hls');
  if (!existsSync(join(dir, 'stream.m3u8'))) {
    mkdirSync(dir, { recursive: true });
    execSync(
      `ffmpeg -y -loglevel error -f lavfi -i testsrc2=size=640x360:rate=25 -f lavfi -i sine=frequency=440:sample_rate=44100 -t 12 -c:v libx264 -preset veryfast -profile:v main -g 50 -keyint_min 50 -sc_threshold 0 -pix_fmt yuv420p -c:a aac -b:a 96k -f hls -hls_time 2 -hls_list_size 0 -hls_playlist_type vod -hls_segment_filename '${dir}/seg%03d.ts' '${dir}/stream.m3u8'`,
    );
  }
  const m3u8 = readFileSync(join(dir, 'stream.m3u8'), 'utf8');
  const segs = [];
  let dur = 0;
  for (const l of m3u8.split('\n')) {
    if (l.startsWith('#EXTINF:')) dur = parseFloat(l.slice(8));
    else if (l.trim().endsWith('.ts')) segs.push({ nome: l.trim(), dur });
  }
  const buf = Object.fromEntries(
    readdirSync(dir).filter((f) => f.endsWith('.ts')).map((f) => [f, readFileSync(join(dir, f))]),
  );
  return { segs, buf };
}
const MID = gerarHls();

/** Lista HLS "ao vivo": janela de 6 segmentos andando com o relógio, em laço. */
function listaAoVivo(inicio) {
  const N = MID.segs.length;
  const segDur = MID.segs[0].dur;
  const k = Math.floor((Date.now() - inicio) / 1000 / segDur) + 6;
  const f = Math.max(0, k - 6);
  let s = `#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:${Math.ceil(segDur)}\n#EXT-X-MEDIA-SEQUENCE:${f}\n#EXT-X-DISCONTINUITY-SEQUENCE:${Math.floor(f / N)}\n`;
  for (let i = f; i < k; i++) {
    if (i > f && i % N === 0) s += '#EXT-X-DISCONTINUITY\n';
    s += `#EXTINF:${MID.segs[i % N].dur.toFixed(3)},\n/hls-teste/${MID.segs[i % N].nome}?i=${i}\n`;
  }
  return s;
}

// ---------------------------------------------------------- grade com a sala no ar
const PROGRAMA = {
  id: 'row_12',
  titulo: 'Programa de Teste',
  subtitulo: '',
  categoria: 'show',
  data: '30/12/2026',
  horario: '20:00',
  ao_vivo: true,
  finalizado: false,
  espectadores: 10,
  cover: '',
  stream_url: 'https://kick.com/empiretv',
};
const SALA = { programaId: 'row_12', grupoChave: '30/12/2026|Programa de Teste', aoVivo: true, proximo: null };

async function abrirSala(browser, { playbackUrl = `${BASE}/hls-teste/live.m3u8`, somJaLiberado = false } = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  await loginFalso(ctx, { perfil: 'jogador' });
  if (somJaLiberado) {
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem('empire_tv_som_liberado', '1');
      } catch {
        /* ignora */
      }
    });
  }
  const page = await ctx.newPage();
  page.estado = estadoBeta({ versao: 'beta' });
  const inicio = Date.now();
  const avisos = [];
  page.on('console', (m) => {
    if (m.type() === 'warning' || m.type() === 'error') avisos.push(m.text());
  });
  await instalarRotas(page, BASE, {
    ...DADOS_PADRAO,
    '/api/tv/programas': {
      success: true,
      data: [PROGRAMA],
      kick: { empiretv: { live: true, channel: 'empiretv', viewers: 10, playbackUrl } },
      sala: SALA,
    },
  });
  // Depois de instalarRotas: a rota registrada por último é a que vale.
  await page.route('**/hls-teste/**', (r) => {
    const p = new URL(r.request().url()).pathname;
    if (p.endsWith('live.m3u8'))
      return r.fulfill({
        status: 200,
        contentType: 'application/vnd.apple.mpegurl',
        headers: { 'cache-control': 'no-store' },
        body: listaAoVivo(inicio),
      });
    const b = MID.buf[p.slice('/hls-teste/'.length)];
    return b ? r.fulfill({ status: 200, contentType: 'video/mp2t', body: b }) : r.fulfill({ status: 404, body: '' });
  });
  await page.goto(`${BASE}/tv?sala=ao-vivo`);
  return { page, ctx, avisos };
}

const estadoDoVideo = (page) =>
  page.evaluate(() => {
    const v = document.querySelector('video');
    return v ? { existe: true, mudo: v.muted, pausado: v.paused, tempo: v.currentTime } : { existe: false };
  });

/** O convite de som que cobre o vídeo (não o ícone do canto). */
const CONVITE = 'button:has-text("Assistir com som")';

async function esperarTocando(page, ms = 20_000) {
  await page
    .waitForFunction(() => { const v = document.querySelector('video'); return !!v && !v.paused && v.currentTime > 0; }, { timeout: ms })
    .catch(() => {});
}

async function cena1a4(browser) {
  const { page, ctx } = await abrirSala(browser);
  await esperarTocando(page);
  const antes = await estadoDoVideo(page);
  await page.screenshot({ path: join(FOTOS, '1-convite.png') });

  const convite = page.locator(CONVITE).first();
  const visivel = await convite.isVisible().catch(() => false);
  const caixa = visivel ? await convite.boundingBox() : null;
  const videoCaixa = await page.locator('video').first().boundingBox();
  // "Sobre o vídeo": o convite tem de cobrir pelo menos um terço da área do vídeo,
  // senão é só o iconezinho do canto de novo.
  const cobre = !!caixa && !!videoCaixa && (caixa.width * caixa.height) / (videoCaixa.width * videoCaixa.height) > 0.33;
  conferir(visivel && cobre, '1. convite de som aparece SOBRE o vídeo', { visivel, caixa, videoCaixa });
  conferir(antes.existe && antes.mudo === true, '1b. começa mudo (o navegador exige o toque)', antes);

  if (visivel) await convite.click();
  await page.waitForTimeout(800);
  const depoisDoToque = await estadoDoVideo(page);
  conferir(
    depoisDoToque.mudo === false && depoisDoToque.pausado === false,
    '2. UM toque já deixa com som e tocando',
    depoisDoToque,
  );
  conferir((await page.locator(CONVITE).count()) === 0, '2b. o convite some depois do toque');

  // 3. tela cheia e volta: não pode pausar (era o "apertar play de novo")
  await page.evaluate(async () => {
    const alvo = document.querySelector('video')?.parentElement;
    await alvo?.requestFullscreen?.().catch(() => {});
  });
  await page.waitForTimeout(500);
  await page.evaluate(async () => {
    await document.exitFullscreen?.().catch(() => {});
  });
  await page.waitForTimeout(1200);
  const depoisDaTelaCheia = await estadoDoVideo(page);
  conferir(depoisDaTelaCheia.pausado === false, '3. sair da tela cheia NÃO pausa', depoisDaTelaCheia);
  await ctx.close();

  // 4. quem já liberou o som não vê o convite de novo
  const nova = await abrirSala(browser, { somJaLiberado: true });
  await esperarTocando(nova.page);
  await nova.page.waitForTimeout(500);
  const v = await estadoDoVideo(nova.page);
  const temConvite = (await nova.page.locator(CONVITE).count()) > 0;
  // Ou já entra com som (sem convite), ou o navegador barrou e o convite voltou:
  // o que não pode é ficar mudo SEM convite nenhum.
  conferir(
    (v.mudo === false && !temConvite) || (v.mudo === true && temConvite),
    '4. som lembrado: entra com som, ou o convite volta (nunca mudo sem convite)',
    { ...v, temConvite },
  );
  await nova.ctx.close();
}

async function cena5(browser) {
  // Endereço guardado velho: o manifesto responde 404. O player tem de desistir
  // UMA vez (e a sala cair para o iframe da Kick), sem laço de recomeço.
  const { page, ctx } = await abrirSala(browser, { playbackUrl: `${BASE}/hls-404/live.m3u8` });
  let pedidos = 0;
  await page.route('**/hls-404/**', (r) => {
    pedidos++;
    return r.fulfill({ status: 404, body: '' });
  });
  await page.goto(`${BASE}/tv?sala=ao-vivo`);
  await page.waitForTimeout(26_000);
  const caiuParaKick = (await page.locator('iframe[src*="kick.com"]').count()) > 0;
  conferir(caiuParaKick, '5. endereço velho (404): a sala cai para o player da Kick', { pedidos });
  conferir(pedidos <= 8, '5b. sem laço de recomeço (poucos pedidos ao endereço morto)', { pedidos });
  await page.screenshot({ path: join(FOTOS, '5-fallback.png') });
  await ctx.close();
}

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
try {
  await cena1a4(browser);
  await cena5(browser);
} finally {
  await browser.close();
}

console.log(`\nFotos em ${FOTOS}`);
if (falhas.length) {
  console.log(`\n${falhas.length} falha(s):`);
  for (const f of falhas) console.log(`  - ${f}`);
  process.exit(1);
}
console.log('\nTudo OK.');
