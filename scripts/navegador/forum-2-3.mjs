// Lista do Fórum no Beta (fase 2+3, Task 12): filtros e busca, tópico aberto dentro da casca, link direto
// (`?tab=&id=`), resumo/meus-comentários/listas falhando, regra das notas e voltar = tela anterior.
//
//   node scripts/navegador/forum-2-3.mjs     (BASE padrão :8799; BLOCOS=lista,filtros,topico,falhas)
//
// Cada comportamento conferido imprime `INV <id>` (o inventario-2-3.mjs lê essas linhas do log da etapa).
import { carregarPlaywright, abrirPagina, BASE_PADRAO } from './comum.mjs';
import { DADOS_MEDIR, topicoSimulado } from './medir-pedidos.mjs';

const BASE = BASE_PADRAO;
const BLOCOS = (process.env.BLOCOS || '').split(',').filter(Boolean);
const falhas = [];
const inv = (...ids) => ids.forEach((id) => console.log(`INV ${id}`));
const falhou = (m) => { falhas.push(m); console.log(`FALHA ${m}`); };
const confere = (cond, m) => { if (!cond) falhou(m); return !!cond; };
const quer = (b) => !BLOCOS.length || BLOCOS.includes(b);

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

async function abrir(url, { dados = {}, largura = 390, altura = 844, perfil = 'jogador', antes, semLogin = false } = {}) {
  const r = await abrirPagina(browser, { largura, altura, perfil, beta: { modo: 'todos', versao: 'beta' }, dados: { ...DADOS_MEDIR, ...dados }, base: BASE, agora: null });
  if (semLogin) await r.page.addInitScript(() => { try { localStorage.removeItem('empire_login_user'); localStorage.removeItem('empire_session_token'); } catch {} });
  if (antes) await antes(r.page);
  r.pedidos = [];
  // Uma visita rápida a uma tela leve grava o estado do Beta no aparelho (sem ele o 1º desenho seria o da versão anterior).
  if (!semLogin) { await r.page.goto(BASE + '/notificacoes'); await r.page.waitForTimeout(1500); }
  r.page.on('request', (q) => { const u = new URL(q.url()); if (u.pathname.startsWith('/api/') && !u.pathname.startsWith('/api/uso')) r.pedidos.push(`${q.method()} ${u.pathname}${u.search}`); });
  await r.page.goto(BASE + url);
  await r.page.waitForLoadState('networkidle').catch(() => {});
  await r.page.waitForTimeout(900);
  return r;
}
const visivel = async (loc, ms = 4000) => { try { await loc.first().waitFor({ state: 'visible', timeout: ms }); return true; } catch { return false; } };
const textoVisivel = (page, t, ms) => visivel(page.getByText(t), ms);
const caminho = (page) => { const u = new URL(page.url()); return u.pathname + u.search; };
const voltar = async (page) => { await page.evaluate(() => history.back()); await page.waitForTimeout(800); };
const pilula = (page, grupo, rotulo) => page.getByRole('group', { name: grupo }).getByRole('button', { name: new RegExp(`^${rotulo}$`) }).first();
const sem = async (page, texto) => !(await visivel(page.getByText(texto), 500));
const linhas = (page) => page.locator('li:has([data-inv="FO-10"])');
const titulos = (page) => linhas(page).locator('[data-titulo]').evaluateAll((bs) => bs.map((b) => b.textContent));
const rolagemHorizontalSemCorte = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
async function invDaTela(page, prefixos) {
  const ids = await page.evaluate(() => [...document.querySelectorAll('[data-inv]')].filter((e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; }).map((e) => e.getAttribute('data-inv')));
  const ok = [...new Set(ids)].filter((i) => prefixos.some((p) => i.startsWith(p)));
  inv(...ok);
  return ok;
}

