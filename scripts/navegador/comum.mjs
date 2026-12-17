// Peças comuns dos roteiros de navegador (casca-beta, anterior-igual, lado-a-lado):
// Playwright, login falso, respostas falsas de /api/*, bloqueio de hosts de fora,
// relógio fixo e normalização de HTML.
//
// Nada sai para a internet: qualquer host que não seja o do app é abortado.
// "Failed to load resource: net::ERR_FAILED" de um host de fora é esse bloqueio
// (fontes/imagens de fora), não erro do app, e não entra em `erros`; o mesmo
// erro vindo do próprio app conta.

import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export const BASE_PADRAO = process.env.BASE || 'http://localhost:8799';
export const AGORA_PADRAO = '2026-12-01T15:00:00Z';

/**
 * O `wrangler dev` NÃO recarrega um `dist` trocado por baixo dele: depois de um `bun run build`
 * novo ele continua servindo o worker velho, e a página volta pedindo `/@id/virtual:...-dev-client-entry`
 * (404). Toda asserção do roteiro reprova por motivo que não é o código — foi o que me custou uma
 * rodada inteira na fase 4b, 12/12. Então todo roteiro confere o servidor ANTES de medir qualquer coisa:
 * o entry que a página pede tem de existir no `dist` desta pasta.
 * @returns {Promise<string|null>} o motivo, ou `null` quando o servidor está servindo este `dist`.
 */
export async function conferirServidorNoDist(base = BASE_PADRAO, pasta = process.cwd()) {
  let html;
  try {
    const r = await fetch(base);
    if (!r.ok) return `o servidor em ${base} respondeu ${r.status}: suba o \`scripts/laco.sh\``;
    html = await r.text();
  } catch (e) {
    return `o servidor em ${base} não respondeu (${e.message}): suba o \`scripts/laco.sh\``;
  }
  if (/-dev-client-entry/.test(html)) return `o servidor em ${base} está servindo um worker de DEV (pede \`-dev-client-entry\`): reinicie o wrangler (\`pkill -f "wrangler dev -c dist/tanstack_start_app"\`), que o laço o reergue com o \`dist\` novo`;
  const m = html.match(/\/assets\/(index-[A-Za-z0-9_-]+\.js)/);
  if (!m) return `o HTML de ${base} não pede nenhum \`/assets/index-*.js\`: build incompleto`;
  if (!existsSync(join(pasta, 'dist', 'client', 'assets', m[1]))) return `o servidor serve ${m[1]}, que não está em ${join(pasta, 'dist/client/assets')}: ele ficou com um \`dist\` velho — reinicie o wrangler (\`pkill -f "wrangler dev -c dist/tanstack_start_app"\`)`;
  return null;
}

/** @returns {Promise<{ chromium: import('playwright').BrowserType }>} */
export async function carregarPlaywright() {
  try { return await import('playwright'); }
  catch { const g = execSync('npm root -g').toString().trim(); return createRequire(join(g, 'noop.js'))('playwright'); }
}

// ---------------------------------------------------------------- dados falsos
export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
/** WAV de 60 s de silêncio (8 kHz, 8 bits, mono): o <audio> toca de verdade. */
export function wav(seg = 60) {
  const n = 8000 * seg; const buf = Buffer.alloc(44 + n, 128);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(8000, 24);
  buf.writeUInt32LE(8000, 28); buf.writeUInt16LE(1, 32); buf.writeUInt16LE(8, 34); buf.write('data', 36); buf.writeUInt32LE(n, 40);
  return buf;
}
export const WAV = wav();
export const FAIXA = { titulo: 'Faixa de Teste', artistas: 'Artista Teste', drive_url: '/teste-audio.wav', capa_url: '', duracao: '1:00' };
export const PLAYLIST = { id: 'pl1', titulo: 'Minha playlist', owner: 'nova.valente', telegram_id: 'admin-teste', descricao: '', capa_url: '', tracks: [FAIXA, { ...FAIXA, titulo: 'Outra faixa' }] };
export const POST = { id: 'p1', tipo: 'Instagram', autor: 'Autor Teste', handle: 'autor.teste', texto: 'Post de teste p1', analytics: { likes: 0, comments: 0, shares: 0, likedBy: [] }, data: '2026-11-30T12:00:00Z', telegram_id: 'outro' };
export const NOTIFICACAO = { id: 'n1', autorNome: 'Bia Teste', tipoMedia: 'musica', tituloMedia: 'Faixa X', topicId: 'abc', comentario: 'oi', data: 'agora', lida: false, evento: 'comentario_forum' };

/**
 * DadosSimulados: caminho da API (`/api/...`) → resposta JSON, ou função
 * `(req) => resposta` quando depende do método. O que não está aqui responde `{}`.
 * Cada task que cria tela soma aqui as respostas dela.
 * @typedef {Record<string, unknown | ((req: import('playwright').Request) => unknown)>} DadosSimulados
 */
/** @type {DadosSimulados} */
export const DADOS_PADRAO = {
  '/api/notificacoes': { success: true, data: { items: [NOTIFICACAO], unreadCount: 3 } },
  '/api/artistas/meus-nomes': { success: true, data: ['Artista Teste'] },
  '/api/user/nivel': { success: true, data: { prestigioAtual: 120, nivelAtual: { nivel: 2, fase: 'Ascensão', nome: 'Promessa', badge: '', prestigio: 100 }, proximoNivel: { nivel: 3, fase: 'Ascensão', nome: 'Estrela', badge: '', prestigio: 300 }, progresso: 0.4 } },
  '/api/salvos': [FAIXA],
  '/api/playlists': [PLAYLIST],
  '/api/playlists/pl1': PLAYLIST,
  '/api/premiacoes/performance/pendentes': { success: true, data: [] },
  '/api/social/posts': (req) => (req.method() === 'GET' ? [] : { success: true }),
  '/api/empire-play/musicas': { success: true, data: [{ id: 'abc', title: 'Tópico de Teste', artist: 'Artista Teste', telegramTopicId: 'abc' }] },
};

