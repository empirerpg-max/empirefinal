// Chat compacto da sala da TV no BETA (fase 1d, Task 10) — roteiro do brief (Step 3).
//
// Supabase simulado (`simularChatSupabase` do comum.mjs): REST de `tv_chat_messages` (histórico
// pelas mais recentes, anteriores por `created_at=lt.` + `offset`/`limit` do `range`, insert com
// atraso) e Realtime falso (vsn 2.0.0) para empurrar mensagens novas. /api/* pelo comum.mjs (grade com a sala fixa e uma enquete aberta).
//   A. abre a sala: separador de horário, papéis (equipe com selo, fã com a cor normal do texto, sistema
//      em pílula), pílula do Red Carpet, aviso de enquete e a faixa da enquete aberta.
//   B. perto do topo (scrollTop 60) carrega 50 anteriores (`range`) sem a leitura pular.
//   C. longe do fim, 3 mensagens chegando → "↓ 3 novas"; tocar leva ao fim.
//   D. arrastar a linha para a esquerda (> 56 px) abre "Respondendo a…" com a citação; enviar
//      mostra a mensagem com meia opacidade até o servidor confirmar, com a citação acima.
//   F. (fase 1d.2) chips de reação: área de toque de 44×44, que não passa da mensagem seguinte; desenho igual.
//   F2/F3. (revisão T1-2) chips em 2+ fileiras sem área sobreposta; arrastar e segurar a partir da faixa do chip.
//   E. 6 mensagens chegando no fim: as linhas que já estavam não são recriadas (memo + chave).
// Jogador comum na versão beta (chave "todos").
//
// Uso: bun run build && bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//      node scripts/navegador/tv-beta-chat.mjs   (opcional BASE=..., FOTOS=<pasta>)

import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { carregarPlaywright, loginFalso, coletarErros, instalarRotas, estadoBeta, simularChatSupabase, DADOS_PADRAO, BASE_PADRAO } from './comum.mjs';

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

/** Altura do desenho do chip (px) medida antes da Task 2; tem de continuar igual. */
const CHIP_ALTURA = 17.5;
// Chips de reação (fase 1d.2, Task 2): duas mensagens com reação, uma comum entre elas.
const CHIPS_ID = [TOTAL_HIST - 3, TOTAL_HIST - 1]; // índices em `todas` (mensagem número N tem id uid(N))
const REACOES = [
  { mensagem_id: uid(CHIPS_ID[0]), user_id: 'u9', emoji: '❤️' },
  { mensagem_id: uid(CHIPS_ID[1]), user_id: 'u9', emoji: '🔥' },
  { mensagem_id: uid(CHIPS_ID[1]), user_id: 'u8', emoji: '🔥' },
  { mensagem_id: uid(CHIPS_ID[1]), user_id: 'u8', emoji: '😱' },
];

// Mensagem com os 6 emojis e contagens de 2 dígitos (os chips quebram em 2+ fileiras num contêiner estreito).
const LARGA_ID = TOTAL_HIST - 6;
for (const emoji of ['❤️', '🔥', '😂', '😱', '👏', '🖤']) for (let u = 10; u < 22; u++) REACOES.push({ mensagem_id: uid(LARGA_ID), user_id: `u${u}`, emoji });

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
// Supabase simulado (comum.mjs): insert confirmado com atraso (dá para ver a meia opacidade).
const { pedidos, empurrar } = await simularChatSupabase(page, { mensagens: todas, reacoes: REACOES, atrasoInsertMs: 1500, novaMensagem: (corpo) => mensagem(Date.now(), { ...corpo }) });
const foto = async (nome) => { if (FOTOS) await page.screenshot({ path: join(FOTOS, `${nome}.png`) }); };
const chat = page.locator('[data-chat-beta]');
const linhas = () => page.locator('[data-chat-beta] [id^="tvmsg-"]').count();
const distFim = () => chat.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight);

await page.goto(BASE + '/tv');
await page.getByRole('button', { name: /Assistir agora|Entrar na sala/ }).first().waitFor({ timeout: 30000 });
await page.getByRole('button', { name: /Assistir agora|Entrar na sala/ }).first().click();
await page.locator('[data-chat-beta] [id^="tvmsg-"]').first().waitFor({ timeout: 15000 });
await page.waitForTimeout(1500);

