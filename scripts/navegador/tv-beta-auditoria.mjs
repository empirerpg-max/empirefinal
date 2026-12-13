// Auditoria UX da Empire TV no BETA (roteiro fixo; nasceu da sonda da Task 16 da fase 1d).
//
// Mede, em 320, 390 e 1300 px (aba Início › Empire TV, sala, sala com a folha Participantes, menu
// da mensagem e Notificações) e DEITADO (844×390 e 667×375, sala):
//   1. alvos de toque < 44 px (o tamanho EFETIVO: a área que o dedo acerta, medida por elementFromPoint
//      a partir do centro; as áreas invisíveis de 44 px dos botões do vídeo e dos chips contam);
//   2. texto abaixo do contraste AA (4,5:1; 3:1 para texto grande);
//   3. rolagem lateral da página;
//   4. texto cortado com "…" (text-overflow: ellipsis com conteúdo maior que a caixa), o que inclui abas.
//
// PENDÊNCIAS JÁ ACEITAS (docs/beta-fundacoes.md, "Auditoria UX/UI da 1d") entram como EXCEÇÕES NOMEADAS
// abaixo: o roteiro passa hoje e reprova qualquer item NOVO. Uma exceção que deixou de acontecer só gera
// AVISO (apague-a da lista quando resolver de vez). Acrescentar exceção = decisão do dono, não do construtor.
//
// Dados simulados (comum.mjs): admin, grade com a sala fixa, chat do Supabase simulado, notificações.
// Uso: bun run build && (servidor em BASE, padrão http://localhost:8799)
//      node scripts/navegador/tv-beta-auditoria.mjs   (opcional BASE=..., FOTOS=<pasta>)

import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { DADOS_MEDIR } from './medir-pedidos.mjs';
import { dadosDaTela } from './dados-editor-2-3.mjs';
import { DADOS_SOCIAL } from './dados-social-4.mjs';
import { DADOS_SOCIAL_4B } from './dados-social-4b.mjs';
import { DADOS_SOCIAL_EXPLORAR } from './dados-social-explorar.mjs';
import { DADOS as DADOS_IMPRENSA } from './dados-imprensa-4.mjs';
import { carregarPlaywright, abrirPagina, loginFalso, coletarErros, instalarRotas, estadoBeta, simularChatSupabase, simularFotosLook, DADOS_PADRAO, DADOS_INICIO, DADOS_TV_ABA, USUARIOS, BASE_PADRAO } from './comum.mjs';

const BASE = BASE_PADRAO;
const FOTOS = process.env.FOTOS || '';
// TELAS=folha-filtros,genero roda só essas telas novas (para investigar); sem ela roda tudo.
const TELAS = (process.env.TELAS || '').split(',').filter(Boolean);
if (FOTOS) mkdirSync(FOTOS, { recursive: true });

// ---- exceções aceitas (cada uma com o motivo e onde está documentada)
/** @type {{ id: string, motivo: string, vale: (a: {tipo:'alvo'|'corte', tela:string, w:number, n:string, largura:number, alto?:number, larg?:number}) => boolean }[]} */
const EXCECOES = [
  { id: 'calendario-320', motivo: 'dias do calendário 40×44 em 320 px (7×44 não cabe em 280 úteis; aceito)',
    vale: (a) => a.tipo === 'alvo' && a.tela === 'aba' && a.w === 320 && /^(Domingo|Segunda|Terça|Quarta|Quinta|Sexta|Sábado), \d+ de /.test(a.n) && a.larg >= 40 && a.alto >= 44 },
  { id: 'campo-mensagem-40', motivo: 'campo "Mensagem" com 40 px de altura (campo de texto)',
    vale: (a) => a.tipo === 'alvo' && a.n === 'Mensagem do chat' && a.alto >= 40 },
  { id: 'responder-so-mouse', motivo: '"Responder" por botão de 24 px só no computador com mouse (≥ 1024 px); no celular responde-se arrastando',
    vale: (a) => a.tipo === 'alvo' && a.n === 'Responder' && a.w >= 1024 && a.larg >= 24 && a.alto >= 24 },
  { id: 'apoio-cartao-320', motivo: 'linha de apoio do cartão da aba ("Próximo: … · 01/12 21:30") corta em "…" a 320 px',
    vale: (a) => a.tipo === 'corte' && a.tela === 'aba' && a.w === 320 && /Próximo:/.test(a.n) },
];