/** Os 6 Awards do protótipo: nome e as 2 cores do degradê do pôster. */
const AWARDS_SIMULADOS = [['VMA', '#f59e0b', '#7c2d12'], ['Empire Music Awards', '#7c3aed', '#1e1b4b'], ['Grammy Empire', '#0ea5e9', '#0f172a'], ['BET Empire', '#ef4444', '#450a0a'], ['Latin Empire', '#10b981', '#064e3b'], ['Brit Empire', '#ec4899', '#4c1d95']];
/** "Foto" de um Award no degradê do protótipo (data: URL, sem rede). */
const fotoAward = (a, b) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" preserveAspectRatio="none"><defs><linearGradient id="l" x1="0.41" y1="0" x2="0.59" y2="1"><stop offset="0" stop-color="${b}"/><stop offset="1" stop-color="#000"/></linearGradient><radialGradient id="r" cx="0.7" cy="0.15" r="0.9"><stop offset="0" stop-color="${a}"/><stop offset="0.7" stop-color="${a}" stop-opacity="0"/></radialGradient></defs><rect width="400" height="500" fill="url(#l)"/><rect width="400" height="500" fill="url(#r)"/></svg>`);
/** Resposta do /api/awards/detalhe para `nome` (um dos 6; outro nome = 404 do servidor). */
function detalheAward(nome) {
  const a = AWARDS_SIMULADOS.find(([n]) => n === nome);
  if (!a) return { success: false, error: 'Award não encontrado.' };
  const cats = [['Geral', 'Álbum do Ano', 'Prisma', 'Nova Valente'], ['Geral', 'Música do Ano', 'Luz Neon', 'Lumi Ray'], ['Pop', 'Melhor Artista Pop', '', 'Íris Sol'], ['Clipes', 'Clipe do Ano', 'Céu Aberto', 'Kai Moreau']];
  const ind = [['Velvet', 'Dante Cruz'], ['Mar Alto', 'Bia Kalli'], ['Ecos', 'Oruã'], ['Ouro', 'Kai Moreau']];
  const edicao = (ano) => ({ ano, categorias: cats.flatMap(([segmento, categoria, titulo, artista]) => [
    { ano, segmento, categoria, status: 'vencedor', titulo: titulo || undefined, artista },
    ...ind.map(([t, ar]) => ({ ano, segmento, categoria, status: 'indicado', titulo: t, artista: ar })),
  ]) });
  return { success: true, data: { nome, foto: fotoAward(a[1], a[2]), edicoes: ['2026', '2025'].map(edicao) } };
}

/**
 * Respostas do Início (Para você do Beta e o `/` da versão anterior): banners,
 * Ao vivo, as 8 fontes do "Pra fazer hoje" (uma linha cada), artistas,
 * lançamentos, charts, eventos, ticker, Social e Imprensa. Somar por cima de
 * DADOS_PADRAO (`{ ...DADOS_PADRAO, ...DADOS_INICIO }`).
 * @type {DadosSimulados}
 */
