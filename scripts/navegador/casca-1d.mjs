// Roteiro de fechamento da fase 1d (Empire TV no Beta): passa por TODA entrada nova nas duas versões.
//
// Beta (chave "todos", versão beta) mostra o novo; versão anterior mostra o de antes, SEM nada novo.
// Este roteiro roda as duas sozinho (não depende de VERSAO=; o conferir-tv.sh passa VERSAO=beta, ignorado).
//
//   Beta:
//     1. Aba Empire TV: cartão da sala, calendário, galeria do Red Carpet, sino "Lembrar" no cartão "Próximo".
//     2. Sala (em pé): fileira de folhas (Red Carpet, Participantes, Enquetes, Sobre), faixa do programa,
//        chat compacto, cada folha abre e 1 voltar fecha só ela.
//     3. Menu da mensagem (segurar): 6 reações, Responder, Copiar texto, Denunciar; reagir cria o chip;
//        Denunciar pede confirmação e manda o POST.
//     4. Formas da sala: deitado (data-layout=deitado) e coluna (computador).
//     5. Lembrar: sino abre a folha, escolher grava, "Não avisar mais" apaga; turnê sem sino em Próximos eventos.
//     6. Notificações: sino abre /notificacoes (entrada nova), tocar marca só a tocada, Configurar abre a folha.
//     7. (revisão final, M7) Início › Para você: "Ao vivo" pela sala (sala.aoVivo + sala.programaId), não
//        pelo ao_vivo da linha da grade: linha marcada ao vivo sem a sala no ar → sem faixa; sala no ar
//        num programa cuja linha não está marcada → faixa com o título dele.
//   Versão anterior: nada disso aparece (sem sala nova, sem menu/reações/denunciar, sem sino Lembrar, sem
//     calendário, sino abre o painel de sempre e /notificacoes volta ao Início).
//   Os dois: 0 erro de console.
//
// Uso: bun run build && bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//      node scripts/navegador/casca-1d.mjs   (opcional BASE=..., FOTOS=<pasta>)

import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { carregarPlaywright, loginFalso, coletarErros, instalarRotas, estadoBeta, simularChatSupabase, simularFotosLook, USUARIOS, DADOS_PADRAO, DADOS_INICIO, DADOS_TV_ABA, BASE_PADRAO } from './comum.mjs';

const BASE = BASE_PADRAO;
const FOTOS = process.env.FOTOS || '';
if (FOTOS) mkdirSync(FOTOS, { recursive: true });

const resultados = [];
function rec(nome, ok, extra) {
  resultados.push({ nome, ok: !!ok, extra });
  console.log(`${ok ? 'OK  ' : 'FALHA'} ${nome}${ok ? '' : '  ' + JSON.stringify(extra)}`);
}

// ---------------------------------------------------------------- dados
const TIPO_RC = 'EVENTOS OFICIAIS, PREMIAÇÕES, SUPERBOWL';
const GRADE_ABA = DADOS_TV_ABA['/api/tv/programas'];
const SEM_NO_AR = { ...GRADE_ABA, data: GRADE_ABA.data.map((p) => ({ ...p, ao_vivo: false })), sala: { programaId: 'row_11', grupoChave: null, aoVivo: false, proximo: { programaId: 'row_11', titulo: 'VMA 2026 · Cerimônia', data: '01/12/2026', horario: '21:30' } } };
const GRADE_SALA = [{ id: 'row_10', titulo: 'Red Carpet do VMA', categoria: 'Premiações', tipo_evento: TIPO_RC, ao_vivo: true, finalizado: false, espectadores: 1214, data: '01/12/2026', horario: '20:00', stream_url: '' }];
const SALA = { programaId: 'row_10', grupoChave: '01/12/2026|Red Carpet do VMA', aoVivo: true, proximo: null };
const LOOK = { ...DADOS_TV_ABA['/api/tv/red-carpet/galeria'].grupos[0].posts[0], programaId: 'row_10' };

