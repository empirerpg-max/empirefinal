// Capturas escuro x claro, lado a lado, para o dono olhar (fase 5, Modo claro).
//   node scripts/navegador/capturas-tema.mjs
// Grava em scripts/navegador/saida/capturas-tema/<rota>-<tema>.png
import { carregarPlaywright, abrirPagina, BASE_PADRAO, conferirServidorNoDist } from './comum.mjs';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = BASE_PADRAO;
const AQUI = dirname(fileURLToPath(import.meta.url));
const SAIDA = join(AQUI, 'saida', 'capturas-tema');
const LARGURA = Number(process.env.LARGURA) || 390;

const TELAS = (process.env.TELAS || 'inicio:/,social:/social,tv:/tv,catalogo:/catalogo,play:/empire-play,notificacoes:/notificacoes')
  .split(',').filter(Boolean).map((t) => { const [nome, ...r] = t.split(':'); return { nome, rota: r.join(':') }; });

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
const motivo = await conferirServidorNoDist(BASE);
if (motivo) { console.error(`SERVIDOR FORA DE DIA — ${motivo}`); await browser.close(); process.exit(2); }

mkdirSync(SAIDA, { recursive: true });

for (const { nome, rota } of TELAS) {
  for (const tema of ['escuro', 'claro']) {
    const r = await abrirPagina(browser, { largura: LARGURA, altura: 844, perfil: 'admin', beta: { modo: 'todos', versao: 'beta' }, base: BASE });
    if (tema === 'claro') {
      await r.ctx.addInitScript(() => {
        try {
          if (!sessionStorage.getItem('__tema_semeado')) {
            sessionStorage.setItem('__tema_semeado', '1');
            localStorage.setItem('empire_tema', 'claro');
            localStorage.setItem('empire_tema_ativo', 'claro');
          }
        } catch {}
      });
    }
    try {
      await r.page.goto(BASE + rota, { waitUntil: 'domcontentloaded' });
      await r.page.waitForTimeout(3500);
      const arq = join(SAIDA, `${nome}-${tema}.png`);
      await r.page.screenshot({ path: arq });
      console.log('gravado', arq);
    } catch (e) {
      console.error('FALHOU', nome, tema, e.message);
    } finally {
      await r.ctx.close();
    }
  }
}
await browser.close();
