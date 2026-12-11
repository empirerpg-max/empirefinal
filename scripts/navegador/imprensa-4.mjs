// Imprensa (fase 4, E3): Task 16 (fileira de 6 abas, News vinda do Social, links antigos) e Task 17 (modais).
//   node scripts/navegador/imprensa-4.mjs     (BASE padrão :8799; BLOCOS=abas,link,modais)
// A versão anterior (BASE_ANTERIOR) também é conferida: 5 botões de hoje, sem News no /acervo, News ainda no /social.
import { carregarPlaywright, abrirPagina, irNoApp, BASE_PADRAO } from './comum.mjs';
import { DADOS_SOCIAL } from './dados-social-4.mjs';
import { conferirLayoutLargo } from './layout-largo.mjs';

const BASE = BASE_PADRAO;
const BASE_ANTERIOR = process.env.BASE_ANTERIOR || 'http://localhost:8798';
const BLOCOS = (process.env.BLOCOS || '').split(',').filter(Boolean);
const quer = (b) => !BLOCOS.length || BLOCOS.includes(b);
let falhas = 0;
const confere = (ok, msg, extra) => { console.log(`${ok ? 'OK   ' : 'FALHA'} ${msg}${ok || extra === undefined ? '' : '  ' + JSON.stringify(extra)}`); if (!ok) falhas++; };

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

const NEWS = [
  { id: 'nw-1', autor: 'Íris Sol', titulo: 'Íris Sol bate recorde de streams', conteudo: 'A artista passou de 1 bilhão de reproduções em menos de um ano.', imagem: '', data: '2026-11-30T10:00:00Z', telegramId: 'jogador-teste' },
  { id: 'nw-2', autor: 'Nova Valente', titulo: 'Neon Tour anuncia show extra em São Paulo', conteudo: 'Ingressos abertos hoje.', imagem: '', data: '2026-11-29T10:00:00Z', telegramId: 'outro', origemTipo: 'tour', origemId: 't9', origemShow: '3' },
  { id: 'nw-3', autor: 'Kai Moreau', titulo: 'Kai Moreau fala sobre o novo álbum com um título bem comprido para quebrar linha em tela estreita', conteudo: 'Entrevista exclusiva.', imagem: '', data: '2026-11-28T10:00:00Z', telegramId: 'outro' },
];
const REVISTAS = [{ id: 'r1', titulo: 'Rolling Empire · Nov', artista: 'Íris Sol', capa: '', data: '2026-11-29', paginas: ['https://exemplo.test/p1.png', 'https://exemplo.test/p2.png', 'https://exemplo.test/p3.png', 'https://exemplo.test/p4.png', 'https://exemplo.test/p5.png', 'https://exemplo.test/p6.png', 'https://exemplo.test/p7.png', 'https://exemplo.test/p8.png', 'https://exemplo.test/p9.png', 'https://exemplo.test/p10.png', 'https://exemplo.test/p11.png', 'https://exemplo.test/p12.png', 'https://exemplo.test/p13.png', 'https://exemplo.test/p14.png', 'https://exemplo.test/p15.png', 'https://exemplo.test/p16.png', 'https://exemplo.test/p17.png', 'https://exemplo.test/p18.png', 'https://exemplo.test/p19.png', 'https://exemplo.test/p20.png', 'https://exemplo.test/p21.png', 'https://exemplo.test/p22.png', 'https://exemplo.test/p23.png', 'https://exemplo.test/p24.png', `TXT::${JSON.stringify({ titulo: 'Editorial', corpo: 'Um texto de página.' })}`], telegram_id: 'jogador-teste', musicas: [] }];
const ENTREVISTAS = [{ id: 'e1', titulo: 'Entrevista: Íris Sol', artista: 'Íris Sol', capa: '', data: '2026-11-28', perguntas: [{ pergunta: 'Como foi gravar o disco?', resposta: 'Intenso e divertido.' }, { pergunta: 'E a turnê?', resposta: 'Vem aí.' }], telegram_id: 'jogador-teste', musicas: [] }];
const METACRITIC = { success: true, data: { semanaId: '2026-W48', geradoEm: null, itens: [
  { id: 'm1', tipo: 'musicas', titulo: 'Vidro Quebrado', artista: 'Nova Valente', artistaPrincipal: 'Nova Valente', artistaFotoUrl: null, capaUrl: null, nota: 91, genero: 'Pop', releaseDateIso: '2026-10-01' },
  { id: 'm2', tipo: 'albuns', titulo: 'Ruído Branco', artista: 'Dante Cruz', artistaPrincipal: 'Dante Cruz', artistaFotoUrl: null, capaUrl: null, nota: 84, genero: 'Rock', releaseDateIso: '2026-09-10' },
] } };
const PITCHFORK = { success: true, data: { edicoes: [
  { tipo: 'BEST_NEW_TRACK', periodoId: '2026-11', titulo: 'Vidro Quebrado', artista: 'Nova Valente', capaUrl: null, nota: 9.1, texto: 'Uma faixa que cresce a cada audição.', linkTipo: null, linkId: null, geradoEm: null, curtidas: 3, curtidoPorMim: false, comentarios: 1 },
  { tipo: 'TOP_ARTIST', periodoId: '2026-11', titulo: 'Íris Sol', artista: 'Íris Sol', capaUrl: null, nota: null, texto: 'A artista do mês.', linkTipo: null, linkId: null, geradoEm: null, curtidas: 0, curtidoPorMim: false, comentarios: 0 },
] } };
const DADOS = {
  ...DADOS_SOCIAL,
  '/api/social/news': NEWS,
  '/api/acervo/revistas': REVISTAS,
  '/api/acervo/entrevistas': ENTREVISTAS,
  '/api/acervo/metacritic': METACRITIC,
  '/api/acervo/pitchfork': PITCHFORK,
  '/api/acervo/pitchfork/meses': { success: true, data: { meses: [] } },
  '/api/social/comentarios': [],
  '/api/artistas/listar-todos': { success: true, data: [{ nome: 'Íris Sol', gravadora: 'Empire', fortuna_total: 5000000 }, { nome: 'Dante Cruz', gravadora: 'Empire', fortuna_total: 3000000 }] },
};

