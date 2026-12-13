// Modo claro (fase 5). Blocos: pintura, troca, anterior, dois-logins, fora-da-arvore (Task 3); folha, camada (Task 4).
//   node scripts/navegador/tema.mjs                       (BASE padrão :8799)
//   BLOCOS=pintura node scripts/navegador/tema.mjs        (um bloco só)
import { carregarPlaywright, abrirPagina, estadoBeta, BASE_PADRAO, conferirServidorNoDist } from './comum.mjs';

const BASE = BASE_PADRAO;
const BLOCOS = (process.env.BLOCOS || '').split(',').filter(Boolean);
const quer = (b) => !BLOCOS.length || BLOCOS.includes(b);
const LARGURA = Number(process.env.LARGURA) || 390;
let falhas = 0;
let total = 0;
const confere = (ok, msg, extra) => {
  total++;
  console.log(`${ok ? 'OK   ' : 'FALHA'} ${msg}${ok || extra === undefined ? '' : '  ' + JSON.stringify(extra)}`);
  if (!ok) falhas++;
};

const CLARO_BG = 'rgb(246, 245, 252)'; // --background do .tema-claro (#f6f5fc)
const CLARO_BARRA = '#f6f5fc';
const ESCURO_BARRA = '#000000';

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

const motivoServidor = await conferirServidorNoDist(BASE);
if (motivoServidor) {
  console.error(`SERVIDOR FORA DE DIA — ${motivoServidor}`);
  await browser.close();
  process.exit(2);
}

/**
 * Abre o app como `perfil` na `versao`. `claro`: o aparelho já tem a escolha e a chave "ativo" em claro
 * (semeadas uma vez por aba, para um reload não desfazer o que o app gravou). `semJs`: bloqueia o bundle
 * (só o HTML e o script do <head> rodam — prova o que vale ANTES do React).
 */
