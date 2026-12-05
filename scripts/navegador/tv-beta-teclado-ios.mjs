// Sala da TV no BETA — teclado do iPhone em pé (bug do dono 05/12: o teclado cobria o chat e a
// caixa de mensagem; só cabeçalho, vídeo, faixa, barra do admin e fileira ficavam à vista).
//
// O Chromium não tem o teclado do iOS. Aqui ele é emulado como o iOS faz: a janela (layout
// viewport, `innerHeight`) NÃO encolhe; só `visualViewport.height` cai e `visualViewport.offsetTop`
// sobe (o iOS "pana" a área visível para mostrar o campo), com eventos resize/scroll do
// visualViewport. `window.scrollTo` mexe no offsetTop falso (como o iOS aceita rolar de volta);
// a variante "teimoso" ignora o scrollTo (o iOS às vezes mantém o pan). A área que o dono vê é a
// faixa [offsetTop, offsetTop + height] da janela; o teclado é o resto de baixo.
//
// Admin (o dono vê a barra só-admin), 390×844 (teclado 336 + barra ^ v OK 44 px) e 375×667
// (teclado 260 + 44 px). Confere, com o teclado aberto:
//   - caixa de mensagem à vista, com o fundo encostado no topo do teclado (±2 px);
//   - a última mensagem à vista logo acima da caixa;
//   - vídeo 16:9 inteiro no topo da área visível;
//   - cabeçalho, faixa do programa, barra só-admin e fileira escondidos;
//   - a página não rola por trás (document sem rolagem);
//   - enviar mantém o foco no campo e a mensagem aparece na lista, acima da caixa;
// e, ao fechar o teclado, tudo volta (cabeçalho, faixa, barra, fileira; sala com a altura da janela).
//
// Uso: node scripts/navegador/tv-beta-teclado-ios.mjs  (opcional BASE=..., FOTO=<arquivo.png>)

import { carregarPlaywright, loginFalso, coletarErros, instalarRotas, estadoBeta, simularChatSupabase, DADOS_PADRAO, BASE_PADRAO } from './comum.mjs';

const BASE = BASE_PADRAO;
const FOTO = process.env.FOTO || '';

const GRADE = [{ id: 'row_10', titulo: 'Empire Hits', categoria: 'Música', ao_vivo: true, finalizado: false, espectadores: 1214, data: '05/12/2026', horario: '20:00', stream_url: '', tipo_evento: 'PROGRAMA' }];
const SALA = { programaId: 'row_10', grupoChave: '05/12/2026|Empire Hits', aoVivo: true, proximo: null };
const NOMES = ['Oruã', 'Bia Kalli', 'Lumi Ray', 'Dante Cruz'];
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const agora0 = Date.now();

const resultados = [];
function rec(nome, ok, extra) {
  resultados.push({ nome, ok: !!ok, extra });
  console.log(`${ok ? 'OK  ' : 'FALHA'} ${nome}${ok ? '' : '  ' + JSON.stringify(extra)}`);
}

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

async function abrirSala(largura, altura, escala = 1) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, deviceScaleFactor: escala, serviceWorkers: 'block', hasTouch: true, isMobile: false });
  await loginFalso(ctx, { perfil: 'admin' });
  await ctx.addInitScript(() => {
    const real = window.visualViewport;
    if (!real) return;
    const alvo = new EventTarget();
    const st = { altura: null, offsetTop: 0, maxPan: 0, teimoso: false };
    const falso = {
      get height() { return st.altura ?? real.height; },
      get width() { return real.width; },
      get offsetTop() { return st.altura == null ? 0 : st.offsetTop; },
      get offsetLeft() { return 0; },
      get pageTop() { return (st.altura == null ? 0 : st.offsetTop) + window.scrollY; },
      get pageLeft() { return 0; },
      get scale() { return 1; },
      addEventListener: (t, f, o) => alvo.addEventListener(t, f, o),
      removeEventListener: (t, f, o) => alvo.removeEventListener(t, f, o),
    };
    Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => falso });
    const disparar = () => { alvo.dispatchEvent(new Event('resize')); alvo.dispatchEvent(new Event('scroll')); };
    // iOS: a janela "rolada" pelo sistema. scrollTo(…, y) leva o pan para y (limitado), salvo no modo teimoso.
    const scrollToReal = window.scrollTo.bind(window);
    window.scrollTo = (...a) => {
      const y = typeof a[0] === 'object' ? a[0]?.top ?? 0 : a[1] ?? 0;
      if (st.altura != null && !st.teimoso) {
        const novo = Math.max(0, Math.min(st.maxPan, y));
        if (novo !== st.offsetTop) { st.offsetTop = novo; alvo.dispatchEvent(new Event('scroll')); }
      }
      return scrollToReal(...a);
    };
    window.__teclado = (alturaTeclado, o = {}) => {
      if (alturaTeclado == null) { st.altura = null; st.offsetTop = 0; disparar(); return; }
      st.altura = innerHeight - alturaTeclado;
      st.maxPan = alturaTeclado;
      st.teimoso = !!o.teimoso;
      // O iOS pana a área visível para o campo (no pé da janela) ficar acima do teclado.
      st.offsetTop = alturaTeclado;
      disparar();
    };
    window.__vvEstado = () => ({ altura: falso.height, offsetTop: falso.offsetTop });
  });
  const page = await ctx.newPage();
  page.estado = estadoBeta({ modo: 'todos', versao: 'beta' });
  const erros = [];
  coletarErros(page, BASE, erros);
  await instalarRotas(page, BASE, {
    ...DADOS_PADRAO,
    '/api/tv/programas': () => ({ success: true, kick: {}, data: GRADE, sala: SALA }),
    '/api/tv/presenca': (req) => (req.method() === 'POST' ? { ok: true } : { success: true, data: [{ telegram_id: 'admin-teste', nome: 'Admin', watched_seconds: 1500, percentual: 35 }] }),
    '/api/tv/enquetes': () => ({ ok: true, enquetes: [] }),
  });
  const todas = [];
  for (let n = 0; n < 60; n++) todas.push({ id: uid(n), programa_id: 'sala-empire-tv', user_name: NOMES[n % NOMES.length], user_id: `u${n % NOMES.length}`, user_photo: null, text: n === 59 ? 'última mensagem antes de digitar' : `mensagem número ${n}`, reply_to: null, created_at: new Date(agora0 - (60 - n) * 20_000).toISOString() });
  await simularChatSupabase(page, { mensagens: todas, usuarioId: 'admin-teste' });
  await page.goto(BASE + '/tv');
  await page.getByRole('button', { name: /Assistir agora|Entrar na sala/ }).first().waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: /Assistir agora|Entrar na sala/ }).first().click();
  await page.locator('[data-chat-beta] [id^="tvmsg-"]').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1200);
  return { ctx, page, erros };
}

