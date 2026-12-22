// Chat da sala da TV no BETA (fase 1d, Task 11) — menu da mensagem, reações e caixa de mensagem
// (roteiro do Step 3 do brief).
//
// Supabase simulado (`simularChatSupabase` do comum.mjs): mensagens e a tabela de reações
// `tv_chat_reacoes` (leitura `in.(…)`, insert e eventos do Realtime falso). /api/* pelo comum.mjs,
// com POST /api/tv/reacoes/tirar e POST /api/tv/chat/denunciar simulados (e anotados).
//   A. segurar 600 ms a mensagem de outra pessoa → menu: 6 emojis, Responder, Copiar texto e
//      Denunciar por último, em vermelho.
//   B. tocar ❤️ → o menu fecha, insert na tabela, chip "❤️ 2" com contorno roxo; tocar no chip
//      tira (POST /api/tv/reacoes/tirar) e o chip volta a "❤️ 1"; a reação de outra pessoa chega
//      pelo tempo real; a minha reação aparece em destaque na fileira do menu.
//   C. mensagem própria: sem Denunciar.
//   D. Denunciar → confirmação "Denunciar esta mensagem para a moderação?" → 1 voltar fecha só ela;
//      de novo → confirmar → POST /api/tv/chat/denunciar com a mensagem.
//   E. 1 voltar fecha só o menu; mais 1 voltar sai da sala (nenhuma entrada órfã).
//   F. Copiar texto (área de transferência) e Responder pelo menu; botão direito do mouse abre o menu.
//   G. Aa → folha "Formatar mensagem" → Negrito envolve a seleção com *…*; Itálico com _…_;
//      1 voltar fecha só a folha; campo com limite de 500.
//   H. 📊 só para admin: jogador não vê; admin vê e abre a "Nova enquete" (1 voltar fecha só ela).
//   I. sem a tabela de reações (migração ainda não aplicada): menu sem emojis, nenhum chip, nada
//      quebra e no máximo 1 erro de rede (o 404 da tabela; sem repetir).
//
// Uso: bun run build && bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//      node scripts/navegador/tv-beta-menu.mjs   (opcional BASE=..., FOTOS=<pasta>)

import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { carregarPlaywright, loginFalso, coletarErros, instalarRotas, estadoBeta, simularChatSupabase, USUARIOS, DADOS_PADRAO, BASE_PADRAO } from './comum.mjs';

const BASE = BASE_PADRAO;
const FOTOS = process.env.FOTOS || '';
if (FOTOS) mkdirSync(FOTOS, { recursive: true });

const GRADE = [{ id: 'row_10', titulo: 'Red Carpet do VMA', categoria: 'Premiações', ao_vivo: true, finalizado: false, espectadores: 1214, data: '03/12/2026', horario: '20:00', stream_url: '', tipo_evento: 'EVENTOS OFICIAIS, PREMIAÇÕES, SUPERBOWL' }];
const SALA = { programaId: 'row_10', grupoChave: '03/12/2026|Red Carpet do VMA', aoVivo: true, proximo: null };

const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
/** Mensagens da sala; a 4ª é do próprio jogador (`id` do login), a 2ª já tem ❤️ de outra pessoa. */
function montarMensagens(meuId, meuNome) {
  const t0 = Date.now() - 60_000;
  const linha = (n, user_name, user_id, text) => ({ id: uid(n), programa_id: 'sala-empire-tv', user_name, user_id, user_photo: null, text, reply_to: null, created_at: new Date(t0 + n * 5000).toISOString() });
  return [
    linha(1, 'Oruã', 'u1', 'o vestido da Nova tá surreal'),
    linha(2, 'Bia Kalli', 'u2', 'KAI CHEGOU 😱'),
    linha(3, 'Lumi Ray', 'u3', 'alguém sabe a ordem das apresentações?'),
    linha(4, meuNome, meuId, 'minha mensagem aqui'),
    linha(5, 'Dante Cruz', 'u5', 'primeiro a Nova, depois o The Velvet Arc'),
  ];
}

