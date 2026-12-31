// A navegação do Wrapped: entrada com três portas, submenus de cada lado, página
// da categoria com Anterior/Próxima e o voltar do celular, nos DOIS temas e em
// três tamanhos de tela. Usa os pódios apurados de verdade; o servidor é simulado.
//
// Uso: bun run build && bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//      node scripts/navegador/wrapped-navegacao.mjs        (FOTOS=1 grava tudo em capturas/wrapped/navegacao)
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import { carregarPlaywright, BASE_PADRAO } from './comum.mjs';
import { contrasteNoPixel } from './contraste-pixel.mjs';

const SAIDA = process.env.SAIDA || 'capturas/wrapped/navegacao';
const ORIGEM = new URL(BASE_PADRAO).origin;
const { categorias, itens } = JSON.parse(execFileSync('bun', ['-e', `
  import { CATEGORIAS, recortesDe, rotuloDoRecorte } from "./backend/src/services/wrapped/categorias";
  import { PODIOS } from "./video/src/categoria/podios-apurados";
  import { clipeDe } from "./video/src/categoria/clipes";
  const de = (c, r) => (PODIOS.find((p) => p.categoria === c.rotulo)?.recortes.find((x) => x.recorte === r)?.itens ?? []).map((i) => ({ pos: i.pos, chave: i.rotulo, rotulo: i.rotulo, valor: i.valor, detalhe: i.detalhe ? { nota: i.detalhe } : null, foto: "https://drive.google.com/uc?id=" + (clipeDe(c.rotulo, i.rotulo) ?? "semfoto").padEnd(28, "0") }));
  const itens = {};
  const categorias = CATEGORIAS.map((c) => {
    const recortes = recortesDe(c).map((r) => ({ recorte: r, rotulo: rotuloDoRecorte(r) }));
    for (const r of recortes) itens[c.id + "/" + r.recorte] = de(c, r.rotulo);
    return { id: c.id, rotulo: c.rotulo, explica: c.explica, tipo: c.tipo, medida: c.medida, recortes, podio: de(c, "Geral") };
  });
  console.log(JSON.stringify({ categorias, itens }));
`], { maxBuffer: 1e9 }));
const beta = { success: true, modo: 'todos', podeVer: true, podeVoltar: true, versao: 'beta', boasVindasVistas: true };

mkdirSync(SAIDA, { recursive: true });
const { chromium } = await carregarPlaywright();
const navegador = await chromium.launch({ args: ['--no-sandbox'] });
const falhas = [];

/** Texto cortado, vazando do card ou por baixo de um disco. */
const medir = (p, raiz) => p.evaluate((sel) => {
  const base = document.querySelector(sel);
  const fora = [];
  const discos = [...base.querySelectorAll('[aria-hidden].aspect-square')].map((d) => ({ d, r: d.getBoundingClientRect() }));
  for (const el of base.querySelectorAll('h1, h2, h3, p, span, li, button')) {
    if (el.closest('[aria-hidden]')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1) continue;
    const s = getComputedStyle(el);
    if (el.scrollWidth > el.clientWidth + 1 && s.overflowX === 'hidden') fora.push(`cortado: ${el.textContent.slice(0, 40)}`);
    const card = el.closest('.rounded-3xl');
    if (card && el !== card) {
      const c = card.getBoundingClientRect();
      if (r.right > c.right + 1 || r.bottom > c.bottom + 1 || r.left < c.left - 1) fora.push(`vaza do card: ${el.textContent.slice(0, 40)}`);
    }
    if (el.children.length || !el.textContent.trim()) continue;
    const g = document.createRange();
    g.selectNodeContents(el);
    for (const t of g.getClientRects())
      for (const { r: d } of discos) {
        // Círculo contra retângulo: a quina do quadrado do disco é vazia.
        const cx = d.x + d.width / 2, cy = d.y + d.height / 2;
        const dx = cx - Math.max(t.left, Math.min(cx, t.right)), dy = cy - Math.max(t.top, Math.min(cy, t.bottom));
        if (Math.hypot(dx, dy) < d.width / 2 - 1) fora.push(`em cima do disco: ${el.textContent.slice(0, 30)}`);
      }
  }
  if (base.scrollWidth > base.clientWidth + 1) fora.push(`rola para o lado (${base.scrollWidth} > ${base.clientWidth})`);
  return [...new Set(fora)].slice(0, 5);
}, raiz);

