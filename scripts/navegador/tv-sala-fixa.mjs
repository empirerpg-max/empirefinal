// Sala fixa da Empire TV (fase 1d, Task 4) na VERSÃO ANTERIOR (jogador, chave do Beta desligada).
//
// Grade simulada (/api/tv/programas com `sala`), chat do Supabase simulado (REST + websocket do
// Realtime falso, como em tv-estresse.mjs) e /api/* pelo comum.mjs. Confere:
//   1. Entrar pela grade (cartão de OUTRO programa) → endereço `?sala=ao-vivo`, sala do programa atual.
//   2. Recarregar → continua na sala.
//   3. 1 voltar → menu.
//   4. Abrir `/tv?sala=row_12` → sala fixa (`?sala=ao-vivo`, sem entrada nova); 1 voltar sai.
//   5. Grade simulada de A para B com a sala aberta (relógio simulado) → o título vira B, as mensagens
//      continuam na tela (chat não remonta, sem nova busca do histórico), e o próximo POST de presença
//      depois da troca (fora o envio do que ficou de A) leva `programa_id` de B.
//   6. Com `aoVivo: false` → "Próximo: …" no lugar do vídeo e nenhum POST de presença em 2 min
//      simulados (e nem com o envio de saída `pagehide`).
// O chat usa a chave fixa: histórico e filtro do Realtime com `programa_id=eq.sala-empire-tv`.
//
// Uso: bun run build && bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//      node scripts/navegador/tv-sala-fixa.mjs   (opcional BASE=..., FOTOS=<pasta> para capturas)

import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { carregarPlaywright, loginFalso, coletarErros, instalarRotas, estadoBeta, DADOS_PADRAO, BASE_PADRAO } from './comum.mjs';

const BASE = BASE_PADRAO;
const FOTOS = process.env.FOTOS || '';
if (FOTOS) mkdirSync(FOTOS, { recursive: true });
const CHAVE = 'sala-empire-tv';
const INICIO = '2026-12-03T23:30:00Z'; // 20:30 em Brasília

const linha = (id, titulo, horario, ao_vivo) => ({ id, titulo, categoria: 'Especial', ao_vivo, finalizado: false, espectadores: ao_vivo ? 321 : 0, data: '03/12/2026', horario, stream_url: '' });
const GRADE = [linha('row_10', 'Programa A', '20:00', true), linha('row_12', 'Programa B', '21:20', false), linha('row_13', 'Programa C', '22:30', false)];
const SALAS = {
  A: { programaId: 'row_10', grupoChave: '03/12/2026|Programa A', aoVivo: true, proximo: { programaId: 'row_12', titulo: 'Programa B', data: '03/12/2026', horario: '21:20' } },
  B: { programaId: 'row_12', grupoChave: '03/12/2026|Programa B', aoVivo: true, proximo: { programaId: 'row_13', titulo: 'Programa C', data: '03/12/2026', horario: '22:30' } },
  nada: { programaId: 'row_12', grupoChave: '03/12/2026|Programa B', aoVivo: false, proximo: { programaId: 'row_12', titulo: 'Programa B', data: '03/12/2026', horario: '21:20' } },
};
const COLUNAS = [['id', 'uuid'], ['programa_id', 'text'], ['user_name', 'text'], ['user_id', 'text'], ['user_photo', 'text'], ['text', 'text'], ['reply_to', 'jsonb'], ['created_at', 'timestamptz']].map(([name, type]) => ({ name, type }));
const msg = (n, ts) => ({ id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, programa_id: CHAVE, user_name: `Fã ${n}`, user_id: `u${n}`, user_photo: null, text: `mensagem de teste ${n}`, reply_to: null, created_at: new Date(ts).toISOString() });

const resultados = [];
function rec(nome, ok, extra) {
  resultados.push({ nome, ok: !!ok, extra });
  console.log(`${ok ? 'OK  ' : 'FALHA'} ${nome}${ok ? '' : '  ' + JSON.stringify(extra)}`);
}