// ---- A
rec('A. chat compacto do Beta na sala', (await page.locator('[data-sala-beta] [data-chat-beta]').count()) === 1, null);
rec('A. abriu no fim da lista', (await distFim()) < 4, await distFim());
const nLinhas = await linhas();
rec('A. 150 mensagens na abertura (separador e avisos fora da conta)', nLinhas >= 145 && nLinhas <= 150, nLinhas);
const seps = await page.locator('[data-chat-beta] [data-separador-chat]').allTextContents();
rec('A. separador de horário ("Hoje · HH:MM")', seps.length >= 1 && seps.every((s) => /^(Hoje|Ontem|\d\d\/\d\d) · \d\d:\d\d$/.test(s)), seps.slice(0, 4));
// 20 s entre mensagens: nenhum intervalo chega a 15 min, então NENHUM separador pode
// aparecer dentro de um mesmo dia. Contar "só 1 separador" era errado: o app também põe
// separador na virada de dia (regra certa, `rotuloSeparador`), e o roteiro usa o relógio
// real — rodando às 00:23 UTC as 150 mensagens cobrem 23:13 de ontem até agora, e os 2
// separadores ("Ontem · …" e "Hoje · …") reprovavam sem nada de errado no app.
// O que a checagem quer dizer: no máximo um separador por dia.
const diasSeps = seps.map((s) => s.split(' · ')[0]);
rec('A. sem separador entre mensagens com menos de 15 min (no máximo 1 por dia)',
  diasSeps.length > 0 && new Set(diasSeps).size === diasSeps.length, diasSeps);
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
// Task 11: segurar agora abre o menu da mensagem de verdade; 1 voltar fecha só ele.
const menuSegurar = page.locator('[role=dialog]', { hasText: 'Copiar texto' });
rec('A. segurar abriu o menu da mensagem (Task 11)', await menuSegurar.isVisible().catch(() => false), null);
await page.goBack();
await page.waitForTimeout(700);
rec('A. voltar fecha só o menu (chat continua)', !(await menuSegurar.isVisible().catch(() => false)) && (await chat.count()) === 1, null);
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
rec('D. o envio vai pelo servidor (/api/tv/chat/enviar), nunca por insert direto no Supabase', pedidos.insertsDiretos.length === 0 && pedidos.inserts.length >= 1, { diretos: pedidos.insertsDiretos.length, servidor: pedidos.inserts.length });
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

