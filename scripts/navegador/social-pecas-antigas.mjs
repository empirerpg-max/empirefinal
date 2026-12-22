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
import { carregarPlaywright, abrirPagina, irNoApp, BASE_PADRAO, PNG } from './comum.mjs';
import { SONDA } from './sonda-ux.mjs';
import { compararToque } from './comparar-toque.mjs';
import { MAPA, RENOMES } from '../mapa-cores.mjs';
import { DADOS_SOCIAL, POSTS_SOCIAL, postsSimulados, AGORA } from './dados-social-4.mjs';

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

async function abrirTela(versao, largura, base, rota = '/social', dados = DADOS_SOCIAL) {
  // O wrangler local às vezes reinicia sozinho (ver laco.sh): uma 2ª e 3ª tentativa antes de dar por perdido.
  for (let vez = 1; ; vez++) {
    const { page, ctx, erros } = await abrirPagina(browser, { largura, altura: 800, perfil: 'jogador', beta: { modo: 'todos', versao }, dados, base });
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
      if (via === 'fab') await page.locator('[data-publicar]').click({ timeout: 10000 });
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
for (const versao of VERSOES) for (const largura of LARGURAS) for (const peca of PECAS) for (const variante of process.env.SO_ESTADO ? [] : VARIANTES[peca]) {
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
for (const versao of VERSOES) for (const peca of PECAS) for (const via of process.env.SO_ESTADO ? [] : CAMINHOS_DE_FECHAR[peca]) {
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
// R24/revisão do grupo 3: 320, 390 e 1300, e não só a peça recém-aberta: composer com a escolha de música aberta, no modo Story e
// editando um post com mídia; TikTok mudo e com os comentários abertos; Stories com o cartão de música. Em cada estado, além do
// pixel, o TESTE DE TOQUE: o elemento que está por cima no centro (e perto dos cantos) de cada botão/link/campo tem de ser o mesmo
// na base e no app de agora — é o que pega um botão estático que virou `relative` (toque-44) e passou a pintar/receber toque por
// cima de um irmão posicionado que antes o cobria.
const FOTO_POST = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500"><rect width="400" height="500" fill="#335"/><circle cx="200" cy="200" r="90" fill="#9ab"/></svg>');
const POSTS_PIXEL = [
  ...POSTS_SOCIAL,
  { id: 'st-musica', tipo: 'Instagram', subtipo: 'Story', autor: 'Mia Luz', handle: 'mialuz', texto: 'Ouvindo agora', media_url: '', data: new Date(AGORA - 30 * 60_000).toISOString(), telegram_id: 'outro', analytics: { likes: 0, comments: 0, shares: 0, likedBy: [] }, material: { tipo: 'musica', titulo: 'Vidro Quebrado', artista: 'Mia Luz', capaUrl: '' } },
  { id: 'meu-1', tipo: 'Instagram', subtipo: 'Feed', autor: 'Artista Teste', handle: 'artista.teste', texto: 'Meu post com foto', media_url: FOTO_POST, media_tipo: 'image', data: new Date(AGORA - 15 * 60_000).toISOString(), telegram_id: 'jogador-teste', analytics: { likes: 1, comments: 0, shares: 0, likedBy: [] } },
];
const DADOS_PIXEL = { ...DADOS_SOCIAL, '/api/social/posts': (req) => postsSimulados(req, POSTS_PIXEL) };
const ESTADOS_PIXEL = [
  ['stories', 'kai'], ['stories', 'longo'], ['stories', 'musica'],
  ['tiktok', 'unico'], ['tiktok', 'mudo'], ['tiktok', 'comentarios'],
  ['composer', 'passo1'], ['composer', 'passo2'], ['composer', 'material'], ['composer', 'story'], ['composer', 'edicao'],
  // `recorte`: a moldura de recortar a foto (ImageCropModal). Entrou na fase 4b, que deu ao Beta a escolha de
  // proporção (Quadrado, Retrato, Alto) DENTRO desse arquivo compartilhado — então a versão anterior tem de
  // continuar igual ao pixel aqui, e não só sem a fileira de chips.
  ['composer', 'recorte'],
];
/** Leva a peça ao estado `variante` (a tela é a da versão anterior). */
async function abrirEstadoPixel(page, peca, variante) {
  if (peca === 'stories' && variante === 'musica') {
    await page.locator('button.flex-none.w-14', { hasText: 'Mia' }).first().click({ timeout: 10000 });
    await page.waitForSelector(RAIZ.stories, { timeout: 10000 });
  } else if (peca === 'tiktok' && (variante === 'mudo' || variante === 'comentarios')) {
    await abrirPeca(page, 'tiktok', 'unico');
    const raiz = page.locator(RAIZ.tiktok).first();
    if (process.env.DEPURA_BOTOES) console.log('BOTOESTT', JSON.stringify(await raiz.locator('button').evaluateAll((b) => b.map((x) => (x.getAttribute('aria-label') || x.textContent || '').slice(0, 30)))), await raiz.count(), await page.locator('div.fixed.z-\\[130\\]').count());
    if (variante === 'mudo') await raiz.locator('button').nth(1).click({ timeout: 5000 });
    else await raiz.locator('button').nth(3).click({ timeout: 5000 });
    await page.waitForTimeout(900);
    return;
  } else if (peca === 'composer' && variante === 'edicao') {
    await page.locator('button', { hasText: 'Editar' }).first().click({ timeout: 10000 });
    await page.waitForSelector(RAIZ.composer, { timeout: 10000 });
  } else if (peca === 'composer' && variante === 'recorte') {
    await abrirPeca(page, 'composer', 'passo2', 'fab');
    await page.locator(`${RAIZ.composer} input[type=file]`).first().setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG });
    await page.waitForTimeout(1500);
    return;
  } else if (peca === 'composer' && (variante === 'material' || variante === 'story')) {
    await abrirPeca(page, 'composer', 'passo2', 'fab');
    const raiz = page.locator(RAIZ.composer).first();
    if (process.env.DEPURA_BOTOES) console.log('BOTOES', JSON.stringify(await raiz.locator('button').allInnerTexts()));
    if (variante === 'story') await raiz.getByRole('button', { name: /^Story$/ }).first().click({ timeout: 5000 });
    else await raiz.getByRole('button', { name: /Escolher música/ }).first().click({ timeout: 5000 });
    await page.waitForTimeout(900);
    return;
  } else {
    await abrirPeca(page, peca, variante, 'fab');
    return;
  }
  await page.waitForTimeout(1200);
}
/**
 * TESTE DE TOQUE (risco de empilhamento do `toque-44`: botão que era estático e virou `relative` pode passar a ficar por
 * cima de um irmão posicionado). Para cada controle visível, o que está por cima no centro e perto dos 4 cantos:
 *  - 'EU'  = o próprio controle (ou algo dentro dele); 'CTL:<chave>' = outro botão/link; senão a chave do elemento.
 * Chave estável (tag + classes ordenadas sem o gancho + texto + posição entre irmãos), não índice nem aria-label.
 * Regra de comparação (feita fora): é PROBLEMA se (a) o controle tinha o toque e perdeu (base EU, agora outro) ou
 * (b) o toque passou a cair em algo que não é controle e não era o mesmo da base. É ESPERADO (conta como "alvo
 * ampliado", R14) quando um ponto que caía fora passa a cair no próprio controle ou em outro botão com alvo de 44 px.
 */
const TOQUE = ({ MAPA, RENOMES }) => {
  // A chave do elemento é o NOME das classes, e a fase 5 trocou cor crua por token em 145 arquivos
  // (`bg-black/85` -> `bg-veu-85`). Sem traduzir, a base e o app novo viram "elementos diferentes" e esta etapa
  // acusa toque perdido com o pixel IDÊNTICO — foi o que aconteceu em 14/12, 45 falsas falhas. Mesmo mapa e mesma
  // ordem da exceção `tokens-de-cor` (MAPA: cru -> token; RENOMES: token da fase 5 -> a classe que ele substituiu).
  const traduzir = (palavra) => {
    const corte = palavra.lastIndexOf(':');
    const prefixo = palavra.slice(0, corte + 1);
    let nucleo = palavra.slice(corte + 1);
    const bang = nucleo.startsWith('!') ? '!' : '';
    if (bang) nucleo = nucleo.slice(1);
    let novo = Object.hasOwn(MAPA, nucleo) ? MAPA[nucleo] : nucleo;
    if (Object.hasOwn(RENOMES, novo)) novo = RENOMES[novo];
    return prefixo + bang + novo;
  };
  const chave = (e) => { if (!e) return '-'; const c = String(e.getAttribute && e.getAttribute('class') || '').split(/\s+/).filter((t) => t && t !== 'toque-44').map(traduzir).sort().join(' '); let k = 0, p = e; while ((p = p.previousElementSibling)) k++; return `${e.tagName}.${c.slice(0, 80)}|${(e.textContent || '').slice(0, 24)}|${k}`; };
  const ehCtl = (e) => !!e && !!e.closest && !!e.closest('button, a, input, textarea, select, [role="button"]');
  const saida = [];
  for (const el of document.querySelectorAll('button, a, input, textarea, select, [role="button"]')) {
    const b = el.getBoundingClientRect();
    if (b.width < 2 || b.height < 2 || b.bottom < 0 || b.top > innerHeight || b.right < 0 || b.left > innerWidth) continue;
    const pontos = [[0.5, 0.5], [0.15, 0.2], [0.85, 0.2], [0.15, 0.8], [0.85, 0.8]];
    saida.push([chave(el), pontos.map(([fx, fy]) => {
      const x = b.left + b.width * fx, y = b.top + b.height * fy;
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return 'FORA';
      const h = document.elementFromPoint(x, y);
      if (h && el.contains(h)) return 'EU';
      return ehCtl(h) ? 'CTL:' + chave(h.closest('button, a, input, textarea, select, [role="button"]')) : chave(h);
    })]);
  }
  return saida;
};
if (VERSOES.includes('anterior') && !process.env.SEM_PIXEL) {
  for (const [peca, variante] of ESTADOS_PIXEL.filter(([p, v]) => !process.env.SO_ESTADO || process.env.SO_ESTADO === p + '/' + v)) {
    for (const largura of [320, 390, 1300]) {
      const id = `anterior ${largura} ${peca}/${variante}`;
      let fotos, toques, a, d, n;
      try {
        // O desenhista do Chromium tem ruído próprio: a MESMA versão contra ela mesma já deu 15 px de 1 a 4 níveis nos cantos
        // arredondados em 2 de 6 rodadas (visto com BASE=:8798 nos dois lados). Diferença real é determinística, então só
        // vale falha se as 3 capturas seguidas diferirem.
        for (let tentativa = 1; tentativa <= 3; tentativa++) {
          fotos = []; toques = [];
          for (const base of [ANTES, BASE]) {
            const { page, ctx } = await abrirTela('anterior', largura, base, '/social', DADOS_PIXEL);
            await abrirEstadoPixel(page, peca, variante);
            await page.mouse.move(2, 2); // tira o ponteiro de cima dos botões: o :hover aparece quando o ponteiro cai na área ampliada (toque-44), o que é esperado e não é o que se compara aqui
            await page.waitForTimeout(Number(process.env.ASSENTAR_MS || 1000)); // deixa a animação de abertura assentar nas duas versões
            fotos.push(await page.screenshot({ animations: 'disabled' }));
            toques.push(await page.evaluate(TOQUE, { MAPA, RENOMES }));
            await ctx.close();
          }
          [a, d] = await Promise.all(fotos.map((f) => sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true })));
          n = a.info.width !== d.info.width || a.info.height !== d.info.height ? -1 : 0;
          if (n === 0) for (let i = 0; i < a.data.length; i += 4) if (a.data[i] !== d.data[i] || a.data[i + 1] !== d.data[i + 1] || a.data[i + 2] !== d.data[i + 2]) n++;
          if (n === 0) break;
        }
        let onde;
        if (n > 0 && n !== -1) { let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; const w = a.info.width; for (let i = 0; i < a.data.length; i += 4) if (a.data[i] !== d.data[i] || a.data[i + 1] !== d.data[i + 1] || a.data[i + 2] !== d.data[i + 2]) { const px = (i / 4) % w, py = Math.floor(i / 4 / w); x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); } onde = { x0, y0, x1, y1 }; if (process.env.SALVAR_DIF) { await sharp(fotos[0]).toFile(process.env.SALVAR_DIF + '-base.png'); await sharp(fotos[1]).toFile(process.env.SALVAR_DIF + '-agora.png'); } }
        confere(n === 0, `${id}: pixel igual à base (${n} px diferentes)`, onde);
        const { problemas, ampliados } = compararToque(toques[0], toques[1]);
        if (process.env.DEPURA_TOQUE) console.log('TOQUE', id, 'ampliados', ampliados, 'problemas', JSON.stringify(problemas));
        confere(problemas.length === 0 && toques[0].length > 0, `${id}: nenhum controle perdeu o toque nem foi coberto por irmão (${toques[0].length} controles; ${ampliados} pontos só ganharam alvo)`, problemas.slice(0, 5));
      } catch (e) { confere(false, `${id}: não comparou`, String(e).slice(0, 160)); }
    }
  }
}

await browser.close();
console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTUDO OK');
process.exit(falhas ? 1 : 0);
