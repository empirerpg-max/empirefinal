// Dados simulados da fase 4b ("Social único"). Cobrem o que o desenho da fusão precisa provar: as duas densidades,
// a legenda que não cabe, o post sem nada, a mídia que não carrega, o nome longo, o carrossel, o repost, o perfil de
// mídia sem curtida de jogador e as quatro proporções de foto (1:1, 4:5, 9:16 e panorama 16:9).
//
// Nenhuma imagem de terceiro: as fotos são SVG gerado aqui (como o `fotoLook` do comum.mjs).
import { DADOS_PADRAO, DADOS_INICIO, AGORA_PADRAO } from './comum.mjs';
import { DADOS_MEDIR } from './medir-pedidos.mjs';
import { postsSimulados, NOME_LONGO } from './dados-social-4.mjs';

export const AGORA = Date.parse(AGORA_PADRAO);
const atras = (min) => new Date(AGORA - min * 60_000).toISOString();

/** Foto falsa com a proporção pedida (a faixa clara embaixo deixa ver se o texto branco por cima tem contraste). */
export const foto = (w, h, a, b) =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/><circle cx="${Math.round(w / 2)}" cy="${Math.round(h / 2)}" r="${Math.round(Math.min(w, h) / 6)}" fill="#fff" fill-opacity=".35"/><rect y="${Math.round(h * 0.82)}" width="${w}" height="${Math.round(h * 0.18)}" fill="#f8fafc" fill-opacity=".9"/></svg>`,
  );

export const FOTO_1X1 = foto(1080, 1080, '#7c3aed', '#22d3ee');
export const FOTO_4X5 = foto(1080, 1350, '#f43f5e', '#7c2d12');
export const FOTO_9X16 = foto(1080, 1920, '#0ea5e9', '#1e1b4b');
export const FOTO_16X9 = foto(1920, 1080, '#10b981', '#064e3b');
/** Caminho que o roteiro aborta: a imagem nunca carrega (cartão `alta` sem foto). */
export const FOTO_QUEBRADA = '/imagem-que-nao-existe.png';
export const VIDEO_TIKTOK = 'https://drive.google.com/file/d/BBBBBBBBBBBBBBBBBBBBBBBBB/view';

/** 1024 caracteres exatos — o teto que o protótipo mediu (132 caracteres cabem a 320 px, então este transborda sempre). */
export const LEGENDA_1024 = (() => {
  const t =
    'Vou escrever porque hoje é o dia. Há um ano eu gravava esta música num quarto emprestado, com um microfone que falhava sempre no mesmo verso, e eu repetia aquele verso até a vizinha bater na parede. Ninguém queria a música: três gravadoras disseram que não tinha refrão, que não ia tocar, que o público não ia entender. Hoje são três semanas no topo do Global 100, e não vou fingir que foi sorte nem que foi só trabalho, porque foram as duas coisas e mais vocês, que ouviram quando não havia motivo nenhum para ouvir. Obrigada a quem botou a música em playlist de madrugada, a quem mandou para o amigo, a quem cantou errado no ônibus e gravou mesmo assim. O próximo disco já está sendo escrito e ele é mais barulhento, mais bruto e menos educado, porque é isso que este ano me ensinou a ser. Se você está aí no começo, sem refrão e sem ninguém, continua: a parede em que a vizinha bate é plateia. ';
  return (t.repeat(3).slice(0, 1023) + '.').slice(0, 1024);
})();

const base = { subtipo: 'Feed', telegram_id: 'outro', analytics: { likes: 0, comments: 0, shares: 0, likedBy: [] } };
const an = (likes, comments, likedBy = []) => ({ analytics: { likes, comments, shares: 0, likedBy } });

/** Nove ids: três são de jogador com perfil no Social (Kai, Íris, Lumi) e seis não têm perfil nenhum. */
export const CURTIRAM_P1 = ['outro', 'j-iris', 'j-lumi', 'x1', 'x2', 'x3', 'x4', 'x5', 'x6'];

/** @type {any[]} do mais novo para o mais antigo (a ordem de `ordem=data`). */
export const POSTS_4B = [
  // 1. foto quadrada, legenda curta, 9 curtidas de jogador (3 com nome) — o cartão de referência da densidade alta
  { ...base, id: 'b1', tipo: 'Instagram', autor: 'Kai Moreau', handle: 'kaimoreau', texto: 'Três semanas de Vidro Quebrado no topo do Global 100. Isso é de vocês. #VidroQuebrado', media_tipo: 'imagem', media_url: FOTO_1X1, data: atras(120), ...an(4182, 312, CURTIRAM_P1) },
  // 2. foto + legenda de 1024 caracteres: só este cartão mostra o "mais"
  { ...base, id: 'b2', tipo: 'Instagram', autor: 'Lumi Ray', handle: 'lumiray', texto: LEGENDA_1024, media_tipo: 'imagem', media_url: FOTO_1X1, data: atras(180), ...an(9120, 1403, ['j-iris', 'j-lumi']) },
  // 3. texto puro com música anexada: densidade rente, mesmo trilho
  { ...base, id: 'b3', tipo: 'Twitter', autor: 'Kai Moreau', handle: 'kaimoreau', texto: 'Coroa de Papel sai sexta às 21h. Sem clipe, sem teaser, sem nada. Só a música.', data: atras(240), material: { tipo: 'musica', titulo: 'Coroa de Papel', artista: 'Kai Moreau', capaUrl: '', topicId: 'musicas_t1' }, ...an(921, 144, ['j-iris']) },
  // 4. vídeo de TikTok
  { ...base, id: 'b4', tipo: 'TikTok', autor: 'Íris Sol', handle: 'irissol', texto: 'Coreografia de Maré Alta. Marca quem vai errar.', media_tipo: 'video', media_url: VIDEO_TIKTOK, data: atras(360), ...an(12400, 588, ['outro']) },
  // 5. perfil de mídia, NENHUMA curtida de jogador: o selo tem de desaparecer
  { ...base, id: 'b5', tipo: 'Instagram', autor: 'Empire News', handle: 'empirenews', telegram_id: 'Todos', texto: 'Capa do mês: quem domina o Global 100 em dezembro.', media_tipo: 'imagem', media_url: FOTO_1X1, data: atras(480), ...an(734, 96, []) },
  // 6. carrossel de 7 fotos, repostado por outro artista
  { ...base, id: 'b6', tipo: 'Instagram', autor: 'Lumi Ray', handle: 'lumiray', texto: 'Bastidores de Ruído Branco, do primeiro take ao último.', media_tipo: 'imagem', media_url: FOTO_1X1, extra_media: [FOTO_4X5, FOTO_9X16, FOTO_16X9, FOTO_1X1, FOTO_4X5, FOTO_9X16], data: atras(1440), reposts: [{ artista: 'Kai Moreau', rede: 'Instagram', data_ms: AGORA - 60 * 60_000 }], ...an(2056, 187, ['j-lumi']) },
  // 7. mídia que não carrega: o texto branco por cima precisa continuar legível
  { ...base, id: 'b7', tipo: 'Instagram', autor: 'Kai Moreau', handle: 'kaimoreau', texto: 'Ensaio de ontem, luz ruim e tudo.', media_tipo: 'imagem', media_url: FOTO_QUEBRADA, data: atras(1500), ...an(312, 8, []) },
  // 8. post sem nada: nem mídia, nem texto de verdade
  { ...base, id: 'b8', tipo: 'Twitter', autor: 'Íris Sol', handle: 'irissol', texto: '   ', data: atras(1600), ...an(4, 0, []) },
  // 9. nome de artista muito longo, a 320 px, com o trilho do lado
  { ...base, id: 'b9', tipo: 'Instagram', autor: NOME_LONGO, handle: 'novavalente.oficial.da.gravadora.empire', texto: 'Estreia hoje.', media_tipo: 'imagem', media_url: FOTO_1X1, data: atras(1700), ...an(58, 2, ['x9']) },
  // 10 a 12. as outras proporções (a tela do post mostra cada uma inteira)
  { ...base, id: 'b10', tipo: 'Instagram', autor: 'Lumi Ray', handle: 'lumiray', texto: 'Retrato 4:5.', media_tipo: 'imagem', media_url: FOTO_4X5, data: atras(1800), ...an(120, 3, ['j-iris']) },
  { ...base, id: 'b11', tipo: 'Instagram', autor: 'Lumi Ray', handle: 'lumiray', texto: 'Alto 9:16.', media_tipo: 'imagem', media_url: FOTO_9X16, data: atras(1900), ...an(130, 4, ['j-lumi']) },
  { ...base, id: 'b12', tipo: 'Instagram', autor: 'Lumi Ray', handle: 'lumiray', texto: 'Panorama 16:9.', media_tipo: 'imagem', media_url: FOTO_16X9, data: atras(2000), ...an(140, 5, []) },
];

/** Perfis: o artista do jogador, três artistas de outros jogadores e dois perfis de mídia (`telegramId: "Todos"`). */
export const PERFIS_4B = [
  { artista: 'Artista Teste', rede: 'Instagram', handle: 'artista.teste', bio: 'Cantora', avatar_url: '', telegramId: 'jogador-teste', seguidores: 1200, seguindo: 10 },
  { artista: 'Artista Teste', rede: 'Twitter', handle: 'artista_teste', bio: '', avatar_url: '', telegramId: 'jogador-teste', seguidores: 300, seguindo: 5 },
  { artista: 'Kai Moreau', rede: 'Instagram', handle: 'kaimoreau', bio: 'Rapper', avatar_url: '', telegramId: 'outro', seguidores: 5400, seguindo: 80 },
  { artista: 'Íris Sol', rede: 'TikTok', handle: 'irissol', bio: 'Dança', avatar_url: '', telegramId: 'j-iris', seguidores: 7400, seguindo: 12 },
  { artista: 'Lumi Ray', rede: 'Instagram', handle: 'lumiray', bio: 'Produtora', avatar_url: '', telegramId: 'j-lumi', seguidores: 2200, seguindo: 40 },
  { artista: NOME_LONGO, rede: 'Instagram', handle: 'novavalente.oficial.da.gravadora.empire', bio: '', avatar_url: '', telegramId: 'j-longo', seguidores: 10, seguindo: 1 },
  { artista: 'Empire News', rede: 'Instagram', handle: 'empirenews', bio: 'Jornal do jogo', avatar_url: '', telegramId: 'Todos', seguidores: 212900, seguindo: 3 },
  { artista: 'Billboard Empire', rede: 'Instagram', handle: 'billboardempire', bio: 'Parada oficial', avatar_url: '', telegramId: 'Todos', seguidores: 98000, seguindo: 1 },
];

export const DADOS_SOCIAL_4B = {
  ...DADOS_MEDIR,
  '/api/social/posts': (req) => postsSimulados(req, POSTS_4B),
  '/api/social/perfis': PERFIS_4B,
  '/api/social/news': [],
  '/api/social/banners': [],
  '/api/social/seguindo': () => ({ ok: true, seguindo: [] }),
  '/api/social/comentarios': [],
  '/api/user/me': { success: true, data: { artistName: 'Artista Teste', telegramId: 'jogador-teste', playerName: 'João', associatedArtists: ['Artista Teste'] } },
};

export { DADOS_PADRAO, DADOS_INICIO, NOME_LONGO };
