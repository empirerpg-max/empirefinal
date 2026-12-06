// Conferência no navegador: clicar numa notificação de comentário abre o
// tópico e mostra o comentário — inclusive quando o tópico NÃO está na lista
// da aba (faixa de álbum pendente) e quando o tópico não existe mais.
// Caso real: 2026-12-02, Rayna / "Dancing With A Stranger".
//
// Uso:
//   1. bun run build
//   2. bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//   3. node scripts/navegador/forum-link-notificacao.mjs   (opcional: BASE=..., FOTOS=pasta, VERSAO=anterior|beta)
//
// Roda nas DUAS versões (a anterior pelo caminho de sempre; o Beta com o estado de "todos veem o Beta" simulado):
// o link da notificação tem de abrir o mesmo tópico, com os mesmos comentários, nas duas.
//
// /api/* é interceptado; nada sai para a internet.

import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { join } from 'node:path';

async function carregarPlaywright() {
  try { return await import('playwright'); }
  catch { const g = execSync('npm root -g').toString().trim(); return createRequire(join(g, 'noop.js'))('playwright'); }
}
const { chromium } = await carregarPlaywright();
const BASE = process.env.BASE || 'http://localhost:8799';
const FOTOS = process.env.FOTOS || '';
const results = [];
let versaoAtual = 'anterior';
const rec = (name, ok, ev) => { name = `[${versaoAtual}] ${name}`; results.push({ name, ok }); console.log(ok ? 'PASS' : 'FAIL', name, ev === undefined ? '' : JSON.stringify(ev)); };
const b = await chromium.launch();

const SINGLE = 'musica_1795815078721_fssple';
const FAIXA = 'musica_1791314625824_3gs4jg'; // pendente: fora da lista de Músicas
const ANTIGO = 'musica_1791970407174_wsify2'; // tópico que não existe mais

const lista = [
  { id: 'musicas_' + SINGLE, telegramTopicId: SINGLE, title: 'Dancing with a Stranger', artist: 'Rayna' },
  { id: 'musicas_outra', telegramTopicId: 'outra', title: 'Outra', artist: 'Fulano' },
];
const topicos = {
  [SINGLE]: { media: { ...lista[0], topicId: SINGLE }, comments: [{ id: 'd1_comment_1', jogador: 'Junior', comentario: 'Comentário no single', replyTo: '' }] },
  [FAIXA]: {
    media: { id: 'musicas_' + FAIXA, telegramTopicId: FAIXA, topicId: FAIXA, title: 'Dancing With A Stranger', artist: 'Rayna', album: 'Rayna - In Honor of Music and Life Itself' },
    comments: [
      { id: 'd1_comment_7', jogador: 'Adriano', comentario: 'ESMAGA COM ESSE HIT, RAYNA!', replyTo: '' },
      { id: 'd1_comment_8', jogador: 'Rayna', comentario: 'Obrigada!', replyTo: 'd1_comment_7' },
    ],
  },
};

async function novaPagina(versao) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('empire_login_user', JSON.stringify({ id: 'jogador-teste', usuario: 'Rayna', tipoPerfil: 'Jogador' }));
      localStorage.setItem('empire_session_token', JSON.stringify('x'));
    } catch {}
  });
  const p = await ctx.newPage();
  p.pedidos = [];
  await p.route('**/*', (r) => {
    const req = r.request(); const u = new URL(req.url());
    if (u.hostname !== 'localhost') return r.abort();
    const json = (o, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    if (u.pathname.startsWith('/api/')) p.pedidos.push(u.pathname + u.search);
    if (versao === 'beta' && u.pathname === '/api/beta/estado') return json({ ok: true, modo: 'todos', podeVer: true, podeVoltar: true, versao: 'beta', boasVindasVistas: true });
    if (u.pathname === '/api/empire-play/musicas') return json({ success: true, data: lista });
    const m = u.pathname.match(/^\/api\/empire-play\/forum\/musicas\/(.+)$/);
    if (m) {
      const id = decodeURIComponent(m[1]);
      return topicos[id] ? json({ success: true, data: topicos[id] }) : json({ success: false, error: 'Tópico não encontrado.' }, 404);
    }
    if (u.pathname === '/api/forum/comments') {
      const id = u.searchParams.get('idTopico');
      return json({ success: true, data: id === ANTIGO ? [{ id: 'musica_9', jogador: 'Daniel', comentario: 'Comentário no tópico antigo', replyTo: '' }] : [] });
    }
    if (u.pathname.startsWith('/api/')) return json({});
    return r.continue();
  });
  p.on('pageerror', (e) => console.log('PAGEERR', e.message));
  return p;
}

async function abrir(id) {
  const p = await novaPagina(versaoAtual);
  await p.goto(`${BASE}/empire-play/forum?tab=musicas&id=${encodeURIComponent(id)}`, { waitUntil: 'domcontentloaded' });
  return p;
}
const temTexto = (p, t) => p.getByText(t, { exact: false }).locator('visible=true').first().waitFor({ state: 'visible', timeout: 15000 }).then(() => true, () => false);

for (const v of (process.env.VERSAO ? [process.env.VERSAO] : ['anterior', 'beta'])) {
versaoAtual = v;
// 1. Tópico na lista (single).
{
  const p = await abrir(SINGLE);
  rec('single: comentário aparece', await temTexto(p, 'Comentário no single'));
  if (FOTOS) await p.screenshot({ path: join(FOTOS, 'forum-link-single.png') });
  await p.context().close();
}

// 2. Faixa pendente (fora da lista) — antes não abria nada.
{
  const p = await abrir(FAIXA);
  rec('faixa pendente: comentário aparece', await temTexto(p, 'ESMAGA COM ESSE HIT'));
  rec('faixa pendente: dados da mídia chegam (título real)', await temTexto(p, 'Dancing With A Stranger'));
  rec('faixa pendente: sem "Carregando tópico…" preso', !(await p.getByText('Carregando tópico…').first().isVisible().catch(() => false)));
  const buscas = p.pedidos.filter((x) => x.startsWith('/api/empire-play/forum/musicas/'));
  rec('faixa pendente: busca o tópico 1 vez só', buscas.length === 1, buscas);
  rec('faixa pendente: URL mantém o id', new URL(p.url()).searchParams.get('id') === FAIXA, p.url());
  if (FOTOS) await p.screenshot({ path: join(FOTOS, 'forum-link-faixa-pendente.png'), fullPage: true });
  await p.context().close();
}

// 3. Tópico que não existe mais: avisa e ainda mostra os comentários gravados nele.
{
  const p = await abrir(ANTIGO);
  rec('tópico antigo: avisa que não existe', await temTexto(p, 'Tópico não encontrado'));
  rec('tópico antigo: comentário aparece', await temTexto(p, 'Comentário no tópico antigo'));
  if (FOTOS) await p.screenshot({ path: join(FOTOS, 'forum-link-topico-antigo.png'), fullPage: true });
  await p.context().close();
}

}

await b.close();
const falhas = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - falhas}/${results.length} ok`);
process.exit(falhas ? 1 : 0);
