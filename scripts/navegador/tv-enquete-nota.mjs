// Enquete "Nota" como 3ª opção (fase 1d.2, Task 3) — roteiro do Step 4 do plano.
//
// Um servidor falso só (/api/tv/enquetes, /votar, /encerrar) guarda a enquete e os votos entre as
// páginas: a sala é uma só, então o que o admin cria no Beta aparece também na versão anterior.
// Chat pelo Supabase simulado (`simularChatSupabase`): o aviso ENQ::/ENQRES:: chega pelo tempo real.
//   A. [beta, admin] 📊 → folha "Nova enquete" com o 3º chip "Nota"; escolhido, as opções viram
//      "De [7] a [10]"; Publicar manda tipo "nota", nota_min 7, nota_max 10.
//   B. [beta, admin] o cartão aparece na faixa: 4 notas em fileira, toque ≥ 44×44; votar 9 →
//      POST com a opção 2 e aparece "Média 9,0" com as barras por nota.
//   C. [anterior, jogador] a mesma enquete na faixa de antes: as notas aparecem, votar 8 conta
//      (POST com a opção 1) e a média vira 8,5.
//   D. [anterior, admin] a folha "Nova enquete" de antes continua SEM o chip Nota (só Escolha
//      única e Múltipla escolha); Encerrar → aviso "🏁 Enquete encerrada: média 8,5 · Ver resultado".
//   E. [beta, jogador] o mesmo aviso no chat do Beta; uma Nota de 0 a 10 no celular: 11 notas, cada
//      uma com toque ≥ 44, a fileira rola (ScrollRow com seta) e nenhuma nota fica cortada.
// Roda as duas versões sozinho (ignora VERSAO=; o conferir-tv.sh passa VERSAO=beta).
//
// Uso: bun run build && bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//      node scripts/navegador/tv-enquete-nota.mjs   (opcional BASE=..., FOTOS=<pasta>)

import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { carregarPlaywright, loginFalso, coletarErros, instalarRotas, estadoBeta, simularChatSupabase, USUARIOS, DADOS_PADRAO, BASE_PADRAO } from './comum.mjs';

const BASE = BASE_PADRAO;
const FOTOS = process.env.FOTOS || '';
if (FOTOS) mkdirSync(FOTOS, { recursive: true });

const GRADE = [{ id: 'row_10', titulo: 'Red Carpet do VMA', categoria: 'Premiações', ao_vivo: true, finalizado: false, espectadores: 1214, data: '03/12/2026', horario: '20:00', stream_url: '', tipo_evento: 'EVENTOS OFICIAIS, PREMIAÇÕES, SUPERBOWL' }];
const SALA = { programaId: 'row_10', grupoChave: '03/12/2026|Red Carpet do VMA', aoVivo: true, proximo: null };
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const resultados = [];
function rec(nome, ok, extra) {
  resultados.push({ nome, ok: !!ok, extra });
  console.log(`${ok ? 'OK  ' : 'FALHA'} ${nome}${ok ? '' : '  ' + JSON.stringify(extra)}`);
}

// ---- servidor falso das enquetes (compartilhado pelas páginas, como o D1)
const srv = { enquetes: [], votos: new Map(), criadas: [], votosPost: [], mensagens: [], seq: 100 };
const notas = (min, max) => Array.from({ length: max - min + 1 }, (_, i) => String(min + i));
function vista(e, eu) {
  const contagem = e.opcoes.map((_, i) => [...e.votosDe.values()].filter((v) => v.includes(i)).length);
  const total = e.votosDe.size;
  const esconde = e.soFim && e.aberta;
  const pct = contagem.map((c) => (total ? Math.round((c * 100) / total) : 0));
  const max = Math.max(0, ...contagem);
  return {
    id: e.id, pergunta: e.pergunta, tipo: e.tipo, opcoes: e.opcoes, secreto: e.secreto, soFim: e.soFim, aberta: e.aberta,
    encerraEm: null, criadaEm: e.criadaEm, encerradaEm: e.encerradaEm,
    contagem: esconde ? null : contagem, pct: esconde ? null : pct, total,
    vencedores: esconde || max === 0 ? [] : contagem.flatMap((c, i) => (c === max ? [i] : [])),
    meuVoto: e.votosDe.get(eu) ?? null,
  };
}
const mensagem = (texto) => ({ id: uid(srv.seq++), programa_id: 'sala-empire-tv', user_name: 'Empire TV', user_id: 'empire-tv', user_photo: null, text: texto, reply_to: null, created_at: new Date().toISOString() });
const MENSAGENS_BASE = [1, 2, 3].map((n) => ({ id: uid(n), programa_id: 'sala-empire-tv', user_name: 'Oruã', user_id: 'u1', user_photo: null, text: `mensagem ${n}`, reply_to: null, created_at: new Date(Date.now() - (10 - n) * 60_000).toISOString() }));

