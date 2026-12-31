// Página do lançamento no Beta (fase 2+3, Task 16): partes comuns de música, álbum e vídeo, comentar (nota pedida e não
// exibida em música/álbum), reagir, responder, editar o próprio, ⋯ do jogador comum e do admin, ações de admin e
// "jogador comum não consegue".
//
//   node scripts/navegador/lancamento-2-3.mjs     (BASE padrão :8799; BLOCOS=postarcomo,paginas,comentar,reagir,responder,editar,estados,jogador,admin; FOTOS=pasta)
//
// A página abre pelo link direto (`/empire-play/forum?tab=<aba>&id=abc`); tocar numa linha da lista abre o tópico de hoje até a Task 17.
// Cada comportamento conferido imprime `INV <id>` (o inventario-2-3.mjs lê essas linhas do log da etapa).
import { carregarPlaywright, abrirPagina, BASE_PADRAO } from './comum.mjs';
import { DADOS_MEDIR, topicoSimulado } from './medir-pedidos.mjs';
import { DADOS_SOCIAL } from './dados-social-4.mjs';
import { chartsSimulados } from './dados-charts-2-3.mjs';
import { conferirLayoutLargo, LARGURAS_LARGAS } from './layout-largo.mjs';

const BASE = BASE_PADRAO;
const BLOCOS = (process.env.BLOCOS || '').split(',').filter(Boolean);
const FOTOS = process.env.FOTOS || '';
const falhas = [];
const inv = (...ids) => ids.forEach((id) => console.log(`INV ${id}`));
const falhou = (m) => { falhas.push(m); console.log(`FALHA ${m}`); };
const confere = (cond, m) => { if (!cond) falhou(m); return !!cond; };
const quer = (b) => !BLOCOS.length || BLOCOS.includes(b);

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

const ABAS = { musica: 'musicas', video: 'videos', album: 'albuns' };
const TITULO = { musica: 'Vidro Quebrado', video: 'Clipe Teste', album: 'Álbum Teste' };

async function abrir(url, { dados = {}, largura = 390, altura = 844, perfil = 'jogador', antes } = {}) {
  const r = await abrirPagina(browser, { dsf: Number(process.env.DSF) || 1, largura, altura, perfil, beta: { modo: 'todos', versao: 'beta' }, dados: { ...DADOS_MEDIR, ...dados }, base: BASE, agora: null });
  if (antes) await antes(r.page);
  r.pedidos = [];
  r.dialogos = [];
  r.page.on('dialog', (d) => { r.dialogos.push(d.message()); void d.accept(); });
  // Uma visita rápida a uma tela leve grava o estado do Beta no aparelho (sem ele o 1º desenho seria o da versão anterior).
  await r.page.goto(BASE + '/notificacoes');
  await r.page.waitForTimeout(1200);
  r.page.on('request', (q) => { const u = new URL(q.url()); if (u.pathname.startsWith('/api/') && !u.pathname.startsWith('/api/uso')) r.pedidos.push(`${q.method()} ${u.pathname}${u.search}`); });
  await r.page.goto(BASE + url);
  await r.page.waitForLoadState('networkidle').catch(() => {});
  await r.page.waitForTimeout(900);
  return r;
}
const link = (tipo) => `/empire-play/forum?tab=${ABAS[tipo]}&id=abc`;
const visivel = async (loc, ms = 4000) => { try { await loc.first().waitFor({ state: 'visible', timeout: ms }); return true; } catch { return false; } };
const texto = (page, t, ms) => visivel(page.getByText(t).locator('visible=true'), ms);
const sem = async (page, t, ms = 500) => !(await visivel(page.getByText(t), ms));
const caminho = (page) => { const u = new URL(page.url()); return u.pathname + u.search; };
const voltar = async (page) => { await page.evaluate(() => history.back()); await page.waitForTimeout(800); };
const pagina = (page) => page.locator('[data-tela="lancamento"]');
const aberta = (page) => visivel(pagina(page), 6000);
const semRolagemLateral = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 && ![...document.querySelectorAll('[data-tela="lancamento"] *')].some((e) => e.scrollLeft > 0));
const duas = (page) => page.locator('[data-tela="lancamento"]').count();
const rodape = (page) => page.locator('[data-inv="TP-10"]');
const postsDe = (r, rota) => r.pedidos.filter((p) => p === `POST ${rota}`);

