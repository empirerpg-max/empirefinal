// Dados simulados do editor de lançamento (Task 19): a lista de `/api/editar`, as faixas do álbum Prisma e todas as rotas de
// gravação, que recusam o que a rota real recusaria (corpo sem tipo/rowIndex/titulo, ordem sem topicId etc.). Cada PUT/POST
// vai para `capt` (rota + texto do corpo), na ordem. Usado por editor-2-3.mjs e pela auditoria (tv-beta-auditoria.mjs).
import { DADOS_MEDIR } from './medir-pedidos.mjs';

export const CAPA = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#7c3aed"/></svg>');
// Imagens do encarte: ids de Drive "falsos" que o `simularFotosLook` serve em degradê (sem vírgula na URL: o campo da planilha é separado por vírgula).
const IMG = (a, b, k) => `https://drive.google.com/file/d/RCLOOK-${a}-${b}-${String(k).padStart(6, '0')}/view`;
export const ENCARTE = [IMG('be123c', '4c1d95', 1), IMG('0ea5e9', '1e1b4b', 2), IMG('16a34a', '064e3b', 3)];
export const ITENS = {
  musicas: [{ id: 'm1', rowIndex: 2, tipo: 'musicas', titulo: 'Vidro Quebrado', artista: 'Artista Teste', descricao: '', capaUrl: CAPA, dataLancamentoRaw: '28/11/2026', codigoUnico: 'EMP001', fields: { letra: 'Eu juntei os cacos\ne fiz um vitral', topicId: 'abc', audioUrl: 'https://exemplo.com/audio-antigo.mp3', letraSincronizada: '' } },
    { id: 'm2', rowIndex: 3, tipo: 'musicas', titulo: 'Neon Catedral', artista: 'Artista Teste', descricao: '', capaUrl: '', dataLancamentoRaw: '01/11/2026', codigoUnico: '', fields: { letra: '', topicId: '', audioUrl: '', letraSincronizada: '' } }],
  videos: [{ id: 'v1', rowIndex: 2, tipo: 'videos', titulo: 'Clipe Teste', artista: 'Artista Teste', descricao: 'Descrição antiga do clipe', capaUrl: CAPA, dataLancamentoRaw: '10/11/2026', codigoUnico: '', fields: { topicId: 'video_1', tipoVideo: 'Music Video', videoUrl: 'https://drive.google.com/file/d/1VideoAntigoxxxxxxxxxxxxxxxxx/view', musicasVinculadas: 'Artista Teste - Vidro Quebrado' } }],
  albuns: [{ id: 'al1', rowIndex: 2, tipo: 'albuns', titulo: 'Prisma', artista: 'Artista Teste', descricao: '', capaUrl: CAPA, dataLancamentoRaw: '20/10/2026', codigoUnico: 'EMP100', fields: { topicId: 'abc', encarte: ENCARTE.join(', ') } }],
};
// Álbum Prisma: 3 faixas (a 3ª pendente, sem tópico). O disco 2 só existe em "discos".
export const FAIXAS = [
  { musicaRowIndex: 10, titulo: 'Faixa Um', ordem: 1, disco: 1, audioUrl: 'https://exemplo.com/f1.mp3', letra: 'Primeira linha\nSegunda linha', letraSincronizada: '', pendente: false },
  { musicaRowIndex: 11, titulo: 'Faixa Dois', ordem: 2, disco: 1, audioUrl: '', letra: '', letraSincronizada: '', pendente: false },
  { musicaRowIndex: 12, titulo: 'Faixa Pendente', ordem: 3, disco: 1, audioUrl: '', letra: '', letraSincronizada: '', pendente: true, codigoUnico: 'EMP012' },
];
export const SEM_ALBUM = [{ label: 'Artista Teste - Single Solto', artist: 'Artista Teste', title: 'Single Solto' }];

// Fase 8, entrega 4a: faixas de álbum pendentes das cenas "gestao-faixa-album*". Álbuns diferentes; a primeira tem tudo
// (Código único, participantes, capa, áudio e letra) e a segunda nada, nem Código único.
export const PENDENTES_ALBUM = [
  { musicaRowIndex: 41, titulo: 'Faixa Pendente', album: 'Prisma', tipoSingleAtual: 'REMIX', tipoMusicaAtual: 'PARCERIA', participantes: ['Bia Kalli', 'Dante Cruz'],
    capaUrl: ENCARTE[0], audioUrl: 'https://drive.google.com/file/d/AudioQueAFaixaJaTem_012345678/view', letra: 'Primeira linha\nSegunda linha', codigoUnico: 'EMP012' },
  { musicaRowIndex: 42, titulo: 'Segunda Pendente', album: 'Noites de Neon', tipoSingleAtual: '', tipoMusicaAtual: '', participantes: [],
    capaUrl: '', audioUrl: '', letra: '', codigoUnico: '' },
];