// ---- dados simulados
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TIPO = 'EVENTOS OFICIAIS, PREMIAÇÕES, SUPERBOWL';
const GA = DADOS_TV_ABA['/api/tv/programas'];
const SEM = { ...GA, data: GA.data.map((p) => ({ ...p, ao_vivo: false })), sala: { programaId: 'row_11', grupoChave: null, aoVivo: false, proximo: { programaId: 'row_11', titulo: 'VMA 2026 · Cerimônia', data: '01/12/2026', horario: '21:30' } } };
const GS = [{ id: 'row_10', titulo: 'Red Carpet do VMA', categoria: 'Premiações', tipo_evento: TIPO, ao_vivo: true, finalizado: false, espectadores: 1214, data: '01/12/2026', horario: '20:00', stream_url: '' }];
const SALA = { programaId: 'row_10', grupoChave: 'x', aoVivo: true, proximo: null };
const N = (id, evento, e = {}) => ({ id, autorNome: 'Bia Kalli', tipoMedia: 'musica', tituloMedia: 'Ruído Branco', topicId: 'T' + id, comentario: 'Que faixa!', data: 'há 5 min', lida: false, evento, ...e });
const NOT = [N('n1', 'comentario_forum'), N('n2', 'curtida_social', { autorNome: 'Oruã', tipoMedia: 'social', tituloMedia: 'Foto do show', comentario: '' }), N('n3', 'comentario_social', { comentario: 'Linda!' }), N('n4', 'reporte_beta', { tituloMedia: '/', comentario: 'quebrou' }), N('n5', 'denuncia_tv', { lida: true, tituloMedia: 'Mensagem ofensiva' }), N('n6', 'lembrete_tv', { lida: true, tituloMedia: 'VMA 2026 · Cerimônia', comentario: 'começa às 21:30' })];
const eu = USUARIOS.jogador;
const mensagens = () => {
  const t0 = Date.now() - 60000;
  const l = (n, a, i, t) => ({ id: uid(n), programa_id: 'sala-empire-tv', user_name: a, user_id: i, user_photo: null, text: t, reply_to: null, created_at: new Date(t0 + n * 5000).toISOString() });
  return [l(1, 'Oruã', 'u1', 'o vestido da Nova tá surreal'), l(2, 'Bia Kalli', 'u2', 'KAI CHEGOU 😱'), l(3, 'Lumi Ray', 'u3', 'alguém sabe a ordem das apresentações?'), l(4, eu.nome, eu.id, 'minha mensagem aqui')];
};