/** Página nova: login falso de jogador, /api/* simulado, Supabase simulado. `relogio` instala o relógio falso. */
async function abrir(browser, { largura = 390, altura = 844, relogio = false, sala = 'A' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, serviceWorkers: 'block' });
  await loginFalso(ctx, { perfil: 'jogador' });
  const page = await ctx.newPage();
  if (relogio) await page.clock.install({ time: INICIO });
  page.estado = estadoBeta({ modo: 'desligado', versao: 'anterior' });
  const erros = [];
  coletarErros(page, BASE, erros);
  const s = { sala, gradePedidos: 0, presenca: [], historico: [], realtime: [], canais: new Map() };
  await instalarRotas(page, BASE, {
    ...DADOS_PADRAO,
    '/api/tv/programas': () => { s.gradePedidos++; return { success: true, kick: {}, data: GRADE, sala: SALAS[s.sala] }; },
    '/api/tv/presenca': (req) => {
      if (req.method() === 'POST') { s.presenca.push({ corpo: req.postDataJSON() }); return { ok: true }; }
      return { success: true, data: [] };
    },
  });
  // Supabase REST (por cima do comum.mjs: rotas registradas depois rodam antes).
  const agora = Date.parse(INICIO);
  const historico = [1, 2, 3].map((n) => msg(n, agora - (4 - n) * 60_000));
  await page.route('**/rest/v1/**', (r) => {
    const u = new URL(r.request().url());
    if (r.request().method() !== 'GET') return r.fulfill({ status: 201, contentType: 'application/json', body: '{}' });
    if (u.pathname !== '/rest/v1/tv_chat_messages') return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    s.historico.push(u.searchParams.get('programa_id'));
    const lista = u.searchParams.get('programa_id') === `eq.${CHAVE}` && !u.searchParams.get('created_at') ? historico.slice().reverse() : [];
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': `0-${Math.max(0, lista.length - 1)}/*` }, body: JSON.stringify(lista) });
  });
  // Realtime falso (vsn 2.0.0: [join_ref, ref, topic, event, payload]).
  let proxId = 1000;
  await page.routeWebSocket(/\/realtime\/v1\/websocket/, (ws) => {
    ws.onMessage((raw) => {
      let m; try { m = JSON.parse(String(raw)); } catch { return; }
      const [joinRef, ref, topic, event, payload] = m;
      const responder = (resp) => ws.send(JSON.stringify([joinRef, ref, topic, 'phx_reply', { status: 'ok', response: resp }]));
      if (event === 'heartbeat') return responder({});
      if (event === 'phx_join') {
        const pcs = (payload?.config?.postgres_changes || []).map((f) => ({ ...f, id: proxId++ }));
        for (const f of pcs) s.realtime.push(f.filter);
        s.joins = [...(s.joins || []), { topic, tabelas: pcs.map((f) => `${f.table}:${f.filter || ''}`) }];
        s.canais.set(topic, { ws, ids: pcs });
        return responder({ postgres_changes: pcs });
      }
      if (event === 'phx_leave') { s.canais.delete(topic); return responder({}); }
    });
  });
  s.empurrar = (rec) => {
    for (const [topic, c] of s.canais) for (const b of c.ids) {
      if (b.table !== 'tv_chat_messages' || b.filter !== `programa_id=eq.${rec.programa_id}`) continue;
      try { c.ws.send(JSON.stringify([null, null, topic, 'postgres_changes', { ids: [b.id], data: { schema: 'public', table: 'tv_chat_messages', commit_timestamp: rec.created_at, type: 'INSERT', columns: COLUNAS, record: rec, old_record: {}, errors: null } }])); } catch {}
    }
  };
  return { page, ctx, erros, s };
}

const loc = (p) => p.evaluate(() => decodeURIComponent(location.pathname + location.search));
const naSala = (p) => p.locator('button[aria-label="Minimizar (continua tocando)"]').isVisible().catch(() => false);
const noMenu = (p) => p.getByRole('button', { name: /Assistir agora/ }).first().isVisible().catch(() => false);
const tituloSala = (p) => p.locator('div.border-b button[title]').first().getAttribute('title').catch(() => null);
const mensagensNaTela = (p) => p.locator('[id^="tvmsg-"]').count();
const foto = async (p, nome) => { if (FOTOS) await p.screenshot({ path: join(FOTOS, `${nome}.png`) }); };
const URL_SALA = /^\/tv\?sala="?ao-vivo"?$/;

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