// ---- F: chips de reação com toque de 44×44 (decisão do dono, 04/12: opção B)
await chat.evaluate((el) => { el.scrollTop = el.scrollHeight; el.dispatchEvent(new Event('scroll')); });
await page.waitForTimeout(500);
const idLarga = `tvmsg-${uid(LARGA_ID)}`;
const chips = page.locator(`[data-chat-beta] [id^="tvmsg-"]:not(#${idLarga}) [data-reacao]`);
rec('F. há chips de reação no chat (❤️ 1, 🔥 2, 😱 1)', (await chips.count()) === 3, await chips.count());
const sondas = await page.evaluate((idLarga) => {
  const saida = [];
  for (const chip of document.querySelectorAll('[data-chat-beta] [id^="tvmsg-"]:not(#' + idLarga + ') [data-reacao]')) {
    chip.scrollIntoView({ block: 'center' });
    const r = chip.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    // Chips vizinhos dividem a área entre si (o de depois ganha a emenda): conta como acerto na fileira do chip.
    const fileira = chip.parentElement;
    const bate = (x, y) => { const el = document.elementFromPoint(x, y); return !!el && fileira.contains(el) && !!el.closest('[data-reacao]'); };
    // extensão vertical e horizontal da área que o dedo acerta, a partir do centro
    let cima = 0; while (cima < 60 && bate(cx, cy - cima - 0.5)) cima += 0.5;
    let baixo = 0; while (baixo < 60 && bate(cx, cy + baixo + 0.5)) baixo += 0.5;
    let esq = 0; while (esq < 80 && bate(cx - esq - 0.5, cy)) esq += 0.5;
    let dir = 0; while (dir < 80 && bate(cx + dir + 0.5, cy)) dir += 0.5;
    const linha = chip.closest('[id^="tvmsg-"]');
    const prox = linha?.nextElementSibling?.closest?.('[id^="tvmsg-"]') ?? linha?.parentElement?.nextElementSibling?.querySelector?.('[id^="tvmsg-"]') ?? null;
    const proxRect = prox ? prox.getBoundingClientRect() : null;
    const cs = getComputedStyle(chip);
    saida.push({
      emoji: chip.getAttribute('data-reacao'),
      alturaToque: cima + baixo, larguraToque: esq + dir,
      // Na horizontal a área de chips vizinhos se divide ao meio; por isso os cantos laterais ficam a no máximo meia largura + 1,5 px.
      cantos: [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => bate(cx + sx * Math.min(21, r.width / 2 + 1.5), cy + sy * 21)),
      foraDe: [[0, -23], [0, 23]].map(([dx, dy]) => bate(cx + dx, cy + dy)),
      fundoToque: cy + baixo, topoProx: proxRect ? proxRect.top : null,
      centroProxAcertaChip: proxRect ? bate(cx, proxRect.top + proxRect.height / 2) : false,
      chipLargura: Math.round(r.width * 10) / 10, chipAltura: Math.round(r.height * 10) / 10, raio: cs.borderTopLeftRadius,
    });
  }
  return saida;
}, idLarga);
for (const x of sondas) {
  rec(`F. chip ${x.emoji}: área de toque com 44 px de altura e de largura (mínimo)`, Math.abs(x.alturaToque - 44) <= 1 && x.larguraToque >= 43.5, x);
  rec(`F. chip ${x.emoji}: os 4 cantos da área de toque acertam o chip, e 1 px além dela não`, x.cantos.every(Boolean) && x.foraDe.every((b) => !b), x);
  rec(`F. chip ${x.emoji}: a área não passa da linha da mensagem seguinte`, x.topoProx != null && x.fundoToque <= x.topoProx + 0.5 && !x.centroProxAcertaChip, x);
  // Desenho igual ao de antes: a altura e o raio da pílula não mudam (medidos antes da mudança).
  rec(`F. chip ${x.emoji}: desenho igual ao de antes (altura ${CHIP_ALTURA} px, pílula)`, x.chipAltura === CHIP_ALTURA && parseFloat(x.raio) >= x.chipAltura / 2, x);
}
// Linhas sem reação não mudam: a altura de uma mensagem comum é a de sempre.
const altura = (n) => page.evaluate((id) => document.getElementById(`tvmsg-${id}`)?.getBoundingClientRect().height ?? 0, uid(n));
const alturaComum = await altura(CHIPS_ID[0] + 1), alturaRef = await altura(CHIPS_ID[0] - 8);
rec('F. linha sem reação não ganhou espaço (mesma altura de outra mensagem comum)', alturaComum > 0 && Math.abs(alturaComum - alturaRef) <= 0.5, { alturaComum, alturaRef });
await foto('F-chips');

// ---- F2 (revisão T1-2, I1): chips em 2+ fileiras — a área de um chip nunca cobre outro chip visível
const larga = page.locator(`#${idLarga} [data-reacao]`);
rec('F2. mensagem com 6 emojis e contagens de 2 dígitos', (await larga.count()) === 6 && /^\S+ 12$/.test((await larga.first().innerText()).trim()), await larga.allInnerTexts());
await page.evaluate((id) => { const el = document.getElementById(id); el.scrollIntoView({ block: 'center' }); el.querySelector('[data-reacoes]').style.maxWidth = '150px'; }, idLarga);
await page.waitForTimeout(400);
const fileirasLarga = await page.evaluate((id) => {
  const chips = [...document.querySelectorAll(`#${id} [data-reacao]`)];
  const topos = new Set(chips.map((c) => Math.round(c.getBoundingClientRect().top)));
  const saida = chips.map((chip) => {
    const r = chip.getBoundingClientRect();
    const proprio = (x, y) => document.elementFromPoint(x, y)?.closest('[data-reacao]') === chip;
    const cx = r.left + r.width / 2;
    return { emoji: chip.getAttribute('data-reacao'), centro: proprio(cx, r.top + r.height / 2), baixo: proprio(cx, r.bottom - 1), cima: proprio(cx, r.top + 1), esq: proprio(r.left + 2, r.top + r.height / 2), dir: proprio(r.right - 2, r.top + r.height / 2) };
  });
  return { fileiras: topos.size, saida };
}, idLarga);
rec('F2. os chips quebraram em 2 ou mais fileiras', fileirasLarga.fileiras >= 2, fileirasLarga.fileiras);
for (const x of fileirasLarga.saida) rec(`F2. chip ${x.emoji}: centro e bordas da pílula acertam o PRÓPRIO chip`, x.centro && x.baixo && x.cima && x.esq && x.dir, x);
// Tocar no centro de cada pílula alterna exatamente aquele emoji.
for (const emoji of ['❤️', '🔥', '😂', '😱', '👏', '🖤']) {
  const antes = pedidos.reacoes.length;
  const box = await larga.filter({ has: page.locator(`xpath=self::*[@data-reacao="${emoji}"]`) }).boundingBox();
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(250);
  const novos = pedidos.reacoes.slice(antes);
  rec(`F2. tocar no centro de ${emoji} reage só com ${emoji}`, novos.length === 1 && novos[0].emoji === emoji && novos[0].mensagem_id === uid(LARGA_ID), novos);
}
await page.evaluate((id) => { document.getElementById(id).querySelector('[data-reacoes]').style.maxWidth = ''; }, idLarga);

