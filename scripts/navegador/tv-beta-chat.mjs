// Chat compacto da sala da TV no BETA (fase 1d, Task 10) — roteiro do brief (Step 3).
//
// Supabase simulado: REST de `tv_chat_messages` (histórico pelas mais recentes, anteriores por
// `created_at=lt.` + `offset`/`limit` do `range`, insert com atraso) e Realtime falso (vsn 2.0.0)
// para empurrar mensagens novas. /api/* pelo comum.mjs (grade com a sala fixa e uma enquete aberta).
//   A. abre a sala: separador de horário, papéis (equipe com selo, fã com a cor normal do texto, sistema
//      em pílula), pílula do Red Carpet, aviso de enquete e a faixa da enquete aberta.
//   B. perto do topo (scrollTop 60) carrega 50 anteriores (`range`) sem a leitura pular.
//   C. longe do fim, 3 mensagens chegando → "↓ 3 novas"; tocar leva ao fim.
//   D. arrastar a linha para a esquerda (> 56 px) abre "Respondendo a…" com a citação; enviar
//      mostra a mensagem com meia opacidade até o servidor confirmar, com a citação acima.
//   E. 6 mensagens chegando no fim: as linhas que já estavam não são recriadas (memo + chave).
// Jogador comum na versão beta (chave "todos").
//
// Uso: bun run build && bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//      node scripts/navegador/tv-beta-chat.mjs   (opcional BASE=..., FOTOS=<pasta>)

import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { carregarPlaywright, loginFalso, coletarErros, instalarRotas, estadoBeta, DADOS_PADRAO, BASE_PADRAO } from './comum.mjs';

const BASE = BASE_PADRAO;
const FOTOS = process.env.FOTOS || '';
if (FOTOS) mkdirSync(FOTOS, { recursive: true });

const GRADE = [{ id: 'row_10', titulo: 'Red Carpet do VMA', categoria: 'Premiações', ao_vivo: true, finalizado: false, espectadores: 1214, data: '03/12/2026', horario: '20:00', stream_url: '', tipo_evento: 'EVENTOS OFICIAIS, PREMIAÇÕES, SUPERBOWL' }];
const SALA = { programaId: 'row_10', grupoChave: '03/12/2026|Red Carpet do VMA', aoVivo: true, proximo: null };
const ENQUETE = { id: 'e1', pergunta: 'Melhor look da noite?', tipo: 'unica', opcoes: ['Nova Valente', 'Íris Sol'], secreto: true, soFim: false, aberta: true, encerraEm: null, criadaEm: Date.now(), encerradaEm: null, contagem: [3, 2], pct: [60, 40], total: 5, vencedores: [0], meuVoto: null };

// ---- chat simulado
const NOMES = ['Oruã', 'Bia Kalli', 'Lumi Ray', 'Dante Cruz', 'Íris Sol', 'Kai Monroe'];
let seq = 0;
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
function mensagem(ts, extra = {}) {
  const n = seq++;
  return { id: uid(n), programa_id: 'sala-empire-tv', user_name: NOMES[n % NOMES.length], user_id: `u${n % NOMES.length}`, user_photo: null, text: `mensagem número ${n}`, reply_to: null, created_at: new Date(ts).toISOString(), ...extra };
}
const agora0 = Date.now();
const TOTAL_HIST = 210; // 150 na abertura + 50 ao rolar ao topo + 10 que sobram
const todas = [];
for (let i = 0; i < TOTAL_HIST; i++) todas.push(mensagem(agora0 - (TOTAL_HIST - i) * 20_000));
// Últimas: papéis e avisos (as mais recentes aparecem na abertura).
todas.push(mensagem(agora0 - 9000, { user_name: 'Admin Histórico', user_id: '810141686', text: 'Já já abrimos a enquete da noite 👀' }));
todas.push(mensagem(agora0 - 8000, { user_name: 'Empire TV', user_id: 'empire-tv', text: 'Bem-vindos à sala!' }));
todas.push(mensagem(agora0 - 7000, { user_name: 'Íris Sol', user_id: null, text: 'RC_ARRIVAL::post9::Íris Sol::Red Carpet do VMA' }));
todas.push(mensagem(agora0 - 6000, { user_name: 'Empire TV', user_id: 'empire-tv', text: 'ENQ::e1' }));
todas.push(mensagem(agora0 - 5000, { text: 'esse vestido *surreal* _demais_', reply_to: { id: uid(TOTAL_HIST - 1), user: 'Lumi Ray', text: 'alguém viu?' } }));
const COLUNAS = [['id', 'uuid'], ['programa_id', 'text'], ['user_name', 'text'], ['user_id', 'text'], ['user_photo', 'text'], ['text', 'text'], ['reply_to', 'jsonb'], ['created_at', 'timestamptz']].map(([name, type]) => ({ name, type }));