/** Tudo o que o roteiro mede, nas coordenadas da janela; a área visível é [vvTopo, vvFundo]. */
const medir = (page) => page.evaluate(() => {
  const vv = window.__vvEstado();
  const vvTopo = vv.offsetTop, vvFundo = vv.offsetTop + vv.altura;
  const sala = document.querySelector('[data-sala-beta]');
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height), w: Math.round(b.width) }; };
  // À vista = dentro da área visível e o ponto do meio cai no próprio elemento.
  const aVista = (el) => {
    if (!el) return false;
    const b = el.getBoundingClientRect();
    if (b.height < 1 || b.top < vvTopo - 1 || b.bottom > vvFundo + 1) return false;
    const t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    return !!t && (t === el || el.contains(t));
  };
  const escondido = (el) => !!el && (el.getBoundingClientRect().height < 1 || getComputedStyle(el).display === 'none' || getComputedStyle(el).visibility === 'hidden');
  const msgs = [...document.querySelectorAll('[data-chat-beta] [id^="tvmsg-"]')];
  const ultima = msgs[msgs.length - 1];
  const se = document.scrollingElement;
  return {
    vvTopo, vvFundo, layout: sala.getAttribute('data-layout'),
    sala: r(sala),
    caixa: r(document.querySelector('[data-caixa-beta]')),
    caixaAVista: aVista(document.querySelector('[data-caixa-beta] input')),
    ultima: r(ultima), ultimaTexto: ultima?.textContent?.slice(0, 60) ?? null, ultimaAVista: aVista(ultima),
    video: r(document.querySelector('[data-video-caixa]')), videoAVista: aVista(document.querySelector('[data-video-caixa]')),
    escondidos: {
      cabecalho: escondido(sala.querySelector(':scope > header')),
      faixa: escondido(sala.querySelector('[data-faixa-sala]')),
      admin: escondido(sala.querySelector('[data-admin-sala]')),
      fileira: escondido(sala.querySelector('[data-fileira-sala]')),
    },
    rolagem: { scrollY: Math.round(window.scrollY), seTop: se.scrollTop, seAltura: se.scrollHeight, janela: innerHeight, bodyTop: document.body.scrollTop },
    foco: document.activeElement?.getAttribute('aria-label') ?? null,
  };
});

function conferirAberto(rotulo, m, largura) {
  const encostada = !!m.caixa && Math.abs(m.caixa.bottom - m.vvFundo) <= 2;
  rec(`${rotulo}: forma continua retrato`, m.layout === 'retrato', m.layout);
  rec(`${rotulo}: caixa de mensagem à vista, encostada no topo do teclado (±2 px)`, m.caixaAVista && encostada, { caixa: m.caixa, tecladoTopo: m.vvFundo });
  rec(`${rotulo}: última mensagem à vista logo acima da caixa`, m.ultimaAVista && !!m.ultima && m.ultima.bottom <= m.caixa.top + 1 && m.caixa.top - m.ultima.bottom < 40, { ultima: m.ultima, caixa: m.caixa, texto: m.ultimaTexto });
  const alturaVideo = Math.round((largura * 9) / 16);
  rec(`${rotulo}: vídeo 16:9 inteiro no topo da área visível`, m.videoAVista && !!m.video && Math.abs(m.video.top - m.vvTopo) <= 2 && m.video.h >= alturaVideo - 1, { video: m.video, vvTopo: m.vvTopo });
  const e = m.escondidos;
  rec(`${rotulo}: cabeçalho, faixa, barra só-admin e fileira escondidos`, e.cabecalho && e.faixa && e.admin && e.fileira, e);
  const rl = m.rolagem;
  rec(`${rotulo}: a página não rola por trás`, rl.scrollY === 0 && rl.seTop === 0 && rl.bodyTop === 0 && rl.seAltura <= rl.janela, rl);
}