const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
function mensagens(meuId, meuNome) {
  const t0 = Date.now() - 60_000;
  const l = (n, user_name, user_id, text) => ({ id: uid(n), programa_id: 'sala-empire-tv', user_name, user_id, user_photo: null, text, reply_to: null, created_at: new Date(t0 + n * 5000).toISOString() });
  return [l(1, 'Oruã', 'u1', 'o vestido da Nova tá surreal'), l(2, 'Bia Kalli', 'u2', 'KAI CHEGOU 😱'), l(3, 'Lumi Ray', 'u3', 'alguém sabe a ordem?'), l(4, meuNome, meuId, 'minha mensagem aqui')];
}

const N = (id, evento, extra = {}) => ({ id, autorNome: 'Bia Kalli', tipoMedia: 'musica', tituloMedia: 'Ruído Branco', topicId: 'T' + id, comentario: 'Que faixa!', data: 'há 5 min', lida: false, evento, ...extra });
const LISTA_NOTIF = [N('n1', 'comentario_forum'), N('n2', 'curtida_social', { autorNome: 'Oruã', tipoMedia: 'social', tituloMedia: 'Foto do show', comentario: '' }), N('n5', 'denuncia_tv', { autorNome: 'Kai Monroe', tipoMedia: 'tv', tituloMedia: 'Mensagem ofensiva', comentario: '', lida: true })];

/** Servidor simulado de tudo que a 1d toca. `ctx` anota o que foi pedido. */
function servidor() {
  const s = { lembretes: [], lembretePosts: [], tirar: [], denunciar: [], notif: LISTA_NOTIF.map((n) => ({ ...n })), unaLida: [], prefs: { curtida_social: true, comentario_social: true, comentario_forum: true } };
  s.dados = {
    ...DADOS_INICIO, ...DADOS_TV_ABA,
    '/api/tv/programas': () => ({ ...SEM_NO_AR }),
    '/api/tv/presenca': (req) => (req.method() === 'POST' ? { ok: true } : { success: true, data: [{ telegram_id: 'jogador-teste', nome: 'João', watched_seconds: 1500, percentual: 62 }] }),
    '/api/tv/enquetes': { ok: true, enquetes: [] },
    '/api/tv/red-carpet': (req) => (req.method() === 'GET' ? { success: true, data: [LOOK] } : { success: true }),
    '/api/tv/lembretes': (req) => {
      if (req.method() === 'POST') {
        const b = req.postDataJSON(); s.lembretePosts.push(b);
        s.lembretes = s.lembretes.filter((l) => l.programaId !== b.programa_id);
        if (b.antecedencia_min != null) s.lembretes.push({ programaId: b.programa_id, antecedenciaMin: b.antecedencia_min });
        return { ok: true };
      }
      return { ok: true, lembretes: s.lembretes };
    },
    '/api/tv/reacoes/tirar': (req) => { s.tirar.push(req.postDataJSON()); return { ok: true }; },
    '/api/tv/chat/denunciar': (req) => { s.denunciar.push(req.postDataJSON()); return { ok: true }; },
    '/api/notificacoes': () => ({ success: true, data: { items: s.notif, unreadCount: s.notif.filter((n) => !n.lida).length } }),
    '/api/notificacoes/marcar-lidas': () => { s.notif = s.notif.map((n) => ({ ...n, lida: true })); return { success: true }; },
    '/api/notificacoes/marcar-lida': (req) => { const b = req.postDataJSON(); s.unaLida.push(b.id); const n = s.notif.find((x) => x.id === b.id); if (n) n.lida = true; return { success: true }; },
    '/api/notificacoes/preferencias': (req) => (req.method() === 'POST' ? { success: true, data: { prefs: s.prefs } } : { success: true, data: { prefs: s.prefs, vapidPublicKey: '', pushDisponivel: false, inscrito: false } }),
  };
  return s;
}

