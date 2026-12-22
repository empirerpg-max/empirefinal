// Fórum do Beta: tocar num tópico tem de ABRIR NA HORA (fase 1 de velocidade, 09/12).
//
// POR QUE EXISTE (relato do dono): "ao abrir um tópico do fórum ele demora MUITO pra carregar e às vezes até pede pra
// carregar de novo. eu quero um site fluido, que eu clique e abra na hora as informações". Três coisas faziam a espera:
//   1. o pedaço de JavaScript da página só começava a baixar no toque, atrás de um `<Suspense fallback={null}>` (nada
//      na tela até ele chegar);
//   2. a página não mostrava nada do que a LISTA já tinha na mão (título, artista, capa) — só esqueleto;
//   3. o tópico era lido sem cache nenhum: sair e voltar custava a busca inteira outra vez.
//
// Este roteiro mede isso com o servidor LENTO de propósito (`atrasoApiMs`): só o navegador mostra o que a pessoa vê na
// janela entre o toque e a resposta. Teste e `tsc` passavam com a tela branca — foi preciso o navegador pra ver.
//
//   node scripts/navegador/forum-abre-na-hora.mjs     (BASE padrão :8799)
//
// O roteiro SABE reprovar (provado por mutação, 09/12): tirar a prévia do `abrir` do Fórum reprova as 5 conferências de
// "em 700 ms" (música e vídeo); pôr `gcTime: 0` em `opcoesTopico` (jogar fora o guardado ao sair) reprova as 2 de
// reabrir. Um roteiro que aprova tudo sempre não prova nada.
import { carregarPlaywright, abrirPagina, BASE_PADRAO } from './comum.mjs';
import { DADOS_MEDIR, topicoSimulado } from './medir-pedidos.mjs';

const BASE = BASE_PADRAO;
const ATRASO_MS = Number(process.env.ATRASO_API_MS) || 3000;
// Quanto a pessoa aceita esperar pelo primeiro desenho depois do toque.
const NA_HORA_MS = Number(process.env.NA_HORA_MS) || 700;
const falhas = [];
/** `o que` é o comportamento exigido; `por que` só aparece quando ele falha. */
const confere = (cond, oQue, porQue = '') => {
  if (cond) console.log(`OK    ${oQue}`);
  else { falhas.push(oQue); console.log(`FALHA ${oQue}${porQue ? ` — ${porQue}` : ''}`); }
  return !!cond;
};

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

// Capa na LISTA: é ela que a prévia leva para a página (sem capa na lista não há o que medir aqui).
const CAPA = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#4338ca"/></svg>');
const MUSICAS = [
  { id: 'm1', telegramTopicId: 'm1', title: 'Vidro Quebrado', artist: 'Nova Valente', coverUrl: CAPA, metacritic: '91', releaseDate: '10/11/2026', releaseDateIso: '2026-11-10' },
];
const VIDEOS = [
  { id: 'v1', telegramTopicId: 'v1', title: 'Clipe Teste', artist: 'Nova Valente', coverUrl: CAPA, tipo_video: 'Clipe', metacritic: '80', releaseDateIso: '2026-11-25' },
];
const topico = (tipo, id, title, artist) => {
  const t = topicoSimulado(tipo);
  return { success: true, data: { ...t.data, media: { ...t.data.media, id, telegramTopicId: id, topicId: id, title, artist, displayArtists: artist } } };
};
const DADOS = {
  ...DADOS_MEDIR,
  '/api/empire-play/musicas': { success: true, data: MUSICAS },
  '/api/empire-play/videos': { success: true, data: VIDEOS },
  '/api/empire-play/albuns': { success: true, data: [] },
  '/api/empire-play/forum/musicas/m1': topico('musica', 'm1', 'Vidro Quebrado', 'Nova Valente'),
  '/api/empire-play/forum/videos/v1': topico('video', 'v1', 'Clipe Teste', 'Nova Valente'),
};