async function abrir(largura, { versao = 'beta', rota = '/acervo', perfil = 'jogador', ms = 1800, dados = DADOS, antes } = {}) {
  for (let vez = 1; ; vez++) {
    const base = versao === 'beta' ? BASE : BASE_ANTERIOR;
    const r = await abrirPagina(browser, { largura, altura: 800, perfil, beta: { modo: 'todos', versao }, dados, base });
    try {
      if (antes) await antes(r.page);
      await r.page.goto(base + '/notificacoes');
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
const visivel = async (loc, ms = 4000) => { try { await loc.first().waitFor({ state: 'visible', timeout: ms }); return true; } catch { return false; } };
const caminho = (page) => page.evaluate(() => location.pathname + location.search);
const voltar = async (page, ms = 700) => { await page.evaluate(() => history.back()); await page.waitForTimeout(ms); };
const fileira = (page) => page.locator('[role="group"][aria-label="Imprensa"]');
/** Texto inteiro: nenhum item cortado nem com reticências. */
const medirItens = (loc) => loc.locator('[data-scroll-item]').evaluateAll((els) => els.map((e) => {
  const alvo = e.querySelector('button, a') || e;
  let span = null;
  const w = document.createTreeWalker(alvo, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) if (n.textContent.trim()) span = n.parentElement;
  const s = span ? getComputedStyle(span) : null;
  return { texto: alvo.textContent.trim(), cortado: span ? span.scrollWidth > span.clientWidth + 1 : false, reticencias: (s ? s.textOverflow === 'ellipsis' : false) || alvo.textContent.includes('…'), pressionado: alvo.getAttribute('aria-pressed') === 'true' };
}));
const ABAS = ['News', 'Revistas', 'Entrevistas', 'Forbes', 'Metacritic', 'Empirefork'];
const clicarAba = async (page, nome) => { await fileira(page).getByRole('button', { name: nome, exact: true }).click(); await page.waitForTimeout(700); };

try {
  if (quer('abas')) {
    for (const largura of [320, 390, 1300]) {
      const { page, ctx, erros } = await abrir(largura);
      const t = `beta ${largura}`;
      confere(await visivel(fileira(page)), `${t}: fileira da Imprensa aparece`);
      const itens = await medirItens(fileira(page));
      const textos = itens.map((i) => i.texto);
      confere(JSON.stringify(textos.slice(0, 6)) === JSON.stringify(ABAS), `${t}: as 6 abas na ordem News · Revistas · Entrevistas · Forbes · Metacritic · Empirefork`, textos);
      confere(textos[6] === 'Awards', `${t}: o atalho Awards de hoje continua (link, depois das abas)`, textos);
      confere(itens.every((i) => !i.cortado && !i.reticencias), `${t}: nenhum texto cortado nem com "…"`, itens.filter((i) => i.cortado || i.reticencias));
      confere(itens.filter((i) => i.pressionado).map((i) => i.texto).join() === 'News', `${t}: News é a aba de entrada`, itens.filter((i) => i.pressionado));
      const h2 = page.locator('[data-aba-news] h2', { hasText: /Empire\s*News/ });
      confere(await visivel(h2), `${t}: News mostra o cabeçalho "Empire News"`);
      confere((await page.locator('[data-news]').count()) === NEWS.length, `${t}: News lista as ${NEWS.length} matérias`);
      confere(await visivel(page.getByRole('button', { name: 'Publicar notícia' })), `${t}: "Publicar notícia" aparece`);
      // ⋯ só nas matérias de quem publicou
      confere((await page.getByRole('button', { name: /Mais opções da matéria/ }).count()) === 1, `${t}: ⋯ só na matéria do próprio jogador`);
      // cada aba abre o conteúdo de hoje
      await clicarAba(page, 'Revistas');
      confere(await visivel(page.getByText('Rolling Empire · Nov')), `${t}: Revistas mostra as edições`);
      await clicarAba(page, 'Entrevistas');
      confere(await visivel(page.getByText('Entrevista: Íris Sol')), `${t}: Entrevistas mostra as entrevistas`);
      await clicarAba(page, 'Forbes');
      confere(await visivel(page.getByText('Íris Sol', { exact: true })) && await visivel(page.getByText('Dante Cruz', { exact: true })), `${t}: Forbes mostra o ranking de fortuna`);
      await clicarAba(page, 'Metacritic');
      for (const sub of ['Destaques', 'Ranking', 'Artistas', 'Recentes', 'Estilo', 'Ano']) confere(await visivel(page.getByRole('button', { name: sub, exact: true }), 2500), `${t}: Metacritic tem a sub-aba "${sub}"`);
      await clicarAba(page, 'Empirefork');
      confere(await visivel(page.getByText('Vidro Quebrado').first()), `${t}: Empirefork mostra a edição (Best New Track)`);
      await clicarAba(page, 'News');
      confere(await visivel(h2), `${t}: voltar para News mostra as matérias de novo`);
      confere(erros.length === 0, `${t}: sem erro no console`, erros.slice(0, 3));
      await ctx.close();
    }
    // layout largo
    for (const largura of [768, 1300, 1893]) {
      const { page, ctx } = await abrir(largura);
      const ps = await conferirLayoutLargo(page, { tela: '[data-tela="imprensa"]' });
      confere(ps.length === 0, `layout largo ${largura}`, ps);
      await ctx.close();
    }
    // versão anterior: os 5 botões de hoje, intactos
    for (const largura of [320, 390, 1300]) {
      const { page, ctx, erros } = await abrir(largura, { versao: 'anterior' });
      const t = `anterior ${largura}`;
      const rotulos = await page.locator('div.flex-wrap > button').allInnerTexts();
      confere(JSON.stringify(rotulos.map((r) => r.trim().toLowerCase())) === JSON.stringify(['Revistas', 'Entrevistas', 'Forbes', 'Metacritic', 'Empirefork'].map((r) => r.toLowerCase())), `${t}: os 5 botões de hoje`, rotulos);
      confere((await page.getByRole('link', { name: 'Awards' }).count()) === 1, `${t}: link Awards de hoje`);
      confere((await page.locator('[role="group"][aria-label="Imprensa"]').count()) === 0, `${t}: sem a fileira nova`);
      confere((await page.getByText('Empire News').count()) === 0, `${t}: o /acervo não tem News`);
      confere(await visivel(page.getByText('Rolling Empire · Nov')), `${t}: abre em Revistas`);
      confere(erros.length === 0, `${t}: sem erro no console`, erros.slice(0, 3));
      await ctx.close();
    }
    // a versão anterior do /social continua com a aba News
    {
      const { page, ctx } = await abrir(390, { versao: 'anterior', rota: '/social?aba=News' });
      confere(await visivel(page.locator('h2', { hasText: /Empire\s*News/ })), 'anterior: /social?aba=News continua mostrando a News');
      confere((await caminho(page)).startsWith('/social'), 'anterior: continua em /social', await caminho(page));
      await ctx.close();
    }
    // o Beta do Social não tem mais a aba News
    {
      const { page, ctx } = await abrir(390, { rota: '/social' });
      const itens = await medirItens(page.locator('main[data-tela="social"] [role="group"]').first());
      confere(!itens.some((i) => i.texto === 'News'), 'beta: a fileira do Social não tem News', itens.map((i) => i.texto));
      confere(itens.some((i) => i.texto === 'Imprensa'), 'beta: a fileira do Social tem Imprensa');
      await ctx.close();
    }
  }

  if (quer('link')) {
    // /social?aba=News e /social?postId=<news> no Beta abrem na Imprensa; o postId abre a matéria
    {
      const { page, ctx } = await abrir(390, { rota: '/social?aba=News' });
      confere((await caminho(page)).startsWith('/acervo'), 'link: /social?aba=News vai para a Imprensa', await caminho(page));
      confere(await visivel(page.locator('[data-aba-news] h2')), 'link: e mostra a News');
      await voltar(page);
      confere((await caminho(page)).startsWith('/notificacoes'), 'link: um voltar a mais cai na tela anterior (a entrada do /social foi substituída)', await caminho(page));
      await ctx.close();
    }
    {
      const { page, ctx, erros } = await abrir(390, { rota: '/social?postId=nw-3' });
      confere((await caminho(page)).startsWith('/acervo'), 'link: /social?postId=<News> vai para a Imprensa', await caminho(page));
      confere(await visivel(page.getByRole('heading', { name: /Kai Moreau fala sobre o novo álbum/ })), 'link: a matéria do postId abre');
      await voltar(page);
      confere(!(await visivel(page.getByRole('button', { name: 'Fechar', exact: true }), 600)), 'link: o voltar fecha só a matéria');
      confere((await caminho(page)).startsWith('/acervo'), 'link: e continua na Imprensa', await caminho(page));
      await voltar(page);
      confere((await caminho(page)).startsWith('/notificacoes'), 'link: um voltar a mais cai na tela anterior', await caminho(page));
      confere(erros.length === 0, 'link: sem erro no console', erros.slice(0, 3));
      await ctx.close();
    }
    // post comum continua no Social
    {
      const { page, ctx } = await abrir(390, { rota: '/social?postId=ig-1' });
      confere((await caminho(page)).startsWith('/social'), 'link: /social?postId=<post> continua no Social', await caminho(page));
      await ctx.close();
    }
    // versão anterior: o comportamento de hoje (fica no /social)
    {
      const { page, ctx } = await abrir(390, { versao: 'anterior', rota: '/social?postId=nw-3' });
      confere((await caminho(page)).startsWith('/social'), 'link: anterior fica no /social com o postId da News', await caminho(page));
      await ctx.close();
    }
    // matéria: ler, comentar (comum e de turnê) e voltar
    {
      const { page, ctx } = await abrir(390, { rota: '/social' });
      await page.getByRole('link', { name: 'Imprensa', exact: true }).click();
      await page.waitForTimeout(1200);
      confere((await caminho(page)).startsWith('/acervo'), 'news: Imprensa abre /acervo', await caminho(page));
      await page.locator('[data-news="nw-1"] button').first().click();
      await page.waitForTimeout(700);
      confere(await visivel(page.getByRole('heading', { name: 'Íris Sol bate recorde de streams' })), 'news: ler a matéria abre a leitura');
      confere(await visivel(page.getByRole('button', { name: 'Editar', exact: true })) && await visivel(page.getByRole('button', { name: 'Excluir', exact: true })), 'news: quem publicou vê Editar e Excluir');
      await page.getByRole('button', { name: 'Comentar', exact: true }).click();
      await page.waitForTimeout(900);
      confere(await visivel(page.getByPlaceholder(/Comentar como/)), 'news: Comentar abre os comentários da matéria');
      await voltar(page);
      confere(!(await visivel(page.getByPlaceholder(/Comentar como/), 600)), 'news: o voltar fecha só os comentários');
      confere((await caminho(page)).startsWith('/acervo'), 'news: continua na Imprensa', await caminho(page));
      await voltar(page);
      confere((await caminho(page)).startsWith('/social'), 'news: um voltar a mais cai na tela anterior (Social)', await caminho(page));
      await ctx.close();
    }
    {
      const { page, ctx } = await abrir(390, { rota: '/acervo' });
      await page.locator('[data-news="nw-2"] button').first().click();
      await page.waitForTimeout(700);
      confere((await page.getByRole('button', { name: 'Editar', exact: true }).count()) === 0, 'news: quem não publicou não vê Editar');
      await page.getByRole('button', { name: 'Comentar', exact: true }).click();
      await page.waitForTimeout(1500);
      const c = await caminho(page);
      confere(c.startsWith('/tours/') && c.includes('id=t9'), 'news: a notícia de turnê abre os comentários da turnê', c);
      await voltar(page, 1200);
      confere((await caminho(page)).startsWith('/acervo'), 'news: voltar da turnê cai na Imprensa', await caminho(page));
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}
console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTUDO OK');
process.exit(falhas ? 1 : 0);
