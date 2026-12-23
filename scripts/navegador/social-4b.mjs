// Social único (fase 4b). Blocos: trilho (Task 2), legenda (3), cartao (4), identidade (5), grade (6), perfil (7),
// comentarios (8), curtidas (9), post (10), recorte (11).
//   node scripts/navegador/social-4b.mjs                 (BASE padrão :8799)
//   BLOCOS=trilho node scripts/navegador/social-4b.mjs   (um bloco só)
//   LARGURAS=320 BLOCOS=cartao node scripts/navegador/social-4b.mjs
import { carregarPlaywright, abrirPagina, irNoApp, BASE_PADRAO, PNG, conferirServidorNoDist } from './comum.mjs';
import { SONDA } from './sonda-ux.mjs';
import { conferirLayoutLargo, LARGURAS_LARGAS } from './layout-largo.mjs';
import { DADOS_SOCIAL_4B, PERFIS_4B, foto, LEGENDA_1024, NOME_LONGO, AGORA as AGORA_4B } from './dados-social-4b.mjs';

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
        // Eixo dos ícones do trilho EM PÉ: o centro X de cada ícone (svg), inclusive o coraçãozinho do selo.
        // Em 13/12 o selo era "♥ 9" em linha: o par ficava centrado, mas o coração saía 4,7 px à esquerda do
        // coração grande logo acima e o dono viu torto num print. Agora é ícone no eixo, número embaixo.
        eixos: trilho?.getAttribute('data-trilho') === 'alta'
          ? [...trilho.querySelectorAll('[data-acao] svg, [data-selo-real] svg')].map((i) => {
              const r = i.getBoundingClientRect();
              return Math.round((r.x + r.width / 2) * 10) / 10;
            })
          : null,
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
      if (b1?.eixos?.length) {
        const fora = b1.eixos.filter((x) => Math.abs(x - b1.eixos[0]) > 0.6);
        confere(fora.length === 0, `${onde}: todo ícone do trilho em pé (o coraçãozinho do selo incluso) cai no mesmo eixo`, b1.eixos);
      }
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

      // 2b. a legenda FECHADA também nasce fora da foto (pedido do dono, 13/12: o texto cobria a imagem e só
      // "caía" ao abrir o "mais"). Antes era texto sobre a mídia; agora é o chão do cartão, aberta ou fechada.
      const sobrepondo = await page.evaluate(() =>
        [...document.querySelectorAll('[data-post-id][data-densidade="alta"]')]
          .map((c) => {
            const leg = c.querySelector('[data-legenda]'), m = c.querySelector('[data-midia]');
            if (!leg || !m) return null;
            const a = leg.getBoundingClientRect(), b = m.getBoundingClientRect();
            const cruza = !(a.bottom <= b.top + 0.5 || a.top >= b.bottom - 0.5 || a.right <= b.left || a.left >= b.right);
            return cruza ? { id: c.getAttribute('data-post-id'), legenda: [a.top, a.bottom], midia: [b.top, b.bottom] } : null;
          })
          .filter(Boolean),
      );
      confere(sobrepondo.length === 0, `${onde}: a legenda fechada fica FORA da foto, no chão do cartão`, sobrepondo);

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
      // a seta "próxima" fica à esquerda do trilho de ações (antes ficava embaixo dele, invisível)
      const seta = await page.evaluate(() => {
        const c = document.querySelector('[data-post-id="b6"]');
        const s = c.querySelector('[data-seta-proxima]'), t = c.querySelector('[data-trilho]');
        if (!s || !t) return null;
        const a = s.getBoundingClientRect(), b = t.getBoundingClientRect();
        return { livre: a.right <= b.left, noTopo: document.elementFromPoint(a.left + a.width / 2, a.top + a.height / 2)?.closest('[data-seta-proxima]') === s };
      });
      confere(!!seta && seta.livre && seta.noTopo, `${onde}: a seta do carrossel aparece fora do trilho e responde ao toque`, seta);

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
  // ───────────────────────── Task 5: a barra de identidade grudada ─────────────────────────
  if (quer('identidade')) {
    // Resolve qualquer cor CSS (inclusive oklch, que a SONDA não mede) para rgba pelo canvas do navegador, compõe
    // as camadas de fundo de dentro para fora e devolve a razão de contraste de cada texto da barra.
    const contrasteDaBarra = (page) =>
      page.evaluate(() => {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 1;
        const c2 = cv.getContext('2d', { willReadFrequently: true });
        const rgba = (cor) => { c2.clearRect(0, 0, 1, 1); c2.fillStyle = '#000'; c2.fillStyle = cor; c2.fillRect(0, 0, 1, 1); const d = c2.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
        const lum = (r, g, b) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        const barra = document.querySelector('[data-barra-identidade]');
        const out = [];
        if (!barra) return { achou: false, out };
        const pilhaDe = (el) => { const p = []; for (let e = el; e; e = e.parentElement) { const b = rgba(getComputedStyle(e).backgroundColor); if (b[3] > 0) p.push(b); } return p.reverse(); };
        // Base da composição: o fundo da PÁGINA, não um escuro fixo — senão a mesma medida mente no modo claro (fase 5).
        const base = (() => { for (const e of [document.body, document.documentElement]) { const b = rgba(getComputedStyle(e).backgroundColor); if (b[3] > 0.99) return [b[0], b[1], b[2]]; } return [11, 11, 15]; })();
        for (const el of barra.querySelectorAll('*')) {
          const txt = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
          if (!txt) continue;
          let bg = base.slice();
          for (const b of pilhaDe(el)) bg = bg.map((v, i) => (i < 3 ? v * (1 - b[3]) + b[i] * b[3] : v));
          const fg = rgba(getComputedStyle(el).color);
          const f = [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3]));
          const L1 = lum(...f), L2 = lum(...bg);
          const cr = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
          const px = parseFloat(getComputedStyle(el).fontSize);
          const grande = px >= 24 || (px >= 18.66 && +getComputedStyle(el).fontWeight >= 700);
          out.push({ t: txt.slice(0, 24), cr: +cr.toFixed(2), ok: cr >= (grande ? 3 : 4.5) });
        }
        return { achou: true, out };
      });
    const geometriaBarra = (page) =>
      page.evaluate(() => {
        const barra = document.querySelector('[data-barra-identidade]');
        const rolo = document.getElementById('app-scroll');
        if (!barra || !rolo) return null;
        const r = barra.getBoundingClientRect();
        const baseCasca = rolo.getBoundingClientRect().top + parseFloat(getComputedStyle(rolo).paddingTop);
        const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { topo: r.top, baixo: r.bottom, alt: r.height, baseCasca, scrollTop: rolo.scrollTop, noTopo: !!h && !!h.closest('[data-barra-identidade]'), esq: r.left, dir: r.right };
      });
    const anelDe = (page) => page.evaluate(() => { const a = document.querySelector('[data-barra-identidade] [data-anel]'); return a ? getComputedStyle(a).boxShadow : null; });

    for (const largura of LARGURAS) {
      const { page, ctx, erros } = await abrir(largura);
      const onde = `identidade ${largura}`;
      page.setDefaultTimeout(2500);
      // um passo que quebra (elemento que não existe) vira UMA falha nomeada, não derruba o roteiro todo
      const seguro = async (nome, fn) => { try { await fn(); } catch (e) { confere(false, `${onde}: ${nome} — o passo quebrou`, String(e.message).split('\n')[0].slice(0, 110)); } };
      confere(await visivel(page.locator('[data-post-id]')), `${onde}: o feed desenhou cartão`);
      const barra = page.locator('[data-barra-identidade]');
      const pub = page.locator('[data-publicar]');
      const pilula = page.locator('[data-interagindo-como]');
      const folha = page.getByRole('dialog');
      const composer = page.locator('[data-peca-social="composer"]');
      const url0 = new URL(page.url()).pathname;
      const linhaMidia = page.locator('[role="dialog"] li', { hasText: 'Empire News' });
      const linhaMeu = page.locator('[role="dialog"] li', { hasText: 'Artista Teste' });
      let anel1 = null;

      await seguro('barra', async () => {
        confere(await visivel(barra, 3000), `${onde}: a barra de identidade existe`);
        // 1. grudada: rola 2000 px e a barra fica visível, colada na base da casca
        const g0 = await geometriaBarra(page);
        await page.evaluate(() => { const a = document.getElementById('app-scroll'); a.scrollTop = 2000; });
        await page.waitForTimeout(500);
        const g1 = await geometriaBarra(page);
        confere(!!g1 && g1.scrollTop >= 1000, `${onde}: a tela rolou de verdade (>= 1000 px)`, g1);
        confere(!!g1 && Math.abs(g1.topo - g1.baseCasca) <= 2 && g1.noTopo, `${onde}: depois de rolar, a barra fica colada na base da casca e por cima do conteúdo`, g1);
        confere(!!g0 && !!g1 && g1.alt >= 52 && g1.alt <= 64 && g0.esq === g1.esq, `${onde}: a barra tem ~56 px e não anda de lado`, { g0, g1 });
      });

      // 2. nada de botão flutuante, nem rolado
      confere((await page.locator('[data-social-fab]').count()) === 0, `${onde}: nenhum data-social-fab na tela do Social`);
      const flutuantes = await page.evaluate(() => [...document.querySelectorAll('main[data-tela="social"] button')].filter((b) => getComputedStyle(b).position === 'fixed').map((b) => b.getAttribute('aria-label')));
      confere(flutuantes.length === 0, `${onde}: nenhum botão flutuante (position: fixed) no Social`, flutuantes);

      // 3. "+" de publicar: em toda largura, 44 px, rótulo com o nome
      await seguro('+ de publicar', async () => {
        confere(await visivel(pub, 2000), `${onde}: o + de publicar existe`);
        const rotulo = await pub.getAttribute('aria-label');
        confere(rotulo === 'Publicar como Artista Teste' && (await pub.getAttribute('title')) === 'Publicar como Artista Teste', `${onde}: o + diz "Publicar como Artista Teste"`, rotulo);
        const sonda = await page.evaluate(SONDA, { raiz: '[data-barra-identidade]' });
        confere(sonda.achou && sonda.alvos.length === 0, `${onde}: pílula e + têm 44 px efetivos`, sonda.alvos);
        confere(sonda.cortes.length === 0 && sonda.lateral === 0, `${onde}: nada cortado nem rolando de lado`, { cortes: sonda.cortes, lateral: sonda.lateral });
        const botoes = await page.evaluate(() => document.querySelectorAll('[data-barra-identidade] button').length);
        confere(botoes === 2, `${onde}: a barra tem só pílula e + (o filtro de rede saiu daqui)`, { botoes });
        const cr = await contrasteDaBarra(page);
        const ruins = cr.out.filter((x) => !x.ok);
        confere(cr.achou && cr.out.length >= 2 && ruins.length === 0, `${onde}: contraste AA medido no texto da barra`, { ruins, n: cr.out.length });
      });

      // 4. o + abre o composer; voltar fecha só ele
      await seguro('composer', async () => {
        await pub.click();
        confere(await visivel(composer, 4000), `${onde}: o + abre o composer`);
        await page.goBack();
        await page.waitForTimeout(900);
        confere(!(await composer.isVisible().catch(() => false)) && new URL(page.url()).pathname === url0, `${onde}: um voltar fecha só o composer`, page.url());
      });

      // 5. a pílula: nome de quem age, anel na cor do artista, abre "Interagir como"
      await seguro('pílula', async () => {
        const t = await pilula.innerText();
        confere(/Interagindo como/.test(t) && /Artista Teste/.test(t), `${onde}: a pílula diz quem age`, t);
        anel1 = await anelDe(page);
        confere(!!anel1 && anel1 !== 'none', `${onde}: o avatar da pílula tem anel colorido`, anel1);
        await pilula.click();
        confere(await visivel(folha, 3000), `${onde}: tocar na pílula abre a folha "Interagir como"`);
      });

      // 6. a linha do perfil de mídia explica que ele não segue ninguém; a do artista do jogador não diz isso
      await seguro('folha', async () => {
        const tm = await linhaMidia.first().innerText();
        const tj = await linhaMeu.first().innerText();
        confere(/não segue ninguém/i.test(tm), `${onde}: o perfil de mídia diz que não segue ninguém`, tm);
        confere(!/não segue ninguém/i.test(tj), `${onde}: o artista do jogador não leva esse aviso`, tj);
        // a 320 px a frase quebra, nunca corta
        const estouro = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] li *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && (e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth)).map((e) => e.innerText.slice(0, 30)));
        confere(estouro.length === 0, `${onde}: nada estoura na folha`, estouro);
      });

      // 7. trocar quem age muda o nome E a cor do anel; o + acompanha
      await seguro('trocar quem age', async () => {
        await linhaMidia.first().getByRole('button').click();
        await page.waitForTimeout(900);
        confere(!(await folha.isVisible().catch(() => false)), `${onde}: escolher fecha a folha`);
        const t = await pilula.innerText();
        confere(/Empire News/.test(t), `${onde}: a pílula passa a dizer Empire News`, t);
        const anel2 = await anelDe(page);
        confere(!!anel1 && !!anel2 && anel2 !== 'none' && anel2 !== anel1, `${onde}: o anel muda de cor ao trocar quem age`, { anel1, anel2 });
        const rotulo = await pub.getAttribute('aria-label');
        confere(rotulo === 'Publicar como Empire News', `${onde}: o + passa a dizer "Publicar como Empire News"`, rotulo);
      });

      // 8. um voltar fecha só a folha
      await seguro('voltar da folha', async () => {
        await pilula.click();
        await visivel(folha, 3000);
        await page.goBack();
        await page.waitForTimeout(900);
        confere(!(await folha.isVisible().catch(() => false)) && new URL(page.url()).pathname === url0, `${onde}: um voltar fecha só a folha`, page.url());
      });

      // 9. o Explorar mora na fileira de baixo (o antigo filtro de rede saiu; o lugar dele ficou)
      await seguro('Explorar na fileira de baixo', async () => {
        await page.evaluate(() => { document.getElementById('app-scroll').scrollTop = 0; });
        await page.waitForTimeout(300);
        const geo = await page.evaluate(() => {
          const f = document.querySelector('[data-explorar]');
          const b = document.querySelector('[data-barra-identidade]');
          const abas = document.querySelector('main[data-tela="social"] [data-scroll-item]');
          const fr = f?.getBoundingClientRect(), br = b?.getBoundingClientRect(), ar = abas?.getBoundingClientRect();
          return { achou: !!f && !!b, dentroDaBarra: !!f && !!b && b.contains(f), abaixoDasAbas: !!fr && !!ar && fr.top >= ar.bottom - 1, abaixoDaBarra: !!fr && !!br && fr.top >= br.bottom };
        });
        confere(geo.achou && !geo.dentroDaBarra && geo.abaixoDaBarra && geo.abaixoDasAbas, `${onde}: o Explorar fica numa fileira própria abaixo das abas`, geo);
      });

      if (LARGURAS_LARGAS.includes(largura)) confere((await conferirLayoutLargo(page, { tela: '[data-tela="social"]' })).length === 0, `${onde}: layout largo`);
      const e = semMidiaQuebrada(erros);
      confere(e.length === 0, `${onde}: nenhum erro no console`, e);
      await ctx.close();
    }
  }
  // ───────────────────────── Task 6: a grade alta (Tá na Mídia e galeria do perfil) ─────────────────────────
  if (quer('grade')) {
    // Logo largo (4:1) de propósito: se o avatar do veículo fosse cortado (object-cover), o roteiro pegaria.
    const LOGO_LARGO = foto(800, 200, '#f8fafc', '#cbd5e1');
    const VEICULO_LONGO = 'Jornal da Parada Musical Brasileira';
    const perfis = [
      ...PERFIS_4B.map((p) => (p.artista === 'Empire News' ? { ...p, avatar_url: LOGO_LARGO } : p)),
      { artista: VEICULO_LONGO, rede: 'Instagram', handle: 'jornalparada', bio: '', avatar_url: '', telegramId: 'Todos', seguidores: 900, seguindo: 0 },
    ];
    const dadosGrade = { ...DADOS_SOCIAL_4B, '/api/social/perfis': perfis };
    const NOMES_MIDIA = ['Empire News', 'Billboard Empire', VEICULO_LONGO];
    const medirGrade = (page) =>
      page.evaluate(() => {
        const g = document.querySelector('[data-grade-alta]');
        if (!g) return null;
        const colunas = getComputedStyle(g).gridTemplateColumns.split(' ').filter(Boolean).length;
        const tiles = [...g.querySelectorAll('[data-tile]')].map((t) => {
          const r = t.getBoundingClientRect();
          const selo = t.querySelector('[data-selo-tile]');
          const sr = selo?.getBoundingClientRect();
          const img = t.querySelector('img');
          let drawn = null;
          if (img && img.naturalWidth) {
            const ir = img.getBoundingClientRect();
            const fit = getComputedStyle(img).objectFit;
            const k = fit === 'cover' ? Math.max(ir.width / img.naturalWidth, ir.height / img.naturalHeight) : fit === 'contain' ? Math.min(ir.width / img.naturalWidth, ir.height / img.naturalHeight) : 1;
            drawn = { fit, w: img.naturalWidth * k, h: img.naturalHeight * k, cx: ir.left + ir.width / 2, cy: ir.top + ir.height / 2 };
          }
          return {
            rotulo: t.getAttribute('aria-label') || '',
            marcado: t.getAttribute('data-marcado') === 'true',
            w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2,
            selo: selo ? selo.innerText.replace(/\s+/g, ' ').trim() : null,
            seloDentro: !!sr && sr.left >= r.left - 0.5 && sr.right <= r.right + 0.5 && sr.top >= r.top - 0.5 && sr.bottom <= r.bottom + 0.5,
            seloCortado: !!selo && [selo, ...selo.querySelectorAll('*')].some((e) => e.scrollWidth > e.clientWidth + 1 || getComputedStyle(e).textOverflow === 'ellipsis'),
            seloIcone: !!selo?.querySelector('svg'),
            temVideo: !!t.querySelector('video'),
            drawn,
          };
        });
        return { colunas, tiles };
      });

    for (const largura of LARGURAS) {
      const { page, ctx, erros } = await abrir(largura, { dados: dadosGrade });
      const onde = `grade ${largura}`;
      page.setDefaultTimeout(2500);
      const seguro = async (nome, fn) => { try { await fn(); } catch (e) { confere(false, `${onde}: ${nome} — o passo quebrou`, String(e.message).split('\n')[0].slice(0, 110)); } };

      // ── Tá na Mídia ──
      await seguro('Tá na Mídia', async () => {
        await page.getByRole('button', { name: 'Tá na Mídia', exact: true }).click();
        confere(await visivel(page.locator('[data-grade-alta]'), 4000), `${onde}: Tá na Mídia tem data-grade-alta`);
        await page.waitForTimeout(600);
        const g = await medirGrade(page);
        confere(!!g && g.colunas === 3, `${onde}: a grade tem 3 colunas`, g && g.colunas);
        confere(!!g && g.tiles.length === NOMES_MIDIA.length, `${onde}: um tile por perfil de mídia`, g && g.tiles.map((t) => t.rotulo));
        const nomes = g ? g.tiles.map((t) => t.selo) : [];
        confere(JSON.stringify([...nomes].sort()) === JSON.stringify([...NOMES_MIDIA].sort()), `${onde}: o selo de cada tile diz o nome inteiro do veículo`, nomes);
        const tortos = g ? g.tiles.filter((t) => Math.abs(t.h / t.w - 16 / 9) > 0.03) : [1];
        confere(tortos.length === 0, `${onde}: todo tile é 9:16`, tortos.map((t) => ({ w: t.w, h: t.h })));
        const cortados = g ? g.tiles.filter((t) => t.seloCortado || !t.seloDentro) : [1];
        confere(cortados.length === 0, `${onde}: o nome quebra, nunca é cortado nem sai do tile`, cortados.map((t) => t.selo));
        const sonda = await page.evaluate(SONDA, { raiz: '[data-grade-alta]' });
        confere(sonda.achou && sonda.alvos.length === 0, `${onde}: todo tile tem 44 px efetivos`, sonda.alvos);
        confere(sonda.cortes.length === 0 && sonda.lateral === 0, `${onde}: nada cortado com "…" nem rolando de lado`, { cortes: sonda.cortes, lateral: sonda.lateral });
        // R10: o logo do veículo aparece INTEIRO e centrado (nenhum lado maior que o tile)
        const logo = g?.tiles.find((t) => t.selo === 'Empire News');
        const d = logo?.drawn;
        confere(!!d && d.fit === 'contain' && d.w <= logo.w + 0.5 && d.h <= logo.h + 0.5 && Math.abs(d.cx - logo.cx) <= 1.5 && Math.abs(d.cy - logo.cy) <= 1.5, `${onde}: o logo do veículo aparece inteiro e centrado (R10)`, { d, tile: logo && { w: logo.w, h: logo.h } });
        // o "Interagir como" por cartão saiu: o tile leva ao perfil, onde o botão existe
        confere((await page.locator('[data-midia-card], [data-interagir-como]').count()) === 0, `${onde}: não há mais "Interagir como" em cada tile`);
        const frase = await page.locator('[data-aba-social="midia"] p').first().innerText();
        confere(/perfil/i.test(frase) && /interagir como/i.test(frase), `${onde}: a frase explica que o "Interagir como" está no perfil`, frase);
        confere(g.tiles.every((t) => !t.marcado), `${onde}: nenhum tile marcado quando se age como um artista do jogador`);
      });

      // o tile abre o perfil; "Interagir como" lá marca o tile ao voltar; um voltar devolve a grade
      await seguro('tile abre o perfil', async () => {
        await page.getByRole('button', { name: 'Abrir o perfil de Empire News' }).click();
        confere(await visivel(page.locator('main[data-tela="social-perfil"]'), 4000), `${onde}: o tile abre a página do perfil`);
        await page.getByRole('button', { name: 'Interagir como', exact: true }).click();
        await page.waitForTimeout(500);
        await page.goBack();
        await page.waitForTimeout(1000);
        confere(await visivel(page.locator('[data-grade-alta]'), 3000), `${onde}: um voltar devolve a grade de Tá na Mídia`);
        const g = await medirGrade(page);
        const marcados = g ? g.tiles.filter((t) => t.marcado).map((t) => t.selo) : [];
        confere(JSON.stringify(marcados) === JSON.stringify(['Empire News']), `${onde}: o perfil com quem o jogador age aparece marcado`, marcados);
      });

      if (LARGURAS_LARGAS.includes(largura)) confere((await conferirLayoutLargo(page, { tela: '[data-tela="social"]' })).length === 0, `${onde}: Tá na Mídia no layout largo`);
      let e = semMidiaQuebrada(erros);
      confere(e.length === 0, `${onde}: Tá na Mídia sem erro no console`, e);

      // ── galeria do perfil (Instagram) ──
      await seguro('galeria do perfil', async () => {
        await irNoApp(page, '/social/perfil/Kai%20Moreau', 2500);
        confere(await visivel(page.locator('[data-grade-alta]'), 4000), `${onde}: a galeria do perfil usa data-grade-alta`);
        await page.waitForTimeout(600);
        const g = await medirGrade(page);
        confere(!!g && g.colunas === 3 && g.tiles.length >= 2, `${onde}: a galeria tem 3 colunas e um tile por post`, g && { c: g.colunas, n: g.tiles.length });
        const tortos = g ? g.tiles.filter((t) => Math.abs(t.h / t.w - 16 / 9) > 0.03) : [1];
        confere(tortos.length === 0, `${onde}: todo tile da galeria é 9:16, também no Instagram (R9)`, tortos.map((t) => ({ w: t.w, h: t.h })));
        const sem = g ? g.tiles.filter((t) => !t.selo || !/^\d[\d.]*( mil| mi)?$/.test(t.selo) || !t.seloIcone) : [1];
        confere(sem.length === 0, `${onde}: o selo de cada tile traz o ícone e as curtidas`, g && g.tiles.map((t) => t.selo));
        const b1 = g?.tiles[0]?.selo;
        confere(b1 === '4.182', `${onde}: o 1º tile mostra as 4.182 curtidas do post b1`, b1);
        const sonda = await page.evaluate(SONDA, { raiz: '[data-grade-alta]' });
        confere(sonda.alvos.length === 0 && sonda.cortes.length === 0 && sonda.lateral === 0, `${onde}: tiles da galeria com 44 px, sem corte e sem rolar de lado`, { a: sonda.alvos, c: sonda.cortes, l: sonda.lateral });
        // o tile continua abrindo o que abre hoje (os comentários); um voltar devolve o perfil
        const url0 = new URL(page.url()).pathname;
        await page.locator('[data-tile]').first().click();
        await page.waitForTimeout(900);
        confere(await visivel(page.getByRole('dialog'), 3000), `${onde}: tocar no tile abre a folha do post (como hoje)`);
        await page.goBack();
        await page.waitForTimeout(900);
        confere(!(await page.getByRole('dialog').first().isVisible().catch(() => false)) && new URL(page.url()).pathname === url0 && (await visivel(page.locator('[data-grade-alta]'), 2000)), `${onde}: um voltar devolve o perfil`, page.url());
      });

      // TikTok: vídeo vira tile com o vídeo, também 9:16
      await seguro('galeria TikTok', async () => {
        await irNoApp(page, '/social/perfil/%C3%8Dris%20Sol?rede=TikTok', 2500);
        confere(await visivel(page.locator('[data-grade-alta]'), 4000), `${onde}: o perfil de TikTok usa a mesma grade`);
        const g = await medirGrade(page);
        confere(!!g && g.tiles.length >= 1 && g.tiles.some((t) => t.temVideo) && g.tiles.every((t) => Math.abs(t.h / t.w - 16 / 9) <= 0.03), `${onde}: o vídeo vira tile 9:16 com o vídeo dentro`, g && g.tiles.map((t) => ({ v: t.temVideo, w: t.w, h: t.h })));
      });

      if (LARGURAS_LARGAS.includes(largura)) confere((await conferirLayoutLargo(page, { tela: '[data-tela="social-perfil"]' })).length === 0, `${onde}: perfil no layout largo`);
      e = semMidiaQuebrada(erros);
      confere(e.length === 0, `${onde}: nenhum erro no console`, e);
      await ctx.close();
    }

    // contraste AA do selo, medido no navegador com os tokens: o vidro do selo (`--vidro-selo`) por cima (a) do FIM de cada
    // uma das 10 duplas de cor de artista (onde o selo fica, em Tá na Mídia) e (b) de uma FOTO BRANCA, o pior caso da
    // galeria do perfil (a foto é do jogador, não dá para medir uma a uma)
    {
      const { page, ctx } = await abrir(390, { dados: dadosGrade });
      const res = await page.evaluate(() => {
        const cv = document.createElement('canvas'); cv.width = cv.height = 1;
        const c2 = cv.getContext('2d', { willReadFrequently: true });
        const rgba = (cor) => { c2.clearRect(0, 0, 1, 1); c2.fillStyle = '#000'; c2.fillStyle = cor.trim() || '#f0f'; c2.fillRect(0, 0, 1, 1); const d = c2.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
        const tok = (n) => getComputedStyle(document.documentElement).getPropertyValue(n);
        const lum = (r, g, b) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        const vidro = tok('--vidro-selo').trim() ? rgba(tok('--vidro-selo')) : [0, 0, 0, 0];
        const texto = rgba(tok('--texto-sobre-midia'));
        const cr = (fundo) => {
          const sob = fundo.map((v, k) => v * (1 - vidro[3]) + vidro[k] * vidro[3]);
          const L1 = lum(...texto.slice(0, 3)), L2 = lum(...sob);
          return +((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)).toFixed(2);
        };
        const piores = [{ i: 'foto branca', cr: cr([255, 255, 255]) }];
        for (let i = 0; i < 10; i++) {
          const a = rgba(tok(`--artista-${i}-a`)), b = rgba(tok(`--artista-${i}-b`));
          // o selo fica a ~85-100% do gradiente de 160deg: o pior caso é a mistura de 85%
          piores.push({ i, cr: cr([0, 1, 2].map((k) => a[k] * 0.15 + b[k] * 0.85)) });
        }
        return piores;
      });
      const ruins = res.filter((x) => x.cr < 4.5);
      confere(res.length === 11 && ruins.length === 0, 'grade: texto do selo passa AA sobre as 10 cores de artista e sobre foto branca', ruins.length ? ruins : res.map((x) => x.cr));
      await ctx.close();
    }
  }
  // ───────────────────────── Task 7: perfil único com capa, avatar centrado e caixa de números ─────────────────────────
  if (quer('perfil')) {
    let seguidos = [];
    const perfisP = PERFIS_4B;
    const dadosPerfil = {
      ...DADOS_SOCIAL_4B,
      '/api/social/seguindo': () => ({ ok: true, seguindo: seguidos }),
      '/api/social/seguir': (req) => {
        const b = JSON.parse(req.postData() || '{}');
        const par = { rede: b.rede.toLowerCase(), seguido: b.artistaSeguido.toLowerCase() };
        seguidos = seguidos.filter((x) => !(x.rede === par.rede && x.seguido === par.seguido));
        if (b.seguir) seguidos.push(par);
        return { ok: true, seguindo: !!b.seguir };
      },
      '/api/social/perfil': (req) => {
        const q = new URL(req.url()).searchParams;
        const p = perfisP.find((x) => x.artista === q.get('artista') && x.rede === q.get('rede'));
        if (!p) return { ok: false };
        return { ok: true, perfil: p, seguindoDigitado: 5, contagens: { posts: 1234, seguidores: p.seguidores, seguindo: p.seguindo }, segue: false };
      },
      '/api/social/perfil/atividade': { ok: true, posts: [], respostas: [] },
    };
    const medirPerfil = (page) =>
      page.evaluate(() => {
        const cx = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, dir: r.right, baixo: r.bottom, c: r.left + r.width / 2 }; };
        const q = (s) => document.querySelector(s);
        const capa = q('[data-capa]');
        const av = q('[data-avatar-perfil]');
        const cab = q('[data-perfil-cabecalho]');
        const nome = q('[data-nome-perfil]');
        const handle = q('[data-handle-perfil]');
        const caixa = q('[data-numeros]');
        const celulas = caixa ? [...caixa.children] : [];
        const acoes = q('[data-acoes-perfil]');
        const seg = q('[data-numeros] [data-seguidores]');
        const estourou = [...document.querySelectorAll('main[data-tela="social-perfil"] *')].filter((e) => {
          if (!e.children.length && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') return true;
          return getComputedStyle(e).textOverflow === 'ellipsis';
        }).map((e) => e.tagName + ':' + (e.innerText || '').slice(0, 20));
        return {
          capa: cx(capa), capaFundo: capa ? getComputedStyle(capa).backgroundImage : '',
          av: cx(av), avRaio: av ? getComputedStyle(av).borderRadius : '',
          cab: cx(cab), nome: cx(nome), nomeAlinha: nome ? getComputedStyle(nome).textAlign : '', handle: cx(handle), handleAlinha: handle ? getComputedStyle(handle).textAlign : '',
          caixa: cx(caixa), caixaFundo: caixa ? getComputedStyle(caixa).backgroundColor : '', caixaRaio: caixa ? parseFloat(getComputedStyle(caixa).borderTopLeftRadius) : 0,
          celulas: celulas.map((c) => ({ ...cx(c), txt: c.innerText.replace(/\s+/g, ' ').trim(), bordaEsq: parseFloat(getComputedStyle(c).borderLeftWidth) })),
          acoes: cx(acoes), acoesCentro: acoes ? getComputedStyle(acoes).justifyContent : '',
          seguidoresNaCelula: !!seg && !!seg.closest('[data-numeros] > *') && seg.closest('[data-numeros] > *').innerText.includes('seguidores'),
          seguidoresN: document.querySelectorAll('[data-numeros] [data-seguidores]').length, seguidoresTxt: seg ? seg.innerText.trim() : null,
          botoesAcao: acoes ? [...acoes.querySelectorAll('button, a')].map((b) => ({ t: b.innerText.trim(), h: b.getBoundingClientRect().height })) : [],
          mensagem: !!document.body.innerText.match(/mensagem/i),
          estourou,
        };
      });

    for (const largura of LARGURAS) {
      const { page, ctx, erros } = await abrir(largura, { dados: dadosPerfil, rota: '/social/perfil/Kai%20Moreau?rede=Instagram', ms: 3000 });
      const onde = `perfil ${largura}`;
      page.setDefaultTimeout(2500);
      confere(await visivel(page.locator('main[data-tela="social-perfil"] [data-capa]'), 5000), `${onde}: a capa existe`);
      await page.waitForTimeout(800);
      const m = await medirPerfil(page);

      // capa: faixa de 120 px com o gradiente do artista e desvanecimento para o fundo
      confere(!!m.capa && Math.abs(m.capa.h - 120) <= 1, `${onde}: a capa tem 120 px de altura`, m.capa);
      confere(/linear-gradient/.test(m.capaFundo), `${onde}: a capa tem o gradiente do artista`, m.capaFundo.slice(0, 80));
      confere(await page.locator('[data-capa] [data-capa-fade]').count() === 1, `${onde}: a capa desvanece para o fundo`);
      // avatar de 96 px centrado SOBRE a capa; nome e @ centrados
      confere(!!m.av && Math.abs(m.av.w - 96) <= 1 && Math.abs(m.av.h - 96) <= 1, `${onde}: o avatar mede 96 px`, m.av);
      confere(!!m.av && !!m.capa && Math.abs(m.av.c - m.capa.c) <= 1.5, `${onde}: o avatar está centrado`, { av: m.av && m.av.c, capa: m.capa && m.capa.c });
      confere(!!m.av && !!m.capa && m.av.y < m.capa.baixo - 20 && m.av.baixo > m.capa.baixo + 20, `${onde}: o avatar fica SOBRE a capa (metade dentro, metade fora)`, { av: m.av, capa: m.capa });
      confere(parseFloat(m.avRaio) >= 48 || m.avRaio === '50%', `${onde}: o avatar é redondo`, m.avRaio);
      confere(!!m.nome && !!m.capa && Math.abs(m.nome.c - m.capa.c) <= 2 && m.nomeAlinha === 'center', `${onde}: o nome está centrado`, { nome: m.nome && m.nome.c, capa: m.capa && m.capa.c, a: m.nomeAlinha });
      confere(!!m.handle && !!m.capa && Math.abs(m.handle.c - m.capa.c) <= 2 && m.handleAlinha === 'center' && /@kaimoreau/.test(await page.locator('[data-handle-perfil]').innerText()), `${onde}: o @ está centrado`, { h: m.handle && m.handle.c });
      confere(!!m.nome && !!m.av && m.nome.y >= m.av.baixo - 1, `${onde}: o nome vem depois do avatar`, { nome: m.nome && m.nome.y, av: m.av && m.av.baixo });

      // caixa de números: posts · seguidores · seguindo, em linha, com separadores
      confere(m.celulas.length === 3, `${onde}: a caixa tem 3 números`, m.celulas.length);
      confere(JSON.stringify(m.celulas.map((c) => c.txt.split(' ').slice(1).join(' '))) === JSON.stringify(['posts', 'seguidores', 'seguindo']), `${onde}: a ordem é posts, seguidores, seguindo`, m.celulas.map((c) => c.txt));
      confere(JSON.stringify(m.celulas.map((c) => c.txt.split(' ')[0])) === JSON.stringify(['1.234', '5.400', '80']), `${onde}: os números vêm formatados como hoje`, m.celulas.map((c) => c.txt));
      confere(m.celulas.length === 3 && m.celulas.every((c) => Math.abs(c.y - m.celulas[0].y) <= 1) && m.celulas.every((c) => Math.abs(c.w - m.celulas[0].w) <= 1.5), `${onde}: os 3 números ficam na mesma linha, de larguras iguais`, m.celulas.map((c) => ({ y: c.y, w: c.w })));
      confere(m.celulas.length === 3 && m.celulas[0].bordaEsq === 0 && m.celulas[1].bordaEsq >= 1 && m.celulas[2].bordaEsq >= 1, `${onde}: há separadores entre os números`, m.celulas.map((c) => c.bordaEsq));
      confere(!!m.caixa && m.caixaRaio >= 16 && m.caixaFundo !== 'rgba(0, 0, 0, 0)', `${onde}: a caixa tem fundo próprio e cantos arredondados`, { raio: m.caixaRaio, fundo: m.caixaFundo });
      confere(!!m.caixa && !!m.capa && m.caixa.y > m.nome.baixo && Math.abs(m.caixa.c - m.capa.c) <= 1.5, `${onde}: a caixa vem abaixo do nome e centrada`, m.caixa);
      confere(m.seguidoresN === 1 && m.seguidoresNaCelula && m.seguidoresTxt === m.celulas[1]?.txt.split(' ')[0], `${onde}: data-seguidores continua no número de seguidores (anterior-igual)`, { n: m.seguidoresN, t: m.seguidoresTxt });

      // ações centradas, sem mensagem
      confere(!!m.acoes && !!m.capa && Math.abs(m.acoes.c - m.capa.c) <= 2 && m.acoesCentro === 'center', `${onde}: as ações estão centradas`, { a: m.acoes && m.acoes.c, capa: m.capa && m.capa.c, j: m.acoesCentro });
      const rotulos = m.botoesAcao.map((b) => b.t);
      confere(rotulos.includes('Seguir') && rotulos.includes('Ver artista'), `${onde}: ações Seguir e Ver artista`, rotulos);
      confere(m.botoesAcao.every((b) => b.h >= 43.5), `${onde}: toda ação mede 44 px`, m.botoesAcao);
      confere(!m.mensagem, `${onde}: nenhum botão nem texto de mensagem`);

      // Seguir: alterna e sobrevive ao recarregar
      try {
        const seg = page.locator('main[data-tela="social-perfil"] [data-acoes-perfil] [data-seguir]').first();
        await seg.click();
        await page.waitForTimeout(900);
        confere((await seg.innerText()).trim() === 'Seguindo', `${onde}: Seguir vira "Seguindo"`);
        await page.reload();
        await visivel(page.locator('[data-acoes-perfil] [data-seguir]'), 6000);
        await page.waitForTimeout(800);
        confere((await page.locator('[data-acoes-perfil] [data-seguir]').first().innerText().catch(() => '')).trim() === 'Seguindo', `${onde}: "Seguindo" sobrevive ao recarregar`);
      } catch (e) {
        confere(false, `${onde}: Seguir e recarregar — o passo quebrou`, String(e.message).split('\n')[0].slice(0, 110));
      }
      seguidos = [];

      // redes e abas: ScrollRow com o texto inteiro; aviso de "você segue como"
      const redes = await page.locator('[data-rede-perfil]').evaluateAll((els) => els.map((e) => ({ t: e.innerText.trim(), cortado: e.scrollWidth > e.clientWidth + 1, scroll: !!e.closest('[data-scroll-row]') || getComputedStyle(e.closest('[data-scroll-item]')?.parentElement ?? e).overflowX !== 'visible' })));
      confere(redes.length === 3 && redes.every((r) => !r.cortado && r.scroll), `${onde}: a fileira de redes é ScrollRow com o texto inteiro`, redes);
      const abas = await page.locator('[data-aba-perfil]').evaluateAll((els) => els.map((e) => ({ t: e.innerText.trim(), cortado: e.scrollWidth > e.clientWidth + 1 })));
      confere(abas.length >= 3 && abas.every((a) => !a.cortado), `${onde}: as abas do perfil mostram o texto inteiro`, abas);
      const aviso = await page.getByText(/Você segue como/).first().innerText().catch(() => '');
      confere(/Você segue como Artista Teste/.test(aviso), `${onde}: o aviso "Você segue como X" continua`, aviso);
      confere(m.estourou.length === 0, `${onde}: nada estoura a caixa nem termina em "…"`, m.estourou);
      const sonda = await page.evaluate(SONDA, { raiz: 'main[data-tela="social-perfil"]' });
      confere(sonda.cortes.length === 0 && sonda.lateral === 0, `${onde}: sem corte e sem rolar de lado`, { c: sonda.cortes, l: sonda.lateral });
      if (LARGURAS_LARGAS.includes(largura)) confere((await conferirLayoutLargo(page, { tela: 'main[data-tela="social-perfil"]' })).length === 0, `${onde}: perfil no layout largo`);
      confere(semMidiaQuebrada(erros).length === 0, `${onde}: sem erro no console`, semMidiaQuebrada(erros).slice(0, 3));
      await ctx.close();
    }

    // perfil de mídia: sem Seguir, com Interagir como; capa e avatar iguais
    {
      const { page, ctx, erros } = await abrir(390, { dados: dadosPerfil, rota: '/social/perfil/Empire%20News?rede=Instagram' });
      await visivel(page.locator('[data-capa]'), 5000);
      await page.waitForTimeout(600);
      const m = await medirPerfil(page);
      confere(!!m.capa && !!m.av && m.celulas.length === 3, 'perfil (mídia): tem capa, avatar e números');
      confere((await page.locator('[data-acoes-perfil] [data-seguir]').count()) === 0 && m.botoesAcao.map((b) => b.t).join() === 'Interagir como', 'perfil (mídia): só "Interagir como", sem Seguir', m.botoesAcao);
      confere(semMidiaQuebrada(erros).length === 0, 'perfil (mídia): sem erro no console', semMidiaQuebrada(erros).slice(0, 3));
      await ctx.close();
    }
    // artista sem rede: o aviso continua, a capa também
    {
      const { page, ctx, erros } = await abrir(390, { dados: dadosPerfil, rota: '/social/perfil/Ninguem%20Sem%20Rede' });
      confere(await visivel(page.locator('[data-sem-redes]'), 5000), 'perfil (sem rede): o aviso de rede não configurada continua');
      confere((await page.locator('[data-sem-redes]').innerText()).includes('Nenhuma rede configurada para Ninguem Sem Rede') && (await page.locator('[data-capa]').count()) === 1, 'perfil (sem rede): diz isso e mantém a capa');
      confere(semMidiaQuebrada(erros).length === 0, 'perfil (sem rede): sem erro no console', semMidiaQuebrada(erros).slice(0, 3));
      await ctx.close();
    }
    // voltar: o perfil é rota; um voltar cai no Feed e outro cai de onde se veio
    {
      const { page, ctx } = await abrir(390, { dados: dadosPerfil });
      await visivel(page.locator('article[data-post-id="b1"]'), 5000);
      await page.locator('article[data-post-id="b1"] button', { hasText: 'Kai Moreau' }).first().click();
      confere(await visivel(page.locator('[data-capa]'), 5000), 'perfil (voltar): tocar no autor abre o perfil');
      await page.evaluate(() => history.back());
      await page.waitForTimeout(900);
      confere((await page.evaluate(() => location.pathname)) === '/social', 'perfil (voltar): um voltar leva à tela anterior (o Feed)');
      await page.evaluate(() => history.back());
      await page.waitForTimeout(900);
      confere(!/^\/social/.test(await page.evaluate(() => location.pathname)), 'perfil (voltar): mais um voltar cai de onde se veio, sem entrada órfã', await page.evaluate(() => location.pathname));
      await ctx.close();
    }
  }
  // ───────────────────────── Task 8: folha de comentários no desenho da fusão ─────────────────────────
  if (quer('comentarios')) {
    const hAtras = (min) => new Date(AGORA_4B - min * 60_000).toISOString();
    const PALAVRA_LONGA = 'supercalifragilisticoexpialidocioso'.repeat(3);
    const COMENTARIOS_4B = [
      { autor: 'kaimoreau', texto: 'Parabéns pelo topo do Global 100, merecido demais!', data: hAtras(5), telegram_id: 'outro', rowIndex: 2 },
      { autor: NOME_LONGO, texto: `Texto sem espaço para quebrar: ${PALAVRA_LONGA} e um final normal de frase.`, data: hAtras(130), telegram_id: 'j-longo', rowIndex: 3 },
      { autor: 'Artista Teste', texto: 'Meu comentário, que eu posso editar.', data: hAtras(3000), telegram_id: 'jogador-teste', rowIndex: 4 },
    ];
    const enviados = [];
    const dadosCom = {
      ...DADOS_SOCIAL_4B,
      '/api/social/comentarios': () => COMENTARIOS_4B,
      '/api/social/comentar': (req) => { enviados.push(JSON.parse(req.postData() || '{}')); return { ok: true }; },
    };
    const medirFolha = (page) =>
      page.evaluate(() => {
        const d = document.querySelector('[role="dialog"]');
        if (!d) return null;
        const cx = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, dir: r.right, baixo: r.bottom }; };
        const post = d.querySelector('[data-post-folha]');
        return {
          nome: d.getAttribute('aria-label'),
          dlg: cx(d),
          post: post ? { ...cx(post), fundo: getComputedStyle(post).backgroundColor, txt: post.innerText.replace(/\s+/g, ' ').trim() } : null,
          itens: [...d.querySelectorAll('[data-comentario]')].map((c) => {
            const av = c.querySelector('[data-comentario-avatar]');
            const resp = c.querySelector('[data-responder]');
            const hora = c.querySelector('[data-comentario-hora]');
            const nome = c.querySelector('[data-comentario-nome]');
            const texto = c.querySelector('[data-comentario-texto]');
            return {
              caixa: cx(c), av: cx(av), avRaio: av && av.firstElementChild ? parseFloat(getComputedStyle(av.firstElementChild).borderTopLeftRadius) : -1,
              nome: nome ? nome.innerText.trim() : null, texto: texto ? texto.innerText.trim() : null, textoBox: cx(texto),
              resp: cx(resp), respTxt: resp ? resp.innerText.trim() : null, hora: cx(hora), horaTxt: hora ? hora.innerText.trim() : null,
            };
          }),
          campo: (() => { const i = d.querySelector('input[aria-label="Escrever comentário"]'); return i ? { ph: i.getAttribute('placeholder'), v: i.value, foco: document.activeElement === i } : null; })(),
          estourou: [...d.querySelectorAll('*')].filter((e) => !e.children.length && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.tagName + ':' + (e.innerText || '').slice(0, 24)),
          reticencias: (d.innerText.match(/…/g) || []).length,
        };
      });
    const abrirFolha = async (page, id) => {
      await visivel(page.locator(`article[data-post-id="${id}"]`), 6000);
      await page.locator(`article[data-post-id="${id}"] [data-acao="comentar"]`).click();
      await page.waitForTimeout(1100);
    };

    // resposta fica dentro do comentário respondido (recuada, logo depois dele), não solta no fim da lista
    {
      const comFio = [
        { id: 'c-2', autor: 'kaimoreau', texto: 'Comentário de cima', data: hAtras(50), telegram_id: 'outro', rowIndex: 2 },
        { id: 'c-3', autor: 'Outro Artista', texto: 'Outro comentário solto', data: hAtras(40), telegram_id: 'x', rowIndex: 3 },
        { id: 'c-4', autor: 'Artista Teste', texto: '@kaimoreau resposta aninhada', data: hAtras(5), telegram_id: 'jogador-teste', rowIndex: 4, respA: 'c-2' },
      ];
      const { page, ctx } = await abrir(390, { dados: { ...dadosCom, '/api/social/comentarios': () => comFio } });
      try {
        await abrirFolha(page, 'b2');
        const fio = await page.evaluate(() => {
          const d = document.querySelector('[role="dialog"]');
          const itens = [...d.querySelectorAll('[data-comentario]')];
          const pos = itens.map((c) => ({ txt: c.querySelector('[data-comentario-texto]')?.innerText.trim(), resp: c.hasAttribute('data-resposta'), x: c.getBoundingClientRect().x }));
          return pos;
        });
        confere(fio.length === 3 && fio[1].txt === '@kaimoreau resposta aninhada' && fio[1].resp && fio[1].x > fio[0].x + 30 && !fio[2].resp,
          'comentarios 390: a resposta aparece logo abaixo do comentário respondido, recuada', fio);
      } finally { await ctx.close(); }
    }

    for (const largura of LARGURAS) {
      const { page, ctx, erros } = await abrir(largura, { dados: dadosCom });
      const onde = `comentarios ${largura}`;
      page.setDefaultTimeout(2500);
      const seguro = async (nome, fn) => { try { await fn(); } catch (e) { confere(false, `${onde}: ${nome} — o passo quebrou`, String(e.message).split('\n')[0].slice(0, 110)); } };

      await seguro('folha do post b2', async () => {
        await abrirFolha(page, 'b2');
        const m = await medirFolha(page);
        confere(!!m, `${onde}: a folha abre`);
        // título com a contagem do post
        confere(m?.nome === 'Comentários · 1403', `${onde}: o título diz "Comentários · N" com a contagem do post`, m?.nome);
        // o post no topo, em chão sólido, com o texto INTEIRO
        const t = m?.post?.txt ?? '';
        const norm1024 = LEGENDA_1024.replace(/\s+/g, ' ').trim();
        confere(t.includes(norm1024.slice(0, 60)) && t.includes(norm1024.slice(-60)) && t.includes('Lumi Ray'), `${onde}: o post aparece no topo com autor e texto inteiro (1024 caracteres)`, t.length);
        confere(!!m?.post && m.post.fundo !== 'rgba(0, 0, 0, 0)' && m.post.fundo !== 'transparent', `${onde}: o post fica em chão sólido`, m?.post?.fundo);
        confere(!!m?.post && m.itens.length === 3 && m.itens.every((i) => i.caixa.y > m.post.y), `${onde}: os comentários vêm depois do post`);
        // cada comentário: avatar de canto arredondado, nome, texto, Responder e hora à direita
        confere(m?.itens.length === 3, `${onde}: 3 comentários`, m?.itens.length);
        const circulos = (m?.itens ?? []).filter((i) => !i.av || i.avRaio < 6 || i.avRaio >= i.av.w / 2 - 1);
        confere(circulos.length === 0 && (m?.itens ?? []).every((i) => i.av && i.av.w >= 40), `${onde}: o avatar do comentário é de canto arredondado (não círculo), de 40 px ou mais`, (m?.itens ?? []).map((i) => ({ r: i.avRaio, w: i.av && i.av.w })));
        confere((m?.itens ?? []).every((i) => i.nome && i.texto), `${onde}: todo comentário tem nome e texto`);
        confere((m?.itens ?? []).every((i) => i.respTxt === 'Responder'), `${onde}: todo comentário tem o chip Responder`, (m?.itens ?? []).map((i) => i.respTxt));
        const horaFora = (m?.itens ?? []).filter((i) => !i.hora || !/^(agora|há \d+ (min|h|d))$/.test(i.horaTxt) || i.hora.dir < i.caixa.dir - 20 || i.hora.x < i.caixa.x + i.caixa.w / 2);
        confere(horaFora.length === 0, `${onde}: a hora fica à direita, na linha do Responder`, horaFora.map((i) => ({ h: i.horaTxt, hx: i.hora && i.hora.dir, c: i.caixa.dir })));
        const naLinha = (m?.itens ?? []).filter((i) => !i.resp || !i.hora || Math.abs((i.resp.y + i.resp.h / 2) - (i.hora.y + i.hora.h / 2)) > 14);
        confere(naLinha.length === 0, `${onde}: Responder e hora na mesma linha`);
        confere((m?.itens ?? []).every((i) => i.resp && Math.abs(i.resp.h - 32) <= 1), `${onde}: o chip Responder desenha 32 px`, (m?.itens ?? []).map((i) => i.resp && i.resp.h));
        confere(m?.campo?.ph === 'Comentar como Artista Teste…', `${onde}: o campo diz "Comentar como <nome>…"`, m?.campo?.ph);
        // a folha: 78% da altura no máximo, presa embaixo
        const alturaTela = await page.evaluate(() => window.innerHeight);
        confere(!!m?.dlg && m.dlg.h <= alturaTela * 0.78 + 1 && Math.abs(m.dlg.baixo - alturaTela) <= 1, `${onde}: a folha tem no máximo 78% da altura e fica presa embaixo`, { h: m?.dlg?.h, max: alturaTela * 0.78, baixo: m?.dlg?.baixo });
        confere((m?.estourou ?? []).length === 0, `${onde}: nada estoura a própria caixa`, m?.estourou);
        confere(m?.reticencias === 0, `${onde}: nenhuma reticência no texto da folha`, m?.reticencias);
        const sonda = await page.evaluate(SONDA, { raiz: '[role="dialog"]' });
        confere(sonda.alvos.length === 0, `${onde}: todo alvo de toque da folha tem 44 px efetivos`, sonda.alvos);
        confere(sonda.cortes.length === 0 && sonda.lateral === 0, `${onde}: nada cortado com "…" nem rolando de lado`, { c: sonda.cortes, l: sonda.lateral });
        confere((await page.getByRole('dialog').getByRole('button', { name: 'Editar', exact: true }).count()) === 1, `${onde}: só o comentário do jogador tem Editar`);
        // campo e envio ficam à vista com o post de 1024 caracteres
        const campoVisivel = await page.evaluate(() => { const i = document.querySelector('[role="dialog"] input[aria-label="Escrever comentário"]'); if (!i) return false; const r = i.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; });
        confere(campoVisivel, `${onde}: o campo de escrever continua à vista mesmo com o post de 1024 caracteres`);
      });

      // Responder preenche o campo com "@handle " e põe o foco nele
      await seguro('Responder', async () => {
        await page.getByRole('dialog').locator('[data-responder]').first().click();
        await page.waitForTimeout(300);
        let m = await medirFolha(page);
        confere(m?.campo?.v === '@kaimoreau ' && m.campo.foco, `${onde}: Responder preenche "@kaimoreau " e leva o foco ao campo`, m?.campo);
        await page.getByRole('dialog').locator('[data-responder]').nth(1).click();
        await page.waitForTimeout(300);
        m = await medirFolha(page);
        confere(m?.campo?.v === '@novavalente.oficial.da.gravadora.empire ', `${onde}: autor que é nome usa o @ do perfil dele`, m?.campo?.v);
        // enviar continua chamando a mesma rota, com o mesmo corpo de hoje
        await page.getByRole('dialog').getByLabel('Escrever comentário').fill('olá, fusão');
        await page.getByRole('dialog').getByRole('button', { name: 'Enviar comentário' }).click();
        await page.waitForTimeout(700);
        const env = enviados[enviados.length - 1];
        // o corpo real é { payload: "<json>", tgId } (api.comentarPostSocial)
        const b = env && env.payload ? JSON.parse(env.payload) : undefined;
        confere(!!b && b.postId === 'b2' && b.autor === 'artista.teste' && b.texto === 'olá, fusão', `${onde}: enviar usa a mesma chamada (postId, autor = @ do perfil, texto)`, b);
      });

      // um voltar fecha só a folha
      await seguro('voltar fecha a folha', async () => {
        await page.evaluate(() => history.back());
        await page.waitForTimeout(900);
        confere((await page.getByRole('dialog').count()) === 0 && (await page.evaluate(() => location.pathname)) === '/social', `${onde}: um voltar fecha só a folha`);
      });

      // abrir o perfil pelo autor e voltar fecha só o perfil
      await seguro('perfil pelo autor', async () => {
        await abrirFolha(page, 'b1');
        const doAutor = page.getByRole('dialog').getByRole('button', { name: 'Abrir o perfil de Kai Moreau' });
        const caixa = await doAutor.boundingBox();
        confere(!!caixa && caixa.height >= 43.5, `${onde}: o autor do post na folha abre o perfil (44 px)`, caixa);
        await doAutor.click();
        confere(await visivel(page.locator('main[data-tela="social-perfil"] [data-capa]'), 5000), `${onde}: o autor abre o perfil`);
        confere((await page.getByRole('dialog').count()) === 0, `${onde}: a folha não fica aberta por baixo do perfil`);
        await page.evaluate(() => history.back());
        await page.waitForTimeout(1000);
        confere((await page.evaluate(() => location.pathname)) === '/social' && (await page.getByRole('dialog').count()) === 0, `${onde}: um voltar fecha só o perfil e cai no feed`, await page.evaluate(() => location.pathname));
        await page.evaluate(() => history.back());
        await page.waitForTimeout(900);
        confere(!/^\/social/.test(await page.evaluate(() => location.pathname)), `${onde}: o voltar seguinte sai do Social (nenhuma entrada órfã da folha)`, await page.evaluate(() => location.pathname));
      });

      const e = semMidiaQuebrada(erros);
      confere(e.length === 0, `${onde}: sem erro no console`, e.slice(0, 3));
      await ctx.close();
    }
    // layout largo com o feed por baixo
    for (const largura of LARGURAS.filter((l) => LARGURAS_LARGAS.includes(l))) {
      const { page, ctx } = await abrir(largura, { dados: dadosCom });
      await visivel(page.locator('[data-post-id]'), 5000);
      confere((await conferirLayoutLargo(page, { tela: '[data-tela="social"]' })).length === 0, `comentarios ${largura}: o Social no layout largo`);
      await abrirFolha(page, 'b1');
      const d = await page.getByRole('dialog').boundingBox();
      confere(!!d && d.width <= 561, `comentarios ${largura}: no layout largo a folha tem no máximo 560 px`, d);
      await ctx.close();
    }
  }

  // ───────────────────────── Task 9: a folha "Quem curtiu de verdade" ─────────────────────────
  if (quer('curtidas')) {
    const abrirMais = async (page, id) => {
      await visivel(page.locator(`article[data-post-id="${id}"]`), 6000);
      await page.locator(`article[data-post-id="${id}"]`).scrollIntoViewIfNeeded();
      await page.locator(`article[data-post-id="${id}"] [data-mais]`).click();
      await page.waitForTimeout(700);
    };
    const itensDoMenu = (page) => page.getByRole('dialog').getByRole('button').allInnerTexts().then((l) => l.map((t) => t.replace(/\s+/g, ' ').trim()));
    // `history.length` não serve (o roteiro navega para trás antes): conta os pushState/replaceState que o app faz.
    const contarHistorico = (page) =>
      page.evaluate(() => {
        if (!window.__contaHist) {
          window.__contaHist = { push: 0, replace: 0 };
          const p = history.pushState.bind(history), r = history.replaceState.bind(history);
          history.pushState = (...a) => { window.__contaHist.push++; return p(...a); };
          history.replaceState = (...a) => { window.__contaHist.replace++; return r(...a); };
        }
      });
    const lerCamadas = (page) => page.evaluate(() => ({ n: (window.__contaHist || {}).push ?? -1, marcas: (history.state && history.state.__overlays ? history.state.__overlays.length : 0), pathname: location.pathname, dialogos: [...document.querySelectorAll('[role="dialog"]')].map((d) => d.getAttribute('aria-label')) }));

    for (const largura of LARGURAS) {
      const { page, ctx, erros } = await abrir(largura);
      const onde = `curtidas ${largura}`;
      page.setDefaultTimeout(2500);
      const seguro = async (nome, fn) => { try { await fn(); } catch (e) { confere(false, `${onde}: ${nome} — o passo quebrou`, String(e.message).split('\n')[0].slice(0, 110)); } };
      await visivel(page.locator('[data-post-id]'), 6000);
      await contarHistorico(page);

      // o item só existe onde há curtida de jogador
      await seguro('item no ⋯', async () => {
        await abrirMais(page, 'b1');
        const itens = await itensDoMenu(page);
        confere(itens.some((t) => /^Quem curtiu de verdade · 9$/.test(t)), `${onde}: o ⋯ do post com likedBy tem "Quem curtiu de verdade · 9"`, itens);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(700);
        await abrirMais(page, 'b5');
        const itens5 = await itensDoMenu(page);
        confere(!itens5.some((t) => /Quem curtiu de verdade/.test(t)) && itens5.some((t) => /Compartilhar/.test(t)), `${onde}: no post sem likedBy (b5) o item NÃO aparece`, itens5);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(700);
      });

      // escolher TROCA a camada na mesma entrada; um voltar devolve o feed
      await seguro('troca de camada', async () => {
        const antes = await lerCamadas(page);
        await abrirMais(page, 'b1');
        const comMenu = await lerCamadas(page);
        confere(comMenu.marcas === 1 && comMenu.n === antes.n + 1, `${onde}: o ⋯ aberto empurra UMA entrada (pushState)`, { antes, comMenu });
        await page.getByRole('dialog').getByRole('button', { name: /Quem curtiu de verdade · 9/ }).click();
        await page.waitForTimeout(1100);
        const folha = await lerCamadas(page);
        confere(folha.dialogos.length === 1 && folha.dialogos[0] === 'Quem curtiu de verdade', `${onde}: só a folha fica aberta (o menu saiu)`, folha);
        confere(folha.marcas === 1 && folha.n === comMenu.n, `${onde}: a folha reaproveita a MESMA entrada do menu (nenhum pushState a mais)`, { comMenu, folha });
        await page.evaluate(() => history.back());
        await page.waitForTimeout(1000);
        const depois = await lerCamadas(page);
        confere(depois.dialogos.length === 0 && depois.pathname === '/social' && depois.marcas === 0, `${onde}: UM voltar devolve o feed, sem passar pelo menu`, depois);
        confere(await page.locator('article[data-post-id="b1"]').count() === 1, `${onde}: o feed continua na tela`);
      });

      // conteúdo da folha
      await seguro('conteúdo', async () => {
        await abrirMais(page, 'b1');
        await page.getByRole('dialog').getByRole('button', { name: /Quem curtiu de verdade · 9/ }).click();
        await page.waitForTimeout(1100);
        const d = page.getByRole('dialog', { name: 'Quem curtiu de verdade' });
        const m = await d.evaluate((el) => {
          const nomes = [...el.querySelectorAll('[data-quem-curtiu]')].map((b) => ({ n: b.querySelector('b')?.innerText.trim(), h: b.querySelector('small')?.innerText.trim(), alto: b.getBoundingClientRect().height }));
          const r = el.getBoundingClientRect();
          return { nomes, txt: el.innerText.replace(/\s+/g, ' ').trim(), baixo: r.bottom, alto: r.height, reticencias: (el.innerText.match(/…/g) || []).length, estourou: [...el.querySelectorAll('*')].filter((e) => !e.children.length && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.tagName + ':' + (e.innerText || '').slice(0, 24)) };
        });
        confere(m.nomes.length === 3, `${onde}: a folha lista os 3 jogadores com perfil`, m.nomes);
        confere(JSON.stringify(m.nomes.map((x) => [x.n, x.h])) === JSON.stringify([['Kai Moreau', '@kaimoreau'], ['Íris Sol', '@irissol'], ['Lumi Ray', '@lumiray']]), `${onde}: nomes e @ de quem tem perfil, na ordem em que curtiram`, m.nomes);
        confere(m.txt.includes('e mais 6 jogadores sem perfil no Social'), `${onde}: termina em "e mais 6 jogadores sem perfil no Social"`, m.txt.slice(-120));
        confere(/9 das 4\.182 curtidas vieram de jogadores/.test(m.txt), `${onde}: diz quantas das curtidas vieram de jogador`, m.txt.slice(0, 160));
        confere(m.nomes.every((x) => x.alto >= 43.5), `${onde}: cada jogador é um alvo de 44 px`, m.nomes.map((x) => x.alto));
        confere(m.reticencias === 0 && m.estourou.length === 0, `${onde}: nenhuma reticência e nada estoura`, { r: m.reticencias, e: m.estourou });
        const sonda = await page.evaluate(SONDA, { raiz: '[role="dialog"][aria-label="Quem curtiu de verdade"]' });
        confere(sonda.alvos.length === 0 && sonda.contraste.length === 0 && sonda.cortes.length === 0 && sonda.lateral === 0, `${onde}: alvos de 44 px, contraste AA, nada cortado`, { a: sonda.alvos, c: sonda.contraste.slice(0, 3), k: sonda.cortes, l: sonda.lateral });
        await page.evaluate(() => history.back());
        await page.waitForTimeout(900);
      });

      // um jogador com perfil leva ao perfil (navega); um voltar volta ao feed e o seguinte sai do Social
      await seguro('perfil de quem curtiu', async () => {
        await abrirMais(page, 'b1');
        await page.getByRole('dialog').getByRole('button', { name: /Quem curtiu de verdade · 9/ }).click();
        await page.waitForTimeout(1100);
        await page.getByRole('dialog', { name: 'Quem curtiu de verdade' }).locator('[data-quem-curtiu]').nth(1).click();
        confere(await visivel(page.locator('main[data-tela="social-perfil"]'), 6000), `${onde}: tocar em Íris Sol abre o perfil dela`);
        const noPerfil = await lerCamadas(page);
        confere(/Íris Sol/.test(decodeURIComponent(noPerfil.pathname)) && noPerfil.dialogos.length === 0, `${onde}: o perfil é o de Íris Sol e nenhuma camada ficou aberta`, noPerfil);
        await page.evaluate(() => history.back());
        await page.waitForTimeout(1000);
        const volta = await lerCamadas(page);
        confere(volta.pathname === '/social' && volta.dialogos.length === 0, `${onde}: um voltar do perfil cai no feed`, volta);
        await page.evaluate(() => history.back());
        await page.waitForTimeout(900);
        confere(!/^\/social/.test(await page.evaluate(() => location.pathname)), `${onde}: o voltar seguinte sai do Social (nenhuma entrada órfã)`, await page.evaluate(() => location.pathname));
      });

      // singular e quem não tem ninguém para nomear
      await seguro('casos de borda', async () => {
        await irNoApp(page, '/social', 3000);
        await abrirMais(page, 'b3');
        await page.getByRole('dialog').getByRole('button', { name: /Quem curtiu de verdade · 1$/ }).click();
        await page.waitForTimeout(1100);
        const t3 = await page.getByRole('dialog', { name: 'Quem curtiu de verdade' }).innerText();
        confere(/1 das 921 curtidas veio de jogador\./.test(t3.replace(/\s+/g, ' ')) && !/e mais/.test(t3), `${onde}: com 1 jogador só, fala no singular e não promete "e mais"`, t3.slice(0, 160));
        await page.evaluate(() => history.back());
        await page.waitForTimeout(900);
        await abrirMais(page, 'b9');
        await page.getByRole('dialog').getByRole('button', { name: /Quem curtiu de verdade · 1$/ }).click();
        await page.waitForTimeout(1100);
        const t9 = (await page.getByRole('dialog', { name: 'Quem curtiu de verdade' }).innerText()).replace(/\s+/g, ' ');
        confere(/1 jogador sem perfil no Social/.test(t9) && (await page.locator('[data-quem-curtiu]').count()) === 0, `${onde}: quando ninguém tem perfil, a folha diz isso (sem nome inventado)`, t9.slice(0, 200));
        await page.evaluate(() => history.back());
        await page.waitForTimeout(900);
      });

      const e = semMidiaQuebrada(erros);
      confere(e.length === 0, `${onde}: sem erro no console`, e.slice(0, 3));
      await ctx.close();
    }
    for (const largura of LARGURAS.filter((l) => LARGURAS_LARGAS.includes(l))) {
      const { page, ctx } = await abrir(largura);
      await visivel(page.locator('[data-post-id]'), 5000);
      confere((await conferirLayoutLargo(page, { tela: '[data-tela="social"]' })).length === 0, `curtidas ${largura}: o Social no layout largo`);
      page.setDefaultTimeout(2500);
      try {
        await page.locator('article[data-post-id="b1"] [data-mais]').click();
        await page.waitForTimeout(600);
        await page.getByRole('dialog').getByRole('button', { name: /Quem curtiu de verdade · 9/ }).click();
        await page.waitForTimeout(1100);
        const d = await page.getByRole('dialog', { name: 'Quem curtiu de verdade' }).boundingBox();
        confere(!!d && d.width <= 561, `curtidas ${largura}: no layout largo a folha tem no máximo 560 px`, d);
      } catch (e) {
        confere(false, `curtidas ${largura}: a folha no layout largo — o passo quebrou`, String(e.message).split('\n')[0].slice(0, 110));
      }
      await ctx.close();
    }
  }

  // ───────────────────────── Task 10: a tela do post ─────────────────────────
  if (quer('post')) {
    const dadosPost = {
      ...DADOS_SOCIAL_4B,
      '/api/social/curtir': () => ({ ok: true, likes: 4183 }),
      '/api/social/repostar': () => ({ ok: true, repostou: true, reposts: 59 }),
      '/api/social/perfil': (req) => {
        const q = new URL(req.url()).searchParams;
        const p = PERFIS_4B.find((x) => x.artista === q.get('artista') && x.rede === q.get('rede'));
        if (!p) return { ok: false };
        return { ok: true, perfil: p, seguindoDigitado: 5, contagens: { posts: 12, seguidores: p.seguidores, seguindo: p.seguindo }, segue: false };
      },
      '/api/social/perfil/atividade': { ok: true, posts: [], respostas: [] },
    };
    const contarHistorico = (page) =>
      page.evaluate(() => {
        if (!window.__contaHist) {
          window.__contaHist = { push: 0, replace: 0 };
          const p = history.pushState.bind(history), r = history.replaceState.bind(history);
          history.pushState = (...a) => { window.__contaHist.push++; return p(...a); };
          history.replaceState = (...a) => { window.__contaHist.replace++; return r(...a); };
        }
      });
    const estado = (page) => page.evaluate(() => ({ push: (window.__contaHist || {}).push ?? -1, marcas: (history.state && history.state.__overlays ? history.state.__overlays.length : 0), pathname: location.pathname, tela: !!document.querySelector('[data-tela-post]'), dialogos: [...document.querySelectorAll('[role="dialog"]')].map((d) => d.getAttribute('aria-label')) }));
    const abrirTelaPeloMenu = async (page, id) => {
      await visivel(page.locator(`article[data-post-id="${id}"]`), 6000);
      await page.locator(`article[data-post-id="${id}"]`).scrollIntoViewIfNeeded();
      await page.locator(`article[data-post-id="${id}"] [data-mais]`).click();
      await page.waitForTimeout(600);
      await page.getByRole('dialog', { name: 'Opções do post' }).getByRole('button', { name: 'Abrir o post' }).click();
      await page.waitForTimeout(1100);
    };
    const voltar = async (page) => { await page.evaluate(() => history.back()); await page.waitForTimeout(1000); };
    const medirTela = (page) =>
      page.evaluate(() => {
        const t = document.querySelector('[data-tela-post]');
        if (!t) return null;
        const cx = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, dir: r.right, baixo: r.bottom }; };
        const foto = t.querySelector('[data-foto-post]');
        const mold = t.querySelector('[data-moldura-post]');
        const leg = t.querySelector('[data-legenda-post]');
        const trilho = t.querySelector('[data-trilho]');
        const reais = t.querySelector('[data-linha-reais]');
        return {
          tela: cx(t), topo: t.querySelector('h2')?.innerText.trim() ?? null,
          foto: cx(foto), fit: foto ? getComputedStyle(foto).objectFit : '', natural: foto ? { w: foto.naturalWidth, h: foto.naturalHeight } : null,
          mold: cx(mold), moldFundo: mold ? getComputedStyle(mold).backgroundColor : '',
          leg: cx(leg), legTxt: leg ? leg.innerText.replace(/\s+/g, ' ').trim() : '', legFundo: (() => { for (let e = leg; e; e = e.parentElement) { const b = getComputedStyle(e).backgroundColor; if (b && b !== 'rgba(0, 0, 0, 0)' && b !== 'transparent') return b; } return ''; })(),
          trilho: trilho ? { orient: trilho.getAttribute('data-trilho'), ...cx(trilho), acoes: [...trilho.querySelectorAll('[data-acao]')].map((b) => b.getAttribute('data-acao')) } : null,
          reais: reais ? { ...cx(reais), txt: reais.innerText.replace(/\s+/g, ' ').trim() } : null,
          vh: window.innerHeight, texto: t.innerText, reticencias: (t.innerText.match(/…/g) || []).length,
          estourou: [...t.querySelectorAll('*')].filter((e) => !e.children.length && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.tagName + ':' + (e.innerText || '').slice(0, 24)),
          sobreFoto: leg && mold ? (() => { const a = leg.getBoundingClientRect(), b = mold.getBoundingClientRect(); return a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5; })() : false,
        };
      });

    for (const largura of LARGURAS) {
      const { page, ctx, erros } = await abrir(largura, { dados: dadosPost });
      const onde = `post ${largura}`;
      page.setDefaultTimeout(2500);
      const seguro = async (nome, fn) => { try { await fn(); } catch (e) { confere(false, `${onde}: ${nome} — o passo quebrou`, String(e.message).split('\n')[0].slice(0, 110)); } };
      await visivel(page.locator('[data-post-id]'), 6000);
      await contarHistorico(page);

      // abrir pelo ⋯ TROCA a camada (mesma entrada) e um voltar devolve o feed
      await seguro('abrir pelo ⋯', async () => {
        await page.locator('article[data-post-id="b1"] [data-mais]').click();
        await page.waitForTimeout(600);
        const comMenu = await estado(page);
        await page.getByRole('dialog', { name: 'Opções do post' }).getByRole('button', { name: 'Abrir o post' }).click();
        await page.waitForTimeout(1100);
        const aberta = await estado(page);
        confere(aberta.tela && !aberta.dialogos.includes('Opções do post'), `${onde}: ⋯ › Abrir o post abre [data-tela-post] e o menu sai`, aberta);
        confere(aberta.marcas === 1 && aberta.push === comMenu.push, `${onde}: a tela REAPROVEITA a entrada do menu (nenhum pushState a mais)`, { comMenu, aberta });
        await voltar(page);
        const depois = await estado(page);
        confere(!depois.tela && depois.dialogos.length === 0 && depois.pathname === '/social' && depois.marcas === 0, `${onde}: UM voltar devolve o feed, sem passar pelo menu`, depois);
        await visivel(page.locator('article[data-post-id="b1"]'), 3000);
      });

      // a foto inteira, como foi enviada, nas quatro proporções
      for (const [id, nome, razao] of [['b1', '1:1', 1], ['b10', '4:5', 4 / 5], ['b11', '9:16', 9 / 16], ['b12', '16:9', 16 / 9]]) {
        await seguro(`foto ${nome}`, async () => {
          await abrirTelaPeloMenu(page, id);
          await page.waitForFunction(() => { const f = document.querySelector('[data-tela-post] [data-foto-post]'); return f && f.complete && f.naturalWidth > 0; }, null, { timeout: 4000 });
          const m = await medirTela(page);
          const f = m?.foto, mo = m?.mold;
          confere(!!f && !!mo && f.x >= mo.x - 1 && f.dir <= mo.dir + 1 && f.y >= mo.y - 1 && f.baixo <= mo.baixo + 1, `${onde}: foto ${nome} cabe dentro da moldura`, { f, mo });
          confere(m?.fit === 'contain', `${onde}: foto ${nome} usa object-fit: contain (nenhum lado cortado)`, m?.fit);
          confere(!!f && f.h <= m.vh * 0.7 + 1, `${onde}: foto ${nome} tem no máximo 70% da altura da tela`, { h: f?.h, max: m?.vh * 0.7 });
          // o conteúdo desenhado (contain) mantém a proporção original e aparece inteiro: cabe na caixa nas duas direções
          const k = m?.natural ? m.natural.w / m.natural.h : 0;
          confere(Math.abs(k - razao) < 0.02, `${onde}: foto ${nome} chegou na proporção que o jogador enviou`, { k, razao });
          if (f) {
            const cw = Math.min(f.w, f.h * k), ch = Math.min(f.h, f.w / k);
            confere(Math.abs(cw / ch - k) < 0.03 && cw <= f.w + 1 && ch <= f.h + 1, `${onde}: foto ${nome} é desenhada inteira na caixa (${Math.round(cw)}x${Math.round(ch)})`, { cw, ch, f });
          }
          confere(!!mo && m.moldFundo !== 'rgba(0, 0, 0, 0)' && m.moldFundo !== 'transparent', `${onde}: a moldura tem fundo sólido (superfície)`, m?.moldFundo);
          await voltar(page);
        });
      }

      // legenda inteira, hashtags, chão sólido, nada por cima da foto
      await seguro('legenda inteira', async () => {
        await abrirTelaPeloMenu(page, 'b2');
        const m = await medirTela(page);
        const n1024 = LEGENDA_1024.replace(/\s+/g, ' ').trim();
        confere(m.legTxt.includes(n1024.slice(0, 60)) && m.legTxt.includes(n1024.slice(-60)) && m.legTxt.length >= 1000, `${onde}: a legenda aparece INTEIRA (1024 caracteres)`, m.legTxt.length);
        confere(!m.sobreFoto && m.leg.y >= m.mold.baixo - 0.5, `${onde}: a legenda fica DEPOIS da foto, nada por cima dela`, { leg: m.leg, mold: m.mold });
        confere(m.legFundo !== '' && m.reticencias === 0 && m.estourou.length === 0, `${onde}: legenda em chão sólido, sem reticência, nada estoura`, { f: m.legFundo, r: m.reticencias, e: m.estourou });
        confere(m.topo === 'Post de Lumi Ray', `${onde}: o título é "Post de <autor>"`, m.topo);
        const sonda = await page.evaluate(SONDA, { raiz: '[data-tela-post]' });
        confere(sonda.alvos.length === 0 && sonda.cortes.length === 0 && sonda.lateral === 0, `${onde}: toda ação da tela tem 44 px efetivos e nada é cortado`, { a: sonda.alvos, c: sonda.cortes, l: sonda.lateral });
        confere(sonda.contraste.length === 0, `${onde}: contraste AA na tela do post`, sonda.contraste.slice(0, 4));
        await voltar(page);
        await abrirTelaPeloMenu(page, 'b1');
        const m1 = await medirTela(page);
        confere(m1.legTxt.includes('#VidroQuebrado'), `${onde}: a hashtag aparece na legenda`, m1.legTxt);
        await voltar(page);
      });

      // a linha da curtida real: frase, 44 px, abre a folha POR CIMA, voltar fecha só a folha
      await seguro('linha de curtidas reais', async () => {
        await irNoApp(page, '/social', 3000);
        await contarHistorico(page);
        await abrirTelaPeloMenu(page, 'b1');
        const m = await medirTela(page);
        confere(!!m.reais && /9 jogadores curtiram de verdade/.test(m.reais.txt) && /de 4\.182 no total/.test(m.reais.txt), `${onde}: a linha diz "9 jogadores curtiram de verdade — de 4.182 no total"`, m.reais?.txt);
        confere(!!m.reais && m.reais.h >= 43.5, `${onde}: a linha tem 44 px`, m.reais?.h);
        await page.locator('[data-tela-post] [data-linha-reais]').click();
        await page.waitForTimeout(1100);
        const sobre = await estado(page);
        confere(sobre.tela && sobre.dialogos.includes('Quem curtiu de verdade') && sobre.marcas === 2, `${onde}: a folha abre POR CIMA da tela do post (2 camadas)`, sobre);
        await voltar(page);
        const meio = await estado(page);
        confere(meio.tela && !meio.dialogos.includes('Quem curtiu de verdade') && meio.marcas === 1, `${onde}: um voltar fecha só a folha e a tela do post continua`, meio);
        // do ⋯ da tela: troca de camada na mesma entrada
        await page.locator('[data-tela-post] [data-mais-post]').click();
        await page.waitForTimeout(600);
        const comMenu = await estado(page);
        await page.getByRole('dialog', { name: 'Opções do post' }).getByRole('button', { name: /Quem curtiu de verdade · 9/ }).click();
        await page.waitForTimeout(1100);
        const viaMenu = await estado(page);
        confere(viaMenu.tela && viaMenu.dialogos.includes('Quem curtiu de verdade') && viaMenu.marcas === 2 && viaMenu.push === comMenu.push, `${onde}: do ⋯ da tela, a folha troca o menu na mesma entrada`, { comMenu, viaMenu });
        // tocar num jogador fecha a folha E a tela e abre o perfil; um voltar volta ao feed
        await page.getByRole('dialog', { name: 'Quem curtiu de verdade' }).locator('[data-quem-curtiu]').first().click();
        confere(await visivel(page.locator('main[data-tela="social-perfil"]'), 6000), `${onde}: tocar num jogador abre o perfil dele`);
        const noPerfil = await estado(page);
        confere(!noPerfil.tela && noPerfil.dialogos.length === 0, `${onde}: nem a folha nem a tela do post ficam abertas por baixo do perfil`, noPerfil);
        await voltar(page);
        const volta = await estado(page);
        // Entrada órfã da tela/folha ficaria por baixo do perfil: o voltar do perfil cairia nela (marcas > 0).
        confere(volta.pathname === '/social' && !volta.tela && volta.dialogos.length === 0 && volta.marcas === 0, `${onde}: um voltar do perfil cai no feed, sem entrada órfã da tela nem da folha`, volta);
      });

      // trilho deitado, mesmos 3 toques; curtir e repostar daqui chegam ao feed
      await seguro('trilho', async () => {
        await irNoApp(page, '/social', 3000);
        await abrirTelaPeloMenu(page, 'b1');
        const m = await medirTela(page);
        confere(m.trilho?.orient === 'rente' && m.trilho.acoes.join(',') === 'curtir,comentar,repostar' && m.trilho.w > m.trilho.h, `${onde}: o trilho está deitado, com curtir, comentar e repostar`, m.trilho);
        const curtir = page.locator('[data-tela-post] [data-acao="curtir"]');
        await curtir.click();
        await page.waitForTimeout(700);
        confere((await curtir.getAttribute('aria-pressed')) === 'true' && /4\.?183/.test((await curtir.innerText()).replace(/\s+/g, '')), `${onde}: curtir na tela marca e o número sobe 1`, await curtir.innerText());
        const repostar = page.locator('[data-tela-post] [data-acao="repostar"]');
        await repostar.click();
        await page.waitForTimeout(800);
        confere((await repostar.getAttribute('aria-pressed')) === 'true', `${onde}: repostar na tela marca o botão`);
        await voltar(page);
        const noFeed = page.locator('article[data-post-id="b1"] [data-acao="curtir"]');
        confere((await noFeed.getAttribute('aria-pressed')) === 'true' && /4\.?183/.test((await noFeed.innerText()).replace(/\s+/g, '')), `${onde}: ao voltar, o feed já mostra a curtida (4183)`, await noFeed.innerText());
        confere((await page.locator('article[data-post-id="b1"] [data-acao="repostar"]').getAttribute('aria-pressed')) === 'true', `${onde}: ao voltar, o feed já mostra o repost`);
      });

      // sem curtida de jogador, a linha some (e o item do ⋯ também)
      await seguro('linha some em zero', async () => {
        await irNoApp(page, '/social', 3000);
        await abrirTelaPeloMenu(page, 'b5');
        const m = await medirTela(page);
        confere(!!m && m.reais === null, `${onde}: no post sem curtida de jogador a linha NÃO existe`, m?.reais);
        await page.locator('[data-tela-post] [data-mais-post]').click();
        await page.waitForTimeout(600);
        const itens = await page.getByRole('dialog', { name: 'Opções do post' }).getByRole('button').allInnerTexts();
        confere(!itens.some((t) => /Quem curtiu/.test(t)), `${onde}: nem o ⋯ da tela oferece "Quem curtiu de verdade"`, itens);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(700);
        await voltar(page);
      });

      // carrossel e vídeo
      await seguro('carrossel e vídeo', async () => {
        await abrirTelaPeloMenu(page, 'b6');
        const c = await page.evaluate(() => { const t = document.querySelector('[data-tela-post]'); return t ? { n: t.querySelectorAll('[data-moldura-post] img').length, setas: t.querySelectorAll('[data-moldura-post] button[aria-label]').length } : null; });
        confere(!!c && c.n === 7, `${onde}: o carrossel traz as 7 fotos`, c);
        await voltar(page);
        await abrirTelaPeloMenu(page, 'b4');
        const botao = page.locator('[data-tela-post] button[aria-label="Abrir o vídeo em tela cheia"]');
        confere((await botao.count()) === 1, `${onde}: o vídeo tem o botão que abre o player de hoje`);
        await botao.click();
        await page.waitForTimeout(900);
        confere(await visivel(page.locator('[data-peca-social="tiktok"]'), 3000), `${onde}: o player de vídeo abre por cima da tela do post`);
        await voltar(page);
        const e2 = await estado(page);
        confere(e2.tela && (await page.locator('[data-peca-social="tiktok"]').count()) === 0, `${onde}: um voltar fecha só o player e a tela do post continua`, e2);
        await voltar(page);
      });

      // a mídia quebrada não derruba a tela
      await seguro('mídia quebrada', async () => {
        await abrirTelaPeloMenu(page, 'b7');
        const m = await medirTela(page);
        confere(!!m && m.legTxt.includes('Ensaio de ontem') && m.trilho?.acoes.length === 3, `${onde}: com a foto quebrada, a legenda e o trilho continuam`, m && { l: m.legTxt, t: m.trilho });
        await voltar(page);
      });

      const e = semMidiaQuebrada(erros);
      confere(e.length === 0, `${onde}: sem erro no console`, e.slice(0, 3));
      await ctx.close();
    }

    // a galeria do perfil: tocar no tile abre a tela do post; um voltar devolve o perfil
    for (const largura of LARGURAS) {
      const { page, ctx, erros } = await abrir(largura, { dados: dadosPost, rota: '/social/perfil/Kai%20Moreau?rede=Instagram' });
      const onde = `post ${largura}`;
      page.setDefaultTimeout(2500);
      try {
        await contarHistorico(page);
        confere(await visivel(page.locator('main[data-tela="social-perfil"] [data-tile]'), 6000), `${onde}: a galeria do perfil desenha tiles`);
        await page.locator('main[data-tela="social-perfil"] [data-tile]').first().scrollIntoViewIfNeeded();
        await page.waitForTimeout(300);
        const rolagemAntes = await page.evaluate(() => { const s = document.querySelector('#app-scroll'); return s ? s.scrollTop : window.scrollY; });
        await page.locator('main[data-tela="social-perfil"] [data-tile]').first().click();
        await page.waitForTimeout(1100);
        const a = await estado(page);
        confere(a.tela && a.marcas === 1, `${onde}: tocar no tile abre a tela do post (uma camada), não os comentários`, a);
        confere(a.dialogos.every((d) => !/Coment/.test(d)), `${onde}: o tile não abre mais a folha de comentários`, a.dialogos);
        await voltar(page);
        const b = await estado(page);
        const rolagemDepois = await page.evaluate(() => { const s = document.querySelector('#app-scroll'); return s ? s.scrollTop : window.scrollY; });
        confere(!b.tela && b.marcas === 0 && /perfil/.test(b.pathname), `${onde}: um voltar devolve o perfil`, b);
        confere(Math.abs(rolagemAntes - rolagemDepois) <= 1, `${onde}: o perfil volta na mesma rolagem`, { rolagemAntes, rolagemDepois });
        // a linha de curtida real também abre a folha daqui, por cima
        await page.locator('main[data-tela="social-perfil"] [data-tile]').first().click();
        await page.waitForTimeout(1100);
        await page.locator('[data-tela-post] [data-linha-reais]').click();
        await page.waitForTimeout(1100);
        const c = await estado(page);
        confere(c.tela && c.dialogos.includes('Quem curtiu de verdade') && c.marcas === 2, `${onde}: no perfil, a folha de curtidas abre por cima da tela do post`, c);
        await voltar(page);
        await voltar(page);
        const d = await estado(page);
        confere(!d.tela && d.dialogos.length === 0 && /perfil/.test(d.pathname), `${onde}: dois voltares fecham a folha e a tela, e o perfil continua`, d);
      } catch (e) {
        confere(false, `${onde}: galeria do perfil — o passo quebrou`, String(e.message).split('\n')[0].slice(0, 110));
      }
      const e = semMidiaQuebrada(erros);
      confere(e.length === 0, `${onde}: perfil sem erro no console`, e.slice(0, 3));
      await ctx.close();
    }

    // layout largo com a tela aberta
    for (const largura of LARGURAS.filter((l) => LARGURAS_LARGAS.includes(l))) {
      const { page, ctx } = await abrir(largura, { dados: dadosPost });
      page.setDefaultTimeout(2500);
      try {
        await abrirTelaPeloMenu(page, 'b1');
        confere((await conferirLayoutLargo(page, { tela: '[data-tela-post]' })).length === 0, `post ${largura}: a tela do post no layout largo`, await conferirLayoutLargo(page, { tela: '[data-tela-post]' }));
      } catch (e) {
        confere(false, `post ${largura}: layout largo — o passo quebrou`, String(e.message).split('\n')[0].slice(0, 110));
      }
      await ctx.close();
    }
  }
  // ───────────────────────── Task 11: o jogador escolhe o enquadramento (R9) ─────────────────────────
  if (quer('recorte')) {
    // Abre o composer do Beta pelo "+" da barra de identidade, escolhe a rede e anexa uma foto: é o caminho
    // que leva ao recorte. `versao` troca para provar que a versão ANTERIOR não ganhou nada disso.
    const abrirRecorte = async (largura, versao) => {
      const r = await abrir(largura, versao === 'beta' ? {} : { extra: { beta: { modo: 'todos', versao: 'anterior' } } });
      const { page } = r;
      const publicar = page.locator('[data-publicar]');
      if (await visivel(publicar, 4000)) await publicar.click();
      else await page.locator('button.fixed.size-14, [data-social-fab]').first().click();
      await page.waitForSelector('[data-peca-social="composer"]', { timeout: 10000 });
      await page.locator('[data-peca-social="composer"]').getByRole('button', { name: 'Instagram' }).click();
      await page.waitForTimeout(500);
      await page.locator('[data-peca-social="composer"] input[type=file]').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG });
      await page.waitForTimeout(1200);
      return r;
    };

    for (const largura of LARGURAS) {
      const onde = `recorte ${largura}`;
      const { page, ctx, erros } = await abrirRecorte(largura, 'beta');

      // 1. a fileira existe, com os três chips, texto inteiro e 44 px de toque
      const fileira = page.locator('[data-proporcoes]');
      confere(await visivel(fileira, 6000), `${onde}: o recorte oferece as proporções`);
      const chips = await page.locator('[data-proporcoes] [data-proporcao]').evaluateAll((els) =>
        els.map((e) => ({
          id: e.getAttribute('data-proporcao'),
          press: e.getAttribute('aria-pressed'),
          texto: e.innerText.trim(),
          corta: getComputedStyle(e).textOverflow === 'ellipsis' || e.scrollWidth > e.clientWidth + 1,
          alto: Math.round(e.getBoundingClientRect().height),
        })),
      );
      confere(chips.length === 3 && chips.map((c) => c.id).join(',') === '1x1,4x5,9x16', `${onde}: são três: 1x1, 4x5 e 9x16`, chips);
      confere(chips.length === 3 && chips.every((c) => c.texto && !c.corta), `${onde}: cada chip mostra o texto inteiro`, chips);

      // 2. começa no Quadrado (o enquadramento de hoje, para quem não escolhe nada)
      confere(chips.filter((c) => c.press === 'true').length === 1 && chips[0].press === 'true', `${onde}: começa marcado no Quadrado`, chips.map((c) => [c.id, c.press]));

      // 3. tocar em "Alto" muda a moldura para 9:16 na hora
      const razaoMoldura = () =>
        page.evaluate(() => {
          const m = document.querySelector('[data-moldura-recorte]');
          if (!m) return null;
          const r = m.getBoundingClientRect();
          return +(r.height / r.width).toFixed(3);
        });
      const antes = await razaoMoldura();
      confere(antes !== null && Math.abs(antes - 1) <= 0.05, `${onde}: a moldura começa quadrada`, antes);
      // Sem o chip, REPROVA em vez de abortar o roteiro inteiro com TimeoutError.
      const chipAlto = page.locator('[data-proporcao="9x16"]');
      if (await visivel(chipAlto, 3000)) {
        await chipAlto.click();
        await page.waitForTimeout(500);
        const depois = await razaoMoldura();
        confere(depois !== null && Math.abs(depois - 16 / 9) <= 0.08, `${onde}: tocar em Alto deixa a moldura 9:16 na hora`, { antes, depois });
        confere((await chipAlto.getAttribute('aria-pressed')) === 'true', `${onde}: o chip escolhido fica marcado`);
      } else {
        confere(false, `${onde}: tocar em Alto deixa a moldura 9:16 na hora`, 'o chip "Alto" não existe');
        confere(false, `${onde}: o chip escolhido fica marcado`, 'o chip "Alto" não existe');
      }

      // 4. "Usar original" continua lá (recorte nunca foi obrigatório)
      confere(await visivel(page.getByRole('button', { name: /Usar original/i }), 3000), `${onde}: "Usar original" continua oferecido`);

      // 5. um voltar fecha só o recorte: o composer continua aberto (R20)
      await page.evaluate(() => history.back());
      await page.waitForTimeout(1200);
      confere((await page.locator('[data-proporcoes]').count()) === 0, `${onde}: um voltar fecha o recorte`);
      confere(await visivel(page.locator('[data-peca-social="composer"]'), 3000), `${onde}: o composer continua aberto depois de fechar o recorte`);

      confere(semMidiaQuebrada(erros).length === 0, `${onde}: nenhum erro no console`, semMidiaQuebrada(erros));
      await ctx.close();
    }

    // 6. A PROVA de que a versão anterior não mudou: no composer dela não existe proporção nenhuma.
    {
      const onde = 'recorte anterior';
      const { page, ctx } = await abrirRecorte(390, 'anterior');
      confere((await page.locator('[data-proporcoes]').count()) === 0, `${onde}: a versão anterior NÃO tem a fileira de proporções`);
      confere(await visivel(page.getByRole('button', { name: /Usar original/i }), 4000), `${onde}: a versão anterior continua com "Usar original"`);
      await ctx.close();
    }
  }

  // ───────────────────────── Task 11b: Vídeos no computador (pedido do dono, 12/12) ─────────────────────────
  if (quer('videos-largo')) {
    // No celular a aba Vídeos está certa como está (tela cheia): o bloco PROVA que ela não muda. No computador o
    // vídeo tem de aparecer inteiro e centrado, com as ações ao lado — como no TikTok do navegador.
    const medir = (page) =>
      page.evaluate(() => {
        const cx = (r) => r.left + r.width / 2;
        const video = document.querySelector('[data-peca-social="tiktok"] video');
        const palco = document.querySelector('[data-palco-video]');
        const acoes = document.querySelector('[data-acoes-video]');
        const tela = document.querySelector('[data-peca-social="tiktok"]');
        const cx0 = (e) => (e ? { x: e.getBoundingClientRect().left, dir: e.getBoundingClientRect().right, y: e.getBoundingClientRect().top, baixo: e.getBoundingClientRect().bottom, w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height, c: cx(e.getBoundingClientRect()) } : null);
        const legenda = [...document.querySelectorAll('[data-peca-social="tiktok"] p, [data-peca-social="tiktok"] span')].find((e) => /Coreografia/.test(e.textContent || ''));
        return {
          video: cx0(video),
          ajuste: video ? getComputedStyle(video).objectFit : null,
          palco: cx0(palco),
          acoes: cx0(acoes),
          tela: cx0(tela),
          legenda: cx0(legenda?.closest('div') || legenda),
          janela: { w: window.innerWidth, h: window.innerHeight },
        };
      });

    for (const largura of LARGURAS) {
      const onde = `videos-largo ${largura}`;
      const { page, ctx, erros } = await abrir(largura);
      await page.getByRole('button', { name: 'Vídeos', exact: true }).click();
      await page.waitForTimeout(1500);
      const achou = await visivel(page.locator('[data-peca-social="tiktok"] video'), 8000);
      confere(achou, `${onde}: a aba Vídeos abre o visualizador`);
      if (!achou) { await ctx.close(); continue; }
      const m = await medir(page);

      if (largura < 1000) {
        // O CELULAR NÃO MUDA: vídeo cobrindo a tela inteira, recortado de propósito, como o dono aprovou.
        confere(m.ajuste === 'cover', `${onde}: no celular o vídeo continua preenchendo a tela (object-cover)`, m.ajuste);
        confere(!!m.video && !!m.tela && Math.abs(m.video.w - m.tela.w) <= 2 && Math.abs(m.video.h - m.tela.h) <= 2, `${onde}: no celular o vídeo ocupa a tela inteira`, { video: m.video, tela: m.tela });
      } else {
        // 1. o vídeo aparece INTEIRO, num palco 9:16 que cabe na altura
        confere(m.ajuste === 'contain', `${onde}: o vídeo aparece inteiro (object-contain), nunca cortado`, m.ajuste);
        confere(!!m.palco, `${onde}: existe o palco do vídeo`);
        confere(!!m.palco && Math.abs(m.palco.h / m.palco.w - 16 / 9) <= 0.03, `${onde}: o palco é 9:16`, m.palco && { w: m.palco.w, h: m.palco.h, razao: +(m.palco.h / m.palco.w).toFixed(3) });
        confere(!!m.palco && !!m.tela && m.palco.h <= m.tela.h + 1, `${onde}: o palco cabe na altura da tela`, { palco: m.palco && m.palco.h, tela: m.tela && m.tela.h });
        confere(!!m.video && !!m.palco && m.video.w <= m.palco.w + 1 && m.video.h <= m.palco.h + 1, `${onde}: o vídeo cabe dentro do palco (nenhum lado cortado)`, { video: m.video, palco: m.palco });

        // 2. o palco está centrado na área de conteúdo (à direita da lateral da casca)
        // O que fica centrado é o CONJUNTO palco + trilho de ações (é o que o TikTok do navegador faz: o vídeo não
        // fica no centro geométrico sozinho, o par é que fica). Medido pelo retângulo que vai da borda esquerda do
        // palco à borda direita das ações; o palco sozinho fica alguns pixels à esquerda, de propósito.
        const conjunto = m.palco && m.acoes ? (m.palco.x + m.acoes.dir) / 2 : null;
        confere(conjunto !== null && !!m.tela && Math.abs(conjunto - m.tela.c) <= 2, `${onde}: palco e ações, juntos, ficam centrados na área de conteúdo`, { conjunto, tela: m.tela && m.tela.c });

        // 3. as ações ficam AO LADO do palco, não coladas na borda da janela
        confere(!!m.acoes && !!m.palco && m.acoes.x >= m.palco.dir - 1 && m.acoes.x - m.palco.dir <= 24, `${onde}: as ações ficam ao lado do palco`, { acoes: m.acoes && m.acoes.x, palcoDir: m.palco && m.palco.dir });
        if (largura >= 1893) confere(!!m.acoes && m.janela.w - m.acoes.dir >= 48, `${onde}: as ações não ficam coladas na borda da janela`, { dir: m.acoes && m.acoes.dir, janela: m.janela.w });

        // 4. autor e legenda alinhados com a borda esquerda do palco
        confere(!!m.legenda && !!m.palco && Math.abs(m.legenda.x - m.palco.x) <= 18, `${onde}: autor e legenda acompanham o palco, não a borda da janela`, { legenda: m.legenda && m.legenda.x, palco: m.palco && m.palco.x });
      }

      // 5. as ações continuam com 44 px efetivos, em qualquer largura
      const toques = await page.locator('[data-peca-social="tiktok"] button[aria-label="Curtir"], [data-peca-social="tiktok"] button[aria-label="Descurtir"], [data-peca-social="tiktok"] button[aria-label="Comentários"], [data-peca-social="tiktok"] button[aria-label="Compartilhar"]').evaluateAll((els) =>
        els.map((e) => { const r = e.getBoundingClientRect(); return { rotulo: e.getAttribute('aria-label'), w: Math.round(r.width), h: Math.round(r.height) }; }),
      );
      confere(toques.length === 3 && toques.every((t) => t.w >= 43.5 && t.h >= 43.5), `${onde}: as três ações têm 44 px`, toques);

      // `conferirLayoutLargo` NÃO cabe aqui: ele cobra a coluna de conteúdo (`data-conteudo-beta`, máx. 1104 px
      // centrada), e o visualizador é camada sangrada de propósito, como no TikTok. O que vale no largo é o palco
      // centrado e o vídeo inteiro, medidos acima. O que se confere aqui é que nada rola de lado.
      if (largura >= 1000) {
        const rolaLado = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        confere(!rolaLado, `${onde}: nada rola de lado`);
      }
      confere(semMidiaQuebrada(erros).length === 0, `${onde}: nenhum erro no console`, semMidiaQuebrada(erros));
      await ctx.close();
    }
  }

  // ───────── Bug de 13/12: trocar de artista e não conseguir repostar ─────────
  // O dono: "quando mudo de artista, não consigo repostar. Só consigo repostar com o Matthew". A lista do
  // "Interagindo como" traz TODOS os artistas do jogador; repostar e seguir exigem um PERFIL de rede (o
  // servidor recusa sem ele). Quem não tinha perfil levava o aviso "Escolha um artista em Interagindo como" —
  // com um artista já escolhido. Aqui: a folha avisa ANTES, e o aviso do repost diz o que resolve.
  if (quer('sem-perfil')) {
    const onde = 'sem-perfil 390';
    const dados = { ...DADOS_SOCIAL_4B, '/api/artistas/meus-nomes': { success: true, data: ['Artista Teste', 'Rosa Sem Perfil'] } };
    const { page, ctx, erros } = await abrir(390, { dados });
    try {
      const pilula = page.locator('[data-interagindo-como]').first();
      await pilula.click();
      const folha = page.getByRole('dialog', { name: 'Interagir como' });
      confere(await visivel(folha, 4000), `${onde}: a pílula abre a folha "Interagir como"`);

      const linhaSem = folha.locator('li', { hasText: 'Rosa Sem Perfil' }).first();
      const tSem = await linhaSem.innerText().catch(() => '');
      confere(/sem perfil de rede/i.test(tSem), `${onde}: o artista sem perfil é MARCADO na folha, antes do toque`, tSem);
      const tCom = await folha.locator('li', { hasText: 'Artista Teste' }).first().innerText().catch(() => '');
      confere(!/sem perfil de rede/i.test(tCom), `${onde}: o artista COM perfil não leva a marca`, tCom);

      await linhaSem.locator('button').first().click();
      await page.waitForTimeout(900);
      const cartao = page.locator('article[data-post-id="b1"]');
      await cartao.scrollIntoViewIfNeeded();
      await cartao.locator('[data-acao="repostar"]').first().click();
      const aviso = page.locator('[data-sonner-toast]');
      confere(await visivel(aviso, 4000), `${onde}: tentar repostar sem perfil avisa`, await aviso.innerText().catch(() => ''));
      const texto = await aviso.innerText().catch(() => '');
      confere(/Rosa Sem Perfil/.test(texto), `${onde}: o aviso DIZ de quem é o problema`, texto);
      confere(/Perfis/.test(texto), `${onde}: o aviso diz o que fazer (criar perfil em Perfis)`, texto);
      confere(!/Escolha um artista/i.test(texto), `${onde}: o aviso NÃO manda escolher um artista já escolhido`, texto);

      confere(semMidiaQuebrada(erros).length === 0, `${onde}: nenhum erro no console`, semMidiaQuebrada(erros));
    } finally {
      await ctx.close();
    }
  }

} finally {
  await browser.close();
}

console.log(`\n${falhas ? 'FALHOU' : 'TUDO OK'} — ${total - falhas}/${total}`);
process.exit(falhas ? 1 : 0);
