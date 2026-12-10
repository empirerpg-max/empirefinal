// Peças antigas do Social reaproveitadas (Task 8 da fase 4, R3 + Ruling R14): composer, TikTokViewer e StoriesViewer.
// Nas DUAS versões (VERSAO=anterior e VERSAO=beta; sem VERSAO roda as duas), em 320/390/1300:
//   - TODAS as versões: todo botão da peça com alvo EFETIVO >= 44 px (elementFromPoint, como o tv-beta-auditoria) e, para
//     cada caminho de fechar que existe (X, fundo, voltar, "fim" dos stories), um voltar a mais cai na tela anterior
//     (a peça tem entrada própria no histórico; o voltar fecha só ela e não deixa entrada órfã);
//   - SÓ a versão Beta (R14: correção visível): contraste AA com cor medível (nada em oklch/color-mix), nenhum "…".
//   - SÓ a versão anterior: a peça aberta é IDÊNTICA, pixel a pixel, à da base (ANTES, `BASE_ANTERIOR`, padrão :8798).
// Esc e seta não entram: as peças não têm esses caminhos hoje e a tarefa não muda comportamento.
// Uso: node scripts/navegador/social-pecas-antigas.mjs     (BASE padrão :8799; VERSAO=beta|anterior; LARGURAS=390)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { carregarPlaywright, abrirPagina, irNoApp, BASE_PADRAO } from './comum.mjs';
import { SONDA } from './sonda-ux.mjs';
import { DADOS_SOCIAL } from './dados-social-4.mjs';

const BASE = BASE_PADRAO;
const ANTES = process.env.BASE_ANTERIOR || process.env.ANTES || 'http://localhost:8798';
const VERSOES = process.env.VERSAO ? [process.env.VERSAO] : ['anterior', 'beta'];
const LARGURAS = (process.env.LARGURAS || '320,390,1300').split(',').map(Number);

async function carregarSharp() {
  try { return (await import('sharp')).default; }
  catch { const g = execSync('npm root -g').toString().trim(); return createRequire(join(g, 'noop.js'))('sharp'); }
}
const sharp = await carregarSharp();
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
let falhas = 0;
const confere = (ok, msg, extra) => { console.log(`${ok ? 'OK   ' : 'FALHA'} ${msg}${ok || extra === undefined ? '' : '  ' + JSON.stringify(extra)}`); if (!ok) falhas++; };

// Raízes por classe (valem para o código de antes e de depois): TikTok e Stories são z-130 (o do TikTok tem <video data-post-id>).
const RAIZ = {
  stories: 'div.fixed.z-\\[130\\]:not(:has(video[data-post-id]))',
  tiktok: 'div.fixed.z-\\[130\\]:has(video[data-post-id])',
  composer: 'div.fixed.z-\\[100\\]:has(h2)',
};
const PECAS = ['stories', 'tiktok', 'composer'];