/** Abre o Fórum com a lista já na tela e TODA resposta de `/api/*` atrasada. */
async function forumLento({ atraso = ATRASO_MS, largura = 390 } = {}) {
  const r = await abrirPagina(browser, { largura, altura: 844, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta' }, dados: DADOS, base: BASE, agora: null });
  // Visita rápida pra gravar o Beta no aparelho (sem isso o 1º desenho seria o da versão anterior).
  await r.page.goto(BASE + '/notificacoes');
  await r.page.waitForTimeout(1500);
  await r.page.goto(BASE + '/empire-play/forum');
  // A lista inteira já na tela ANTES de ligar o atraso: o que se mede é só a abertura do tópico.
  await r.page.locator('[data-inv="FO-10"]').first().waitFor({ state: 'visible', timeout: 15000 });
  await r.page.waitForTimeout(600);
  r.page.atrasoApiMs = atraso;
  return r;
}

const linha = (page, titulo) => page.locator(`li:has([data-inv="FO-10"]):has-text("${titulo}")`).locator('[data-inv="FO-10"]').first();
const tela = (page) => page.locator('[data-tela="lancamento"], [data-tela="lancamento-esqueleto"]');

/** O que está na tela do lançamento `ms` depois do toque: título visível, capa com tamanho e se é só esqueleto. */
async function depoisDoToque(page, titulo, ms) {
  await linha(page, titulo).click();
  await page.waitForTimeout(ms);
  return page.evaluate((t) => {
    const el = document.querySelector('[data-tela="lancamento"], [data-tela="lancamento-esqueleto"]');
    if (!el) return { abriu: false };
    const texto = (el.innerText || '').replace(/\s+/g, ' ');
    const imagens = [...el.querySelectorAll('img')].filter((i) => { const r = i.getBoundingClientRect(); return r.width > 80 && r.height > 60; });
    // A faixa do player: o lugar do vídeo já reservado E pintado de preto. Lê a COR PINTADA, não a classe — isto era
    // `.bg-black`, que na fase 5 virou o token `bg-veu-100` (vale `black` nos dois temas) e a conferência reprovou
    // pelo rename, com a tela certa. Cor pintada não depende de como a classe se chama na próxima rodada.
    const faixa = el.querySelector('.aspect-video');
    let faixaPreta = false;
    if (faixa) {
      const r = faixa.getBoundingClientRect();
      if (r.width > 200 && r.height > 100) {
        // Entre a imagem e a tela (não a tela inteira): PRETO, não só escuro. No tema escuro o fundo da página já é
        // quase preto (#0b0620), então "escuro" passaria mesmo sem faixa nenhuma — provado por mutação em 14/12.
        for (let n = faixa; n && n !== el; n = n.parentElement) {
          const p = (getComputedStyle(n).backgroundColor.match(/-?[\d.]+/g) || []).map(Number);
          if (p.length < 3) continue;
          if ((p.length > 3 ? p[3] : 1) < 0.9) continue; // transparente: quem pinta é quem está atrás
          faixaPreta = p[0] <= 8 && p[1] <= 8 && p[2] <= 8;
          break;
        }
      }
    }
    return { abriu: true, titulo: texto.includes(t), artista: texto.includes('Nova Valente'), capa: imagens.length > 0, faixaPreta };
  }, titulo);
}

try {
  // ---------------------------------------------------------------- 1. música: título, artista e capa no toque
  {
    const { page, ctx } = await forumLento();
    const r = await depoisDoToque(page, 'Vidro Quebrado', NA_HORA_MS);
    confere(r.abriu, `música: a tela abre em ${NA_HORA_MS} ms`, 'nada na tela (branco)');
    confere(r.titulo, `música: o título em ${NA_HORA_MS} ms`, 'só esqueleto, sem o título que a lista já tinha');
    confere(r.artista, `música: o artista em ${NA_HORA_MS} ms`, 'sem o artista que a lista já tinha');
    confere(r.capa, `música: a capa em ${NA_HORA_MS} ms`, 'sem a capa que a lista já tinha');
    // E quando a resposta chega, os comentários entram de verdade (não é só fachada).
    const chegou = await page.getByText('A produção é absurda.').first().waitFor({ state: 'visible', timeout: ATRASO_MS + 6000 }).then(() => true).catch(() => false);
    confere(chegou, 'música: os comentários chegam quando o servidor responde', 'a tela ficou só com a prévia');
    await ctx.close();
  }

  // ---------------------------------------------------------------- 2. vídeo: sem salto de layout (faixa preta já no lugar)
  {
    const { page, ctx } = await forumLento();
    const r = await depoisDoToque(page, 'Clipe Teste', NA_HORA_MS);
    confere(r.titulo, `vídeo: o título em ${NA_HORA_MS} ms`, 'só esqueleto');
    confere(r.faixaPreta, `vídeo: a faixa do player já no lugar em ${NA_HORA_MS} ms`, 'sem a faixa preta: a tela vai dar um salto quando o vídeo chegar');
    await ctx.close();
  }

  // ---------------------------------------------------------------- 3. reabrir o mesmo tópico: instantâneo (cache)
  {
    const { page, ctx } = await forumLento();
    await linha(page, 'Vidro Quebrado').click();
    await page.getByText('A produção é absurda.').first().waitFor({ state: 'visible', timeout: ATRASO_MS + 6000 });
    await page.evaluate(() => history.back());
    await page.waitForTimeout(800);
    confere(await page.locator('[data-inv="FO-10"]').first().isVisible(), 'reabrir: o voltar devolve a lista');
    const t0 = Date.now();
    await linha(page, 'Vidro Quebrado').click();
    const voltouNaHora = await page.getByText('A produção é absurda.').first().waitFor({ state: 'visible', timeout: 1200 }).then(() => Date.now() - t0).catch(() => null);
    confere(voltouNaHora !== null, 'reabrir: o tópico já visto volta com os comentários na hora', `esperou mais de 1,2 s com o servidor a ${ATRASO_MS} ms: o cache não está servindo`);
    if (voltouNaHora !== null) console.log(`      reabriu com comentários em ${voltouNaHora} ms (servidor a ${ATRASO_MS} ms)`);
    confere(!(await page.locator('[data-estado="carregando"]').first().isVisible().catch(() => false)), 'reabrir: sem esqueleto de novo', 'mostrou esqueleto com o tópico já guardado');
    await ctx.close();
  }

  // ---------------------------------------------------------------- 4. link direto (sem prévia): esqueleto, nunca branco
  // Aqui a janela medida NÃO é a do toque: abrir um link do zero sobe o app inteiro, e isso leva mais que `NA_HORA_MS`
  // em qualquer caso. O que se mede é outra coisa: chegando sem prévia (notificação, link do player), a tela tem de
  // desenhar ESQUELETO enquanto espera — nunca ficar sem nada. Por isso a resposta demora bem mais (`ATRASO_LINK_MS`).
  {
    const ATRASO_LINK_MS = ATRASO_MS * 4;
    const r = await abrirPagina(browser, { largura: 390, altura: 844, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta' }, dados: DADOS, base: BASE, agora: null });
    await r.page.goto(BASE + '/notificacoes');
    await r.page.waitForTimeout(1500);
    r.page.atrasoApiMs = ATRASO_LINK_MS;
    await r.page.goto(BASE + '/empire-play/forum?tab=musicas&id=m1');
    const apareceu = await r.page.locator('[data-tela="lancamento"], [data-tela="lancamento-esqueleto"]').first()
      .waitFor({ state: 'visible', timeout: ATRASO_LINK_MS }).then(() => true).catch(() => false);
    confere(apareceu, 'link direto: a tela aparece antes da resposta', `nada em ${ATRASO_LINK_MS} ms`);
    const vazio = apareceu && await r.page.evaluate(() => {
      const el = document.querySelector('[data-tela="lancamento"], [data-tela="lancamento-esqueleto"]');
      return el.querySelectorAll('.animate-pulse, [data-estado="carregando"]').length > 0 ? null : 'sem esqueleto (nada desenhado esperando)';
    });
    if (apareceu) confere(vazio === null, 'link direto: desenha esqueleto enquanto espera', String(vazio));
    await r.ctx.close();
  }
} finally {
  await browser.close();
}

console.log(`\n${falhas.length ? `${falhas.length} FALHA(S)` : 'tudo certo'}`);
process.exit(falhas.length ? 1 : 0);
