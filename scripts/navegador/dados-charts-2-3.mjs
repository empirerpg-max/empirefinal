// Respostas simuladas dos Charts e das playlists do painel (fase 2+3): formato igual ao do servidor
// (backend/src/services/playlistsEmpirePlay.ts e chartsController.ts). Somadas ao DADOS_MEDIR.

const faixaPl = (pos, titulo, artista, valor, extra = {}) => ({
  chave: `k${pos}-${titulo}`, pos, valor, titulo, artista, capa_url: null, tocavel: false, musica: null, clipe: null, ...extra,
});
const musica = (id, title, artist) => ({ id, type: 'musicas', title, artist, audioUrl: '/teste-audio.wav', coverUrl: null });

/** Playlist por id (a que a TelaPlaylist abre). `aoVivo` só nas "ao-vivo:" e "pais:". */
export function playlistSimulada(id) {
  const aoVivo = id.startsWith('ao-vivo:') || id.startsWith('pais:');
  const youtube = id === 'ao-vivo:youtube';
  const titulo = { 'ao-vivo:spotify': 'Top 100 Spotify Global', 'ao-vivo:apple': 'Top 100 Apple Music', 'ao-vivo:youtube': 'Top 100 YouTube Hits' }[id]
    || (id.startsWith('pais:') ? 'Top 50 Brasil' : id.startsWith('semana:genero') ? 'Top Pop' : 'Global 100');
  const faixas = [
    faixaPl(1, 'Nova Valente - Vidro Quebrado', 'Nova Valente', '187.049.605', {
      tocavel: true, musica: musica('abc', 'Vidro Quebrado', 'Nova Valente'),
      clipe: youtube ? { id: 'vid1', type: 'videos', title: 'Vidro Quebrado (Clipe)', artist: 'Nova Valente', videoUrl: 'https://www.youtube.com/watch?v=aaaaaaaaaaa', coverUrl: null } : null,
      posGlobal: id.startsWith('semana:genero') ? 1 : undefined,
    }),
    faixaPl(2, 'Lumi Ray - Neon Catedral', 'Lumi Ray', '150.100.000', {
      tocavel: true, musica: musica('def', 'Neon Catedral', 'Lumi Ray'),
      clipe: youtube ? { id: 'vid2', type: 'videos', title: 'Neon Catedral (Clipe)', artist: 'Lumi Ray', videoUrl: 'https://www.youtube.com/watch?v=bbbbbbbbbbb', coverUrl: null } : null,
    }),
    faixaPl(3, 'Kai Moreau - Coroa de Papel', 'Kai Moreau', '98.000.000', { posGlobal: id.startsWith('semana:genero') ? 4 : undefined }),
  ];
  return { id, titulo, subtitulo: aoVivo ? 'Ao vivo · atualiza a cada 30 s' : 'Da semana · fecha quinta', plataforma: id.includes('spotify') ? 'spotify' : id.includes('apple') ? 'apple' : id.includes('youtube') ? 'youtube' : null, aoVivo, capa_url: null, faixas };
}

const cartao = (id, titulo, subtitulo, aoVivo = false) => ({ id, titulo, subtitulo, capa_url: null, aoVivo });

export const INDICE_PLAYLISTS = {
  destaque: { id: 'ao-vivo:spotify', titulo: 'Top 100 Spotify Global', musica: 'Nova Valente - Vidro Quebrado', subiu: 3, valor: '187.049.605', capa_url: null },
  globais: [
    cartao('ao-vivo:spotify', 'Top 100 Spotify Global', 'Ao vivo · atualiza a cada 30 s', true),
    cartao('ao-vivo:apple', 'Top 100 Apple Music', 'Ao vivo · atualiza a cada 30 s', true),
    cartao('ao-vivo:youtube', 'Top 100 YouTube Hits', 'Ao vivo · atualiza a cada 30 s', true),
    cartao('semana:global100', 'Global 100', 'Da semana · fecha quinta'),
  ],
  paises: {
    spotify: [cartao('pais:spotify:BRASIL', 'Top 50 Brasil', 'Spotify · ao vivo', true), cartao('pais:spotify:ESTADOS UNIDOS', 'Top 50 Estados Unidos', 'Spotify · ao vivo', true)],
    apple: [cartao('pais:apple:BRASIL', 'Top 50 Brasil', 'Apple Music · ao vivo', true)],
    youtube: [cartao('pais:youtube:BRASIL', 'Top 50 Brasil', 'YouTube · ao vivo', true)],
  },
  paradas: [cartao('semana:parada:UK', 'Parada · Reino Unido', 'Da semana · fecha quinta')],
  generos: [cartao('semana:genero:POP', 'Top Pop', 'Da semana · fecha quinta')],
};