const resultados = [];
function rec(nome, ok, extra) {
  resultados.push({ nome, ok: !!ok, extra });
  console.log(`${ok ? 'OK  ' : 'FALHA'} ${nome}${ok ? '' : '  ' + JSON.stringify(extra)}`);
}

async function abrir(browser, { perfil = 'jogador', semTabela = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', hasTouch: true });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  await loginFalso(ctx, { perfil });
  const page = await ctx.newPage();
  page.estado = estadoBeta({ modo: 'todos', versao: 'beta' });
  const erros = [];
  coletarErros(page, BASE, erros);
  const eu = USUARIOS[perfil];
  const mensagens = montarMensagens(eu.id, eu.nome);
  const reacoes = semTabela ? null : [{ mensagem_id: uid(2), user_id: 'u9', emoji: '❤️' }];
  const api = { tirar: [], denunciar: [] };
  let sb = null;
  await instalarRotas(page, BASE, {
    ...DADOS_PADRAO,
    '/api/tv/programas': () => ({ success: true, kick: {}, data: GRADE, sala: SALA }),
    '/api/tv/presenca': (req) => (req.method() === 'POST' ? { ok: true } : { success: true, data: [] }),
    '/api/tv/enquetes': () => ({ ok: true, enquetes: [] }),
    '/api/tv/reacoes/tirar': (req) => {
      const b = req.postDataJSON();
      api.tirar.push(b);
      // O servidor apaga a linha da própria pessoa; o Realtime avisa todo mundo.
      sb?.empurrarReacao('DELETE', { mensagem_id: b.mensagem_id, user_id: eu.id, emoji: b.emoji });
      return { ok: true };
    },
    '/api/tv/chat/denunciar': (req) => { api.denunciar.push(req.postDataJSON()); return { ok: true }; },
  });
  sb = await simularChatSupabase(page, { mensagens, reacoes });
  await page.goto(BASE + '/tv');
  await page.getByRole('button', { name: /Assistir agora|Entrar na sala/ }).first().waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: /Assistir agora|Entrar na sala/ }).first().click();
  await page.locator('[data-chat-beta] [id^="tvmsg-"]').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1200);
  return { page, ctx, erros, sb, api };
}

/** Segura a linha `n` com o dedo por `ms` (pointer events de toque, como o celular). */
async function segurar(page, n, ms = 600) {
  await page.evaluate(async ([id, ms]) => {
    const el = document.getElementById(id);
    const alvo = el.querySelector('span.min-w-0') || el;
    const r = alvo.getBoundingClientRect();
    const x = r.left + 30, y = r.top + 8;
    const ev = (tipo) => alvo.dispatchEvent(new PointerEvent(tipo, { bubbles: true, cancelable: true, pointerId: 11, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y }));
    ev('pointerdown');
    await new Promise((res) => setTimeout(res, ms));
    ev('pointerup');
  }, [`tvmsg-${uid(n)}`, ms]);
  await page.waitForTimeout(600);
}
const menu = (page) => page.locator('[role=dialog]', { has: page.getByRole('button', { name: 'Copiar texto' }) });
const menuAberto = async (page) => (await menu(page).count()) > 0 && (await menu(page).isVisible().catch(() => false));
const naSala = (page) => page.locator('button[aria-label="Minimizar (continua tocando)"]').isVisible().catch(() => false);
const chip = (page, n, emoji) => page.locator(`#tvmsg-${uid(n)} [data-reacao="${emoji}"]`);
const foto = async (page, nome) => { if (FOTOS) await page.screenshot({ path: join(FOTOS, `${nome}.png`) }); };

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