export const DADOS_INICIO = {
  '/api/market/banners/ativos': { success: true, data: [{ id: 'b1', artista: 'Nova Valente', titulo: 'Vidro Quebrado', imagemUrl: '', topicoId: 'abc', tab: 'musicas' }] },
  '/api/presave/banners-ativos': { success: true, data: [{ id: 'c9', artista: 'Lumi Ray', albumTituloFull: 'Prisma', capaUrl: '', modo: 'missao', dataLancamento: '2026-12-05', status: 'ativa', albumTopicId: 'x', acumuladoAtual: 2380 }] },
  '/api/tv/programas': { success: true, kick: {}, data: [
    { id: '7', titulo: 'Red Carpet do VMA', categoria: 'Especial', ao_vivo: true, finalizado: false, espectadores: 1200, data: '01/12/2026', horario: '20:00', stream_url: '' },
    { id: '8', titulo: 'VMA 2026 · Cerimônia', categoria: 'Especial', ao_vivo: false, finalizado: false, espectadores: 0, data: '02/12/2026', horario: '21:30', stream_url: '' },
  ],
  // Sala fixa (fase 1d): o servidor diz o programa no ar (a versão de antes ignora o campo).
  sala: { programaId: '7', grupoChave: '01/12/2026|Red Carpet do VMA', aoVivo: true, proximo: { programaId: '8', titulo: 'VMA 2026 · Cerimônia', data: '02/12/2026', horario: '21:30' } } },
  // Pra fazer hoje: turnê, pre-save, performance, perfil, ponto, indicar, votação, festival.
  '/api/turnes/missoes': { success: true, data: [{ idUnico: 't1', artista: 'Artista Teste', nomeTurne: 'Neon Tour', showNumero: 12, cidade: 'São Paulo', hoje: true }] },
  '/api/presave/minhas-campanhas': { success: true, data: [{
    id: 'c1', artista: 'Artista Teste', albumTituloFull: 'Prisma', capaUrl: '', modo: 'missao', tipoAlbum: 'Álbum',
    duracaoDias: 3, dataLancamento: '2026-12-10', status: 'ativa', acumuladoAtual: 120, faixas: [],
    missoes: [{ dia: 1, tipo: 'post_anuncio', status: 'completa' }, { dia: 2, tipo: 'tracklist_reveal', status: 'pendente' }, { dia: 3, tipo: null, status: 'pendente' }],
    valoresPorDia: [] }] },
  '/api/premiacoes/performance/pendentes': { success: true, data: [{ awardId: 'a1', premiacao: 'VMA 2026', linha: 2, artista: 'Artista Teste' }] },
  '/api/artistas/listar-todos': { success: true, data: [{ nome: 'Artista Teste', foto: '', fortuna_total: '1000' }] },
  '/api/artistas/perfil': { success: true, data: { nome: 'Artista Teste', pais: '', generoPrincipal: '' } },
  '/api/ponto': { artistas: ['Artista Teste'], grupos: [{ artista: 'Artista Teste', musicas: [
    { linha: 2, artista: 'Artista Teste', musica: 'Faixa A', weeks: '1', pontosDisponiveis: '100', pontosUtilizados: '0', categorias: {}, dataLancamento: '' },
  ] }] },
  '/api/premiacoes/indicar/awards': { success: true, data: [{ id: 'a1', premiacao: 'VMA 2026', abertura: '', encerramento: '30/11/2026', status: 'aberto' }] },
  '/api/premiacoes/indicar/minhas': { success: true, data: [{ linha: 2, categoria: 'Melhor Clipe', titulo: 'Faixa A', artista: 'Artista Teste' }, { linha: 3, categoria: 'Revelação', titulo: 'Faixa B', artista: 'Artista Teste' }] },
  '/api/premiacoes/votacao/awards': { success: true, data: [{ id: 'v1', premiacao: 'VMA', abertura: '', encerramento: '28/11/2026', status: 'aberto' }] },
  '/api/premiacoes/votacao/categorias': { success: true, data: { detalhes: { id: 'v1', premiacao: 'VMA', capaUrl: '', status: 'aberto' }, categorias: [1, 2, 3, 4, 5, 6].map((n) => ({ categoria: `Categoria ${n}`, descritivo: '', tipo: 'voto' })) } },
  '/api/festivais/inscricao': { success: true, data: { status: 'aberto', nome: 'Festival de Verão', deadlineLabel: '05/12 às 23:59 (horário de Brasília)', artistas: [], generos: [], inscricoes: [] } },
  // Vitrine de Awards (Início › Premiações e /awards): os 6 do protótipo, com a "foto" no degradê dele (data: URL, sem rede).
  '/api/awards': { success: true, data: AWARDS_SIMULADOS.map(([nome, a, b]) => ({ nome, foto: fotoAward(a, b) })) },
  // Detalhe de um Award (`/awards/$nome`): 2 edições, segmentos Geral/Pop/Clipes, vencedor e indicados (as categorias do protótipo `award()`).
  '/api/awards/detalhe': (req) => detalheAward(new URL(req.url()).searchParams.get('nome') || ''),
  // Seções de conteúdo.
  '/api/empire-play/lancamentos-recentes': { success: true, data: [
    { id: 'l1', titulo: 'Ruído Branco', artista: 'Dante Cruz', coverUrl: null, dataIso: '2026-11-30', tipo: 'album' },
    { id: 'l2', titulo: 'Neon Catedral', artista: 'Nova Valente', coverUrl: null, dataIso: '2026-11-29', tipo: 'musica' },
  ] },
  '/api/charts': { hot100: { tit: 'Vidro Quebrado', art: 'Nova Valente', capa: '' }, spotify: { tit: 'Febre de Maio', art: 'Íris Sol', capa: '' }, apple: { tit: 'Coroa de Papel', art: 'Kai Moreau', capa: '' }, youtube: { tit: 'Ruído Branco', art: 'Dante Cruz', capa: '' }, sales: { tit: 'Luz Néon', art: 'Lumi Ray', capa: '' }, bb200: { tit: 'Neon Catedral', art: 'Nova Valente', capa: '' } },
  '/api/turnes/proximas-globais': { success: true, data: [{ idUnico: 't1', artista: 'Artista Teste', nomeTurne: 'Neon Tour', showNumero: 12, local: 'Arena', cidade: 'São Paulo', data: '05/12/2026', diasRestantes: 4, hoje: false }] },
  '/api/forum/atividade-recente': { success: true, data: [{ jogador: 'Bia Kalli', titulo: 'Ruído Branco', tipo: 'musica' }, { jogador: 'Oruã', titulo: 'Prisma', tipo: 'album' }] },
  '/api/social/posts': (req) => (req.method() === 'GET' ? [{ ...POST, id: 'p1', autor: 'Kai Moreau', handle: 'kaimoreau', texto: 'Setlist da turnê', data: '2026-11-30T12:00:00Z' }] : { success: true }),
  '/api/social/news': [{ id: 'nw1', autor: 'Empire News', titulo: 'Íris Sol bate recorde de streams', imagem: '', data: '2026-11-30T10:00:00Z' }],
  '/api/acervo/revistas': [{ id: 'r1', titulo: 'Rolling Empire · Nov', artista: 'Íris Sol', capa: '', data: '2026-11-29', paginas: [] }],
  '/api/acervo/entrevistas': [{ id: 'e1', titulo: 'Entrevista: Íris Sol', artista: 'Íris Sol', capa: '', data: '2026-11-28', perguntas: [] }],
};