async function abrirTela(versao, largura, base, rota = '/social') {
  // O wrangler local às vezes reinicia sozinho (ver laco.sh): uma 2ª e 3ª tentativa antes de dar por perdido.
  for (let vez = 1; ; vez++) {
    const { page, ctx, erros } = await abrirPagina(browser, { largura, altura: 800, perfil: 'jogador', beta: { modo: 'todos', versao }, dados: DADOS_SOCIAL, base });
    try {
      await page.goto(base + '/notificacoes');
      await page.waitForTimeout(1500);
      page.anterior = await caminho(page); // a tela de onde se veio (o redirecionamento da versão anterior pode mudar a rota)
      await irNoApp(page, rota, 3500);
      return { page, ctx, erros };
    } catch (e) {
      await ctx.close();
      if (vez >= 3) throw e;
      await new Promise((r) => setTimeout(r, 8000));
    }
  }
}
/** Abre a peça (e devolve o seletor da raiz). `variante` escolhe o grupo de Stories ou o passo do composer. */
async function abrirPeca(page, peca, variante, via = 'url') {
  // Caminho Beta: a tela nova (SocialBeta) abre as mesmas peças por outros botões.
  const beta = (await page.locator('main[data-tela="social"]').count()) > 0;
  if (beta) {
    if (peca === 'stories') await page.locator('[data-story-grupo] button', { hasText: variante === 'longo' ? 'Nova' : 'Kai' }).first().click({ timeout: 10000 });
    else if (peca === 'tiktok') await page.locator('button[aria-label="Abrir o vídeo em tela cheia"]').first().click({ timeout: 10000 });
    else {
      if (via === 'fab') await page.locator('[data-social-fab]').click({ timeout: 10000 });
      else await page.evaluate(() => { history.pushState({}, '', '/social?novo=1'); dispatchEvent(new PopStateEvent('popstate', { state: history.state })); });
      await page.waitForSelector(RAIZ.composer, { timeout: 10000 });
      if (variante === 'passo2') { await page.locator(RAIZ.composer).getByRole('button', { name: 'Instagram' }).click(); }
    }
    await page.waitForSelector(RAIZ[peca], { timeout: 10000 });
    await page.waitForTimeout(1200);
    return;
  }
  if (peca === 'stories') {
    const nome = variante === 'longo' ? 'Nova' : 'Kai';
    await page.locator('button.flex-none.w-14', { hasText: nome }).first().click({ timeout: 10000 });
  } else if (peca === 'tiktok') {
    await page.locator('button:has(video)').first().click({ timeout: 10000 });
  } else {
    // via 'fab': o botão ＋ (sem mudar a URL; é o caminho dos testes de voltar). via 'url': ?novo=1 (o atalho do Criar).
    if (via === 'fab') await page.locator('button.fixed.size-14').click({ timeout: 10000 });
    else await page.evaluate(() => { history.pushState({}, '', '/social?novo=1'); dispatchEvent(new PopStateEvent('popstate', { state: history.state })); });
    await page.waitForSelector(RAIZ.composer, { timeout: 10000 });
    if (variante === 'passo2') { await page.locator(RAIZ.composer).getByRole('button', { name: 'Instagram' }).click(); }
  }
  await page.waitForSelector(RAIZ[peca], { timeout: 10000 });
  await page.waitForTimeout(1200);
}
const aberta = (page, peca) => page.locator(RAIZ[peca]).count().then((n) => n > 0);
function caminho(page) { return page.evaluate(() => location.pathname); }

const VARIANTES = { stories: ['kai', 'longo'], tiktok: ['unico'], composer: ['passo1', 'passo2'] };

// ------------------------------------------------------------ 1) alvo, contraste e "…"
for (const versao of VERSOES) for (const largura of LARGURAS) for (const peca of PECAS) for (const variante of VARIANTES[peca]) {
  const id = `${versao} ${largura} ${peca}/${variante}`;
  let { page, ctx, erros } = await abrirTela(versao, largura, BASE);
  try {
    // O wrangler local reinicia sozinho de vez em quando (laco.sh) e a lista de Stories pode não chegar: uma 2ª tentativa.
    try { await abrirPeca(page, peca, variante); }
    catch { await ctx.close(); ({ page, ctx, erros } = await abrirTela(versao, largura, BASE)); await abrirPeca(page, peca, variante); }
    const m = await page.evaluate(SONDA, { raiz: RAIZ[peca], centralizar: true });
    confere(m.achou, `${id}: peça aberta`);
    confere(m.alvos.length === 0, `${id}: todo botão com alvo efetivo >= 44 px`, m.alvos);
    if (versao === 'beta') {
      confere(m.contraste.length === 0, `${id}: contraste AA`, m.contraste);
      confere(m.naoMedido.length === 0, `${id}: toda cor medível (hex/rgb)`, m.naoMedido.slice(0, 4));
      confere(m.cortes.length === 0, `${id}: nenhum texto cortado com "…"`, m.cortes);
    }
    confere(m.lateral <= 0, `${id}: sem rolagem lateral da página`, m.lateral);
    confere(!erros.length, `${id}: sem erro de console`, erros.slice(0, 3));
  } catch (e) { confere(false, `${id}: não abriu`, String(e).slice(0, 160)); }
  await ctx.close();
}

