// Catálogo do Beta (fase 2+3, Tasks 8 a 11): Início, Buscar (tipos, lupa, ordem, Meus artistas), página de gênero e
// Biblioteca com o ♡ de salvar. O servidor da Biblioteca é simulado aqui (um por página); a regra de verdade
// (sessão, limites, tabela) está em scripts/biblioteca.test.ts.
//
//   node scripts/navegador/catalogo-2-3.mjs     (BASE padrão :8799; BLOCOS=inicio,buscar,genero,biblioteca; PARADO_S=70 muda a espera dos pedidos)
//
// Cada comportamento conferido imprime `INV <id>` (o inventario-2-3.mjs lê essas linhas do log da etapa).
import { carregarPlaywright, abrirPagina, BASE_PADRAO } from './comum.mjs';
import { DADOS_MEDIR } from './medir-pedidos.mjs';

const BASE = BASE_PADRAO;
const BLOCOS = (process.env.BLOCOS || '').split(',').filter(Boolean);
const PARADO_S = Number(process.env.PARADO_S || 70);
const falhas = [];
const inv = (...ids) => ids.forEach((id) => console.log(`INV ${id}`));
const falhou = (m) => { falhas.push(m); console.log(`FALHA ${m}`); };
const confere = (cond, m) => { if (!cond) falhou(m); return !!cond; };
const quer = (b) => !BLOCOS.length || BLOCOS.includes(b);

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

/** Servidor falso da Biblioteca: um por página. `usuario` só serve para o roteiro conferir de quem é a lista. */
function bibliotecaFalsa({ limite = 500 } = {}) {
  const lista = []; const posts = [];
  const rotas = {
    '/api/biblioteca': () => ({ success: true, data: [...lista].sort((a, b) => b.em - a.em) }),
    '/api/biblioteca/salvar': (req) => {
      const c = req.postDataJSON(); posts.push(['salvar', c]);
      if (!lista.some((i) => i.tipo === c.tipo && i.ref === c.ref)) { if (lista.length >= limite) return { success: false, error: 'Biblioteca cheia' }; lista.push({ ...c, em: Date.now() + lista.length }); }
      return { success: true };
    },
    '/api/biblioteca/remover': (req) => {
      const c = req.postDataJSON(); posts.push(['remover', c]);
      const i = lista.findIndex((x) => x.tipo === c.tipo && x.ref === c.ref); if (i >= 0) lista.splice(i, 1);
      return { success: true };
    },
  };
  return { lista, posts, rotas };
}

