// Capturas protótipo | app lado a lado, para conferir a fidelidade visual de cada tela.
// Um PNG por cena × largura: protótipo à esquerda, app à direita, rótulo em cima.
//
// Uso (app de pé em BASE, padrão http://localhost:8799):
//   CENAS=inicio,imperio FOTOS=pasta LARGURAS=390,768,1300 node scripts/navegador/lado-a-lado.mjs
//   (CENAS sem valor = todas as cenas da tabela CENAS abaixo)
//   opcional: LEGENDAS=arquivo.json — { "<cena>": { "confere": "o que a captura confere",
//   "falta": ["diferença que ficou (e a fase que resolve)", ...] } }: escreve essas linhas no
//   alto da própria captura, para quem a vê saber o que olhar e o que ainda é diferente.
//
// Protótipo: docs/superpowers/prototipos/2026-11-25-nova-navegacao.html aberto em file://
// com a rede bloqueada; tamanho pelo seletor do protótipo ([data-device="phone"|"tablet"|
// "desktop"]), fonte "Geist (escolhida)", tema escuro; tela pelo botão "Ver" da lista
// de telas (chama irPara(id) do protótipo) ou pelas funções do próprio protótipo.
// App: dados falsos de comum.mjs, relógio fixo, mesma altura da tela do protótipo.
//
// Cada task que cria tela soma uma cena em CENAS.

import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { capa as capaDegrade, HISTORICO_CATALOGO, DADOS_CAPAS, DADOS_BIBLIOTECA, DADOS_FORUM, DADOS_CHARTS_VARIACAO } from './dados-capturas-2-3.mjs';
import { chartsSimulados, playlistsSimuladas } from './dados-charts-2-3.mjs';
import { carregarPlaywright, abrirPagina, simularChatSupabase, simularFotosLook, BASE_PADRAO, DADOS_INICIO, DADOS_PLAYER, DADOS_PONTO, DADOS_TV_ABA, irNoApp } from './comum.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const PROTOTIPO = pathToFileURL(resolve(AQUI, '../../docs/superpowers/prototipos/2026-11-25-nova-navegacao.html')).href;
const FOTOS = process.env.FOTOS || join(AQUI, 'saida', 'lado-a-lado');
const LARGURAS = (process.env.LARGURAS || '390,768,1300').split(',').map(Number);
const BASE = BASE_PADRAO;

/** Abre a tela `id` do protótipo pelo botão "Ver" (irPara do protótipo). */
const ver = (id) => async (page) => { await page.evaluate((k) => document.querySelector(`[data-ver="${k}"]`).click(), id); };
const BETA = { modo: 'todos', versao: 'beta', boasVindasVistas: true };
/** App: toca "Vidro Quebrado" (lista de músicas) e vai ao Início sem recarregar; `aberto` abre o "Tocando agora". */
const tocarNoApp = (aberto) => async (page) => {
  await page.getByText('Vidro Quebrado', { exact: true }).first().click({ timeout: 15000 });
  await page.waitForTimeout(1200);
  await irNoApp(page, '/', 2200);
  if (aberto) { await page.click('[data-player-beta]', { position: { x: 120, y: 20 } }); await page.waitForSelector('[aria-label="Tocando agora"]'); }
};
const abrirCriarApp = async (page) => {
  const largo = page.viewportSize().width >= 1000;
  if (largo) await page.locator('aside button', { hasText: 'Criar' }).first().click();
  else await page.click('header button[aria-label="Criar"]');
  await page.waitForSelector('[role=dialog][aria-label="Criar"]');
};

/** Protótipo: Premiações › "Ver todos" e, com `detalhe`, o 2º pôster da vitrine. */
const abrirAwardsProto = (detalhe) => async (page) => {
  await ver('premiacoes')(page); await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('#box [data-open="awardsAll"]').click()); await page.waitForTimeout(700);
  if (detalhe) { await page.evaluate(() => [...document.querySelectorAll('#box .stackPage [data-open="award"]')].at(-5).click()); await page.waitForTimeout(700); }
};
/** App: Início › Premiações › "Ver todos" e, com `detalhe`, o 2º pôster da vitrine. */
const abrirAwardsApp = (detalhe) => async (page) => {
  await page.waitForSelector('[data-secao="awards"] a:has-text("Ver todos")', { timeout: 15000 });
  await page.locator('[data-secao="awards"] a:has-text("Ver todos")').click();
  await page.waitForSelector('[data-awards-beta][data-estado="ok"] a', { timeout: 15000 }); await page.waitForTimeout(600);
  if (detalhe) { await page.locator('[data-awards-beta] a').nth(1).click(); await page.getByText('Vencedor').first().waitFor({ timeout: 15000 }); await page.waitForTimeout(800); }
};

/** Grade da sala do Beta: o 1º programa vira premiação (Red Carpet), 1.214 assistindo, Kick ao vivo. */
const GRADE_TV = DADOS_INICIO['/api/tv/programas'];
const SALA_TV_PREMIACAO = {
  ...GRADE_TV,
  data: GRADE_TV.data.map((p, i) => (i === 0 ? { ...p, tipo_evento: 'EVENTOS OFICIAIS, PREMIAÇÕES, SUPERBOWL', espectadores: 1214, stream_url: 'https://kick.com/empiretv' } : p)),
};

/**
 * Chat da sala como o do protótipo (`pages.tv()` › `MSG`): as 7 mensagens (nomes, textos, a citação
 * e as reações), a pílula "✨ Íris Sol chegou ao Red Carpet do VMA" depois da 4ª e o aviso da
 * enquete aberta no fim, a partir de 20:02 (hora do aparelho, no dia do relógio fixo). Papéis:
 * "Empire TV" é a equipe (o admin compartilhado); os nomes de artista do protótipo comentam como
 * jogador (fã): no chat da TV não há papel de artista (decisão do dono, Task 12).
 */