// ---- 1 a 3: entrar pela grade, recarregar, voltar.
{
  const { page, ctx, erros, s } = await abrir(browser);
  await page.goto(BASE + '/tv');
  await page.getByRole('button', { name: /Assistir agora/ }).first().waitFor({ timeout: 30000 });
  // Cartão de OUTRO programa (Programa C, "Em breve"): abre a mesma sala fixa (programa atual A).
  const cartao = page.locator('button', { hasText: 'Programa C' }).first();
  await cartao.scrollIntoViewIfNeeded().catch(() => {});
  await cartao.click({ timeout: 10000 });
  await page.waitForTimeout(1200);
  rec('1. entrar pela grade → ?sala=ao-vivo', URL_SALA.test(await loc(page)) && (await naSala(page)), await loc(page));
  rec('1. cartão de outro programa abre a sala do programa atual (A)', (await tituloSala(page)) === 'Programa A', await tituloSala(page));
  await page.waitForFunction(() => document.querySelectorAll('[id^="tvmsg-"]').length >= 3, null, { timeout: 15000 }).catch(() => {});
  rec('chat: histórico pela chave fixa', s.historico.length > 0 && s.historico.every((x) => x === `eq.${CHAVE}`), s.historico);
  rec('chat: realtime filtra pela chave fixa', s.realtime.includes(`programa_id=eq.${CHAVE}`) && s.realtime.every((f) => !f || f === `programa_id=eq.${CHAVE}`), s.realtime);
  rec('chat: mensagens do histórico na tela', (await mensagensNaTela(page)) === 3, await mensagensNaTela(page));
  await foto(page, '1-sala');
  await page.reload();
  await page.waitForTimeout(500);
  await page.locator('button[aria-label="Minimizar (continua tocando)"]').waitFor({ timeout: 30000 }).catch(() => {});
  rec('2. recarregar → continua na sala', URL_SALA.test(await loc(page)) && (await naSala(page)), await loc(page));
  await page.goBack();
  await page.waitForTimeout(1200);
  rec('3. 1 voltar → menu', (await loc(page)) === '/tv' && (await noMenu(page)) && !(await naSala(page)), await loc(page));
  rec('1-3 sem erro no console', erros.length === 0, erros);
  await ctx.close();
}