// ================================================================ jogador
{
  const { page, ctx, erros, sb, api } = await abrir(browser);

  // ---- A
  rec('A. chip da reação que já existia ("❤️ 1", sem destaque)', (await chip(page, 2, '❤️').innerText().catch(() => '')).trim() === '❤️ 1' && (await chip(page, 2, '❤️').getAttribute('aria-pressed')) === 'false', await chip(page, 2, '❤️').innerText().catch(() => '(sem chip)'));
  await segurar(page, 2);
  rec('A. segurar 600 ms abre o menu da mensagem', await menuAberto(page), null);
  const emojis = await menu(page).locator('[data-menu-reacoes] button').evaluateAll((bs) => bs.map((b) => b.textContent.trim()));
  rec('A. fileira com os 6 emojis', JSON.stringify(emojis) === JSON.stringify(['❤️', '🔥', '😂', '😱', '👏', '🖤']), emojis);
  const tamanhos = await menu(page).locator('[data-menu-reacoes] button').evaluateAll((bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); }));
  rec('A. emojis com área de toque ≥ 44 px', tamanhos.every((t) => t >= 44), tamanhos);
  const itens = (await menu(page).locator('button').evaluateAll((bs) => bs.map((b) => b.innerText.trim().split('\n')[0]).filter((t) => t && !/^\p{Extended_Pictographic}/u.test(t))));
  rec('A. ações: Responder, Copiar texto, Denunciar (por último), Cancelar', JSON.stringify(itens) === JSON.stringify(['Responder', 'Copiar texto', 'Denunciar', 'Cancelar']), itens);
  const clsDen = await menu(page).getByRole('button', { name: 'Denunciar' }).getAttribute('class');
  rec('A. dica sob Responder: "No chat: arraste a mensagem para a esquerda"', (await menu(page).getByRole('button', { name: /Responder/ }).innerText()).includes('No chat: arraste a mensagem para a esquerda'), await menu(page).getByRole('button', { name: /Responder/ }).innerText());
  rec('A. Denunciar em vermelho', /text-destructive/.test(clsDen || ''), clsDen);
  await foto(page, 'A-menu');

  // ---- B
  await menu(page).getByRole('button', { name: 'Reagir ❤️' }).click();
  await page.waitForTimeout(800);
  rec('B. tocar ❤️ fecha o menu', !(await menuAberto(page)), null);
  rec('B. insert na tabela tv_chat_reacoes', sb.pedidos.reacoes.length === 1 && sb.pedidos.reacoes[0].emoji === '❤️' && sb.pedidos.reacoes[0].mensagem_id === uid(2) && sb.pedidos.reacoes[0].user_id === USUARIOS.jogador.id, sb.pedidos.reacoes);
  const c2 = chip(page, 2, '❤️');
  rec('B. chip "❤️ 2" com contorno roxo (minha)', (await c2.innerText()).trim() === '❤️ 2' && (await c2.getAttribute('aria-pressed')) === 'true' && /ring-destaque/.test((await c2.getAttribute('class')) || ''), [await c2.innerText(), await c2.getAttribute('class')]);
  rec('B. depois de reagir a sala continua aberta', await naSala(page), null);
  await foto(page, 'B-chip');
  // a minha reação em destaque na fileira do menu
  await segurar(page, 2);
  rec('B. no menu, a minha reação aparece em destaque', (await menu(page).getByRole('button', { name: 'Reagir ❤️' }).getAttribute('aria-pressed')) === 'true' && (await menu(page).getByRole('button', { name: 'Reagir 🔥' }).getAttribute('aria-pressed')) === 'false', null);
  await page.goBack();
  await page.waitForTimeout(700);
  await c2.click();
  await page.waitForTimeout(900);
  rec('B. tocar no chip tira: POST /api/tv/reacoes/tirar', api.tirar.length === 1 && api.tirar[0].mensagem_id === uid(2) && api.tirar[0].emoji === '❤️', api.tirar);
  rec('B. chip volta a "❤️ 1" sem destaque', (await c2.innerText()).trim() === '❤️ 1' && (await c2.getAttribute('aria-pressed')) === 'false', await c2.innerText().catch(() => ''));
  // reação de outra pessoa pelo tempo real; as outras linhas não são recriadas
  await page.evaluate(() => { window.__l1 = document.querySelector('[id$="000000000001"]'); });
  sb.empurrarReacao('INSERT', { mensagem_id: uid(5), user_id: 'u7', emoji: '🔥' });
  await page.waitForTimeout(800);
  rec('B. reação de outra pessoa chega pelo tempo real ("🔥 1")', (await chip(page, 5, '🔥').innerText().catch(() => '')).trim() === '🔥 1', null);
  rec('B. tocar num chip de outra pessoa soma a minha (insert)', await (async () => { await chip(page, 5, '🔥').click(); await page.waitForTimeout(700); return (await chip(page, 5, '🔥').innerText()).trim() === '🔥 2' && sb.pedidos.reacoes.at(-1)?.emoji === '🔥'; })(), null);
  rec('B. as outras linhas continuam os mesmos nós', await page.evaluate(() => window.__l1?.isConnected === true), null);
  // Correção 1: mensagem nova ao vivo não lê reações; reação de outra pessoa nela chega só pelo canal.
  const leiturasAntes = sb.pedidos.leiturasReacoes;
  sb.empurrar({ id: uid(50), programa_id: 'sala-empire-tv', user_name: 'Kai Monroe', user_id: 'u6', user_photo: null, text: 'cheguei agora', reply_to: null, created_at: new Date().toISOString() });
  await page.waitForTimeout(900);
  rec('B. mensagem nova ao vivo NÃO lê tv_chat_reacoes', sb.pedidos.leiturasReacoes === leiturasAntes && (await page.locator(`#tvmsg-${uid(50)}`).count()) === 1, { antes: leiturasAntes, depois: sb.pedidos.leiturasReacoes });
  sb.empurrarReacao('INSERT', { mensagem_id: uid(50), user_id: 'u8', emoji: '👏' });
  await page.waitForTimeout(800);
  rec('B. reação de OUTRA pessoa na mensagem nova vira chip sem leitura REST nova', (await chip(page, 50, '👏').innerText().catch(() => '')).trim() === '👏 1' && sb.pedidos.leiturasReacoes === leiturasAntes, { chip: await chip(page, 50, '👏').innerText().catch(() => '(sem chip)'), leituras: sb.pedidos.leiturasReacoes - leiturasAntes });
  // Volta do segundo plano: UMA leitura em lote que também tira o que foi apagado com o canal fora.
  const i50 = sb.reacoes.findIndex((x) => x.mensagem_id === uid(50));
  sb.reacoes.splice(i50, 1); // apagada "enquanto a página estava escondida" (sem evento do canal)
  const antesVolta = sb.pedidos.leiturasReacoes;
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.waitForTimeout(1500);
  rec('B. voltar do segundo plano: 1 leitura em lote e o chip apagado some', sb.pedidos.leiturasReacoes - antesVolta === 1 && (await chip(page, 50, '👏').count()) === 0 && (await chip(page, 2, '❤️').count()) === 1, { leituras: sb.pedidos.leiturasReacoes - antesVolta, chip50: await chip(page, 50, '👏').count() });

  // ---- C: mensagem própria
  await segurar(page, 4);
  rec('C. menu da própria mensagem abre', await menuAberto(page), null);
  rec('C. Denunciar NÃO aparece na própria mensagem', (await menu(page).getByRole('button', { name: 'Denunciar' }).count()) === 0, null);
  await foto(page, 'C-menu-propria');
  await page.goBack();
  await page.waitForTimeout(700);
  rec('C. voltar fecha o menu', !(await menuAberto(page)) && (await naSala(page)), null);

  // ---- D: Denunciar → confirmar
  await segurar(page, 3);
  await menu(page).getByRole('button', { name: 'Denunciar' }).click();
  await page.waitForTimeout(800);
  const conf = page.locator('[role=dialog][aria-label="Denunciar mensagem"]');
  rec('D. Denunciar abre a confirmação "Denunciar esta mensagem para a moderação?"', (await conf.isVisible().catch(() => false)) && (await conf.innerText()).includes('Denunciar esta mensagem para a moderação?') && !(await menuAberto(page)), null);
  await foto(page, 'D-confirmar');
  await page.goBack();
  await page.waitForTimeout(800);
  rec('D. 1 voltar fecha só a confirmação (sala continua, nada enviado)', !(await conf.isVisible().catch(() => false)) && (await naSala(page)) && api.denunciar.length === 0, null);
  await segurar(page, 3);
  await menu(page).getByRole('button', { name: 'Denunciar' }).click();
  await page.waitForTimeout(800);
  await conf.getByRole('button', { name: 'Denunciar' }).click();
  await page.waitForTimeout(1000);
  const d = api.denunciar[0];
  rec('D. confirmar → POST /api/tv/chat/denunciar com a mensagem', api.denunciar.length === 1 && d.mensagemId === uid(3) && d.autorNome === 'Lumi Ray' && d.autorId === 'u3' && d.texto === 'alguém sabe a ordem das apresentações?' && d.programaTitulo === 'Red Carpet do VMA', api.denunciar);
  rec('D. aviso "Mensagem denunciada para a moderação"', await page.getByText('Mensagem denunciada para a moderação').isVisible().catch(() => false), null);
  rec('D. confirmação fechada', !(await conf.isVisible().catch(() => false)) && (await naSala(page)), null);

  // ---- F: Copiar texto e Responder pelo menu; botão direito
  await segurar(page, 1);
  await menu(page).getByRole('button', { name: 'Copiar texto' }).click();
  await page.waitForTimeout(600);
  const copiado = await page.evaluate(() => navigator.clipboard.readText()).catch((e) => `(erro ${e})`);
  rec('F. Copiar texto copia o texto da mensagem', copiado === 'o vestido da Nova tá surreal', copiado);
  await segurar(page, 1);
  await menu(page).getByRole('button', { name: 'Responder' }).click();
  await page.waitForTimeout(600);
  const barra = page.locator('[data-chat-beta] [data-respondendo]');
  rec('F. Responder pelo menu abre "Respondendo a Oruã"', (await barra.innerText().catch(() => '')).includes('Respondendo a Oruã'), null);
  rec('F. o campo fica com o foco para responder', await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Mensagem do chat'), await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)));
  await page.getByRole('button', { name: 'Cancelar resposta' }).click();
  const r5 = await page.locator(`#tvmsg-${uid(5)} span.min-w-0`).first().boundingBox();
  await page.mouse.click(r5.x + 30, r5.y + 8, { button: 'right' });
  await page.waitForTimeout(700);
  rec('F. botão direito do mouse abre o menu', await menuAberto(page), null);

  // ---- E: 1 voltar fecha só o menu; mais 1 sai da sala
  await page.goBack();
  await page.waitForTimeout(800);
  rec('E. 1 voltar fecha só o menu (sala continua)', !(await menuAberto(page)) && (await naSala(page)), null);

  // ---- G: Aa → Negrito / Itálico
  const campo = page.locator('[data-caixa-beta] input[aria-label="Mensagem do chat"]');
  rec('G. campo com limite de 500 caracteres', (await campo.getAttribute('maxlength')) === '500', await campo.getAttribute('maxlength'));
  await campo.fill('que look lindo');
  await campo.evaluate((el) => el.setSelectionRange(4, 8));
  await page.getByRole('button', { name: 'Negrito e itálico' }).click();
  await page.waitForTimeout(700);
  const formato = page.locator('[role=dialog][aria-label="Formatar mensagem"]');
  rec('G. Aa abre a folha "Formatar mensagem" (B Negrito / I Itálico)', (await formato.isVisible().catch(() => false)) && (await formato.innerText()).includes('B Negrito') && (await formato.innerText()).includes('I Itálico'), null);
  await foto(page, 'G-formato');
  await formato.getByRole('button', { name: 'B Negrito' }).click();
  await page.waitForTimeout(700);
  const sel = await campo.evaluate((el) => ({ v: el.value, i: el.selectionStart, f: el.selectionEnd, foco: document.activeElement === el }));
  rec('G. Negrito envolve a seleção com *…* (o formato que o chat desenha)', sel.v === 'que *look* lindo', sel);
  rec('G. o campo volta com o foco e a mesma palavra selecionada', sel.foco && sel.i === 5 && sel.f === 9, sel);
  rec('G. a folha fechou', !(await formato.isVisible().catch(() => false)), null);
  await campo.evaluate((el) => el.setSelectionRange(16, 16));
  await page.getByRole('button', { name: 'Negrito e itálico' }).click();
  await page.waitForTimeout(600);
  await formato.getByRole('button', { name: 'I Itálico' }).click();
  await page.waitForTimeout(600);
  const sel2 = await campo.evaluate((el) => ({ v: el.value, i: el.selectionStart }));
  rec('G. Itálico sem seleção insere __ com o cursor no meio', sel2.v === 'que *look* lindo__' && sel2.i === 17, sel2);
  await page.getByRole('button', { name: 'Negrito e itálico' }).click();
  await page.waitForTimeout(600);
  await page.goBack();
  await page.waitForTimeout(800);
  rec('G. 1 voltar fecha só a folha Formatar (sala continua)', !(await formato.isVisible().catch(() => false)) && (await naSala(page)), null);
  await campo.fill('');

  // ---- H (jogador): sem 📊
  rec('H. jogador NÃO vê o 📊 na caixa', (await page.locator('[data-caixa-beta] button[aria-label="Criar enquete (só admin)"]').count()) === 0, null);
  const botoes = await page.locator('[data-caixa-beta] button').evaluateAll((bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return [b.getAttribute('aria-label'), Math.round(r.width), Math.round(r.height)]; }));
  rec('H. botões da caixa com 44 px de altura', botoes.every(([, , h]) => h >= 44), botoes);
  await foto(page, 'H-caixa-jogador');

  // ---- E (fim): mais 1 voltar sai da sala (nenhuma entrada órfã das camadas)
  await page.goBack();
  await page.waitForTimeout(1200);
  rec('E. mais 1 voltar sai da sala (sem entrada órfã)', !(await naSala(page)), await page.evaluate(() => location.pathname + location.search));

  rec('jogador: sem erro no console', erros.length === 0, erros);
  await ctx.close();
}