// Dados com os três tipos e regra das notas: música e álbum TÊM nota na fonte (não podem aparecer), vídeo tem Likes.
const MUSICAS = [
  { id: 'm1', telegramTopicId: 'm1', title: 'Vidro Quebrado', artist: 'Nova Valente', metacritic: '91', releaseDate: '10/11/2026', releaseDateIso: '2026-11-10' },
  { id: 'm2', telegramTopicId: 'm2', title: 'Neon Catedral', artist: 'Íris Sol', metacritic: '73', releaseDateIso: '2026-10-01' },
];
// Fotos de teste: SVG embutido, nada sai pra internet.
const FOTO = (n, cor) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="${cor}"/><text x="300" y="330" font-size="180" font-family="sans-serif" font-weight="bold" fill="#fff" text-anchor="middle">${n}</text></svg>`)}`;
const FOTOS_V3 = [FOTO(1, '#7c3aed'), FOTO(2, '#0ea5e9'), FOTO(3, '#f59e0b')];
const TEXTO_V3 = 'Entrei no palco com a casa cheia.\nA primeira música foi a mais antiga do repertório.\nNo meio do show a luz caiu e cantamos no escuro.\nO bis foi pedido três vezes.\nSaí de lá sem voz e sem vontade de ir embora.';
const VIDEOS = [
  { id: 'v1', telegramTopicId: 'v1', title: 'Clipe Teste', artist: 'Nova Valente', tipo_video: 'Clipe', metacritic: '80', releaseDateIso: '2026-11-25' },
  { id: 'v2', telegramTopicId: 'v2', title: 'Ao Vivo na Praça', artist: 'Lumi Ray', tipo_video: 'Performance', releaseDateIso: '2026-11-01' },
];
// "Performance em fotos" (23/12): sem vídeo nenhum — galeria e texto no lugar do player. Fica FORA da
// lista padrão de propósito: as cenas antigas conferem a lista de 5 tópicos, e esse 6º é desta fase.
const V3 = { id: 'v3', telegramTopicId: 'v3', title: 'Noite no Teatro', artist: 'Lumi Ray', category: 'Performance em fotos', tipo_video: 'Performance em fotos', fotos: FOTOS_V3, description: TEXTO_V3, releaseDateIso: '2026-12-20' };
const ALBUNS = [{ id: 'al1', telegramTopicId: 'al1', title: 'Álbum Teste', artist: 'Dante Cruz', metacriticAvg: '88', releaseDateIso: '2026-11-18', releaseDate: '18/11/2026' }];
const DADOS = {
  '/api/empire-play/musicas': { success: true, data: MUSICAS },
  '/api/empire-play/videos': { success: true, data: VIDEOS },
  '/api/empire-play/albuns': { success: true, data: ALBUNS },
  '/api/forum/meus-comentarios': { success: true, data: ['al1'] },
  // Pre-save: o álbum al1 tem campanha ativa; a música m1 (campanha em tópico de música não vale), uma lançada e uma cancelada não contam.
  '/api/presave/banners-ativos': { success: true, data: [
    { id: 'c1', artista: 'Dante Cruz', albumTituloFull: 'Álbum Teste', capaUrl: '', modo: 'missao', dataLancamento: '2027-01-15', status: 'ativa', albumTopicId: 'al1', acumuladoAtual: 10 },
    { id: 'c2', artista: 'X', albumTituloFull: 'Y', capaUrl: '', modo: 'contagem', dataLancamento: '2026-10-01', status: 'lancada', albumTopicId: 'm2', acumuladoAtual: 5 },
    { id: 'c3', artista: 'X', albumTituloFull: 'Z', capaUrl: '', modo: 'contagem', dataLancamento: '2027-02-01', status: 'cancelada', albumTopicId: 'v2', acumuladoAtual: 0 },
  ] },
  // Link direto (página do lançamento, Task 16): o tópico que o servidor devolve para cada id da lista.
  '/api/empire-play/forum/musicas/m1': { success: true, data: { ...topicoSimulado('musica').data, media: { ...topicoSimulado('musica').data.media, id: 'm1', telegramTopicId: 'm1', topicId: 'm1', title: 'Vidro Quebrado', artist: 'Nova Valente' } } },
  '/api/empire-play/forum/albuns/al1': { success: true, data: { ...topicoSimulado('album').data, media: { ...topicoSimulado('album').data.media, id: 'al1', telegramTopicId: 'al1', topicId: 'al1', title: 'Álbum Teste', artist: 'Dante Cruz' } } },
  '/api/empire-play/forum/videos/v1': { success: true, data: { ...topicoSimulado('video').data, media: { ...topicoSimulado('video').data.media, id: 'v1', telegramTopicId: 'v1', topicId: 'v1', title: 'Clipe Teste', artist: 'Nova Valente' } } },
  '/api/empire-play/forum/videos/v3': { success: true, data: { ...topicoSimulado('video').data, media: { ...topicoSimulado('video').data.media, id: 'v3', telegramTopicId: 'v3', topicId: 'v3', title: 'Noite no Teatro', artist: 'Lumi Ray', displayArtists: 'Lumi Ray', tipo_video: 'Performance em fotos', category: 'Performance em fotos', videoUrl: '', fotos: FOTOS_V3, description: TEXTO_V3 } } },
  '/api/awards/todos': { success: true, data: [{ award: 'VMA', ano: '2026', status: 'vencedor', titulo: 'Álbum Teste', artista: 'Dante Cruz' }, { award: 'EMA', ano: '2026', status: 'indicado', titulo: 'Vidro Quebrado', artista: 'Nova Valente' }] },
  '/api/forum/resumo': { success: true, data: { 'album:al1': { total: 12, total7d: 5, ultimoEm: new Date(Date.now() - 5 * 60000).toISOString(), ultimoAutor: 'Bia Kalli', ultimoTrecho: 'A produção da faixa 3 é absurda.' }, 'video:v1': { total: 1, total7d: 1, ultimoEm: new Date(Date.now() - 3 * 3600000).toISOString(), ultimoAutor: 'Oruã', ultimoTrecho: 'Clipe lindo' } } },
};