/** "Foto" do Red Carpet: retrato 4:5 no degradê `a`→`b` (data: URL, sem rede). */
export const fotoLook = (a, b) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" preserveAspectRatio="none"><defs><linearGradient id="l" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="400" height="500" fill="url(#l)"/><circle cx="200" cy="150" r="56" fill="#000" fill-opacity=".25"/><rect x="130" y="220" width="140" height="280" rx="60" fill="#000" fill-opacity=".25"/></svg>`);
/** Id de arquivo do Drive "falso" que carrega as 2 cores do look (25+ letras, como os de verdade). */
const idLook = ([a, b], k) => `RCLOOK-${a.slice(1)}-${b.slice(1)}-${String(k).padStart(6, '0')}`;
const post = (id, programaId, artista, data, cores, n = 1) => ({ id, programaId, artista, artistaFoto: '', fotos: Array.from({ length: n }, (_, k) => `https://drive.google.com/file/d/${idLook(k % 2 ? [cores[1], cores[0]] : cores, k)}/view`), legenda: `Look de ${artista} no tapete vermelho`, telegramId: 'tg', data, likes: 3 });
/**
 * Serve as fotos dos looks simulados (ids `RCLOOK-…`): o proxy do app (`/api/media/image?id=`, o
 * carrossel) e a miniatura do Drive (lh3, a galeria) devolvem o retrato no degradê do id.
 * Chamar depois de `abrirPagina`/`instalarRotas` (a rota mais nova vale primeiro).
 */
export async function simularFotosLook(page) {
  const svg = (id) => { const m = /RCLOOK-([0-9a-f]{6})-([0-9a-f]{6})/.exec(id || ''); const svgTxt = decodeURIComponent(fotoLook(m ? '#' + m[1] : '#7c3aed', m ? '#' + m[2] : '#22d3ee').slice('data:image/svg+xml,'.length)); return { status: 200, contentType: 'image/svg+xml', body: svgTxt }; };
  await page.route('**/api/media/image*', (r) => r.fulfill(svg(new URL(r.request().url()).searchParams.get('id'))));
  await page.route('https://lh3.googleusercontent.com/**', (r) => r.fulfill(svg(r.request().url())));
}
/**
 * Aba Empire TV do Beta (fase 1d, Task 13): a "Grade de hoje" do protótipo (`inicio()` › tv) em
 * 01/12/2026 (o dia do relógio fixo), mais um programa de ontem que passou, um de janeiro e um de
 * novembro, e a galeria do Red Carpet com dois programas. Somar por cima de DADOS_PADRAO.
 * @type {DadosSimulados}
 */
export const DADOS_TV_ABA = {
  '/api/tv/programas': { success: true, kick: {}, data: [
    { id: 'row_10', titulo: 'Red Carpet do VMA', categoria: 'Especial', tipo_evento: 'EVENTOS OFICIAIS, PREMIAÇÕES, SUPERBOWL', ao_vivo: true, finalizado: false, espectadores: 1214, data: '01/12/2026', horario: '20:00', stream_url: '' },
    { id: 'row_11', titulo: 'VMA 2026 · Cerimônia', categoria: 'Especial', ao_vivo: false, finalizado: false, espectadores: 0, data: '01/12/2026', horario: '21:30', stream_url: '' },
    { id: 'row_12', titulo: 'Empire News', categoria: 'Jornal', ao_vivo: false, finalizado: false, espectadores: 0, data: '01/12/2026', horario: '23:00', stream_url: '' },
    { id: 'row_13', titulo: 'Acústico: Oruã', categoria: 'Show', ao_vivo: false, finalizado: false, espectadores: 0, data: '02/12/2026', horario: '00:00', stream_url: '' },
    { id: 'row_9', titulo: 'Empire News #46', categoria: 'Jornal', ao_vivo: false, finalizado: true, espectadores: 0, data: '01/12/2026', horario: '09:00', stream_url: '' },
    { id: 'row_8', titulo: 'Entrevista: Kai Moreau', categoria: 'Entrevista', ao_vivo: false, finalizado: true, espectadores: 0, data: '24/11/2026', horario: '19:00', stream_url: '' },
    { id: 'row_14', titulo: 'Acústico: Bia Kalli', categoria: 'Show', ao_vivo: false, finalizado: false, espectadores: 0, data: '08/01/2027', horario: '22:00', stream_url: '' },
    { id: 'row_15', titulo: 'Data quebrada', categoria: 'Show', ao_vivo: false, finalizado: false, espectadores: 0, data: 'em breve', horario: '', stream_url: '' },
  ],
  sala: { programaId: 'row_10', grupoChave: '01/12/2026|Red Carpet do VMA', aoVivo: true, proximo: { programaId: 'row_11', titulo: 'VMA 2026 · Cerimônia', data: '01/12/2026', horario: '21:30' } } },
  '/api/tv/red-carpet/galeria': { success: true, grupos: [
    { programaId: 'row_10', titulo: 'Red Carpet do VMA', data: '01/12/2026', posts: [
      post('RC-4', 'row_10', 'Íris Sol', '2026-12-01T20:40:00Z', ['#f43f5e', '#4c1d95'], 3),
      post('RC-3', 'row_10', 'Nova Valente', '2026-12-01T20:30:00Z', ['#a855f7', '#f97316']),
      post('RC-2', 'row_10', 'Kai Monroe', '2026-12-01T20:20:00Z', ['#0ea5e9', '#1e1b4b'], 2),
    ] },
    { programaId: 'row_7', titulo: 'Grammy', data: '20/11/2026', posts: [
      post('RC-1', 'row_7', 'Bia Kalli', '2026-11-20T23:00:00Z', ['#f59e0b', '#be123c']),
      post('RC-0', 'row_7', 'Lumi Ray', '2026-11-20T22:00:00Z', ['#10b981', '#064e3b']),
    ] },
  ] },
};

/**
 * Player de música (Task 8 da 1c): duas faixas do catálogo (/empire-play/musicas)
 * com tópico no Fórum, letra e letra sincronizada, tocando o WAV de silêncio.
 * Somar por cima de DADOS_PADRAO; `tocarFaixa(page, base)` abre a lista e toca a 1ª.
 * @type {DadosSimulados}
 */
export const MUSICAS_PLAYER = [
  { id: 'abc', title: 'Vidro Quebrado', artist: 'Nova Valente', audioUrl: '/teste-audio.wav', type: 'musicas',
    lyrics: 'Primeira linha\nSegunda linha\nTerceira linha',
    syncedLyrics: Array.from({ length: 30 }, (_, i) => `[00:${String(i * 2).padStart(2, '0')}.00]Linha ${i + 1} da letra`).join('\n') },
  { id: 'def', title: 'Neon Catedral', artist: 'Lumi Ray', audioUrl: '/teste-audio.wav?2', type: 'musicas' },
];
/** Álbum antigo simulado (/album/a1): duas faixas com drive_url (a barra fixa do álbum aparece ao tocar). */
export const ALBUM = {
  id: 'a1', artista: 'Artista Teste', titulo: 'Álbum de Teste', genero: 'Pop', data: '2025-05-10', capa_url: '', encarte: [],
  faixas: [
    { numero: 1, titulo: 'Primeira', artistas: 'Artista Teste', duracao: '3:00', drive_url: 'https://drive.google.com/file/d/teste1/view' },
    { numero: 2, titulo: 'Segunda', artistas: 'Artista Teste', duracao: '2:40', drive_url: 'https://drive.google.com/file/d/teste2/view' },
  ],
};
export const DADOS_ALBUM = { '/api/albuns-antigos/a1': ALBUM };
/**
 * Ponto (Task 10b): 2 artistas e 3 músicas. Coluna F como na planilha real
 * (texto de fórmula "U pontos utilizados de D pontos disponíveis.", milhar com
 * ponto; vazio sem pontos) e G a % usada. Saldo = 0 + 60.000 = 60.000;
 * distribuídos = 300.000 / 360.000 = 83 %.
 */
export const DADOS_PONTO = {
  '/api/ponto': { artistas: ['Artista Teste', 'Nova Valente'], grupos: [
    { artista: 'Artista Teste', musicas: [
      { linha: 4, artista: 'Artista Teste', musica: 'Faixa A', weeks: '1', pontosDisponiveis: '300.000 pontos utilizados de 00 pontos disponíveis.', pontosUtilizados: '100,00%', categorias: {}, dataLancamento: '' },
      { linha: 5, artista: 'Artista Teste', musica: 'Faixa B', weeks: '2', pontosDisponiveis: '00 pontos utilizados de 60.000 pontos disponíveis.', pontosUtilizados: '0,00%', categorias: {}, dataLancamento: '' },
    ] },
    { artista: 'Nova Valente', musicas: [
      { linha: 6, artista: 'Nova Valente', musica: 'Vidro Quebrado', weeks: '3', pontosDisponiveis: '', pontosUtilizados: '', categorias: {}, dataLancamento: '' },
    ] },
  ] },
};
export const DADOS_PLAYER = {
  '/api/empire-play/musicas': { success: true, data: MUSICAS_PLAYER },
  '/api/empire-play/report-wrong-content': { success: true },
  '/api/salvos': (req) => (req.method() === 'GET' ? [] : { ok: true }),
};
/**
 * Rótulo do deslize que confirma a publicação de uma faixa (`GlassSlideToConfirm` em
 * `src/components/Lancamento/beta/FolhaPublicarFaixa.tsx`). Fica aqui, num lugar só, porque em
 * 15/12 a fase 7 trocou o BOTÃO "Publicar faixa" por este deslize e não atualizou roteiro nenhum:
 * `meus-lancamentos-2-3` e `editor-2-3` ficaram 2 dias procurando um botão que não existe mais.
 */
export const DESLIZE_PUBLICAR = 'Deslize para publicar';
/**
 * Confirma um `GlassSlideToConfirm` pelo teclado: foca o controle e aperta `End`.
 *
 * Por que `End` e não arrastar: o controle trata `End` como "vai até o fim" e chama o MESMO
 * `commit()` que o dedo chama ao soltar o polegar no fim do trilho (ver `onKeyDown` em
 * `src/components/liquid-glass/glass-slide-to-confirm.tsx`) — então o caminho conferido é o de
 * verdade, sem depender de quantos pixels por quadro o vidro (WebGL) conseguiu animar neste
 * contêiner. Arrastar com `mouse.move` reprova em máquina lenta por motivo que não é o app.
 *
 * Devolve `false` quando o controle não está lá, para o roteiro acusar com a mensagem dele.
 */
export async function confirmarDeslize(page, nome = DESLIZE_PUBLICAR, ms = 1200) {
  const sl = page.getByRole('slider', { name: nome });
  try {
    await sl.waitFor({ state: 'visible', timeout: 5000 });
  } catch {
    return false;
  }
  await sl.focus();
  await page.keyboard.press('End');
  await page.waitForTimeout(ms);
  return true;
}
/** Abre a lista de músicas do catálogo e toca "Vidro Quebrado" (o player fica montado na raiz). */
export async function tocarFaixa(page, base = BASE_PADRAO) {
  // Uma 2ª tentativa: o wrangler local às vezes reinicia ("Network connection lost") e a lista não chega.
  for (let vez = 1; ; vez++) {
    try {
      await page.goto(base + '/empire-play/musicas');
      await page.getByText('Vidro Quebrado', { exact: true }).first().click({ timeout: 15000 });
      break;
    } catch (e) {
      if (vez >= 2) throw e;
      await page.waitForTimeout(5000);
    }
  }
  await page.waitForFunction(() => [...document.querySelectorAll('audio')].some((a) => a.src.includes('teste-audio') && !a.paused), null, { timeout: 10000 });
}
/** Navegação dentro do app sem recarregar (o player continua): push + popstate. */
export async function irNoApp(page, rota, ms = 1500) {
  await page.evaluate((r) => { history.pushState({}, '', r); dispatchEvent(new PopStateEvent('popstate', { state: history.state })); }, rota);
  await page.waitForTimeout(ms);
}

/** Estado do /api/beta/estado a partir de `{ modo, versao, boasVindasVistas }`. */
export function estadoBeta({ modo, versao, boasVindasVistas = true }) {
  const ligado = modo !== 'desligado';
  return { modo, podeVer: ligado, podeVoltar: ligado && modo !== 'obrigatorio', versao, boasVindasVistas };
}

/** Usuário falso salvo no localStorage antes de qualquer script do app. */
export const USUARIOS = {
  admin: { id: 'admin-teste', usuario: 'nova.valente', nome: 'Nova Valente', tipoPerfil: 'Admin', aniversario: '12/03' },
  jogador: { id: 'jogador-teste', usuario: 'joao.jogador', nome: 'João', tipoPerfil: 'Jogador' },
};

/**
 * Login falso (uma vez por aba, para o logout/troca de usuário do app poder valer depois).
 * `impersonar`/`backupRuim` montam o "Vendo como"; `fonte130` sobe a fonte base para 130 %.
 */
export async function loginFalso(ctx, { perfil = 'admin', impersonar = false, backupRuim = false, fonte130 = false } = {}) {
  await ctx.addInitScript(({ usuario, imp, ruim, f130, adm }) => {
    try {
      if (!sessionStorage.getItem('__t9_login_feito')) {
        sessionStorage.setItem('__t9_login_feito', '1');
        localStorage.setItem('empire_login_user', JSON.stringify(usuario));
        localStorage.setItem('empire_session_token', JSON.stringify('x'));
        if (imp) localStorage.setItem('empire_admin_impersonate_backup', ruim ? '{quebrado' : JSON.stringify({ user: { id: adm.id, usuario: adm.usuario, nome: adm.nome, tipoPerfil: adm.tipoPerfil }, token: 'x' }));
      }
    } catch {}
    if (f130) document.addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style'); s.textContent = 'html{font-size:130% !important}'; document.head.appendChild(s);
    });
  }, { usuario: USUARIOS[perfil], imp: impersonar, ruim: backupRuim, f130: fonte130, adm: USUARIOS.admin });
}