// ---- F3 (revisão T1-2, M1): a faixa da área do chip que sobe sobre o texto — arrastar responde e segurar abre o menu, sem reagir
await page.waitForTimeout(300);
const faixa = await page.evaluate((id) => {
  const el = document.getElementById(id);
  el.scrollIntoView({ block: 'center' });
  const chip = el.querySelector('[data-reacao]');
  const r = chip.getBoundingClientRect();
  const x = r.left + r.width / 2;
  // ponto mais alto da área do chip que ainda acerta o chip (dentro da faixa sobre o texto)
  let y = r.top; while (document.elementFromPoint(x, y - 1)?.closest('[data-reacao]') === chip) y -= 1;
  return { x, y: y + 1, pilulaTopo: r.top };
}, idLarga);
rec('F3. há faixa da área do chip acima da pílula', faixa.pilulaTopo - faixa.y >= 5, faixa);
const antesReacoes = pedidos.reacoes.length;
await page.evaluate(([x, y, id]) => {
  const el = document.elementFromPoint(x, y);
  const ev = (tipo, px) => el.dispatchEvent(new PointerEvent(tipo, { bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch', isPrimary: true, clientX: px, clientY: y }));
  ev('pointerdown', x);
  for (let i = 1; i <= 8; i++) ev('pointermove', x - (90 * i) / 8);
  ev('pointerup', x - 90);
}, [faixa.x, faixa.y, idLarga]);
await page.waitForTimeout(500);
const textoLarga = (await page.locator(`#${idLarga} b`).first().innerText()).trim();
rec('F3. arrastar a partir da faixa do chip abre "Respondendo a…"', ((await barra.innerText().catch(() => '')) || '').includes(`Respondendo a ${textoLarga}`), await barra.innerText().catch(() => '(sem barra)'));
rec('F3. arrastar a partir da faixa do chip não reage', pedidos.reacoes.length === antesReacoes, pedidos.reacoes.slice(antesReacoes));
await page.locator('[data-chat-beta] [data-respondendo] button').first().click().catch(() => {});
await page.waitForTimeout(300);
// segurar (contextmenu, como o Android) na faixa abre o menu e não reage
await page.evaluate(([x, y]) => {
  const el = document.elementFromPoint(x, y);
  const ev = (tipo) => el.dispatchEvent(new PointerEvent(tipo, { bubbles: true, cancelable: true, pointerId: 11, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y }));
  ev('pointerdown');
  el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y }));
  ev('pointerup');
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 }));
}, [faixa.x, faixa.y]);
await page.waitForTimeout(500);
rec('F3. segurar na faixa do chip abre o menu da mensagem', (await page.getByRole('dialog').count()) >= 1, null);
rec('F3. segurar na faixa do chip não alterna a reação', pedidos.reacoes.length === antesReacoes, pedidos.reacoes.slice(antesReacoes));
await page.goBack();
await page.waitForTimeout(600);

rec('sem erro no console', erros.length === 0, erros);
await browser.close();
const falhas = resultados.filter((r) => !r.ok);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} OK`);
process.exit(falhas.length ? 1 : 0);
