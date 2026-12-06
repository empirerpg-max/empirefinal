// Dados simulados só das capturas protótipo | app da fase 2 + 3 (Entrega 1): capas em degradê (data: URL, sem rede),
// artistas com foto na página de gênero, Biblioteca com itens e busca com resultado. Somados ao DADOS_MEDIR.
import { DADOS_MEDIR } from './medir-pedidos.mjs';
import { AGORA_PADRAO } from './comum.mjs';

/** Capa quadrada em degradê (como as capas do protótipo). */
export const capa = (a, b) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none"><defs><linearGradient id="l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="100" height="100" fill="url(#l)"/></svg>`);
const C = [['#7c3aed', '#1e1b4b'], ['#0ea5e9', '#0f172a'], ['#f59e0b', '#7c2d12'], ['#ef4444', '#450a0a'], ['#10b981', '#022c22'], ['#ec4899', '#500724']];
const c = (i) => capa(...C[i % C.length]);

const musicas = [
  { id: 'm1', telegramTopicId: 'm1', title: 'Vidro Quebrado', artist: 'Nova Valente', genero: 'Pop', releaseDateIso: '2026-11-28', coverUrl: c(0), type: 'musicas', audioUrl: '/teste-audio.wav' },
  { id: 'm2', telegramTopicId: 'm2', title: 'Neon Catedral', artist: 'Lumi Ray', genero: 'Pop', releaseDateIso: '2026-11-20', coverUrl: c(1), type: 'musicas', audioUrl: '/teste-audio.wav?2' },
  { id: 'm3', telegramTopicId: 'm3', title: 'Coroa de Papel', artist: 'Kai Moreau', genero: 'Pop', releaseDateIso: '2026-11-12', coverUrl: c(2), type: 'musicas', audioUrl: '/teste-audio.wav?3' },
  { id: 'm4', telegramTopicId: 'm4', title: 'Febre de Maio', artist: 'Íris Sol', genero: 'Pop', releaseDateIso: '2026-10-30', coverUrl: c(3), type: 'musicas', audioUrl: '/teste-audio.wav?4' },
  { id: 'm5', telegramTopicId: 'm5', title: 'Ruído Branco', artist: 'Dante Cruz', genero: 'Pop', releaseDateIso: '2026-10-02', coverUrl: c(4), type: 'musicas', audioUrl: '/teste-audio.wav?5' },
  { id: 'm6', telegramTopicId: 'm6', title: 'Luz Néon', artist: 'Bia Kalli', genero: 'Rock', releaseDateIso: '2026-09-02', coverUrl: c(5), type: 'musicas', audioUrl: '/teste-audio.wav?6' },
  { id: 'm7', telegramTopicId: 'm7', title: 'Asfalto Quente', artist: 'Oruã', genero: 'Hip-Hop', releaseDateIso: '2026-09-10', coverUrl: c(1), type: 'musicas', audioUrl: '/teste-audio.wav?7' },
  { id: 'm8', telegramTopicId: 'm8', title: 'Sol de Janeiro', artist: 'Mari Vega', genero: 'Latina', releaseDateIso: '2026-09-12', coverUrl: c(2), type: 'musicas', audioUrl: '/teste-audio.wav?8' },
  { id: 'm9', telegramTopicId: 'm9', title: 'Veludo', artist: 'The Velvet Arc', genero: 'R&B', releaseDateIso: '2026-09-14', coverUrl: c(4), type: 'musicas', audioUrl: '/teste-audio.wav?9' },
  { id: 'm10', telegramTopicId: 'm10', title: 'Estrada Longa', artist: 'Caio Serra', genero: 'Sertanejo', releaseDateIso: '2026-09-16', coverUrl: c(0), type: 'musicas', audioUrl: '/teste-audio.wav?10' },
];
const videos = [
  { id: 'v1', telegramTopicId: 'v1', title: 'Vidro Quebrado (Clipe)', artist: 'Nova Valente', tipo_video: 'Clipe', genero: 'Pop', releaseDateIso: '2026-11-25', coverUrl: c(0), likes: 80, metacritic: '80' },
  { id: 'v2', telegramTopicId: 'v2', title: 'Coroa de Papel — Live no VMA', artist: 'Kai Moreau', tipo_video: 'Performance', genero: 'Pop', releaseDateIso: '2026-11-18', coverUrl: c(2) },
];
const albuns = [
  { id: 'al1', telegramTopicId: 'al1', title: 'Ruído Branco', artist: 'Dante Cruz', genero: 'Pop', releaseDateIso: '2026-11-18', coverUrl: c(4), tracks: [{ t: 1 }, { t: 2 }, { t: 3 }] },
  { id: 'al2', telegramTopicId: 'al2', title: 'Prisma', artist: 'Lumi Ray', genero: 'Pop', releaseDateIso: '2026-11-05', coverUrl: c(1), tracks: [{ t: 1 }, { t: 2 }] },
];

/** Catálogo, gênero e Buscar com capas e artistas (gênero Pop com 5 artistas, cada um com a capa do single). */
export const DADOS_CAPAS = {
  ...DADOS_MEDIR,
  '/api/empire-play/musicas': { success: true, data: musicas },
  '/api/empire-play/videos': { success: true, data: videos },
  '/api/empire-play/albuns': { success: true, data: albuns },
  '/api/social/banners': [{ id: 'sb1', imagem_url: capa('#7c3aed', '#22d3ee'), link_destino: '/empire-play/forum', legenda: 'Vidro Quebrado · Nova Valente', ordem: 1 }, { id: 'sb2', imagem_url: capa('#ef4444', '#450a0a'), link_destino: '/empire-play/forum', legenda: 'Maré Alta · Íris Sol', ordem: 2 }],
  '/api/empire-play/lancamentos-recentes': { success: true, data: [
    { id: 'al1', tipo: 'album', titulo: 'Ruído Branco', artista: 'Dante Cruz', coverUrl: c(4) },
    { id: 'al2', tipo: 'album', titulo: 'Prisma', artista: 'Lumi Ray', coverUrl: c(1) },
    { id: 'al3', tipo: 'album', titulo: 'Maré Alta', artista: 'Íris Sol', coverUrl: c(3) },
  ] },
  '/api/busca': { success: true, grupos: [
    { grupo: 'musicas', total: 2, itens: [
      { grupo: 'musicas', id: 'm1', titulo: 'Vidro Quebrado', subtitulo: 'Nova Valente', capa: c(0), link: '/empire-play/musicas' },
      { grupo: 'musicas', id: 'm2', titulo: 'Neon Catedral', subtitulo: 'Lumi Ray', capa: c(1), link: '/empire-play/musicas' },
    ] },
    { grupo: 'artistas', total: 1, itens: [{ grupo: 'artistas', id: 'a1', titulo: 'Nova Valente', subtitulo: 'Artista', capa: c(0), link: '/artistas' }] },
  ] },
};

/** Biblioteca com itens: lista guardada do jogador (o ♡ de álbum, vídeo, playlist e artista). */
export const BIBLIOTECA_ITENS = [
  { tipo: 'album', ref: 'al1', titulo: 'Ruído Branco', capa: c(4), em: 5 },
  { tipo: 'album', ref: 'al2', titulo: 'Prisma', capa: c(1), em: 4 },
  { tipo: 'video', ref: 'v1', titulo: 'Vidro Quebrado (Clipe)', capa: c(0), em: 3 },
  { tipo: 'artista', ref: 'Nova Valente', titulo: 'Nova Valente', capa: c(0), em: 2 },
  { tipo: 'playlist', ref: 'pl2', titulo: 'Playlist do Jogador', capa: c(5), em: 1 },
];
export const DADOS_BIBLIOTECA = { ...DADOS_CAPAS, '/api/biblioteca': { success: true, data: BIBLIOTECA_ITENS } };

/** Para você com o #1 do Global 100 subindo 3 posições (▲3). */
export const DADOS_CHARTS_VARIACAO = { '/api/charts': { hot100: { tit: 'Vidro Quebrado', art: 'Nova Valente', capa: '', st: '+3' }, spotify: { tit: 'Febre de Maio', art: 'Íris Sol', capa: '' }, apple: { tit: 'Coroa de Papel', art: 'Kai Moreau', capa: '' }, youtube: { tit: 'Ruído Branco', art: 'Dante Cruz', capa: '' }, sales: { tit: 'Luz Néon', art: 'Lumi Ray', capa: '' }, bb200: { tit: 'Neon Catedral', art: 'Nova Valente', capa: '' } } };

// Relativo ao relógio fixo das capturas (senão o app mostra "agora" em tudo).
const h = (min) => new Date(Date.parse(AGORA_PADRAO) - min * 60000).toISOString();
/** Fórum: último comentário em cada tópico, "já comentei" no álbum e um prêmio (🏆) no álbum. */
export const DADOS_FORUM = {
  ...DADOS_CAPAS,
  '/api/forum/meus-comentarios': { success: true, data: ['al1', 'm1'] },
  '/api/awards/todos': { success: true, data: [{ award: 'VMA', ano: '2026', categoria: 'Álbum do Ano', status: 'vencedor', titulo: 'Ruído Branco', artista: 'Dante Cruz' }] },
  '/api/forum/resumo': { success: true, data: {
    'album:al1': { total: 12, total7d: 5, ultimoEm: h(5), ultimoAutor: 'Bia Kalli', ultimoTrecho: 'A produção da faixa 3 é absurda.' },
    'album:al2': { total: 4, total7d: 2, ultimoEm: h(120), ultimoAutor: 'Oruã', ultimoTrecho: 'Prisma é o melhor do ano' },
    'musica:m1': { total: 31, total7d: 9, ultimoEm: h(20), ultimoAutor: 'Lumi Ray', ultimoTrecho: 'Esse refrão não sai da cabeça' },
    'musica:m2': { total: 7, total7d: 1, ultimoEm: h(60 * 26), ultimoAutor: 'Dante Cruz', ultimoTrecho: 'Neon Catedral ao vivo vai ser demais' },
    'video:v1': { total: 18, total7d: 6, ultimoEm: h(180), ultimoAutor: 'Íris Sol', ultimoTrecho: 'Clipe lindo, direção impecável' },
  } },
};

/** "Continue ouvindo" (só neste aparelho, localStorage `empire:catalogo:historico`). */
export const HISTORICO_CATALOGO = [
  { tipo: 'album', id: 'al1', titulo: 'Ruído Branco', capa: c(4), em: 4 },
  { tipo: 'playlist', id: 'pl1', titulo: 'Minha playlist', capa: c(5), em: 3 },
  { tipo: 'album', id: 'al2', titulo: 'Prisma', capa: c(1), em: 2 },
  { tipo: 'album', id: 'al3', titulo: 'Maré Alta', capa: c(3), em: 1 },
];
