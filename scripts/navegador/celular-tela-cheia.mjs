// Celular (390 px): página do lançamento (música, álbum, vídeo) e editor cobrem a viewport inteira, com e sem música tocando
// no mini player (conferirTelaCelular). Com FOTOS=pasta salva as capturas para comparar pixel a pixel entre builds
// (BASE=outro-endereço). Uso: node scripts/navegador/celular-tela-cheia.mjs   (BASE padrão :8799; FOTOS=pasta; DSF=2)
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { carregarPlaywright, abrirPagina, BASE_PADRAO } from './comum.mjs';
import { DADOS_MEDIR } from './medir-pedidos.mjs';
import { dadosDaTela } from './dados-editor-2-3.mjs';
import { conferirTelaCelular } from './layout-largo.mjs';

const BASE = BASE_PADRAO;
const FOTOS = process.env.FOTOS || '';
if (FOTOS) mkdirSync(FOTOS, { recursive: true });
const falhas = [];
const falhou = (m) => { falhas.push(m); console.log(`FALHA ${m}`); };
const ABAS = { musica: 'musicas', video: 'videos', album: 'albuns' };
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

async function abrir(tipo) {
  const r = await abrirPagina(browser, { dsf: Number(process.env.DSF) || 1, largura: 390, altura: 844, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta' }, dados: { ...DADOS_MEDIR, ...dadosDaTela([], {}) }, base: BASE, agora: null });
  await r.page.goto(BASE + '/notificacoes'); await r.page.waitForTimeout(1200);
  await r.page.goto(BASE + `/empire-play/forum?tab=${ABAS[tipo]}&id=abc`);
  await r.page.waitForLoadState('networkidle').catch(() => {});
  await r.page.waitForTimeout(1200);
  return r;
}
const foto = async (page, nome) => { if (FOTOS) await page.screenshot({ path: join(FOTOS, `${nome}.png`) }); };

try {
  for (const tipo of ['musica', 'album', 'video']) {
    for (const player of [false, true]) {
      if (player && tipo === 'video') continue; // o vídeo não abre o mini player
      const r = await abrir(tipo);
      const { page } = r;
      if (player) { await page.getByRole('button', { name: 'Tocar', exact: true }).click(); await page.waitForTimeout(2500); }
      const nome = `${tipo}-${player ? 'com' : 'sem'}-player-390`;
      (await conferirTelaCelular(page, { tela: '[data-tela="lancamento"]' })).forEach((p) => falhou(`${nome}: ${p}`));
      if (player && (await page.locator('[data-player-beta]').count()) === 0) falhou(`${nome}: o mini player não apareceu (teste sem efeito)`);
      await foto(page, nome);
      // Editor por cima (⋯ › Editar lançamento; o jogador de teste é dono do álbum; o editor acha o item pelo tópico abc)
      if (tipo === 'album') {
        await page.getByRole('button', { name: 'Mais opções' }).click(); await page.waitForTimeout(700);
        await page.getByRole('dialog').getByRole('button', { name: 'Editar lançamento' }).click(); await page.waitForTimeout(1500);
        const n2 = `editor-${tipo}-${player ? 'com' : 'sem'}-player-390`;
        if ((await page.locator('[data-tela="editor-lancamento"]').count()) === 0) falhou(`${n2}: o editor não abriu`);
        else {
          (await conferirTelaCelular(page, { tela: '[data-tela="editor-lancamento"]' })).forEach((p) => falhou(`${n2}: ${p}`));
          await foto(page, n2);
        }
      }
      await r.ctx.close();
    }
  }
} finally { await browser.close(); }
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nCelular: telas cobrem a viewport inteira');
process.exit(falhas.length ? 1 : 0);
