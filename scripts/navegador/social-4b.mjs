// Social único (fase 4b). Blocos: trilho (Task 2), legenda (3), cartao (4), identidade (5), grade (6), perfil (7),
// comentarios (8), curtidas (9), post (10), recorte (11).
//   node scripts/navegador/social-4b.mjs                 (BASE padrão :8799)
//   BLOCOS=trilho node scripts/navegador/social-4b.mjs   (um bloco só)
//   LARGURAS=320 BLOCOS=cartao node scripts/navegador/social-4b.mjs
import { carregarPlaywright, abrirPagina, irNoApp, BASE_PADRAO, conferirServidorNoDist } from './comum.mjs';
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

// Servidor servindo ESTE `dist` (senão o roteiro reprova por motivo que não é o código):
const motivoServidor = await conferirServidorNoDist(BASE);
if (motivoServidor) {
  console.error(`SERVIDOR FORA DE DIA — ${motivoServidor}`);
  await browser.close();
  process.exit(2);
}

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
// O 404 da foto quebrada de propósito (b7, FOTO_QUEBRADA) é o DADO do roteiro, não erro do app: todo
// outro erro de console continua reprovando. Estreito por caminho, para não virar vista grossa geral.
const semMidiaQuebrada = (erros) => erros.filter((e) => !/imagem-que-nao-existe/.test(e));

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
        // A rota real SEMPRE devolve `likes` (D1 e planilha: `jsonResponse({ ok: true, likes })`),
        // então o dado falso devolve o mesmo: 4182 do b1 + 1.
        '/api/social/curtir': () => ({ ok: true, likes: 4183 }),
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

      if (LARGURAS_LARGAS.includes(largura)) confere((await conferirLayoutLargo(page, { tela: '[data-tela="social"]' })).length === 0, `${onde}: layout largo`);
      confere(semMidiaQuebrada(erros).length === 0, `${onde}: nenhum erro no console`, semMidiaQuebrada(erros));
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
      confere(semMidiaQuebrada(erros).length === 0, `${onde}: nenhum erro no console`, semMidiaQuebrada(erros));
      await ctx.close();
    }
  }

  // ───────────────────────── Task 4: o cartão de duas densidades ─────────────────────────
  if (quer('cartao')) {
    for (const largura of LARGURAS) {
      const dados = { ...DADOS_SOCIAL_4B, '/api/social/seguir': () => ({ ok: true, seguindo: true }) };
      const { page, ctx, erros } = await abrir(largura, { dados });
      const onde = `cartao ${largura}`;
      const cartao = (id) => page.locator(`[data-post-id="${id}"]`);
      const rolarPara = async (id) => {
        await page.evaluate((i) => { const a = document.getElementById('app-scroll'); a.scrollTop += document.querySelector(`[data-post-id="${i}"]`).getBoundingClientRect().top - 110; }, id);
        await page.waitForTimeout(400);
      };
      confere(await visivel(cartao('b1')), `${onde}: o feed desenhou cartão`);

      // 1. duas densidades, mesmo trilho
      const d = await page.evaluate(() => {
        const info = (id) => { const c = document.querySelector(`[data-post-id="${id}"]`); return { dens: c?.getAttribute('data-densidade'), acoes: [...c.querySelectorAll('[data-trilho] [data-acao]')].map((b) => b.getAttribute('data-acao')).join(',') }; };
        return { b1: info('b1'), b3: info('b3') };
      });
      confere(d.b3.dens === 'rente' && d.b1.dens === 'alta', `${onde}: texto do Twitter é rente e foto é alta`, d);
      confere(d.b1.acoes === 'curtir,comentar,repostar' && d.b3.acoes === d.b1.acoes, `${onde}: as duas densidades têm os mesmos 3 toques`, d);

      // 2. no alta, autor e legenda ficam SOBRE a mídia, e a mídia tem altura fixa
      const geo = await page.evaluate(() => {
        const alturas = [], fora = [];
        for (const c of document.querySelectorAll('[data-densidade="alta"]')) {
          const m = c.querySelector('[data-midia]').getBoundingClientRect();
          alturas.push(Math.round(m.height));
          const sm = c.querySelector('[data-sobre-midia]')?.getBoundingClientRect();
          if (!sm || sm.top < m.top - 1 || sm.bottom > m.bottom + 1 || sm.left < m.left - 1 || sm.right > m.right + 1) fora.push(c.getAttribute('data-post-id'));
        }
        return { alturas: [...new Set(alturas)], fora };
      });
      confere(geo.alturas.length === 1 && geo.fora.length === 0, `${onde}: no alta a mídia tem altura fixa e autor+legenda ficam dentro dela`, geo);

      // 3. a rede aparece uma vez por cartão, em símbolo, nunca por extenso
      const redes = await page.evaluate(() =>
        [...document.querySelectorAll('[data-post-id]')].map((c) => ({ id: c.getAttribute('data-post-id'), selos: c.querySelectorAll('[data-selo-rede]').length, palavra: /Instagram|Twitter|TikTok/.test(c.innerText) })),
      );
      confere(redes.every((r) => r.selos === 1 && !r.palavra), `${onde}: a rede aparece uma vez, em símbolo, sem a palavra`, redes.filter((r) => r.selos !== 1 || r.palavra));

      // 4. o ⋯ fica no fim da linha do autor (fora do trilho) e abre o menu; um voltar fecha só o menu
      const maisFora = await page.evaluate(() => [...document.querySelectorAll('[data-post-id]')].filter((c) => !c.querySelector('[data-mais]') || c.querySelector('[data-trilho] [data-mais]')).map((c) => c.getAttribute('data-post-id')));
      confere(maisFora.length === 0, `${onde}: o ⋯ existe em todo cartão e nunca dentro do trilho`, maisFora);
      await rolarPara('b1');
      const url0 = new URL(page.url()).pathname;
      await cartao('b1').locator('[data-mais]').click();
      const menu = page.getByRole('dialog', { name: /Opções do post/ });
      confere(await visivel(menu, 3000), `${onde}: o ⋯ abre o menu do post`);
      const itens = (await page.locator('[role="dialog"] [role="menuitem"], [role="dialog"] button').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
      for (const item of ['Compartilhar', 'Copiar link', 'Ver perfil de @kaimoreau']) confere(itens.some((t) => t.includes(item)), `${onde}: o menu tem "${item}"`, itens);
      await page.goBack();
      await page.waitForTimeout(700);
      confere(!(await menu.isVisible().catch(() => false)) && new URL(page.url()).pathname === url0, `${onde}: um voltar fecha só o menu`, new URL(page.url()).pathname);
      await cartao('b1').locator('[data-mais]').click();
      await page.getByRole('button', { name: /Ver perfil de @kaimoreau/ }).click();
      await page.waitForTimeout(1500);
      confere(/\/social\/perfil\//.test(page.url()), `${onde}: "Ver perfil" muda de tela`, page.url());
      await page.goBack();
      await page.waitForTimeout(1200);
      confere(new URL(page.url()).pathname === url0, `${onde}: voltar do perfil devolve ao feed`, page.url());
      await visivel(cartao('b1'), 4000);

      // 5. Seguir pequeno (R8): 32 px visíveis, 44 px de toque efetivo, texto inteiro, alterna para "Seguindo"
      await rolarPara('b1');
      const seguir = cartao('b1').locator('[data-seguir]');
      if (await visivel(seguir, 3000)) {
        const m = await seguir.evaluate((el) => {
          const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          const acerta = (x, y) => { const h = document.elementFromPoint(x, y); return !!h && (h === el || el.contains(h)); };
          const cantos = [[-21.5, -21.5], [21.5, -21.5], [-21.5, 21.5], [21.5, 21.5]].map(([dx, dy]) => acerta(cx + dx, cy + dy));
          return { alto: Math.round(r.height), centro: acerta(cx, cy), cantos, inteiro: el.scrollWidth <= el.clientWidth + 1 };
        });
        confere(m.alto === 32, `${onde}: Seguir mede 32 px visíveis`, m);
        confere(m.centro && m.cantos.every(Boolean), `${onde}: Seguir tem 44 px de toque efetivo (centro e quatro cantos)`, m);
        confere(m.inteiro, `${onde}: Seguir com o texto inteiro`, m);
        await seguir.click();
        await page.waitForTimeout(700);
        confere((await seguir.innerText()).trim() === 'Seguindo', `${onde}: Seguir alterna para "Seguindo"`);
      } else {
        for (const m of ['mede 32 px visíveis', 'tem 44 px de toque efetivo', 'com o texto inteiro', 'alterna para "Seguindo"']) confere(false, `${onde}: Seguir ${m}`, 'o botão não existe');
      }

      // 6. repostou: no canto de cima, sem dividir coordenada com nada
      await rolarPara('b6');
      const rep = await page.evaluate(() => {
        const c = document.querySelector('[data-post-id="b6"]');
        const l = c.querySelector('[data-repost-linha]');
        if (!l) return null;
        const a = l.getBoundingClientRect(), m = c.querySelector('[data-midia]').getBoundingClientRect();
        const outros = [c.querySelector('[data-trilho]'), c.querySelector('[data-sobre-midia]'), [...c.querySelectorAll('span')].find((e) => /^\d+\/\d+$/.test(e.textContent.trim()))].filter(Boolean);
        const bate = outros.filter((o) => { const b = o.getBoundingClientRect(); return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom); });
        return { noTopo: a.top - m.top < 40, dentro: a.right <= m.right && a.left >= m.left, bate: bate.length, texto: l.innerText.trim() };
      });
      confere(!!rep && rep.noTopo && rep.dentro && rep.bate === 0, `${onde}: "X repostou" no canto de cima, sem sobreposição`, rep);
      confere(!!rep && /Kai Moreau repostou/.test(rep.texto), `${onde}: a linha diz quem repostou`, rep);
      // carrossel: contagem 1/N
      const conta = await page.evaluate(() => [...document.querySelectorAll('[data-post-id="b6"] span')].map((e) => e.textContent.trim()).find((t) => /^\d+\/\d+$/.test(t)));
      confere(conta === '1/7', `${onde}: o carrossel mostra "1/7"`, conta);

      // 7. anexo em chão sólido, fora da mídia, e abre o destino de hoje (Fórum)
      await rolarPara('b3');
      const anexo = await page.evaluate(() => {
        const c = document.querySelector('[data-post-id="b3"]');
        const a = c.querySelector('[data-anexos]');
        return { existe: !!a, naMidia: !!a?.closest('[data-midia]'), texto: a?.innerText.replace(/\s+/g, ' ').trim() };
      });
      confere(anexo.existe && !anexo.naMidia && /Coroa de Papel/.test(anexo.texto || ''), `${onde}: o anexo de música aparece fora da mídia`, anexo);
      await cartao('b3').locator('[data-anexos] button').first().click();
      await page.waitForTimeout(1200);
      confere(/empire-play\/forum/.test(page.url()), `${onde}: o anexo abre o Fórum`, page.url());
      // o Fórum tem o próprio histórico interno (o voltar dele fecha o tópico primeiro): volta ao Social pela rota
      await irNoApp(page, '/social', 2500);
      await visivel(cartao('b3'), 5000);

      // 8. Review Focus 1: post sem nada vira rente com autor, data e trilho
      await rolarPara('b8');
      const vazio = await page.evaluate(() => {
        const c = document.querySelector('[data-post-id="b8"]');
        const tr = c.querySelector('[data-trilho]')?.getBoundingClientRect();
        return { dens: c.getAttribute('data-densidade'), autor: /Íris Sol/.test(c.innerText), quando: /há |agora/.test(c.innerText), acoes: c.querySelectorAll('[data-trilho] [data-acao]').length, trilho: !!tr && tr.width > 0, caixasVazias: [...c.querySelectorAll('p')].filter((p) => !p.textContent.trim()).length, reticencias: (c.innerText.match(/…/g) || []).length };
      });
      confere(vazio.dens === 'rente' && vazio.autor && vazio.quando && vazio.acoes === 3 && vazio.trilho && vazio.caixasVazias === 0 && vazio.reticencias === 0, `${onde}: post sem mídia e sem texto vira rente com autor, data e trilho`, vazio);

      // 9. Review Focus 3: mídia que não carrega — autor e legenda passam AA e o trilho continua tocável
      await rolarPara('b7');
      await page.waitForTimeout(800);
      const sm7 = await page.evaluate(SONDA, { raiz: '[data-post-id="b7"] [data-sobre-midia]' });
      confere(sm7.achou && sm7.naoMedido.length === 0 && sm7.contraste.length === 0, `${onde}: com a foto quebrada, autor e legenda passam AA`, { c: sm7.contraste, n: sm7.naoMedido });
      const toque7 = await page.evaluate(() => [...document.querySelectorAll('[data-post-id="b7"] [data-trilho] [data-acao]')].map((b) => { const r = b.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!h && b.contains(h) && r.height >= 44; }));
      confere(toque7.length === 3 && toque7.every(Boolean), `${onde}: com a foto quebrada, o trilho continua tocável`, toque7);

      // 10. Review Focus 4: nome muito longo — quebra, não corta; o ⋯ fica dentro do cartão
      await rolarPara('b9');
      const longo = await page.evaluate(() => {
        const c = document.querySelector('[data-post-id="b9"]');
        const cr = c.getBoundingClientRect();
        const estouro = [...c.querySelectorAll('*')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && (e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > cr.right + 1)).map((e) => e.innerText.slice(0, 25));
        const mr = c.querySelector('[data-mais]').getBoundingClientRect();
        const h = document.elementFromPoint(mr.left + mr.width / 2, mr.top + mr.height / 2);
        return { estouro, maisDentro: mr.left >= cr.left && mr.right <= cr.right && mr.top >= cr.top && mr.bottom <= cr.bottom, maisTocavel: !!h && !!h.closest('[data-mais]') };
      });
      confere(longo.estouro.length === 0 && longo.maisDentro && longo.maisTocavel, `${onde}: nome longo quebra sem cortar e o ⋯ fica dentro do cartão e tocável`, longo);

      // 11. vídeo: o play abre em tela cheia e um voltar fecha só o player
      await rolarPara('b4');
      const play = cartao('b4').getByRole('button', { name: 'Abrir o vídeo em tela cheia' });
      if (await visivel(play, 3000)) {
        await play.click();
        const player = page.locator('[data-peca-social="tiktok"]');
        confere(await visivel(player, 4000), `${onde}: o play abre o vídeo em tela cheia`);
        await page.goBack();
        await page.waitForTimeout(900);
        confere(!(await player.isVisible().catch(() => false)) && new URL(page.url()).pathname === url0, `${onde}: um voltar fecha só o player`, page.url());
      } else {
        confere(false, `${onde}: o play abre o vídeo em tela cheia`, 'sem botão de play');
        confere(false, `${onde}: um voltar fecha só o player`, 'sem botão de play');
      }

      // 12. tocar no corpo abre os comentários
      await rolarPara('b3');
      await cartao('b3').getByText('Coroa de Papel sai sexta').click();
      await page.waitForTimeout(900);
      confere(await visivel(page.locator('[data-peca-social="comentarios"], [role="dialog"]'), 3000), `${onde}: tocar no corpo abre os comentários`);
      await page.goBack();
      await page.waitForTimeout(700);

      // 13. o cartão inteiro: toque 44 px, AA e nada rolando de lado
      const sonda = await page.evaluate(SONDA, { raiz: '[data-aba-social="feed"]', centralizar: true });
      confere(sonda.alvos.length === 0 && sonda.contraste.length === 0 && sonda.cortes.length === 0 && sonda.lateral === 0, `${onde}: feed com toque de 44 px, AA e sem corte`, { alvos: sonda.alvos, contraste: sonda.contraste, cortes: sonda.cortes, lateral: sonda.lateral });
      if (LARGURAS_LARGAS.includes(largura)) confere((await conferirLayoutLargo(page, { tela: '[data-tela="social"]' })).length === 0, `${onde}: layout largo`);
      const e = semMidiaQuebrada(erros);
      confere(e.length === 0, `${onde}: nenhum erro no console`, e);
      await ctx.close();
    }

    // carregando honesto: a forma do cartão novo, nunca miolo branco
    {
      // só os posts demoram 3 s (a casca e os perfis chegam logo): o que aparece é o esqueleto DO FEED
      const { page, ctx } = await abrirPagina(browser, { largura: 390, altura: 820, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta' }, dados: DADOS_SOCIAL_4B, base: BASE });
      await page.route('**/api/social/posts*', async (r) => { await new Promise((ok) => setTimeout(ok, 3000)); await r.fallback(); });
      await page.goto(BASE + '/notificacoes');
      await page.waitForTimeout(1200);
      await irNoApp(page, '/social', 1200);
      const forma = await page.evaluate(() => {
        // a fileira de Stories também tem o seu `carregando`: vale o que tiver blocos altos (o do feed)
        const todos = [...document.querySelectorAll('[data-aba-social="feed"] [data-estado="carregando"]')].map((c) => {
          const b = c.firstElementChild;
          return b ? { alto: Math.round(b.getBoundingClientRect().height), raio: parseFloat(getComputedStyle(b).borderTopLeftRadius), n: c.children.length } : null;
        });
        return todos.filter(Boolean).sort((x, y) => y.alto - x.alto)[0] ?? null;
      });
      confere(!!forma && forma.alto >= 380 && forma.raio >= 20 && forma.n >= 2, 'cartao: carregando tem a forma do cartão novo (bloco alto, cantos arredondados)', forma);
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}

console.log(`\n${falhas ? 'FALHOU' : 'TUDO OK'} — ${total - falhas}/${total}`);
process.exit(falhas ? 1 : 0);