const resultados = [];
function rec(nome, ok, extra) {
  resultados.push({ nome, ok: !!ok, extra });
  console.log(`${ok ? 'OK  ' : 'FALHA'} ${nome}${ok ? '' : '  ' + JSON.stringify(extra)}`);
}

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', hasTouch: true });
await loginFalso(ctx, { perfil: 'jogador' });
const page = await ctx.newPage();
page.estado = estadoBeta({ modo: 'todos', versao: 'beta' });
const erros = [];
coletarErros(page, BASE, erros);
await instalarRotas(page, BASE, {
  ...DADOS_PADRAO,
  '/api/tv/programas': () => ({ success: true, kick: {}, data: GRADE, sala: SALA }),
  '/api/tv/presenca': (req) => (req.method() === 'POST' ? { ok: true } : { success: true, data: [] }),
  '/api/tv/enquetes': () => ({ ok: true, enquetes: [ENQUETE] }),
});
const pedidos = { antigas: [], inserts: [] };
await page.route('**/rest/v1/**', async (r) => {
  const req = r.request();
  const u = new URL(req.url());
  if (u.pathname !== '/rest/v1/tv_chat_messages') return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  if (req.method() === 'POST') {
    const corpo = req.postDataJSON();
    pedidos.inserts.push(corpo);
    const m = mensagem(Date.now(), { ...corpo });
    todas.push(m);
    await new Promise((res) => setTimeout(res, 1500)); // confirmação atrasada: dá para ver a meia opacidade
    return r.fulfill({ status: 201, contentType: 'application/vnd.pgrst.object+json', body: JSON.stringify({ id: m.id, created_at: m.created_at }) });
  }
  const lt = u.searchParams.get('created_at');
  const lim = Number(u.searchParams.get('limit') || 150);
  const off = Number(u.searchParams.get('offset') || 0);
  let lista = todas.slice().sort((a, b) => b.created_at.localeCompare(a.created_at));
  if (lt?.startsWith('lt.')) {
    pedidos.antigas.push({ lt: lt.slice(3), offset: off, limit: lim });
    lista = lista.filter((m) => m.created_at < new Date(lt.slice(3)).toISOString());
  }
  lista = lista.slice(off, off + lim);
  return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': `0-${Math.max(0, lista.length - 1)}/*` }, body: JSON.stringify(lista) });
});
const canais = new Map();
await page.routeWebSocket(/\/realtime\/v1\/websocket/, (ws) => {
  ws.onMessage((raw) => {
    let m; try { m = JSON.parse(String(raw)); } catch { return; }
    const [joinRef, ref, topic, event, payload] = m;
    const resp = (r) => ws.send(JSON.stringify([joinRef, ref, topic, 'phx_reply', { status: 'ok', response: r }]));
    if (event === 'phx_join') {
      const pcs = (payload?.config?.postgres_changes || []).map((f, i) => ({ ...f, id: 100 + i + canais.size * 10 }));
      canais.set(topic, { ws, ids: pcs });
      return resp({ postgres_changes: pcs });
    }
    if (event === 'phx_leave') { canais.delete(topic); return resp({}); }
    resp({});
  });
});
const empurrar = (r) => {
  todas.push(r);
  for (const [topic, c] of canais) for (const b of c.ids) {
    if (b.table !== 'tv_chat_messages') continue;
    try { c.ws.send(JSON.stringify([null, null, topic, 'postgres_changes', { ids: [b.id], data: { schema: 'public', table: 'tv_chat_messages', commit_timestamp: r.created_at, type: 'INSERT', columns: COLUNAS, record: r, old_record: {}, errors: null } }])); } catch {}
  }
};
const foto = async (nome) => { if (FOTOS) await page.screenshot({ path: join(FOTOS, `${nome}.png`) }); };
const chat = page.locator('[data-chat-beta]');
const linhas = () => page.locator('[data-chat-beta] [id^="tvmsg-"]').count();
const distFim = () => chat.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight);

await page.goto(BASE + '/tv');
await page.getByRole('button', { name: /Assistir agora/ }).first().waitFor({ timeout: 30000 });
await page.getByRole('button', { name: /Assistir agora/ }).first().click();
await page.locator('[data-chat-beta] [id^="tvmsg-"]').first().waitFor({ timeout: 15000 });
await page.waitForTimeout(1500);