async function abrir(browser, { versao, perfil = 'jogador', largura = 390, altura = 844, aoVivo = false, srv = servidor() } = {}) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, serviceWorkers: 'block', hasTouch: true });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  await loginFalso(ctx, { perfil });
  const page = await ctx.newPage();
  await page.clock.setFixedTime('2026-12-01T15:00:00Z');
  page.estado = versao === 'beta' ? estadoBeta({ modo: 'todos', versao: 'beta' }) : estadoBeta({ modo: 'desligado', versao: 'anterior' });
  const erros = [];
  coletarErros(page, BASE, erros);
  const eu = USUARIOS[perfil];
  const dados = { ...DADOS_PADRAO, ...srv.dados };
  if (aoVivo) dados['/api/tv/programas'] = () => ({ success: true, kick: {}, data: GRADE_SALA, sala: SALA });
  await instalarRotas(page, BASE, dados);
  const sb = await simularChatSupabase(page, { mensagens: mensagens(eu.id, eu.nome), reacoes: [{ mensagem_id: uid(2), user_id: 'u9', emoji: '❤️' }] });
  await simularFotosLook(page);
  return { page, ctx, erros, srv, sb };
}

const loc = (p) => p.evaluate(() => decodeURIComponent(location.pathname + location.search));
const hist = (p) => p.evaluate(() => history.length);
const foto = async (p, nome) => { if (FOTOS) await p.screenshot({ path: join(FOTOS, `${nome}.png`) }); };
const tem = async (p, sel) => (await p.locator(sel).count()) > 0;
const visivel = (p, sel) => p.locator(sel).first().isVisible().catch(() => false);
const folha = (p, nome) => p.locator(`[role=dialog][aria-label="${nome}"]`);
const folhaAberta = async (p, nome) => (await folha(p, nome).count()) > 0 && (await folha(p, nome).first().isVisible().catch(() => false));
const naSala = (p) => p.locator('button[aria-label="Minimizar (continua tocando)"]').isVisible().catch(() => false);
const sino = (p) => p.locator('header button[aria-label$="notificações não lidas"], header button[aria-label="Notificações"]').first();
const chipSala = (p, texto) => p.locator('[data-sala-beta] [data-scroll-item] button', { hasText: texto }).first();
const sobra = async (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function entrarNaSala(page) {
  await page.goto(BASE + '/tv');
  const b = page.getByRole('button', { name: /Assistir agora|Entrar na sala/ }).first();
  await b.waitFor({ timeout: 30000 });
  await b.click();
  await page.locator('[id^="tvmsg-"]').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1200);
}
async function segurar(page, n, ms = 600) {
  await page.evaluate(async ([id, ms]) => {
    const el = document.getElementById(id);
    const alvo = el.querySelector('span.min-w-0') || el;
    const r = alvo.getBoundingClientRect();
    const ev = (tipo) => alvo.dispatchEvent(new PointerEvent(tipo, { bubbles: true, cancelable: true, pointerId: 11, pointerType: 'touch', isPrimary: true, clientX: r.left + 30, clientY: r.top + 8 }));
    ev('pointerdown'); await new Promise((res) => setTimeout(res, ms)); ev('pointerup');
  }, [`tvmsg-${uid(n)}`, ms]);
  await page.waitForTimeout(600);
}
const menu = (p) => p.locator('[role=dialog]', { has: p.getByRole('button', { name: 'Copiar texto' }) });

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