// ================================================================ admin: 📊
{
  const { page, ctx, erros } = await abrir(browser, { perfil: 'admin' });
  const bt = page.locator('[data-caixa-beta] button[aria-label="Criar enquete (só admin)"]');
  rec('H. admin vê o 📊 na caixa', await bt.isVisible().catch(() => false), null);
  await foto(page, 'H-caixa-admin');
  await bt.click();
  await page.waitForTimeout(800);
  const nova = page.locator('[role=dialog][aria-label="Nova enquete"]');
  rec('H. 📊 abre a "Nova enquete"', await nova.isVisible().catch(() => false), null);
  await page.goBack();
  await page.waitForTimeout(900);
  rec('H. 1 voltar fecha só a "Nova enquete" (sala continua)', !(await nova.isVisible().catch(() => false)) && (await naSala(page)), null);
  rec('admin: sem erro no console', erros.length === 0, erros);
  await ctx.close();
}

// ================================================================ sem a tabela de reações
{
  const { page, ctx, erros, sb } = await abrir(browser, { semTabela: true });
  rec('I. sem a tabela: nenhum chip', (await page.locator('[data-chat-beta] [data-reacoes]').count()) === 0, null);
  await segurar(page, 2);
  rec('I. sem a tabela: menu abre sem a fileira de emojis', (await menuAberto(page)) && (await menu(page).locator('[data-menu-reacoes]').count()) === 0, null);
  await page.goBack();
  await page.waitForTimeout(600);
  // mensagens novas chegando não voltam a pedir a tabela
  for (let i = 0; i < 3; i++) { sb.empurrar({ id: uid(100 + i), programa_id: 'sala-empire-tv', user_name: 'Kai Monroe', user_id: 'u6', user_photo: null, text: `nova ${i}`, reply_to: null, created_at: new Date().toISOString() }); await page.waitForTimeout(300); }
  await page.waitForTimeout(800);
  const de404 = erros.filter((e) => /404/.test(e));
  const outros = erros.filter((e) => !/404/.test(e));
  rec('I. sem a tabela: no máximo 1 erro de rede (o 404 da tabela), sem repetir', de404.length <= 1 && outros.length === 0, erros);
  rec('I. sem a tabela: o chat segue funcionando', (await page.locator(`#tvmsg-${uid(102)}`).count()) === 1, null);
  await ctx.close();
}

await browser.close();
const falhas = resultados.filter((r) => !r.ok);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} OK`);
process.exit(falhas.length ? 1 : 0);