/** Junta os erros do console/da página em `lista` (menos o bloqueio de hosts de fora). */
export function coletarErros(page, base, lista) {
  page.on('pageerror', (e) => lista.push('pageerror: ' + e.message.slice(0, 200)));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const de = m.location()?.url || '';
    if (/Failed to load resource: net::ERR_FAILED/.test(m.text()) && de && !de.startsWith(base)) return;
    lista.push('console: ' + m.text().slice(0, 200) + (de ? ` (${de.slice(0, 80)})` : ''));
  });
}

/**
 * Responde /api/* com dados falsos e aborta qualquer host fora do `base`.
 * `page.estado` (objeto do /api/beta/estado) é lido a cada chamada; o POST
 * /api/beta/escolha o muda (troca de versão de verdade, sem recarregar) e o
 * POST /api/beta/boas-vindas marca `boasVindasVistas` (conta em `page.boasVindasPosts`).
 */
export async function instalarRotas(page, base, dados) {
  const host = new URL(base).hostname;
  await page.route('**/*', (r) => {
    const req = r.request(); const u = new URL(req.url());
    if (u.hostname !== host) return r.abort();
    const json = (o) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    const pth = u.pathname;
    if (pth === '/teste-audio.wav') return r.fulfill({ status: 200, contentType: 'audio/wav', body: WAV });
    if (pth === '/api/beta/estado') {
      // `page.atrasoEstadoMs`: resposta lenta (rede ruim) do estado do Beta, para provar que a tela não espera por ela.
      if (page.atrasoEstadoMs) return new Promise((ok) => setTimeout(ok, page.atrasoEstadoMs)).then(() => json({ ok: true, ...page.estado }));
      return json({ ok: true, ...page.estado });
    }
    if (pth === '/api/beta/boas-vindas') { page.boasVindasPosts = (page.boasVindasPosts ?? 0) + 1; page.estado = { ...page.estado, boasVindasVistas: true }; return json({ ok: true }); }
    if (pth === '/api/beta/escolha') { const v = req.postDataJSON().versao; page.estado = { ...page.estado, versao: v }; return json({ ok: true, versao: v }); }
    // `page.atrasoApiMs`: TODA resposta de `/api/*` (fora `/api/beta/*`, acima) atrasa esse
    // tanto — servidor lento de verdade. Serve para provar percepção de velocidade: a tela
    // tem de pintar esqueleto enquanto espera, nunca ficar branca (fase D, Task 12).
    const atraso = page.atrasoApiMs && pth.startsWith('/api/') ? page.atrasoApiMs : 0;
    const comAtraso = (o) => (atraso ? new Promise((ok) => setTimeout(ok, atraso)).then(() => json(o)) : json(o));
    if (Object.hasOwn(dados, pth)) { const d = dados[pth]; return comAtraso(typeof d === 'function' ? d(req) : d); }
    if (pth.startsWith('/api/')) return comAtraso({});
    return r.continue();
  });
}