// ---- A
rec('A. chat compacto do Beta na sala', (await page.locator('[data-sala-beta] [data-chat-beta]').count()) === 1, null);
rec('A. abriu no fim da lista', (await distFim()) < 4, await distFim());
const nLinhas = await linhas();
rec('A. 150 mensagens na abertura (separador e avisos fora da conta)', nLinhas >= 145 && nLinhas <= 150, nLinhas);
const seps = await page.locator('[data-chat-beta] [data-separador-chat]').allTextContents();
rec('A. separador de horário ("Hoje · HH:MM")', seps.length >= 1 && seps.every((s) => /^(Hoje|Ontem|\d\d\/\d\d) · \d\d:\d\d$/.test(s)), seps.slice(0, 4));
// 20 s entre mensagens: sem intervalo ≥ 15 min, só o separador do começo.
rec('A. sem separador entre mensagens com menos de 15 min', seps.length === 1, seps.length);
const eq = page.locator('[data-chat-beta] [data-papel="equipe"]').last();
rec('A. admin = equipe: nome âmbar + selo "equipe"', (await eq.locator('b.text-admin-selo').count()) === 1 && (await eq.locator('i', { hasText: 'equipe' }).count()) === 1, await eq.innerText().catch(() => ''));
const fa = page.locator('[data-chat-beta] [data-papel="fa"]').last();
rec('A. fã com a cor normal do texto (não âmbar)', /\btext-foreground\b/.test((await fa.locator('b').first().getAttribute('class')) || '') && !/amber|admin-selo/.test((await fa.locator('b').first().getAttribute('class')) || ''), await fa.locator('b').first().getAttribute('class'));
rec('A. equipe = só o admin compartilhado (nenhum outro com selo)', (await page.locator('[data-chat-beta] [data-papel="equipe"]').count()) === 1, await page.locator('[data-chat-beta] [data-papel="equipe"]').count());
const pin = page.locator('[data-sala-beta] [data-enquete-faixa="e1"] button[aria-expanded]');
const pinTxt = (await pin.innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
rec('A. faixa da enquete como no protótipo: "📊 Enquete aberta" + pergunta + "Votar"', /^📊 Enquete aberta Melhor look da noite\? Votar$/.test(pinTxt), pinTxt);
await pin.click();
await page.waitForTimeout(500);
rec('A. faixa expande (aria-expanded, "Recolher")', (await pin.getAttribute('aria-expanded')) === 'true' && (await pin.innerText()).includes('Recolher'), null);
await pin.click();
await page.waitForTimeout(400);
const caixaCit = await fa.locator('button[data-arrastavel]').evaluate((b) => { const r = b.getBoundingClientRect(); const a = getComputedStyle(b, '::before'); return { alto: parseFloat(a.height), topo: parseFloat(a.top), linhaTopo: b.closest('[id^="tvmsg-"]').getBoundingClientRect().top, citTopo: r.top }; });
rec('A. citação com área de toque de 44 px que não sobe na linha de cima', caixaCit.alto >= 44 && caixaCit.citTopo + caixaCit.topo >= caixaCit.linhaTopo - 0.5, caixaCit);
// A área de 44 px não cobre o nome nem a 1ª linha do texto (mesma linha do nome).
const pontos = await fa.evaluate((linha) => {
  const cit = linha.querySelector('button[data-citacao]');
  const nome = linha.querySelector('b');
  const rn = nome.getBoundingClientRect();
  const y = rn.top + rn.height / 2;
  const acerta = (x) => { const el = document.elementFromPoint(x, y); return !!el && (el === cit || cit.contains(el)); };
  const rc = cit.querySelector('span').getBoundingClientRect();
  return { nome: acerta(rn.left + rn.width / 2), texto: acerta(rn.right + 12), citX: rc.left + 40, citY: rc.top + rc.height / 2 };
});
rec('A. tocar no nome NÃO aciona a citação', !pontos.nome, pontos);
rec('A. tocar na 1ª linha do texto NÃO aciona a citação', !pontos.texto, pontos);
const alvoCitado = `tvmsg-${uid(TOTAL_HIST - 1)}`;
const realcado = () => page.evaluate((id) => document.getElementById(id)?.classList.contains('ring-destaque') ?? false, alvoCitado);
await page.touchscreen.tap(pontos.citX, pontos.citY);
await page.waitForTimeout(300);
rec('A. tocar na citação vai até a mensagem citada', await realcado(), null);
await page.waitForTimeout(1500); // o realce some em 1,2 s
await chat.evaluate((el) => { el.scrollTop = el.scrollHeight; });
await page.waitForTimeout(400);
// segurar 500 ms na citação (o menu de segurar dispara) e soltar: não pula
await fa.evaluate(async (linha) => {
  const cit = linha.querySelector('button[data-citacao]');
  const r = cit.querySelector('span').getBoundingClientRect();
  const x = r.left + 40, y = r.top + r.height / 2;
  const ev = (tipo) => cit.dispatchEvent(new PointerEvent(tipo, { bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y }));
  ev('pointerdown');
  await new Promise((res) => setTimeout(res, 600));
  ev('pointerup');
  cit.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 }));
});
await page.waitForTimeout(300);
rec('A. segurar 500 ms na citação NÃO pula para a mensagem citada', !(await realcado()), null);
rec('A. *negrito* e _itálico_ no texto', (await fa.locator('strong', { hasText: 'surreal' }).count()) === 1 && (await fa.locator('em', { hasText: 'demais' }).count()) === 1, null);
rec('A. citação acima da resposta', /^Lumi Ray: alguém viu\?$/.test((await fa.locator('button').first().innerText()).trim()), await fa.locator('button').first().innerText());
const sis = page.locator('[data-chat-beta] [data-papel="sistema"]');
rec('A. recado do sistema (empire-tv) em pílula centralizada', (await sis.count()) === 1 && (await sis.innerText()).includes('Bem-vindos'), null);
const rc = page.locator('[data-chat-beta] button', { hasText: 'chegou ao Red Carpet do VMA' });
rec('A. pílula "✨ Íris Sol chegou ao Red Carpet do VMA"', (await rc.count()) === 1, null);
rec('A. aviso de enquete em uma linha', (await page.locator('[data-chat-beta] [data-aviso-enquete="e1"]').count()) === 1, null);
rec('A. faixa da enquete aberta no topo do chat', (await page.locator('[data-sala-beta] [data-enquete-faixa="e1"]').count()) === 1, null);
await foto('A-abertura');
// pílula do Red Carpet abre a folha Red Carpet; voltar fecha só ela
await rc.click();
await page.waitForTimeout(900);
const folhaRc = page.locator('[role=dialog][aria-label="Red Carpet"]');
rec('A. pílula do Red Carpet abre a folha Red Carpet', await folhaRc.isVisible().catch(() => false), null);
await page.goBack();
await page.waitForTimeout(900);
rec('A. voltar fecha só a folha Red Carpet', !(await folhaRc.isVisible().catch(() => false)) && (await chat.count()) === 1, null);
// aviso de enquete abre a folha Enquetes; voltar fecha só ela
await page.locator('[data-chat-beta] [data-aviso-enquete="e1"] button').click();
await page.waitForTimeout(800);
const folhaEnq = page.locator('[role=dialog][aria-label="📊 Enquetes desta sala"]');
rec('A. aviso de enquete abre a folha Enquetes', await folhaEnq.isVisible().catch(() => false), null);
await page.goBack();
await page.waitForTimeout(900);
rec('A. voltar fecha só a folha (chat continua)', !(await folhaEnq.isVisible().catch(() => false)) && (await chat.count()) === 1, null);

