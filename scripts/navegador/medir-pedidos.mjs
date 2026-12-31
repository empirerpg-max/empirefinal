// Conta os pedidos de rede `/api/*` que uma tela faz ao abrir (fase 2+3, Task 1).
//
//   node scripts/navegador/medir-pedidos.mjs <URL> <beta|anterior>
//   → { "url": "/charts?tab=hot100", "versao": "anterior", "pedidos": 7, "rotas": ["/api/charts?action=getFilters…", …] }
//
// Espera a rede ficar 2 s quieta (nenhum `/api/*` novo) e imprime UMA linha de JSON.
// Respostas simuladas (as mesmas dos outros roteiros, mais o catálogo e os charts desta fase):
// o NÚMERO de pedidos não depende do conteúdo, só de quantas leituras a tela dispara.
// A conta é só da TELA: os pedidos da casca (estado do Beta, heartbeat, sino, popups) vão em `casca`.
// Variáveis: BASE (padrão :8799), PERFIL (jogador|admin, padrão jogador), LARGURA (padrão 390).
// Os pedidos de segundo plano da medição de uso (`/api/uso*`) não contam: a própria
// `IGNORADOS` do coletor já os trata como ruído e o teto é de leituras de tela.
import { carregarPlaywright, abrirPagina, BASE_PADRAO, DADOS_INICIO, MUSICAS_PLAYER, DADOS_ALBUM, PLAYLIST } from './comum.mjs';
import { chartsSimulados, playlistsSimuladas } from './dados-charts-2-3.mjs';

/** Respostas de catálogo/charts/fórum para a tela abrir "com conteúdo" (como em produção). */