async function abrir({ perfil = 'jogador', versao = 'beta', modo = 'todos', claro = false, semJs = false, rota = '/notificacoes', largura = LARGURA } = {}) {
  for (let vez = 1; ; vez++) {
    const r = await abrirPagina(browser, { largura, altura: 820, perfil, beta: { modo, versao }, base: BASE });
    if (claro) {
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
    if (semJs) await r.page.route('**/assets/*.js', (rt) => rt.abort());
    try {
      await r.page.goto(BASE + rota);
      await r.page.waitForTimeout(semJs ? 800 : 2500);
      return r;
    } catch (e) {
      await r.ctx.close();
      if (vez >= 3) throw e;
      await new Promise((ok) => setTimeout(ok, 4000));
    }
  }
}

const foto = (page) =>
  page.evaluate(() => ({
    html: [...document.documentElement.classList],
    body: [...document.body.classList],
    fundo: getComputedStyle(document.body).backgroundColor,
    barra: document.querySelector('meta[name="theme-color"]')?.getAttribute('content') ?? null,
    esquema: getComputedStyle(document.documentElement).colorScheme,
    ativo: localStorage.getItem('empire_tema_ativo'),
    escolha: localStorage.getItem('empire_tema'),
  }));
const ehClaro = (f) => f.html.includes('tema-claro') && f.body.includes('tema-claro') && !f.html.includes('dark') && !f.body.includes('dark');
const ehEscuro = (f) => f.html.includes('dark') && f.body.includes('dark') && !f.html.includes('tema-claro') && !f.body.includes('tema-claro');
/** Mexe na escolha de outra aba/janela (o evento `storage` só dispara nas OUTRAS abas; aqui o roteiro faz o papel dela). */
const outraAbaEscolhe = (page, valor) =>
  page.evaluate((v) => {
    localStorage.setItem('empire_tema', v);
    dispatchEvent(new StorageEvent('storage', { key: 'empire_tema', newValue: v, storageArea: localStorage }));
  }, valor);

try {
  // ───────────── a pintura: o <head> decide antes do React (bundle bloqueado) ─────────────
  if (quer('pintura')) {
    const claro = await abrir({ claro: true, semJs: true });
    try {
      const f = await foto(claro.page);
      confere(ehClaro(f), 'pintura: com a chave em claro, <html> E <body> trocam dark por tema-claro sem React', f);
      confere(f.fundo === CLARO_BG, 'pintura: o fundo do <body> já é o claro na primeira foto', f.fundo);
    } finally {
      await claro.ctx.close();
    }
    const escuro = await abrir({ semJs: true });
    try {
      const f = await foto(escuro.page);
      confere(ehEscuro(f), 'pintura: sem a chave (padrão), <html> e <body> ficam como hoje (dark)', f);
      confere(f.fundo !== CLARO_BG, 'pintura: o fundo do escuro não é o claro', f.fundo);
    } finally {
      await escuro.ctx.close();
    }
    const torto = await abrir({ semJs: true, claro: false });
    try {
      await torto.page.evaluate(() => localStorage.setItem('empire_tema_ativo', 'roxo'));
      await torto.page.reload();
      await torto.page.waitForTimeout(600);
      const f = await foto(torto.page);
      confere(ehEscuro(f), 'pintura: chave torta ("roxo") cai em escuro', f);
    } finally {
      await torto.ctx.close();
    }
  }

  // ───────────── a troca ao vivo (outra aba muda a escolha; o hook acompanha) ─────────────
  if (quer('troca')) {
    const { page, ctx, erros } = await abrir();
    try {
      let f = await foto(page);
      confere(ehEscuro(f), 'troca: o Beta abre escuro por padrão', f);
      await outraAbaEscolhe(page, 'claro');
      await page.waitForTimeout(300);
      f = await foto(page);
      confere(ehClaro(f) && f.fundo === CLARO_BG, 'troca: escolher Claro muda o fundo na hora, sem recarregar', f);
      confere(f.ativo === 'claro', 'troca: a chave "ativo" acompanha', f.ativo);
      await outraAbaEscolhe(page, 'escuro');
      await page.waitForTimeout(300);
      f = await foto(page);
      confere(ehEscuro(f) && f.fundo !== CLARO_BG, 'troca: escolher Escuro volta', f);
      confere(f.ativo === null, 'troca: a chave "ativo" some no escuro', f.ativo);
      confere(erros.length === 0, 'troca: nenhum erro de console', erros);
    } finally {
      await ctx.close();
    }
  }

  // ───────────── REVIEW FOCUS 1: voltar para a versão anterior, sem recarregar ─────────────
  if (quer('anterior')) {
    const { page, ctx, erros } = await abrir({ perfil: 'admin', claro: true, rota: '/' });
    try {
      let f = await foto(page);
      confere(ehClaro(f), 'anterior: no Beta, com claro, o app está claro', f);
      await page.evaluate(() => { window.__semRecarregar = 1; }); // some se a página recarregar
      await page.click('header button[aria-label="Beta test: abrir opções"]');
      await page.getByRole('button', { name: /Voltar para a versão anterior/ }).click();
      await page.getByRole('button', { name: 'Voltar agora' }).click();
      await page.waitForTimeout(700);
      f = await foto(page);
      confere(await page.evaluate(() => window.__semRecarregar === 1), 'anterior: trocou SEM recarregar a página');
      confere(!f.html.includes('tema-claro') && !f.body.includes('tema-claro'), 'anterior: nem <html> nem <body> têm tema-claro', f);
      confere(ehEscuro(f) && f.fundo !== CLARO_BG, 'anterior: a tela ficou escura na hora', f);
      confere(f.ativo === null, 'anterior: a chave "ativo" saiu (um reload também abre escuro)', f.ativo);
      confere(f.escolha === 'claro', 'anterior: a ESCOLHA do jogador continua claro (volta ao Beta e ele está lá)', f.escolha);
      confere(f.barra === ESCURO_BARRA && f.esquema !== 'light', 'anterior: barra do celular e esquema de cor voltam ao escuro', { barra: f.barra, esquema: f.esquema });
      confere(erros.length === 0, 'anterior: nenhum erro de console', erros);
      // e a versão anterior de cara: nem o <head> a deixa clara depois do reload
      await page.reload();
      await page.waitForTimeout(1500);
      f = await foto(page);
      confere(ehEscuro(f), 'anterior: depois de recarregar, continua escura', f);
    } finally {
      await ctx.close();
    }
  }

  // ───────────── REVIEW FOCUS 2: dois logins no mesmo aparelho ─────────────
  if (quer('dois-logins')) {
    const { page, ctx, erros } = await abrir({ perfil: 'admin', claro: true });
    try {
      let f = await foto(page);
      confere(ehClaro(f), 'dois-logins: o jogador A (Beta, claro) está claro', f);
      // Entra o jogador B, fora do Beta: o aparelho ainda guarda "ativo = claro" de A.
      await page.evaluate(() => {
        localStorage.setItem('empire_login_user', JSON.stringify({ id: 'jogador-b', usuario: 'bia.b', nome: 'Bia', tipoPerfil: 'Jogador' }));
      });
      page.estado = estadoBeta({ modo: 'desligado', versao: 'anterior' });
      await page.reload();
      await page.waitForTimeout(2500);
      f = await foto(page);
      confere(ehEscuro(f) && f.fundo !== CLARO_BG, 'dois-logins: o jogador B, fora do Beta, vê escuro', f);
      confere(f.ativo === null, 'dois-logins: a chave "ativo" de A não fica para B', f.ativo);
      confere(f.escolha === 'claro', 'dois-logins: a escolha do aparelho não é apagada', f.escolha);
      confere(erros.length === 0, 'dois-logins: nenhum erro de console', erros);
    } finally {
      await ctx.close();
    }
    // Sair (tela de login): é escura, e solta a chave.
    const sair = await abrir({ claro: true });
    try {
      await sair.page.evaluate(() => {
        localStorage.removeItem('empire_login_user');
        localStorage.removeItem('empire_session_token');
      });
      await sair.page.reload();
      await sair.page.waitForTimeout(1500);
      const f = await foto(sair.page);
      confere(ehEscuro(f), 'dois-logins: a tela de login é escura', f);
      confere(f.ativo === null, 'dois-logins: sem login a chave "ativo" sai', f.ativo);
    } finally {
      await sair.ctx.close();
    }
  }

  // ───────────── barra do celular e esquema de cor (fora da árvore React) ─────────────
  if (quer('fora-da-arvore')) {
    const semReact = await abrir({ claro: true, semJs: true });
    try {
      const f = await foto(semReact.page);
      confere(f.barra === CLARO_BARRA, 'fora-da-arvore: <meta theme-color> é a cor clara (script do <head>, sem React)', f.barra);
      confere(f.esquema === 'light', 'fora-da-arvore: color-scheme é "light" (barra de rolagem e campos nativos)', f.esquema);
    } finally {
      await semReact.ctx.close();
    }
    const { page, ctx } = await abrir();
    try {
      let f = await foto(page);
      confere(f.barra === ESCURO_BARRA, 'fora-da-arvore: no escuro a barra é a de sempre (#000000)', f.barra);
      confere(f.esquema !== 'light', 'fora-da-arvore: no escuro o esquema não vira "light"', f.esquema);
      await outraAbaEscolhe(page, 'claro');
      await page.waitForTimeout(300);
      f = await foto(page);
      confere(f.barra === CLARO_BARRA && f.esquema === 'light', 'fora-da-arvore: trocar para Claro ao vivo muda a barra e o esquema', { barra: f.barra, esquema: f.esquema });
      await outraAbaEscolhe(page, 'escuro');
      await page.waitForTimeout(300);
      f = await foto(page);
      confere(f.barra === ESCURO_BARRA && f.esquema !== 'light', 'fora-da-arvore: e volta ao escuro', { barra: f.barra, esquema: f.esquema });
    } finally {
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}

console.log(`\n${falhas ? 'FALHOU' : 'TUDO OK'} — ${total - falhas}/${total}`);
process.exit(falhas ? 1 : 0);