const MSG_PROTOTIPO = [
  ['Oruã', 'o vestido da Nova tá surreal', null, [['❤️', 12]]],
  ['Bia Kalli', 'KAI CHEGOU 😱', null, [['😱', 8], ['🔥', 5]]],
  ['Empire TV', 'Já já abrimos a enquete da noite 👀', null, []],
  ['Lumi Ray', 'alguém sabe a ordem das apresentações?', null, []],
  ['Dante Cruz', 'primeiro a Nova, depois o The Velvet Arc', 3, [['👏', 3]]],
  ['Íris Sol', 'tô no backstage, já já entro', null, [['❤️', 21]]],
  ['Kai Monroe', 'obrigado pelo carinho de vocês 🖤', null, [['❤️', 40], ['🔥', 9]]],
];
const ENQUETE_PROTOTIPO = { id: 'e1', pergunta: 'Melhor look da noite?', tipo: 'unica', opcoes: ['Nova Valente', 'Íris Sol', 'The Velvet Arc', 'Kai Monroe'], secreto: true, soFim: false, aberta: true, encerraEm: null, criadaEm: Date.parse('2026-12-01T15:00:00Z'), encerradaEm: null, contagem: [46, 38, 16, 12], pct: [41, 34, 14, 11], total: 112, vencedores: [0], meuVoto: null };
async function chatDoPrototipo(page) {
  const t0 = new Date(2026, 11, 1, 20, 2).getTime();
  const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const linha = (n, user_name, user_id, text, extra = {}) => ({ id: id(n), programa_id: 'sala-empire-tv', user_name, user_id, user_photo: null, text, reply_to: null, created_at: new Date(t0 + n * 30_000).toISOString(), ...extra });
  const mensagens = [];
  const reacoes = [];
  MSG_PROTOTIPO.forEach(([nome, texto, cita, re], k) => {
    const n = k + 1 + (k >= 4 ? 1 : 0); // a pílula do Red Carpet entra depois da 4ª
    const citada = cita != null ? MSG_PROTOTIPO[cita] : null;
    mensagens.push(linha(n, nome, nome === 'Empire TV' ? '810141686' : `fa-${k}`, texto, citada ? { reply_to: { id: id(cita + 1), user: citada[0], text: citada[1] } } : {}));
    for (const [emoji, total] of re) for (let i = 0; i < total; i++) reacoes.push({ mensagem_id: id(n), user_id: `r-${k}-${emoji}-${i}`, emoji });
  });
  mensagens.push(linha(5, 'Íris Sol', null, 'RC_ARRIVAL::post9::Íris Sol::Red Carpet do VMA'));
  mensagens.push(linha(9, 'Empire TV', 'empire-tv', 'ENQ::e1'));
  await simularChatSupabase(page, { mensagens, reacoes });
}
/** App: abre o menu da mensagem da Lumi Ray (botão direito, que no celular é segurar 500 ms). */
async function abrirMenuMensagemApp(page) {
  await page.waitForSelector('[data-sala-beta] [id^="tvmsg-"]', { timeout: 15000 });
  await page.waitForTimeout(600);
  const alvo = page.locator('[data-chat-beta] [id^="tvmsg-"]', { hasText: 'alguém sabe a ordem' }).locator('span.min-w-0').first();
  await alvo.evaluate((el) => el.closest('[id^="tvmsg-"]').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  const r = await alvo.boundingBox();
  await page.mouse.click(r.x + 30, r.y + 8, { button: 'right' });
  await page.waitForSelector('[role=dialog] [data-menu-reacoes]', { timeout: 5000 });
}
/** Enquete Nota já votada (9) com 28 votos: 7×3, 8×5, 9×12, 10×8 → média 8,9. */
const ENQUETE_NOTA = { ...ENQUETE_PROTOTIPO, pergunta: 'Nota da apresentação da Nova?', tipo: 'nota', opcoes: ['7', '8', '9', '10'], contagem: [3, 5, 12, 8], pct: [11, 18, 43, 29], total: 28, vencedores: [2], meuVoto: [2] };
const DADOS_SALA_CHAT = { ...DADOS_INICIO, '/api/tv/programas': SALA_TV_PREMIACAO, '/api/tv/enquetes': () => ({ ok: true, enquetes: [ENQUETE_PROTOTIPO] }) };
/** Protótipo: menu Empire TV › "Entrar na sala" (`pages.tv()`). */
const abrirSalaProto = async (page) => { await ver('tv')(page); await page.waitForTimeout(300); await page.evaluate(() => document.querySelector('[data-open="tv"]').click()); await page.waitForTimeout(700); };

/** @type {Record<string, { rotulo: string, prototipo: (page: any) => Promise<void>, app: { caminho: string, beta: object, perfil?: 'admin'|'jogador', antes?: (page: any) => Promise<void>, passos?: (page: any) => Promise<void> } }>} */
export const CENAS = {
  inicio: { rotulo: 'Início (moldura 1b)', prototipo: ver('inicio'), app: { caminho: '/', beta: BETA } },
  imperio: { rotulo: 'Meu Império', prototipo: ver('imperio'), app: { caminho: '/perfil', beta: BETA } },
  criar: { rotulo: 'Criar', prototipo: ver('criar'), app: { caminho: '/', beta: BETA, passos: abrirCriarApp } },
  ponto: { rotulo: 'Ponto', prototipo: ver('ponto'), app: { caminho: '/ponto', beta: BETA, dados: DADOS_PONTO } },
  // Para você em 3 alturas: topo e rolado até os títulos "Meus artistas" e "Próximos eventos" (nos dois).
  'para-voce': {
    rotulo: 'Início › Para você', prototipo: ver('inicio'), ancoras: [null, 'Meus artistas', 'Próximos eventos'],
    app: { caminho: '/', beta: BETA, dados: DADOS_INICIO },
  },
  premiacoes: { rotulo: 'Início › Premiações', prototipo: ver('premiacoes'), app: { caminho: '/?aba=premiacoes', beta: BETA, dados: DADOS_INICIO } },
  // Meu Império rolado até o grupo "Premiações e festivais" (no protótipo é tela empilhada: rola o .stackBody).
  'imperio-premiacoes': {
    rotulo: 'Meu Império › Premiações e festivais', prototipo: ver('imperio'), ancoras: ['Premiações e festivais'],
    rolarProto: ['#box .stackPage.in .stackBody', '#box .stackPage.in .h2 h3'],
    app: { caminho: '/perfil', beta: BETA, dados: DADOS_INICIO, titulos: '#app-scroll h2' },
  },
  // Popup de boas-vindas: no protótipo, o "Ver de novo" das notas ([data-oque-ext]); no app, abre sozinho na 1ª vez.
  'boas-vindas': {
    rotulo: 'Boas-vindas do Beta',
    prototipo: async (page) => { await page.evaluate(() => document.querySelector('[data-oque-ext]').click()); },
    app: {
      caminho: '/', beta: { ...BETA, boasVindasVistas: false }, dados: DADOS_INICIO,
      passos: (page) => page.waitForSelector('[role=dialog][aria-label="Bem-vindo ao Beta test"]'),
    },
  },
  // Como usar (tutorial): protótipo irPara('tutorial') com o 1º tema aberto; no app, /tutorial do Beta.
  // Player (Task 8): no protótipo o #mini com a faixa já está no Início; "Tocando agora" = tocar no #mini.
  'player-mini': {
    rotulo: 'Mini player (barra no computador)', prototipo: ver('inicio'),
    app: { caminho: '/empire-play/musicas', beta: BETA, dados: { ...DADOS_INICIO, ...DADOS_PLAYER }, passos: tocarNoApp(false) },
  },
  'player-aberto': {
    rotulo: 'Tocando agora',
    prototipo: async (page) => { await ver('inicio')(page); await page.waitForTimeout(400); await page.click('#mini', { position: { x: 120, y: 20 } }); },
    app: { caminho: '/empire-play/musicas', beta: BETA, dados: { ...DADOS_INICIO, ...DADOS_PLAYER }, passos: tocarNoApp(true) },
  },
  // Fileira do Início (Task 9): as 4 pílulas (Para você, Empire TV, Turnês, Premiações); deslizar troca entre elas.
  'inicio-fileira': {
    rotulo: 'Início › fileira (4 pílulas)', prototipo: ver('inicio'),
    app: { caminho: '/', beta: BETA, dados: DADOS_INICIO, passos: (page) => page.waitForSelector('[data-scroll-item="premiacoes"]') },
  },
  // Botão flutuante ＋ do Social (Task 10): no app com uma faixa tocando, o ＋ fica acima do mini/barra do player.
  'social-fab': {
    rotulo: 'Social › botão ＋ acima do player', prototipo: ver('social'),
    app: {
      caminho: '/empire-play/musicas', beta: BETA, dados: { ...DADOS_INICIO, ...DADOS_PLAYER },
      passos: async (page) => { await page.getByText('Vidro Quebrado', { exact: true }).first().click({ timeout: 15000 }); await page.waitForTimeout(1200); await irNoApp(page, '/social', 2500); },
    },
  },
  // Awards (Task 13): no protótipo, Início › Premiações › "Ver todos" (awardsAll) e o 2º pôster (award);
  // no app, o mesmo caminho (o "‹" diz Início na vitrine e Voltar no detalhe).
  awards: {
    rotulo: 'Awards (vitrine empilhada)', prototipo: abrirAwardsProto(false),
    app: { caminho: '/?aba=premiacoes', beta: BETA, dados: DADOS_INICIO, passos: abrirAwardsApp(false) },
  },
  award: {
    rotulo: 'Award (detalhe empilhado)', prototipo: abrirAwardsProto(true),
    app: { caminho: '/?aba=premiacoes', beta: BETA, dados: DADOS_INICIO, passos: abrirAwardsApp(true) },
  },
  // Notificações (fase 1d, Task 15): no protótipo, o sino do topo (`pages.notif()`); no app, o sino
  // abre /notificacoes. Lista simulada com os 2 tipos que o protótipo mostra e existem no app (Fórum,
  // Social) + o lembrete da TV; "Turnês" e "Imprensa" do protótipo ainda não têm fonte no servidor.
  notificacoes: {
    rotulo: 'Notificações (tela empilhada)',
    prototipo: async (page) => { await page.evaluate(() => document.getElementById('openNotif').click()); await page.waitForTimeout(700); },
    app: {
      caminho: '/', beta: BETA,
      dados: {
        ...DADOS_INICIO,
        '/api/notificacoes': { success: true, data: { unreadCount: 2, items: [
          { id: 'n1', autorNome: 'Bia Kalli', tipoMedia: 'musica', tituloMedia: 'Ruído Branco', topicId: 'T1', comentario: '', data: '5 min', lida: false, evento: 'comentario_forum' },
          { id: 'n2', autorNome: 'Oruã', tipoMedia: 'social', tituloMedia: '', topicId: 'P2', comentario: '', data: '20 min', lida: false, evento: 'curtida_social' },
          { id: 'n3', autorNome: 'Empire TV', tipoMedia: 'tv', tituloMedia: 'VMA 2026 · Cerimônia', topicId: 'row_11', comentario: 'começa às 21:30', data: '1 h', lida: true, evento: 'lembrete_tv' },
        ] } },
      },
      passos: async (page) => {
        await page.locator('header button[aria-label$="notificações não lidas"]').click({ timeout: 20000 });
        await page.waitForSelector('[data-notificacoes-beta] [data-notificacao]', { timeout: 15000 });
        await page.waitForTimeout(900);
      },
    },
  },
  // Notificações › estados e Configurar (Task 15, rodada 1): o protótipo não tem folha nem estados (lá
  // "Configurar" só mostra um aviso); a coluna da esquerda é a mesma tela do protótipo, de referência.
  'notificacoes-configurar': {
    rotulo: 'Notificações › Configurar (folha)', larguras: [390, 1300],
    prototipo: async (page) => { await page.evaluate(() => document.getElementById('openNotif').click()); await page.waitForTimeout(700); await page.evaluate(() => [...document.querySelectorAll('#box .stackPage button')].find((b) => b.textContent.trim() === 'Configurar').click()); await page.waitForTimeout(500); },
    app: {
      caminho: '/', beta: BETA, dados: { ...DADOS_INICIO, '/api/notificacoes/preferencias': { success: true, data: { prefs: { curtida_social: true, comentario_social: false, comentario_forum: true }, vapidPublicKey: 'k', pushDisponivel: true, inscrito: false } } },
      passos: async (page) => {
        await page.locator('header button[aria-label$="notificações não lidas"], header button[aria-label="Notificações"]').first().click({ timeout: 20000 });
        await page.waitForSelector('[data-notificacoes-beta] [data-notificacao]', { timeout: 15000 });
        await page.locator('[data-notificacoes-beta] [data-configurar]').click();
        await page.waitForSelector('[role=dialog][aria-label="Configurar notificações"]');
        await page.waitForTimeout(1000);
      },
    },
  },
  'notificacoes-vazio': {
    rotulo: 'Notificações › vazio', larguras: [390],
    prototipo: async (page) => { await page.evaluate(() => document.getElementById('openNotif').click()); await page.waitForTimeout(700); },
    app: {
      caminho: '/', beta: BETA, dados: { ...DADOS_INICIO, '/api/notificacoes': { success: true, data: { items: [], unreadCount: 0 } } },
      passos: async (page) => { await page.locator('header button[aria-label="Notificações"]').click({ timeout: 20000 }); await page.waitForSelector('[data-notificacoes-vazio]', { timeout: 15000 }); await page.waitForTimeout(500); },
    },
  },
  'notificacoes-erro': {
    rotulo: 'Notificações › erro', larguras: [390],
    prototipo: async (page) => { await page.evaluate(() => document.getElementById('openNotif').click()); await page.waitForTimeout(700); },
    app: {
      caminho: '/', beta: BETA, dados: { ...DADOS_INICIO, '/api/notificacoes': { success: false, error: 'Erro simulado' } },
      passos: async (page) => { await page.locator('header button[aria-label="Notificações"]').click({ timeout: 20000 }); await page.waitForSelector('[data-notificacoes-beta] [role=alert]', { timeout: 15000 }); await page.waitForTimeout(500); },
    },
  },
  // Empire TV (fase 1d, Task 1): menu = Início › Empire TV; sala = "Entrar na sala" (protótipo pages.tv()).
  'tv-menu': {
    rotulo: 'Empire TV (menu)', prototipo: ver('tv'),
    app: { caminho: '/tv', beta: BETA, dados: DADOS_INICIO },
  },
  // Sala do Beta (Task 9): programa de premiação (tem Red Carpet), 1.214 assistindo, canal da Kick
  // ao vivo (o embed fica bloqueado sem rede; os botões ⛶ e "Ativar som" aparecem por cima).
  // Task 11: o chat do Supabase simulado com as mensagens do protótipo (`chatDoPrototipo`), a
  // pílula do Red Carpet e a enquete aberta (faixa no topo e aviso no fim).
  'tv-sala': {
    rotulo: 'Empire TV (sala aberta)',
    prototipo: abrirSalaProto,
    app: {
      caminho: '/tv?sala=ao-vivo', beta: BETA,
      dados: DADOS_SALA_CHAT,
      antes: chatDoPrototipo,
      passos: async (page) => { await page.waitForSelector('[data-sala-beta] [id^="tvmsg-"]', { timeout: 15000 }); await page.waitForTimeout(600); },
    },
  },
  // Menu da mensagem (Task 11): no protótipo, tocar na mensagem da Lumi Ray; no app, segurar
  // (aqui o botão direito do mouse, mesmo menu) a mesma mensagem.
  'tv-sala-menu': {
    rotulo: 'Empire TV (sala › menu da mensagem)',
    prototipo: async (page) => { await abrirSalaProto(page); await page.evaluate(() => document.querySelector('#box [data-tvmsg="Lumi Ray"]').click()); await page.waitForTimeout(600); },
    app: { caminho: '/tv?sala=ao-vivo', beta: BETA, dados: DADOS_SALA_CHAT, antes: chatDoPrototipo, passos: abrirMenuMensagemApp },
  },
  // Celular deitado (Task 12): no protótipo, ⤢ (`[data-tvland]`) gira a sala dentro do celular
  // (a captura é desvirada com `girarProto`); no app, a janela de 844×390 (celular deitado de
  // verdade). Só na largura de celular (`larguras`): no tablet deitado e no computador a sala é a coluna
  // (o 768 em pé é o retrato, igual ao celular), que a cena `tv-sala` (768 e 1300) já compara com as molduras do protótipo.
  'tv-sala-deitado': {
    rotulo: 'Empire TV (sala, celular deitado)',
    larguras: [390],
    girarProto: 270,
    prototipo: async (page) => { await abrirSalaProto(page); await page.evaluate(() => document.querySelector('#box [data-tvland]').click()); await page.waitForTimeout(600); },
    app: {
      caminho: '/tv?sala=ao-vivo', beta: BETA, dados: DADOS_SALA_CHAT, antes: chatDoPrototipo,
      viewport: { largura: 844, altura: 390 },
      passos: async (page) => { await page.waitForSelector('[data-sala-beta][data-layout="deitado"] [id^="tvmsg-"]', { timeout: 15000 }); await page.waitForTimeout(600); },
    },
  },
  // Aba Início › Empire TV do Beta (fase 1d, Task 13): no protótipo, a aba `inicio()` › tv (cartão
  // ao vivo, "Grade de hoje" e "Arquivo"); no app, cartão da sala, calendário do mês (hoje
  // selecionado, a lista do dia embaixo) e o Red Carpet guardado. 2ª altura: rolado até
  // "Arquivo" (protótipo) e "Red Carpet" (app), a seção que tomou o lugar dela.
  'tv-aba': {
    rotulo: 'Início › Empire TV (aba)', prototipo: ver('tv'), ancoras: [null, ['Arquivo', 'Red Carpet']],
    app: {
      caminho: '/tv', beta: BETA, dados: DADOS_TV_ABA, antes: simularFotosLook,
      rolador: '[data-aba-empire-tv]', titulos: '[data-aba-empire-tv] h3',
      passos: async (page) => { await page.waitForSelector('[data-galeria-rc="ok"] [data-foto-rc]', { timeout: 15000 }); await page.waitForTimeout(600); },
    },
  },
  // Folha "Me avise antes de começar" (Task 14): no protótipo, o sininho de "Red Carpet do VMA" em
  // Próximos eventos (com lembrete de 30 min já combinado: ✓ e "Não avisar mais"); no app, o sino
  // do mesmo programa em Início › Para você, com o mesmo lembrete vindo do servidor.
  lembrar: {
    rotulo: 'Folha "Lembrar" (Próximos eventos)',
    prototipo: async (page) => {
      await ver('inicio')(page); await page.waitForTimeout(300);
      // Combina "30 minutos antes" pela própria folha e a reabre (mostra ✓ e "Não avisar mais").
      const abrir = () => page.evaluate(() => document.querySelector('#box [data-lembrar="Red Carpet do VMA"]').click());
      await abrir(); await page.waitForTimeout(500);
      await page.evaluate(() => document.querySelector('#sheet [data-lembrar-op="30 minutos antes"]').click()); await page.waitForTimeout(600);
      await abrir(); await page.waitForTimeout(700);
    },
    app: {
      caminho: '/', beta: BETA,
      dados: { ...DADOS_INICIO, '/api/tv/lembretes': { ok: true, lembretes: [{ programaId: '7', antecedenciaMin: 30 }] } },
      passos: async (page) => {
        await page.locator('[data-sino-lembrar="7"]').click({ timeout: 15000 });
        await page.waitForSelector('[role=dialog][aria-label="Me avise antes de começar"]', { timeout: 8000 });
        await page.waitForTimeout(700);
      },
    },
  },
  // Sino no cartão "Próximo:" da aba Empire TV (Task 14): sem nada no ar, o cartão mostra o próximo
  // programa e o sino no canto. O protótipo só tem o cartão "ao vivo" (sem sino): serve de referência de tamanho.
  'lembrar-cartao': {
    rotulo: 'Início › Empire TV (cartão "Próximo:" com sino)', prototipo: ver('tv'),
    app: {
      caminho: '/tv', beta: BETA, antes: simularFotosLook,
      dados: { ...DADOS_TV_ABA, '/api/tv/lembretes': { ok: true, lembretes: [] }, '/api/tv/programas': { ...DADOS_TV_ABA['/api/tv/programas'], data: DADOS_TV_ABA['/api/tv/programas'].data.map((p) => ({ ...p, ao_vivo: false })), sala: { programaId: 'row_11', grupoChave: null, aoVivo: false, proximo: { programaId: 'row_11', titulo: 'VMA 2026 · Cerimônia', data: '01/12/2026', horario: '21:30' } } } },
      passos: async (page) => { await page.waitForSelector('[data-cartao-sala="proximo"] [data-sino-lembrar]', { timeout: 15000 }); await page.waitForTimeout(600); },
    },
  },
  // Enquete Nota (fase 1d.2, Task 3). Folha: no protótipo, a folha "Nova enquete" (📊 `[data-tvsheet="criar"]`)
  // com o chip "Nota (como a de hoje)" escolhido (as opções somem); no app, a folha do Beta com "Nota"
  // e "De [7] a [10]". Cartão: o protótipo não tem cartão de Nota; a referência é a faixa da enquete
  // aberta expandida (cartão de escolha única); no app, a faixa com a Nota já votada (média e barras).
  'tv-enquete-nota-folha': {
    rotulo: 'Sala › Nova enquete (Nota)',
    prototipo: async (page) => {
      await abrirSalaProto(page);
      await page.evaluate(() => document.querySelector('#box [data-tvsheet="criar"]').click()); await page.waitForTimeout(500);
      await page.evaluate(() => document.querySelector('#sheet [data-ctipo="nota"]').click()); await page.waitForTimeout(300);
    },
    app: {
      caminho: '/tv?sala=ao-vivo', beta: BETA, dados: { ...DADOS_SALA_CHAT, '/api/tv/enquetes': () => ({ ok: true, enquetes: [] }) }, antes: chatDoPrototipo,
      passos: async (page) => {
        await page.waitForSelector('[data-sala-beta] [id^="tvmsg-"]', { timeout: 15000 });
        await page.locator('[data-caixa-beta] button[aria-label="Criar enquete (só admin)"]').click();
        const folha = page.locator('[role=dialog][aria-label="Nova enquete"]');
        await folha.waitFor({ timeout: 5000 });
        await folha.locator('#tv-nova-enq-pergunta').fill('Nota da apresentação da Nova?');
        await folha.getByRole('button', { name: 'Nota', exact: true }).click();
        await page.waitForTimeout(500);
      },
    },
  },
  'tv-enquete-nota-cartao': {
    rotulo: 'Sala › faixa da enquete Nota (votada: média e barras)',
    prototipo: async (page) => { await abrirSalaProto(page); await page.evaluate(() => document.querySelector('#box [data-tvpin]').click()); await page.waitForTimeout(400); },
    app: {
      caminho: '/tv?sala=ao-vivo', beta: BETA,
      dados: { ...DADOS_SALA_CHAT, '/api/tv/enquetes': () => ({ ok: true, enquetes: [ENQUETE_NOTA] }) },
      antes: async (page) => { await chatDoPrototipo(page); await page.addInitScript(() => { try { localStorage.setItem('tvEnqFaixa:e1', '1'); } catch {} }); },
      passos: async (page) => { await page.waitForSelector('[data-sala-beta] [data-media-nota]', { timeout: 15000 }); await page.waitForTimeout(600); },
    },
  },
  tutorial: {
    rotulo: 'Como usar (tutorial)', prototipo: ver('tutorial'),
    app: { caminho: '/tutorial', beta: BETA, passos: (page) => page.waitForSelector('[data-tutorial-beta] details[open] img') },
  },
};


// ---- Fase 2 + 3, Entrega 1 (Task 13): Charts, Catálogo, Fórum e o #1 do Para você ----
/** Grava o estado do Beta no aparelho (uma visita rápida) antes da tela: sem isso o 1º desenho seria o da versão anterior. */
const primar = async (page) => { await page.goto(BASE + '/notificacoes'); await page.waitForTimeout(1500); };
/** Playlists simuladas com capa em degradê onde o simulador deixa `capa_url` vazio (sem isso aparece o ícone de imagem quebrada). */
function playlistsComCapa() {
  const base = playlistsSimuladas();
  const cores = [['#7c3aed', '#1e1b4b'], ['#0ea5e9', '#0f172a'], ['#f59e0b', '#7c2d12'], ['#10b981', '#022c22']];
  let n = 0;
  const pinta = (v) => (Array.isArray(v) ? v.map(pinta) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'capa_url' && !x ? capaDegrade(...cores[n++ % cores.length]) : pinta(x)])) : v);
  return (req) => pinta(base(req));
}
const DADOS_2_3 = { ...DADOS_CAPAS, '/api/empire-play/playlists': playlistsComCapa(), '/api/charts': chartsSimulados() };
const app23 = (caminho, extra = {}) => ({ caminho, beta: BETA, perfil: 'jogador', dados: DADOS_2_3, antes: primar, ...extra });
const esperaCharts = async (page) => { await page.getByRole('group', { name: 'Abas do Charts' }).waitFor({ timeout: 15000 }); await page.waitForTimeout(1500); };
/** Protótipo: Charts na aba `nome` (clica a pílula da fileira). */
const protoChart = (nome) => async (page) => {
  await ver('charts-lista')(page); await page.waitForTimeout(300);
  await page.evaluate((n) => document.querySelector(`#box [data-set="chartTab"][data-val="${n}"]`).click(), nome); await page.waitForTimeout(600);
};
const ABAS_CHARTS = [['hot100', 'Global 100', 'Global 100'], ['paradas', 'Paradas', 'Paradas'], ['spotify', 'Spotify', 'Spotify'], ['apple', 'Apple Music', 'Apple Music'], ['youtube', 'YouTube', 'YouTube'], ['albums', 'Álbuns', 'Álbuns'], ['sales', 'Sales', 'Sales']];
CENAS['charts-aovivo'] = { rotulo: 'Charts › Ao vivo (cabeçalho e aba)', larguras: [320, 390], prototipo: ver('charts-aovivo'), app: app23('/charts', { passos: esperaCharts }) };
for (const [tab, rot, proto] of ABAS_CHARTS) {
  CENAS[`charts-${tab}`] = { rotulo: `Charts › ${rot}`, larguras: [390], prototipo: protoChart(proto), app: app23(`/charts?tab=${tab}`, { passos: esperaCharts }) };
}
CENAS['charts-playlist'] = {
  rotulo: 'Charts › playlist de chart (Top 100 Spotify Global)', larguras: [390],
  prototipo: async (page) => { await ver('charts-aovivo')(page); await page.waitForTimeout(300); await page.evaluate(() => document.querySelector('#box [data-open="playlist"]').click()); await page.waitForTimeout(800); },
  app: app23('/charts', { passos: async (page) => { await esperaCharts(page); await page.getByText('Top 100 Spotify Global').first().click(); await page.getByText('Tocar', { exact: true }).first().waitFor({ timeout: 8000 }).catch(() => {}); await page.waitForTimeout(900); } }),
};
const abrirCompartilharProto = (fmt) => async (page) => {
  await protoChart('Spotify')(page);
  await page.evaluate(() => document.querySelectorAll('#box [data-actions]')[1].click()); await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('#sheet [data-share-open]').click()); await page.waitForTimeout(600);
  if (fmt === 'story') { await page.evaluate(() => document.querySelector('#sheet [data-share-fmt="story"]').click()); await page.waitForTimeout(600); }
};
const abrirCompartilharApp = (stories) => async (page) => {
  await esperaCharts(page);
  await page.locator('[data-lista-chart] > [role=button]').nth(1).getByLabel('Opções').click();
  await page.getByRole('button', { name: 'Compartilhar' }).first().click();
  await page.locator('[data-cartao-canvas]').waitFor({ timeout: 8000 });
  await page.waitForTimeout(1500);
  if (stories) { await page.getByRole('tab', { name: 'Stories' }).click(); await page.waitForTimeout(1500); }
};
CENAS['charts-compartilhar'] = { rotulo: 'Charts › folha Compartilhar (Feed, cartão gerado)', larguras: [390], prototipo: abrirCompartilharProto('feed'), app: app23('/charts?tab=spotify', { passos: abrirCompartilharApp(false) }) };
CENAS['charts-compartilhar-stories'] = { rotulo: 'Charts › folha Compartilhar (Stories, cartão gerado)', larguras: [390], prototipo: abrirCompartilharProto('story'), app: app23('/charts?tab=spotify', { passos: abrirCompartilharApp(true) }) };

