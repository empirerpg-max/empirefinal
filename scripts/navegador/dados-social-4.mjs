// Dados simulados do Social da fase 4 (E2): posts, perfis, Stories, um vídeo de TikTok. Compartilhado pelos
// roteiros social-pecas-antigas.mjs e social-4.mjs. O relógio das páginas é fixo (AGORA_PADRAO, 2026-12-01T15:00Z).
import { DADOS_PADRAO, DADOS_INICIO, AGORA_PADRAO } from './comum.mjs';
import { DADOS_MEDIR } from './medir-pedidos.mjs';

export const AGORA = Date.parse(AGORA_PADRAO);
const atras = (min) => new Date(AGORA - min * 60_000).toISOString();
const base = { analytics: { likes: 0, comments: 0, shares: 0, likedBy: [] }, telegram_id: 'outro' };

export const NOME_LONGO = 'Nova Valente Oficial da Gravadora Empire Music Brasil';
/** @type {any[]} do mais novo para o mais antigo (a ordem que o servidor devolve com `ordem=data`). */
export const POSTS_SOCIAL = [
  { ...base, id: 'st-1', tipo: 'Instagram', subtipo: 'Story', autor: 'Kai Moreau', handle: 'kaimoreau', texto: 'Ensaio de hoje', media_url: '', data: atras(60) },
  { ...base, id: 'st-0', tipo: 'Instagram', subtipo: 'Story', autor: 'Kai Moreau', handle: 'kaimoreau', texto: 'Bastidores', media_url: '', data: atras(120) },
  { ...base, id: 'st-n', tipo: 'Instagram', subtipo: 'Story', autor: NOME_LONGO, handle: 'novavalente.oficial.da.gravadora.empire', texto: 'Um story de um nome bem comprido', media_url: '', data: atras(90) },
  { ...base, id: 'tt-1', tipo: 'TikTok', subtipo: 'Feed', autor: 'Bia Kalli', handle: 'biakalli', texto: 'Desafio novo no TikTok, vem dançar com a gente #empire', media_tipo: 'video', media_url: 'https://drive.google.com/file/d/AAAAAAAAAAAAAAAAAAAAAAAAA/view', data: atras(5), analytics: { likes: 12, comments: 3, shares: 0, likedBy: [] } },
  { ...base, id: 'ig-1', tipo: 'Instagram', subtipo: 'Feed', autor: 'Íris Sol', handle: 'irissol', texto: 'Setlist da turnê saiu', data: atras(10) },
  { ...base, id: 'tw-1', tipo: 'Twitter', subtipo: 'Feed', autor: 'Oruã', handle: 'orua', texto: 'Novo single sexta-feira', data: atras(20) },
];

/** Resposta de GET /api/social/posts com os filtros que a E1 entregou (cursor = índice, opaco para o app). */
export function postsSimulados(req, lista = POSTS_SOCIAL) {
  if (req.method() !== 'GET') return { success: true };
  const q = new URL(req.url()).searchParams;
  let l = lista;
  if (q.get('autor')) l = l.filter((p) => p.autor === q.get('autor'));
  if (q.get('rede')) l = l.filter((p) => p.tipo === q.get('rede'));
  if (q.get('subtipo')) l = l.filter((p) => p.subtipo === q.get('subtipo'));
  if (q.get('id')) l = l.filter((p) => p.id === q.get('id'));
  if (q.get('desde')) l = l.filter((p) => Date.parse(p.data) >= Number(q.get('desde')));
  const limite = Number(q.get('limite')) || 0;
  if (!limite) return l;
  const ini = Number(q.get('cursor')) || 0;
  const fim = Math.min(ini + limite, l.length);
  return { itens: l.slice(ini, fim), proximoCursor: fim < l.length ? String(fim) : null };
}

export const PERFIS_SOCIAL = [
  { artista: 'Artista Teste', rede: 'Instagram', handle: 'artista.teste', bio: 'Cantora', avatar_url: '', telegramId: 'jogador-teste', seguidores: 1200, seguindo: 10 },
  { artista: 'Artista Teste', rede: 'Twitter', handle: 'artista_teste', bio: '', avatar_url: '', telegramId: 'jogador-teste', seguidores: 300, seguindo: 5 },
  { artista: 'Kai Moreau', rede: 'Instagram', handle: 'kaimoreau', bio: 'Rapper', avatar_url: '', telegramId: 'outro', seguidores: 5400, seguindo: 80 },
];

export const DADOS_SOCIAL = {
  ...DADOS_MEDIR,
  '/api/social/posts': (req) => postsSimulados(req),
  '/api/social/perfis': PERFIS_SOCIAL,
  '/api/social/news': [],
  '/api/social/banners': [],
  '/api/user/me': { success: true, data: { artistName: 'Artista Teste', telegramId: 'jogador-teste', playerName: 'João', associatedArtists: ['Artista Teste'] } },
};
export { DADOS_PADRAO, DADOS_INICIO };
