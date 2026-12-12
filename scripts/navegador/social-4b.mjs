// Social único (fase 4b). Blocos: trilho (Task 2), legenda (3), cartao (4), identidade (5), grade (6), perfil (7),
// comentarios (8), curtidas (9), post (10), recorte (11).
//   node scripts/navegador/social-4b.mjs                 (BASE padrão :8799)
//   BLOCOS=trilho node scripts/navegador/social-4b.mjs   (um bloco só)
//   LARGURAS=320 BLOCOS=cartao node scripts/navegador/social-4b.mjs
import { carregarPlaywright, abrirPagina, irNoApp, BASE_PADRAO } from './comum.mjs';
import { SONDA } from './sonda-ux.mjs';
import { conferirLayoutLargo, LARGURAS_LARGAS } from './layout-largo.mjs';
import { DADOS_SOCIAL_4B, POSTS_4B, PERFIS_4B, LEGENDA_1024, NOME_LONGO } from './dados-social-4b.mjs';

const BASE = BASE_PADRAO;
const BLOCOS = (process.env.BLOCOS || '').split(',').filter(Boolean);
const quer = (b) => !BLOCOS.length || BLOCOS.includes(b);
const LARGURAS = (process.env.LARGURAS || '320,390,1300').split(',').map(Number);
let falhas = 0;
let total = 0;
const confere = (ok, msg, extra) => {
  total++;
  console.log(`${ok ? 'OK   ' : 'FALHA'} ${msg}${ok || extra === undefined ? '' : '  ' + JSON.stringify(extra)}`);
  if (!ok) falhas++;
};

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