CENAS['catalogo-inicio'] = { rotulo: 'Catálogo › Início', larguras: [390], prototipo: ver('catalogo'), app: app23('/empire-play', { antes: async (page) => { await page.addInitScript((h) => { try { localStorage.setItem('empire:catalogo:historico', JSON.stringify(h)); } catch {} }, HISTORICO_CATALOGO); await primar(page); }, passos: async (page) => { await page.getByText('Lançamentos da semana').first().waitFor({ timeout: 15000 }); await page.waitForTimeout(1500); } }) };
CENAS['catalogo-buscar'] = { rotulo: 'Catálogo › Buscar (sem texto)', larguras: [320, 390], prototipo: ver('buscar'), app: app23('/empire-play/buscar', { passos: async (page) => { await page.getByText('Navegar por gênero').first().waitFor({ timeout: 15000 }); await page.waitForTimeout(1200); } }) };
CENAS['catalogo-buscar-texto'] = {
  rotulo: 'Catálogo › Buscar (com texto "nov")', larguras: [390],
  prototipo: async (page) => { await ver('buscar')(page); await page.waitForTimeout(300); await page.evaluate(() => { const i = document.querySelector('#box input'); if (i) { i.value = 'nov'; i.dispatchEvent(new Event('input', { bubbles: true })); } }); await page.waitForTimeout(600); },
  app: app23('/empire-play/buscar', { passos: async (page) => { await page.getByLabel(/Buscar músicas, vídeos/).fill('nov'); await page.waitForTimeout(1500); await page.getByText('Vidro Quebrado').first().waitFor({ timeout: 8000 }).catch(() => {}); } }),
};
CENAS['catalogo-genero'] = {
  rotulo: 'Catálogo › página de gênero (Pop, fotos dos artistas)', larguras: [390], ancoras: [null, 'Artistas de Pop'], rolarProto: ['#box .stackPage.in .stackBody', '#box .stackPage.in .h2 h3'], prototipo: ver('genero'),
  app: app23('/empire-play/genero/Pop', { passos: async (page) => { await page.getByText('Top Pop da semana').first().waitFor({ timeout: 15000 }); await page.waitForTimeout(1500); } }),
};
const DADOS_BIB = { ...DADOS_BIBLIOTECA, '/api/empire-play/playlists': playlistsComCapa(), '/api/charts': chartsSimulados() };
CENAS['catalogo-biblioteca'] = {
  rotulo: 'Catálogo › Biblioteca', larguras: [390], prototipo: ver('biblioteca'),
  app: app23('/empire-play/biblioteca', { dados: DADOS_BIB, passos: async (page) => { await page.getByText('Minhas playlists').first().waitFor({ timeout: 15000 }); await page.waitForTimeout(1500); } }),
};
CENAS['catalogo-biblioteca-lista'] = {
  rotulo: 'Catálogo › Biblioteca › uma lista (Álbuns salvos)', larguras: [390], prototipo: ver('biblioteca'),
  app: app23('/empire-play/biblioteca', { dados: DADOS_BIB, passos: async (page) => { await page.getByText('Minhas playlists').first().waitFor({ timeout: 15000 }); await page.locator('[data-linha]').filter({ hasText: 'Álbuns salvos' }).first().click(); await page.locator('[data-folha]').waitFor({ timeout: 8000 }); await page.waitForTimeout(2500); } }),
};