async function abrir(browser, { versao, perfil, largura = 390, altura = 844 }) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, serviceWorkers: 'block', hasTouch: true });
  await loginFalso(ctx, { perfil });
  const page = await ctx.newPage();
  page.estado = versao === 'beta' ? estadoBeta({ modo: 'todos', versao: 'beta' }) : estadoBeta({ modo: 'desligado', versao: 'anterior' });
  const erros = [];
  coletarErros(page, BASE, erros);
  const eu = USUARIOS[perfil].id;
  let sb = null;
  await instalarRotas(page, BASE, {
    ...DADOS_PADRAO,
    '/api/tv/programas': () => ({ success: true, kick: {}, data: GRADE, sala: SALA }),
    '/api/tv/presenca': (req) => (req.method() === 'POST' ? { ok: true } : { success: true, data: [] }),
    '/api/tv/enquetes': (req) => {
      if (req.method() !== 'POST') return { ok: true, enquetes: srv.enquetes.map((e) => vista(e, eu)) };
      const b = req.postDataJSON();
      srv.criadas.push(b);
      const id = `n${srv.criadas.length}`;
      for (const e of srv.enquetes) if (e.aberta) { e.aberta = false; e.encerradaEm = Date.now(); }
      srv.enquetes.unshift({
        id, pergunta: b.pergunta, tipo: b.tipo, opcoes: b.tipo === 'nota' ? notas(b.nota_min ?? 7, b.nota_max ?? 10) : b.opcoes,
        secreto: b.secreto !== false, soFim: b.so_fim === true, aberta: true, criadaEm: Date.now(), encerradaEm: null, votosDe: new Map(),
      });
      const m = mensagem(`ENQ::${id}`); srv.mensagens.push(m); sb?.empurrar(m);
      return { ok: true, id };
    },
    '/api/tv/enquetes/votar': (req) => {
      const b = req.postDataJSON();
      srv.votosPost.push({ versao, perfil, ...b });
      const e = srv.enquetes.find((x) => x.id === b.enquete_id);
      if (!e || !e.aberta) return { ok: false, erro: 'Enquete encerrada.' };
      e.votosDe.set(eu, b.opcoes);
      return { ok: true };
    },
    '/api/tv/enquetes/encerrar': (req) => {
      const b = req.postDataJSON();
      const e = srv.enquetes.find((x) => x.id === b.enquete_id);
      if (e?.aberta) { e.aberta = false; e.encerradaEm = Date.now(); const m = mensagem(`ENQRES::${e.id}`); srv.mensagens.push(m); sb?.empurrar(m); }
      return { ok: true, encerrada: true };
    },
  });
  sb = await simularChatSupabase(page, { mensagens: [...MENSAGENS_BASE, ...srv.mensagens], reacoes: [] });
  return { page, ctx, erros };
}

async function entrarNaSala(page) {
  await page.goto(BASE + '/tv');
  const b = page.getByRole('button', { name: /Assistir agora|Entrar na sala/ }).first();
  await b.waitFor({ timeout: 30000 });
  await b.click();
  await page.locator('[id^="tvmsg-"]').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1200);
}
const foto = async (p, nome) => { if (FOTOS) await p.screenshot({ path: join(FOTOS, `${nome}.png`) }); };
/** Abre a faixa da enquete (se recolhida) e devolve o cartão embutido. */
async function abrirFaixa(page, id) {
  const faixa = page.locator(`[data-enquete-faixa="${id}"]`);
  await faixa.waitFor({ timeout: 15000 });
  const bt = faixa.locator('button[aria-expanded]').first();
  if ((await bt.getAttribute('aria-expanded')) !== 'true') await bt.click();
  await page.waitForTimeout(500);
  return faixa;
}
const caixas = (loc) => loc.evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { t: el.textContent.trim(), w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 }; }));

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