// ---- a sonda (roda dentro da página)
const SONDA = (opts = {}) => {
  const lum = (r, g, b) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const pc = (s) => { const m = s.match(/rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,/ ]+([\d.]+))?/); return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null; };
  const fundo = (el) => { const pilha = []; for (let e = el; e; e = e.parentElement) { const b = pc(getComputedStyle(e).backgroundColor); if (b && b[3] > 0) { pilha.push(b); if (b[3] >= 1) break; } } let base = [10, 10, 20]; for (const b of pilha.reverse()) base = base.map((v, i) => (i < 3 ? v * (1 - b[3]) + b[i] * b[3] : v)); return base; };
  const out = { alvos: [], contraste: [], cortes: [], lateral: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
  const nome = (el) => (el.getAttribute('aria-label') || el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40) || el.tagName;
  // Tamanho EFETIVO do alvo: até onde, a partir do centro, o dedo ainda acerta o próprio elemento.
  const efetivo = (el) => {
    const r = el.getBoundingClientRect();
    const cx = Math.min(Math.max(r.left + r.width / 2, 0.5), innerWidth - 0.5), cy = Math.min(Math.max(r.top + r.height / 2, 0.5), innerHeight - 0.5);
    // Chips de reação vizinhos dividem a emenda entre si (revisão T1-2): o chip vale com a fileira
    // inteira (o roteiro tv-beta-chat F confere a largura de cada chip separadamente).
    const fileiraChips = el.closest('[data-reacoes]');
    const acerta = (x, y) => { const h = document.elementFromPoint(x, y); return !!h && (h === el || el.contains(h) || (!!fileiraChips && fileiraChips.contains(h) && !!h.closest('[data-reacao]'))); };
    if (!acerta(cx, cy)) return null; // coberto por outra camada (menu, folha): não é alvo agora
    const varre = (dx, dy) => { let d = 0; while (d < 80 && acerta(cx + dx * (d + 0.5), cy + dy * (d + 0.5))) d += 0.5; return d; };
    return { larg: varre(-1, 0) + varre(1, 0), alto: varre(0, -1) + varre(0, 1) };
  };
  for (const el of document.querySelectorAll('button,a[href],[role=button],input,textarea,[role=menuitem]')) {
    if (!vis(el)) continue;
    let e = efetivo(el);
    // Telas novas: um alvo cortado pela barra fixa na dobra da tela (rolagem 0) não é alvo pequeno: rola até o meio e mede de novo.
    if (e && opts.centralizar && (e.larg < 43.5 || e.alto < 43.5)) { el.scrollIntoView({ block: 'center', inline: 'nearest' }); e = efetivo(el) || e; }
    if (!e) continue;
    if (e.larg < 43.5 || e.alto < 43.5) out.alvos.push({ n: nome(el), larg: Math.round(e.larg), alto: Math.round(e.alto) });
  }
  for (const el of document.querySelectorAll('body *')) {
    if (!vis(el)) continue;
    const cs = getComputedStyle(el);
    // Corte com "…": vale também para caixa cujo texto está em filhos (<span>), por isso usa innerText.
    // (scrollWidth/clientWidth são inteiros e não pegam a sobra de ~0,5 px, que já basta para o navegador pôr o "…"; o Range mede o texto inteiro, fracionário.)
    if (cs.textOverflow === 'ellipsis') {
      const rg = document.createRange(); rg.selectNodeContents(el);
      const inteiro = rg.getBoundingClientRect().width; // fracionário (scrollWidth é inteiro e arredonda para cima)
      // clientWidth é inteiro (arredonda): a caixa de verdade é o getBoundingClientRect (fracionário).
      if (inteiro > el.getBoundingClientRect().width + 0.3) out.cortes.push({ n: (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40), sw: inteiro, cw: el.getBoundingClientRect().width });
    }
    const txt = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
    if (!txt) continue;
    const fg = pc(cs.color); if (!fg) continue;
    const bg = fundo(el); const a = fg[3];
    const f = [0, 1, 2].map((i) => fg[i] * a + bg[i] * (1 - a));
    const L1 = lum(...f), L2 = lum(...bg); const cr = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const px = parseFloat(cs.fontSize), negrito = +cs.fontWeight >= 700; const grande = px >= 24 || (px >= 18.66 && negrito);
    if (cr < (grande ? 3 : 4.5) && cs.opacity !== '0') out.contraste.push({ t: txt.slice(0, 30), cr: +cr.toFixed(2), px });
  }
  return out;
};

const resultados = [];
function rec(nome, ok, extra) {
  resultados.push({ nome, ok: !!ok, extra });
  console.log(`${ok ? 'OK  ' : 'FALHA'} ${nome}${ok ? '' : '  ' + JSON.stringify(extra)}`);
}

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
const erros = [];
async function abrir(w, h, tipo) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', hasTouch: true });
  await loginFalso(ctx, { perfil: 'admin' });
  const page = await ctx.newPage();
  await page.clock.setFixedTime('2026-12-01T15:00:00Z');
  page.estado = estadoBeta({ modo: 'todos', versao: 'beta' });
  coletarErros(page, BASE, erros);
  await instalarRotas(page, BASE, {
    ...DADOS_PADRAO, ...DADOS_INICIO, ...DADOS_TV_ABA,
    '/api/tv/programas': () => (tipo === 'aba' ? SEM : { success: true, kick: {}, data: GS, sala: SALA }),
    '/api/tv/presenca': (r) => (r.method() === 'POST' ? { ok: true } : { success: true, data: [{ telegram_id: 'x', nome: 'João', watched_seconds: 1500, percentual: 62 }] }),
    '/api/tv/enquetes': { ok: true, enquetes: [] },
    '/api/tv/lembretes': { ok: true, lembretes: [] },
    '/api/tv/red-carpet': { success: true, data: [{ ...DADOS_TV_ABA['/api/tv/red-carpet/galeria'].grupos[0].posts[0], programaId: 'row_10' }] },
    '/api/notificacoes': { success: true, data: { items: NOT, unreadCount: 4 } },
  });
  await simularChatSupabase(page, { mensagens: mensagens(), reacoes: [{ mensagem_id: uid(2), user_id: 'u9', emoji: '❤️' }, { mensagem_id: uid(2), user_id: 'u8', emoji: '🔥' }], usuarioId: eu.id });
  await simularFotosLook(page);
  return { page, ctx };
}
const entrarNaSala = async (page) => {
  await page.goto(BASE + '/tv');
  const b = page.getByRole('button', { name: /Assistir agora|Entrar na sala/ }).first();
  await b.waitFor({ timeout: 30000 });
  await b.click();
  await page.locator('[id^="tvmsg-"]').first().waitFor({ timeout: 15000 });
};

