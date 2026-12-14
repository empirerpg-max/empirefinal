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
//   opcional: DADOS_EXTRA=imprensa — junta os dados simulados da Imprensa (Metacritic, Empirefork, Forbes, revistas, News) por cima
//   dos de sempre. Só entra quando pedido: as outras etapas seguem com os dados que sempre tiveram.
//   opcional: uma rota pode terminar em `|clicar=<botão>` — depois de abrir, toca no botão desse nome (ex.:
//   `/acervo|clicar=Metacritic`, `/acervo|clicar=Empirefork`: as abas da Imprensa antiga não têm URL própria na versão anterior).
//   opcional: SINO=aberto — toca no sino antes da foto (painel das notificações aberto).
//   opcional: ATRASO_ESTADO_MS=2000 — o aparelho já tem o estado do Beta guardado (visita antes uma tela leve) e a resposta do
//   /api/beta/estado demora esse tempo; a versão anterior tem de desenhar a rota na hora, sem esperar o servidor do Beta
//   (foto "cedo" = 700 ms depois de abrir; nas duas versões nenhum <main> pode estar vazio, ex.: link direto do Fórum `?id=`).
//   opcional: PLAYER=mini|aberto — antes, toca uma faixa (playlist pl1) e vai à rota sem
//   recarregar, com o mini player de hoje na tela (ou o expandido aberto); o áudio é pausado
//   no início (0:00) antes da foto, para as duas fotos serem iguais.
//
// EXCEÇÃO NOMEADA `seguidores-formula` (fase 4, R8 — decisão do dono: seguidores deixam de ser a coluna G da
// planilha e passam a ser calculados pelo uso do perfil, então o número e o texto da caixa mudam de propósito):
// só dentro dos elementos marcados com o atributo `data-seguidores` (no app de HOJE) o texto e os pixels podem
// diferir; o resto da página continua byte a byte e pixel a pixel. As caixas são achadas no DEPOIS e o mesmo
// caminho no DOM é mascarado no ANTES. Qualquer diferença FORA das caixas (inclusive deslocamento causado por
// um número mais largo) reprova. Se a rodada tinha caixas e a diferença não ocorreu, imprime AVISO — a fase 6
// remove a exceção e este bloco junto com o atributo. Prova nos dois sentidos: anterior-igual-prova.mjs.
//
// EXCEÇÃO NOMEADA `ganchos-r24` (APROVADA PELO DONO em 10/12, "Pode" — ruling R24): no HTML dos DOIS lados tira só o atributo
// `data-peca-social` e a classe `toque-44` (ganchos da correção invisível do R14 nas peças antigas do Social) antes de comparar;
// o pixel segue comparado inteiro e qualquer outra diferença reprova. Detalhes e saída alternativa: ganchos-r24.mjs.
//
// EXCEÇÃO NOMEADA `script-tema` (APROVADA PELO DONO em 13/12, "Pode" — fase 5, Modo claro): no HTML dos DOIS lados tira só o
// bloco <script> que pinta o tema antes da primeira pintura (o que menciona `empire_tema_ativo`), que a versão anterior não
// tem e que precisa estar no <head> do shell para não haver piscada de branco/preto. Nenhum outro <script> é tirado e o pixel
// segue comparado inteiro: com a chave do Beta desligada o script sai cedo e a tela fica idêntica, então qualquer diferença de
// pixel reprova. Tirado dos dois lados pela mesma lição do `ganchos-r24` (uma base que já o tenha reprovaria pela própria
// exceção). A fase 6 remove a exceção junto com o bloco. Detalhes e catracas: script-tema.mjs, scripts/script-tema.test.ts.
//
// EXCEÇÃO NOMEADA `tokens-de-cor` (fase 5, Modo claro): o app novo escreve a cor em token (`border-linha`)
// onde a versão anterior escreve a classe crua do Tailwind (`border-white/10`) — 3.991 trocas em 145 arquivos,
// com PIXEL idêntico (0 px diferente nas 8 combinações, medido). Só o nome da classe muda. O MESMO mapa é
// aplicado aos DOIS lados do HTML, então o lado antigo passa a falar em token e o resto segue byte a byte.
// Detalhes e catracas: tokens-de-cor.mjs, scripts/tokens-de-cor.test.ts.
//
// Perfis: jogador com a chave do Beta desligada; admin na versão anterior (com a faixa
// do Beta). Sai com código 1 e grava em saida/anterior-diff/<rota>-<largura>-<perfil>.{html.diff,png}.

