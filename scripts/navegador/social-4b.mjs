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

  // ───────────────────────── Task 3: a legenda de quatro linhas ─────────────────────────
  if (quer('legenda')) {
    for (const largura of LARGURAS) {
      const { page, ctx, erros } = await abrir(largura);
      const onde = `legenda ${largura}`;
      confere(await visivel(page.locator('[data-post-id]')), `${onde}: o feed desenhou cartão`);
      await page.waitForTimeout(500);

      // 1. zero reticência em toda a tela: nem no texto, nem em `text-overflow: ellipsis` computado
      const reti = await page.evaluate(() => {
        const tela = document.querySelector('[data-tela="social"]');
        return {
          texto: (tela.innerText.match(/…/g) || []).length,
          css: [...tela.querySelectorAll('*')].filter((e) => getComputedStyle(e).textOverflow === 'ellipsis').map((e) => e.className.toString().slice(0, 60)),
        };
      });
      confere(reti.texto === 0 && reti.css.length === 0, `${onde}: zero reticência na tela`, reti);

      // 2. o "mais" só existe onde o navegador mediu transbordo — e só a legenda de 1024 transborda
      const cartoes = await page.evaluate(() =>
        [...document.querySelectorAll('[data-post-id][data-densidade="alta"]')].map((c) => {
          const leg = c.querySelector('[data-legenda]');
          return {
            id: c.getAttribute('data-post-id'),
            tem: !!leg,
            transborda: leg ? leg.scrollHeight > leg.clientHeight + 1 : false,
            mais: !!c.querySelector('[data-ver-mais]'),
          };
        }),
      );
      const incoerente = cartoes.filter((c) => c.mais !== c.transborda);
      confere(cartoes.length >= 8 && incoerente.length === 0, `${onde}: o "mais" aparece se, e só se, o texto transbordou nesta largura`, incoerente);
      const comMais = cartoes.filter((c) => c.mais).map((c) => c.id);
      confere(comMais.length === 1 && comMais[0] === 'b2', `${onde}: só a legenda de 1024 caracteres mostra o "mais"`, comMais);
      const curtoComMais = cartoes.filter((c) => ['b1', 'b5', 'b9'].includes(c.id) && c.mais);
      confere(curtoComMais.length === 0, `${onde}: legenda curta nunca mostra o "mais"`, curtoComMais);

      // 3. abrir mostra os 1024 caracteres inteiros, fora da foto, sem mover o topo do cartão
      const topo = () => page.evaluate(() => document.querySelector('[data-post-id="b2"]').getBoundingClientRect().top);
      const mais = page.locator('[data-post-id="b2"] [data-ver-mais]');
      await page.locator('[data-post-id="b2"]').scrollIntoViewIfNeeded();
      // o cartão sobe para perto do topo da tela: o botão fica à vista e o clique não rola nada por conta própria
      await page.evaluate(() => { const a = document.getElementById('app-scroll'); a.scrollTop += document.querySelector('[data-post-id="b2"]').getBoundingClientRect().top - 120; });
      await page.waitForTimeout(300);
      if (await visivel(mais, 2500)) {
        confere((await mais.getAttribute('aria-expanded')) === 'false', `${onde}: "mais" começa com aria-expanded=false`);
        const antes = await topo();
        await mais.click();
        await page.waitForTimeout(500);
        const depois = await topo();
        const aberto = await page.evaluate(() => {
          const c = document.querySelector('[data-post-id="b2"]');
          const cheia = c.querySelector('[data-legenda-cheia]');
          const m = c.querySelector('[data-midia]');
          if (!cheia) return null;
          const a = cheia.getBoundingClientRect(), b = m.getBoundingClientRect();
          return {
            texto: cheia.querySelector('p').innerText.replace(/\s+/g, ' ').trim(),
            sobreFoto: !(a.bottom <= b.top + 0.5 || a.top >= b.bottom - 0.5 || a.right <= b.left || a.left >= b.right),
            expandido: c.querySelector('[data-ver-mais]')?.getAttribute('aria-expanded'),
            rotulo: c.querySelector('[data-ver-mais]')?.innerText.trim(),
          };
        });
        confere(!!aberto && aberto.texto === LEGENDA_1024.replace(/\s+/g, ' ').trim(), `${onde}: aberta, a legenda mostra os 1024 caracteres inteiros`, aberto && { n: aberto.texto.length });
        confere(!!aberto && !aberto.sobreFoto, `${onde}: nenhum pedaço da legenda aberta fica sobre a foto`, aberto);
        confere(aberto?.expandido === 'true' && aberto?.rotulo === 'menos', `${onde}: o botão vira "menos" com aria-expanded=true`, aberto);
        confere(Math.abs(depois - antes) <= 2, `${onde}: abrir não move o topo do cartão`, { antes, depois });
        // 4. menos devolve o cartão ao que era
        const menos = page.locator('[data-post-id="b2"] [data-ver-mais]');
        await menos.evaluate((el) => { const a = document.getElementById('app-scroll'); a.scrollTop += el.getBoundingClientRect().top - innerHeight / 2; });
        await page.waitForTimeout(300);
        const antesFechar = await topo();
        await menos.click();
        await page.waitForTimeout(500);
        const fim = await topo();
        const volta = await page.evaluate(() => ({ mais: document.querySelector('[data-post-id="b2"] [data-ver-mais]')?.getAttribute('aria-expanded'), cheia: !!document.querySelector('[data-post-id="b2"] [data-legenda-cheia]') }));
        confere(Math.abs(fim - antesFechar) <= 2, `${onde}: fechar não move o topo do cartão`, { antesFechar, fim });
        confere(volta.mais === 'false' && !volta.cheia, `${onde}: "menos" devolve o cartão ao que era e o "mais" reaparece`, volta);
      } else {
        for (const m of ['começa com aria-expanded=false', 'aberta, a legenda mostra os 1024 caracteres inteiros', 'nenhum pedaço da legenda aberta fica sobre a foto', 'o botão vira "menos"', 'abrir não move o topo do cartão', 'fechar não move o topo do cartão', '"menos" devolve o cartão ao que era']) confere(false, `${onde}: ${m}`, 'o "mais" não existe');
      }

      // 5. nada estoura a própria caixa
      const estouros = await page.evaluate(() =>
        [...document.querySelectorAll('[data-post-id] *')]
          .filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0)
          .map((e) => ({ t: e.innerText.slice(0, 30), sw: e.scrollWidth, cw: e.clientWidth })),
      );
      confere(estouros.length === 0, `${onde}: nenhum texto estoura a própria caixa`, estouros);
      if (LARGURAS_LARGAS.includes(largura)) confere((await conferirLayoutLargo(page, { tela: '[data-tela="social"]' })).length === 0, `${onde}: layout largo`);
      confere(erros.length === 0, `${onde}: nenhum erro no console`, erros);
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}

console.log(`\n${falhas ? 'FALHOU' : 'TUDO OK'} — ${total - falhas}/${total}`);
process.exit(falhas ? 1 : 0);
