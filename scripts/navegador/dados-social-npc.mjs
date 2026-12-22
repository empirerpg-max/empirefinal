// Dados simulados dos comentários de NPC (parte B): os da 4b, com o post b1 do jogador admin das auditorias
// (aparecem o curtir e o "Ocultar") e um comentário de NPC junto de um de jogador.
import { DADOS_SOCIAL_4B, POSTS_4B, AGORA } from './dados-social-4b.mjs';
import { postsSimulados } from './dados-social-4.mjs';

const atras = (min) => new Date(AGORA - min * 60_000).toISOString();
const POSTS_NPC = POSTS_4B.map((p) =>
  p.id === 'b1' ? { ...p, telegram_id: 'admin-teste', npc: { modo: 'fa_hater', curtidasTotal: 320, comentariosTotal: 1, geradoEmMs: AGORA - 120 * 60_000, artista: 'Kai Moreau' } } : p,
);

export const NPC_NOME = 'Bia do Pop';
export const COMENTARIOS_NPC = [
  { id: 'b1:npc:1', autor: NPC_NOME, avatar: '', texto: 'EU NÃO AGUENTO essa música, três semanas no topo e merecido demais', data: atras(90), npc: { id: 'n1', handle: '@biadopop', foto: '', bio: 'Do Recife. Comenta tudo, chora por qualquer refrão.' }, curtidasNpc: 14, curtido: false },
  { autor: 'João', texto: 'Parabéns!', data: atras(30), telegram_id: 'jogador-teste', rowIndex: 2 },
];

export const DADOS_SOCIAL_NPC = {
  ...DADOS_SOCIAL_4B,
  '/api/social/posts': (req) => postsSimulados(req, POSTS_NPC),
  '/api/social/comentarios': COMENTARIOS_NPC,
};