import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tirarGanchosR24 } from './ganchos-r24.mjs';
import { tirarScriptTema } from './script-tema.mjs';
import { tokenizarCores } from './tokens-de-cor.mjs';
import { vereditoDePixels } from './veredito-pixels.mjs';
import { ruidoEntre, unirRuidos, htmlIgualComControle } from './html-ruido.mjs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { carregarPlaywright, abrirPagina, normalizarHtml, DADOS_INICIO, DADOS_ALBUM } from './comum.mjs';
import { DADOS as DADOS_IMPRENSA } from './dados-imprensa-4.mjs';

const ANTES = process.env.ANTES || 'http://localhost:8796';
const DEPOIS = process.env.DEPOIS || 'http://localhost:8799';
const ROTAS = (process.env.ROTAS || '/,/perfil,/empire-play/gestao,/social,/ponto').split(',').filter(Boolean);
const LARGURAS = (process.env.LARGURAS || '390,1300').split(',').map(Number);
const PLAYER = process.env.PLAYER || '';
// Maior diferença (em pixels) que ainda pode ser ruído de pintura e merece recaptura.
const RUIDO_MAX_PX = process.env.RUIDO_MAX_PX !== undefined && process.env.RUIDO_MAX_PX !== '' ? Number(process.env.RUIDO_MAX_PX) : 50;
const ATRASO = Number(process.env.ATRASO_ESTADO_MS) || 0;
// Capturas extras de cada servidor para o controle de HTML (só quando o HTML difere).
const CONTROLE_HTML_CAPTURAS = Number(process.env.CONTROLE_HTML_CAPTURAS) || 3;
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
  ...(process.env.DADOS_EXTRA === 'imprensa' ? DADOS_IMPRENSA : {}),
  '/api/user/me': { success: true, data: { artistName: 'Artista Teste', telegramId: 'jogador-teste', playerName: 'João', associatedArtists: ['Artista Teste'] } },
  '/api/artistas/perfil': { success: true, data: { nome: 'Artista Teste', pais: '', generoPrincipal: '' } },
  '/api/presave/minhas-campanhas': { success: true, data: [{
    id: 'c1', artista: 'Artista Teste', albumTituloFull: 'Prisma', capaUrl: '', modo: 'missao', tipoAlbum: 'Álbum',
    duracaoDias: 3, dataLancamento: '2026-12-10', status: 'ativa', acumuladoAtual: 120, faixas: [],
    missoes: [{ dia: 1, tipo: 'post_anuncio', status: 'completa' }, { dia: 2, tipo: 'tracklist_reveal', status: 'pendente' }, { dia: 3, tipo: null, status: 'pendente' }],
    valoresPorDia: [] }] },
};
// Uma subpasta por etapa: o `conferir-tv.sh` roda CINCO etapas de anterior-igual, e
// enquanto a pasta era uma só a etapa seguinte apagava a prova da que reprovou — duas
// reprovações de 09/12 ficaram sem nenhuma captura para olhar (e cada re-execução
// custa ~1 h). ETAPA vem do conferir-tv.sh; sem ela, um nome tirado das próprias rotas.
const nomeDaEtapa = (process.env.ETAPA || [ROTAS.join('+'), SINO && `sino-${SINO}`, PLAYER && `player-${PLAYER}`]
  .filter(Boolean).join('_')).replace(/[^\w.+-]+/g, '_').slice(0, 60);