// ---- 4: link antigo /tv?sala=row_12.
{
  const { page, ctx, erros } = await abrir(browser);
  await page.goto(BASE + '/tv');
  await page.getByRole('button', { name: /Assistir agora/ }).first().waitFor({ timeout: 30000 });
  const tamanho0 = await page.evaluate(() => history.length);
  await page.goto(BASE + '/tv?sala=row_12');
  await page.locator('button[aria-label="Minimizar (continua tocando)"]').waitFor({ timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(800);
  const tamanho1 = await page.evaluate(() => history.length);
  rec('4. /tv?sala=row_12 → sala fixa em ?sala=ao-vivo', URL_SALA.test(await loc(page)) && (await naSala(page)) && (await tituloSala(page)) === 'Programa A', { url: await loc(page), titulo: await tituloSala(page) });
  rec('4. sem entrada nova no histórico', tamanho1 === tamanho0 + 1, { tamanho0, tamanho1 });
  await page.goBack();
  await page.waitForTimeout(1500);
  rec('4. 1 voltar sai da sala', (await loc(page)) === '/tv' && (await noMenu(page)) && !(await naSala(page)), await loc(page));
  // Botão de voltar da própria sala (entrada substituída: fecha no lugar).
  await page.goto(BASE + '/tv?sala=7');
  await page.locator('button[aria-label="Minimizar (continua tocando)"]').waitFor({ timeout: 30000 }).catch(() => {});
  await page.locator('button[aria-label="Voltar"]').first().click();
  await page.waitForTimeout(1000);
  rec('4. seta da sala (link antigo ?sala=7) sai para o menu', (await loc(page)) === '/tv' && (await noMenu(page)), await loc(page));
  rec('4 sem erro no console', erros.length === 0, erros);
  await ctx.close();
}

// ---- 5: grade de A para B com a sala aberta.
{
  const { page, ctx, erros, s } = await abrir(browser, { relogio: true, sala: 'A' });
  await page.goto(BASE + '/tv?sala=ao-vivo');
  await page.locator('button[aria-label="Minimizar (continua tocando)"]').waitFor({ timeout: 30000 });
  await page.waitForFunction(() => document.querySelectorAll('[id^="tvmsg-"]').length >= 3, null, { timeout: 15000 }).catch(() => {});
  // Uma mensagem nova ao vivo (chega pela chave fixa).
  s.empurrar(msg(4, Date.parse(INICIO) + 1000));
  await page.waitForTimeout(500);
  // Canais = tópicos distintos assinados (o realtime-js pode refazer o join do MESMO canal sozinho).
  const topicos = () => new Set((s.joins || []).map((j) => j.topic)).size;
  const antes = { titulo: await tituloSala(page), msgs: await mensagensNaTela(page), historico: s.historico.length, canais: topicos() };
  rec('5. antes: sala em A com 4 mensagens', antes.titulo === 'Programa A' && antes.msgs === 4, antes);
  // 2 min em A (marca minutos de A), depois a grade troca para B (o próximo pedido de 60 s pega).
  await page.clock.runFor(120_000);
  s.sala = 'B';
  const nPresAntes = s.presenca.length;
  await page.clock.runFor(61_000);
  // Tempo real para o envio de A (feito na troca) ser confirmado antes de o relógio falso andar mais.
  await page.waitForTimeout(1500);
  const depois = { titulo: await tituloSala(page), msgs: await mensagensNaTela(page), historico: s.historico.length, canais: topicos(), url: await loc(page) };
  rec('5. título vira B', depois.titulo === 'Programa B', depois);
  rec('5. mensagens continuam na tela (chat não remontou nem buscou de novo)', depois.msgs === 4 && depois.historico === antes.historico && depois.canais === antes.canais, { antes, depois, joins: s.joins });
  rec('5. endereço continua ?sala=ao-vivo', URL_SALA.test(depois.url), depois.url);
  await foto(page, '5-sala-B');
  // Mais 5 min: o envio periódico.
  await page.clock.runFor(5 * 60_000 + 1000);
  await page.waitForTimeout(800);
  const posts = s.presenca.slice(nPresAntes).map((x) => ({ programa_id: x.corpo.programa_id, minutos: x.corpo.idades_ms.length }));
  const flushA = posts.filter((x) => x.programa_id === 'row_10');
  const proxB = posts.find((x) => x.programa_id !== 'row_10');
  rec('5. depois da troca: só o envio do que ficou de A (na troca) e o próximo POST leva B', proxB?.programa_id === 'row_12' && flushA.length <= 1 && (!flushA.length || posts.indexOf(flushA[0]) === 0), posts);
  rec('5 sem erro no console', erros.length === 0, erros);
  await ctx.close();
}

// ---- 6: nada no ar.
{
  const { page, ctx, erros, s } = await abrir(browser, { relogio: true, sala: 'nada' });
  await page.goto(BASE + '/tv?sala=ao-vivo');
  await page.locator('button[aria-label="Minimizar (continua tocando)"]').waitFor({ timeout: 30000 });
  await page.waitForTimeout(800);
  const texto = await page.getByText(/^Próximo: /).first().textContent().catch(() => null);
  rec('6. "Próximo: Programa B · 03/12 21:20" no lugar do vídeo', texto === 'Próximo: Programa B · 03/12 21:20', texto);
  rec('6. título no topo = o próximo', (await tituloSala(page)) === 'Programa B', await tituloSala(page));
  rec('6. sem selo AO VIVO', !(await page.getByText('AO VIVO', { exact: true }).isVisible().catch(() => false)));
  await page.clock.runFor(120_000);
  await page.waitForTimeout(500);
  const em2min = s.presenca.length;
  await page.evaluate(() => dispatchEvent(new Event('pagehide')));
  await page.waitForTimeout(800);
  rec('6. nenhum POST de presença em 2 min simulados (nem no pagehide)', em2min === 0 && s.presenca.length === 0, s.presenca);
  await foto(page, '6-proximo');
  // Volta ao ar: a presença começa (controle de que o roteiro enxerga os POSTs).
  s.sala = 'B';
  await page.clock.runFor(61_000);
  await page.clock.runFor(60_000);
  await page.evaluate(() => dispatchEvent(new Event('pagehide')));
  await page.waitForTimeout(800);
  rec('6. controle: com o programa no ar o POST de presença sai (B)', s.presenca.some((x) => x.corpo.programa_id === 'row_12'), s.presenca.map((x) => x.corpo.programa_id));
  rec('6 sem erro no console', erros.length === 0, erros);
  await ctx.close();
}

await browser.close();
const falhas = resultados.filter((r) => !r.ok);
console.log(falhas.length ? `\n${falhas.length} falha(s) em ${resultados.length} conferências` : `\n${resultados.length} conferências OK`);
process.exit(falhas.length ? 1 : 0);