/**
 * Página nova pronta: login falso, /api/* simulado, relógio fixo e erros juntados.
 * `base` (opcional) escolhe o servidor; padrão `BASE` do ambiente ou localhost:8799.
 * @param {import('playwright').Browser} browser
 * @param {{ largura: number, altura?: number, perfil: 'jogador'|'admin',
 *   beta: { modo: 'desligado'|'convidados'|'todos'|'obrigatorio', versao: 'anterior'|'beta', boasVindasVistas?: boolean },
 *   dados?: Partial<DadosSimulados>, agora?: string, base?: string, dsf?: number, atrasoApiMs?: number,
 *   reduzir?: boolean, toque?: boolean, impersonar?: boolean, backupRuim?: boolean, fonte130?: boolean }} o
 */
export async function abrirPagina(browser, o) {
  const base = o.base || BASE_PADRAO;
  const ctx = await browser.newContext({
    viewport: { width: o.largura, height: o.altura ?? 800 },
    deviceScaleFactor: o.dsf ?? 1,
    reducedMotion: o.reduzir ? 'reduce' : 'no-preference',
    hasTouch: !!o.toque,
  });
  await loginFalso(ctx, { perfil: o.perfil, impersonar: o.impersonar, backupRuim: o.backupRuim, fonte130: o.fonte130 });
  const page = await ctx.newPage();
  // `agora: null` = relógio real (roteiros que esperam os 30 s do ao vivo).
  if (o.agora !== null) await page.clock.setFixedTime(o.agora ?? AGORA_PADRAO);
  page.estado = estadoBeta(o.beta);
  if (o.atrasoApiMs) page.atrasoApiMs = o.atrasoApiMs;
  const erros = [];
  page.erros = erros;
  coletarErros(page, base, erros);
  await instalarRotas(page, base, { ...DADOS_PADRAO, ...(o.dados ?? {}) });
  return { page, ctx, erros };
}