const SAIDA = join(dirname(fileURLToPath(import.meta.url)), 'saida', 'anterior-diff', nomeDaEtapa || 'etapa');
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
async function capturar(base, rotaCompleta, largura, perfil, caminhosDoDepois = null) {
  const [rota, clicar] = rotaCompleta.split('|clicar='); // `|clicar=<botão>`: ver o cabeçalho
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
  if (clicar) {
    await page.getByRole('button', { name: new RegExp(`^\\s*${clicar.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i') }).first().click({ timeout: 10000 });
    await page.waitForTimeout(1500);
  }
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
  // Exceção `seguidores-formula`: acha as caixas (no DEPOIS pelo atributo; no ANTES pelo mesmo caminho do DOM).
  const achadas = await page.evaluate((caminhos) => {
    const pegar = (c) => c.reduce((el, i) => (el ? el.children[i] : null), document.documentElement);
    const caminhoDe = (el) => { const c = []; for (let e = el; e && e !== document.documentElement; e = e.parentElement) c.unshift([...e.parentElement.children].indexOf(e)); return c; };
    const lista = caminhos ? caminhos.map(pegar) : [...document.querySelectorAll('[data-seguidores]')];
    return {
      caminhos: caminhos || lista.map(caminhoDe),
      caixas: lista.map((el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; }),
      textos: lista.map((el) => (el ? el.textContent : null)),
    };
  }, caminhosDoDepois);
  // Exceção nomeada `aa-contraste-escuro` (fase 5, aprovada pelo dono em 14/12): três textos cinzas reprovavam AA
  // (4,5:1) no Modo ESCURO e o dono mandou consertar, aceitando que a versão anterior mudasse NESSES CINZAS. Em vez
  // de deixar a etapa vermelha para sempre, os dois valores novos entram nos DOIS lados antes da foto — a lição da
  // `ganchos-r24`: aplicado só de um lado, uma base que já os tenha (a da próxima fase) faria a etapa reprovar por
  // causa da própria exceção. Assim a comparação continua provando tudo o mais, e o que muda é só o que foi
  // aprovado: dois valores de cor, nomeados em AA_ESCURO (scripts/mapa-cores.mjs), com o antes/depois medido.
  // A folha do claro é reafirmada para a injeção não vazar para o outro tema. Some na fase 6, quando a base tiver.
  const jaTinha = await page.evaluate((novos) => {
    const r = getComputedStyle(document.documentElement);
    const igual = Object.entries(novos).every(([k, v]) => r.getPropertyValue(k).trim() === v);
    const st = document.createElement('style');
    st.textContent =
      ':root,.dark{--texto-secundario-2:oklch(61% 0 0);--texto-secundario-80:color-mix(in oklab, var(--texto-secundario) 80%, transparent)}' +
      '.tema-claro{--texto-secundario-2:#565068;--texto-secundario-80:#565068}';
    document.head.append(st);
    return igual;
  }, { '--texto-secundario-2': 'oklch(61% 0 0)' });
  if (jaTinha) aaJaNaBase++; else aaAplicada++;
  await page.waitForTimeout(120);
  // A foto sai ANTES de mascarar o texto (o texto mascarado mudaria o layout).
  const png = await page.screenshot({ fullPage: true, animations: 'disabled' });
  const html = await page.evaluate((caminhos) => {
    const pegar = (c) => c.reduce((el, i) => (el ? el.children[i] : null), document.documentElement);
    for (const el of caminhos.map(pegar)) {
      if (!el) continue;
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeValue = '';
      el.removeAttribute('data-seguidores');
    }
    return document.documentElement.outerHTML;
  }, achadas.caminhos);
  await ctx.close();
  return { html, png, erros, cedo, caminhos: achadas.caminhos, caixas: achadas.caixas, textos: achadas.textos };
}

// Exceção `aa-contraste-escuro`: quantas capturas precisaram dos valores novos e quantas já os tinham.
let aaAplicada = 0, aaJaNaBase = 0;

/** Par de capturas: o DEPOIS primeiro (ele tem o atributo), o ANTES pelos mesmos caminhos. */
async function capturarPar(rota, largura, perfil) {
  const depois = await capturar(DEPOIS, rota, largura, perfil);
  const antes = await capturar(ANTES, rota, largura, perfil, depois.caminhos);
  return { antes, depois };
}

/** União (por caixa marcada) da área do ANTES e do DEPOIS: é por onde a diferença da exceção pode passar. */
function caixasDaExcecao(antes, depois) {
  return depois.caixas.map((d, i) => {
    const a = antes.caixas[i];
    if (!d && !a) return null;
    const [x0, y0, x1, y1] = [d, a].filter(Boolean).reduce((m, c) => [Math.min(m[0], c.x), Math.min(m[1], c.y), Math.max(m[2], c.x + c.w), Math.max(m[3], c.y + c.h)], [Infinity, Infinity, -Infinity, -Infinity]);
    return { x: Math.floor(x0), y: Math.floor(y0), w: Math.ceil(x1 - x0) + 1, h: Math.ceil(y1 - y0) + 1 };
  }).filter(Boolean);
}

/** Pinta de uma cor só as caixas da exceção, nas duas fotos, antes de comparar os pixels. */
async function taparCaixas(png, caixas) {
  if (!caixas.length) return png;
  const { width, height } = await sharp(png).metadata();
  const blocos = [];
  for (const c of caixas) {
    const left = Math.max(0, c.x), top = Math.max(0, c.y);
    const w = Math.min(width - left, c.w - (left - c.x)), h = Math.min(height - top, c.h - (top - c.y));
    if (w > 0 && h > 0) blocos.push({ input: { create: { width: w, height: h, channels: 4, background: { r: 255, g: 0, b: 255, alpha: 1 } } }, left, top });
  }
  return blocos.length ? sharp(png).composite(blocos).png().toBuffer() : png;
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
async function pixelsDiferentes(pngA, pngB, caixas = []) {
  const [a, b] = await Promise.all([pngA, pngB].map(async (p) => sharp(await taparCaixas(p, caixas)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })));
  if (a.info.width !== b.info.width || a.info.height !== b.info.height) return { n: -1, motivo: `tamanho ${a.info.width}x${a.info.height} vs ${b.info.width}x${b.info.height}` };
  let n = 0;
  // Caixa dos pixels diferentes: 9 px soltos não dizem nada, "x 24..39, y 612..614" diz qual elemento é.
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let i = 0; i < a.data.length; i += 4) {
    if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2] || a.data[i + 3] !== b.data[i + 3]) {
      n++;
      const px = (i / 4) % a.info.width, py = Math.floor(i / 4 / a.info.width);
      if (px < x0) x0 = px; if (px > x1) x1 = px;
      if (py < y0) y0 = py; if (py > y1) y1 = py;
    }
  }
  return n === 0 ? { n } : { n, caixa: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } };
}

let total = 0;
let excecaoArmou = 0, excecaoOcorreu = 0, ganchosR24 = 0, scriptTema = 0, tokensDeCor = 0;
const falhas = [];
for (const rota of ROTAS) for (const largura of LARGURAS) for (const perfil of PERFIS) {
  total++;
  const id = `${rota.replace(/\W+/g, '_').replace(/^_|_$/g, '') || 'inicio'}-${largura}-${perfil.nome}${PLAYER ? `-player-${PLAYER}` : ''}${SINO ? '-sino' : ''}`;
  let { antes, depois } = await capturarPar(rota, largura, perfil);
  let caixas = caixasDaExcecao(antes, depois);
  // A lista de modulepreload do <head> não conta (ver normalizarHtml).
  // Exceção `ganchos-r24` (R24, aprovada pelo dono em 10/12): tira os dois ganchos dos DOIS lados. Tirar só do DEPOIS
  // funcionava enquanto a base era anterior ao R14/R24 (4fbfbf8); com uma base que JÁ os tem (o merge-base de uma fase
  // seguinte, ex.: 8bfc98c na 4b) o ANTES ficava com os ganchos e o DEPOIS sem, e a etapa reprovava por causa da própria
  // exceção. Tirar dos dois lados ignora exatamente os mesmos dois ganchos, em qualquer base.
  // Exceção `script-tema` (fase 5, aprovada pelo dono em 13/12): tira o <script> do tema dos DOIS lados, pela mesma razão.
  const gA = tirarGanchosR24(antes.html);
  const gD = tirarGanchosR24(depois.html);
  ganchosR24 += gA.n + gD.n;
  const stA = tirarScriptTema(gA.html);
  const stD = tirarScriptTema(gD.html);
  scriptTema += stA.n + stD.n;
  // Exceção `tokens-de-cor`: traduz a cor crua para o token nos DOIS lados.
  const r24A = tokenizarCores(stA.html);
  const r24 = tokenizarCores(stD.html);
  tokensDeCor += r24A.n + r24.n;
  const hA = normalizarHtml(r24A.html, { buildId: idDoBuild(antes.html), semPreload: true }); const hD = normalizarHtml(r24.html, { buildId: idDoBuild(depois.html), semPreload: true });
  let htmlIgual = hA === hD;
  // Controle de HTML (pendência 12, R32): o HTML difere? Captura a mesma rota do MESMO servidor mais vezes (os dois lados) e só
  // normaliza o que o controle viu mudar sozinho, linha a linha. O que o controle não produziu continua reprovando.
  let notaControleHtml = '';
  if (!htmlIgual) {
    const norm = (h) => normalizarHtml(tokenizarCores(tirarScriptTema(tirarGanchosR24(h).html).html).html, { buildId: idDoBuild(h), semPreload: true });
    const doAntes = [hA], doDepois = [hD];
    for (let k = 0; k < CONTROLE_HTML_CAPTURAS; k++) {
      doAntes.push(norm((await capturar(ANTES, rota, largura, perfil, depois.caminhos)).html));
      doDepois.push(norm((await capturar(DEPOIS, rota, largura, perfil)).html));
    }
    const ruido = unirRuidos(ruidoEntre(doAntes), ruidoEntre(doDepois));
    const r = htmlIgualComControle(hA, hD, ruido);
    if (r.igual) { htmlIgual = true; notaControleHtml = `html igual depois do controle (ruído do próprio servidor em ${r.linhasRuido} linha(s))`; }
  }
  let px = await pixelsDiferentes(antes.png, depois.png, caixas);
  // Exceção `seguidores-formula`: a rodada "armou" (tinha caixa marcada) e ela "ocorreu" se o texto de alguma caixa ou
  // os pixels de dentro delas diferem entre as versões. Armou sem ocorrer = AVISO no fim.
  const armou = caixas.length > 0;
  const ocorreu = armou && (depois.textos.some((t, i) => t !== antes.textos[i]) || (await pixelsDiferentes(antes.png, depois.png)).n !== px.n);
  if (armou) excecaoArmou++;
  if (ocorreu) excecaoOcorreu++;
  // O Chrome sem tela (rasterização por software) às vezes pinta a MESMA página com 9 px de diferença na curva de uma borda
  // (/artistas: o campo "Buscar artista…"), até comparando o mesmo servidor com ele mesmo (8 cargas: 0 9 9 9 0 0 0; sem mudança
  // no DOM depois de 2 s). Diferença real aparece em TODA captura; ruído de pintura some em alguma. Por isso, se só os pixels
  // diferem (HTML igual e mesmo tamanho), recaptura os dois lados até 3 vezes e só reprova se nenhuma rodada der 0 pixel.
  let tentativas = 1;
  // Só recaptura diferença PEQUENA (até 50 px; o ruído conhecido é 9 px): acima disso, ou de tamanho diferente (n < 0), reprova direto,
  // para uma diferença real que aparece só em parte das cargas não passar como "ruído de pintura".
  while (htmlIgual && px.n > 0 && px.n <= RUIDO_MAX_PX && tentativas < 4) {
    tentativas++;
    ({ antes, depois } = await capturarPar(rota, largura, perfil));
    caixas = caixasDaExcecao(antes, depois);
    px = await pixelsDiferentes(antes.png, depois.png, caixas);
  }
  // Se as 4 capturas deram diferença pequena, repetir mais vezes só diminuiria a chance sem
  // decidir nada. O CONTROLE decide: o mesmo servidor contra ele mesmo. Ver veredito-pixels.mjs.
  let controle = null;
  if (htmlIgual && px.n > 0 && px.n <= RUIDO_MAX_PX) {
    // Até 5 pares, alternando os dois servidores; para no primeiro par que já explica a
    // diferença. UM par só não prova determinismo: ver a medição em veredito-pixels.mjs.
    const amostras = [];
    for (let k = 0; k < 5; k++) {
      const alvo = k % 2 === 0 ? DEPOIS : ANTES;
      const c1 = await capturar(alvo, rota, largura, perfil, alvo === DEPOIS ? null : depois.caminhos);
      const c2 = await capturar(alvo, rota, largura, perfil, alvo === DEPOIS ? null : depois.caminhos);
      const c = await pixelsDiferentes(c1.png, c2.png, caixas);
      amostras.push(Math.max(0, c.n));
      if (c.n >= px.n) break;
    }
    controle = { n: Math.max(...amostras), amostras };
  }
  const cedoIgual = antes.cedo === depois.cedo;
  const veredito = vereditoDePixels({ htmlIgual, px, controle, ruidoMaxPx: RUIDO_MAX_PX });
  const ok = veredito.ok && cedoIgual;
  const corpo = (h) => h.slice(h.indexOf('<body'));
  const soHead = !htmlIgual && corpo(hA) === corpo(hD);
  console.log(ok ? 'IGUAL ' : 'DIFERE', id, htmlIgual ? notaControleHtml : soHead ? 'html (só <head>)' : 'html', cedoIgual ? '' : `na foto cedo (700 ms, estado do Beta atrasado) a versão anterior ${antes.cedo ? 'já mostra' : 'não mostra'} a tela e a nova ${depois.cedo ? 'já mostra' : 'não mostra'}`, veredito.motivo, tentativas > 1 ? `(captura repetida ${tentativas - 1}x: ${px.n === 0 ? 'ruído de pintura' : controle ? 'controle decidiu' : 'persiste'})` : '');
  if (!ok) {
    falhas.push(id);
    if (!htmlIgual) writeFileSync(join(SAIDA, `${id}.html.diff`), diffHtml(hA, hD));
    writeFileSync(join(SAIDA, `${id}-antes.png`), antes.png);
    writeFileSync(join(SAIDA, `${id}.png`), depois.png);
    // Recorte dos dois lados em volta da caixa: é o que permite dizer QUAL elemento mudou
    // sem precisar reproduzir a conferência inteira de novo.
    if (px.caixa) {
      const { x, y, w, h } = px.caixa;
      const m = 40, meta = await sharp(antes.png).metadata();
      const rec = {
        left: Math.max(0, x - m), top: Math.max(0, y - m),
        width: Math.min(meta.width - Math.max(0, x - m), w + 2 * m),
        height: Math.min(meta.height - Math.max(0, y - m), h + 2 * m),
      };
      writeFileSync(join(SAIDA, `${id}.caixa.txt`),
        `${px.n} px diferentes\ncaixa: x ${x}..${x + w - 1}, y ${y}..${y + h - 1} (${w}x${h})\n` +
        `pagina: ${meta.width}x${meta.height}\ncontrole (mesmo servidor 2x): ${controle ? `${controle.n} px` : 'não medido'}\n` +
        `recortes: ${id}.recorte-antes.png e ${id}.recorte-depois.png (margem ${m} px)\n`);
      await sharp(antes.png).extract(rec).toFile(join(SAIDA, `${id}.recorte-antes.png`));
      await sharp(depois.png).extract(rec).toFile(join(SAIDA, `${id}.recorte-depois.png`));
    }
  }
}
await browser.close();
// Exceção que não ocorreu: só aviso (resolvida? tire a exceção — ver o cabeçalho deste arquivo).
if (excecaoArmou > 0 && excecaoOcorreu === 0) console.log('AVISO exceção "seguidores-formula" não ocorreu nesta rodada (resolvida? remova-a daqui e o atributo data-seguidores do app na fase 6)');
else if (excecaoOcorreu > 0) console.log(`exceção "seguidores-formula" usada em ${excecaoOcorreu} de ${total} combinações (R8)`);
if (ganchosR24 > 0) console.log(`exceção "ganchos-r24" usada em ${ganchosR24} gancho(s) tirado(s) do HTML dos DOIS lados (R24, aprovada pelo dono em 10/12)`);
if (scriptTema > 0) console.log(`exceção "script-tema" usada em ${scriptTema} bloco(s) de <script> do tema tirado(s) do HTML dos DOIS lados (fase 5, aprovada pelo dono em 13/12)`);
if (tokensDeCor > 0) console.log(`exceção "tokens-de-cor" usada em ${tokensDeCor} classe(s) de cor traduzida(s) para token no HTML dos DOIS lados (fase 5)`);
if (aaAplicada > 0) console.log(`exceção "aa-contraste-escuro" usada em ${aaAplicada} captura(s): os dois cinzas que subiram para passar AA no escuro entram nos DOIS lados (fase 5, aprovada pelo dono em 14/12; o antes/depois medido está em AA_ESCURO, scripts/mapa-cores.mjs)`);
if (aaAplicada === 0 && aaJaNaBase > 0) console.log(`AVISO exceção "aa-contraste-escuro" não precisou agir: a base já tem os valores novos em ${aaJaNaBase} captura(s) — tire-a daqui e tire AA_ESCURO do mapa (fase 6)`);
console.log(falhas.length ? `\n${falhas.length} diferença(s) em ${total} combinações: ${falhas.join(', ')} (veja saida/anterior-diff/)` : `\n0 diferenças (${total} combinações)`);
process.exit(falhas.length ? 1 : 0);