// ------------------------------------------------------------ 2) voltar: um voltar a mais cai na tela anterior
const CAMINHOS_DE_FECHAR = {
  stories: ['x', 'fim', 'voltar'],
  tiktok: ['x', 'voltar'],
  composer: ['x', 'fundo', 'voltar'],
};
async function fechar(page, peca, via) {
  const raiz = page.locator(RAIZ[peca]).first();
  if (via === 'voltar') return page.goBack();
  if (via === 'fundo') return page.mouse.click(5, 5);
  if (via === 'fim') {
    for (let i = 0; i < 6 && (await aberta(page, peca)); i++) await page.locator('button[aria-label="Próximo story"]').click({ timeout: 3000 }).catch(() => {});
    return;
  }
  // X: Stories/TikTok/composer têm o X como botão com o ícone "x" (lucide) ou aria-label Fechar.
  const x = peca === 'tiktok' ? raiz.locator('button[aria-label="Fechar"]').first()
    : peca === 'stories' ? raiz.locator('button:has(svg.lucide-x)').first()
    : raiz.locator('h2 + button').first();
  await x.click({ timeout: 5000 });
}
for (const versao of VERSOES) for (const peca of PECAS) for (const via of CAMINHOS_DE_FECHAR[peca]) {
  const id = `${versao} 390 ${peca} fechar por ${via}`;
  const { page, ctx } = await abrirTela(versao, 390, BASE);
  try {
    const antes = await caminho(page);
    const nEntradas0 = await page.evaluate(() => history.length);
    await abrirPeca(page, peca, VARIANTES[peca][0], 'fab');
    await fechar(page, peca, via);
    await page.waitForTimeout(900);
    confere(!(await aberta(page, peca)), `${id}: a peça fechou`);
    const aindaNoSocial = (await caminho(page)) === '/social';
    confere(aindaNoSocial, `${id}: continua no Social (o voltar não pulou a tela)`, await caminho(page));
    if (aindaNoSocial) {
      await page.goBack(); await page.waitForTimeout(900);
      confere((await caminho(page)) === page.anterior, `${id}: um voltar a mais cai na tela anterior (sem entrada órfã)`, await caminho(page));
    }
  } catch (e) { confere(false, `${id}: erro no roteiro`, String(e).slice(0, 160)); }
  await ctx.close();
}

// ------------------------------------------------------------ 3) versão anterior: peça aberta idêntica à da base
if (VERSOES.includes('anterior') && !process.env.SEM_PIXEL) {
  for (const peca of PECAS) for (const variante of VARIANTES[peca]) {
    for (const largura of [390, 1300]) {
      const id = `anterior ${largura} ${peca}/${variante}`;
      const fotos = [];
      try {
        for (const base of [ANTES, BASE]) {
          const { page, ctx } = await abrirTela('anterior', largura, base);
          await abrirPeca(page, peca, variante);
          fotos.push(await page.screenshot({ animations: 'disabled' }));
          await ctx.close();
        }
        const [a, d] = await Promise.all(fotos.map((f) => sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true })));
        let n = a.info.width !== d.info.width || a.info.height !== d.info.height ? -1 : 0;
        if (n === 0) for (let i = 0; i < a.data.length; i += 4) if (a.data[i] !== d.data[i] || a.data[i + 1] !== d.data[i + 1] || a.data[i + 2] !== d.data[i + 2]) n++;
        confere(n === 0, `${id}: pixel igual à base (${n} px diferentes)`);
      } catch (e) { confere(false, `${id}: não comparou`, String(e).slice(0, 160)); }
    }
  }
}

await browser.close();
console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTUDO OK');
process.exit(falhas ? 1 : 0);