// ---- B: rolar ao topo
const btnAnteriores = page.locator('[data-chat-beta] [data-ver-anteriores]');
rec('B. botão "↑ Ver mensagens anteriores"', (await btnAnteriores.innerText().catch(() => '')).includes('Ver mensagens anteriores'), null);
const ancora = await page.locator('[data-chat-beta] [id^="tvmsg-"]').first().getAttribute('id');
// Começa perto do topo (scrollTop 60, dentro da faixa de carga automática), não em 0.
const topoAntes = await chat.evaluate((el, id) => { el.scrollTop = 60; return document.getElementById(id).getBoundingClientRect().top; }, ancora);
await page.waitForFunction((n) => document.querySelectorAll('[data-chat-beta] [id^="tvmsg-"]').length > n, nLinhas, { timeout: 8000 }).catch(() => {});
await page.waitForTimeout(500);
const depois = await linhas();
rec('B. rolar ao topo carregou as anteriores', depois - nLinhas === 50, { antes: nLinhas, depois });
rec('B. pedido com range (offset 0, limit 50) antes da mais antiga', pedidos.antigas.length === 1 && pedidos.antigas[0].offset === 0 && pedidos.antigas[0].limit === 50, pedidos.antigas);
const topoDepois = await page.evaluate((id) => document.getElementById(id).getBoundingClientRect().top, ancora);
rec('B. a leitura não pulou (scrollTop 60: mesma mensagem no mesmo lugar)', Math.abs(topoDepois - topoAntes) <= 2, { topoAntes, topoDepois });
await foto('B-anteriores');