// ================================================================ A + B: Beta, admin
{
  const { page, ctx, erros } = await abrir(browser, { versao: 'beta', perfil: 'admin' });
  await entrarNaSala(page);
  await page.locator('[data-caixa-beta] button[aria-label="Criar enquete (só admin)"]').click();
  const folha = page.locator('[role=dialog][aria-label="Nova enquete"]');
  await folha.waitFor({ timeout: 5000 });
  const chips = await folha.locator('button[aria-pressed]').allTextContents();
  rec('A. [beta] folha com os três tipos: Escolha única, Múltipla escolha, Nota', ['Escolha única', 'Múltipla escolha', 'Nota'].every((t) => chips.includes(t)), chips);
  await folha.getByRole('button', { name: 'Nota', exact: true }).click();
  await page.waitForTimeout(300);
  rec('A. [beta] Nota escolhida: as opções somem e aparece "De [7] a [10]"',
    (await folha.locator('input[aria-label^="Opção"]').count()) === 0 &&
    (await folha.locator('select[aria-label="Nota mínima"]').inputValue()) === '7' &&
    (await folha.locator('select[aria-label="Nota máxima"]').inputValue()) === '10' &&
    (await folha.locator('label[for="tv-nova-enq-nota-min"]').innerText()) === 'De' && (await folha.locator('label[for="tv-nova-enq-nota-max"]').innerText()) === 'a' &&
    (await folha.locator('[data-nota-faixa] p').innerText()).startsWith('4 notas'), await folha.locator('[data-nota-faixa]').innerText().catch(() => ''));
  rec('A. [beta] as chaves continuam (Voto anônimo, Resultado só no fim, Encerrar sozinha)',
    (await folha.getByRole('button', { name: 'Voto anônimo' }).count()) === 1 && (await folha.getByRole('button', { name: 'Resultado só no fim' }).count()) === 1 && (await folha.getByRole('button', { name: 'Em 5 min' }).count()) === 1, null);
  const selBox = await caixas(folha.locator('select'));
  rec('A. [beta] campos De/a com toque ≥ 44 de altura', selBox.every((b) => b.h >= 44), selBox);
  await folha.locator('#tv-nova-enq-pergunta').fill('Nota da apresentação?');
  await page.waitForTimeout(400); // botão Publicar termina a transição de "desligado" para "ligado"
  await foto(page, 'A-folha-nota');
  await folha.getByRole('button', { name: /Publicar no chat/ }).click();
  await page.waitForTimeout(1200);
  const b = srv.criadas[0];
  rec('A. [beta] Publicar manda tipo "nota", nota_min 7 e nota_max 10', b && b.tipo === 'nota' && b.nota_min === 7 && b.nota_max === 10 && b.pergunta === 'Nota da apresentação?', b);
  rec('A. [beta] a folha fecha depois de publicar', !(await folha.isVisible().catch(() => false)), null);

  const faixa = await abrirFaixa(page, 'n1');
  rec('B. [beta] o cartão da Nota aparece na faixa (Nota de 7 a 10)', (await faixa.innerText()).includes('Nota de 7 a 10'), await faixa.innerText());
  const bts = await caixas(faixa.locator('button[data-nota]'));
  rec('B. [beta] 4 notas em fileira (7, 8, 9, 10), cada uma com toque ≥ 44×44', bts.map((x) => x.t).join() === '7,8,9,10' && bts.every((x) => x.w >= 44 && x.h >= 44), bts);
  const tops = await faixa.locator('button[data-nota]').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
  rec('B. [beta] as 4 notas na mesma linha', new Set(tops).size === 1, tops);
  await foto(page, 'B-cartao-votar');
  await faixa.locator('button[data-nota="9"]').click();
  await page.waitForTimeout(1200);
  rec('B. [beta] votar 9 manda a opção 2', JSON.stringify(srv.votosPost.at(-1)?.opcoes) === '[2]', srv.votosPost.at(-1));
  const media = await faixa.locator('[data-media-nota]').innerText().catch(() => '');
  rec('B. [beta] depois de votar aparece "Média 9,0"', /Média\s*9,0/.test(media), media);
  const barras = await faixa.locator('[data-barra-nota]').evaluateAll((els) => els.map((el) => ({ nota: el.getAttribute('data-barra-nota'), minha: el.hasAttribute('data-minha'), txt: el.innerText.replace(/\s+/g, ' '), rotulo: el.getAttribute('aria-label') })));
  rec('B. [beta] barras por nota (7 a 10) com o %, e ✓ só na minha', barras.length === 4 && barras.map((x) => x.nota).join() === '7,8,9,10' && barras.filter((x) => x.minha).map((x) => x.nota).join() === '9' && barras[2].txt === '100% ✓9' && barras[0].txt === '0% 7' && barras[2].rotulo === 'Nota 9: 1 voto, 100%, seu voto', barras);
  await foto(page, 'B-cartao-media');
  rec('[beta admin] 0 erro de console', erros.length === 0, erros);
  await ctx.close();
}