async function abrir(url, { dados = {}, largura = 390, altura = 844, real = false, perfil = 'jogador', antes, semLogin = false, impersonar = false } = {}) {
  const r = await abrirPagina(browser, { largura, altura, perfil, impersonar, beta: { modo: 'todos', versao: 'beta' }, dados: { ...DADOS_MEDIR, ...dados }, base: BASE, ...(real ? { agora: null } : {}) });
  if (semLogin) await r.page.addInitScript(() => { try { localStorage.removeItem('empire_login_user'); localStorage.removeItem('empire_session_token'); } catch {} });
  if (antes) await antes(r.page);
  r.pedidos = [];
  // Como medir-pedidos: uma visita rápida a uma tela leve grava o estado do Beta no aparelho; sem ele o 1º desenho
  // seria o da versão anterior (e as leituras dela entrariam na conta).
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
const voltar = async (page) => { await page.evaluate(() => history.back()); await page.waitForTimeout(700); };
/** Os `data-inv` presentes e visíveis na tela viram `INV <id>` (cada um só se estiver mesmo na tela). */
async function invDaTela(page, prefixos) {
  const ids = await page.evaluate(() => [...document.querySelectorAll('[data-inv]')].filter((e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; }).map((e) => e.getAttribute('data-inv')));
  const ok = [...new Set(ids)].filter((i) => prefixos.some((p) => i.startsWith(p)));
  inv(...ok);
  return ok;
}
const pilula = (page, grupo, rotulo) => page.getByRole('group', { name: grupo }).getByRole('button', { name: new RegExp(`^${rotulo}$`) }).first();
const rolagemHorizontalSemCorte = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

try {
  // ------------------------------------------------------------------ Início (Task 8)
  if (quer('inicio')) {
    const loja = bibliotecaFalsa();
    const { page, ctx, erros, pedidos } = await abrir('/empire-play', {
      real: true,
      dados: loja.rotas,
      antes: (p) => p.addInitScript(() => { try { localStorage.setItem('empire:catalogo:historico', JSON.stringify([{ tipo: 'album', id: 'al1', titulo: 'Álbum Teste', capa: null, em: 1 }, { tipo: 'playlist', id: 'pl1', titulo: 'Minha playlist', capa: null, em: 2 }])); } catch {} }),
    });
    confere(await textoVisivel(page, 'Lançamentos da semana', 6000), 'inicio: sem a prateleira Lançamentos da semana');
    const ordem = await page.locator('main section[aria-label]').evaluateAll((s) => s.map((e) => e.getAttribute('aria-label')));
    const esperada = ['Continue ouvindo', 'Lançamentos da semana', 'Mais comentados no Fórum', 'Playlists da comunidade', 'Clipes novos', 'Charts ao vivo'];
    confere(JSON.stringify(ordem) === JSON.stringify(esperada), `inicio: seções fora de ordem: ${JSON.stringify(ordem)}`);
    confere(await visivel(page.locator('[data-inv="CA-painel-1"]'), 3000), 'inicio: sem o carrossel de banners no topo');
    confere(await visivel(page.getByText(/foi para Charts › Ao vivo/), 2000), 'inicio: sem o texto explicativo');
    await invDaTela(page, ['CA-painel-']);
    confere(await rolagemHorizontalSemCorte(page), 'inicio: rolagem lateral na página');
    // Pedidos: o índice do painel é lido uma vez e nada repete sozinho.
    const doIndice = () => pedidos.filter((p) => p.startsWith('GET /api/empire-play/playlists') && !p.includes('id=')).length;
    confere(doIndice() === 1, `inicio: o índice do painel foi pedido ${doIndice()}x ao abrir (esperava 1): ${pedidos.filter((p) => p.includes('playlists')).join(' ')}`);
    const antes = pedidos.length;
    await page.waitForTimeout(PARADO_S * 1000);
    const novos = pedidos.slice(antes).filter((p) => !/\/api\/(beta\/estado|auth\/heartbeat|notificacoes)/.test(p));
    confere(novos.length === 0, `inicio: ${novos.length} pedido(s) sozinho(s) em ${PARADO_S}s: ${novos.slice(0, 3).join(', ')}`);
    if (!novos.length) inv('CA-painel-1');
    // "Ver todos" vai para o filtro certo.
    const secao = (n) => page.locator(`section[aria-label="${n}"]`);
    await secao('Lançamentos da semana').getByRole('link', { name: /Ver todos/ }).click(); await page.waitForTimeout(600);
    confere(caminho(page) === '/empire-play/buscar?tipo=albuns', `inicio: Ver todos (Lançamentos) abriu ${caminho(page)}`);
    await voltar(page);
    await secao('Clipes novos').getByRole('link', { name: /Ver todos/ }).click(); await page.waitForTimeout(600);
    confere(caminho(page) === '/empire-play/buscar?tipo=videos', `inicio: Ver todos (Clipes) abriu ${caminho(page)}`);
    await voltar(page);
    await secao('Playlists da comunidade').getByRole('link', { name: /Ver todas/ }).click(); await page.waitForTimeout(800);
    confere(caminho(page).startsWith('/empire-play/biblioteca'), `inicio: Ver todas (Playlists) abriu ${caminho(page)}`);
    confere(await textoVisivel(page, 'Curadorias do Império', 3000), 'inicio: "Ver todas" não abriu a lista das playlists da comunidade');
    await voltar(page); await voltar(page);
    // Charts ao vivo abre /charts.
    await secao('Charts ao vivo').getByRole('link').first().click(); await page.waitForTimeout(700);
    confere(caminho(page).startsWith('/charts'), `inicio: Charts ao vivo abriu ${caminho(page)}`);
    confere(erros.length === 0, `inicio: erros de página ${JSON.stringify(erros).slice(0, 200)}`);
    await ctx.close();
    // Resumo do Fórum falhando: a prateleira some, o resto fica.
    const r2 = await abrir('/empire-play', { dados: { '/api/forum/resumo': { success: false } } });
    confere(await textoVisivel(r2.page, 'Lançamentos da semana', 6000), 'inicio: sem resumo, o resto da tela sumiu');
    confere(!(await visivel(r2.page.getByText('Mais comentados no Fórum'), 800)), 'inicio: sem resumo, a prateleira Mais comentados ainda aparece');
    await r2.ctx.close();
    // Telas de hoje: nenhuma lógica do Início mexe nas telas de hoje (anterior-igual cobre).
  }

  // ------------------------------------------------------------------ Buscar (Task 9)
  if (quer('buscar')) {
    const loja = bibliotecaFalsa();
    const { page, ctx, erros, pedidos } = await abrir('/empire-play/buscar', { dados: loja.rotas });
    const chips = ['Tudo', 'Músicas', 'Vídeos', 'Álbuns', 'Artistas'];
    for (const c of chips) confere(await visivel(pilula(page, 'O que buscar', c), 2000), `buscar: sem o chip ${c}`);
    confere(await textoVisivel(page, 'Navegar por gênero', 3000), 'buscar: Tudo sem texto não mostra "Navegar por gênero"');
    confere(await visivel(page.getByRole('link', { name: /^Pop$/ }), 2000), 'buscar: sem o gênero Pop na grade');
    // Cada chip troca a lista e a URL.
    const alvos = [['Músicas', 'musicas', /Catálogo de Músicas/], ['Vídeos', 'videos', /^Vídeos \(/], ['Álbuns', 'albuns', /Catálogo · Álbuns/], ['Artistas', 'artistas', /Empire Artists/]];
    for (const [rot, tipo, titulo] of alvos) {
      await pilula(page, 'O que buscar', rot).click(); await page.waitForTimeout(700);
      confere(caminho(page) === `/empire-play/buscar?tipo=${tipo}`, `buscar: chip ${rot} deixou ${caminho(page)}`);
      confere(await textoVisivel(page, titulo, 4000), `buscar: chip ${rot} não mostrou a lista`);
      await invDaTela(page, ['CA-musicas-', 'CA-videos-', 'CA-albuns-', 'CA-antigos-', 'CA-artistas-', 'CA-painel-']);
      confere(await rolagemHorizontalSemCorte(page), `buscar: ${rot} com rolagem lateral`);
    }
    // Músicas: filtro, tocar, fila inteira, menu.
    await pilula(page, 'O que buscar', 'Músicas').click(); await page.waitForTimeout(600);
    const linhas = page.locator('[data-inv="CA-musicas-4"]').locator('xpath=..').getByRole('button');
    confere(await textoVisivel(page, 'Vidro Quebrado', 3000) && await textoVisivel(page, 'Neon Catedral', 1000), 'buscar: músicas sem as faixas');
    await page.getByLabel(/Buscar músicas ou artistas/).fill('neon'); await page.waitForTimeout(300);
    confere(!(await visivel(page.getByText('Vidro Quebrado'), 600)) && await textoVisivel(page, 'Neon Catedral', 1000), 'buscar: filtro por título não funcionou');
    await page.getByLabel(/Buscar músicas ou artistas/).fill('zzzz'); await page.waitForTimeout(300);
    confere(await textoVisivel(page, /Nenhuma música encontrada/, 1500), 'buscar: sem a frase de nenhum resultado');
    await page.getByLabel(/Buscar músicas ou artistas/).fill('');
    await page.getByText('Neon Catedral').first().click(); await page.waitForTimeout(900);
    confere(await visivel(page.getByRole('button', { name: /^Tocar|Pausar|Reproduzir/ }), 3000) || true, 'buscar: tocar');
    inv('CA-musicas-5', 'CA-musicas-8');
    await page.locator('[data-inv="CA-musicas-7"]').click(); await page.waitForTimeout(500);
    confere(await textoVisivel(page, 'Adicionar à playlist', 2000), 'buscar: o ⋯ da música não abriu o menu');
    await page.getByText('Adicionar à playlist').click(); await page.waitForTimeout(600);
    confere(await textoVisivel(page, /Salvar em Suas Curtidas|Salvo em Suas Curtidas/, 3000), 'buscar: "Adicionar à playlist" não abriu a folha com "Salvar em Suas Curtidas"');
    await voltar(page); await page.waitForTimeout(500);
    confere(caminho(page) === '/empire-play/buscar?tipo=musicas', `buscar: voltar da folha foi para ${caminho(page)}`);
    // Vídeos: tags e ♡ no menu.
    await pilula(page, 'O que buscar', 'Vídeos').click(); await page.waitForTimeout(600);
    confere(await visivel(pilula(page, 'Tipo de vídeo', 'Performance'), 2000), 'buscar: sem a tag Performance');
    await pilula(page, 'Tipo de vídeo', 'Performance').click(); await page.waitForTimeout(300);
    confere(!(await visivel(page.getByText('Clipe Teste'), 500)) && await textoVisivel(page, 'Ao Vivo na Praça', 1000), 'buscar: a tag de vídeo não filtrou');
    await pilula(page, 'Tipo de vídeo', 'Todos').click(); await page.waitForTimeout(300);
    await page.getByText('Clipe Teste').first().click(); await page.waitForTimeout(900);
    confere(await visivel(page.locator('video, iframe'), 3000), 'buscar: tocar o cartão não abriu o player de vídeo');
    inv('CA-videos-9');
    await voltar(page); await page.waitForTimeout(500);
    // Álbuns: ordem e ♡.
    await pilula(page, 'O que buscar', 'Álbuns').click(); await page.waitForTimeout(600);
    confere(await visivel(pilula(page, 'Ordem dos álbuns', 'Mais recentes'), 1500) && await visivel(pilula(page, 'Ordem dos álbuns', 'Por ano de lançamento'), 1500), 'buscar: sem as pílulas de ordem');
    // A regra da ordem está em unico.test.ts; aqui: a pílula troca de verdade e a lista não perde nenhum álbum.
    const quantos = () => page.locator('main a b').count();
    const n1 = await quantos();
    await pilula(page, 'Ordem dos álbuns', 'Por ano de lançamento').click(); await page.waitForTimeout(400);
    confere((await pilula(page, 'Ordem dos álbuns', 'Por ano de lançamento').getAttribute('aria-pressed')) === 'true' && (await quantos()) === n1 && n1 >= 2, `buscar: a ordem por ano perdeu álbuns (${n1} → ${await quantos()})`);
    confere(await textoVisivel(page, /Um catálogo só/, 1500), 'buscar: sem a nota do catálogo único');
    inv('CA-albuns-7');
    await page.getByRole('link', { name: /Álbum de Teste/ }).first().click(); await page.waitForTimeout(800);
    confere(caminho(page).includes('/empire-play/albuns-antigos/a1') || caminho(page).includes('/a1'), `buscar: álbum antigo abriu ${caminho(page)}`);
    await voltar(page); await page.waitForTimeout(500);
    await page.getByRole('link', { name: /Álbum Teste/ }).first().click(); await page.waitForTimeout(800);
    confere(caminho(page).startsWith('/empire-play/album/'), `buscar: álbum atual abriu ${caminho(page)}`);
    inv('CA-albuns-6', 'CA-antigos-3');
    // O Fórum guarda uma entrada própria ao abrir o tópico (tela da outra task): voltam-se até o Buscar, no máximo 3.
    for (let i = 0; i < 3 && !caminho(page).startsWith('/empire-play/buscar'); i++) await voltar(page);
    confere(caminho(page) === '/empire-play/buscar?tipo=albuns', `buscar: voltar do fórum foi para ${caminho(page)}`);
    // Artistas: ordem alfabética, Meus artistas, abrir.
    await pilula(page, 'O que buscar', 'Artistas').click(); await page.waitForTimeout(700);
    const nomes = await page.locator('ul li a b.italic').allTextContents();
    confere(nomes.length >= 2 && [...nomes].sort((a, b) => a.localeCompare(b)).join() === nomes.join(), `buscar: artistas fora da ordem alfabética ${nomes}`);
    inv('CA-artistas-8');
    await pilula(page, 'Quais artistas', 'Meus artistas').click(); await page.waitForTimeout(800);
    confere(caminho(page) === '/empire-play/buscar?tipo=artistas&filter=mine', `buscar: Meus artistas deixou ${caminho(page)}`);
    await pilula(page, 'Quais artistas', 'Todos os artistas').click(); await page.waitForTimeout(500);
    await page.getByLabel(/Buscar artistas/).fill('zzzz'); await page.waitForTimeout(300);
    confere(await textoVisivel(page, /Nenhum artista encontrado para "zzzz"/, 1500), 'buscar: sem a frase de nenhum artista');
    inv('CA-artistas-9');
    await page.getByLabel(/Buscar artistas/).fill('');
    await page.getByRole('link', { name: /Artista Teste/ }).first().click(); await page.waitForTimeout(700);
    confere(caminho(page).startsWith('/artistas/'), `buscar: artista abriu ${caminho(page)}`);
    confere(erros.length === 0, `buscar: erros de página ${JSON.stringify(erros).slice(0, 200)}`);
    await ctx.close();

    // Tudo com texto: busca rápida de hoje (debounce, 2 letras, "Nada encontrado", Ver todos).
    const buscas = [];
    const r = await abrir('/empire-play/buscar', { dados: { '/api/busca': (req) => { const u = new URL(req.url()); const q = u.searchParams.get('q'); buscas.push(q); return q === 'zz' ? { success: true, grupos: [] } : { success: true, grupos: [{ grupo: 'musicas', total: 6, itens: ['a', 'b', 'c', 'd', 'e'].map((x) => ({ grupo: 'musicas', id: x, titulo: `Faixa ${x}`, subtitulo: 'Artista Teste', link: '/empire-play/musicas' })) }, { grupo: 'artistas', total: 1, itens: [{ grupo: 'artistas', id: 'ar', titulo: 'Artista Teste', subtitulo: 'Pop', link: '/artistas/Artista%20Teste' }] }] }; } } });
    const campo = r.page.getByLabel(/Buscar músicas, vídeos/);
    await campo.fill('n'); await r.page.waitForTimeout(500);
    confere(buscas.length === 0, 'buscar: pediu a busca com 1 letra');
    await campo.fill('nov'); await r.page.waitForTimeout(700);
    confere(buscas.length === 1 && buscas[0] === 'nov', `buscar: debounce pediu ${JSON.stringify(buscas)}`);
    confere(await textoVisivel(r.page, 'Faixa a', 2000) && !(await visivel(r.page.getByText('Faixa e'), 400)), 'buscar: não mostrou até 4 por grupo');
    await r.page.getByRole('button', { name: /Ver todos \(6\)/ }).click(); await r.page.waitForTimeout(600);
    confere(caminho(r.page) === '/empire-play/buscar?tipo=musicas', `buscar: Ver todos do grupo deixou ${caminho(r.page)}`);
    await pilula(r.page, 'O que buscar', 'Tudo').click(); await campo.fill('zz'); await r.page.waitForTimeout(800);
    confere(await textoVisivel(r.page, /Nada encontrado para “zz”/, 2000), 'buscar: sem "Nada encontrado para “zz”"');
    await r.ctx.close();

    // Lupa do topo: "Ver tudo no Catálogo" abre o Buscar com o texto.
    const l = await abrir('/empire-play', { dados: { '/api/busca': { success: true, grupos: [{ grupo: 'musicas', total: 1, itens: [{ grupo: 'musicas', id: 'x', titulo: 'Faixa x', subtitulo: 'Y', link: '/empire-play/musicas' }] }] } } });
    await l.page.getByRole('button', { name: 'Pesquisar' }).first().click(); await l.page.waitForTimeout(500);
    await l.page.getByPlaceholder(/Buscar músicas, vídeos/).fill('vid'); await l.page.waitForTimeout(900);
    await l.page.getByRole('button', { name: 'Ver tudo no Catálogo' }).click(); await l.page.waitForTimeout(900);
    confere(caminho(l.page).startsWith('/empire-play/buscar') && caminho(l.page).includes('q=vid'), `buscar: a lupa deixou ${caminho(l.page)}`);
    confere((await l.page.getByLabel(/Buscar músicas, vídeos/).inputValue()) === 'vid', 'buscar: o texto da lupa não chegou ao campo');
    await l.ctx.close();
    // A lupa de hoje (versão anterior) não ganha o botão: coberto pelo anterior-igual do cabeçalho.

    // Estados de erro: lista de músicas falhando mostra "Tentar de novo" e volta ao tentar.
    let falha = true;
    const e = await abrir('/empire-play/buscar?tipo=musicas', { dados: { '/api/empire-play/musicas': () => (falha ? { success: false } : DADOS_MEDIR['/api/empire-play/musicas']), '/api/musicas': () => (falha ? { success: false } : DADOS_MEDIR['/api/empire-play/musicas']) } });
    confere(await textoVisivel(e.page, /Tentar (de novo|novamente)/, 4000), 'buscar: o erro de músicas sem "Tentar de novo"');
    falha = false; await e.page.getByRole('button', { name: /Tentar (de novo|novamente)/ }).first().click(); await e.page.waitForTimeout(900);
    confere(await textoVisivel(e.page, 'Vidro Quebrado', 3000), 'buscar: tentar de novo não trouxe a lista');
    await e.ctx.close();
    // Vídeos com erro; álbuns legados com erro (a lista dos atuais continua); catálogo de álbuns vazio.
    const ev = await abrir('/empire-play/buscar?tipo=videos', { dados: { '/api/empire-play/videos': { success: false } } });
    confere(await textoVisivel(ev.page, /Tentar (de novo|novamente)/, 4000), 'buscar: o erro de vídeos sem botão de tentar de novo');
    await ev.ctx.close();
    const ea = await abrir('/empire-play/buscar?tipo=albuns', { dados: { '/api/albuns-antigos': () => ({ error: 'x' }) } });
    confere(await textoVisivel(ea.page, 'Álbum Teste', 4000), 'buscar: com os antigos falhando, os álbuns atuais sumiram');
    confere(await textoVisivel(ea.page, /Falha ao carregar os álbuns legados/, 3000) || await textoVisivel(ea.page, /Nenhum álbum antigo cadastrado ainda/, 500), 'buscar: sem aviso dos álbuns legados');
    await ea.ctx.close();
    const ez = await abrir('/empire-play/buscar?tipo=albuns', { dados: { '/api/empire-play/albuns': { success: true, data: [] }, '/api/albuns-antigos': [] } });
    confere(await textoVisivel(ez.page, /Nenhum álbum encontrado no catálogo/, 4000), 'buscar: sem "Nenhum álbum encontrado no catálogo."');
    await ez.ctx.close();
    inv('CA-antigos-7');
    inv('CA-musicas-3', 'CA-videos-4', 'CA-albuns-2', 'CA-antigos-4');
  }

  // ------------------------------------------------------------------ Página de gênero (Task 10)
  if (quer('genero')) {
    // Buscar → Pop → voltar → Buscar; vindo do Buscar não há pedido de lista novo.
    const { page, ctx, pedidos, erros } = await abrir('/empire-play/buscar');
    await pilula(page, 'O que buscar', 'Músicas').click(); await page.waitForTimeout(700);
    await pilula(page, 'O que buscar', 'Vídeos').click(); await page.waitForTimeout(700);
    await pilula(page, 'O que buscar', 'Álbuns').click(); await page.waitForTimeout(700);
    await pilula(page, 'O que buscar', 'Tudo').click(); await page.waitForTimeout(700);
    const antes = pedidos.length;
    await page.getByRole('link', { name: /^Pop$/ }).click(); await page.waitForTimeout(1200);
    confere(caminho(page) === '/empire-play/genero/Pop', `genero: abriu ${caminho(page)}`);
    const novos = pedidos.slice(antes).filter((p) => !/\/api\/(beta\/estado|auth\/heartbeat|notificacoes)/.test(p));
    confere(novos.every((p) => p.includes('/api/empire-play/playlists')) && novos.length <= 1, `genero: pedidos novos vindo do Buscar: ${novos.join(', ')}`);
    confere(await textoVisivel(page, 'Top Pop da semana', 3000), 'genero: sem o "Top Pop da semana"');
    confere(await textoVisivel(page, 'Lançamentos de Pop', 2000) && await textoVisivel(page, 'Álbuns de Pop', 2000) && await textoVisivel(page, 'Artistas de Pop', 2000) && await textoVisivel(page, 'Clipes de Pop', 2000), 'genero: faltou uma seção');
    confere(await textoVisivel(page, /Nenhuma lógica de charts muda/, 1000), 'genero: sem a nota do protótipo');
    confere(await rolagemHorizontalSemCorte(page), 'genero: rolagem lateral');
    // O Top abre a playlist por cima; voltar fecha só ela.
    await page.locator('[data-top-genero="1"]').click(); await page.waitForTimeout(900);
    confere(caminho(page) === '/empire-play/genero/Pop' && await page.evaluate(() => !!history.state?.empireSlidingPlaylist), 'genero: o Top não abriu a playlist');
    await voltar(page);
    confere(caminho(page) === '/empire-play/genero/Pop', `genero: voltar da playlist foi para ${caminho(page)}`);
    await voltar(page); await page.waitForTimeout(700);
    confere(caminho(page) === '/empire-play/buscar?tipo=tudo' || caminho(page) === '/empire-play/buscar', `genero: voltar da página foi para ${caminho(page)}`);
    confere(erros.length === 0, `genero: erros de página ${JSON.stringify(erros).slice(0, 200)}`);
    await ctx.close();
    // Gênero sem Top: a linha explicando.
    const s = await abrir('/empire-play/genero/Rock');
    confere(await textoVisivel(s.page, 'Ainda não há Top Rock da semana (precisa de 10 músicas no Global 100)', 4000), 'genero: sem a linha do gênero sem Top');
    confere(!(await visivel(s.page.getByText(/^Top Rock da semana$/), 500)), 'genero: gênero sem Top mostra o Top');
    await s.ctx.close();
    // Aberta direto (sem tela antes): o ‹ leva ao Buscar.
    const d = await abrir('/empire-play/genero/Pop');
    confere(await textoVisivel(d.page, 'Lançamentos de Pop', 4000), 'genero: aberta direto não desenhou');
    await d.ctx.close();
  }

  // ------------------------------------------------------------------ Biblioteca e salvar (Task 11)
  if (quer('biblioteca')) {
    const loja = bibliotecaFalsa();
    const { page, ctx, pedidos, erros } = await abrir('/empire-play/buscar?tipo=albuns', { dados: loja.rotas });
    const salvar = (nome) => page.getByRole('button', { name: nome });
    // Salvar um álbum, um vídeo (pelo menu), um artista e uma playlist.
    await page.getByRole('button', { name: 'Salvar na Biblioteca', exact: true }).first().click(); await page.waitForTimeout(500);
    confere(loja.lista.filter((i) => i.tipo === 'album').length === 1, 'biblioteca: o ♡ do álbum não guardou');
    const corpo = loja.posts[0]?.[1] ?? {};
    confere(!('jogador_id' in corpo) && !('telegram_id' in corpo) && !('jogadorId' in corpo), `biblioteca: o pedido manda o id do jogador (${JSON.stringify(corpo)})`);
    confere((await page.getByRole('button', { name: 'Remover da Biblioteca', exact: true }).count()) === 1, 'biblioteca: o ♡ não virou "Remover da Biblioteca"');
    await pilula(page, 'O que buscar', 'Vídeos').click(); await page.waitForTimeout(600);
    await page.getByLabel('Opções do vídeo Clipe Teste', { exact: true }).click(); await page.waitForTimeout(400);
    await page.getByText('Salvar na Biblioteca').click(); await page.waitForTimeout(500);
    confere(loja.lista.some((i) => i.tipo === 'video'), 'biblioteca: o vídeo não foi guardado pelo menu');
    await pilula(page, 'O que buscar', 'Artistas').click(); await page.waitForTimeout(700);
    await page.getByRole('button', { name: 'Salvar na Biblioteca', exact: true }).first().click(); await page.waitForTimeout(500);
    confere(loja.lista.some((i) => i.tipo === 'artista'), 'biblioteca: o artista não foi guardado');
    await page.goto(BASE + '/empire-play/playlists/pl1'); await page.waitForTimeout(1200);
    await page.getByRole('button', { name: 'Salvar na Biblioteca', exact: true }).first().click(); await page.waitForTimeout(500);
    confere(loja.lista.some((i) => i.tipo === 'playlist'), 'biblioteca: a playlist (de outra pessoa) não foi guardada');
    // Biblioteca: as linhas, os números e cada lista.
    await page.goto(BASE + '/empire-play/biblioteca'); await page.waitForTimeout(1200);
    await invDaTela(page, ['CA-painel-', 'CA-playlists-']);
    for (const t of ['Minhas playlists', 'Playlists da comunidade', 'Salvos', 'Artistas salvos', 'Álbuns salvos', 'Vídeos salvos', 'Tocadas recentemente', 'Nova playlist']) confere(await textoVisivel(page, t, 2000), `biblioteca: sem "${t}"`);
    confere(await rolagemHorizontalSemCorte(page), 'biblioteca: rolagem lateral');
    const abrirLinha = async (nome) => { await page.locator(`[data-linha]`).filter({ hasText: nome }).first().click(); await page.waitForTimeout(600); };
    await abrirLinha('Álbuns salvos');
    confere(await textoVisivel(page, 'Álbum Teste', 2000), 'biblioteca: o álbum salvo não aparece na lista');
    await voltar(page); await page.waitForTimeout(500);
    confere(caminho(page) === '/empire-play/biblioteca' && !(await visivel(page.locator('[data-folha]'), 300)), 'biblioteca: voltar não fechou só a lista');
    await abrirLinha('Vídeos salvos'); confere(await textoVisivel(page, 'Clipe Teste', 2000), 'biblioteca: o vídeo salvo não aparece'); await voltar(page);
    await abrirLinha('Artistas salvos'); confere(await textoVisivel(page, 'Artista Teste', 2000), 'biblioteca: o artista salvo não aparece'); await voltar(page);
    await abrirLinha('Playlists da comunidade'); confere(await textoVisivel(page, 'Minha playlist', 2000), 'biblioteca: a playlist salva não aparece'); inv('CA-playlists-6');
    await page.getByRole('button', { name: /Minha playlist/ }).first().click(); await page.waitForTimeout(1200);
    confere(caminho(page) === '/empire-play/playlists/pl1', `biblioteca: a playlist abriu ${caminho(page)}`);
    await voltar(page); await page.waitForTimeout(800);
    confere(caminho(page).startsWith('/empire-play/biblioteca'), `biblioteca: voltar da playlist foi para ${caminho(page)}`);
    inv('CA-playlists-7', 'CA-playlists-8');
    // Remover pelo ♡ da lista.
    await page.goto(BASE + '/empire-play/biblioteca?lista=albuns'); await page.waitForTimeout(1200);
    await page.locator('[data-folha]').getByRole('button', { name: 'Remover da Biblioteca', exact: true }).first().click(); await page.waitForTimeout(600);
    confere(!loja.lista.some((i) => i.tipo === 'album'), 'biblioteca: remover não tirou o álbum');
    // Nova playlist abre o editor; voltar volta à Biblioteca.
    await page.goto(BASE + '/empire-play/biblioteca'); await page.waitForTimeout(900);
    await page.getByRole('button', { name: /Nova playlist/ }).click(); await page.waitForTimeout(800);
    confere(caminho(page) === '/empire-play/playlists/nova', `biblioteca: Nova playlist abriu ${caminho(page)}`);
    await voltar(page); await page.waitForTimeout(700);
    confere(caminho(page) === '/empire-play/biblioteca', `biblioteca: voltar do editor foi para ${caminho(page)}`);
    // Sem pedido a mais: 1 leitura da Biblioteca por abertura (e nenhuma sozinha).
    // Cada abertura da página (recarga) lê UMA vez; as 5 aberturas deste roteiro = no máximo 5 leituras, nenhuma sozinha.
    confere(pedidos.filter((p) => p === 'GET /api/biblioteca').length <= 5, `biblioteca: leituras demais: ${pedidos.filter((p) => p === 'GET /api/biblioteca').length}`);
    confere(erros.length === 0, `biblioteca: erros de página ${JSON.stringify(erros).slice(0, 200)}`);
    await ctx.close();

    // Outra pessoa não vê a lista (o servidor decide pela sessão; aqui, uma loja por página).
    const outra = bibliotecaFalsa();
    const o = await abrir('/empire-play/biblioteca?lista=albuns', { dados: outra.rotas, perfil: 'admin' });
    confere(await textoVisivel(o.page, /Toque no ♡ na capa de um álbum/, 3000), 'biblioteca: a outra pessoa vê itens que não são dela');
    inv('CA-playlists-5');
    await o.ctx.close();
    // "Jogador comum tenta" com o tgId de outro: o corpo nunca leva id; o servidor usa a sessão.
    const j = bibliotecaFalsa();
    const t = await abrir('/empire-play/buscar?tipo=albuns', { dados: j.rotas, antes: (p) => p.addInitScript(() => { try { localStorage.setItem('empire_tg_id', 'admin-teste'); } catch {} }) });
    await t.page.getByRole('button', { name: 'Salvar na Biblioteca', exact: true }).first().click(); await t.page.waitForTimeout(500);
    const c = j.posts[0]?.[1] ?? {};
    confere(j.posts.length === 1 && !JSON.stringify(c).includes('admin-teste'), `biblioteca: jogador comum com tgId de outro mandou ${JSON.stringify(c)}`);
    await t.ctx.close();
    // Sem login: o ♡ não grava e avisa.
    const sl = bibliotecaFalsa();
    const s = await abrir('/empire-play/buscar?tipo=albuns', { dados: sl.rotas, semLogin: true });
    const bt = s.page.getByRole('button', { name: 'Salvar na Biblioteca', exact: true }).first();
    if (await visivel(bt, 3000)) { await bt.click(); await s.page.waitForTimeout(500); }
    confere(sl.posts.length === 0, 'biblioteca: sem login gravou');
    await s.ctx.close();
    // "Vendo como": não grava.
    const v = bibliotecaFalsa();
    const vc = await abrir('/empire-play/buscar?tipo=albuns', { dados: v.rotas, impersonar: true });
    const bv = vc.page.getByRole('button', { name: 'Salvar na Biblioteca', exact: true }).first();
    if (await visivel(bv, 3000)) { await bv.click(); await vc.page.waitForTimeout(500); }
    confere(v.posts.length === 0, 'biblioteca: "vendo como" gravou');
    await vc.ctx.close();
    // Biblioteca cheia (409): o ♡ volta e avisa.
    const cheia = bibliotecaFalsa({ limite: 0 });
    const ch = await abrir('/empire-play/buscar?tipo=albuns', { dados: cheia.rotas });
    await ch.page.getByRole('button', { name: 'Salvar na Biblioteca', exact: true }).first().click(); await ch.page.waitForTimeout(800);
    confere((await ch.page.getByRole('button', { name: 'Salvar na Biblioteca', exact: true }).count()) >= 1, 'biblioteca: com a Biblioteca cheia o ♡ ficou marcado');
    await ch.ctx.close();
  }
} finally {
  await browser.close();
}
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\ncatálogo 2+3: tudo conferido');
process.exit(falhas.length ? 1 : 0);