// ---- C: "↓ 3 novas"
await chat.evaluate((el) => { el.scrollTop = el.scrollHeight / 2; el.dispatchEvent(new Event('scroll')); });
await page.waitForTimeout(400);
const meio = await chat.evaluate((el) => el.scrollTop);
for (let i = 0; i < 3; i++) { empurrar(mensagem(Date.now())); await page.waitForTimeout(250); }
await page.waitForTimeout(600);
const novas = page.locator('[data-chat-beta] [data-novas]');
rec('C. longe do fim, 3 chegando → "↓ 3 novas"', (await novas.innerText().catch(() => '')).trim() === '↓ 3 novas', await novas.innerText().catch(() => '(sem botão)'));
rec('C. quem lê não foi puxado para o fim', Math.abs((await chat.evaluate((el) => el.scrollTop)) - meio) <= 2, null);
await foto('C-novas');
await novas.click();
await page.waitForTimeout(1200);
rec('C. tocar em "↓ 3 novas" leva ao fim e o botão some', (await distFim()) < 4 && (await novas.count()) === 0, await distFim());

// ---- D: arrastar para responder
const alvo = page.locator('[data-chat-beta] [data-papel="fa"]').last();
const alvoId = await alvo.getAttribute('id');
const alvoNome = (await alvo.locator('b').first().innerText()).trim();
const arrastar = async (dx) => {
  await page.evaluate(([id, dx]) => {
    const el = document.getElementById(id);
    const r = el.getBoundingClientRect();
    const x0 = r.right - 40, y = r.top + r.height / 2;
    const ev = (tipo, x) => el.dispatchEvent(new PointerEvent(tipo, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y }));
    ev('pointerdown', x0);
    for (let i = 1; i <= 8; i++) ev('pointermove', x0 - (dx * i) / 8);
    ev('pointerup', x0 - dx);
  }, [alvoId, dx]);
  await page.waitForTimeout(500);
};
const barra = page.locator('[data-chat-beta] [data-respondendo]');
await arrastar(40);
rec('D. arrastar 40 px não responde', (await barra.count()) === 0, null);
await arrastar(80);
rec('D. arrastar 80 px abre "Respondendo a…"', (await barra.innerText().catch(() => '')).includes(`Respondendo a ${alvoNome}`), await barra.innerText().catch(() => '(sem barra)'));
await foto('D-respondendo');
await page.locator('[data-chat-beta] input[placeholder^="Responder a"]').fill('concordo demais');
await page.locator('[data-chat-beta] form button[type=submit]').click();
await page.waitForTimeout(300);
const minha = page.locator('[data-chat-beta] [id^="tvmsg-tmp-"]');
rec('D. enviada aparece na hora com meia opacidade', (await minha.count()) === 1 && /opacity-50/.test((await minha.getAttribute('class')) || ''), null);
rec('D. a barra de resposta fecha ao enviar', (await barra.count()) === 0, null);
rec('D. insert leva reply_to da mensagem arrastada', pedidos.inserts.at(-1)?.reply_to?.id === alvoId.slice('tvmsg-'.length) && pedidos.inserts.at(-1)?.programa_id === 'sala-empire-tv', pedidos.inserts.at(-1));
await page.waitForTimeout(1800);
const confirmada = page.locator('[data-chat-beta] [id^="tvmsg-"]').last();
rec('D. confirmada: opacidade normal e citação acima', !/opacity-50/.test((await confirmada.getAttribute('class')) || '') && (await confirmada.locator('button').first().innerText()).startsWith(`${alvoNome}:`), await confirmada.innerText());
await foto('D-enviada');

// ---- E: memo — chegada no fim não recria as linhas que já estavam
await page.evaluate(() => { window.__marcas = [...document.querySelectorAll('[data-chat-beta] [id^="tvmsg-"]')].slice(-30); });
for (let i = 0; i < 6; i++) { empurrar(mensagem(Date.now())); await page.waitForTimeout(150); }
await page.waitForTimeout(800);
const mesmas = await page.evaluate(() => window.__marcas.filter((el) => el.isConnected).length);
rec('E. 6 mensagens chegando: as 30 últimas linhas continuam os mesmos nós', mesmas === 30, mesmas);
rec('E. no fim depois de chegar', (await distFim()) < 4, await distFim());

rec('sem erro no console', erros.length === 0, erros);
await browser.close();
const falhas = resultados.filter((r) => !r.ok);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} OK`);
process.exit(falhas.length ? 1 : 0);