/**
 * Tira o que muda a cada build/render: hash dos arquivos (`/assets/x-<hash>.js` → `/assets/x.js`),
 * o build id (`sw.js?v=...` e o valor passado) e os ids gerados do React (`:r3:`).
 * `semPreload`: tira também os `<link rel="modulepreload">` — a lista de pedaços que o
 * navegador pré-carrega muda quando um pedaço novo é compartilhado com o Beta, sem mudar
 * nada que a pessoa vê nem o que a tela faz (decisão da 1c, Task 4).
 *
 * Espaço a mais dentro de `class` também não conta (14/12): `class="a b "` e `class="a b"` são a
 * MESMA lista de classes para o navegador. Isso aparece sozinho quando um `${cond ? "x" : ""}` sai
 * de um className — o lado antigo fica com o espaço da interpolação vazia e a etapa reprovava por
 * um caractere, sem nenhuma classe a mais ou a menos. Só espaço: classe diferente continua
 * reprovando, e o pixel é comparado inteiro de qualquer jeito.
 */
export function normalizarHtml(html, { buildId, semPreload = false } = {}) {
  if (semPreload) html = html.replace(/<link\b[^>]*\brel="modulepreload"[^>]*>/g, '');
  let s = html.replace(/(\/assets\/[^"'\s?]*?)-[\w-]{6,8}(\.\w+)/g, '$1$2');
  if (buildId) s = s.split(buildId).join('BUILD_ID');
  return s
    .replace(/\sclass="([^"]*)"/g, (_, v) => ` class="${v.trim().replace(/\s+/g, ' ')}"`)
    .replace(/sw\.js\?v=[\w.-]+/g, 'sw.js?v=BUILD_ID')
    .replace(/:r[0-9a-z]+:/g, ':r:')
    .replace(/«r[0-9a-z]+»/g, '«r»')
    .replace(/_r_[0-9a-z]+_/g, '_r_');
}

// ---------------------------------------------------------------- chat da TV (Supabase simulado)
const COLUNAS_CHAT = [['id', 'uuid'], ['programa_id', 'text'], ['user_name', 'text'], ['user_id', 'text'], ['user_photo', 'text'], ['text', 'text'], ['reply_to', 'jsonb'], ['created_at', 'timestamptz']].map(([name, type]) => ({ name, type }));
const COLUNAS_REACOES = [['mensagem_id', 'uuid'], ['user_id', 'text'], ['emoji', 'text']].map(([name, type]) => ({ name, type }));

/**
 * Supabase do chat da sala da TV simulado na `page` (registrar DEPOIS de `instalarRotas`):
 * - REST `tv_chat_messages`: histórico pelas mais recentes (`limit`), anteriores por
 *   `created_at=lt.` + `offset`/`limit` (o `range`), insert com `atrasoInsertMs` (devolve id/created_at);
 * - REST `tv_chat_reacoes` (Task 7): leitura por `mensagem_id=in.(…)` e insert (201); com
 *   `reacoes: null` a tabela "não existe" (404 PGRST205, como antes de o dono aplicar a migração);
 * - Realtime falso (websocket, protocolo vsn 2.0.0 do realtime-js): `empurrar(linha)` manda um
 *   INSERT de mensagem; `empurrarReacao('INSERT'|'DELETE', linha)` um evento de reação.
 * Outras tabelas respondem `[]`.
 * @param {import('playwright').Page} page
 * @param {{ mensagens?: any[], reacoes?: any[] | null, atrasoInsertMs?: number, novaMensagem?: (corpo: any) => any }} o
 *   `mensagens` e `reacoes` são usadas (e alteradas) no lugar; `novaMensagem(corpo)` monta a linha do insert.
 */
export async function simularChatSupabase(page, o = {}) {
  const todas = o.mensagens ?? [];
  const reacoes = o.reacoes === undefined ? [] : o.reacoes;
  const pedidos = { antigas: [], inserts: [], insertsDiretos: [], reacoes: [], leiturasReacoes: 0 };
  let n = 0;
  const novaMensagem = o.novaMensagem ?? ((corpo) => ({ id: `10000000-0000-4000-8000-${String(++n).padStart(12, '0')}`, created_at: new Date().toISOString(), ...corpo }));
  const canais = new Map();
  const enviar = (tabela, tipo, record, old) => {
    for (const [topic, c] of canais) for (const b of c.ids) {
      if (b.table !== tabela || (b.event !== '*' && b.event !== tipo)) continue;
      try { c.ws.send(JSON.stringify([null, null, topic, 'postgres_changes', { ids: [b.id], data: { schema: 'public', table: tabela, commit_timestamp: new Date().toISOString(), type: tipo, columns: tabela === 'tv_chat_reacoes' ? COLUNAS_REACOES : COLUNAS_CHAT, record: record ?? {}, old_record: old ?? {}, errors: null } }])); } catch {}
    }
  };
  // Envio pelo servidor (POST /api/tv/chat/enviar): o servidor grava com a sessão; aqui vira a mesma
  // linha da tabela simulada (`programa_id` da sala fixa, `user_id` = `o.usuarioId`) e o corpo, como gravado, vai em `pedidos.inserts`.
  await page.route('**/api/tv/chat/enviar', async (r) => {
    const req = r.request();
    const corpo = req.postDataJSON();
    const { tipo, ...resto } = corpo;
    const gravado = { programa_id: 'sala-empire-tv', ...resto, user_id: o.usuarioId ?? 'sim-sessao' };
    pedidos.inserts.push(gravado);
    const m = novaMensagem(gravado);
    todas.push(m);
    if (o.atrasoInsertMs) await new Promise((res) => setTimeout(res, o.atrasoInsertMs));
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, id: m.id, created_at: m.created_at }) });
  });
  await page.route('**/rest/v1/**', async (r) => {
    const req = r.request();
    const u = new URL(req.url());
    if (u.pathname === '/rest/v1/tv_chat_reacoes') {
      if (reacoes === null) return r.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ code: 'PGRST205', message: "Could not find the table 'public.tv_chat_reacoes' in the schema cache" }) });
      if (req.method() === 'POST') {
        const corpo = req.postDataJSON();
        const linhas = Array.isArray(corpo) ? corpo : [corpo];
        for (const l of linhas) {
          pedidos.reacoes.push(l);
          if (!reacoes.some((x) => x.mensagem_id === l.mensagem_id && x.user_id === l.user_id && x.emoji === l.emoji)) reacoes.push(l);
        }
        return r.fulfill({ status: 201, body: '' });
      }
      pedidos.leiturasReacoes++;
      const ins = (u.searchParams.get('mensagem_id') || '').match(/^in\.\((.*)\)$/);
      const ids = new Set(ins ? ins[1].split(',').map((s) => s.replace(/^"|"$/g, '')) : []);
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(reacoes.filter((x) => ids.has(x.mensagem_id))) });
    }
    if (u.pathname !== '/rest/v1/tv_chat_messages') return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    if (req.method() === 'POST') {
      // Desde a 1d.2 (Task 5) o navegador NÃO grava mais direto aqui (o SQL do dono tira o INSERT público):
      // um insert por este caminho é erro do cliente e o roteiro reprova (pedidos.insertsDiretos).
      pedidos.insertsDiretos.push(req.postDataJSON());
      return r.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ code: '42501', message: 'new row violates row-level security policy for table "tv_chat_messages"' }) });
    }
    const lt = u.searchParams.get('created_at');
    const lim = Number(u.searchParams.get('limit') || 150);
    const off = Number(u.searchParams.get('offset') || 0);
    let lista = todas.slice().sort((a, b) => b.created_at.localeCompare(a.created_at));
    if (lt?.startsWith('lt.')) {
      pedidos.antigas.push({ lt: lt.slice(3), offset: off, limit: lim });
      lista = lista.filter((m) => m.created_at < new Date(lt.slice(3)).toISOString());
    }
    lista = lista.slice(off, off + lim);
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': `0-${Math.max(0, lista.length - 1)}/*` }, body: JSON.stringify(lista) });
  });
  await page.routeWebSocket(/\/realtime\/v1\/websocket/, (ws) => {
    ws.onMessage((raw) => {
      let m; try { m = JSON.parse(String(raw)); } catch { return; }
      const [joinRef, ref, topic, event, payload] = m;
      const resp = (res) => ws.send(JSON.stringify([joinRef, ref, topic, 'phx_reply', { status: 'ok', response: res }]));
      if (event === 'phx_join') {
        const pcs = (payload?.config?.postgres_changes || []).map((f, i) => ({ ...f, id: 100 + i + canais.size * 10 }));
        canais.set(topic, { ws, ids: pcs });
        return resp({ postgres_changes: pcs });
      }
      if (event === 'phx_leave') { canais.delete(topic); return resp({}); }
      resp({});
    });
  });
  return {
    todas,
    reacoes,
    pedidos,
    canais,
    /** Mensagem nova chegando pelo tempo real. */
    empurrar: (linha) => { todas.push(linha); enviar('tv_chat_messages', 'INSERT', linha, null); },
    /** Reação de alguém chegando pelo tempo real (também muda a tabela simulada). */
    empurrarReacao: (tipo, linha) => {
      if (reacoes) {
        const i = reacoes.findIndex((x) => x.mensagem_id === linha.mensagem_id && x.user_id === linha.user_id && x.emoji === linha.emoji);
        if (tipo === 'INSERT' && i < 0) reacoes.push(linha);
        if (tipo === 'DELETE' && i >= 0) reacoes.splice(i, 1);
      }
      enviar('tv_chat_reacoes', tipo, tipo === 'INSERT' ? linha : null, tipo === 'DELETE' ? linha : null);
    },
  };
}