// ================================================================ C: versão anterior, jogador
{
  const { page, ctx, erros } = await abrir(browser, { versao: 'anterior', perfil: 'jogador' });
  await entrarNaSala(page);
  rec('C. [anterior] é a sala de antes (sem data-sala-beta)', (await page.locator('[data-sala-beta]').count()) === 0, null);
  const faixa = await abrirFaixa(page, 'n1');
  const bts = await caixas(faixa.locator('button[data-nota]'));
  rec('C. [anterior] o cartão mostra as notas 7 a 10 (toque ≥ 44×44)', bts.map((x) => x.t).join() === '7,8,9,10' && bts.every((x) => x.w >= 44 && x.h >= 44), bts);
  await foto(page, 'C-anterior-votar');
  await faixa.locator('button[data-nota="8"]').click();
  await page.waitForTimeout(1200);
  rec('C. [anterior] o voto conta (POST com a opção 1)', srv.votosPost.at(-1)?.versao === 'anterior' && JSON.stringify(srv.votosPost.at(-1)?.opcoes) === '[1]', srv.votosPost.at(-1));
  const media = await faixa.locator('[data-media-nota]').innerText().catch(() => '');
  rec('C. [anterior] média com os dois votos: 8,5', /Média\s*8,5/.test(media), media);
  await foto(page, 'C-anterior-media');
  rec('[anterior jogador] 0 erro de console', erros.length === 0, erros);
  await ctx.close();
}

// ================================================================ D: versão anterior, admin
{
  const { page, ctx, erros } = await abrir(browser, { versao: 'anterior', perfil: 'admin' });
  await entrarNaSala(page);
  await page.locator('button[aria-label="Nova enquete"]').first().click();
  const folha = page.locator('[role=dialog][aria-label="Nova enquete"]');
  await folha.waitFor({ timeout: 5000 });
  const tipos = await folha.locator('button[aria-pressed]').allTextContents();
  rec('D. [anterior] folha "Nova enquete" de antes: sem o chip Nota', !tipos.includes('Nota') && tipos.includes('Escolha única') && tipos.includes('Múltipla escolha') && (await folha.locator('select').count()) === 0, tipos);
  await foto(page, 'D-anterior-folha');
  await page.goBack();
  await page.waitForTimeout(800);
  rec('D. [anterior] 1 voltar fecha só a folha', !(await folha.isVisible().catch(() => false)), null);
  const faixa = await abrirFaixa(page, 'n1');
  await faixa.getByRole('button', { name: 'Encerrar', exact: true }).click();
  await page.waitForTimeout(300);
  await faixa.getByRole('button', { name: 'Encerrar', exact: true }).last().click();
  await page.waitForTimeout(1500);
  // Aviso de enquete da sala de antes: pílula de uma linha (botão) no chat.
  const aviso = page.locator('button', { hasText: 'Enquete encerrada' }).last();
  const txt = (await aviso.innerText().catch(() => '')).replace(/\s+/g, ' ');
  rec('D. [anterior] aviso no chat: "🏁 Enquete encerrada: média 8,5 · Ver resultado"', txt.includes('🏁 Enquete encerrada: média 8,5 · Ver resultado'), txt);
  await foto(page, 'D-anterior-aviso');
  rec('[anterior admin] 0 erro de console', erros.length === 0, erros);
  await ctx.close();
}