const appForum = (caminho, extra = {}) => ({ caminho, beta: BETA, perfil: 'jogador', dados: DADOS_FORUM, antes: primar, ...extra });
const esperaForum = async (page) => { await page.locator('[data-inv="FO-10"]').first().waitFor({ timeout: 15000 }); await page.waitForTimeout(1200); };
CENAS['forum-lista'] = { rotulo: 'Fórum › lista', larguras: [320, 390], prototipo: ver('forum'), app: appForum('/empire-play/forum', { passos: esperaForum }) };
CENAS['forum-filtros'] = {
  rotulo: 'Fórum › folha Filtros', larguras: [390],
  prototipo: async (page) => { await ver('forum')(page); await page.waitForTimeout(300); await page.evaluate(() => document.querySelector('#box [data-open-filters]').click()); await page.waitForTimeout(700); },
  app: appForum('/empire-play/forum', { passos: async (page) => { await esperaForum(page); await page.locator('[data-inv="FO-4"]').click(); await page.getByRole('dialog').waitFor({ timeout: 5000 }); await page.waitForTimeout(800); } }),
};
CENAS['forum-voltou'] = {
  rotulo: 'Fórum › lista depois de abrir um tópico e voltar (filtro Músicas continua)', larguras: [390],
  prototipo: async (page) => { await ver('forum')(page); await page.waitForTimeout(300); await page.evaluate(() => document.querySelector('#box [data-set="forumFilter"][data-val="Músicas"]').click()); await page.waitForTimeout(600); },
  app: appForum('/empire-play/forum', { passos: async (page) => {
    await esperaForum(page);
    await page.getByRole('group', { name: 'Categorias do Fórum' }).getByRole('button', { name: /^Músicas$/ }).click(); await page.waitForTimeout(500);
    await page.locator('li:has([data-inv="FO-10"])').first().getByRole('button', { name: /Abrir o tópico/ }).click(); await page.waitForTimeout(1800);
    await page.evaluate(() => history.back()); await page.waitForTimeout(1200);
  } }),
};
CENAS['para-voce-variacao'] = {
  rotulo: 'Início › Para você › Global 100 · #1 com ▲3', larguras: [390], ancoras: [[null, 'Global 100 · #1']], prototipo: ver('inicio'),
  app: { caminho: '/', beta: BETA, perfil: 'jogador', dados: { ...DADOS_INICIO, ...DADOS_CHARTS_VARIACAO }, antes: primar },
};