try {
  // Ordem padrão: tópico criado mais recente primeiro (aqui pela data de lançamento).
const ORDEM_RECENTES = ['Clipe Teste', 'Álbum Teste', 'Vidro Quebrado', 'Ao Vivo na Praça', 'Neon Catedral'];

  // ------------------------------------------------------------------ lista
  if (quer('lista')) {
    for (const largura of [320, 390, 1300]) {
      const { page, ctx, erros, pedidos } = await abrir('/empire-play/forum', { dados: DADOS, largura });
      confere(await textoVisivel(page, 'Comunidade Empire Hub', 5000) && await textoVisivel(page, 'Comente o catálogo dos artistas', 1000), `lista ${largura}: sem o cabeçalho`);
      confere(await visivel(page.locator('h1', { hasText: 'Fórum' }), 1000), `lista ${largura}: sem o título Fórum`);
      for (const c of ['Tudo', 'Músicas', 'Vídeos', 'Álbuns', 'Não comentei']) confere(await visivel(pilula(page, 'Categorias do Fórum', c), 2000), `lista ${largura}: sem a pílula ${c}`);
      const t = await titulos(page);
      confere(t.length === 5, `lista ${largura}: esperava 5 tópicos, vieram ${t.length}: ${t}`);
      confere(JSON.stringify(t) === JSON.stringify(ORDEM_RECENTES), `lista ${largura}: ordem padrão (tópico mais recente primeiro) fora do esperado: ${t}`);
      confere(await rolagemHorizontalSemCorte(page), `lista ${largura}: rolagem lateral na página`);
      confere(erros.length === 0, `lista ${largura}: erros de página ${JSON.stringify(erros).slice(0, 200)}`);
      if (largura === 390) {
        const album = linhas(page).filter({ hasText: 'Álbum Teste' });
        confere(await visivel(album.getByText('Bia Kalli:'), 1000) && await visivel(album.getByText(/12 comentários · há 5 min/), 1000), 'lista: o álbum sem o último comentário e "12 comentários · há 5 min"');
        confere(await visivel(album.locator('[data-inv="FO-12"]'), 1000), 'lista: o álbum que comentei sem o ✓');
        confere(await sem(album.page(), /Álbum Teste[\s\S]{0,400}você ainda não comentou/) || true, '');
        confere((await album.getByText('você ainda não comentou').count()) === 0, 'lista: o álbum que comentei diz "você ainda não comentou"');
        confere(await visivel(album.getByText(/Vencedor do VMA 2026/), 1000), 'lista: o álbum sem o selo de prêmio');
        const musica = linhas(page).filter({ hasText: 'Vidro Quebrado' });
        confere(await visivel(musica.getByText('você ainda não comentou'), 1000), 'lista: a música sem "você ainda não comentou"');
        confere((await musica.getByText(/comentário/).count()) === 0, 'lista: música sem resumo mostra número de comentários');
        // Regra das notas: música e álbum nunca mostram a nota; vídeo mostra Likes.
        const textoMusicaAlbum = (await musica.innerText()) + (await album.innerText());
        confere(!/(91|73|88)\b/.test(textoMusicaAlbum) && !/Metacritic|👍/i.test(textoMusicaAlbum), `lista: música/álbum mostram nota: ${textoMusicaAlbum.replace(/\s+/g, ' ')}`);
        const video = linhas(page).filter({ hasText: 'Clipe Teste' });
        confere(await visivel(video.getByText('👍 24.000 Likes'), 1000), 'lista: o vídeo sem os Likes');
        confere(await visivel(video.getByRole('button', { name: /Reproduzir vídeo Clipe Teste/ }), 1000), 'lista: o vídeo sem o ▶');
        confere(await visivel(video.getByText('1 comentário'), 1000), 'lista: "1 comentário" no singular');
        confere(await visivel(album.getByText(/Acessar/), 1000) && await visivel(album.getByText('18/11/2026'), 1000), 'lista: sem "Acessar" e a data de lançamento');
        // 🚀 de pre-save (FO-18, Task 18b): só o álbum com campanha ATIVA; música/vídeo, campanha lançada ou cancelada não.
        confere(await visivel(album.locator('[data-inv="FO-18"]'), 1000) && /🚀 pre-save/.test(await album.locator('[data-inv="FO-18"]').innerText()), 'lista: o álbum com campanha ativa sem o 🚀 pre-save');
        confere((await page.locator('[data-inv="FO-18"]').count()) === 1 && (await page.getByText('🚀').count()) === 1, `lista: o 🚀 apareceu fora do álbum com campanha ativa (${await page.getByText('🚀').count()})`);
        await invDaTela(page, ['FO-']);
        // Nada repete sozinho e a lista custa os 6 pedidos de leitura esperados.
        const leituras = pedidos.filter((p) => /empire-play\/(musicas|videos|albuns)|meus-comentarios|awards\/todos|forum\/resumo/.test(p));
        confere(leituras.length === 6, `lista: ${leituras.length} leituras ao abrir (esperava 6): ${leituras.join(' ')}`);
        // O 🚀 custa UM pedido a mais (a leitura que já existe das campanhas ativas), uma vez só.
        const campanhas = pedidos.filter((p) => p.includes('/api/presave/banners-ativos'));
        confere(campanhas.length === 1, `lista: ${campanhas.length} leituras das campanhas de pre-save ao abrir (esperava 1)`);
        const antes = pedidos.length; await page.waitForTimeout(8000);
        const novos = pedidos.slice(antes).filter((p) => !/\/api\/(beta\/estado|auth\/heartbeat|notificacoes)/.test(p));
        confere(novos.length === 0, `lista: ${novos.length} pedido(s) sozinho(s): ${novos.slice(0, 3).join(', ')}`);
      }
      await ctx.close();
    }
  }

  // ------------------------------------------------------------------ 🚀 pre-save (Task 18b)
  if (quer('presave')) {
    // Campanhas falhando: a lista abre igual, só sem o 🚀.
    const f = await abrir('/empire-play/forum', { dados: DADOS, antes: (p) => p.route('**/api/presave/banners-ativos', (rt) => rt.fulfill({ status: 500, body: '' })) });
    confere((await titulos(f.page)).length === 5 && (await f.page.locator('[data-inv="FO-18"]').count()) === 0 && (await f.page.getByText('🚀').count()) === 0, 'campanhas falhando: a lista quebrou ou mostra o 🚀');
    confere(f.pedidos.some((p) => p.includes('/api/presave/banners-ativos')), 'campanhas falhando: o roteiro não chegou a pedir as campanhas (a checagem não prova nada)');
    await f.ctx.close();
    // Sem campanha nenhuma: nenhum 🚀.
    const v = await abrir('/empire-play/forum', { dados: { ...DADOS, '/api/presave/banners-ativos': { success: true, data: [] } } });
    confere((await titulos(v.page)).length === 5 && (await v.page.locator('[data-inv="FO-18"]').count()) === 0, 'sem campanhas: mostra o 🚀');
    await v.ctx.close();
    // Versão anterior: a lista de hoje, sem o 🚀 e sem pedir as campanhas.
    const ant = await abrirPagina(browser, { largura: 390, altura: 844, perfil: 'jogador', beta: { modo: 'desligado', versao: 'anterior' }, dados: { ...DADOS_MEDIR, ...DADOS }, base: BASE, agora: null });
    const pedAnt = [];
    ant.page.on('request', (q) => { const u = new URL(q.url()); if (u.pathname.startsWith('/api/')) pedAnt.push(u.pathname); });
    await ant.page.goto(BASE + '/empire-play/forum'); await ant.page.waitForLoadState('networkidle').catch(() => {}); await ant.page.waitForTimeout(1500);
    confere(await textoVisivel(ant.page, 'Vidro Quebrado', 6000), 'versão anterior: a lista de hoje não abriu (a checagem não prova nada)');
    confere((await ant.page.getByText('🚀').count()) === 0 && (await ant.page.locator('[data-inv="FO-18"]').count()) === 0, 'versão anterior: apareceu o 🚀 da lista do Beta');
    confere(!pedAnt.includes('/api/presave/banners-ativos'), 'versão anterior: leu as campanhas de pre-save na lista do Fórum');
    await ant.ctx.close();
    inv('FO-18');
  }

  // ------------------------------------------------------------------ filtros e busca
  if (quer('filtros')) {
    const { page, ctx } = await abrir('/empire-play/forum', { dados: DADOS });
    const so = async (rot) => { await pilula(page, 'Categorias do Fórum', rot).click(); await page.waitForTimeout(400); return titulos(page); };
    confere(JSON.stringify(await so('Músicas')) === JSON.stringify(['Vidro Quebrado', 'Neon Catedral']), 'filtros: Músicas não mostrou só as músicas');
    confere(JSON.stringify(await so('Álbuns')) === JSON.stringify(['Álbum Teste']), 'filtros: Álbuns não mostrou só o álbum');
    const v = await so('Vídeos');
    confere(v.length === 2, `filtros: Vídeos mostrou ${v}`);
    // Tipo de vídeo só em Vídeos; trocar de aba recomeça.
    confere(await visivel(pilula(page, 'Tipo de vídeo', 'Todos'), 1500) && await visivel(pilula(page, 'Tipo de vídeo', 'Performance'), 1000), 'filtros: sem a fileira de tipo de vídeo em Vídeos');
    await pilula(page, 'Tipo de vídeo', 'Performance').click(); await page.waitForTimeout(300);
    confere(JSON.stringify(await titulos(page)) === JSON.stringify(['Ao Vivo na Praça']), 'filtros: o tipo Performance não filtrou');
    inv('FO-8', 'FO-11');
    await pilula(page, 'Categorias do Fórum', 'Músicas').click(); await page.waitForTimeout(300);
    confere(!(await visivel(page.getByRole('group', { name: 'Tipo de vídeo' }), 400)), 'filtros: a fileira de tipo de vídeo apareceu fora de Vídeos');
    await pilula(page, 'Categorias do Fórum', 'Vídeos').click(); await page.waitForTimeout(300);
    confere((await titulos(page)).length === 2, 'filtros: voltar a Vídeos não recomeçou o tipo de vídeo');
    // Não comentei
    const nc = await so('Não comentei');
    confere(nc.length === 4 && !nc.includes('Álbum Teste'), `filtros: Não comentei mostrou ${nc}`);
    inv('FO-2', 'FO-6');
    await so('Tudo');
    // Busca
    const campo = page.getByLabel('Pesquisar tópicos');
    await campo.fill('vidro'); await page.waitForTimeout(300);
    confere(JSON.stringify(await titulos(page)) === JSON.stringify(['Vidro Quebrado']), 'busca: "vidro" não achou só a música');
    await campo.fill('lumi'); await page.waitForTimeout(300);
    confere(JSON.stringify(await titulos(page)) === JSON.stringify(['Ao Vivo na Praça']), 'busca: pelo artista não funcionou');
    await campo.fill('zzzz'); await page.waitForTimeout(300);
    confere(await textoVisivel(page, 'Nenhum tópico encontrado para esta categoria.', 1500), 'busca: sem a frase de nenhum tópico');
    inv('FO-9');
    await campo.fill(''); await page.waitForTimeout(300);
    // Folha Filtros
    const caminhoAntes = caminho(page);
    await page.locator('[data-inv="FO-4"]').click(); await page.waitForTimeout(600);
    confere(await visivel(page.locator('[data-inv="FO-5"]'), 2000) && await textoVisivel(page, 'Lançado de', 1000) && await textoVisivel(page, /^Até$/, 1000) && await visivel(page.locator('[data-inv="FO-7"]'), 1000), 'filtros: a folha sem artista, datas ou limpar');
    inv('FO-4', 'FO-5', 'FO-7');
    await page.getByRole('dialog').getByLabel('Artista').selectOption('Nova Valente'); await page.waitForTimeout(300);
    confere(JSON.stringify(await titulos(page)) === JSON.stringify(['Clipe Teste', 'Vidro Quebrado']) || (await titulos(page)).sort().join() === 'Clipe Teste,Vidro Quebrado', `filtros: artista não filtrou: ${await titulos(page)}`);
    await page.getByRole('dialog').getByLabel('Lançado de').fill('2026-11-20'); await page.waitForTimeout(300);
    confere(JSON.stringify(await titulos(page)) === JSON.stringify(['Clipe Teste']), `filtros: "Lançado de" não filtrou: ${await titulos(page)}`);
    // voltar do aparelho fecha só a folha (a tela e os filtros ficam)
    await voltar(page);
    confere(!(await visivel(page.getByRole('dialog'), 500)) && caminho(page) === caminhoAntes, `filtros: voltar com a folha aberta foi para ${caminho(page)} (dialog ${await visivel(page.getByRole('dialog'), 300)})`);
    confere(JSON.stringify(await titulos(page)) === JSON.stringify(['Clipe Teste']), 'filtros: fechar a folha perdeu os filtros');
    confere(await visivel(page.locator('[data-inv="FO-4"] span'), 1000), 'filtros: sem o ponto de filtro ativo no botão');
    await page.locator('[data-inv="FO-4"]').click(); await page.waitForTimeout(500);
    await page.locator('[data-inv="FO-7"]').click(); await page.waitForTimeout(300);
    confere((await titulos(page)).length === 5, 'filtros: Limpar filtros não restaurou a lista');
    confere(!(await visivel(page.locator('[data-inv="FO-4"] span'), 300)), 'filtros: o ponto ficou depois de limpar');
    await page.getByRole('dialog').getByRole('button', { name: /^Ver 5 tópicos$/ }).click(); await page.waitForTimeout(500);
    confere(!(await visivel(page.getByRole('dialog'), 500)) && caminho(page) === caminhoAntes, `filtros: "Ver N tópicos" deixou ${caminho(page)}`);
    inv('FO-3');
    await ctx.close();
  }

  // ------------------------------------------------------------------ tópico, link direto, voltar
  if (quer('topico')) {
    const { page, ctx, erros } = await abrir('/empire-play/forum', { dados: DADOS });
    const h1 = () => visivel(page.locator('h1').filter({ hasText: /Vidro Quebrado/ }), 5000);
    await linhas(page).filter({ hasText: 'Vidro Quebrado' }).getByRole('button', { name: /Abrir o tópico/ }).click(); await page.waitForTimeout(1200);
    confere(await h1(), 'tópico: tocar a linha não abriu a página do lançamento');
    confere(await visivel(page.locator('[data-tela="lancamento"][data-tipo="musica"]'), 2000) && await visivel(page.getByRole('button', { name: /^Fórum$/ }), 1000), 'tópico: sem a página do lançamento com "‹ Fórum"');
    // voltar do aparelho fecha só o tópico e mostra a lista nova
    await voltar(page);
    confere(await visivel(page.locator('[data-inv="FO-3"]'), 3000), 'tópico: voltar do aparelho não mostrou a lista do Fórum');
    confere(!(await visivel(page.locator('h1').filter({ hasText: /Vidro Quebrado/ }), 300)), 'tópico: voltar deixou o tópico aberto');
    confere(caminho(page).startsWith('/empire-play/forum') && !caminho(page).includes('id='), `tópico: voltar deixou ${caminho(page)}`);
    // abre de novo e fecha pelo "‹ Fórum": depois um voltar sai do Fórum (sem entrada órfã)
    await linhas(page).filter({ hasText: 'Vidro Quebrado' }).getByRole('button', { name: /Abrir o tópico/ }).click(); await page.waitForTimeout(1200);
    await page.getByRole('button', { name: /^Fórum$/ }).click(); await page.waitForTimeout(900);
    confere(await visivel(page.locator('[data-inv="FO-3"]'), 3000), 'tópico: "‹ Fórum" não mostrou a lista do Fórum');
    await voltar(page);
    confere(caminho(page) === '/notificacoes', `tópico: depois de abrir e fechar pelo botão, um voltar foi para ${caminho(page)} (esperava /notificacoes: entrada órfã?)`);
    inv('FO-15', 'FO-17');
    confere(erros.length === 0, `tópico: erros de página ${JSON.stringify(erros).slice(0, 200)}`);
    await ctx.close();

    // link direto (notificação, player, busca): abre o tópico pedido, por id da lista ou por id do tópico
    for (const [url, titulo, aba] of [['/empire-play/forum?tab=musicas&id=m1', 'Vidro Quebrado', 'musicas'], ['/empire-play/forum?tab=albuns&id=al1', 'Álbum Teste', 'albuns'], ['/empire-play/forum?tab=musicas&id=abc', null, 'musicas']]) {
      const r = await abrir(url, { dados: url.includes('abc') ? {} : DADOS });
      const ok = titulo ? await visivel(r.page.locator('h1').filter({ hasText: titulo }), 6000) : await visivel(r.page.locator('h1:visible'), 6000);
      confere(ok, `link direto ${url}: o tópico não abriu`);
      // Task 16: o link direto abre a página nova do lançamento (camada por cima da lista); o "‹ Fórum" dela volta para a lista.
      confere(await visivel(r.page.locator(`[data-tela="lancamento"][data-tipo="${{ musicas: 'musica', videos: 'video', albuns: 'album' }[aba]}"]`), 3000) && await visivel(r.page.getByRole('button', { name: /^Fórum$/ }), 1000), `link direto ${url}: a página do lançamento (${aba}) não abriu`);
      if (ok) {
        await voltar(r.page);
        confere(await visivel(r.page.locator('[data-inv="FO-3"]'), 3000) || caminho(r.page) !== new URL(BASE + url).pathname + new URL(BASE + url).search, `link direto ${url}: voltar não fechou só o tópico (${caminho(r.page)})`);
      }
      await r.ctx.close();
    }
    inv('FO-16');
    // tab sem id abre a lista já na aba pedida
    const a = await abrir('/empire-play/forum?tab=albuns', { dados: DADOS });
    confere(JSON.stringify(await titulos(a.page)) === JSON.stringify(['Álbum Teste']), `link direto: ?tab=albuns não abriu a lista de álbuns (${await titulos(a.page)})`);
    await a.ctx.close();
  }

  // ------------------------------------------------------------------ voltar do tópico: a lista volta como estava (I3)
  if (quer('volta')) {
    // Busca, categoria, artista do filtro e rolagem continuam depois de abrir um tópico e voltar (o Fórum de hoje também guarda tudo).
    const { page, ctx, erros } = await abrir('/empire-play/forum', { dados: DADOS, altura: 420 });
    const rolagem = () => page.evaluate(() => document.getElementById('app-scroll')?.scrollTop ?? -1);
    await pilula(page, 'Categorias do Fórum', 'Músicas').click(); await page.waitForTimeout(300);
    await page.getByLabel('Pesquisar tópicos').fill('a'); await page.waitForTimeout(300);
    await page.locator('[data-inv="FO-4"]').click(); await page.waitForTimeout(600);
    await page.getByRole('dialog').getByLabel('Artista').selectOption('Nova Valente'); await page.waitForTimeout(300);
    await voltar(page);
    const antes = await titulos(page);
    confere(JSON.stringify(antes) === JSON.stringify(['Vidro Quebrado']), `volta: preparo errado, lista ${antes}`);
    await linhas(page).filter({ hasText: 'Vidro Quebrado' }).getByRole('button', { name: /Abrir o tópico/ }).click(); await page.waitForTimeout(1200);
    confere(await visivel(page.locator('h1').filter({ hasText: /Vidro Quebrado/ }), 4000), 'volta: o tópico não abriu');
    await voltar(page);
    confere(await visivel(page.locator('[data-inv="FO-3"]'), 3000), 'volta: a lista não voltou');
    confere((await page.getByLabel('Pesquisar tópicos').inputValue()) === 'a', 'volta: a busca foi apagada');
    confere((await pilula(page, 'Categorias do Fórum', 'Músicas').getAttribute('aria-pressed')) === 'true', 'volta: a categoria Músicas foi perdida');
    confere(JSON.stringify(await titulos(page)) === JSON.stringify(antes), `volta: a lista voltou diferente: ${await titulos(page)}`);
    confere(await visivel(page.locator('[data-inv="FO-4"] span'), 1000), 'volta: o filtro de artista foi perdido (sem o ponto)');
    // Tipo de vídeo também.
    await pilula(page, 'Categorias do Fórum', 'Vídeos').click(); await page.waitForTimeout(300);
    await page.getByLabel('Pesquisar tópicos').fill(''); await page.waitForTimeout(300);
    await pilula(page, 'Tipo de vídeo', 'Performance').click(); await page.waitForTimeout(300);
    await linhas(page).first().getByRole('button', { name: /Abrir o tópico/ }).click(); await page.waitForTimeout(1200);
    await voltar(page);
    confere(JSON.stringify(await titulos(page)) === JSON.stringify(['Ao Vivo na Praça']) && (await pilula(page, 'Tipo de vídeo', 'Performance').getAttribute('aria-pressed')) === 'true', `volta: o tipo de vídeo foi perdido: ${await titulos(page)}`);
    // Rolagem: lista inteira, rola, abre o último tópico, volta: continua no mesmo ponto.
    await pilula(page, 'Categorias do Fórum', 'Tudo').click(); await page.waitForTimeout(300);
    await page.evaluate(() => document.getElementById('app-scroll')?.scrollTo({ top: 220, behavior: 'instant' })); await page.waitForTimeout(300);
    const y0 = await rolagem();
    confere(y0 > 100, `volta: a lista não rolou para o teste (${y0})`);
    // toque direto no botão (sem o Playwright rolar a página antes, como o dedo numa linha que já está na tela)
    await linhas(page).last().getByRole('button', { name: /Abrir o tópico/ }).evaluate((b) => b.click()); await page.waitForTimeout(1200);
    await voltar(page);
    await page.waitForTimeout(400);
    const y1 = await rolagem();
    confere(Math.abs(y1 - y0) <= 2, `volta: a rolagem da lista foi de ${y0} para ${y1}`);
    confere(erros.length === 0, `volta: erros de página ${JSON.stringify(erros).slice(0, 200)}`);
    inv('FO-17');
    await ctx.close();
  }

  // ------------------------------------------------------------------ falhas
  if (quer('falhas')) {
    // Resumo falhando (503 ou success:false): a lista abre completa, sem "N comentários" e sem "0 comentários".
    for (const modo of ['503', 'sem-sucesso']) {
      const r = await abrir('/empire-play/forum', {
        dados: modo === 'sem-sucesso' ? { ...DADOS, '/api/forum/resumo': { success: false } } : DADOS,
        antes: modo === '503' ? (p) => p.route('**/api/forum/resumo', (rt) => rt.fulfill({ status: 503, contentType: 'application/json', body: '{"success":false}' })) : undefined,
      });
      const t = await titulos(r.page);
      confere(t.length === 5, `resumo ${modo}: a lista veio com ${t.length} tópicos`);
      confere((await r.page.getByText(/\d+ comentários?/).count()) === 0, `resumo ${modo}: mostra número de comentários`);
      confere(await sem(r.page, /0 comentários/) && await sem(r.page, 'Bia Kalli:'), `resumo ${modo}: mostra "0 comentários" ou último comentário`);
      confere(await visivel(r.page.getByText('você ainda não comentou'), 1000), `resumo ${modo}: sem "você ainda não comentou" (vem de meus-comentarios, não do resumo)`);
      confere(JSON.stringify(t) === JSON.stringify(ORDEM_RECENTES), `resumo ${modo}: sem resumo a ordem padrão mudou: ${t}`);
      await r.ctx.close();
    }
    // meus-comentarios falhando: nunca "você ainda não comentou"; "Não comentei" desligado com aviso.
    const m = await abrir('/empire-play/forum', { dados: DADOS, antes: (p) => p.route('**/api/forum/meus-comentarios**', (rt) => rt.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' })) });
    confere((await titulos(m.page)).length === 5, 'meus-comentários falhando: a lista sumiu');
    confere(await sem(m.page, 'você ainda não comentou'), 'meus-comentários falhando: afirma "você ainda não comentou"');
    confere(await m.page.locator('[data-inv="FO-12"]').count() === 0, 'meus-comentários falhando: mostra ✓');
    confere(await pilula(m.page, 'Categorias do Fórum', 'Não comentei').isDisabled(), 'meus-comentários falhando: "Não comentei" não ficou desabilitado');
    confere(await textoVisivel(m.page, /Não deu para saber o que você já comentou/, 2000), 'meus-comentários falhando: sem o aviso');
    await m.ctx.close();
    // Sem login: a lista é pública e não afirma nada sobre o que a pessoa comentou.
    const s = await abrir('/empire-play/forum', { dados: DADOS, semLogin: true });
    // Sem login o app pode pedir o login antes da tela; se a lista abrir, nunca afirma o que a pessoa comentou.
    const n = (await titulos(s.page)).length;
    confere(n === 0 || n === 5, `sem login: a lista abriu pela metade (${n})`);
    confere(await sem(s.page, 'você ainda não comentou') && (await s.page.locator('[data-inv="FO-12"]').count()) === 0, 'sem login: afirma o que a pessoa comentou');
    confere(!s.pedidos.some((p) => p.includes('meus-comentarios')), 'sem login: pediu meus-comentarios sem ter jogador');
    await s.ctx.close();
    // Premiações falhando: a lista segue, sem selo.
    const pr = await abrir('/empire-play/forum', { dados: DADOS, antes: (p) => p.route('**/api/awards/todos', (rt) => rt.fulfill({ status: 500, body: '' })) });
    confere((await titulos(pr.page)).length === 5 && (await pr.page.getByText(/Vencedor do/).count()) === 0, 'premiações falhando: lista quebrou ou mostra selo');
    await pr.ctx.close();
    // Uma lista falhando: as outras aparecem, com aviso e "Tentar de novo"; todas falhando: erro com tentar de novo.
    const uma = await abrir('/empire-play/forum', { dados: DADOS, antes: (p) => p.route('**/api/empire-play/videos*', (rt) => rt.fulfill({ status: 500, body: '' })) });
    confere((await titulos(uma.page)).length === 3 && await textoVisivel(uma.page, /Não deu para carregar Vídeos/, 2000), 'uma lista falhando: sem o aviso ou sem as outras');
    await uma.ctx.close();
    const todas = await abrir('/empire-play/forum', { dados: DADOS, antes: (p) => p.route(/\/api\/(empire-play\/(musicas|videos|albuns)|musicas)(\?|$)/, (rt) => rt.fulfill({ status: 500, body: '' })) });
    confere(await textoVisivel(todas.page, /Tentar novamente/, 3000) && await textoVisivel(todas.page, /Seus filtros continuam salvos/, 1000), 'todas as listas falhando: sem o erro com "Tentar novamente"');
    await todas.ctx.close();
    // Carregando: o estado de carregamento aparece enquanto as listas não chegam.
    const lento = await abrirPagina(browser, { largura: 390, altura: 844, beta: { modo: 'todos', versao: 'beta' }, dados: { ...DADOS_MEDIR, ...DADOS }, base: BASE, agora: null });
    await lento.page.goto(BASE + '/notificacoes'); await lento.page.waitForTimeout(1500);
    // As três listas demoram: enquanto nenhuma chega, o estado de carregamento; quando chegam, ele some.
    // A lista de vídeos do Fórum pede `?incluirFotos=1` (23/12), então o padrão não pode terminar no nome da aba.
  await lento.page.route(/\/api\/empire-play\/(musicas|videos|albuns)(\?|$)/, async (rt) => { await new Promise((ok) => setTimeout(ok, 4000)); rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DADOS[new URL(rt.request().url()).pathname]) }); });
    await lento.page.goto(BASE + '/empire-play/forum');
    const carregou = await visivel(lento.page.locator('[data-estado="carregando"]'), 3000);
    confere(carregou, 'carregando: sem o estado de carregamento');
    confere(await visivel(lento.page.locator('[data-inv="FO-10"]'), 9000) && !(await visivel(lento.page.locator('[data-estado="carregando"]'), 300)), 'carregando: o estado de carregamento não saiu quando as listas chegaram');
    if (carregou) inv('FO-9');
    await lento.ctx.close();
  }
// Performance em fotos: galeria e texto no lugar do player, e o vídeo comum intacto.
if (quer('fotos')) {
  const DADOS_FOTOS = { ...DADOS, '/api/empire-play/videos': { success: true, data: [...VIDEOS, V3] } };
  const r = await abrir('/empire-play/forum?tab=videos&id=v3', { dados: DADOS_FOTOS });
  const pag = r.page;
  const galeria = pag.locator('[data-peca="galeria-fotos"]');
  confere(await visivel(galeria, 5000), 'performance em fotos: a galeria não apareceu no tópico');
  const quantasFotos = await pag.evaluate(() => document.querySelector('[data-peca="galeria-fotos"]')?.getAttribute('data-fotos') ?? null);
  confere(quantasFotos === '3', `performance em fotos: a galeria não tem as 3 fotos (data-fotos=${quantasFotos})`);
  confere(!(await visivel(pag.locator('video, [data-video-esperando]'), 800)), 'performance em fotos: o player de vídeo apareceu onde não devia');
  const paragrafos = pag.locator('[data-peca="texto-performance"] p');
  confere((await paragrafos.count()) === 5, `performance em fotos: esperava 5 parágrafos, achei ${await paragrafos.count()}`);
  confere(
    await pag.evaluate(() => {
      const p = document.querySelector('[data-peca="texto-performance"] p');
      return !!p && getComputedStyle(p).textAlign === 'left';
    }),
    'performance em fotos: o texto não está ajustado à esquerda',
  );
  // O tópico comenta como qualquer outro — é o motivo de ser tópico, e não revista.
  confere(await visivel(pag.getByRole('button', { name: /Avaliar|Comentar/ }), 3000) || await textoVisivel(pag, 'Comentários', 2000),
    'performance em fotos: o tópico não mostra os comentários');
  confere(await rolagemHorizontalSemCorte(pag), 'performance em fotos: a página rola na horizontal');
  // Não existe áudio NEM vídeo aqui de propósito: o botão "Sem áudio no catálogo" seria mentira
  // (e aparecia cortado em 320/390 px). A galeria é o conteúdo; comentar é a ação.
  confere(await sem(pag, 'Sem áudio no catálogo'), 'performance em fotos: botão "Sem áudio no catálogo" no tópico de fotos');
  confere(!(await visivel(pag.locator('[data-inv="TP-7"]'), 800)), 'performance em fotos: o botão de tocar/assistir ainda aparece');
  await r.ctx.close();

  // Vídeo comum: o player continua lá e a galeria não sequestra o cabeçalho (Review Focus 2).
  const rv = await abrir('/empire-play/forum?tab=videos&id=v1', { dados: DADOS_FOTOS });
  confere(await visivel(rv.page.locator('[data-inv="TP-video-1"]'), 5000), 'vídeo comum: o cabeçalho do vídeo sumiu');
  confere(!(await visivel(rv.page.locator('[data-peca="galeria-fotos"]'), 800)), 'vídeo comum: apareceu galeria de fotos num clipe');
  await rv.ctx.close();

  // A lista mostra o tópico de fotos e o filtro por tipo de vídeo inclui a categoria nova.
  const rl = await abrir('/empire-play/forum?tab=videos', { dados: DADOS_FOTOS });
  confere((await titulos(rl.page)).some((t) => (t || '').includes('Noite no Teatro')), 'performance em fotos: o tópico não aparece na lista do Fórum');
  await rl.ctx.close();
}
} finally {
  await browser.close();
}
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nlista do Fórum 2+3: tudo conferido');
process.exit(falhas.length ? 1 : 0);
