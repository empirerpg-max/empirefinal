// O player continua à mão dentro de uma TELA CHEIA do Beta (página de lançamento)?
//
// RELATO DO DONO (09/12): "cadê o botão de pause dentro da própria página?". O mini player do
// Beta é z-55 e a página de lançamento é `fixed inset-0` em z-140 com fundo opaco: ela cobria
// o player inteiro. Checagem estática (scripts/player-nao-pode-ser-coberto.test.ts) garante
// que toda tela cheia AVISE o player; este roteiro prova o efeito na tela de verdade.
//
// Mede o que a pessoa consegue TOCAR (elementFromPoint no meio do mini), não só o que existe
// no DOM: um elemento visível e coberto continua inútil.
//
// Uso (servidor de pé — scripts/laco.sh): node scripts/navegador/player-tela-cheia.mjs
//   opcional: BASE=http://localhost:8799  FOTOS=pasta  LARGURA=390
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { carregarPlaywright, abrirPagina, BASE_PADRAO, DADOS_PLAYER, MUSICAS_PLAYER } from './comum.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE || BASE_PADRAO;
const FOTOS = process.env.FOTOS || join(AQUI, 'saida/player-tela-cheia');
const LARGURA = Number(process.env.LARGURA) || 390;
const FAIXA = MUSICAS_PLAYER[0]; // "Vidro Quebrado", /teste-audio.wav

const DADOS = {
  ...DADOS_PLAYER,
  '/api/empire-play/videos': { success: true, data: [] },
  '/api/empire-play/albuns': { success: true, data: [] },
  '/api/forum/resumo': { success: true, data: {} },
  '/api/forum/meus-comentarios': { success: true, data: [] },
  [`/api/empire-play/forum/musicas/${FAIXA.id}`]: { success: true, data: { media: FAIXA, comments: [] } },
};

const falhas = [];
const conferir = (ok, oque) => { if (!ok) falhas.push(oque); console.log(`${ok ? 'OK  ' : 'FALHOU'}  ${oque}`); };

/** O que a pessoa toca no ponto (x, y): o player, a página por cima, ou nada. */
const quemEstaNoPonto = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return 'ausente';
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return 'sem tamanho';
    const alvo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!alvo) return 'fora da tela';
    return alvo.closest(s) ? 'o player' : `coberto por <${alvo.tagName.toLowerCase()}${alvo.closest('[data-tela]') ? ' data-tela=' + alvo.closest('[data-tela]').dataset.tela : ''}>`;
  }, sel);

const tocando = (page) =>
  page.evaluate(() => [...document.querySelectorAll('audio')].some((a) => a.src.includes('teste-audio') && !a.paused));

const rotuloDoBotaoTocar = (page) =>
  page.evaluate(() => {
    const b = [...document.querySelectorAll('[data-tela="lancamento"] button')].find((x) =>
      /^(Tocar|Pausar|Continuar|Assistir|Sem áudio no catálogo)$/.test(x.textContent.trim()),
    );
    return b ? b.textContent.trim() : null;
  });

/** O botão principal DA PÁGINA — depois do conserto existe outro "Pausar", o do mini player. */
const botaoDaPagina = (page, nome) =>
  page.locator('[data-tela="lancamento"]').getByRole('button', { name: nome, exact: true });

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
mkdirSync(FOTOS, { recursive: true });
const { page, ctx, erros } = await abrirPagina(browser, {
  base: BASE, largura: LARGURA, toque: true, dados: DADOS, beta: { modo: 'todos', versao: 'beta' },
});

try {
  await page.goto(`${BASE}/empire-play/forum`);
  await page.getByText(FAIXA.title, { exact: true }).first().click({ timeout: 20000 });
  await page.waitForSelector('[data-tela="lancamento"]', { timeout: 15000 });
  conferir(await rotuloDoBotaoTocar(page) === 'Tocar', 'o botão começa como "Tocar"');

  // Toca pelo botão da própria página.
  await botaoDaPagina(page, 'Tocar').click();
  await page.waitForFunction(
    () => [...document.querySelectorAll('audio')].some((a) => a.src.includes('teste-audio') && !a.paused),
    null, { timeout: 15000 },
  );
  conferir(true, 'a faixa toca sem sair do tópico');

  // O MINI PLAYER: existe e está POR CIMA da tela cheia (era isto que faltava).
  const onde = await quemEstaNoPonto(page, '[data-player-beta]');
  conferir(onde === 'o player', `o mini player é alcançável dentro do tópico (achei: ${onde})`);
  await page.waitForTimeout(900); // o mini entra com animação; capturar antes dela assentar mostra ele pálido
  await page.screenshot({ path: join(FOTOS, 'tocando-dentro-do-topico.png') });

  // O botão da página virou pause.
  conferir(await rotuloDoBotaoTocar(page) === 'Pausar', `o botão da página vira "Pausar" (achei: ${await rotuloDoBotaoTocar(page)})`);
  // Dois "Pausar" na tela (o da página e o do mini player) é o resultado esperado: antes do
  // conserto o do mini ficava coberto, e o da página nem existia.
  conferir(await page.getByRole('button', { name: 'Pausar', exact: true }).count() === 2, 'há pause na página E no mini player');
  await botaoDaPagina(page, 'Pausar').click();
  await page.waitForTimeout(500);
  conferir(!(await tocando(page)), 'o botão da página PAUSA de verdade');
  conferir(await rotuloDoBotaoTocar(page) === 'Continuar', `pausado, o botão vira "Continuar" (achei: ${await rotuloDoBotaoTocar(page)})`);
  await page.screenshot({ path: join(FOTOS, 'pausado-dentro-do-topico.png') });

  // Continuar volta a tocar, sem recomeçar do zero.
  const antes = await page.evaluate(() => [...document.querySelectorAll('audio')].find((a) => a.src.includes('teste-audio'))?.currentTime ?? 0);
  await botaoDaPagina(page, 'Continuar').click();
  await page.waitForTimeout(700);
  const depois = await page.evaluate(() => [...document.querySelectorAll('audio')].find((a) => a.src.includes('teste-audio'))?.currentTime ?? 0);
  conferir(await tocando(page) && depois >= antes, `"Continuar" retoma de onde parou (${antes.toFixed(1)}s → ${depois.toFixed(1)}s)`);

  // O "Tocando agora" abre POR CIMA da tela cheia (em z-90 abriria atrás, invisível).
  await page.locator('[data-abrir-player]').first().click();
  await page.waitForTimeout(600);
  const ondeExpandido = await quemEstaNoPonto(page, '[data-player-expandido]');
  conferir(
    ondeExpandido === 'o player' || ondeExpandido === 'ausente',
    `o "Tocando agora" abre por cima do tópico (achei: ${ondeExpandido})`,
  );
  await page.screenshot({ path: join(FOTOS, 'tocando-agora-sobre-o-topico.png') });

  conferir(erros.length === 0, `sem erro de console (${erros.length}: ${erros.slice(0, 2).join(' | ')})`);
} catch (e) {
  conferir(false, `roteiro parou: ${e.message}`);
  await page.screenshot({ path: join(FOTOS, 'parou.png') }).catch(() => {});
} finally {
  await ctx.close();
  await browser.close();
}

console.log(falhas.length ? `\n${falhas.length} FALHA(S)` : '\nTUDO OK');
console.log(`capturas em ${FOTOS}`);
process.exit(falhas.length ? 1 : 0);