const usadas = new Map(EXCECOES.map((e) => [e.id, 0]));
function julgar(tela, w, v) {
  const novos = [];
  const aceitas = [];
  for (const a of v.alvos.map((x) => ({ ...x, tipo: 'alvo' })).concat(v.cortes.map((x) => ({ ...x, tipo: 'corte' })))) {
    const ex = EXCECOES.find((e) => e.vale({ ...a, tela, w }));
    if (ex) { usadas.set(ex.id, usadas.get(ex.id) + 1); aceitas.push(ex.id); } else novos.push(a);
  }
  const alvosNovos = novos.filter((a) => a.tipo === 'alvo'), cortesNovos = novos.filter((a) => a.tipo === 'corte');
  const nome = `${tela} ${w}px`;
  rec(`${nome}: alvos de toque ≥ 44 px (fora das exceções aceitas)`, alvosNovos.length === 0, alvosNovos);
  rec(`${nome}: nenhum texto cortado com "…" (abas incluídas; fora das exceções)`, cortesNovos.length === 0, cortesNovos);
  rec(`${nome}: texto com contraste AA`, v.contraste.length === 0, v.contraste.slice(0, 8));
  rec(`${nome}: sem rolagem lateral`, v.lateral <= 0, v.lateral);
}

for (const w of (TELAS.length ? [] : [320, 390, 1300])) {
  const h = w >= 1000 ? 800 : 760;
  for (const tela of ['aba', 'sala', 'notificacoes', 'menu']) {
    const { page, ctx } = await abrir(w, h, tela === 'aba' ? 'aba' : 'sala');
    try {
      if (tela === 'aba') {
        await page.goto(BASE + '/tv');
        await page.locator('[data-cartao-sala]').first().waitFor({ timeout: 30000 });
      } else if (tela === 'notificacoes') {
        await page.goto(BASE + '/');
        await page.waitForTimeout(2000);
        await page.goto(BASE + '/');
        const s = page.locator('header button[aria-label$="notificações não lidas"]').first();
        await s.waitFor({ timeout: 30000 });
        await s.click();
        await page.locator('[data-notificacoes-beta]').waitFor();
      } else {
        await entrarNaSala(page);
      }
      await page.waitForTimeout(1200);
      if (tela === 'menu') {
        // segurar a mensagem 650 ms abre o menu (ActionSheet)
        await page.evaluate(async (id) => {
          const el = document.getElementById(id);
          const a = el.querySelector('span.min-w-0') || el;
          const r = a.getBoundingClientRect();
          const ev = (t) => a.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 11, pointerType: 'touch', isPrimary: true, clientX: r.left + 30, clientY: r.top + 8 }));
          ev('pointerdown');
          await new Promise((x) => setTimeout(x, 650));
          ev('pointerup');
        }, `tvmsg-${uid(3)}`);
        await page.waitForTimeout(800);
        rec(`menu ${w}px: o menu da mensagem abriu`, (await page.getByRole('dialog').count()) >= 1, null);
      }
      if (FOTOS) await page.screenshot({ path: join(FOTOS, `auditoria-${tela}-${w}.png`) });
      julgar(tela, w, await page.evaluate(SONDA));
      if (tela === 'sala') {
        // folha Participantes (em 1300 é a coluna)
        await page.locator('[data-fileira-sala] button', { hasText: 'Participantes' }).first().click({ timeout: 4000 }).catch(() => {});
        await page.waitForTimeout(800);
        if (FOTOS) await page.screenshot({ path: join(FOTOS, `auditoria-participantes-${w}.png`) });
        julgar('participantes', w, await page.evaluate(SONDA));
      }
    } catch (e) {
      rec(`${tela} ${w}px: abriu a tela`, false, String(e).slice(0, 200));
    }
    await ctx.close();
  }
}
// Deitado (celular): só a sala.
for (const [w, h] of (TELAS.length ? [] : [[844, 390], [667, 375]])) {
  const { page, ctx } = await abrir(w, h, 'sala');
  try {
    await entrarNaSala(page);
    await page.waitForTimeout(1200);
    rec(`deitado ${w}×${h}: a sala está deitada`, (await page.locator('[data-sala-beta]').getAttribute('data-layout')) === 'deitado', null);
    if (FOTOS) await page.screenshot({ path: join(FOTOS, `auditoria-deitado-${w}.png`) });
    julgar('deitado', w, await page.evaluate(SONDA));
  } catch (e) {
    rec(`deitado ${w}×${h}: abriu a sala`, false, String(e).slice(0, 200));
  }
  await ctx.close();
}