// ================================================================ BETA
{
  // ---- 1. aba Empire TV + 5. Lembrar
  const { page, ctx, erros, srv } = await abrir(browser, { versao: 'beta' });
  await page.goto(BASE + '/tv');
  await page.locator('[data-aba-empire-tv] [data-cartao-sala]').first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(800);
  rec('[beta] aba Empire TV: cartão "Próximo", calendário e galeria do Red Carpet', (await page.locator('[data-cartao-sala]').getAttribute('data-cartao-sala')) === 'proximo' && await tem(page, '[data-calendario-tv]') && await tem(page, '[data-galeria-rc]'), null);
  rec('[beta] aba Empire TV sem rolagem lateral', (await sobra(page)) <= 0, await sobra(page));
  await foto(page, 'beta-aba');
  rec('[beta] sino Lembrar no cartão Próximo (toque ≥ 44)', await (async () => { const b = await page.locator('[data-sino-lembrar="row_11"]').boundingBox().catch(() => null); return !!b && b.width >= 44 && b.height >= 44; })(), null);
  await page.locator('[data-sino-lembrar="row_11"]').click();
  await page.waitForTimeout(600);
  rec('[beta] sino abre a folha "Me avise antes de começar" (5 opções)', (await folhaAberta(page, 'Me avise antes de começar')) && (await page.locator('[data-lembrar-op]').count()) === 5, null);
  await foto(page, 'beta-lembrar');
  await page.locator('[data-lembrar-op="30"]').click();
  await page.waitForTimeout(800);
  rec('[beta] escolher grava o lembrete e fecha a folha (sino cheio)', srv.lembretePosts.length === 1 && srv.lembretePosts[0].antecedencia_min === 30 && !(await folhaAberta(page, 'Me avise antes de começar')) && (await page.locator('[data-sino-lembrar="row_11"]').getAttribute('aria-pressed')) === 'true', srv.lembretePosts);
  await page.locator('[data-sino-lembrar="row_11"]').click();
  await page.waitForTimeout(600);
  await page.locator('[data-lembrar-op="nenhum"]').click();
  await page.waitForTimeout(800);
  rec('[beta] "Não avisar mais" apaga (antecedencia_min null, sino vazio)', srv.lembretePosts.at(-1)?.antecedencia_min === null && (await page.locator('[data-sino-lembrar="row_11"]').getAttribute('aria-pressed')) === 'false', srv.lembretePosts);
  rec('[beta] 0 erro de console (aba + lembrar)', erros.length === 0, erros.slice(0, 3));
  await ctx.close();
}
{
  // ---- 5b. Início › Próximos eventos: sino nos programas da TV, turnê sem sino.
  for (const versao of ['beta', 'anterior']) {
    const { page, ctx, erros } = await abrir(browser, { versao });
    await page.route('**/api/tv/programas*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DADOS_INICIO['/api/tv/programas']) }));
    await page.goto(BASE + '/');
    await page.waitForTimeout(3500);
    const linhas = await page.evaluate(() => {
      const titulo = [...document.querySelectorAll('h2,h3')].find((h) => h.textContent.trim() === 'Próximos eventos');
      const grupo = titulo?.closest('section')?.querySelector('div.divide-y');
      return [...(grupo?.children ?? [])].map((r) => ({ t: r.innerText.replace(/\s+/g, ' ').trim(), sino: !!r.querySelector('[data-sino-lembrar]') }));
    });
    if (versao === 'beta') {
      const show = linhas.find((l) => /Neon Tour/.test(l.t));
      rec('[beta] Próximos eventos: sino nos programas da TV e show de turnê sem sino', !!show && show.sino === false && linhas.filter((l) => /Empire TV/.test(l.t) && l.sino).length >= 1, linhas);
      await foto(page, 'beta-inicio-proximos');
    } else {
      rec('[anterior] Próximos eventos sem nenhum sino Lembrar', !(await tem(page, '[data-sino-lembrar]')), linhas);
    }
    rec(`[${versao}] 0 erro de console (Início)`, erros.length === 0, erros.slice(0, 3));
    await ctx.close();
  }
}
{
  // ---- 6. Notificações
  const { page, ctx, erros, srv } = await abrir(browser, { versao: 'beta', perfil: 'admin', aoVivo: true });
  await page.goto(BASE + '/');
  await sino(page).waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
  const h0 = await hist(page);
  await sino(page).click();
  await page.locator('[data-notificacoes-beta]').waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  rec('[beta] sino abre /notificacoes (entrada nova, sem painel)', (await loc(page)) === '/notificacoes' && (await hist(page)) === h0 + 1, { url: await loc(page) });
  rec('[beta] Notificações: cartão Ao vivo, "Marcar todas", "Configurar" e 3 itens', await tem(page, '[data-entrar-ao-vivo]') && (await page.locator('[data-notificacoes-beta]').innerText()).includes('Marcar todas como lidas') && (await page.locator('[data-notificacao]').count()) === 3, null);
  await foto(page, 'beta-notificacoes');
  await page.locator('[data-notificacao="n2"]').click();
  await page.waitForTimeout(1000);
  rec('[beta] tocar marca SÓ a tocada como lida (1 POST com o id)', srv.unaLida.length === 1 && srv.unaLida[0] === 'n2' && srv.notif.filter((n) => !n.lida).length === 1, srv.unaLida);
  await page.goBack(); await page.waitForTimeout(800);
  rec('[beta] 1 voltar → lista de notificações', (await loc(page)) === '/notificacoes', await loc(page));
  await page.locator('button[aria-label="Configurar notificações"], [data-notificacoes-beta] button:has-text("Configurar")').first().click();
  await page.waitForTimeout(700);
  rec('[beta] "Configurar" abre a folha (1 voltar fecha só ela)', await folhaAberta(page, 'Configurar notificações'), null);
  await page.goBack(); await page.waitForTimeout(800);
  rec('[beta] folha fechada, ainda na lista', !(await folhaAberta(page, 'Configurar notificações')) && (await loc(page)) === '/notificacoes', await loc(page));
  rec('[beta] 0 erro de console (notificações)', erros.length === 0, erros.slice(0, 3));
  await ctx.close();
}
{
  // ---- 2 + 3. Sala em pé, folhas, menu da mensagem, reações, denunciar
  const { page, ctx, erros, srv, sb } = await abrir(browser, { versao: 'beta', aoVivo: true });
  await entrarNaSala(page);
  rec('[beta] sala nova (data-sala-beta) com chat compacto e faixa do programa', await tem(page, '[data-sala-beta]') && await tem(page, '[data-chat-beta]') && await tem(page, '[data-faixa-programa]'), null);
  rec('[beta] sala sem rolagem lateral', (await sobra(page)) <= 0, await sobra(page));
  await foto(page, 'beta-sala');
  for (const [texto, nome] of [['Red Carpet', 'Red Carpet'], ['Participantes', 'Participantes'], ['Enquetes', '📊 Enquetes desta sala']]) {
    await chipSala(page, texto).click({ timeout: 5000 }).catch((e) => rec(`[beta] toque em ${texto}`, false, String(e).slice(0, 100)));
    await page.waitForTimeout(700);
    const abriu = await folhaAberta(page, nome);
    await page.goBack(); await page.waitForTimeout(700);
    rec(`[beta] folha ${texto}: abre e 1 voltar fecha só ela`, abriu && !(await folhaAberta(page, nome)) && (await naSala(page)), { abriu });
  }
  await page.locator('[data-faixa-programa] button, [data-faixa-programa]').first().click();
  await page.waitForTimeout(700);
  rec('[beta] faixa do programa abre a folha Sobre', await folhaAberta(page, 'Red Carpet do VMA'), null);
  await page.goBack(); await page.waitForTimeout(700);

  await segurar(page, 2);
  rec('[beta] segurar a mensagem abre o menu com 6 reações', await menu(page).isVisible().catch(() => false) && (await menu(page).locator('[data-menu-reacoes] button').count()) === 6, null);
  const acoes = await menu(page).locator('button').evaluateAll((bs) => bs.map((b) => b.innerText.trim().split('\n')[0]).filter((t) => t && !/^\p{Extended_Pictographic}/u.test(t)));
  rec('[beta] menu: Responder, Copiar texto, Denunciar, Cancelar', JSON.stringify(acoes) === JSON.stringify(['Responder', 'Copiar texto', 'Denunciar', 'Cancelar']), acoes);
  await foto(page, 'beta-menu');
  await menu(page).getByRole('button', { name: 'Reagir 🔥' }).click();
  await page.waitForTimeout(800);
  rec('[beta] reagir 🔥 cria o chip "🔥 1" e grava na tabela', (await page.locator(`#tvmsg-${uid(2)} [data-reacao="🔥"]`).innerText().catch(() => '')).trim() === '🔥 1' && sb.pedidos.reacoes.some((r) => r.emoji === '🔥'), sb.pedidos.reacoes);
  await page.locator(`#tvmsg-${uid(2)} [data-reacao="🔥"]`).click();
  await page.waitForTimeout(700);
  rec('[beta] tocar no chip tira a reação (POST /api/tv/reacoes/tirar)', srv.tirar.length === 1 && srv.tirar[0].emoji === '🔥', srv.tirar);
  await segurar(page, 3);
  await menu(page).getByRole('button', { name: 'Denunciar' }).click();
  await page.waitForTimeout(700);
  const conf = folha(page, 'Denunciar mensagem');
  rec('[beta] Denunciar pede confirmação', await conf.isVisible().catch(() => false), null);
  await foto(page, 'beta-denunciar');
  await conf.getByRole('button', { name: 'Denunciar' }).click();
  await page.waitForTimeout(900);
  rec('[beta] confirmar manda o POST /api/tv/chat/denunciar', srv.denunciar.length === 1 && srv.denunciar[0].mensagemId === uid(3), srv.denunciar);
  rec('[beta] 0 erro de console (sala)', erros.length === 0, erros.slice(0, 3));
  await ctx.close();
}
for (const [nome, largura, altura, layout] of [['deitado', 844, 390, 'deitado'], ['coluna', 1300, 800, 'coluna']]) {
  // ---- 4. formas da sala
  const { page, ctx, erros } = await abrir(browser, { versao: 'beta', aoVivo: true, largura, altura });
  await entrarNaSala(page);
  rec(`[beta] sala ${nome}: data-layout=${layout}, chat e vídeo à vista, sem rolagem lateral`, (await page.locator('[data-sala-beta]').getAttribute('data-layout')) === layout && await visivel(page, '[data-chat-beta]') && await visivel(page, '[data-video-sala]') && (await sobra(page)) <= 0, await page.locator('[data-sala-beta]').getAttribute('data-layout'));
  if (layout === 'coluna') {
    await chipSala(page, 'Participantes').click();
    await page.waitForTimeout(600);
    rec('[beta] coluna: item da fileira troca o conteúdo da coluna (sem folha) e "‹ Chat" volta', await tem(page, '[data-secao-coluna]') && !(await folhaAberta(page, 'Participantes')), null);
    await page.locator('[data-voltar-chat]').click();
    await page.waitForTimeout(500);
    rec('[beta] coluna: volta ao chat', await visivel(page, '[data-chat-beta]'), null);
  }
  await foto(page, `beta-sala-${nome}`);
  rec(`[beta] 0 erro de console (${nome})`, erros.length === 0, erros.slice(0, 3));
  await ctx.close();
}

{
  // ---- 7. Início › Para você: "Ao vivo" pela sala (M7)
  const casos = [
    // linha row_10 com ao_vivo (janela de 6 h), mas a sala diz que nada está no ar
    { nome: 'linha ao vivo, sala fora do ar', grade: { ...GRADE_ABA, data: GRADE_ABA.data.map((p) => ({ ...p, ao_vivo: p.id === 'row_10' })), sala: { ...SEM_NO_AR.sala } }, esperado: null },
    // sala no ar em row_11 (linha sem ao_vivo); row_10 ainda marcada ao vivo na grade
    { nome: 'sala no ar em outro programa', grade: { ...GRADE_ABA, data: GRADE_ABA.data.map((p) => ({ ...p, ao_vivo: p.id === 'row_10', espectadores: p.id === 'row_11' ? 830 : p.espectadores })), sala: { programaId: 'row_11', grupoChave: '01/12/2026|VMA 2026 · Cerimônia', aoVivo: true, proximo: null } }, esperado: /Ao vivo:\s*VMA 2026 · Cerimônia · 830/ },
  ];
  for (const c of casos) {
    const srv = servidor();
    srv.dados['/api/tv/programas'] = () => c.grade;
    const { page, ctx, erros } = await abrir(browser, { versao: 'beta', srv });
    await page.goto(BASE + '/');
    await page.locator('[data-secao]').first().waitFor({ timeout: 30000 });
    await page.waitForTimeout(2500);
    const faixa = await page.locator('[data-secao="aoVivo"]').innerText().catch(() => null);
    const ok = c.esperado == null ? faixa == null || !/Ao vivo:/.test(faixa) : !!faixa && c.esperado.test(faixa.replace(/\s+/g, ' '));
    rec(`[beta] Início › Para você: Ao vivo pela sala (${c.nome})`, ok, faixa);
    rec(`[beta] 0 erro de console (Início, ${c.nome})`, erros.length === 0, erros.slice(0, 3));
    await foto(page, `beta-inicio-ao-vivo-${c.esperado ? 'sala' : 'sem'}`);
    await ctx.close();
  }
}

// ================================================================ VERSÃO ANTERIOR
{
  const { page, ctx, erros, srv } = await abrir(browser, { versao: 'anterior' });
  await page.goto(BASE + '/tv');
  await page.waitForTimeout(3000);
  rec('[anterior] /tv sem aba nova, calendário, galeria nem sino Lembrar', !(await tem(page, '[data-aba-empire-tv]')) && !(await tem(page, '[data-calendario-tv]')) && !(await tem(page, '[data-galeria-rc]')) && !(await tem(page, '[data-sino-lembrar]')), null);
  await foto(page, 'anterior-tv');
  await page.goto(BASE + '/');
  await page.waitForTimeout(2500);
  rec('[anterior] Início sem sino Lembrar', !(await tem(page, '[data-sino-lembrar]')), null);
  // sino: painel de sempre (marca como lidas), URL não muda
  const sinoAnt = page.locator('button[aria-label$="notificações não lidas"]').first();
  await sinoAnt.waitFor({ timeout: 30000 });
  const hAnt = await hist(page);
  await sinoAnt.click();
  await page.waitForTimeout(900);
  rec('[anterior] sino abre o painel de sempre (URL e histórico iguais, sem tela Notificações)', (await page.locator('button[aria-label="Configurar notificações"]').count()) === 1 && (await loc(page)) === '/' && (await hist(page)) === hAnt && !(await tem(page, '[data-notificacoes-beta]')), { url: await loc(page) });
  await foto(page, 'anterior-sino');
  await page.goto(BASE + '/notificacoes');
  await page.waitForTimeout(2500);
  rec('[anterior] /notificacoes volta ao Início', (await loc(page)) === '/' && !(await tem(page, '[data-notificacoes-beta]')), await loc(page));
  rec('[anterior] 0 erro de console (aba, início, sino)', erros.length === 0, erros.slice(0, 3));
  await ctx.close();
}
{
  const { page, ctx, erros, srv } = await abrir(browser, { versao: 'anterior', aoVivo: true });
  await entrarNaSala(page);
  rec('[anterior] sala de antes: sem data-sala-beta, chat compacto nem faixa nova', !(await tem(page, '[data-sala-beta]')) && !(await tem(page, '[data-chat-beta]')) && !(await tem(page, '[data-faixa-programa]')), null);
  rec('[anterior] sem chip de reação (só o chat de antes)', !(await tem(page, '[data-reacao]')), null);
  await foto(page, 'anterior-sala');
  await segurar(page, 2);
  const copiar = page.getByRole('menuitem', { name: 'Copiar texto' });
  let aberto = await copiar.isVisible().catch(() => false);
  if (!aberto) { // sem toque longo pelo roteiro? botão direito abre o mesmo menu de antes
    const r = await page.locator(`#tvmsg-${uid(2)}`).boundingBox();
    await page.mouse.click(r.x + 40, r.y + 10, { button: 'right' });
    await page.waitForTimeout(600);
    aberto = await copiar.isVisible().catch(() => false);
  }
  rec('[anterior] o menu de antes (Responder / Copiar texto) abre, SEM reações e SEM Denunciar', aberto && await page.getByRole('menuitem', { name: 'Responder' }).isVisible() && !(await tem(page, '[data-menu-reacoes]')) && (await page.getByText('Denunciar', { exact: true }).count()) === 0, { aberto });
  await foto(page, 'anterior-menu');
  rec('[anterior] nada novo foi pedido (0 denúncia, 0 reação)', srv.denunciar.length === 0 && srv.tirar.length === 0, null);
  rec('[anterior] 0 erro de console (sala)', erros.length === 0, erros.slice(0, 3));
  await ctx.close();
}

await browser.close();
const falhas = resultados.filter((r) => !r.ok);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} OK`);
if (falhas.length) { console.log('FALHARAM:'); for (const f of falhas) console.log(' -', f.nome, JSON.stringify(f.extra)); process.exit(1); }