// ================================================================ E: Beta, jogador — aviso e Nota de 0 a 10
{
  // Uma Nota de 0 a 10 aberta (11 notas), sem voto do jogador.
  srv.enquetes.unshift({ id: 'n9', pergunta: 'De 0 a 10, a noite?', tipo: 'nota', opcoes: notas(0, 10), secreto: true, soFim: false, aberta: true, criadaEm: Date.now(), encerradaEm: null, votosDe: new Map() });
  const { page, ctx, erros } = await abrir(browser, { versao: 'beta', perfil: 'jogador' });
  await entrarNaSala(page);
  const aviso = page.locator('[data-chat-beta] [data-aviso-enquete="n1"]').last();
  const txt = (await aviso.innerText().catch(() => '')).replace(/\s+/g, ' ');
  rec('E. [beta] aviso no chat: "🏁 Enquete encerrada: média 8,5 · Ver resultado"', txt.includes('🏁 Enquete encerrada: média 8,5 · Ver resultado'), txt);
  const faixa = await abrirFaixa(page, 'n9');
  const bts = await caixas(faixa.locator('button[data-nota]'));
  rec('E. [beta] 0 a 10: 11 notas, cada uma com toque ≥ 44×44', bts.length === 11 && bts.every((x) => x.w >= 44 && x.h >= 44), bts);
  const fileira = faixa.locator('[role=group][aria-label="Notas"]');
  const rola = await fileira.evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }));
  rec('E. [beta] no celular a fileira rola (não cabe) e tem a seta para a direita', rola.sw > rola.cw && (await faixa.locator('button[aria-label="Rolar para a direita"]').count()) === 1, rola);
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  rec('E. [beta] a página não ganhou rolagem lateral', sobra <= 0, sobra);
  await fileira.evaluate((el) => { el.scrollLeft = el.scrollWidth; });
  await page.waitForTimeout(400);
  const dez = await faixa.locator('button[data-nota="10"]').boundingBox();
  const vis = await fileira.boundingBox();
  rec('E. [beta] rolando até o fim, o 10 aparece inteiro', dez && vis && dez.x >= vis.x - 0.5 && dez.x + dez.width <= vis.x + vis.width + 0.5, { dez, vis });
  await faixa.locator('button[data-nota="10"]').click();
  await page.waitForTimeout(1200);
  rec('E. [beta] votar 10 manda a opção 10', JSON.stringify(srv.votosPost.at(-1)?.opcoes) === '[10]', srv.votosPost.at(-1));
  rec('E. [beta] média 10,0 depois de votar', /Média\s*10,0/.test(await faixa.locator('[data-media-nota]').innerText().catch(() => '')), null);
  const cols = await caixas(faixa.locator('[data-barra-nota]'));
  const topos = await faixa.locator('[data-barra-nota]').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
  const vazam = await faixa.locator('[data-barra-nota] span, [data-barra-nota] b').evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth + 0.5 || el.getBoundingClientRect().width > el.parentElement.getBoundingClientRect().width + 0.5).length);
  rec('E. [beta] as 11 barras numa linha só, sem texto vazando da coluna', cols.length === 11 && new Set(topos).size === 1 && vazam === 0, { cols, vazam });
  await foto(page, 'E-zero-a-dez');
  rec('[beta jogador] 0 erro de console', erros.length === 0, erros);
  await ctx.close();
}

await browser.close();
const falhas = resultados.filter((r) => !r.ok);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} OK`);
process.exit(falhas.length ? 1 : 0);