/** Casca das gravações: `capt` junta cada PUT/POST (rota + texto do corpo), na ordem. */
export function dadosDaTela(capt, { falharPut = false, falharOrdem = false, focoAtual = null, travado = false, pendentes = [] } = {}) {
  let uploads = 0;
  const bruto = (req) => { const t = req.postData() || ''; const m = /^--+[^\r\n]+/.exec(t); return m ? t.split(m[0].replace(/^--/, '')).join('<B>') : t; };
  const json = (req) => { try { return req.postDataJSON(); } catch { return null; } };
  const grava = (rota, req) => capt.push({ rota, metodo: req.method(), texto: bruto(req), corpo: json(req) });
  const so = (m, f) => (req) => (req.method() === m ? f(req) : { success: false, error: `só ${m}` });
  return {
    ...DADOS_MEDIR,
    '/api/user/me': { success: true, data: { artistName: 'Artista Teste', telegramId: 'jogador-teste', playerName: 'João', associatedArtists: ['Artista Teste'] } },
    '/api/editar': (req) => {
      if (req.method() === 'PUT') {
        const c = json(req); grava('PUT /api/editar', req);
        if (!c?.tipo || !c.rowIndex || !c.titulo) return { success: false, error: "Campos 'tipo', 'rowIndex' e 'titulo' são obrigatórios." };
        if (falharPut) return { success: false, error: 'Erro simulado ao salvar.' };
        return { success: true, message: 'Lançamento atualizado com sucesso!', capaUrl: '' };
      }
      return { success: true, data: ITENS[new URL(req.url()).searchParams.get('tipo')] ?? [] };
    },
    // Músicas em chart do jogador: a busca de "faixa existente" do álbum (Beta) lê daqui.
    // Sem este endpoint a tela registra "Erro ao carregar músicas em chart" no console e a
    // auditoria acusa — a tela está certa, só não tinha o que carregar.
    '/api/gestao/musicas-em-chart': { success: true, data: [
      { label: 'Artista Teste - Hit Um', artist: 'Artista Teste', title: 'Hit Um' },
      { label: 'Artista Teste - Hit Dois', artist: 'Artista Teste', title: 'Hit Dois' },
    ] },
    // Álbuns já lançados do jogador: a busca de "qual álbum substituir" (Beta, entrega 3b) lê
    // daqui. Um COM encarte e um SEM, porque o bloco do encarte atual só existe quando há imagem
    // — as duas cenas precisam dos dois casos.
    '/api/gestao/meus-albuns': { success: true, data: [
      { topicId: 'alb-1', label: 'Artista Teste - Disco Com Encarte', artist: 'Artista Teste', title: 'Disco Com Encarte', capaUrl: '', encarte: ENCARTE },
      { topicId: 'alb-2', label: 'Artista Teste - Disco Sem Encarte', artist: 'Artista Teste', title: 'Disco Sem Encarte', capaUrl: '', encarte: [] },
    ] },
    '/api/gestao/faixas-pendentes': { success: true, data: pendentes },
    '/api/gestao/album-faixas': (req) => ({ success: true, data: { faixas: FAIXAS.map((f) => ({ ...f })), topicId: new URL(req.url()).searchParams.get('topicId') } }),
    '/api/gestao/album-faixas/reordenar': so('POST', (req) => { const c = json(req); grava('POST reordenar', req); return !c?.topicId || !Array.isArray(c.ordens) ? { success: false, error: 'corpo recusado' } : falharOrdem ? { success: false, error: 'Erro simulado na ordem.' } : { success: true }; }),
    '/api/gestao/faixas-sem-album': { success: true, data: SEM_ALBUM },
    '/api/gestao/album/substituir': so('POST', (req) => { const c = json(req); grava('POST substituir', req); return !c?.albumTopicId || !Array.isArray(c.novasFaixas) || !c.novasFaixas.length ? { success: false, error: 'corpo recusado' } : { success: true, data: { mensagem: 'Faixa adicionada com sucesso!', faixasCriadas: [], faixasFalhas: [] } }; }),
    '/api/gestao/faixa-letra': so('POST', (req) => { const c = json(req); grava('POST faixa-letra', req); return typeof c?.musicaRowIndex !== 'number' || typeof c.letra !== 'string' ? { success: false, error: 'corpo recusado' } : { success: true }; }),
    '/api/gestao/faixa/publicar': so('POST', (req) => { const c = json(req); grava('POST publicar', req); return c?.musicaRowIndex && c.tipoSingle ? { success: true, data: { codigoUnico: 'EMP012' } } : { success: false, error: 'corpo recusado' }; }),
    '/api/gestao/upload': so('POST', (req) => { grava('POST upload', req); uploads += 1; return { success: true, data: { fileUrl: `https://drive.exemplo.com/arquivo-${uploads}` } }; }),
    '/api/gestao/extra': (req) => {
      if (req.method() === 'POST') { grava('POST extra', req); return { ok: true }; }
      return { ok: true, data: { shop: [{ nome: 'Camiseta', preco: 'R$ 99', link: 'https://exemplo.com/c' }], info: 'Informações extras.', arte: [] } };
    },
    '/api/musica-foco/paises': { success: true, paises: ['Brasil', 'Estados Unidos', 'GLOBAL'] },
    '/api/musica-foco': (req) => {
      if (req.method() === 'POST') { grava('POST foco', req); return { success: true }; }
      return { success: true, foco: focoAtual ? { pais: focoAtual, desde: '2026-11-01' } : null, travado };
    },
    '/api/artistas/meus-nomes': { success: true, data: ['Artista Teste'] },
  };
}