/** Abre o `/social` no Beta, como jogador, com os dados da 4b. O wrangler local reinicia sozinho: até 3 tentativas. */
async function abrir(largura, { dados = DADOS_SOCIAL_4B, rota = '/social', ms = 3000, extra = {} } = {}) {
  for (let vez = 1; ; vez++) {
    const r = await abrirPagina(browser, { largura, altura: 820, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta' }, dados, base: BASE, ...extra });
    try {
      await r.page.goto(BASE + '/notificacoes');
      await r.page.waitForTimeout(1200);
      await irNoApp(r.page, rota, ms);
      return r;
    } catch (e) {
      await r.ctx.close();
      if (vez >= 3) throw e;
      await new Promise((ok) => setTimeout(ok, 4000));
    }
  }
}
const visivel = async (loc, ms = 5000) => {
  try {
    await loc.first().waitFor({ state: 'visible', timeout: ms });
    return true;
  } catch {
    return false;
  }
};
/** Caixas de cada trilho, do cartão e da mídia — tudo o que o bloco precisa medir de geometria. */
const medirTrilhos = (page) =>
  page.evaluate(() => {
    const out = [];
    for (const cartao of document.querySelectorAll('[data-post-id]')) {
      const trilho = cartao.querySelector('[data-trilho]');
      const midia = cartao.querySelector('[data-midia]');
      const curtir = cartao.querySelector('[data-acao="curtir"]');
      const cx = (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height, dir: r.right, baixo: r.bottom };
      };
      out.push({
        id: cartao.getAttribute('data-post-id'),
        densidade: cartao.getAttribute('data-densidade'),
        acoes: [...cartao.querySelectorAll('[data-trilho] [data-acao]')].map((b) => b.getAttribute('data-acao')),
        trilho: trilho ? { orientacao: trilho.getAttribute('data-trilho'), ...cx(trilho) } : null,
        cartao: cx(cartao),
        midia: midia ? cx(midia) : null,
        seloReal: !!cartao.querySelector('[data-selo-real]'),
        seloDentroDoCurtir: !!curtir?.querySelector('[data-selo-real]'),
        curtidas: cartao.querySelector('[data-acao="curtir"]')?.innerText.replace(/\s+/g, ' ').trim() ?? null,
        pressCurtir: cartao.querySelector('[data-acao="curtir"]')?.getAttribute('aria-pressed') ?? null,
      });
    }
    return out;
  });

try {
  // ───────────────────────── Task 2: o trilho de ações ─────────────────────────
  if (quer('trilho')) {
    for (const largura of LARGURAS) {
      const dados = {
        ...DADOS_SOCIAL_4B,
        '/api/social/repostar': () => ({ ok: true, repostou: true, reposts: 59 }),
        '/api/social/curtir': () => ({ ok: true, success: true }),
      };
      const { page, ctx, erros } = await abrir(largura, { dados });
      const onde = `trilho ${largura}`;
      confere(await visivel(page.locator('[data-post-id]')), `${onde}: o feed desenhou cartão`);
      const t = await medirTrilhos(page);
      confere(t.length >= 6, `${onde}: cartões no feed`, { n: t.length });

      // 1. três toques, sempre — nem mais (o ⋯ e o compartilhar saíram), nem menos
      const fora = t.filter((c) => c.acoes.length !== 3);
      confere(fora.length === 0, `${onde}: todo trilho tem exatamente 3 toques`, fora.map((c) => ({ id: c.id, acoes: c.acoes })));
      const ordemErrada = t.filter((c) => c.acoes.join(',') !== 'curtir,comentar,repostar');
      confere(ordemErrada.length === 0, `${onde}: a ordem é curtir, comentar, repostar`, ordemErrada.map((c) => ({ id: c.id, acoes: c.acoes })));

      // 2. em pé na densidade alta (encostado na borda direita da mídia), deitado na rente
      const alta = t.filter((c) => c.densidade === 'alta');
      const rente = t.filter((c) => c.densidade === 'rente');
      confere(alta.length >= 4 && rente.length >= 2, `${onde}: as duas densidades aparecem`, { alta: alta.length, rente: rente.length });
      const emPeTorto = alta.filter((c) => !c.trilho || c.trilho.h <= c.trilho.w || c.trilho.dir > c.cartao.dir + 1 || c.trilho.dir < c.cartao.dir - 2);
      confere(emPeTorto.length === 0, `${onde}: na alta o trilho está em pé e encostado na borda direita`, emPeTorto.map((c) => ({ id: c.id, trilho: c.trilho, cartao: c.cartao })));
      const deitadoTorto = rente.filter((c) => !c.trilho || c.trilho.w <= c.trilho.h);
      confere(deitadoTorto.length === 0, `${onde}: na rente o trilho está deitado`, deitadoTorto.map((c) => ({ id: c.id, trilho: c.trilho })));

      // 3. o selo da curtida de jogador: dentro do botão de curtir, e ausente quando é zero
      const b1 = t.find((c) => c.id === 'b1');
      const b5 = t.find((c) => c.id === 'b5');
      confere(!!b1?.seloDentroDoCurtir, `${onde}: o selo da curtida de jogador fica DENTRO do botão de curtir`, b1);
      confere(b5 && !b5.seloReal, `${onde}: post sem curtida de jogador não mostra selo`, b5);
      const selos = t.filter((c) => c.seloReal && !c.seloDentroDoCurtir);
      confere(selos.length === 0, `${onde}: nenhum selo solto fora do botão de curtir`, selos.map((c) => c.id));

      // 4. curtir e repostar mudam de estado na hora
      const curtirB1 = page.locator('[data-post-id="b1"] [data-acao="curtir"]');
      if (await visivel(curtirB1, 2500)) {
        const antesPress = await curtirB1.getAttribute('aria-pressed');
        await curtirB1.click();
        await page.waitForTimeout(600);
        const depoisPress = await curtirB1.getAttribute('aria-pressed');
        confere(antesPress === 'false' && depoisPress === 'true', `${onde}: curtir marca o botão`, { antesPress, depoisPress });
        const numero = (await curtirB1.innerText()).replace(/\s+/g, '');
        confere(/4183|4\.183|4,2mil/.test(numero), `${onde}: o número da curtida sobe 1`, { numero });
      } else {
        confere(false, `${onde}: curtir marca o botão`, 'botão de curtir não existe');
        confere(false, `${onde}: o número da curtida sobe 1`, 'botão de curtir não existe');
      }
      const repostarB1 = page.locator('[data-post-id="b1"] [data-acao="repostar"]');
      if (await visivel(repostarB1, 2500)) {
        await repostarB1.click();
        await page.waitForTimeout(800);
        confere((await repostarB1.getAttribute('aria-pressed')) === 'true', `${onde}: repostar marca o botão`);
      } else {
        confere(false, `${onde}: repostar marca o botão`, 'botão de repostar não existe');
      }

      // 5. toque de 44 px, contraste AA e nada cortado dentro dos cartões
      const sonda = await page.evaluate(SONDA, { raiz: '[data-aba-social="feed"]' });
      confere(sonda.achou, `${onde}: a sonda achou o feed`);
      confere(sonda.alvos.length === 0, `${onde}: todo alvo do feed tem 44 px efetivos`, sonda.alvos);
      confere(sonda.contraste.length === 0, `${onde}: contraste AA no feed`, sonda.contraste);
      confere(sonda.cortes.length === 0, `${onde}: nenhum texto cortado com "…"`, sonda.cortes);
      confere(sonda.lateral === 0, `${onde}: nada rolando de lado`, { lateral: sonda.lateral });
      // As cores base do app são `oklch`, que a sonda não mede (e a auditoria também ignora): aqui isso é AVISO.
      // Onde NÃO pode ser aviso é no texto SOBRE A FOTO — o ponto delicado da fusão. Lá a cor tem de vir dos tokens
      // novos (--texto-sobre-midia e o véu, em hex/rgba), justamente para o contraste ser MEDIDO e não suposto.
      if (sonda.naoMedido.length) console.log(`AVISO ${onde}: ${sonda.naoMedido.length} cor(es) em oklch, fora dos cartões (a auditoria também não mede)`);
      for (const id of ['b1', 'b7']) {
        const alvo = `[data-post-id="${id}"] [data-sobre-midia]`;
        const sm = await page.evaluate(SONDA, { raiz: alvo });
        confere(sm.achou, `${onde}: ${id} tem o bloco de texto sobre a foto (data-sobre-midia)`);
        confere(sm.achou && sm.naoMedido.length === 0, `${onde}: ${id} usa cor MEDÍVEL sobre a foto (tokens da fusão)`, sm.naoMedido);
        confere(sm.achou && sm.contraste.length === 0, `${onde}: ${id} passa AA sobre a foto`, sm.contraste);
      }

      if (LARGURAS_LARGAS.includes(largura)) confere((await conferirLayoutLargo(page, { tela: 'social' })).length === 0, `${onde}: layout largo`);
      confere(erros.length === 0, `${onde}: nenhum erro no console`, erros);
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}

console.log(`\n${falhas ? 'FALHOU' : 'TUDO OK'} — ${total - falhas}/${total}`);
process.exit(falhas ? 1 : 0);