const CASOS = ['escuro', 'claro'].flatMap((tema) => [[390, 844], [360, 640], [1280, 800]].map((t) => [tema, ...t]));
await Promise.all(CASOS.map(async ([tema, width, height]) => {
  const nome = `${tema}-${width}`;
  const anota = (onde, l) => l.forEach((f) => falhas.push(`${nome} ${onde}: ${f}`));
  const p = await navegador.newPage({ viewport: { width, height }, deviceScaleFactor: 2, reducedMotion: 'reduce', isMobile: width < 700, hasTouch: width < 700 });
  p.on('pageerror', (e) => falhas.push(`${nome}: ${String(e).slice(0, 160)}`));
  await p.addInitScript(({ b, t }) => {
    localStorage.setItem('empire_tema', t);
    localStorage.setItem('empire_tema_ativo', t);
    localStorage.setItem('empire_session_token', 'x');
    localStorage.setItem('empire_login_user', JSON.stringify({ id: '1', nome: 'A', usuario: 'a', tipoPerfil: 'Jogador', fotoPerfil: '', prestigio: '0' }));
    localStorage.setItem('empireBetaEstado:1', JSON.stringify(b));
  }, { b: beta, t: tema });
  await p.route((u) => u.origin !== ORIGEM, (r) => r.abort());
  await p.route('**/api/**', (r) => {
    const u = new URL(r.request().url());
    if (u.pathname.startsWith('/api/media')) {
      // Com os clipes cortados na máquina a foto é a do campeão; sem eles, a aurora.
      const clipe = `video/public/categorias/${(decodeURIComponent(u.href).match(/id=([a-z0-9-]+?)0*(&|$)/)?.[1] ?? '')}.jpg`;
      return existsSync(clipe) ? r.fulfill({ body: readFileSync(clipe), contentType: 'image/jpeg' }) : r.fulfill({ body: readFileSync('public/wrapped/aurora.webp'), contentType: 'image/webp' });
    }
    if (u.pathname === '/api/wrapped/artistas') return r.fulfill({ json: { success: true, meus: [{ chave: 'TED', rotulo: 'TED', foto: null }], todos: [] } });
    if (u.pathname === '/api/wrapped/categoria') return r.fulfill({ json: { success: true, itens: itens[`${u.searchParams.get('id')}/${u.searchParams.get('recorte')}`], categoria: {} } });
    if (u.pathname === '/api/wrapped') return r.fulfill({ json: { success: true, ano: 2026, estado: 'liberado', liberada: true, previa: false, apuradoEm: null, categorias } });
    return r.fulfill({ json: u.pathname.startsWith('/api/beta') ? beta : { success: true } });
  });
  const foto = async (n) => process.env.FOTOS && p.screenshot({ path: `${SAIDA}/${nome}-${n}.png` });
  await p.goto(`${ORIGEM}/empire-play/wrapped`, { waitUntil: 'load', timeout: 40000 });
  await p.locator('[data-porta]').first().waitFor({ timeout: 30000 });
  await p.waitForTimeout(700);
  if (tema === 'claro' && !(await p.evaluate(() => document.documentElement.classList.contains('tema-claro')))) falhas.push(`${nome}: não entrou no modo claro`);
  if ((await p.locator('[data-porta]').count()) !== 3) falhas.push(`${nome}: não são três portas`);
  anota('entrada', await medir(p, 'section[aria-label="Resultados do ano"]'));
  await foto('0-entrada');
  await p.locator('[data-porta=lado-b]').scrollIntoViewIfNeeded();
  await foto('0-portas');
  if (width === 390) {
    // Tela alta: a barra de baixo é fixa e cobriria os cartões na medição.
    await p.setViewportSize({ width, height: 2000 });
    await p.waitForTimeout(200);
    anota('entrada', await contrasteNoPixel(p, { raiz: 'section[aria-label="Resultados do ano"]' }));
    await p.setViewportSize({ width, height });
  }

  const LADO = '[data-folha=wrapped-lado]';
  await p.locator('[data-porta=geral]').click();
  await p.locator(LADO).waitFor();
  const vistas = [];
  for (let n = 1; ; n++) {
    await p.waitForTimeout(350);
    vistas.push(...(await p.locator(`${LADO} main button:has(ol) p:first-child, ${LADO} main button:has(ol) .text-sm.font-black`).allTextContents()));
    const onde = (await p.locator(`${LADO} [aria-pressed=true]`).allTextContents()).join(' > ');
    anota(onde, await medir(p, LADO));
    await foto(`${n}-${onde.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-')}`);
    // Uma tela cheia por tema basta para o contraste: as cores vêm dos mesmos tokens.
    if (width === 390 && n % 4 === 1) {
      const alto = await p.locator(LADO).evaluate((e) => e.scrollHeight);
      await p.setViewportSize({ width, height: Math.min(alto + 40, 6000) });
      await p.waitForTimeout(200);
      anota(onde, await contrasteNoPixel(p, { raiz: LADO }));
      await p.setViewportSize({ width, height });
    }
    const seguinte = p.locator('[data-seguinte]');
    if (!(await seguinte.count())) break;
    await seguinte.click();
  }
  const faltam = categorias.filter((c) => !vistas.includes(c.rotulo)).map((c) => c.rotulo);
  if (faltam.length) falhas.push(`${nome}: não apareceram: ${faltam.join(', ')}`);

  // Categoria por dentro: a Próxima anda, e um voltar só sai dela para o lado.
  await p.locator(`${LADO} button[data-scroll-item=geral]`).click();
  await p.locator(`${LADO} main button:has(ol)`).first().click();
  const FOLHA = '[data-folha=wrapped-categoria]';
  await p.locator(`${FOLHA} ol`).waitFor();
  await p.waitForTimeout(300);
  await foto('a-categoria');
  for (let i = 0; i < 7; i++) await p.locator(`${FOLHA} nav button`).last().click();
  const titulo = await p.locator(`${FOLHA} h2`).textContent();
  if (titulo !== 'Música do Spotify no Ano') falhas.push(`${nome}: sete próximas pararam em ${titulo}`);
  await p.locator(`${FOLHA} ol`).waitFor();
  anota(titulo, await medir(p, FOLHA));
  await p.locator(`${FOLHA} nav`).scrollIntoViewIfNeeded();
  await foto('b-proxima');
  await p.goBack();
  await p.locator(FOLHA).waitFor({ state: 'detached' });
  const grupo = await p.locator(`${LADO} [aria-pressed=true]`).last().textContent();
  if (grupo !== 'Plataformas') falhas.push(`${nome}: voltou para o submenu ${grupo}`);
  await p.goBack();
  await p.locator(LADO).waitFor({ state: 'detached' });
  if (!p.url().endsWith('/empire-play/wrapped')) falhas.push(`${nome}: o segundo voltar saiu do Wrapped`);
  await p.close();
}));

await navegador.close();
if (falhas.length) {
  console.error(`${falhas.length} falha(s):\n${falhas.map((f) => `  - ${f}`).join('\n')}`);
  process.exit(1);
}
console.log(`OK: três portas, ${categorias.length} categorias nos submenus e o voltar, nos dois temas.`);