// ---- Telas novas da fase 2+3 (Charts, Catálogo, Fórum e as folhas Compartilhar e Filtros).
// Mesmos limites e a MESMA lista de exceções (nenhuma exceção nova para estas telas).
const ABAS_CHARTS = ['live', 'hot100', 'paradas', 'spotify', 'apple', 'youtube', 'albums', 'sales'];
// ⋯ de um post do Beta → item do menu → espera a tela/folha nova E a SAÍDA do menu. A auditoria mede tela
// assentada: sem esperar o menu sair, a sonda pega a folha no meio da animação de saída (no deitado ela ainda
// aparece metade cortada e vira "alvo de 28 px" que não existe depois).
async function abrirPeloMenuDoPost(page, id, rotulo, seletorNovo) {
  const cartao = page.locator(`article[data-post-id="${id}"]`);
  await cartao.waitFor({ timeout: 8000 });
  await cartao.scrollIntoViewIfNeeded();
  await cartao.getByRole('button', { name: 'Mais opções' }).click();
  await page.getByRole('dialog', { name: 'Opções do post' }).waitFor({ timeout: 8000 });
  await page.getByRole('dialog', { name: 'Opções do post' }).getByRole('button', { name: rotulo }).click();
  await page.locator(seletorNovo).waitFor({ timeout: 8000 });
  await page.getByRole('dialog', { name: 'Opções do post' }).waitFor({ state: 'detached', timeout: 8000 });
  await page.waitForTimeout(600);
}

