// Conferência no navegador: comentário "Sem avaliação" no tópico do Fórum (as duas versões).
// - a escolha "Com avaliação / Sem avaliação" aparece, com "Com avaliação" marcada por padrão;
// - "Sem avaliação" esconde a pergunta de nota e envia `semAvaliacao: true` no POST;
// - o quadro do comentário não rola para o lado (o brilho de fundo passava da borda e, no Beta,
//   o conteúdo aparecia cortado à esquerda — corrigido com overflow-clip).
//
// Uso: bun run build; bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799;
//      node scripts/navegador/forum-sem-avaliacao.mjs   (opcional: BASE=...)
// /api/* é interceptado; nada sai para a internet.
import { carregarPlaywright } from './comum.mjs';

const { chromium } = await carregarPlaywright();
const BASE = process.env.BASE || 'http://localhost:8799';
const SINGLE = 'musica_1795815078721_fssple';
const lista = [{ id: 'musicas_' + SINGLE, telegramTopicId: SINGLE, title: 'Dancing with a Stranger', artist: 'Rayna' }];
const b = await chromium.launch();
let falhas = 0;
const ok = (c, m) => { console.log(c ? 'OK  ' : 'FALHA', m); if (!c) falhas++; };

for (const versao of ['anterior', 'beta']) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('empire_login_user', JSON.stringify({ id: 'j1', usuario: 'Rayna', tipoPerfil: 'Jogador' }));
    localStorage.setItem('empire_session_token', JSON.stringify('x'));
  });
  const p = await ctx.newPage();
  const posts = [];
  await p.route('**/*', (r) => {
    const req = r.request(); const u = new URL(req.url());
    if (u.hostname !== new URL(BASE).hostname) return r.abort();
    const json = (o) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (versao === 'beta' && u.pathname === '/api/beta/estado') return json({ ok: true, modo: 'todos', podeVer: true, podeVoltar: true, versao: 'beta', boasVindasVistas: true });
    if (u.pathname === '/api/empire-play/musicas') return json({ success: true, data: lista });
    if (u.pathname.startsWith('/api/empire-play/forum/musicas/')) return json({ success: true, data: { media: { ...lista[0], topicId: SINGLE }, comments: [] } });
    if (u.pathname === '/api/forum/comment' && req.method() === 'POST') { posts.push(req.postDataJSON()); return json({ success: true, semAvaliacao: true, notaCalculada: null }); }
    if (u.pathname.startsWith('/api/')) return json({});
    return r.continue();
  });
  await p.goto(`${BASE}/empire-play/forum?tab=musicas&id=${SINGLE}`);
  await p.getByRole('button', { name: /Avaliar & Comentar/ }).first().click({ timeout: 15000 });
  const sem = p.getByRole('radio', { name: 'Sem avaliação' });
  ok(await sem.isVisible(), `${versao}: opção "Sem avaliação" visível`);
  ok((await p.getByRole('radio', { name: 'Com avaliação' }).getAttribute('aria-checked')) === 'true', `${versao}: padrão é "Com avaliação"`);
  ok(await p.getByRole('button', { name: '91 - 100' }).isVisible(), `${versao}: com avaliação mostra as notas`);
  await sem.click();
  ok(!(await p.getByRole('button', { name: '91 - 100' }).isVisible()), `${versao}: sem avaliação esconde as notas`);
  ok(await p.getByText(/Sem avaliação não vale pontos/).isVisible(), `${versao}: avisa que sem avaliação não vale pontos`);
  await p.waitForTimeout(800);
  if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}-${versao}.png` });
  const rolados = await p.evaluate(() => [...document.querySelectorAll('*')].filter((e) => e.scrollLeft > 0).length);
  ok(rolados === 0, `${versao}: nada rolado para o lado (${rolados})`);
  await p.locator('textarea').first().fill('Gostei muito, sem nota.');
  await p.locator('button[type=submit]').first().click();
  await p.waitForTimeout(1500);
  ok(posts.length === 1 && posts[0].semAvaliacao === true, `${versao}: POST com semAvaliacao true`);
  await ctx.close();
}
await b.close();
console.log(falhas ? `${falhas} falha(s)` : 'TUDO OK');
process.exit(falhas ? 1 : 0);