const CAPA_TOPICO = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#4338ca"/></svg>');
/** Resposta de `/api/empire-play/forum/<aba>/abc`: a mídia (com nota na fonte: música/álbum não podem mostrá-la) e 3 comentários. */
export function topicoSimulado(tipo) {
  const base = { id: 'abc', telegramTopicId: 'abc', topicId: 'abc', coverUrl: CAPA_TOPICO, releaseDate: '14/11/2026', semanasNoChart: 6, codigoUnico: 'EMP001', metacritic: '91' };
  const media = tipo === 'album'
    ? {
        ...base, title: 'Álbum Teste', artist: 'Artista Teste', displayArtists: 'Artista Teste',
        // 3 faixas em 2 discos: a 1ª com letra sincronizada, a 2ª sem letra, a 3ª sem áudio; encarte de 2 páginas.
        tracks: [
          { id: 't1', title: 'Faixa Um', artist: 'Artista Teste', trackOrder: 1, disco: 1, audioUrl: '/teste-audio.wav', lyrics: 'Primeira linha da faixa um\nSegunda linha da faixa um', syncedLyrics: '[00:00.00]Primeira linha da faixa um\n[00:30.00]Segunda linha da faixa um' },
          { id: 't2', title: 'Faixa Dois', artist: 'Artista Teste', trackOrder: 2, disco: 1, audioUrl: '/teste-audio.wav?2' },
          { id: 't3', title: 'Interlúdio', artist: 'Artista Teste', trackOrder: 3, disco: 2 },
        ],
        encarte: [CAPA_TOPICO, 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#be123c"/></svg>')],
      }
    : tipo === 'video'
      ? { ...base, title: 'Clipe Teste', artist: 'Artista Teste', displayArtists: 'Artista Teste', tipo_video: 'Clipe', videoUrl: '/teste-audio.wav' }
      : { ...base, title: 'Vidro Quebrado', artist: 'Nova Valente', displayArtists: 'Nova Valente', audioUrl: '/teste-audio.wav', album: 'Álbum Teste', fields: { letra: 'Eu juntei os cacos do chão\ne fiz um vitral da nossa canção' }, syncedLyrics: '[00:00.00]Eu juntei os cacos do chão\n[00:30.00]e fiz um vitral da nossa canção' };
  const c = (id, jogador, comentario, extra = {}) => ({ id, jogador, jogadorId: id === 'c3' ? 'jogador-teste' : 'outro', comentario, nota: '80', rowIndex: Number(id.slice(1)) + 1, sheetComments: 'Comentarios_Teste', data: '06/12/2026 10:00', replyTo: '', reactions: {}, reactedBy: {}, ...extra });
  return { success: true, data: { media, comments: [c('c1', 'Bia Kalli', 'A produção é absurda.', { reactions: { '🔥': 2 }, reactedBy: { '🔥': ['x', 'y'] } }), c('c2', 'Oruã', 'Concordo!', { replyTo: 'c1' }), c('c3', 'Jogador Teste', 'Meu comentário.')] } };
}

/** Tópico de "Performance em fotos": sem vídeo, com 3 fotos (SVG embutido) e texto de 5 parágrafos. */
export function topicoDePerformanceEmFotos() {
  const foto = (n, cor) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="${cor}"/><text x="300" y="330" font-size="180" font-family="sans-serif" font-weight="bold" fill="#fff" text-anchor="middle">${n}</text></svg>`)}`;
  const t = topicoSimulado('video');
  return { ...t, data: { ...t.data, media: {
    ...t.data.media, id: 'fotos1', telegramTopicId: 'fotos1', topicId: 'fotos1',
    title: 'Noite no Teatro', artist: 'Lumi Ray', displayArtists: 'Lumi Ray',
    tipo_video: 'Performance em fotos', category: 'Performance em fotos', videoUrl: '',
    fotos: [foto(1, '#7c3aed'), foto(2, '#0ea5e9'), foto(3, '#f59e0b')],
    description: 'Entrei no palco com a casa cheia.\nA primeira música foi a mais antiga do repertório.\nNo meio do show a luz caiu e cantamos no escuro.\nO bis foi pedido três vezes.\nSaí de lá sem voz e sem vontade de ir embora.',
  } } };
}

/** Tópico de outro vídeo (mesmo formato de `topicoSimulado('video')`, com id e título próprios). */
export function topicoDoVideo(id, title, artist, tipoVideo) {
  const t = topicoSimulado('video');
  return { ...t, data: { ...t.data, media: { ...t.data.media, id, telegramTopicId: id, topicId: id, title, artist, displayArtists: artist, tipo_video: tipoVideo } } };
}

export const DADOS_MEDIR = {
  ...DADOS_INICIO,
  ...DADOS_ALBUM,
  // Gêneros e datas nas músicas/vídeos/álbuns: a página de gênero e o Buscar (fase 2+3) leem daqui.
  '/api/empire-play/musicas': { success: true, data: [...MUSICAS_PLAYER.map((m, i) => ({ ...m, telegramTopicId: m.id, genero: i === 0 ? 'Pop' : 'Rock', releaseDateIso: i === 0 ? '2026-11-20' : '2026-11-10', album: 'Álbum Teste' })), { id: 'ghi', title: 'Quarta Faixa', artist: 'Íris Sol', audioUrl: '/teste-audio.wav?3', type: 'musicas', genero: 'Pop', releaseDateIso: '2026-10-01' }] },
  '/api/empire-play/videos': { success: true, data: [{ id: 'v1', title: 'Clipe Teste', artist: 'Artista Teste', tipo_video: 'Clipe', telegramTopicId: 'v1', genero: 'Pop', releaseDateIso: '2026-11-25', likes: 80, metacritic: '80' }, { id: 'v2', title: 'Ao Vivo na Praça', artist: 'Lumi Ray', tipo_video: 'Performance', telegramTopicId: 'v2', genero: 'Rock', releaseDateIso: '2026-11-01' }] },
  // Meus lançamentos (Task 18): artista do jogador, a lista do editor e as faixas pendentes.
  '/api/user/me': { success: true, data: { artistName: 'Artista Teste', telegramId: 'jogador-teste', playerName: 'João', associatedArtists: ['Artista Teste'] } },
  '/api/editar': (req) => ({ success: true, data: new URL(req.url()).searchParams.get('tipo') === 'musicas' ? [{ id: 'm1', rowIndex: 2, tipo: 'musicas', titulo: 'Vidro Quebrado', artista: 'Artista Teste', capaUrl: '' }] : [] }),
  '/api/gestao/faixas-pendentes': { success: true, data: [{ musicaRowIndex: 12, titulo: 'Faixa Pendente', album: 'Prisma', tipoSingleAtual: 'TRACKLIST ALBUM', audioUrl: '', capaUrl: '', codigoUnico: 'EMP011' }] },
  // Campanha ativa do álbum Teste (o 🚀 da lista do Fórum, FO-18) e uma já lançada (não conta).
  '/api/presave/banners-ativos': { success: true, data: [{ id: 'c9', artista: 'Artista Teste', albumTituloFull: 'Álbum Teste', capaUrl: '', modo: 'missao', dataLancamento: '2027-01-15', status: 'ativa', albumTopicId: 'al1', acumuladoAtual: 2380 }, { id: 'c8', artista: 'Lumi Ray', albumTituloFull: 'Prisma', capaUrl: '', modo: 'contagem', dataLancamento: '2026-11-01', status: 'lancada', albumTopicId: 'x', acumuladoAtual: 100 }] },
  '/api/empire-play/albuns': { success: true, data: [{ id: 'al1', title: 'Álbum Teste', artist: 'Artista Teste', telegramTopicId: 'al1', genero: 'Pop', releaseDateIso: '2026-11-18', tracks: [{ t: 1 }, { t: 2 }] }] },
  '/api/albuns-antigos': [{ id: 'a1', titulo: 'Álbum de Teste', artista: 'Artista Teste', capa_url: '', totalFaixas: 2, ano: 2019 }],
  '/api/artistas/listar-todos': { success: true, data: [{ nome: 'Artista Teste', foto: '', genero: 'Pop', pais: 'Brasil', seguidores: 1200, saldo: 5000, fortuna_total: '1.500.000', descricao: 'Cantora e compositora do Império.' }, { nome: 'Bia Kalli', foto: '', genero: 'Rock', seguidores: 90, saldo: 10 }] },
  '/api/social/banners': [{ id: 'sb1', imagem_url: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', link_destino: '/empire-play/forum', legenda: 'Banner de teste', ordem: 1 }],
  '/api/forum/resumo': { success: true, data: { 'album:al1': { total: 12, total7d: 5, ultimoEm: '2026-12-04T10:00:00Z', ultimoAutor: 'Bia', ultimoTrecho: 'Muito bom' }, 'video:v1': { total: 4, total7d: 2, ultimoEm: '2026-12-03T10:00:00Z', ultimoAutor: 'Oruã', ultimoTrecho: 'Clipe lindo' } } },
  '/api/empire-play/lancamentos-recentes': { success: true, data: [{ id: 'l1', tipo: 'album', titulo: 'Álbum Teste', artista: 'Artista Teste', coverUrl: '' }] },
  '/api/biblioteca': { success: true, data: [] },
  '/api/playlists': [PLAYLIST, { ...PLAYLIST, id: 'pl2', titulo: 'Playlist do Jogador', owner: 'joao.jogador', telegram_id: 'jogador-teste' }],
  '/api/empire-play/playlists': playlistsSimuladas(),
  '/api/charts': chartsSimulados(),
  // Já comentei o álbum "al1": a lista do Fórum mostra o ✓ nele e "você ainda não comentou" nos outros.
  '/api/forum/meus-comentarios': { success: true, data: ['al1'] },
  // Premiação do álbum de teste (selo 🏆 na lista do Fórum).
  '/api/awards/todos': { success: true, data: [
    { award: 'VMA', ano: '2026', categoria: 'Álbum do Ano', status: 'vencedor', titulo: 'Álbum Teste', artista: 'Artista Teste' },
    // Selo de prêmio na página do lançamento (inventário TP-6) das músicas e dos vídeos de teste.
    { award: 'VMA', ano: '2026', categoria: 'Música do Ano', status: 'indicado', titulo: 'Vidro Quebrado', artista: 'Nova Valente' },
    { award: 'VMA', ano: '2026', categoria: 'Clipe do Ano', status: 'indicado', titulo: 'Clipe Teste', artista: 'Artista Teste' },
  ] },
  // Página do lançamento (Task 16): o tópico de teste `abc` nos três tipos, com comentários (um deles com resposta).
  '/api/empire-play/forum/musicas/abc': topicoSimulado('musica'),
  '/api/empire-play/forum/videos/abc': topicoSimulado('video'),
  '/api/empire-play/forum/albuns/abc': topicoSimulado('album'),
  // Vídeos relacionados da página do vídeo (a lista de vídeos tem v1 e v2): trocar no lugar abre o tópico deles.
  '/api/empire-play/forum/videos/v1': topicoDoVideo('v1', 'Clipe Teste (remix)', 'Artista Teste', 'Clipe'),
  '/api/empire-play/forum/videos/v2': topicoDoVideo('v2', 'Ao Vivo na Praça', 'Lumi Ray', 'Performance'),
  // "Performance em fotos" (23/12): galeria e texto no lugar do player, pra auditoria de tema/contraste.
  '/api/empire-play/forum/videos/fotos1': topicoDePerformanceEmFotos(),
  '/api/gestao/extra': { ok: true, data: { shop: [{ nome: 'Camiseta', preco: 'R$ 99', link: 'https://exemplo.com/c' }], info: 'Informações extras do lançamento.', arte: [{ tipo: 'texto', conteudo: 'Arte do lançamento.' }] } },
  '/api/presave/contador-publico': { success: true, data: { id: 'ps1', artista: 'Artista Teste', albumTituloFull: 'Álbum Teste', modo: 'contagem', dataLancamento: '2027-01-15', status: 'ativa', acumuladoAtual: 2380 } },
};

/** Pedidos da casca do app (iguais em qualquer tela): não entram na conta da tela. */
const CASCA = /^\/api\/(beta\/estado|auth\/heartbeat|notificacoes|[a-z/]*popup-status)$/;

export async function medir(browser, { url, versao, base = BASE_PADRAO, perfil = 'jogador', largura = 390 }) {
  const { page, ctx } = await abrirPagina(browser, {
    largura, altura: 844, perfil, beta: { modo: 'todos', versao }, dados: DADOS_MEDIR, base,
  });
  const rotas = [];
  let casca = 0;
  let ultimo = Date.now();
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (!u.pathname.startsWith('/api/') || u.pathname.startsWith('/api/uso')) return;
    ultimo = Date.now();
    if (CASCA.test(u.pathname)) { casca++; return; }
    rotas.push(u.pathname + u.search);
  });
  // Beta: o 1º desenho usa o estado guardado do aparelho (como quem já abriu o app antes); sem ele a versão
  // anterior aparece um instante e dispara as leituras dela. Uma visita rápida a uma tela leve grava o estado.
  if (versao === 'beta') {
    await page.goto(base + '/notificacoes');
    await page.waitForTimeout(1500);
    rotas.length = 0; casca = 0; ultimo = Date.now();
  }
  await page.goto(base + url);
  const limite = Date.now() + 25000;
  while (Date.now() - ultimo < 2000 && Date.now() < limite) await page.waitForTimeout(250);
  while (Date.now() - ultimo < 2000 && Date.now() < limite) await page.waitForTimeout(250);
  await ctx.close();
  return { url, versao, pedidos: rotas.length, casca, rotas };
}

/**
 * Fórum (Beta): abre a lista, depois abre N tópicos seguidos (tocar na linha, esperar, voltar) e conta os pedidos
 * `/api/*`. `categoria` ("Músicas"...) filtra a lista antes; sem ela os tópicos são os N primeiros da lista (tipos misturados).
 * Devolve `{ abertura, total, aposAbrir, rotas }`: `abertura` = pedidos até a lista assentar; `aposAbrir` = o que os N tópicos custaram.
 */
export async function medirTopicos(browser, { quantos = 3, categoria, base = BASE_PADRAO, perfil = 'jogador', largura = 390 }) {
  const { page, ctx } = await abrirPagina(browser, { largura, altura: 844, perfil, beta: { modo: 'todos', versao: 'beta' }, dados: DADOS_MEDIR, base });
  const rotas = [];
  let ultimo = Date.now();
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (!u.pathname.startsWith('/api/') || u.pathname.startsWith('/api/uso')) return;
    ultimo = Date.now();
    if (CASCA.test(u.pathname)) return;
    rotas.push(u.pathname + u.search);
  });
  const quieto = async () => { const limite = Date.now() + 25000; while (Date.now() - ultimo < 2000 && Date.now() < limite) await page.waitForTimeout(250); };
  await page.goto(base + '/notificacoes');
  await page.waitForTimeout(1500);
  rotas.length = 0; ultimo = Date.now();
  await page.goto(base + '/empire-play/forum');
  await page.locator('[data-inv="FO-10"]').first().waitFor({ state: 'visible', timeout: 15000 });
  await quieto();
  // Escolhe a categoria (de novo a cada volta: uma lista que perdeu o filtro ao voltar também é medida, só com a categoria certa).
  const escolher = async () => {
    await page.getByRole('group', { name: 'Categorias do Fórum' }).getByRole('button', { name: new RegExp(`^${categoria || 'Tudo'}$`) }).first().click();
    await page.waitForTimeout(400);
  };
  await escolher();
  const abertura = rotas.length;
  for (let i = 0; i < quantos; i++) {
    if (i > 0) await escolher();
    await page.locator('li:has([data-inv="FO-10"])').nth(i).getByRole('button', { name: /Abrir o tópico/ }).click();
    await page.waitForTimeout(1800);
    await page.evaluate(() => history.back());
    await page.waitForTimeout(1200);
  }
  await quieto();
  await ctx.close();
  return { abertura, total: rotas.length, aposAbrir: rotas.length - abertura, rotas };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [url, versao = 'beta'] = process.argv.slice(2);
  if (!url) { console.error('uso: medir-pedidos.mjs <URL> <beta|anterior>'); process.exit(2); }
  const { chromium } = await carregarPlaywright();
  const browser = await chromium.launch();
  try {
    const r = await medir(browser, { url, versao, perfil: process.env.PERFIL || 'jogador', largura: Number(process.env.LARGURA) || 390 });
    console.log(JSON.stringify(r));
  } finally { await browser.close(); }
}
