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
import { join } from 'node:path';

export const BASE_PADRAO = process.env.BASE || 'http://localhost:8799';
export const AGORA_PADRAO = '2026-12-01T15:00:00Z';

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
 * /api/beta/escolha o muda (troca de versão de verdade, sem recarregar).
 */
export async function instalarRotas(page, base, dados) {
  const host = new URL(base).hostname;
  await page.route('**/*', (r) => {
    const req = r.request(); const u = new URL(req.url());
    if (u.hostname !== host) return r.abort();
    const json = (o) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    const pth = u.pathname;
    if (pth === '/teste-audio.wav') return r.fulfill({ status: 200, contentType: 'audio/wav', body: WAV });
    if (pth === '/api/beta/estado') return json({ ok: true, ...page.estado });
    if (pth === '/api/beta/escolha') { const v = req.postDataJSON().versao; page.estado = { ...page.estado, versao: v }; return json({ ok: true, versao: v }); }
    if (Object.hasOwn(dados, pth)) { const d = dados[pth]; return json(typeof d === 'function' ? d(req) : d); }
    if (pth.startsWith('/api/')) return json({});
    return r.continue();
  });
}

/**
 * Página nova pronta: login falso, /api/* simulado, relógio fixo e erros juntados.
 * `base` (opcional) escolhe o servidor; padrão `BASE` do ambiente ou localhost:8799.
 * @param {import('playwright').Browser} browser
 * @param {{ largura: number, altura?: number, perfil: 'jogador'|'admin',
 *   beta: { modo: 'desligado'|'convidados'|'todos'|'obrigatorio', versao: 'anterior'|'beta', boasVindasVistas?: boolean },
 *   dados?: Partial<DadosSimulados>, agora?: string, base?: string, dsf?: number,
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
  await page.clock.setFixedTime(o.agora ?? AGORA_PADRAO);
  page.estado = estadoBeta(o.beta);
  const erros = [];
  page.erros = erros;
  coletarErros(page, base, erros);
  await instalarRotas(page, base, { ...DADOS_PADRAO, ...(o.dados ?? {}) });
  return { page, ctx, erros };
}

/**
 * Tira o que muda a cada build/render: hash dos arquivos (`/assets/x-<hash>.js` → `/assets/x.js`),
 * o build id (`sw.js?v=...` e o valor passado) e os ids gerados do React (`:r3:`).
 */
export function normalizarHtml(html, { buildId } = {}) {
  let s = html.replace(/(\/assets\/[^"'\s?]*?)-[\w-]{6,8}(\.\w+)/g, '$1$2');
  if (buildId) s = s.split(buildId).join('BUILD_ID');
  return s
    .replace(/sw\.js\?v=[\w.-]+/g, 'sw.js?v=BUILD_ID')
    .replace(/:r[0-9a-z]+:/g, ':r:')
    .replace(/«r[0-9a-z]+»/g, '«r»')
    .replace(/_r_[0-9a-z]+_/g, '_r_');
}
