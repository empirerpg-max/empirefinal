// Dados simulados do Explorar (grade em folha no Feed do Beta). Cobrem o que a grade precisa provar: Instagram com foto
// (um carrossel, um com a imagem quebrada), vídeo do Instagram e do TikTok, e as TRÊS exclusões (Story, post sem mídia
// e Twitter), com autores de acento e um nome longo. Nenhuma imagem de terceiro: as fotos são SVG gerado aqui.
//
// O servidor de verdade filtra por `redes`, `semSubtipo` e `comMidia`; o dado simulado faz o mesmo (só quando o pedido traz
// `redes`, que é a marca do Explorar), para o Feed comum continuar vendo a lista inteira.
import { DADOS_SOCIAL_4B, PERFIS_4B, foto, NOME_LONGO, AGORA } from './dados-social-4b.mjs';
import { postsSimulados } from './dados-social-4.mjs';

const atras = (min) => new Date(AGORA - min * 60_000).toISOString();
const base = { subtipo: 'Feed', telegram_id: 'outro', analytics: { likes: 0, comments: 0, shares: 0, likedBy: [] } };
const FOTOS = [
  foto(1080, 1080, '#7c3aed', '#22d3ee'),
  foto(1080, 1350, '#f43f5e', '#7c2d12'),
  foto(1080, 1920, '#0ea5e9', '#1e1b4b'),
  foto(1920, 1080, '#10b981', '#064e3b'),
];
export const FOTO_QUEBRADA = '/imagem-que-nao-existe.png';
const VIDEO_DRIVE = (n) => `https://drive.google.com/file/d/VIDEOEXPLORAR${String(n).padStart(14, 'X')}/view`;

const ig = (id, autor, min, extra = {}) => ({ ...base, id, tipo: 'Instagram', autor, texto: `Post ${id}`, media_tipo: 'imagem', media_url: FOTOS[Number(id.slice(1)) % 4], data: atras(min), ...extra });

/** @type {any[]} do mais novo para o mais antigo (a ordem de `ordem=data`). 15 posts: 12 entram na grade. */
export const POSTS_EXPLORAR = [
  ig('x1', 'Kai Moreau', 10),
  ig('x2', 'Oruã', 20),
  ig('x3', 'Íris Sol', 30, { media_tipo: 'video', media_url: VIDEO_DRIVE(1) }),
  ig('x4', 'Lumi Ray', 40, { extra_media: [FOTOS[1], FOTOS[2]] }), // carrossel
  ig('x5', NOME_LONGO, 50),
  ig('x6', 'Kai Moreau', 60),
  ig('x7', 'Lumi Ray', 70, { media_url: FOTO_QUEBRADA }), // a imagem nunca carrega: gradiente + nome
  { ...base, id: 'x8', tipo: 'TikTok', autor: 'Íris Sol', texto: 'Coreografia', media_tipo: 'video', media_url: VIDEO_DRIVE(2), data: atras(80) },
  ig('x9', 'Oruã', 90),
  ig('x10', 'Empire News', 100),
  ig('x11', 'Kai Moreau', 110, { media_tipo: 'video', media_url: VIDEO_DRIVE(3) }),
  ig('x12', 'Íris Sol', 120),
  // ---- os três que NÃO entram
  ig('s1', 'Kai Moreau', 5, { subtipo: 'Story' }),
  ig('n1', 'Lumi Ray', 6, { media_tipo: '', media_url: '' }),
  { ...base, id: 't1', tipo: 'Twitter', autor: 'Kai Moreau', texto: 'Print de notícia', media_tipo: 'imagem', media_url: FOTOS[0], data: atras(7) },
];
/** Ids que a grade tem de mostrar, na ordem. */
export const IDS_NA_GRADE = ['x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7', 'x8', 'x9', 'x10', 'x11', 'x12'];
export const IDS_DE_VIDEO = ['x3', 'x8', 'x11'];
export const IDS_DE_CARROSSEL = ['x4'];

const PERFIS_EXPLORAR = [
  ...PERFIS_4B,
  { artista: 'Oruã', rede: 'Instagram', handle: 'orua', bio: '', avatar_url: '', telegramId: 'j-orua', seguidores: 10, seguindo: 1 },
];

/** Simula o servidor: com `redes` no pedido, aplica `redes` + `semSubtipo` + `comMidia`; sem ele, devolve tudo. */
export function postsDoExplorar(req, lista = POSTS_EXPLORAR) {
  if (req.method() !== 'GET') return { success: true };
  const q = new URL(req.url()).searchParams;
  let l = lista;
  if (q.get('redes')) {
    const redes = q.get('redes').toLowerCase().split(',');
    l = l.filter((p) => redes.includes(p.tipo.toLowerCase()));
    if (q.get('semSubtipo')) l = l.filter((p) => p.subtipo.toLowerCase() !== q.get('semSubtipo').toLowerCase());
    if (q.get('comMidia') === '1' || q.get('comMidia') === 'true') l = l.filter((p) => (p.media_url || '').trim() !== '');
  }
  return postsSimulados(req, l);
}

export const DADOS_SOCIAL_EXPLORAR = {
  ...DADOS_SOCIAL_4B,
  '/api/social/posts': (req) => postsDoExplorar(req),
  '/api/social/perfis': PERFIS_EXPLORAR,
};

export { AGORA };
