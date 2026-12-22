// Dados simulados dos comentários de NPC (parte B): os da 4b, com o post b1 do jogador admin das auditorias
// (aparecem o curtir e o "Ocultar") e um comentário de NPC junto de um de jogador.
import { DADOS_SOCIAL_4B, POSTS_4B, AGORA } from './dados-social-4b.mjs';
import { postsSimulados } from './dados-social-4.mjs';

const atras = (min) => new Date(AGORA - min * 60_000).toISOString();
const POSTS_NPC = POSTS_4B.map((p) =>
  p.id === 'b1' ? { ...p, telegram_id: 'admin-teste', npc: { modo: 'fa_hater', curtidasTotal: 320, comentariosTotal: 1, geradoEmMs: AGORA - 120 * 60_000, artista: 'Kai Moreau', liberacoes: [AGORA - 60 * 60_000] } } : p,
);

export const NPC_NOME = 'Bia do Pop';
export const COMENTARIOS_NPC = [
  { id: 'b1:npc:1', autor: NPC_NOME, avatar: '', texto: 'EU NÃO AGUENTO essa música, três semanas no topo e merecido demais', data: atras(90), npc: { id: 'n1', handle: '@biadopop', foto: '', bio: 'Do Recife. Comenta tudo, chora por qualquer refrão.' }, curtidasNpc: 14, curtido: false },
  { autor: 'João', texto: 'Parabéns!', data: atras(30), telegram_id: 'jogador-teste', rowIndex: 2 },
];

const NPC_ADMIN = { id: 'n1', nome: NPC_NOME, handle: '@biadopop', foto_url: '', estilo: 'caixa alta, muitos emojis, gíria do Recife', escrita: 2, humor: 'dramático', verbosidade: 2, atividade: 0.8, gosto_generos: ['pop'], ativo: true, bio: 'Do Recife.' };

/** Painel /admin/npcs (só leitura: as cenas não salvam). */
const DADOS_ADMIN_NPC = {
  // POST { acao: 'memorias' } (folha do NPC): o que ele guardou de cada artista; o resto é a lista do elenco.
  '/api/admin/npc/elenco': (req) =>
    req.method() === 'POST' && /"acao":"memorias"/.test(req.postData() || '')
      ? { ok: true, memorias: [{ artista: 'Nova Valente', lembrancas: ['foi pro Brasil descansar depois da turnê', 'ama a música Alma desde o primeiro EP'], atualizadoEmMs: 1 }] }
      : { ok: true, npcs: [NPC_ADMIN, { ...NPC_ADMIN, id: 'n2', nome: 'Caio Ferreira de Albuquerque Neto', handle: '@caio.ferreira.albuquerque', ativo: false }] },
  '/api/admin/npc/fila': { ok: true, contagem: { pendente: 2, falhou: 1, feito: 30 }, chamadasHoje: 12, chamadasDiaMax: 200, itens: [{ id: 'post:1766400000000-abcdef', tipo: 'post', ref: '1766400000000-abcdef', status: 'falhou', tentativas: 3, criado_em_ms: AGORA - 3_600_000 }, { id: 'treplica:b1:n1', tipo: 'treplica', ref: 'b1:npc:1|c2', status: 'pendente', tentativas: 0, criado_em_ms: AGORA - 60_000 }] },
  '/api/admin/npc/denuncias': { ok: true, denuncias: [{ id: 'b1:npc:1', npcId: 'n1', nome: NPC_NOME, texto: 'não gostei nada desse clipe', denuncias: 3, oculto: false }] },
  '/api/admin/npc/config': { ok: true, config: { ligado: true, curtidasLigado: false, curvaTaxaCurtidas: [[100, 0.12], [1000000, 0.015]], chamadasDiaMax: 200, postsPorRodada: 5, probTreplica: 0.35, modelo: 'gemini-flash-lite-latest' } },
};

export const DADOS_SOCIAL_NPC = {
  ...DADOS_SOCIAL_4B,
  ...DADOS_ADMIN_NPC,
  '/api/social/posts': (req) => postsSimulados(req, POSTS_NPC),
  '/api/social/comentarios': COMENTARIOS_NPC,
};