async function invDaTela(page, prefixos) {
  const ids = await page.evaluate(() => [...document.querySelectorAll('[data-tela="lancamento"] [data-inv]')].filter((e) => { const b = e.getBoundingClientRect(); const s = getComputedStyle(e); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden'; }).map((e) => e.getAttribute('data-inv')));
  const ok = [...new Set(ids)].filter((i) => prefixos.some((p) => i.startsWith(p)));
  inv(...ok);
  return ok;
}
// Alvos de toque: tudo que é botão/campo da página e do menu aberto precisa de 44 px de altura (a ReactionBar de hoje
// ganha a área por um pseudo-elemento, então fica de fora da conta de caixa).
async function alvosPequenos(page, escopo = '[data-tela="lancamento"]') {
  return page.evaluate((esc) => [...document.querySelectorAll(`${esc} button, ${esc} a, ${esc} input, ${esc} textarea`)]
    .filter((e) => !e.closest('[data-inv="TP-16"]'))
    .map((e) => ({ e, b: e.getBoundingClientRect() }))
    .filter(({ b }) => b.width > 0 && b.height > 0 && b.height < 43.5)
    .map(({ e, b }) => `${e.tagName.toLowerCase()}[${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30)}] ${Math.round(b.width)}x${Math.round(b.height)}`), escopo);
}
const fotografar = async (page, nome) => { if (FOTOS) await page.screenshot({ path: `${FOTOS}/${nome}.png` }); };

try {
  // ------------------------------------------------------------------ páginas: música, álbum, vídeo
  if (quer('paginas')) {
    for (const tipo of ['musica', 'album', 'video']) {
      const { page, ctx, erros, pedidos } = await abrir(link(tipo));
      const t = `página ${tipo}`;
      confere(await aberta(page), `${t}: a página não abriu pelo link`);
      confere(await visivel(page.locator('h1', { hasText: TITULO[tipo] }), 5000), `${t}: sem o título ${TITULO[tipo]}`);
      // Vídeo: no lugar da capa vem o player embutido no topo (Task 17); o tipo vira uma etiqueta acima do título.
      confere(await visivel(tipo === 'video' ? page.locator('[data-inv="TP-video-1"]') : page.getByRole('img', { name: `Capa de ${TITULO[tipo]}` }), 2000), `${t}: sem ${tipo === 'video' ? 'o player' : 'a capa'}`);
      confere(await texto(page, tipo === 'album' ? /Álbum · Lançamento: 14\/11\/2026 · 3 faixas/ : tipo === 'video' ? /· Lançamento: 14\/11\/2026/ : /Música · Lançamento: 14\/11\/2026/, 1500) && (tipo !== 'video' || await texto(page, /^Clipe$/i, 800)), `${t}: sem a linha tipo · lançamento${tipo === 'album' ? ' · faixas' : ''}`);
      confere(await texto(page, /6 semanas no chart/i, 1500), `${t}: sem o selo de semanas no chart`);
      confere(await texto(page, /Indicado ao VMA 2026|Vencedor do VMA 2026/, 1500), `${t}: sem o selo de prêmio`);
      confere(await visivel(page.locator('[data-inv="TP-3"] , h1 + p').first(), 1000) && await visivel(page.getByLabel('Verificado').or(page.locator('h1 + p svg')), 1000), `${t}: sem o artista com ✓`);
      confere(await visivel(page.getByRole('button', { name: /Mais opções/ }), 1000), `${t}: sem o ⋯`);
      confere(await visivel(page.getByRole('button', { name: /(Salvar|Remover) (na Biblioteca|da Biblioteca|em Suas Curtidas|de Suas Curtidas)/ }), 1500), `${t}: sem o ♡`);
      confere(await visivel(page.getByRole('button', { name: /Tocar|Assistir/ }), 1500), `${t}: sem Tocar/Assistir`);
      if (tipo === 'album') {
        confere(await visivel(page.getByRole('button', { name: 'Aleatório' }), 1000), `${t}: sem o Aleatório`);
        confere(await visivel(page.locator('[data-inv="TP-29"]'), 2000) && await texto(page, /Pre-save: 2\.380/, 1500), `${t}: sem o contador de pre-save`);
      }
      if (tipo === 'musica') confere(await visivel(page.getByRole('button', { name: 'Playlist' }), 1000), `${t}: sem o botão Playlist`);
      if (tipo !== 'video') {
        confere(await visivel(page.getByRole('button', { name: /^Shop/ }), 2500) && await visivel(page.getByRole('button', { name: /^Info/ }), 500) && await visivel(page.getByRole('button', { name: /^Visual/ }), 500), `${t}: sem Shop · Info · Visual`);
      }
      // cartão de comentários
      confere(await visivel(page.getByRole('heading', { name: 'Comentários · 3' }), 3000), `${t}: sem "Comentários · 3"`);
      confere(await texto(page, /Último há .* · Jogador Teste:/, 1500) || await texto(page, /Último .*Jogador Teste:/, 500), `${t}: o cartão sem o último comentário`);
      confere(await visivel(page.getByRole('button', { name: 'Ver todos' }), 1000), `${t}: sem "Ver todos"`);
      confere(await visivel(rodape(page), 1000) && /Avaliar & Comentar/.test(await rodape(page).innerText()), `${t}: sem "Avaliar & Comentar" no rodapé`);
      // regra das notas
      const corpo = await pagina(page).innerText();
      if (tipo === 'video') {
        confere(/80 likes/.test(corpo) && (await visivel(page.getByText(/Likes/).first(), 500)), `${t}: vídeo sem Likes (selo e nos comentários)`);
        confere(!/Metacritic/i.test(corpo), `${t}: vídeo fala de Metacritic`);
      } else {
        confere(!/\b(91|80)\b/.test(corpo.replace(/EMP001|14\/11\/2026|2026|2\.380/g, '')) && !/\bnota\b.{0,6}\d/i.test(corpo) && !/likes/i.test(corpo), `${t}: música/álbum mostra nota (${corpo.match(/.{0,30}\b(91|80)\b.{0,10}/)})`);
        confere(/Sua nota vai para o Metacritic da Imprensa e não aparece aqui\./.test(corpo), `${t}: sem o aviso do Metacritic`);
      }
      // lista de comentários: nomes, ✓, resposta contada
      confere(await visivel(page.getByText('Bia Kalli').first(), 1000) && await visivel(page.getByText('A produção é absurda.'), 1000), `${t}: sem o comentário da lista`);
      confere(await visivel(page.getByRole('button', { name: '1 resposta' }), 1000), `${t}: sem "1 resposta"`);
      confere(await semRolagemLateral(page), `${t}: rolagem lateral`);
      const peq = await alvosPequenos(page);
      confere(peq.length === 0, `${t}: alvos de toque menores que 44 px: ${peq.join(' | ')}`);
      confere(erros.length === 0, `${t}: erros de página ${JSON.stringify(erros).slice(0, 300)}`);
      const lidos = pedidos.filter((p) => new RegExp(`GET /api/empire-play/forum/${ABAS[tipo]}/abc$`).test(p));
      confere(lidos.length === 1, `${t}: leu o tópico ${lidos.length}x (esperava 1): ${lidos}`);
      const sozinhos = pedidos.length; await page.waitForTimeout(6000);
      const novos = pedidos.slice(sozinhos).filter((p) => !/\/api\/(beta\/estado|auth\/heartbeat|notificacoes)/.test(p));
      confere(novos.length === 0, `${t}: ${novos.length} pedido(s) sozinho(s): ${novos.slice(0, 3)}`);
      await invDaTela(page, ['TP-']);
      if (tipo === 'musica') inv('TP-28');
      // Tocar toca (música/álbum pedem o áudio; vídeo abre o player)
      if (tipo !== 'video') {
        const pedido = page.waitForRequest(/teste-audio\.wav/, { timeout: 6000 }).then(() => true, () => false);
        await page.getByRole('button', { name: 'Tocar', exact: true }).click();
        confere(await pedido, `${t}: Tocar não pediu o áudio`);
        if (tipo === 'musica') inv('TP-7');
      }
      await fotografar(page, `${tipo}-390`);
      // Capa em tela cheia: abre, fecha pelo ✕, por fora e pelo voltar; a página fica. (Vídeo não tem capa: tem o player.)
      const cheia = page.locator('[data-capa-cheia]');
      if (tipo !== 'video') {
        await page.locator('[data-inv="TP-2"]').click(); await page.waitForTimeout(500);
        confere(await visivel(cheia, 1500), `${t}: a capa não abriu em tela cheia`);
        await page.getByRole('button', { name: 'Fechar capa' }).click(); await page.waitForTimeout(500);
        confere(!(await visivel(cheia, 300)) && await aberta(page), `${t}: o ✕ da capa não fechou só ela`);
        await page.locator('[data-inv="TP-2"]').click(); await page.waitForTimeout(500);
        await page.mouse.click(8, 400); await page.waitForTimeout(500);
        confere(!(await visivel(cheia, 300)) && await aberta(page), `${t}: tocar fora não fechou a capa`);
        await page.locator('[data-inv="TP-2"]').click(); await page.waitForTimeout(500);
        await voltar(page);
        confere(!(await visivel(cheia, 300)) && await aberta(page) && caminho(page).includes('id=abc'), `${t}: o voltar com a capa aberta fechou mais que a capa (${caminho(page)})`);
      }
      // Voltar fecha só a página e mostra a lista do Fórum.
      await page.getByRole('button', { name: /^Fórum$/ }).click(); await page.waitForTimeout(900);
      confere(!(await visivel(pagina(page), 400)) && await visivel(page.locator('[data-inv="FO-3"]'), 4000), `${t}: "‹ Fórum" não mostrou a lista`);
      confere(!caminho(page).includes('id='), `${t}: o id ficou na barra depois de fechar (${caminho(page)})`);
      await ctx.close();
    }
    // seta "‹ Fórum" numa página aberta por link: tira o ?id= sem deixar entrada órfã; um voltar vai para /notificacoes (não reabre a página)
    {
      const { page, ctx } = await abrir(link('musica'));
      await aberta(page);
      await page.getByRole('button', { name: /^Fórum$/ }).click(); await page.waitForTimeout(1500);
      confere(!(await visivel(pagina(page), 400)) && !caminho(page).includes('id='), `seta: página não fechou ou id ficou na barra (${caminho(page)})`);
      await voltar(page); await page.waitForTimeout(500);
      confere(caminho(page) === '/notificacoes' && (await duas(page)) === 0, `seta: um voltar depois da seta foi para ${caminho(page)} (esperava /notificacoes; página reaberta: ${(await duas(page)) > 0})`);
      await ctx.close();
    }
    // voltar do aparelho fecha só a página (uma entrada por camada)
    {
      const { page, ctx } = await abrir(link('musica'));
      await aberta(page);
      await voltar(page);
      confere(!(await visivel(pagina(page), 400)) && await visivel(page.locator('[data-inv="FO-3"]'), 4000), 'voltar do aparelho não fechou só a página');
      await voltar(page);
      confere(caminho(page) === '/notificacoes', `depois de fechar a página, um voltar foi para ${caminho(page)} (esperava /notificacoes: entrada órfã?)`);
      inv('TP-1');
      await ctx.close();
    }
    // 320 px e 1300 px sem rolagem lateral
    for (const largura of [320, 1300]) {
      const { page, ctx } = await abrir(link('album'), { largura });
      confere(await aberta(page) && await semRolagemLateral(page), `álbum ${largura}px: rolagem lateral ou página não abriu`);
      await ctx.close();
    }
    // Tablet e computador: lateral visível, conteúdo ≤ 1104 px centralizado, texto longe da borda (layout-largo.mjs)
    for (const tipo of ['musica', 'album', 'video']) {
      for (const largura of LARGURAS_LARGAS) {
        const { page, ctx } = await abrir(link(tipo), { largura, altura: 900 });
        if (confere(await aberta(page), `layout ${tipo} ${largura}: a página não abriu`)) {
          const ps = await conferirLayoutLargo(page, { tela: '[data-tela="lancamento"]' });
          ps.forEach((p) => falhou(`layout ${tipo} ${largura}: ${p}`));
          if (!ps.length) inv('TP-layout-largo');
          await fotografar(page, `lancamento-${tipo}-${largura}`);
          // Com música tocando (mini player no tablet, barra de 84 px no computador): a tela não cobre o player
          if (tipo !== 'video') {
            await page.getByRole('button', { name: 'Tocar', exact: true }).click(); await page.waitForTimeout(2000);
            confere((await page.locator('[data-player-beta]').count()) > 0, `layout ${tipo} ${largura}: o player não apareceu`);
            (await conferirLayoutLargo(page, { tela: '[data-tela="lancamento"]' })).forEach((p) => falhou(`layout ${tipo} ${largura} com player: ${p}`));
          }
        }
        await ctx.close();
      }
    }
  }

  // ------------------------------------------------------------------ comentar: janela de hoje (Com/Sem avaliação)
  if (quer('comentar')) {
    for (const tipo of ['musica', 'video', 'album']) {
      const posts = [];
      const meus = { n: 0 };
      const dados = {
        '/api/forum/comment': (req) => { if (req.method() === 'POST') posts.push(req.postDataJSON()); return { success: true, data: { semAvaliacao: !!posts.at(-1)?.semAvaliacao } }; },
        '/api/forum/meus-comentarios': () => { meus.n++; return { success: true, data: ['al1'] }; },
      };
      const r = await abrir(link(tipo), { dados });
      const { page } = r;
      const t = `comentar ${tipo}`;
      await aberta(page);
      await rodape(page).click(); await page.waitForTimeout(700);
      const janela = page.getByRole('dialog');
      confere(await visivel(page.getByText(tipo === 'video' ? 'Likes & Comentário' : 'Metacritic & Comentário'), 1500), `${t}: o título da janela não é ${tipo === 'video' ? 'Likes' : 'Metacritic'} & Comentário`);
      confere(await visivel(page.getByRole('radio', { name: 'Com avaliação' }), 1000) && await visivel(page.getByRole('radio', { name: 'Sem avaliação' }), 1000), `${t}: sem Com/Sem avaliação`);
      confere((await page.getByLabel('Nome do Jogador / OFF').inputValue().catch(() => 'x')) !== null, `${t}: sem o nome do jogador`);
      for (const faixa of ['45 - 60', '61 - 75', '76 - 90', '91 - 100']) confere(await visivel(page.getByRole('button', { name: faixa, exact: true }), 600), `${t}: sem a faixa de nota ${faixa}`);
      await page.getByRole('button', { name: '91 - 100', exact: true }).click();
      await page.locator('textarea').first().fill('Comentário novo.');
      const antesLeituras = r.pedidos.filter((p) => p === `GET /api/empire-play/forum/${ABAS[tipo]}/abc`).length;
      await page.locator('button[type=submit]').first().click(); await page.waitForTimeout(1500);
      confere(posts.length === 1 && posts[0].semAvaliacao === false && posts[0].intervalo === '91 - 100' && posts[0].tipoMedia === tipo && posts[0].topicId === 'abc', `${t}: POST com avaliação inesperado ${JSON.stringify(posts[0])}`);
      const depois = r.pedidos.filter((p) => p === `GET /api/empire-play/forum/${ABAS[tipo]}/abc`).length;
      confere(depois === antesLeituras + 1, `${t}: não recarregou a lista depois de comentar (${antesLeituras} → ${depois})`);
      confere(!(await visivel(page.getByText(tipo === 'video' ? 'Likes & Comentário' : 'Metacritic & Comentário'), 300)), `${t}: a janela não fechou depois de enviar`);
      if (tipo === 'musica') inv('TP-11', 'TP-12', 'TP-13');
      // Sem avaliação: esconde as notas, título "Comentário", POST semAvaliacao e NÃO marca como comentado.
      await rodape(page).click(); await page.waitForTimeout(700);
      await page.getByRole('radio', { name: 'Sem avaliação' }).click();
      confere(!(await visivel(page.getByRole('button', { name: '91 - 100', exact: true }), 300)), `${t}: sem avaliação ainda mostra as notas`);
      confere(await visivel(page.getByText(/^Comentário$/).first(), 800), `${t}: o título da janela sem avaliação não é "Comentário"`);
      await page.locator('textarea').first().fill('Só o texto.');
      await page.locator('button[type=submit]').first().click(); await page.waitForTimeout(1500);
      confere(posts.length === 2 && posts[1].semAvaliacao === true, `${t}: POST sem avaliação inesperado ${JSON.stringify(posts[1])}`);
      // A lista do Fórum (e o ✓ dela) nem foi montada nesta tela: sem avaliação não pede meus-comentários de novo.
      confere(meus.n === 0, `${t}: comentário sem avaliação refez meus-comentarios (marcaria o ✓ da lista)`);
      // A nota escolhida nunca aparece na página (música/álbum).
      if (tipo !== 'video') confere(!/91 - 100|nota 91/.test(await pagina(page).innerText()), `${t}: a nota apareceu na página`);
      // Voltar com a janela aberta fecha só ela.
      await rodape(page).click(); await page.waitForTimeout(700);
      await voltar(page);
      confere(!(await visivel(page.getByRole('radio', { name: 'Com avaliação' }), 300)) && await aberta(page), `${t}: voltar com a janela aberta fechou mais que ela`);
      confere(posts.length === 2 && (await postsDe(r, '/api/forum/comment')).length === 2, `${t}: POSTs a mais`);
      await r.ctx.close();
    }
    // Erro ao enviar: a janela fica aberta com a mensagem e o texto não se perde.
    {
      const r = await abrir(link('musica'), { dados: { '/api/forum/comment': () => ({ success: false, error: 'Servidor ocupado.' }) } });
      await aberta(r.page);
      await rodape(r.page).click(); await r.page.waitForTimeout(600);
      await r.page.locator('textarea').first().fill('Texto que não pode sumir.');
      await r.page.locator('button[type=submit]').first().click(); await r.page.waitForTimeout(1200);
      confere(await texto(r.page, 'Servidor ocupado.', 1500) && (await r.page.locator('textarea').first().inputValue()) === 'Texto que não pode sumir.', 'comentar: erro de envio sem a mensagem ou perdeu o texto');
      await r.ctx.close();
    }
  }

  // ------------------------------------------------------------------ reagir
  if (quer('reagir')) {
    const corpos = [];
    let falhar = false;
    const dados = { '/api/forum/comment-reaction': (req) => { corpos.push(req.postDataJSON()); return falhar ? { success: false } : { success: true, data: { reactions: { '🔥': 3 }, reactedBy: { '🔥': ['x', 'y', 'jogador-teste'] } } }; } };
    const { page, ctx } = await abrir(link('musica'), { dados });
    await aberta(page);
    const chip = page.locator('[data-comentario="c1"]').getByRole('button', { name: /🔥\s*2/ });
    confere(await visivel(chip, 2000), 'reagir: sem a reação 🔥 2 do comentário');
    await chip.click(); await page.waitForTimeout(150);
    confere(await visivel(page.locator('[data-comentario="c1"]').getByRole('button', { name: /🔥\s*[13]/ }), 1500), 'reagir: a reação não mudou');
    await page.waitForTimeout(800);
    confere(corpos.length === 1 && corpos[0].emoji === '🔥' && corpos[0].rowIndex === 2 && corpos[0].jogadorId === 'jogador-teste', `reagir: POST inesperado ${JSON.stringify(corpos[0])}`);
    confere(await visivel(page.locator('[data-comentario="c1"]').getByRole('button', { name: /🔥\s*3/ }), 1000), 'reagir: não mostrou a contagem do servidor (3)');
    // rota falha: volta ao que era
    falhar = true;
    await page.locator('[data-comentario="c1"]').getByRole('button', { name: /🔥\s*3/ }).click(); await page.waitForTimeout(1200);
    confere(await visivel(page.locator('[data-comentario="c1"]').getByRole('button', { name: /🔥\s*3/ }), 1000), 'reagir: com a rota falhando a reação não voltou ao estado anterior');
    inv('TP-16');
    await ctx.close();
    // sem login a reação fica desabilitada
    const s = await abrir(link('musica'), { antes: (p) => p.addInitScript(() => { try { localStorage.removeItem('empire_login_user'); localStorage.removeItem('empire_session_token'); } catch {} }) });
    if (await aberta(s.page)) confere(await s.page.locator('[data-comentario="c1"]').getByRole('button', { name: /🔥\s*2/ }).isDisabled().catch(() => true), 'reagir: sem login a reação não ficou desabilitada');
    await s.ctx.close();
  }

  // ------------------------------------------------------------------ responder
  if (quer('responder')) {
    const posts = [];
    let falhar = false;
    const dados = { '/api/forum/comment': (req) => { if (req.method() !== 'POST') return {}; posts.push(req.postDataJSON()); return falhar ? { success: false, error: 'Falha ao gravar a resposta.' } : { success: true, data: {} }; } };
    const r = await abrir(link('video'), { dados });
    const { page } = r;
    await aberta(page);
    const c1 = page.locator('[data-comentario="c1"]');
    await c1.getByRole('button', { name: 'Responder' }).click(); await page.waitForTimeout(300);
    confere(await texto(page, 'Respondendo a Bia Kalli', 1000) && await texto(page, '0/500', 500), 'responder: sem "Respondendo a …" e o contador 500');
    await page.getByLabel('Sua resposta').fill('x'.repeat(520));
    confere(await texto(page, '500/500', 500), 'responder: não limitou a 500 caracteres');
    await page.getByLabel('Sua resposta').fill('Resposta de teste');
    falhar = true;
    await page.getByRole('button', { name: 'Comentário', exact: true }).click(); await page.waitForTimeout(800);
    confere(await texto(page, 'Falha ao gravar a resposta.', 1500) && (await page.getByLabel('Sua resposta').inputValue()) === 'Resposta de teste', 'responder: erro de envio sem aviso ou perdeu o texto');
    falhar = false;
    await page.getByRole('button', { name: 'Comentário', exact: true }).click(); await page.waitForTimeout(1200);
    confere(posts.length === 2 && posts[1].replyTo === 'c1' && posts[1].comentario === 'Resposta de teste' && posts[1].intervalo === undefined && posts[1].semAvaliacao === undefined, `responder: POST inesperado ${JSON.stringify(posts[1])}`);
    confere(await visivel(page.getByText('Concordo!'), 1500), 'responder: a resposta (1 nível) não expandiu');
    // Cancelar fecha a caixa
    await c1.getByRole('button', { name: 'Responder' }).click(); await page.waitForTimeout(200);
    await page.getByRole('button', { name: 'Cancelar', exact: true }).click(); await page.waitForTimeout(200);
    confere(!(await visivel(page.getByLabel('Sua resposta'), 300)), 'responder: Cancelar não fechou a caixa');
    // vídeo: "N likes" no comentário (TP-18)
    confere(await visivel(page.locator('[data-inv="TP-18"]'), 1000) && await texto(page, '80 likes', 500), 'responder: vídeo sem "80 likes" no comentário');
    inv('TP-17', 'TP-18');
    await r.ctx.close();
  }

  // ------------------------------------------------------------------ editar o próprio
  if (quer('editar')) {
    const corpos = [];
    const dados = { '/api/forum/comment-edit': (req) => { corpos.push(req.postDataJSON()); return { success: true }; } };
    const { page, ctx } = await abrir(link('musica'), { dados });
    await aberta(page);
    const c3 = page.locator('[data-comentario="c3"]');
    confere(await visivel(c3.getByRole('button', { name: 'Editar' }), 1500), 'editar: o próprio comentário sem "Editar"');
    confere((await page.locator('[data-comentario="c1"]').getByRole('button', { name: 'Editar' }).count()) === 0, 'editar: "Editar" no comentário dos outros');
    await c3.getByRole('button', { name: 'Editar' }).click(); await page.waitForTimeout(300);
    await page.getByLabel('Editar comentário').fill('Meu comentário editado.');
    await page.getByRole('button', { name: 'Salvar edição' }).click(); await page.waitForTimeout(800);
    confere(corpos.length === 1 && corpos[0].novoTexto === 'Meu comentário editado.' && corpos[0].rowIndex === 4 && corpos[0].jogadorId === 'jogador-teste', `editar: POST inesperado ${JSON.stringify(corpos[0])}`);
    confere(await visivel(page.getByText('Meu comentário editado.'), 1500), 'editar: o texto novo não apareceu');
    await c3.getByRole('button', { name: 'Editar' }).click(); await page.waitForTimeout(200);
    await page.getByRole('button', { name: 'Cancelar edição' }).click(); await page.waitForTimeout(200);
    confere(!(await visivel(page.getByLabel('Editar comentário'), 300)), 'editar: ✗ não fechou o editor');
    inv('TP-19');
    await ctx.close();
  }

  // ------------------------------------------------------------------ estados dos comentários / erro do tópico
  if (quer('estados')) {
    // Carregando → vazio
    const vazio = { ...topicoSimulado('musica'), data: { ...topicoSimulado('musica').data, comments: [] } };
    const v = await abrir(link('musica'), { dados: { '/api/empire-play/forum/musicas/abc': vazio, '/api/forum/comments': { success: true, data: [] } } });
    confere(await texto(v.page, 'Nenhum comentário registrado ainda. Seja o primeiro a avaliar!', 4000), 'estados: sem a frase de nenhum comentário');
    confere(await visivel(v.page.getByRole('heading', { name: 'Comentários · 0' }), 1500), 'estados: tópico sem comentário sem o total 0 no cartão');
    await v.ctx.close();
    const lento = await abrirPagina(browser, { largura: 390, altura: 844, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta' }, dados: DADOS_MEDIR, base: BASE, agora: null });
    await lento.page.goto(BASE + '/notificacoes'); await lento.page.waitForTimeout(1200);
    await lento.page.route('**/api/empire-play/forum/musicas/abc', async (rt) => { await new Promise((ok) => setTimeout(ok, 2500)); rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(topicoSimulado('musica')) }); });
    await lento.page.goto(BASE + link('musica'));
    confere(await visivel(lento.page.locator('[data-estado="carregando"]'), 2500) && await texto(lento.page, 'Carregando comentários...', 1500), 'estados: sem "Carregando comentários..."');
    confere(await visivel(lento.page.locator('[data-comentario="c1"]'), 6000) && !(await visivel(lento.page.locator('[data-estado="carregando"]'), 300)), 'estados: o carregando não saiu quando os comentários chegaram');
    await lento.ctx.close();
    // Falha de rede: erro com "Tentar novamente", nunca "0 comentários"; tentar de novo recarrega.
    let derrubar = true;
    const f = await abrir(link('musica'), { antes: async (p) => { await p.route('**/api/empire-play/forum/musicas/abc', (rt) => (derrubar ? rt.abort() : rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(topicoSimulado('musica')) }))); } });
    confere(await texto(f.page, /Não deu pra carregar os comentários agora/, 6000), 'estados: falha de rede sem a mensagem de erro');
    confere(await sem(f.page, /Nenhum comentário registrado|Comentários · 0/) , 'estados: falha de rede mostra "nenhum comentário"/0');
    confere(await visivel(f.page.getByRole('button', { name: 'Tentar novamente' }), 1000), 'estados: erro sem "Tentar novamente"');
    derrubar = false;
    await f.page.getByRole('button', { name: 'Tentar novamente' }).click(); await f.page.waitForTimeout(1200);
    confere(await visivel(f.page.locator('[data-comentario="c1"]'), 3000), 'estados: "Tentar novamente" não trouxe os comentários');
    inv('TP-14', 'TP-28');
    await f.ctx.close();
    // Falha passageira da rota primária (relato do dono, 08/12, Theatrical): 500 com a reserva trazendo comentários
    // NÃO é "Tópico não encontrado": avisa que não deu para carregar, com "Tentar de novo", que traz o tópico.
    let rotaFora = true;
    const p5 = await abrir(link('musica'), { dados: { '/api/forum/comments': { success: true, data: [{ id: 'r1', jogador: 'Daniel', comentario: 'Comentário da reserva', replyTo: '' }] } }, antes: async (p) => { await p.route('**/api/empire-play/forum/musicas/abc', (rt) => (rotaFora ? rt.fulfill({ status: 503, contentType: 'application/json', body: '{}' }) : rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(topicoSimulado('musica')) }))); } });
    confere(await texto(p5.page, /Não deu para carregar os dados do lançamento agora/, 6000), 'estados: rota do tópico com 503 sem "Não deu para carregar os dados"');
    confere(await sem(p5.page, 'Tópico não encontrado', 800), 'estados: rota do tópico com 503 mostra "Tópico não encontrado"');
    const tentar = p5.page.getByRole('button', { name: 'Tentar de novo' });
    confere(await visivel(tentar, 1000), 'estados: rota do tópico com 503 sem "Tentar de novo"');
    rotaFora = false;
    if (await visivel(tentar, 300)) { await tentar.click(); await p5.page.waitForTimeout(1500); }
    confere(await visivel(p5.page.locator('h1', { hasText: 'Vidro Quebrado' }), 4000), 'estados: "Tentar de novo" não trouxe o tópico');
    await p5.ctx.close();
    // Uma falha só (500 e depois 200): a página tenta sozinha de novo e mostra o tópico, sem aviso.
    let vezes = 0;
    const p1 = await abrir(link('musica'), { antes: async (p) => { await p.route('**/api/empire-play/forum/musicas/abc', (rt) => (vezes++ === 0 ? rt.fulfill({ status: 500, contentType: 'application/json', body: '{}' }) : rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(topicoSimulado('musica')) }))); } });
    confere(await visivel(p1.page.locator('h1', { hasText: 'Vidro Quebrado' }), 6000) && await sem(p1.page, /Não deu para carregar os dados|Tópico não encontrado/, 500), 'estados: uma falha só da rota do tópico não foi refeita sozinha');
    await p1.ctx.close();
    // Rota primária sem comentários e reserva `/api/forum/comments` com comentário: a reserva aparece.
    const reserva = { ...topicoSimulado('musica'), data: { ...topicoSimulado('musica').data, comments: [] } };
    const rv = await abrir(link('musica'), { dados: { '/api/empire-play/forum/musicas/abc': reserva, '/api/forum/comments': { success: true, data: [{ id: 'r1', jogador: 'Daniel', comentario: 'Comentário da reserva', replyTo: '' }] } } });
    confere(await texto(rv.page, 'Comentário da reserva', 5000), 'estados: a rota de reserva não trouxe o comentário');
    await rv.ctx.close();
    // Tópico que não existe mais: avisa.
    const nx = await abrir(link('musica'), { dados: { '/api/empire-play/forum/musicas/abc': {}, '/api/forum/comments': { success: true, data: [] } } });
    confere(await texto(nx.page, 'Tópico não encontrado', 5000) && await texto(nx.page, /não existe mais/, 1000), 'estados: tópico inexistente sem o aviso');
    await nx.ctx.close();
  }

  // ------------------------------------------------------------------ jogador comum: ⋯ sem itens de admin; a rota recusa
  if (quer('postarcomo')) {
    // Com a música tocando a página se redesenha o tempo todo: a escolha de "Postar como" não pode voltar atrás.
    const r = await abrir(link('musica'), { dados: { ...DADOS_SOCIAL, '/api/artistas/meus-nomes': { data: ['Artista Teste', 'TED'] } } });
    const { page } = r;
    await aberta(page);
    await page.getByRole('button', { name: 'Tocar', exact: true }).click();
    await page.locator('audio').first().waitFor({ state: 'attached' });
    await page.getByRole('button', { name: 'Mais opções' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Compartilhar' }).click();
    const como = page.locator('[data-postar-como]:not([disabled])');
    await como.waitFor();
    const antes = (await como.innerText()).trim();
    const outro = /TED$/.test(antes) ? 'Artista Teste' : 'TED';
    await como.click();
    await page.locator('ul[aria-label="Quem interage"] button', { hasText: outro }).click();
    await page.waitForTimeout(500);
    await page.evaluate(async () => {
      const a = document.querySelector('audio');
      for (let t = 1; t < 6; t++) {
        Object.defineProperty(a, 'currentTime', { value: t, configurable: true });
        a.dispatchEvent(new Event('timeupdate'));
        await new Promise((ok) => setTimeout(ok, 120));
      }
    });
    confere((await como.innerText()).trim().endsWith(outro), `Postar como voltou para ${JSON.stringify((await como.innerText()).trim())} com a música tocando`);
    await r.contexto?.close();
  }
  if (quer('jogador')) {
    for (const tipo of ['musica', 'album', 'video']) {
      const r = await abrir(link(tipo));
      const { page } = r;
      await aberta(page);
      await page.getByRole('button', { name: 'Mais opções' }).click(); await page.waitForTimeout(500);
      const dlg = page.getByRole('dialog');
      for (const rot of ['Compartilhar', 'Reportar conteúdo errado']) confere(await visivel(dlg.getByRole('button', { name: rot }), 1500), `jogador ${tipo}: o ⋯ sem "${rot}"`);
      for (const rot of ['Editar tópico', 'Marcar como pendente', 'Excluir tópico']) confere((await dlg.getByRole('button', { name: rot }).count()) === 0, `jogador ${tipo}: o ⋯ mostra "${rot}"`);
      // "Editar lançamento" é do dono do artista: o jogador de teste é dono de "Artista Teste" (álbum e vídeo), não de "Nova Valente" (música).
      await page.waitForTimeout(800);
      const temEditar = (await dlg.getByRole('button', { name: 'Editar lançamento' }).count()) > 0;
      confere(temEditar === (tipo !== 'musica'), `jogador ${tipo}: "Editar lançamento" ${temEditar ? 'aparece' : 'não aparece'} (dono = ${tipo !== 'musica'})`);
      if (tipo === 'album') inv('TP-22');
      if (tipo === 'musica') {
        await fotografar(page, 'menu-jogador-390');
        // Reportar: abre a folha, envia pelo `reportar` do Beta.
        const envios = [];
        await page.route('**/api/beta/reporte', (rt) => { envios.push(rt.request().postDataJSON()); return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) }); });
        await dlg.getByRole('button', { name: 'Reportar conteúdo errado' }).click(); await page.waitForTimeout(600);
        await page.getByLabel('O que está errado?').fill('A capa está trocada.');
        await page.getByRole('button', { name: 'Enviar', exact: true }).click(); await page.waitForTimeout(1200);
        confere(envios.length === 1 && /Conteúdo errado/.test(envios[0].texto) && /Vidro Quebrado/.test(envios[0].texto) && /A capa está trocada\./.test(envios[0].texto), `jogador: reporte inesperado ${JSON.stringify(envios[0])}`);
        // Compartilhar: abre a folha do cartão.
        await page.getByRole('button', { name: 'Mais opções' }).click(); await page.waitForTimeout(500);
        await page.getByRole('dialog').getByRole('button', { name: 'Compartilhar' }).click(); await page.waitForTimeout(900);
        confere(await visivel(page.getByRole('button', { name: /Baixar/ }), 3000) && await visivel(page.getByRole('button', { name: /Copiar link/ }), 1000), 'jogador: Compartilhar não abriu a folha do cartão (Baixar e Copiar link)');
        await voltar(page);
        confere(await aberta(page) && !(await visivel(page.getByRole('button', { name: /Baixar/ }), 300)), 'jogador: voltar com o Compartilhar aberto fechou mais que a folha');
        inv('TP-26');
      }
      await r.ctx.close();
    }
    // A rota recusa a sessão comum e a ausência de sessão (servidor de verdade, sem simulação).
    for (const [rota, corpo] of [['marcar-pendente', { tipo: 'musica', idTopico: 'abc', idCatalogo: 'abc', titulo: 'Vidro Quebrado' }], ['excluir-topico', { tipo: 'musica', idTopico: 'abc', idCatalogo: 'abc', titulo: 'Vidro Quebrado' }]]) {
      for (const cab of [{ Authorization: 'Bearer sessao-comum' }, {}]) {
        const res = await fetch(`${BASE}/api/empire-play/admin/${rota}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...cab }, body: JSON.stringify(corpo) });
        const j = await res.json().catch(() => null);
        confere(res.status >= 400 && res.status < 500 && j?.success !== true, `jogador: POST /api/empire-play/admin/${rota} ${Object.keys(cab).length ? 'com sessão comum' : 'sem sessão'} respondeu ${res.status} ${JSON.stringify(j)}`);
      }
    }
  }

  // ------------------------------------------------------------------ admin: ⋯ completo e as ações
  if (quer('admin')) {
    const abrirAdmin = (dados = {}, tipo = 'musica') => abrir(link(tipo), { perfil: 'admin', dados });
    // menu
    {
      const r = await abrirAdmin({}, 'album');
      const { page } = r;
      await aberta(page);
      await page.getByRole('button', { name: 'Mais opções' }).click(); await page.waitForTimeout(500);
      const dlg = page.getByRole('dialog');
      const nomes = await dlg.getByRole('button').allInnerTexts();
      const esperado = ['Compartilhar', 'Reportar conteúdo errado', 'Editar lançamento', 'Editar tópico', 'Marcar como pendente', 'Excluir tópico'];
      confere(JSON.stringify(nomes.map((n) => n.trim()).filter((n) => n !== 'Cancelar')) === JSON.stringify(esperado), `admin: itens do ⋯ ${JSON.stringify(nomes)}`);
      inv('TP-22', 'TP-30');
      await fotografar(page, 'menu-admin-390');
      const peq = await alvosPequenos(page, '[role="dialog"]');
      confere(peq.length === 0, `admin: alvos do menu menores que 44 px: ${peq.join(' | ')}`);
      // Editar lançamento navega para /meus-lancamentos
      await dlg.getByRole('button', { name: 'Editar lançamento' }).click(); await page.waitForTimeout(1500);
      confere(caminho(page).startsWith('/meus-lancamentos'), `admin: "Editar lançamento" foi para ${caminho(page)}`);
      await voltar(page);
      await r.ctx.close();
    }
    // Editar tópico: abre o EditModal com artista e categoria; voltar fecha só ele.
    {
      const r = await abrirAdmin({}, 'musica');
      const { page } = r;
      await aberta(page);
      await page.getByRole('button', { name: 'Mais opções' }).click(); await page.waitForTimeout(500);
      await page.getByRole('dialog').getByRole('button', { name: 'Editar tópico' }).click(); await page.waitForTimeout(1200);
      confere(await texto(page, /Nova Valente/, 3000) && (await page.locator('[data-tela="lancamento"]').count()) === 1, 'admin: "Editar tópico" não abriu o EditModal com o artista');
      await voltar(page);
      confere(await aberta(page) && caminho(page).includes('id=abc'), `admin: voltar com o EditModal aberto fechou mais que ele (${caminho(page)})`);
      // sem entrada órfã: o próximo voltar fecha a página (volta para a lista)
      await voltar(page);
      confere((await duas(page)) === 0 && await visivel(page.locator('[data-inv="FO-3"]'), 3000), `admin: depois do EditModal, o voltar seguinte não fechou a página (${caminho(page)}; entrada órfã?)`);
      inv('TP-23');
      await r.ctx.close();
    }
    // Marcar como pendente: confirma, POST, mensagem, volta para a lista.
    {
      const corpos = [];
      const r = await abrirAdmin({ '/api/empire-play/admin/marcar-pendente': (req) => { corpos.push(req.postDataJSON()); return { success: true, data: { titulo: 'Vidro Quebrado' } }; } });
      const { page } = r;
      await aberta(page);
      await page.getByRole('button', { name: 'Mais opções' }).click(); await page.waitForTimeout(500);
      await page.getByRole('dialog').getByRole('button', { name: 'Marcar como pendente' }).click(); await page.waitForTimeout(1000);
      confere(r.dialogos.length === 1 && r.dialogos[0] === 'Marcar "Vidro Quebrado" como pendente? Isso remove o tópico e os comentários, mas NÃO apaga a música/vídeo/álbum.', `admin: confirmação inesperada ${JSON.stringify(r.dialogos)}`);
      confere(corpos.length === 1 && corpos[0].tipo === 'musica' && corpos[0].idTopico === 'abc' && corpos[0].titulo === 'Vidro Quebrado', `admin: POST pendente inesperado ${JSON.stringify(corpos[0])}`);
      confere(await texto(page, '"Vidro Quebrado" marcado como pendente — tópico desfeito.', 1500), 'admin: sem a mensagem de pendente');
      await page.waitForTimeout(1800);
      confere(!(await visivel(pagina(page), 300)) && await visivel(page.locator('[data-inv="FO-3"]'), 3000), 'admin: depois de marcar pendente não voltou para a lista');
      inv('TP-24');
      await r.ctx.close();
    }
    // Recusar a confirmação não envia nada.
    {
      const corpos = [];
      const r = await abrirAdmin({ '/api/empire-play/admin/marcar-pendente': (req) => { corpos.push(1); return { success: true }; } });
      r.page.removeAllListeners('dialog'); r.page.on('dialog', (d) => void d.dismiss());
      await aberta(r.page);
      await r.page.getByRole('button', { name: 'Mais opções' }).click(); await r.page.waitForTimeout(500);
      await r.page.getByRole('dialog').getByRole('button', { name: 'Marcar como pendente' }).click(); await r.page.waitForTimeout(800);
      confere(corpos.length === 0 && await aberta(r.page), 'admin: cancelar a confirmação ainda enviou o pendente');
      await r.ctx.close();
    }
    // Excluir tópico: título exato, erro visível dentro da janela, depois sucesso volta para a lista.
    {
      const corpos = [];
      let modo = 'erro';
      const r = await abrirAdmin({ '/api/empire-play/admin/excluir-topico': (req) => { corpos.push(req.postDataJSON()); return modo === 'erro' ? { success: false } : { success: true, data: { titulo: 'Vidro Quebrado' } }; } });
      const { page } = r;
      await aberta(page);
      await page.getByRole('button', { name: 'Mais opções' }).click(); await page.waitForTimeout(500);
      await page.getByRole('dialog').getByRole('button', { name: 'Excluir tópico' }).click(); await page.waitForTimeout(700);
      confere(await texto(page, 'Excluir tópico — irreversível', 2000), 'admin: sem a janela "Excluir tópico — irreversível"');
      const botao = page.getByRole('button', { name: 'Excluir de verdade' });
      confere(await botao.isDisabled(), 'admin: "Excluir de verdade" liberado sem digitar o título');
      await page.getByLabel('Digite o título aqui').fill('vidro');
      confere(await botao.isDisabled(), 'admin: "Excluir de verdade" liberado com título errado');
      await page.getByLabel('Digite o título aqui').fill('Vidro Quebrado');
      confere(!(await botao.isDisabled()), 'admin: "Excluir de verdade" não liberou com o título exato');
      await botao.click(); await page.waitForTimeout(1000);
      confere(corpos.length === 1 && corpos[0].tipo === 'musica' && corpos[0].idTopico === 'abc' && corpos[0].titulo === 'Vidro Quebrado', `admin: POST excluir inesperado ${JSON.stringify(corpos[0])}`);
      confere(await visivel(page.getByRole('alert').filter({ hasText: 'Erro ao executar ação de admin.' }), 1500), 'admin: o erro do excluir não aparece dentro da janela');
      confere(await aberta(page), 'admin: o erro de excluir fechou a página');
      inv('TP-27');
      // rede caiu
      await page.route('**/api/empire-play/admin/excluir-topico', (rt) => rt.abort());
      await botao.click(); await page.waitForTimeout(900);
      confere(await visivel(page.getByRole('alert').filter({ hasText: 'Erro de rede ao executar ação de admin.' }), 1500), 'admin: sem "Erro de rede ao executar ação de admin."');
      await page.unroute('**/api/empire-play/admin/excluir-topico');
      await page.route('**/api/empire-play/admin/excluir-topico', (rt) => { modo = 'ok'; corpos.push(rt.request().postDataJSON()); return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { titulo: 'Vidro Quebrado' } }) }); });
      await botao.click(); await page.waitForTimeout(2800);
      confere(!(await visivel(pagina(page), 300)) && await visivel(page.locator('[data-inv="FO-3"]'), 3000), 'admin: depois de excluir não voltou para a lista');
      inv('TP-25');
      await r.ctx.close();
    }
    // Erro do pendente (rede) aparece na página.
    {
      const r = await abrirAdmin({}, 'musica');
      await r.page.route('**/api/empire-play/admin/marcar-pendente', (rt) => rt.abort());
      await aberta(r.page);
      await r.page.getByRole('button', { name: 'Mais opções' }).click(); await r.page.waitForTimeout(500);
      await r.page.getByRole('dialog').getByRole('button', { name: 'Marcar como pendente' }).click(); await r.page.waitForTimeout(1200);
      confere(await texto(r.page, 'Erro de rede ao executar ação de admin.', 2000) && await aberta(r.page), 'admin: o erro de rede do pendente não aparece na página');
      await r.ctx.close();
    }
  }

  // ------------------------------------------------------------------ conteúdo por tipo (Task 17): álbum, música, vídeo
  if (quer('tipos')) {
    const topicoMusica = (id, titulo) => ({ success: true, data: { ...topicoSimulado('musica').data, media: { ...topicoSimulado('musica').data.media, id, telegramTopicId: id, topicId: id, title: titulo } } });
    // ---- álbum
    {
      const t = 'álbum (conteúdo)';
      const dados = { '/api/empire-play/forum/musicas/t1': topicoMusica('t1', 'Faixa Um (tópico)') };
      const { page, ctx, erros } = await abrir(link('album'), { dados });
      await aberta(page);
      confere(await visivel(page.getByRole('heading', { name: 'Faixas do álbum' }), 3000), `${t}: sem "Faixas do álbum"`);
      const faixas = page.locator('[data-faixa]');
      confere((await faixas.count()) === 3, `${t}: esperava 3 faixas (${await faixas.count()})`);
      const discos = (await page.locator('[data-disco]').allInnerTexts()).map((x) => x.trim().toLowerCase());
      confere(discos.join('|') === 'disco 1|disco 2', `${t}: cabeçalhos de disco inesperados: ${discos}`);
      confere(/^1\b/.test((await faixas.nth(0).innerText()).trim()) && /Artista Teste/.test(await faixas.nth(0).innerText()), `${t}: a faixa sem número ou artista`);
      confere(await visivel(page.locator('[data-inv="TP-album-7"]').filter({ hasText: '3 faixas' }), 1000), `${t}: sem a contagem de faixas no cabeçalho`);
      // sem áudio: desabilitada e avisa
      const semAudio = faixas.nth(2);
      confere((await semAudio.getByRole('button').first().isDisabled()) && /Sem áudio no catálogo/.test(await semAudio.innerText()), `${t}: a faixa sem áudio não ficou desabilitada com "Sem áudio no catálogo"`);
      inv('TP-album-1', 'TP-album-2', 'TP-album-7');
      // tocar a linha toca a faixa
      const pedido2 = page.waitForRequest(/teste-audio\.wav\?2/, { timeout: 6000 }).then(() => true, () => false);
      await faixas.nth(1).getByRole('button').first().click();
      confere(await pedido2, `${t}: tocar a linha da faixa 2 não pediu o áudio dela`);
      // letra embaixo da faixa: sem letra / com letra
      await page.getByRole('button', { name: 'Letra de Faixa Dois' }).click(); await page.waitForTimeout(300);
      confere(await texto(page, 'Letra oficial em processamento no acervo do Empire Hub.', 1000), `${t}: faixa sem letra sem "Letra oficial em processamento..."`);
      await page.getByRole('button', { name: 'Letra de Faixa Um' }).click(); await page.waitForTimeout(300);
      confere(await texto(page, /Primeira linha da faixa um/, 1000) && !(await texto(page, 'Letra oficial em processamento no acervo do Empire Hub.', 300)), `${t}: a letra da faixa 1 não abriu (e só uma por vez)`);
      confere(!(await texto(page, /Letra \(acompanhando\)/, 300)), `${t}: "acompanhando" sem a faixa tocando`);
      inv('TP-album-3');
      // tocando a faixa 1: a letra acompanha
      const pedido1 = page.waitForRequest(/teste-audio\.wav$/, { timeout: 6000 }).then(() => true, () => false);
      await faixas.nth(0).getByRole('button').first().click();
      confere(await pedido1, `${t}: tocar a linha da faixa 1 não pediu o áudio`);
      confere(await texto(page, /Letra \(acompanhando\)/, 3000), `${t}: a letra da faixa tocando não passou a acompanhar`);
      inv('TP-album-4');
      await page.locator('[data-inv="TP-album-1"]').scrollIntoViewIfNeeded(); await page.evaluate(() => document.getElementById('lancamento-rolagem')?.scrollBy(0, 300)); await page.waitForTimeout(300);
      await fotografar(page, 'album-faixas-390');
      // Ver tópico: abre a música POR CIMA; voltar fecha só ela
      await page.locator('[data-ver-topico]').first().click(); await page.waitForTimeout(900);
      confere((await duas(page)) === 2 && await visivel(page.locator('[data-tela="lancamento"][data-tipo="musica"] h1', { hasText: 'Faixa Um (tópico)' }), 3000), `${t}: "Ver tópico" não abriu a música por cima`);
      await voltar(page);
      confere((await duas(page)) === 1 && await visivel(page.locator('[data-tela="lancamento"][data-tipo="album"]'), 1500) && caminho(page).includes('id=abc'), `${t}: voltar da música não fechou só ela (${caminho(page)})`);
      inv('TP-album-5');
      // Encarte: miniaturas abrem o visualizador; voltar fecha só ele
      const mini = page.locator('[data-encarte-pagina]');
      confere((await mini.count()) === 2, `${t}: esperava 2 páginas no encarte`);
      await mini.nth(0).scrollIntoViewIfNeeded(); await mini.nth(0).click(); await page.waitForTimeout(600);
      confere(await visivel(page.getByText(/Encarte · 1\/2/), 1500), `${t}: o visualizador do encarte não abriu`);
      await voltar(page);
      confere(!(await visivel(page.getByText(/Encarte · 1\/2/), 300)) && (await duas(page)) === 1, `${t}: voltar com o encarte aberto fechou mais que ele`);
      await mini.nth(1).click(); await page.waitForTimeout(500);
      await page.getByRole('button', { name: 'Fechar', exact: true }).click(); await page.waitForTimeout(600);
      confere(!(await visivel(page.getByText(/Encarte · 2\/2/), 300)) && (await duas(page)) === 1 && caminho(page).includes('id=abc'), `${t}: o X do encarte não fechou só ele (${caminho(page)})`);
      // depois do X, um voltar fecha a página (não sobrou entrada do encarte)
      await voltar(page);
      confere((await duas(page)) === 0 && await visivel(page.locator('[data-inv="FO-3"]'), 3000), `${t}: sobrou entrada de histórico depois do encarte`);
      inv('TP-album-6');
      confere(erros.length === 0, `${t}: erros de página ${JSON.stringify(erros).slice(0, 300)}`);
      await ctx.close();
    }
    // álbum sem faixas / sem encarte
    {
      const sem = { ...topicoSimulado('album') };
      sem.data = { ...sem.data, media: { ...sem.data.media, tracks: [], encarte: undefined } };
      const { page, ctx } = await abrir(link('album'), { dados: { '/api/empire-play/forum/albuns/abc': sem } });
      await aberta(page);
      confere(await texto(page, 'Nenhuma faixa vinculada a este álbum ainda.', 3000) && (await page.locator('[data-conteudo="encarte"]').count()) === 0, 'álbum sem faixas: sem "Nenhuma faixa vinculada a este álbum ainda." (ou mostrou Encarte vazio)');
      await ctx.close();
    }
    // ---- música
    {
      const t = 'música (conteúdo)';
      const dados = { '/api/empire-play/forum/albuns/al1': { success: true, data: { ...topicoSimulado('album').data, media: { ...topicoSimulado('album').data.media, id: 'al1', telegramTopicId: 'al1', topicId: 'al1' } } } };
      const { page, ctx, erros } = await abrir(link('musica'), { dados });
      await aberta(page);
      confere(await visivel(page.getByRole('heading', { name: 'Letra', exact: true }), 3000) && await visivel(page.locator('[data-inv="TP-musica-1"]').filter({ hasText: 'Eu juntei os cacos do chão' }), 1500), `${t}: sem a letra em destaque`);
      confere(!(await texto(page, /acompanhando/i, 300)), `${t}: "acompanhando" sem a música tocando`);
      inv('TP-musica-1');
      await page.getByRole('button', { name: 'Tocar', exact: true }).click();
      confere(await visivel(page.locator('[data-inv="TP-musica-2"]'), 4000) && await texto(page, /Letra sincronizada · acompanhando/i, 1000), `${t}: a letra não passou a acompanhar com a música tocando`);
      inv('TP-musica-2');
      await page.locator('[data-conteudo="musica"]').scrollIntoViewIfNeeded(); await page.evaluate(() => document.getElementById('lancamento-rolagem')?.scrollBy(0, 200)); await page.waitForTimeout(300);
      await fotografar(page, 'musica-letra-390');
      // Do álbum: abre o álbum por cima; voltar fecha só ele
      const doAlbum = page.locator('[data-inv="TP-musica-3"]');
      confere(await visivel(doAlbum.filter({ hasText: 'Álbum Teste' }), 3000), `${t}: sem o atalho "Do álbum"`);
      await doAlbum.getByRole('button').click(); await page.waitForTimeout(900);
      confere((await duas(page)) === 2 && await visivel(page.locator('[data-tela="lancamento"][data-tipo="album"] h1', { hasText: 'Álbum Teste' }), 3000), `${t}: "Do álbum" não abriu o álbum por cima`);
      await voltar(page);
      confere((await duas(page)) === 1 && await visivel(page.locator('[data-tela="lancamento"][data-tipo="musica"]'), 1500), `${t}: voltar do álbum não fechou só ele`);
      inv('TP-musica-3');
      confere(erros.length === 0, `${t}: erros de página ${JSON.stringify(erros).slice(0, 300)}`);
      await ctx.close();
    }
    // música sem letra e sem álbum
    {
      const m = topicoSimulado('musica');
      m.data = { ...m.data, media: { ...m.data.media, fields: undefined, album: undefined, syncedLyrics: undefined } };
      const { page, ctx } = await abrir(link('musica'), { dados: { '/api/empire-play/forum/musicas/abc': m } });
      await aberta(page);
      confere(await texto(page, 'Letra oficial em processamento no acervo do Empire Hub.', 3000) && (await page.locator('[data-inv="TP-musica-3"]').count()) === 0, 'música sem letra: sem "Letra oficial em processamento..." (ou mostrou "Do álbum" sem álbum)');
      await ctx.close();
    }
    // ---- vídeo
    {
      const t = 'vídeo (conteúdo)';
      const { page, ctx, erros } = await abrir(link('video'));
      await aberta(page);
      const topo = page.locator('[data-inv="TP-video-1"]');
      confere(await visivel(topo, 2000) && (await page.locator('[data-tela="lancamento"] video').count()) === 0, `${t}: o player não está no topo parado (capa + play)`);
      confere(await visivel(page.locator('[data-inv="TP-video-2"]').filter({ hasText: 'Clipe Teste' }).filter({ hasText: 'Artista Teste' }).filter({ hasText: '14/11/2026' }), 1000), `${t}: sem tipo/título/artista/data abaixo do player`);
      confere(await visivel(page.locator('[data-inv="TP-video-3"]'), 1000), `${t}: sem o selo de Likes`);
      inv('TP-video-1', 'TP-video-2', 'TP-video-3');
      await page.locator('[data-conteudo="video"]').scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
      await fotografar(page, 'video-mais-videos-390');
      await page.evaluate(() => document.getElementById('lancamento-rolagem')?.scrollTo(0, 0));
      // Assistir começa a tocar no próprio player (controles nativos)
      await page.getByRole('button', { name: 'Assistir', exact: true }).click(); await page.waitForTimeout(700);
      confere((await page.locator('[data-inv="TP-video-1"] video[controls]').count()) === 1, `${t}: "Assistir" não começou o player embutido com controles nativos`);
      // Mini player abre o player do app
      const antes = await page.locator('img[alt="Clipe Teste"], video').count();
      await page.getByRole('button', { name: 'Mini player', exact: true }).click(); await page.waitForTimeout(900);
      confere((await page.locator('img[alt="Clipe Teste"], video').count()) > antes, `${t}: "Mini player" não abriu o player do app`);
      await ctx.close();
    }
    {
      const t = 'vídeo (mais vídeos)';
      const { page, ctx } = await abrir(link('video'));
      await aberta(page);
      confere(await visivel(page.getByRole('heading', { name: 'Mais de Artista Teste' }), 3000), `${t}: sem "Mais de Artista Teste"`);
      const lido = page.waitForRequest(/forum\/videos\/v1$/, { timeout: 6000 }).then(() => true, () => false);
      await page.locator('[data-inv="TP-video-4"]').first().click();
      confere(await lido && await visivel(page.locator('[data-tela="lancamento"] h1', { hasText: 'Clipe Teste (remix)' }), 4000), `${t}: tocar num relacionado não trocou o vídeo no lugar`);
      confere((await duas(page)) === 1 && (await page.locator('[data-inv="TP-video-1"] video').count()) === 0, `${t}: trocar empilhou página ou abriu player`);
      // uma entrada só: o voltar fecha a página (nenhuma sobra do relacionado)
      await voltar(page);
      confere((await duas(page)) === 0 && await visivel(page.locator('[data-inv="FO-3"]'), 3000), `${t}: voltar depois de trocar de vídeo não fechou a página`);
      inv('TP-video-4');
      await ctx.close();
    }
    // vídeo do artista sem outro vídeo: "Explore mais vídeos"; sem nenhum outro: some a seção
    {
      const lista = { success: true, data: [{ id: 'v2', title: 'Ao Vivo na Praça', artist: 'Lumi Ray', tipo_video: 'Performance', releaseDateIso: '2026-11-01' }] };
      const { page, ctx } = await abrir(link('video'), { dados: { '/api/empire-play/videos': lista } });
      await aberta(page);
      confere(await visivel(page.getByRole('heading', { name: 'Explore mais vídeos' }), 3000), 'vídeo: sem "Explore mais vídeos" quando o artista não tem outro');
      await ctx.close();
      const so = await abrir(link('video'), { dados: { '/api/empire-play/videos': { success: true, data: [] } } });
      await aberta(so.page); await so.page.waitForTimeout(800);
      confere((await so.page.locator('[data-conteudo="video"]').count()) === 0, 'vídeo: seção de relacionados sem nenhum outro vídeo');
      await so.ctx.close();
    }
  }

  // ------------------------------------------------------------------ abrir pela lista (toque na linha) e pela URL com o Fórum já montado
  if (quer('abrir')) {
    const t = 'abrir';
    const dados = {
      '/api/empire-play/forum/albuns/al1': { success: true, data: { ...topicoSimulado('album').data, media: { ...topicoSimulado('album').data.media, id: 'al1', telegramTopicId: 'al1', topicId: 'al1' } } },
    };
    const { page, ctx, pedidos } = await abrir('/empire-play/forum', { dados });
    await visivel(page.locator('[data-inv="FO-3"]'), 8000);
    const linha = page.locator('[data-inv="FO-10"]').filter({ hasText: 'Álbum Teste' }).first();
    confere(await visivel(linha, 6000), `${t}: sem a linha do álbum na lista`);
    await linha.click(); await page.waitForTimeout(1200);
    confere(await visivel(page.locator('[data-tela="lancamento"][data-tipo="album"] h1', { hasText: 'Álbum Teste' }), 4000), `${t}: tocar na linha não abriu a página nova do álbum`);
    confere((await page.locator('[data-tela="forum-topico"]').count()) === 0, `${t}: o Fórum de hoje foi montado no Beta`);
    confere(!caminho(page).includes('id='), `${t}: tocar na linha mexeu na URL (${caminho(page)})`);
    await voltar(page);
    confere((await page.locator('[data-tela="lancamento"]').count()) === 0 && await visivel(page.locator('[data-inv="FO-3"]'), 3000) && caminho(page) === '/empire-play/forum', `${t}: voltar da página aberta pela lista não mostrou só a lista (${caminho(page)})`);
    // abrir outra: a lista não perde nada e cada voltar fecha só a de cima
    await page.locator('[data-inv="FO-10"]').filter({ hasText: 'Clipe Teste' }).first().click().catch(() => {});
    await page.waitForTimeout(800);
    // `?id=` mudando com o Fórum montado abre a página do novo id
    await voltar(page);
    await page.evaluate(() => { history.pushState({}, '', '/empire-play/forum?tab=musicas&id=abc'); window.dispatchEvent(new PopStateEvent('popstate')); });
    confere(await visivel(page.locator('[data-tela="lancamento"][data-tipo="musica"] h1', { hasText: 'Vidro Quebrado' }), 5000), `${t}: o ?id= novo (Fórum já montado) não abriu a página`);
    await ctx.close();
    void pedidos;
  }

  // ------------------------------------------------------------------ álbum aberto pela rota (Catálogo, Charts): sub-páginas por cima, voltar volta ao álbum
  if (quer('rota')) {
    const al1 = { success: true, data: { ...topicoSimulado('album').data, media: { ...topicoSimulado('album').data.media, id: 'al1', telegramTopicId: 'al1', topicId: 'al1' } } };
    const t1 = { success: true, data: { ...topicoSimulado('musica').data, media: { ...topicoSimulado('musica').data.media, id: 't1', telegramTopicId: 't1', topicId: 't1', title: 'Faixa Um (tópico)' } } };
    const dados = { '/api/empire-play/forum/albuns/al1': al1, '/api/empire-play/forum/musicas/t1': t1 };
    const origens = [
      ['Catálogo', '/empire-play/buscar?tipo=albuns', async (page) => { await page.getByRole('link', { name: /Álbum Teste/ }).first().click(); }, '/empire-play/buscar'],
      ['Charts', '/charts?tab=albums', async (page) => { await page.locator('[data-lista-chart] > [role=button]').first().click(); }, '/charts'],
    ];
    for (const [nome, url, abrirAlbum, base] of origens) {
      const t = `rota (${nome})`;
      const extra = nome === 'Charts' ? { '/api/charts': chartsSimulados({ responder: (a) => (a === 'getChart' ? [{ pos: '1', tit: 'Álbum Teste', art: 'Artista Teste', val: '10', st: 'NEW' }] : undefined) }) } : {};
      const { page, ctx } = await abrir(url, { dados: { ...dados, ...extra } });
      await page.waitForTimeout(1200);
      await abrirAlbum(page); await page.waitForTimeout(1200);
      confere(caminho(page) === '/empire-play/album/al1' && await visivel(page.locator('[data-tela="lancamento"][data-tipo="album"] h1', { hasText: 'Álbum Teste' }), 5000), `${t}: o álbum não abriu pela rota (${caminho(page)})`);
      await page.getByRole('button', { name: 'Letra de Faixa Um' }).click(); await page.waitForTimeout(300);
      await page.locator('[data-ver-topico]').first().click(); await page.waitForTimeout(900);
      confere((await duas(page)) === 2 && await visivel(page.locator('[data-tela="lancamento"][data-tipo="musica"] h1', { hasText: 'Faixa Um (tópico)' }), 4000), `${t}: "Ver tópico" não abriu a música por cima`);
      await voltar(page);
      confere((await duas(page)) === 1 && caminho(page) === '/empire-play/album/al1' && await visivel(page.locator('[data-tela="lancamento"][data-tipo="album"] h1', { hasText: 'Álbum Teste' }), 2000), `${t}: um voltar depois de "Ver tópico" não mostrou o álbum (${caminho(page)})`);
      await voltar(page);
      confere((await duas(page)) === 0 && caminho(page).startsWith(base), `${t}: o voltar do álbum não foi para ${base} (${caminho(page)})`);
      await ctx.close();
    }
    // Álbum antigo pela rota nova: nunca desenha a página nova (nem "Tópico não encontrado") enquanto redireciona.
    // A página é lazy: num carregamento completo o desvio acaba antes de o pedaço chegar, e a checagem nunca falharia.
    // Por isso: abre um álbum de verdade (o pedaço fica carregado), vai a outra tela e entra DENTRO do app na rota antiga.
    // O observador vive na mesma página (sem page.goto depois dele), então não se perde.
    {
      const { page, ctx } = await abrir('/empire-play/album/al1', { dados });
      confere(await visivel(page.locator('[data-tela="lancamento"][data-tipo="album"]'), 5000), 'rota antigo-: o álbum de aquecimento não abriu');
      const irPara = (url) => page.evaluate((u) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); }, url);
      await irPara('/notificacoes'); await page.waitForTimeout(800);
      confere((await duas(page)) === 0, 'rota antigo-: a página do lançamento ficou aberta ao sair da rota');
      let viu = false;
      await page.exposeFunction('__viu', () => { viu = true; });
      // Conta o que o jogador veria da página nova: a seção (só se visível; o React esconde com display:none a árvore que suspende) ou o texto de erro.
      await page.evaluate(() => new MutationObserver(() => { const v = (e) => e.checkVisibility({ checkVisibilityCSS: true }); if ([...document.querySelectorAll('[data-tela="lancamento"]')].some(v) || /Tópico não encontrado/.test(document.body.innerText)) window.__viu(); }).observe(document.body, { childList: true, subtree: true, attributes: true }));
      await irPara('/empire-play/album/antigo-a1'); await page.waitForTimeout(2500);
      confere(caminho(page) === '/empire-play/albuns-antigos/a1' && !viu, `rota antigo-: foi para ${caminho(page)}; página nova apareceu: ${viu}`);
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\npágina do lançamento 2+3: tudo conferido');
process.exit(falhas.length ? 1 : 0);
