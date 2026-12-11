// Dados simulados da Imprensa (fase 4, E3): News (uma do próprio jogador, uma de turnê, uma de título longo), revistas com
// 25 páginas (uma de texto), entrevistas, Metacritic, Empirefork e Forbes. Compartilhado por imprensa-4.mjs e tv-beta-auditoria.mjs.
import { DADOS_SOCIAL } from './dados-social-4.mjs';

export const NEWS = [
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
export const DADOS = {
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