const TELAS_NOVAS = [
  ...ABAS_CHARTS.map((t) => ({ nome: `charts-${t}`, url: t === 'live' ? '/charts' : `/charts?tab=${t}` })),
  { nome: 'empire-play-inicio', url: '/empire-play' },
  { nome: 'empire-play-buscar', url: '/empire-play/buscar' },
  { nome: 'empire-play-biblioteca', url: '/empire-play/biblioteca' },
  { nome: 'genero', url: '/empire-play/genero/Pop' },
  { nome: 'forum', url: '/empire-play/forum' },
  { nome: 'folha-compartilhar', url: '/charts?tab=spotify', abrirFolha: async (page) => {
    await page.locator('[data-lista-chart] > [role=button]').nth(1).getByLabel('Opções').click();
    await page.getByRole('button', { name: 'Compartilhar' }).first().click();
    await page.locator('[data-cartao-canvas]').waitFor({ timeout: 6000 });
    await page.waitForTimeout(1500);
  } },
  // Task 16: página do lançamento (link direto), o ⋯ e a janela "Avaliar & Comentar".
  ...['musicas', 'albuns', 'videos'].map((a) => ({ nome: `lancamento-${a}`, url: `/empire-play/forum?tab=${a}&id=abc`, abrirFolha: async (page) => {
    await page.locator('[data-tela="lancamento"] [data-comentario]').first().waitFor({ timeout: 8000 });
    await page.waitForTimeout(800);
  } })),
  // Letra de uma faixa aberta (álbum) e o visualizador do encarte (Task 20): mesmos limites, sem exceção.
  { nome: 'lancamento-album-letra', url: '/empire-play/forum?tab=albuns&id=abc', abrirFolha: async (page) => {
    await page.locator('[data-tela="lancamento"] [data-comentario]').first().waitFor({ timeout: 8000 });
    await page.getByRole('button', { name: /^Letra de / }).first().click();
    await page.waitForTimeout(800);
  } },
  { nome: 'lancamento-album-encarte', url: '/empire-play/forum?tab=albuns&id=abc', abrirFolha: async (page) => {
    await page.locator('[data-tela="lancamento"] [data-comentario]').first().waitFor({ timeout: 8000 });
    const mini = page.locator('[data-encarte-pagina]').first();
    await mini.scrollIntoViewIfNeeded(); await mini.click();
    await page.getByText(/Encarte · 1\//).waitFor({ timeout: 6000 });
    await page.waitForTimeout(800);
  } },
  { nome: 'folha-menu-lancamento', url: '/empire-play/forum?tab=albuns&id=abc', abrirFolha: async (page) => {
    await page.locator('[data-tela="lancamento"] [data-comentario]').first().waitFor({ timeout: 8000 });
    await page.getByRole('button', { name: 'Mais opções' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Excluir tópico' }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(1000);
  } },
  { nome: 'folha-avaliar', url: '/empire-play/forum?tab=musicas&id=abc', abrirFolha: async (page) => {
    await page.locator('[data-tela="lancamento"] [data-comentario]').first().waitFor({ timeout: 8000 });
    await page.locator('[data-inv="TP-10"]').click();
    await page.getByRole('radio', { name: 'Sem avaliação' }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(1000);
  } },
  // Task 18: Meus lançamentos (lista, a aba Pre-save com a Gestão de hoje dentro, e a folha Publicar faixa).
  { nome: 'meus-lancamentos', url: '/meus-lancamentos', abrirFolha: async (page) => {
    await page.locator('[data-linha-edicao]').first().waitFor({ timeout: 8000 });
    await page.waitForTimeout(600);
  } },
  // A aba Pre-save traz a Gestão Pre save de hoje (corrigida na Task 22: alvos 44 px, contraste, sem corte com "…").
  { nome: 'meus-lancamentos-presave', url: '/meus-lancamentos', abrirFolha: async (page) => {
    await page.getByRole('group', { name: 'Categoria' }).getByRole('button', { name: 'Pre-save' }).click();
    await page.getByText('Gestão Pre save').first().waitFor({ timeout: 8000 });
    await page.waitForTimeout(1200);
  } },
  { nome: 'folha-publicar-faixa', url: '/meus-lancamentos', abrirFolha: async (page) => {
    await page.getByRole('button', { name: /^Publicar Faixa Pendente/ }).click();
    await page.locator('[data-folha="publicar-faixa"]').waitFor({ timeout: 6000 });
    await page.waitForTimeout(1000);
  } },
  // Task 19: o editor de lançamento (música, álbum, vídeo) e as folhas dele.
  ...[['musica', 'musicas', 'Vidro Quebrado'], ['album', 'albuns', 'Prisma'], ['video', 'videos', 'Clipe Teste']].map(([n, cat, titulo]) => ({ nome: `editor-${n}`, url: '/meus-lancamentos', dados: true, abrirFolha: async (page) => {
    if (cat !== 'musicas') await page.getByRole('group', { name: 'Categoria' }).getByRole('button', { name: cat === 'albuns' ? /^Álbuns$/ : /^Vídeos$/ }).click();
    await page.getByRole('button', { name: `Editar ${titulo}` }).click();
    await page.locator('[data-tela="editor-lancamento"]').waitFor({ timeout: 8000 });
    if (cat === 'albuns') await page.getByText('Faixa Um', { exact: true }).waitFor({ timeout: 8000 });
    await page.waitForTimeout(1200);
  } })),
  { nome: 'folha-editor-titulo', url: '/meus-lancamentos', dados: true, abrirFolha: async (page) => {
    await page.getByRole('button', { name: 'Editar Vidro Quebrado' }).click();
    await page.getByRole('button', { name: 'Editar título' }).click();
    await page.locator('[data-folha="titulo"]').waitFor({ timeout: 6000 });
    await page.waitForTimeout(1000);
  } },
  { nome: 'folha-editor-adicionar-faixa', url: '/meus-lancamentos', dados: true, abrirFolha: async (page) => {
    await page.getByRole('group', { name: 'Categoria' }).getByRole('button', { name: /^Álbuns$/ }).click();
    await page.getByRole('button', { name: 'Editar Prisma' }).click();
    await page.getByRole('button', { name: 'Adicionar faixa' }).click();
    await page.locator('[data-folha="adicionar-faixa"]').waitFor({ timeout: 6000 });
    await page.waitForTimeout(1000);
  } },
  // Fase 4 (Task 9-11): o Social do Beta (feed, o ⋯ do post, os comentários, o filtro de redes e o "Interagindo como"). Sem exceção nova.
  { nome: 'social', url: '/social', dados: 'social', abrirFolha: async (page) => {
    await page.locator('article[data-post-id]').first().waitFor({ timeout: 8000 });
    await page.waitForTimeout(800);
  } },
  { nome: 'social-menu-post', url: '/social', dados: 'social', abrirFolha: async (page) => {
    await page.locator('article[data-post-id]').first().getByRole('button', { name: 'Mais opções' }).click();
    await page.getByText('Opções do post').waitFor({ timeout: 6000 });
    await page.waitForTimeout(1000);
  } },
  { nome: 'social-comentarios', url: '/social', dados: 'social', abrirFolha: async (page) => {
    await page.locator('article[data-post-id]').first().getByRole('button', { name: 'Comentários' }).click();
    await page.waitForTimeout(1500);
  } },
  { nome: 'social-explorar', url: '/social', dados: 'explorar', abrirFolha: async (page) => {
    await page.locator('[data-explorar]').click();
    await page.locator('[role="dialog"][aria-label="Explorar"] [data-grade-explorar] [data-tile]').first().waitFor({ timeout: 6000 });
    await page.waitForTimeout(1000);
  } },
  { nome: 'social-interagir-como', url: '/social', dados: 'social', abrirFolha: async (page) => {
    await page.locator('[data-interagindo-como]').click();
    await page.waitForTimeout(1200);
  } },
  // Fase 4b: o desenho da fusão — as duas densidades do cartão, a grade alta, o perfil único, a folha de
  // curtidas reais e a tela do post. Sem exceção nova (exceção nova no Social é decisão do dono).
  { nome: 'social-cartao-alta', url: '/social', dados: 'social4b', abrirFolha: async (page) => {
    await page.locator('article[data-post-id="b1"][data-densidade="alta"]').waitFor({ timeout: 8000 });
    await page.waitForTimeout(900);
  } },
  { nome: 'social-cartao-rente', url: '/social', dados: 'social4b', abrirFolha: async (page) => {
    const c = page.locator('article[data-post-id="b3"][data-densidade="rente"]');
    await c.waitFor({ timeout: 8000 });
    await c.scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);
  } },
  { nome: 'social-grade-midia', url: '/social', dados: 'social4b', abrirFolha: async (page) => {
    await page.getByRole('button', { name: 'Tá na Mídia', exact: true }).click();
    await page.locator('[data-grade-alta] [data-tile]').first().waitFor({ timeout: 8000 });
    await page.waitForTimeout(900);
  } },
  { nome: 'social-perfil-unico', url: '/social/perfil/Kai%20Moreau?rede=Instagram', dados: 'social4b', abrirFolha: async (page) => {
    await page.locator('main[data-tela="social-perfil"] [data-capa]').waitFor({ timeout: 8000 });
    await page.waitForTimeout(900);
  } },
  { nome: 'social-curtidas-reais', url: '/social', dados: 'social4b', abrirFolha: async (page) => {
    await abrirPeloMenuDoPost(page, 'b1', /Quem curtiu de verdade/, '[role="dialog"][aria-label="Quem curtiu de verdade"]');
  } },
  { nome: 'social-tela-post', url: '/social', dados: 'social4b', abrirFolha: async (page) => {
    await abrirPeloMenuDoPost(page, 'b1', /Abrir o post/, '[data-tela-post]');
  } },
  // Fase 4 (Task 16-17): a Imprensa no Beta (News, Revistas, Entrevistas, Forbes, a News e as folhas dela). Sem exceção nova.
  // Metacritic e Empirefork (conteúdo antigo reaproveitado, corrigido só no visual/toque pela R14) entram como as demais.
  ...[['news', 'News'], ['revistas', 'Revistas'], ['entrevistas', 'Entrevistas'], ['forbes', 'Forbes'], ['metacritic', 'Metacritic'], ['empirefork', 'Empirefork']].map(([id, rotulo]) => ({ nome: `imprensa-${id}`, url: `/acervo?aba=${rotulo}`, dados: 'imprensa', abrirFolha: async (page) => {
    await page.waitForTimeout(1200);
  } })),
  { nome: 'imprensa-news-leitura', url: '/acervo?aba=News', dados: 'imprensa', abrirFolha: async (page) => {
    await page.locator('[data-news="nw-1"] button').first().click();
    await page.waitForTimeout(1200);
  } },
  { nome: 'imprensa-news-editor', url: '/acervo?aba=News', dados: 'imprensa', abrirFolha: async (page) => {
    await page.getByRole('button', { name: 'Publicar notícia' }).click();
    await page.waitForTimeout(1200);
  } },
  { nome: 'imprensa-revista', url: '/acervo?aba=Revistas', dados: 'imprensa', abrirFolha: async (page) => {
    await page.getByText('Rolling Empire · Nov').first().click();
    await page.waitForTimeout(1200);
  } },
  { nome: 'folha-filtros', url: '/empire-play/forum', abrirFolha: async (page) => {
    await page.locator('[data-inv="FO-4"]').click();
    await page.locator('[data-inv="FO-5"]').waitFor({ timeout: 6000 });
    await page.waitForTimeout(1200);
  } },
];
// O wrangler local reinicia sozinho de tempos em tempos (laco.sh): uma navegação recusada ganha até 4 tentativas antes de valer como falha.
async function irPara(page, url, opcoes) {
  for (let vez = 1; ; vez++) {
    try { return await page.goto(url, opcoes); } catch (e) {
      if (vez >= 4 || !/ERR_CONNECTION_REFUSED|ERR_CONNECTION_RESET|ERR_EMPTY_RESPONSE/.test(String(e))) throw e;
      await new Promise((ok) => setTimeout(ok, 8000));
    }
  }
}
async function abrirNova(w, h, dados = DADOS_MEDIR) {
  const r = await abrirPagina(browser, { largura: w, altura: h, perfil: 'admin', toque: true, beta: { modo: 'todos', versao: 'beta' }, dados, base: BASE });
  if (dados !== DADOS_MEDIR) await simularFotosLook(r.page);
  coletarErros(r.page, BASE, erros);
  // uma visita rápida grava o estado do Beta no aparelho (sem ele o 1º desenho seria o da versão anterior)
  await irPara(r.page, BASE + '/notificacoes'); await r.page.waitForTimeout(1200);
  return r;
}
const VISTAS = [[320, 760], [390, 760], [1300, 800], [844, 390], [667, 375]];
for (const t of TELAS_NOVAS.filter((x) => !TELAS.length || TELAS.includes(x.nome))) {
  for (const [w, h] of VISTAS) {
    const { page, ctx } = await abrirNova(w, h, t.dados === 'explorar' ? DADOS_SOCIAL_EXPLORAR : t.dados === 'social4b' ? DADOS_SOCIAL_4B : t.dados === 'social' ? DADOS_SOCIAL : t.dados === 'imprensa' ? DADOS_IMPRENSA : t.dados ? dadosDaTela([]) : DADOS_MEDIR);
    const rot = w >= 600 && h < 500 ? `deitado ${w}×${h}` : `${w}px`;
    try {
      await irPara(page, BASE + t.url);
      await page.waitForLoadState('networkidle').catch(() => {});
      await page.waitForTimeout(1500);
      if (t.abrirFolha) await t.abrirFolha(page);
      if (FOTOS) await page.screenshot({ path: join(FOTOS, `auditoria-${t.nome}-${w}x${h}.png`) });
      const v = await page.evaluate(SONDA, { centralizar: true });
      const novos = [];
      for (const a of v.alvos.map((x) => ({ ...x, tipo: 'alvo' })).concat(v.cortes.map((x) => ({ ...x, tipo: 'corte' })))) {
        const ex = EXCECOES.find((e) => e.vale({ ...a, tela: t.nome, w }));
        if (ex) usadas.set(ex.id, usadas.get(ex.id) + 1); else novos.push(a);
      }
      const nome = `${t.nome} ${rot}`;
      rec(`${nome}: alvos de toque ≥ 44 px`, !novos.some((a) => a.tipo === 'alvo'), novos.filter((a) => a.tipo === 'alvo'));
      rec(`${nome}: nenhum texto cortado com "…"`, !novos.some((a) => a.tipo === 'corte'), novos.filter((a) => a.tipo === 'corte'));
      rec(`${nome}: texto com contraste AA`, v.contraste.length === 0, v.contraste.slice(0, 8));
      rec(`${nome}: sem rolagem lateral`, v.lateral <= 0, v.lateral);
    } catch (e) {
      rec(`${t.nome} ${rot}: abriu a tela`, false, String(e).slice(0, 200));
    }
    await ctx.close();
  }
}

// Exceção que deixou de acontecer: só aviso (resolvida? tire da lista).
for (const [id, n] of usadas) if (n === 0) console.log(`AVISO exceção "${id}" não ocorreu nesta rodada (resolvida? remova-a de EXCECOES e da lista de pendências)`);
console.log(`\nExceções aceitas usadas: ${[...usadas].map(([id, n]) => `${id}=${n}`).join(', ')}`);

// A foto propositalmente quebrada dos dados da 4b (post b7, caso "mídia que não carrega") devolve 404: é o caso
// de teste, não defeito do app. Só esse caminho exato é perdoado.
const errosReais = erros.filter((e) => !/\/imagem-que-nao-existe\.png/.test(e));
rec('sem erro no console', errosReais.length === 0, errosReais.slice(0, 5));
await browser.close();
const falhas = resultados.filter((r) => !r.ok);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} OK`);
process.exit(falhas.length ? 1 : 0);
