// Explorar (grade em folha no lugar do "Redes ▾" no Feed do Beta). Blocos: botao, grade (Task 5); voltar, video, estados, bloco-incompleto, reserva (Task 6).
//   node scripts/navegador/social-explorar.mjs                  (BASE padrão :8799)
//   BLOCOS=botao node scripts/navegador/social-explorar.mjs     (um bloco só)
//   LARGURAS=320 BLOCOS=grade node scripts/navegador/social-explorar.mjs
import { carregarPlaywright, abrirPagina, irNoApp, BASE_PADRAO, conferirServidorNoDist } from './comum.mjs';
import { SONDA } from './sonda-ux.mjs';
import { DADOS_SOCIAL_EXPLORAR, POSTS_EXPLORAR, postsDoExplorar, IDS_NA_GRADE, IDS_DE_VIDEO, IDS_DE_CARROSSEL } from './dados-social-explorar.mjs';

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

/** Abre o `/social` no Beta, como jogador, com os dados do Explorar. O wrangler local reinicia sozinho: até 3 tentativas. */
async function abrir(largura, { dados = DADOS_SOCIAL_EXPLORAR, rota = '/social', ms = 3000, antes } = {}) {
  for (let vez = 1; ; vez++) {
    const r = await abrirPagina(browser, { largura, altura: 820, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta' }, dados, base: BASE });
    const pedidosDeVideo = [];
    r.page.on('request', (rq) => /\/api\/media\/video/.test(rq.url()) && pedidosDeVideo.push(rq.url()));
    r.pedidosDeVideo = pedidosDeVideo;
    if (antes) await antes(r.page);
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
// O 404 da imagem quebrada de propósito (x7) é o DADO do roteiro, não erro do app: todo outro erro de console continua reprovando.
const semMidiaQuebrada = (erros) => erros.filter((e) => !/imagem-que-nao-existe/.test(e));

const visivel = async (loc, ms = 5000) => {
  try {
    await loc.first().waitFor({ state: 'visible', timeout: ms });
    return true;
  } catch {
    return false;
  }
};

/** Medida de toque efetiva: varre a partir do centro enquanto `elementFromPoint` ainda acerta o elemento. */
const alvoEfetivo = (page, seletor) =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cx = Math.min(Math.max(r.left + r.width / 2, 0.5), innerWidth - 0.5);
    const cy = Math.min(Math.max(r.top + r.height / 2, 0.5), innerHeight - 0.5);
    const acerta = (x, y) => {
      const h = document.elementFromPoint(x, y);
      return !!h && (h === el || el.contains(h));
    };
    if (!acerta(cx, cy)) return { larg: 0, alto: 0 };
    const varre = (dx, dy) => {
      let d = 0;
      while (d < 80 && acerta(cx + dx * (d + 0.5), cy + dy * (d + 0.5))) d += 0.5;
      return d;
    };
    return { larg: varre(-1, 0) + varre(1, 0), alto: varre(0, -1) + varre(0, 1) };
  }, seletor);

/** Caixas dos tiles da grade, na ordem do DOM, mais o retângulo da própria grade e o respiro entre células. */
const medirGrade = (page) =>
  page.evaluate(() => {
    const grade = document.querySelector('[data-grade-explorar]');
    if (!grade) return null;
    const cx = (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height };
    };
    const gap = parseFloat(getComputedStyle(grade).columnGap) || 0;
    return {
      grade: cx(grade),
      gap,
      tiles: [...grade.querySelectorAll('[data-tile]')].map((t) => ({
        id: t.getAttribute('data-post-id'),
        rede: t.getAttribute('data-rede'),
        grande: t.getAttribute('data-grande') === 'true',
        play: !!t.querySelector('[data-marca="play"]'),
        fotos: !!t.querySelector('[data-marca="fotos"]'),
        temVideo: !!t.querySelector('video'),
        ...cx(t),
      })),
      videosNaGrade: grade.querySelectorAll('video').length,
    };
  });

/**
 * Sonda de buraco: varre o retângulo da grade com passo de MEIA CÉLULA pequena; todo ponto tem de cair dentro de algum tile
 * (a caixa de cada tile engordada pela metade do respiro, que é o que sobra legitimamente entre duas células).
 * Roda sobre as caixas medidas (não precisa de `elementFromPoint`): é geometria pura.
 */
function buracos(m) {
  const { grade, gap, tiles } = m;
  if (!tiles.length) return [{ x: grade.x, y: grade.y }];
  const menor = Math.min(...tiles.map((t) => t.w));
  const passo = menor / 2;
  const f = gap / 2 + 0.01;
  const furos = [];
  for (let y = grade.y + 1; y < grade.y + grade.h; y += passo) {
    for (let x = grade.x + 1; x < grade.x + grade.w; x += passo) {
      const coberto = tiles.some((t) => x >= t.x - f && x <= t.x + t.w + f && y >= t.y - f && y <= t.y + t.h + f);
      if (!coberto) furos.push({ x: Math.round(x), y: Math.round(y) });
    }
  }
  return furos;
}

try {
  // ───────────────────────── botão "Explorar" no lugar do "Redes ▾" ─────────────────────────
  if (quer('botao')) {
    for (const largura of LARGURAS) {
      const { page, ctx, erros } = await abrir(largura);
      const onde = `botao ${largura}`;
      try {
        const botao = page.locator('[data-explorar]');
        confere(await visivel(botao), `${onde}: existe [data-explorar] no Feed`);
        const rotulo = ((await botao.first().innerText().catch(() => '')) || '').replace(/\s+/g, ' ').trim();
        confere(rotulo === 'Explorar', `${onde}: o texto do botão é "Explorar"`, rotulo);
        confere(!/[…]|\.\.\./.test(rotulo), `${onde}: nenhum "…" no rótulo`, rotulo);
        confere((await page.locator('[data-filtro-redes]').count()) === 0, `${onde}: não existe [data-filtro-redes]`);
        confere(!/\bRedes\b/.test(await page.locator('main[data-tela="social"]').innerText()), `${onde}: a palavra "Redes" saiu da tela`);
        const alvo = await alvoEfetivo(page, '[data-explorar]');
        confere(!!alvo && alvo.larg >= 43.5 && alvo.alto >= 43.5, `${onde}: alvo efetivo do botão >= 44 px`, alvo);
        const caixa = await page.evaluate(() => {
          const b = document.querySelector('[data-explorar]');
          if (!b) return null;
          const r = b.getBoundingClientRect();
          const rotuloEl = b.querySelector('span');
          const rr = rotuloEl?.getBoundingClientRect();
          return { esq: r.left, dir: r.right, rotuloEsq: rr?.left, rotuloDir: rr?.right, icone: !!b.querySelector('svg.shrink-0'), padEsq: parseFloat(getComputedStyle(b).paddingLeft) };
        });
        confere(!!caixa && caixa.padEsq >= 4 && caixa.rotuloEsq >= caixa.esq && caixa.rotuloDir <= caixa.dir, `${onde}: texto dentro do botão, com padding real`, caixa);
        confere(!!caixa?.icone, `${onde}: o ícone tem shrink-0`, caixa);
        confere(semMidiaQuebrada(erros).length === 0, `${onde}: nenhum erro no console`, semMidiaQuebrada(erros));
      } finally {
        await ctx.close();
      }
    }
  }

  // ───────────────────────── a grade dentro da folha ─────────────────────────
  if (quer('grade')) {
    for (const largura of LARGURAS) {
      const { page, ctx, erros, pedidosDeVideo } = await abrir(largura);
      const onde = `grade ${largura}`;
      try {
        if (!(await visivel(page.locator('[data-explorar]'), 4000))) {
          confere(false, `${onde}: [data-explorar] não existe para abrir a folha`);
          continue;
        }
        // O Feed por baixo desenha <video> dos posts de vídeo (PostCard) e já pediu o dele: só contam os pedidos DEPOIS de abrir a folha.
        pedidosDeVideo.length = 0;
        await page.locator('[data-explorar]').first().click();
        confere(await visivel(page.locator('[role="dialog"][aria-label="Explorar"] [data-grade-explorar]'), 6000), `${onde}: a folha abre com a grade`);
        await page.waitForTimeout(900); // a folha termina a entrada
        const m = await medirGrade(page);
        confere(!!m, `${onde}: a grade foi medida`);
        if (!m) continue;

        // 1. quem entra
        const ids = m.tiles.map((t) => t.id);
        confere(m.tiles.length === 12, `${onde}: a grade tem 12 tiles (os 15 menos Story, sem-mídia e Twitter)`, { n: m.tiles.length, ids });
        confere(JSON.stringify(ids) === JSON.stringify(IDS_NA_GRADE), `${onde}: os tiles são os esperados, do mais novo ao mais antigo`, ids);
        confere(m.tiles.every((t) => t.rede !== 'Twitter'), `${onde}: nenhum tile do Twitter`);
        confere(!ids.includes('s1') && !ids.includes('n1') && !ids.includes('t1'), `${onde}: Story, sem-mídia e Twitter ficam de fora`, ids);

        // 2. no esquadro (a grande também), com 2 grandes em 12 tiles
        const tortos = m.tiles.filter((t) => Math.abs(t.w - t.h) >= 1.5);
        confere(tortos.length === 0, `${onde}: toda célula está no esquadro (|largura - altura| < 1,5 px)`, tortos.map((t) => ({ id: t.id, w: t.w, h: t.h })));
        const grandes = m.tiles.filter((t) => t.grande);
        const pequenas = m.tiles.filter((t) => !t.grande);
        confere(grandes.length === 2, `${onde}: 2 células grandes em 12 tiles`, grandes.map((t) => t.id));
        const dobro = grandes.filter((g) => Math.abs(g.w - (2 * pequenas[0].w + m.gap)) < 1.5);
        confere(dobro.length === grandes.length, `${onde}: a grande mede 2 células + o respiro`, grandes.map((t) => ({ id: t.id, w: t.w })));
        confere(JSON.stringify(grandes.map((t) => t.id)) === JSON.stringify(['x1', 'x8']), `${onde}: a grande é a 1ª do bloco par e a 2ª do ímpar`, grandes.map((t) => t.id));

        // 3. zero buraco
        const furos = buracos(m);
        confere(furos.length === 0, `${onde}: zero buraco na grade (passo de meia célula, descontado o respiro)`, furos.slice(0, 5));

        // 4. marcas
        const semPlay = IDS_DE_VIDEO.filter((id) => !m.tiles.find((t) => t.id === id)?.play);
        confere(semPlay.length === 0, `${onde}: os 3 posts de vídeo têm a marca de play`, semPlay);
        const playsDemais = m.tiles.filter((t) => t.play && !IDS_DE_VIDEO.includes(t.id));
        confere(playsDemais.length === 0, `${onde}: nenhum outro tile leva a marca de play`, playsDemais.map((t) => t.id));
        const semFotos = IDS_DE_CARROSSEL.filter((id) => !m.tiles.find((t) => t.id === id)?.fotos);
        confere(semFotos.length === 0, `${onde}: o carrossel tem a marca de fotos empilhadas`, semFotos);
        const fotosDemais = m.tiles.filter((t) => t.fotos && !IDS_DE_CARROSSEL.includes(t.id));
        confere(fotosDemais.length === 0, `${onde}: nenhum outro tile leva a marca de fotos`, fotosDemais.map((t) => t.id));

        // 5. a regra de ouro: a grade NUNCA desenha <video>; o quadro vem do CDN, não do nosso Worker
        confere(m.videosNaGrade === 0, `${onde}: nenhum <video> dentro da grade`, m.videosNaGrade);
        confere((await page.locator('[role="dialog"][aria-label="Explorar"] video').count()) === 0, `${onde}: nenhum <video> dentro da folha`);
        confere(pedidosDeVideo.length === 0, `${onde}: nenhum pedido a /api/media/video (o Worker não serve quadro)`, pedidosDeVideo);

        // 6. imagem que não carrega: gradiente com o nome do artista, nunca buraco
        const reserva = await page.evaluate(() => {
          const t = document.querySelector('[data-grade-explorar] [data-tile][data-post-id="x7"]');
          return t ? { texto: (t.innerText || '').replace(/\s+/g, ' ').trim(), fundo: getComputedStyle(t).backgroundImage.slice(0, 20) } : null;
        });
        confere(reserva?.texto.includes('Lumi Ray') && reserva.fundo.startsWith('linear-gradient'), `${onde}: a imagem quebrada cai no gradiente com o nome do artista`, reserva);

        // 7. toque e texto
        const sonda = await page.evaluate(SONDA, { raiz: '[role="dialog"][aria-label="Explorar"]', centralizar: true });
        confere(sonda.alvos.length === 0, `${onde}: todo alvo de toque da folha >= 44 px`, sonda.alvos);
        confere(sonda.cortes.length === 0, `${onde}: zero texto cortado com "…"`, sonda.cortes);
        confere(sonda.lateral <= 0, `${onde}: sem rolagem lateral`, sonda.lateral);
        const rotulos = await page.locator('[data-grade-explorar] [data-tile]').evaluateAll((l) => l.map((b) => b.getAttribute('aria-label')));
        confere(rotulos.every((r) => /^Abrir o post de .+/.test(r || '')), `${onde}: todo tile tem aria-label "Abrir o post de ..."`, rotulos);

        confere(semMidiaQuebrada(erros).length === 0, `${onde}: nenhum erro no console`, semMidiaQuebrada(erros));
      } finally {
        await ctx.close();
      }
    }
  }
  // ───────────────────────── voltar: uma camada por vez ─────────────────────────
  if (quer('voltar')) {
    for (const largura of LARGURAS) {
      const { page, ctx, erros } = await abrir(largura);
      const onde = `voltar ${largura}`;
      try {
        if (!(await visivel(page.locator('[data-explorar]'), 4000))) {
          confere(false, `${onde}: [data-explorar] não existe para abrir a folha`);
          continue;
        }
        const urlFeed = page.url();
        const tamAntes = await page.evaluate(() => history.length);
        await page.locator('[data-explorar]').first().click();
        confere(await visivel(page.locator('[role="dialog"][aria-label="Explorar"] [data-grade-explorar] [data-tile]'), 6000), `${onde}: a folha abre com a grade`);
        await page.waitForTimeout(700);
        const tamFolha = await page.evaluate(() => history.length);
        confere(tamFolha === tamAntes + 1, `${onde}: abrir a folha empurra UMA entrada no histórico`, { tamAntes, tamFolha });

        // folha -> Feed
        await page.goBack();
        await page.waitForTimeout(700);
        confere((await page.locator('[role="dialog"][aria-label="Explorar"]').count()) === 0, `${onde}: voltar fecha a folha`);
        confere(page.url() === urlFeed && (await visivel(page.locator('main[data-tela="social"] [data-explorar]'), 3000)), `${onde}: o Feed continua na tela (mesma URL, botão Explorar visível)`, page.url());

        // grade -> post -> grade -> Feed
        await page.locator('[data-explorar]').first().click();
        await page.locator('[role="dialog"][aria-label="Explorar"] [data-tile]').first().waitFor({ state: 'visible', timeout: 6000 });
        await page.waitForTimeout(700);
        await page.locator('[role="dialog"][aria-label="Explorar"] [data-tile][data-post-id="x2"]').click();
        confere(await visivel(page.locator('[data-tela-post]'), 6000), `${onde}: tocar no tile abre o post`);
        await page.waitForTimeout(700);
        await page.goBack();
        await page.waitForTimeout(700);
        confere((await page.locator('[data-tela-post]').count()) === 0, `${onde}: voltar fecha SÓ o post`);
        confere(await visivel(page.locator('[role="dialog"][aria-label="Explorar"] [data-grade-explorar] [data-tile]'), 3000), `${onde}: a grade continua aberta embaixo do post`);
        await page.goBack();
        await page.waitForTimeout(700);
        confere((await page.locator('[role="dialog"][aria-label="Explorar"]').count()) === 0, `${onde}: voltar de novo fecha a grade`);
        confere(page.url() === urlFeed, `${onde}: de volta no Feed`, page.url());
        // sem entrada órfã: mais um voltar sai do Social de verdade (para a tela de antes do roteiro), não cai numa entrada sobrando
        await page.goBack();
        await page.waitForTimeout(700);
        confere(new URL(page.url()).pathname === '/notificacoes', `${onde}: sem entrada órfã (mais um voltar sai do Social)`, page.url());
        confere(semMidiaQuebrada(erros).length === 0, `${onde}: nenhum erro no console`, semMidiaQuebrada(erros));
      } finally {
        await ctx.close();
      }
    }
  }

  // ───────────────────────── a trava do custo: nenhum <video>, nenhum pedido ao nosso Worker ─────────────────────────
  if (quer('video')) {
    for (const largura of LARGURAS) {
      const { page, ctx, erros, pedidosDeVideo } = await abrir(largura);
      const onde = `video ${largura}`;
      try {
        if (!(await visivel(page.locator('[data-explorar]'), 4000))) {
          confere(false, `${onde}: [data-explorar] não existe para abrir a folha`);
          continue;
        }
        pedidosDeVideo.length = 0; // o Feed por baixo desenha os <video> dele; só conta o que vem depois de abrir a folha
        await page.locator('[data-explorar]').first().click();
        await page.locator('[data-grade-explorar] [data-tile]').first().waitFor({ state: 'visible', timeout: 6000 });
        await page.waitForTimeout(1500); // dá tempo de qualquer <video preload="metadata"> pedir o dele
        const n = await page.evaluate(() => document.querySelectorAll('[data-grade-explorar] video').length);
        const tiles = await page.locator('[data-grade-explorar] [data-tile]').count();
        confere(tiles === 12, `${onde}: a grade tem os 12 tiles (3 deles de vídeo)`, tiles);
        confere(n === 0, `${onde}: document.querySelectorAll('[data-grade-explorar] video').length === 0`, n);
        confere(pedidosDeVideo.length === 0, `${onde}: nenhum pedido a /api/media/video depois de abrir a folha`, pedidosDeVideo);
        confere(semMidiaQuebrada(erros).length === 0, `${onde}: nenhum erro no console`, semMidiaQuebrada(erros));
      } finally {
        await ctx.close();
      }
    }
  }

  // ─────────── tela cheia: o visualizador abre a PARTIR da grade, não só do Feed ───────────
  // Achado pela revisão (14/12): a folha entregava o ctx cru da SocialBeta, cujo abrirTikTok/abrirFoto
  // são vazios — então o botão "Abrir o vídeo em tela cheia" da TelaPost não fazia nada quando o post
  // vinha do Explorar. É justo o caminho do TikTok, que o dono pediu.
  if (quer('tela-cheia')) {
    for (const largura of LARGURAS) {
      const { page, ctx, erros } = await abrir(largura);
      const onde = `tela-cheia ${largura}`;
      try {
        if (!(await visivel(page.locator('[data-explorar]'), 4000))) {
          confere(false, `${onde}: [data-explorar] não existe para abrir a folha`);
          continue;
        }
        await page.locator('[data-explorar]').first().click();
        await page.locator('[data-grade-explorar] [data-tile]').first().waitFor({ state: 'visible', timeout: 6000 });
        // x8 é o post do TikTok (vídeo).
        await page.locator('[data-grade-explorar] [data-tile][data-post-id="x8"]').click();
        const abriuPost = await visivel(page.locator('[data-tela-post]'), 5000);
        confere(abriuPost, `${onde}: tocar no tile do TikTok abre a tela do post`);
        if (!abriuPost) continue;
        const botao = page.locator('[data-tela-post] [aria-label="Abrir o vídeo em tela cheia"]');
        confere(await visivel(botao, 4000), `${onde}: a tela do post tem o botão de tela cheia`);
        await botao.first().click();
        confere(await visivel(page.locator('[data-peca-social="tiktok"]'), 5000), `${onde}: o visualizador de vídeo abre a partir da grade`);
        confere(semMidiaQuebrada(erros).length === 0, `${onde}: nenhum erro no console`, semMidiaQuebrada(erros));
      } finally {
        await ctx.close();
      }
    }
  }

  // ───────────────────────── estados: carregando, vazio, erro ─────────────────────────
  if (quer('estados')) {
    const so = (page, comoResponder) =>
      // só o pedido do Explorar (traz `redes=`); o Feed continua com os dados normais
      page.route('**/api/social/posts*', (r) => (new URL(r.request().url()).searchParams.get('redes') ? comoResponder(r) : r.fallback()));
    const json = (r, corpo) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(corpo) });
    for (const largura of LARGURAS) {
      const onde = `estados ${largura}`;
      const comRota = async (resposta, ms = 3000) => {
        const r = await abrir(largura, { antes: (page) => so(page, resposta), ms });
        return r;
      };
      // 1. página vazia MAS com próxima página: é "carregando", nunca o vazio
      {
        const { page, ctx } = await comRota((r) => {
          const cursor = new URL(r.request().url()).searchParams.get('cursor');
          if (!cursor) return json(r, { itens: [], proximoCursor: '1:2' });
          return new Promise(() => {}); // a página seguinte nunca responde: o app fica esperando por ela
        });
        try {
          if (!(await visivel(page.locator('[data-explorar]'), 4000))) {
            confere(false, `${onde}: [data-explorar] não existe`);
          } else {
            await page.locator('[data-explorar]').first().click();
            await page.locator('[role="dialog"][aria-label="Explorar"]').waitFor({ state: 'visible', timeout: 6000 });
            await page.waitForTimeout(1500);
            const texto = await page.locator('[role="dialog"][aria-label="Explorar"]').innerText();
            confere(!/Nada para explorar ainda/.test(texto), `${onde}: com proximoCursor "1:2" a folha NÃO mostra o vazio`, texto);
            confere(/carregando/i.test(texto), `${onde}: com proximoCursor "1:2" a folha mostra "carregando"`, texto);
            confere((await page.locator('[role="dialog"][aria-label="Explorar"] [role="alert"]').count()) === 0, `${onde}: e não mostra erro`);
          }
        } finally {
          await ctx.close();
        }
      }
      // 2. página vazia e SEM próxima: aí sim o vazio
      {
        const { page, ctx } = await comRota((r) => json(r, { itens: [], proximoCursor: null }));
        try {
          if (!(await visivel(page.locator('[data-explorar]'), 4000))) {
            confere(false, `${onde}: [data-explorar] não existe`);
          } else {
            await page.locator('[data-explorar]').first().click();
            confere(await visivel(page.getByText('Nada para explorar ainda'), 6000), `${onde}: com proximoCursor null a folha mostra o vazio`);
            confere((await page.locator('[role="dialog"][aria-label="Explorar"] [data-tile]').count()) === 0, `${onde}: e nenhum tile`);
          }
        } finally {
          await ctx.close();
        }
      }
      // 3. erro 500: mensagem + "Tentar de novo", que refaz o pedido e abre a grade
      {
        let falhar = true;
        let pedidos = 0;
        const { page, ctx } = await comRota((r) => {
          pedidos++;
          if (falhar) return r.fulfill({ status: 500, contentType: 'application/json', body: '{"erro":"x"}' });
          return r.fallback();
        });
        try {
          if (!(await visivel(page.locator('[data-explorar]'), 4000))) {
            confere(false, `${onde}: [data-explorar] não existe`);
          } else {
            await page.locator('[data-explorar]').first().click();
            const botao = page.getByRole('button', { name: 'Tentar de novo' });
            confere(await visivel(botao, 8000), `${onde}: com 500 a folha mostra o erro com "Tentar de novo"`);
            confere(await visivel(page.getByText('Não deu para carregar o Explorar.'), 2000), `${onde}: a mensagem de erro aparece`);
            const alvo = await alvoEfetivo(page, '[role="dialog"][aria-label="Explorar"] [role="alert"] button');
            confere(!!alvo && alvo.larg >= 43.5 && alvo.alto >= 43.5, `${onde}: alvo efetivo do "Tentar de novo" >= 44 px`, alvo);
            falhar = false;
            const antes = pedidos;
            await botao.first().click();
            confere(await visivel(page.locator('[role="dialog"][aria-label="Explorar"] [data-grade-explorar] [data-tile]'), 6000), `${onde}: "Tentar de novo" refaz o pedido e a grade aparece`);
            confere(pedidos > antes, `${onde}: o toque refez o pedido`, { antes, pedidos });
          }
        } finally {
          await ctx.close();
        }
      }
    }
  }

  // ───────────────────────── bloco incompleto (4, 7 e 13 posts): sem buraco e sem célula esticada ─────────────────────────
  if (quer('bloco-incompleto')) {
    const mais = (n) => {
      const lista = POSTS_EXPLORAR.slice(0, 12).map((p) => ({ ...p }));
      for (let k = 13; lista.length < n; k++) lista.push({ ...POSTS_EXPLORAR[0], id: `x${k}`, autor: 'Oruã', data: new Date(Date.parse(POSTS_EXPLORAR[11].data) - (k - 12) * 600_000).toISOString() });
      return lista.slice(0, n);
    };
    for (const largura of LARGURAS) {
      for (const n of [4, 7, 13]) {
        const lista = mais(n);
        const dados = { ...DADOS_SOCIAL_EXPLORAR, '/api/social/posts': (req) => postsDoExplorar(req, lista) };
        const { page, ctx, erros } = await abrir(largura, { dados });
        const onde = `bloco-incompleto ${largura} (${n} posts)`;
        try {
          if (!(await visivel(page.locator('[data-explorar]'), 4000))) {
            confere(false, `${onde}: [data-explorar] não existe`);
            continue;
          }
          await page.locator('[data-explorar]').first().click();
          await page.locator('[role="dialog"][aria-label="Explorar"] [data-grade-explorar] [data-tile]').first().waitFor({ state: 'visible', timeout: 6000 });
          await page.waitForTimeout(900);
          const m = await medirGrade(page);
          confere(!!m && m.tiles.length === n, `${onde}: a grade tem os ${n} tiles`, m?.tiles.length);
          if (!m) continue;
          const tortos = m.tiles.filter((t) => Math.abs(t.w - t.h) >= 1.5);
          confere(tortos.length === 0, `${onde}: toda célula no esquadro (nenhuma esticada)`, tortos.map((t) => ({ id: t.id, w: t.w, h: t.h })));
          const esperadas = n >= 13 ? ['x1', 'x8'] : n >= 7 ? ['x1'] : [];
          const grandes = m.tiles.filter((t) => t.grande).map((t) => t.id);
          confere(JSON.stringify(grandes) === JSON.stringify(esperadas), `${onde}: grandes só nos blocos completos`, grandes);
          // buraco: nas fileiras de cima tudo é coberto; na última, as células começam à esquerda e seguem coladas
          const topoUltima = Math.max(...m.tiles.map((t) => t.y));
          const furos = buracos({ ...m, grade: { ...m.grade, h: topoUltima - m.grade.y - 0.5 } });
          confere(furos.length === 0, `${onde}: zero buraco nas fileiras de cima`, furos.slice(0, 5));
          const ultima = m.tiles.filter((t) => t.y >= topoUltima - 1.5).sort((a, b) => a.x - b.x);
          const colado = ultima.every((t, k) => Math.abs(t.x - (m.grade.x + k * (ultima[0].w + m.gap))) < 1.5);
          confere(colado, `${onde}: a última fileira começa à esquerda, sem vazio entre as células`, ultima.map((t) => ({ id: t.id, x: Math.round(t.x) })));
          confere(m.tiles.every((t) => t.x >= m.grade.x - 0.5 && t.x + t.w <= m.grade.x + m.grade.w + 0.5), `${onde}: nenhuma célula passa da borda da grade`);
          confere(semMidiaQuebrada(erros).length === 0, `${onde}: nenhum erro no console`, semMidiaQuebrada(erros));
        } finally {
          await ctx.close();
        }
      }
    }
  }

  // ───────────────────────── reserva: imagem que nunca carrega ─────────────────────────
  if (quer('reserva')) {
    for (const largura of LARGURAS) {
      const { page, ctx, erros } = await abrir(largura);
      const onde = `reserva ${largura}`;
      try {
        if (!(await visivel(page.locator('[data-explorar]'), 4000))) {
          confere(false, `${onde}: [data-explorar] não existe`);
          continue;
        }
        await page.locator('[data-explorar]').first().click();
        await page.locator('[data-grade-explorar] [data-tile]').first().waitFor({ state: 'visible', timeout: 6000 });
        await page.waitForTimeout(1500); // a imagem quebrada tem de falhar e cair na reserva
        const r = await page.evaluate(() => {
          const t = document.querySelector('[data-grade-explorar] [data-tile][data-post-id="x7"]');
          const ok = document.querySelector('[data-grade-explorar] [data-tile][data-post-id="x6"]');
          if (!t) return null;
          const caixa = t.getBoundingClientRect();
          const vizinha = ok?.getBoundingClientRect();
          const nome = [...t.querySelectorAll('span')].find((s) => s.textContent.trim() === 'Lumi Ray');
          const nr = nome?.getBoundingClientRect();
          return {
            w: caixa.width, h: caixa.height, wVizinha: vizinha?.width, hVizinha: vizinha?.height,
            fundo: getComputedStyle(t).backgroundImage.slice(0, 16),
            imgQuebrada: !!t.querySelector('img'),
            nomeDentro: !!nr && nr.left >= caixa.left - 0.5 && nr.right <= caixa.right + 0.5 && nr.top >= caixa.top - 0.5 && nr.bottom <= caixa.bottom + 0.5,
            nomeVisivel: !!nr && nr.width > 0 && nr.height > 0,
          };
        });
        confere(!!r, `${onde}: o tile da imagem quebrada existe`);
        if (!r) continue;
        confere(r.fundo.startsWith('linear-gradient'), `${onde}: o fundo do tile é o gradiente do artista`, r.fundo);
        confere(r.nomeVisivel && r.nomeDentro, `${onde}: o nome "Lumi Ray" aparece sobre o gradiente, dentro do tile`, r);
        confere(!r.imgQuebrada, `${onde}: nenhuma imagem quebrada (ícone de foto rasgada) à mostra`, r);
        confere(Math.abs(r.w - r.wVizinha) < 1.5 && Math.abs(r.h - r.hVizinha) < 1.5 && r.h > 20, `${onde}: a área do tile não colapsa (mesmo tamanho da célula vizinha)`, r);
        confere(semMidiaQuebrada(erros).length === 0, `${onde}: nenhum erro de console além do 404 proposital`, semMidiaQuebrada(erros));
      } finally {
        await ctx.close();
      }
    }
  }
} finally {
  await browser.close();
}

console.log(`\n${falhas ? 'FALHOU' : 'TUDO OK'} — ${total - falhas}/${total}`);
process.exit(falhas ? 1 : 0);