function conferirFechado(rotulo, m, altura) {
  rec(`${rotulo}: sala volta à altura da janela`, !!m.sala && m.sala.top === 0 && m.sala.h === altura, m.sala);
  const e = m.escondidos;
  rec(`${rotulo}: cabeçalho, faixa, barra só-admin e fileira de volta`, !e.cabecalho && !e.faixa && !e.admin && !e.fileira, e);
  rec(`${rotulo}: caixa de mensagem à vista no pé da tela`, m.caixaAVista && Math.abs(m.caixa.bottom - altura) <= 2, m.caixa);
  rec(`${rotulo}: a página não rola`, m.rolagem.scrollY === 0 && m.rolagem.seTop === 0, m.rolagem);
}

const CASOS = [
  { largura: 390, altura: 844, teclado: 380 },
  { largura: 375, altura: 667, teclado: 304 },
];

for (const c of CASOS) {
  for (const teimoso of [false, true]) {
    const nome = `${c.largura}×${c.altura}${teimoso ? ' (iOS mantém o pan)' : ''}`;
    const { ctx, page, erros } = await abrirSala(c.largura, c.altura, FOTO && !teimoso && c.altura === 844 ? 2 : 1);
    const historico0 = await page.evaluate(() => history.length);
    const input = page.locator('[data-caixa-beta] input');
    await input.tap();
    await page.evaluate(([t, tm]) => window.__teclado(t, { teimoso: tm }), [c.teclado, teimoso]);
    await page.waitForTimeout(600);
    await input.pressSequentially('oi');
    await page.waitForTimeout(200);
    conferirAberto(`${nome} teclado aberto`, await medir(page), c.largura);

    // Enviar: o foco fica no campo e a mensagem aparece acima da caixa.
    await input.fill('mensagem enviada com o teclado aberto');
    await input.press('Enter');
    await page.locator('[data-chat-beta] [id^="tvmsg-"]', { hasText: 'mensagem enviada com o teclado aberto' }).first().waitFor({ timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(700);
    const m2 = await medir(page);
    rec(`${nome} enviar: o campo continua com o foco (teclado aberto)`, m2.foco === 'Mensagem do chat', m2.foco);
    rec(`${nome} enviar: a mensagem enviada aparece logo acima da caixa`, m2.ultimaAVista && /mensagem enviada com o teclado aberto/.test(m2.ultimaTexto ?? ''), { texto: m2.ultimaTexto, ultima: m2.ultima, caixa: m2.caixa });
    conferirAberto(`${nome} depois de enviar`, m2, c.largura);

    if (FOTO && !teimoso && c.altura === 844) {
      // Captura do que o dono vê: a área visível, com um retângulo cinza no lugar do teclado.
      const vv = await page.evaluate(() => window.__vvEstado());
      await page.evaluate(([topo, alt]) => {
        const k = document.createElement('div');
        k.id = '__teclado_falso';
        k.style.cssText = `position:fixed;left:0;right:0;top:${topo}px;height:${alt}px;background:#8e8e93;z-index:2147483647;display:flex;align-items:flex-start;justify-content:center;font:600 15px system-ui;color:#fff;padding-top:12px`;
        k.textContent = 'teclado do iOS (emulado) + barra ^ v OK';
        document.body.appendChild(k);
      }, [vv.offsetTop + vv.altura, c.teclado]);
      await page.screenshot({ path: FOTO, clip: { x: 0, y: vv.offsetTop, width: c.largura, height: vv.altura + c.teclado <= c.altura ? vv.altura + c.teclado : c.altura - vv.offsetTop } });
      await page.evaluate(() => document.getElementById('__teclado_falso')?.remove());
    }

    // Fechar o teclado (OK / tocar fora): blur + visualViewport de volta.
    await input.evaluate((el) => el.blur());
    await page.evaluate(() => window.__teclado(null));
    await page.waitForTimeout(600);
    conferirFechado(`${nome} teclado fechado`, await medir(page), c.altura);
    rec(`${nome}: nenhuma entrada nova no histórico`, (await page.evaluate(() => history.length)) === historico0, null);
    rec(`${nome}: 0 erros no console`, erros.length === 0, erros);
    await ctx.close();
  }
}

await browser.close();
const falhas = resultados.filter((r) => !r.ok);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} ok`);
process.exit(falhas.length ? 1 : 0);