/**
 * Rola até o título `texto` (topo dele a 72 px do alto da área que rola), ou
 * não rola com `null`. `rolador`: seletor do elemento que rola; `titulos`: dos títulos.
 */
async function rolarAte(page, rolador, titulos, texto) {
  if (!texto) return;
  await page.evaluate(({ rolador, titulos, texto }) => {
    const r = document.querySelector(rolador);
    const t = [...document.querySelectorAll(titulos)].find((e) => e.textContent.trim().startsWith(texto));
    if (!r || !t) return;
    r.scrollTop += t.getBoundingClientRect().top - r.getBoundingClientRect().top - 72;
  }, { rolador, titulos, texto });
  await page.waitForTimeout(500);
}

async function carregarSharp() {
  try { return (await import('sharp')).default; }
  catch { const g = execSync('npm root -g').toString().trim(); return createRequire(join(g, 'noop.js'))('sharp'); }
}
const dispositivo = (w) => (w >= 1000 ? 'desktop' : w >= 700 ? 'tablet' : 'phone');
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** Tela (#box) do protótipo no tamanho certo; devolve o PNG e a altura. */
async function fotoPrototipo(browser, cena, largura, ancora = null) {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 1100 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.route('**/*', (r) => (r.request().url().startsWith('file:') || r.request().url().startsWith('data:') ? r.continue() : r.abort()));
  await page.clock.setFixedTime('2026-12-01T15:00:00Z');
  await page.addInitScript(() => { try { localStorage.setItem('ehp-boasvindas', '1'); localStorage.setItem('ehp-mode', 'dark'); localStorage.setItem('ehp-fonte2', 'geist'); } catch {} });
  await page.goto(PROTOTIPO);
  await page.addStyleTag({ content: '.wrap{max-width:1400px !important} #box{border-radius:0 !important}' });
  await page.click(`[data-device="${dispositivo(largura)}"]`);
  await page.click('[data-font="geist"]');
  await page.click('#mDark');
  await cena.prototipo(page);
  await page.waitForTimeout(900);
  const [rolador, titulos] = cena.rolarProto ?? ['#box .scroller', '#box .h2 h3'];
  await rolarAte(page, rolador, titulos, Array.isArray(ancora) ? ancora[0] : ancora);
  const box = page.locator('#box');
  let png = await box.screenshot({ animations: 'disabled' });
  const { height } = await box.boundingBox();
  await ctx.close();
  // Sala deitada do protótipo: o conteúdo gira 90° dentro do celular; a captura volta a ficar deitada.
  if (cena.girarProto) png = await (await carregarSharp())(png).rotate(cena.girarProto).png().toBuffer();
  return { png, altura: Math.round(height) };
}

async function fotoApp(browser, cena, largura, altura, ancora = null) {
  // `app.viewport`: janela própria da cena (ex.: celular deitado), em vez da largura × altura do protótipo.
  if (cena.app.viewport) ({ largura, altura } = cena.app.viewport);
  const { page, ctx } = await abrirPagina(browser, { largura, altura, perfil: cena.app.perfil ?? 'admin', beta: cena.app.beta, base: BASE, dados: cena.app.dados });
  if (cena.app.antes) await cena.app.antes(page);
  await page.goto(BASE + cena.app.caminho);
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(1800);
  if (cena.app.passos) { await cena.app.passos(page); await page.waitForTimeout(700); }
  // `app.rolador`: a área que rola na tela (padrão #app-scroll; telas fixas, como a TV, rolam dentro delas).
  await rolarAte(page, cena.app.rolador ?? '#app-scroll', cena.app.titulos ?? '#app-scroll h3', Array.isArray(ancora) ? ancora[1] : ancora);
  const png = await page.screenshot({ animations: 'disabled' });
  await ctx.close();
  return png;
}

const nomes = (process.env.CENAS || Object.keys(CENAS).join(',')).split(',').filter(Boolean);
for (const n of nomes) if (!CENAS[n]) { console.error(`Cena desconhecida: ${n} (existem: ${Object.keys(CENAS).join(', ')})`); process.exit(2); }

const LEGENDAS = process.env.LEGENDAS ? JSON.parse(readFileSync(process.env.LEGENDAS, 'utf8')) : {};
/** Quebra `t` em linhas de até `n` caracteres (por palavra). */
function quebrar(t, n) {
  const linhas = []; let atual = '';
  for (const p of t.split(/\s+/)) { if (atual && (atual + ' ' + p).length > n) { linhas.push(atual); atual = p; } else atual = atual ? `${atual} ${p}` : p; }
  if (atual) linhas.push(atual);
  return linhas;
}

const sharp = await carregarSharp();
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
mkdirSync(FOTOS, { recursive: true });
for (const n of nomes) for (const w of LARGURAS) for (const [k, ancora] of (CENAS[n].ancoras ?? [null]).entries()) {
  const cena = CENAS[n];
  if (cena.larguras && !cena.larguras.includes(w)) continue; // cena só para algumas larguras
  const proto = await fotoPrototipo(browser, cena, w, ancora);
  const app = await fotoApp(browser, cena, w, proto.altura, ancora);
  const [mp, ma] = await Promise.all([sharp(proto.png).metadata(), sharp(app).metadata()]);
  const GAP = 24, MARGEM = 16;
  const largTotal = mp.width + ma.width + GAP + 2 * MARGEM;
  // Legenda (LEGENDAS): "Confere: …" e "Ainda diferente: …", quebradas na largura da captura.
  const leg = LEGENDAS[n];
  const porLinha = Math.max(40, Math.floor((largTotal - 2 * MARGEM) / 7.4));
  const linhasLeg = leg ? [
    ...quebrar(`Confere: ${leg.confere}`, porLinha).map((t) => ['c', t]),
    ...(leg.falta?.length ? leg.falta : ['nada além de larguras e dados simulados']).flatMap((f, i) => quebrar(`${i === 0 ? 'Ainda diferente: ' : ''}• ${f}`, porLinha).map((t) => ['f', t])),
  ] : [];
  const TOPO = 56 + linhasLeg.length * 18 + (linhasLeg.length ? 8 : 0);
  const altTotal = Math.max(mp.height, ma.height) + TOPO + MARGEM;
  const rotulo = `<svg xmlns="http://www.w3.org/2000/svg" width="${largTotal}" height="${TOPO}"><style>text{font:600 18px sans-serif;fill:#e2e8f0}.s{font-weight:400;font-size:14px;fill:#94a3b8}.c{font-weight:400;font-size:13px;fill:#a7f3d0}.f{font-weight:400;font-size:13px;fill:#fcd34d}</style>
    <text x="${MARGEM}" y="24">${esc(cena.rotulo)} · ${w} px${ancora ? ` · rolado até "${esc(Array.isArray(ancora) ? ancora.filter(Boolean).join('" | "') : ancora)}"` : ''}</text>
    ${linhasLeg.map(([c, t], i) => `<text class="${c}" x="${MARGEM}" y="${46 + i * 18}">${esc(t)}</text>`).join('')}
    <text class="s" x="${MARGEM}" y="${TOPO - 10}">Protótipo</text><text class="s" x="${MARGEM + mp.width + GAP}" y="${TOPO - 10}">App</text></svg>`;
  const arquivo = join(FOTOS, cena.ancoras ? `${n}-${w}-${k + 1}.png` : `${n}-${w}.png`);
  await sharp({ create: { width: largTotal, height: altTotal, channels: 4, background: '#0b1020' } })
    .composite([
      { input: Buffer.from(rotulo), left: 0, top: 0 },
      { input: proto.png, left: MARGEM, top: TOPO },
      { input: app, left: MARGEM + mp.width + GAP, top: TOPO },
    ]).png().toFile(arquivo);
  console.log('ok', arquivo, `(protótipo ${mp.width}x${mp.height}, app ${ma.width}x${ma.height})`);
}
await browser.close();