/** `/api/empire-play/playlists`: sem `id` = índice; com `id` = a playlist. `ctl` deixa o roteiro mudar a resposta. */
export function playlistsSimuladas(ctl = {}) {
  return (req) => {
    const id = new URL(req.url()).searchParams.get('id');
    if (ctl.pedidos) ctl.pedidos.push(id || 'indice');
    if (ctl.responder) { const r = ctl.responder(id); if (r !== undefined) return r; }
    return { success: true, data: id ? playlistSimulada(id) : INDICE_PLAYLISTS };
  };
}

// ---- Charts semanais (getFilters / getChart / mensais) ----
const LINHAS = [
  { pos: '1', tit: 'Nova Valente - Vidro Quebrado', art: 'Nova Valente', val: '187.049.605', valTotal: '1.234.567.890', st: 'NEW', capa: '', style: 'Pop' },
  { pos: '2', tit: 'Lumi Ray - Neon Catedral', art: 'Lumi Ray', val: '150.100.000', valTotal: '980.000.000', st: '↑', capa: '', style: 'Hip-Hop' },
  { pos: '3', tit: 'Kai Moreau - Coroa de Papel', art: 'Kai Moreau', val: '98.000.000', valTotal: '500.000.000', st: '↓', capa: '', style: 'Pop' },
  { pos: '4', tit: 'Íris Sol - Febre de Maio', art: 'Íris Sol', val: '77.000.000', valTotal: '', st: '=', capa: '', style: 'Pop' },
];
const LINHAS_PAIS = [
  { pos: '1', tit: 'Nova Valente - Vidro Quebrado', art: 'Nova Valente', val: '9.100.000', pais: 'BRASIL', capa: '' },
  { pos: '2', tit: 'Lumi Ray - Neon Catedral', art: 'Lumi Ray', val: '7.000.000', pais: 'BRASIL', capa: '' },
  { pos: '1', tit: 'Kai Moreau - Coroa de Papel', art: 'Kai Moreau', val: '5.500.000', pais: 'JAPÃO', capa: '' },
];
const LINHAS_PARADAS = [
  { pos: '1', tit: 'Nova Valente - Vidro Quebrado', art: 'Nova Valente', val: '120', pais: 'Reino Unido', ordem: '1', desc: 'Parada oficial do Reino Unido, soma de vendas e streams.', capa: '' },
  { pos: '2', tit: 'Lumi Ray - Neon Catedral', art: 'Lumi Ray', val: '110', pais: 'Reino Unido', ordem: '1', desc: 'Parada oficial do Reino Unido, soma de vendas e streams.', capa: '' },
  { pos: '1', tit: 'Kai Moreau - Coroa de Papel', art: 'Kai Moreau', val: '90', pais: 'Japão', ordem: '2', desc: 'Parada oficial do Japão.', capa: '' },
];

/** `/api/charts?action=...`. `ctl.pedidos` junta as ações; `ctl.responder(acao, url)` pode trocar a resposta. */
export function chartsSimulados(ctl = {}) {
  return (req) => {
    const u = new URL(req.url());
    const a = u.searchParams.get('action');
    const tab = u.searchParams.get('tab') || '';
    if (ctl.pedidos) ctl.pedidos.push(`${a}${tab ? ':' + tab : ''}`);
    if (ctl.responder) { const r = ctl.responder(a, u); if (r !== undefined) return r; }
    if (a === 'getFilters') return { dates: ['04/12/2026', '27/11/2026'], styles: tab === 'BILLBOARD HOT 100' || tab === 'DADOS ÁLBUNS' ? ['Pop', 'Hip-Hop'] : [] };
    if (a === 'getChart') {
      if (tab === 'PARADAS OFICIAIS') return LINHAS_PARADAS;
      if (tab.endsWith('COUNTRIES')) return LINHAS_PAIS;
      const d = u.searchParams.get('date');
      return d === '27/11/2026' ? LINHAS.slice(0, 2) : LINHAS;
    }
    if (a === 'getRealTime') return { spotify: [{ pos: '1', tit: 'Vidro Quebrado', streams: '1.000' }], apple: [], youtube: [] };
    if (a === 'getRealTimePaises') return { spotify: [], apple: [], youtube: [] };
    if (a === 'getMonthlyYears') return ['2026', '2025'];
    if (a === 'getMonthlyDates') return ['Novembro', 'Outubro'];
    if (a === 'getArtists') return ['Nova Valente', 'Lumi Ray'];
    if (a === 'getMonthlyStats') return [{ capaArtista: '', totalOuvintes: '12.345.678', rank: '3', musicas: [{ titulo: 'Vidro Quebrado', streams: '100.000.000', capaMusica: '' }, { titulo: 'Neon Catedral', streams: '80.000.000', capaMusica: '' }], sobre: 'Cantora e compositora do Império.' }];
    if (a === 'getBannerN1s') return { hot100: { tit: 'Vidro Quebrado', art: 'Nova Valente', capa: '', st: '↑' } };
    return {};
  };
}
