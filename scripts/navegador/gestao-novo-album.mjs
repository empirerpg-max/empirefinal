// Fase 8, entrega 2: as telas "Novo álbum" e "Substituir nos Charts" do Beta (`/empire-play/gestao?tab=album`).
//
// Prova o que nenhuma catraca de código vê:
//   1. o desvio da rota: no Beta, ?tab=album e ?acao=retroativo abrem "Novo álbum", ?acao=substituir abre "Substituir nos
//      Charts"; a versão anterior e os atalhos que moram na Gestao.tsx abrem a tela de HOJE;
//   2. o `?acao=` que FICA: depois de a tela nova abrir, a URL ainda tem o `acao` e recarregar traz a mesma tela;
//   3. o buraco da rota: `?tab=video&acao=editar` abre a Gestão com o editor e, fechado o editor, a Gestão CONTINUA (não
//      vira a tela de vídeo debaixo do jogador) — e, ao mesmo tempo, trocar de ?tab= pelo Criar TROCA de tela;
//   4. Review Focus 1 (diminuir a quantidade mantém o preenchido), 4 (Deluxe → EP volta à lista corrida) e 5 (trocar
//      o álbum do Substituir mantém as faixas novas e recarrega o encarte atual);
//   5. o corpo do POST campo a campo (e contra o POST que a tela de hoje manda, num caso em que as duas concordam);
//   6. dois toques = 1 POST nas duas telas; upload que falha = zero POST; cancelar o seletor de arquivo não limpa;
//   7. leitura de álbuns que cai: "Não deu para carregar" + "Tentar novamente", nunca "nenhum álbum";
//   8. nome acessível em todo campo e botão (faixa aberta e fechada), altura de toque e layout largo.
// Roda nos dois temas. Saída: "TUDO OK: N verificações" ou "N FALHA(S)" (exit 1).
import { Buffer } from 'node:buffer';
import { AGORA_PADRAO, BASE_PADRAO, abrirPagina, carregarPlaywright, conferirServidorNoDist, DADOS_PADRAO } from './comum.mjs';
import { conferirNomesAcessiveis } from './nomes-acessiveis.mjs';
import { conferirLayoutLargo } from './layout-largo.mjs';

const ARTISTA = 'Artista Teste';
const drive = (id) => `https://drive.google.com/file/d/${id}/view`;
const ALB1 = { topicId: 'T1', label: `${ARTISTA} - Midnights`, artist: ARTISTA, title: 'Midnights', capaUrl: '', encarte: [drive('ENC1AAAAAAAAAAAAAAAAAAAAAAAAAA'), drive('ENC2AAAAAAAAAAAAAAAAAAAAAAAAAA')], faixas: 12 };
const ALB2 = { topicId: 'T2', label: `${ARTISTA} - Folklore`, artist: ARTISTA, title: 'Folklore', capaUrl: '', encarte: [drive('ENC3AAAAAAAAAAAAAAAAAAAAAAAAAA')], faixas: null }; // sem tracklist: a contagem vem de album-faixas
const EM_CHART = [
  { label: `${ARTISTA} - Anti Hero`, artist: ARTISTA, title: 'Anti Hero' },
  { label: `${ARTISTA} - Karma`, artist: ARTISTA, title: 'Karma' },
  { label: 'Estranho - Da Casa Alheia', artist: 'Estranho', title: 'Da Casa Alheia' },
];
const dadosCom = (extra = {}) => ({
  ...DADOS_PADRAO,
  '/api/artistas/meus-nomes': { success: true, data: [ARTISTA] },
  '/api/user/me': { success: true, data: { artistName: ARTISTA, associatedArtists: [ARTISTA], playerName: 'João' } },
  '/api/gestao/musicas-em-chart': { success: true, data: EM_CHART },
  '/api/gestao/meus-albuns': { success: true, data: [ALB1, ALB2] },
  '/api/editar': { success: true, data: [] },
  ...extra,
});
const DADOS = dadosCom();
const NOVO = '[data-tela="novo-album"]';
const SUBST = '[data-tela="substituir-album"]';
const VIDEO = '[data-tela="novo-video"]';
const MUSICA = '[data-tela="nova-musica"]';
const base = BASE_PADRAO;
const motivo = await conferirServidorNoDist(base);
if (motivo) { console.log(`FALHA: ${motivo}`); process.exit(1); }
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
const falhas = [];
let oks = 0;
const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const MP3 = (n = 'a.mp3') => ({ name: n, mimeType: 'audio/mpeg', buffer: Buffer.from([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 0]) });
const IMG = (n) => ({ name: n, mimeType: 'image/png', buffer: PNG1 });

function checador(pre) {
  return (ok, msg) => { if (ok) { oks++; console.log(`OK   ${pre}  ${msg}`); } else { falhas.push(`${pre}: ${msg}`); console.log(`FALHA ${pre}  ${msg}`); } };
}

async function abrir(tema, { url = '/empire-play/gestao?tab=album', versao = 'beta', largura = 390, dados = DADOS, extra, esperar = NOVO } = {}) {
  const { page, ctx } = await abrirPagina(browser, { largura, altura: 844, perfil: 'jogador', beta: { modo: 'todos', versao }, dados });
  if (tema === 'claro') {
    await ctx.addInitScript(() => { try { localStorage.setItem('empire_tema', 'claro'); localStorage.setItem('empire_tema_ativo', 'claro'); } catch {} });
  }
  if (extra) await extra(page);
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e)));
  await page.goto(base + url, { waitUntil: 'domcontentloaded' });
  if (esperar) await page.locator(esperar).waitFor({ timeout: 20000 }).catch(() => {});
  return { page, ctx, erros, tela: page.locator(esperar || NOVO) };
}

/** Rotas de envio e cadastro. `modo`: { post, upload: 'erro', atraso, albuns: 'erro' } — `modo` é lido a cada chamada. */
function rotas(reg, modo = {}) {
  return async (pg) => {
    const json = (r, status, o) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    for (const rota of ['album', 'album/substituir']) {
      await pg.route(`**/api/gestao/${rota}`, async (r) => {
        if (r.request().method() !== 'POST') return r.fallback();
        reg.posts.push({ rota, corpo: JSON.parse(r.request().postData() || '{}') });
        if (modo.atraso) await new Promise((ok) => setTimeout(ok, modo.atraso));
        if (modo.post === 'erro') return json(r, 500, { success: false, error: 'o servidor recusou' });
        return json(r, 200, { success: true, data: { codigosFaixasIneditas: [] } });
      });
    }
    await pg.route('**/api/gestao/upload', (r) => {
      const dados = r.request().postData() || '';
      reg.uploads.push({ pasta: /name="folderType"\r\n\r\n([^\r]*)/.exec(dados)?.[1], nome: /name="fileName"\r\n\r\n([^\r]*)/.exec(dados)?.[1] });
      if (modo.upload === 'erro') return json(r, 500, { success: false, error: 'deu ruim no Drive' });
      return json(r, 200, { success: true, data: { fileUrl: `https://drive/up${reg.uploads.length}` } });
    });
    await pg.route('**/api/gestao/album-faixas**', (r) => {
      (reg.leituras ||= []).push(new URL(r.request().url()).searchParams.get('topicId'));
      if (modo.faixas === 'erro') return json(r, 500, { success: false, error: 'caiu' });
      return json(r, 200, { success: true, data: { albumFullTitle: ALB2.label, faixas: [1, 2, 3, 4, 5].map((n) => ({ titulo: `F${n}`, ordem: n })) } });
    });
    await pg.route('**/api/gestao/meus-albuns', (r) => {
      if (modo.albuns === 'erro') return json(r, 500, { success: false, error: 'caiu' });
      return json(r, 200, { success: true, data: [ALB1, ALB2] });
    });
  };
}
const novoReg = () => ({ posts: [], uploads: [] });

// ---- ações de tela ---------------------------------------------------------------------------
const folha = (page, nome) => page.getByRole('dialog', { name: nome });
const faixa = (tela, n) => tela.locator(`[data-faixa="${n}"]`);
const publicar = (tela) => tela.getByRole('button', { name: /^(Publicar álbum|Publicar álbum retroativo|Substituir no álbum|Publicando…|Substituindo…)$/ });
const dataBR = (iso) => iso.split('-').reverse().join('/');
async function escolherTipo(page, tela, tipo) {
  await tela.getByRole('button', { name: 'Editar tipo do álbum' }).click();
  const f = folha(page, 'Tipo');
  await f.waitFor({ timeout: 5000 });
  await f.locator(`[data-opcao="${tipo}"]`).click();
  await page.waitForTimeout(500);
}
/** Preenche as 3 faixas de hoje com título e link de áudio (o suficiente para validar). */
async function preencherFaixas(tela, n = 3) {
  for (let i = 1; i <= n; i++) {
    await tela.locator(`#faixa-${i}-titulo`).fill(['', 'Faixa Um', 'Faixa Dois', 'Faixa Três'][i]);
    await tela.locator(`#faixa-${i}-link`).fill(`https://youtu.be/a${i}`);
  }
}
async function escolherAlbum(tela, id, busca = 'm') {
  await tela.getByRole('textbox', { name: 'Qual álbum você quer substituir?' }).fill(busca);
  await tela.locator(`[data-album="${id}"]`).click();
}
/** Espera o POST chegar (os envios de arquivo vêm antes dele); `ms` é só o teto. */
async function esperarPost(page, reg, ms = 10000) {
  for (let t = 0; t < ms && !reg.posts.length; t += 250) await page.waitForTimeout(250);
  await page.waitForTimeout(400);
}
const igual = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
/** Abre o Criar da casca larga e escolhe os itens (um por nível). */
let toques = 0;
async function criarIr(page, ...itens) {
  // O relógio do roteiro é fixo, e o Criar carimba cada toque com Date.now(): sem andar o relógio, dois toques
  // têm o MESMO carimbo e a tela não remonta, o que numa pessoa de verdade não acontece.
  await page.clock.setFixedTime(new Date(Date.parse(AGORA_PADRAO) + (++toques) * 60000));
  await page.locator('aside button', { hasText: 'Criar' }).first().click();
  await page.locator('[role=dialog][aria-label="Criar"]').waitFor({ timeout: 6000 });
  for (const rotulo of itens) {
    // o 2º nível ("Novo álbum" › Registrar / Substituir / Retroativo) abre noutra folha: procura em qualquer uma
    await page.locator('[role=dialog]').getByText(rotulo, { exact: true }).last().click();
    await page.waitForTimeout(900);
  }
}

// ---- 1. o desvio -----------------------------------------------------------------------------
async function desvio(tema) {
  const casos = [
    { versao: 'beta', url: '/empire-play/gestao?tab=album', marca: NOVO, nota: 'Novo álbum' },
    { versao: 'beta', url: '/empire-play/gestao?tab=album&acao=retroativo', marca: NOVO, nota: 'retroativo abre o Novo álbum' },
    { versao: 'beta', url: '/empire-play/gestao?tab=album&acao=substituir', marca: SUBST, nota: 'Substituir nos Charts' },
    { versao: 'anterior', url: '/empire-play/gestao?tab=album', hoje: 'Novo Álbum', nota: 'versão anterior: a tela de hoje' },
    { versao: 'anterior', url: '/empire-play/gestao?tab=album&acao=retroativo', hoje: 'Novo Álbum', nota: 'versão anterior (retroativo): a tela de hoje' },
    { versao: 'anterior', url: '/empire-play/gestao?tab=album&acao=substituir', hoje: 'Novo Álbum', nota: 'versão anterior (substituir): a tela de hoje' },
    { versao: 'beta', url: '/empire-play/gestao?acao=editar', hoje: 'Gestão', nota: 'atalho do Criar (editar) abre a tela de hoje' },
    { versao: 'beta', url: '/empire-play/gestao', marca: '[data-tela="gestao-inicio"]', nota: 'o painel de entrada tem tela própria (gestao-painel.mjs)' },
  ];
  for (const c of casos) {
    const checar = checador(`${tema.padEnd(6)} ${c.versao.padEnd(8)} ${c.url}`);
    const { page, ctx, erros } = await abrir(tema, { url: c.url, versao: c.versao, esperar: c.marca || null });
    if (!c.marca) {
      // Prova POSITIVA da tela de hoje: o título (<h2>) que só a Gestao.tsx desenha.
      const veio = await page.locator('h2', { hasText: new RegExp(`^\\s*${c.hoje}\\s*$`) }).first().waitFor({ timeout: 20000 }).then(() => true, () => false);
      checar(veio, `${c.nota}: a tela de hoje carregou (título "${c.hoje}")`);
      await page.waitForTimeout(500);
    }
    const marcas = [NOVO, SUBST].filter((m) => m !== c.marca);
    const achou = (await page.locator(c.marca || `${NOVO},${SUBST}`).count()) > 0;
    checar(achou === !!c.marca, `${c.nota} (${achou ? 'veio a NOVA' : 'veio a de HOJE'})`);
    if (c.marca) checar((await page.locator(marcas.join(',')).count()) === 0, 'e só a tela certa (a outra tela de álbum não está)');
    checar(erros.length === 0, `sem erro de JavaScript${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }
  // retroativo: a data real já está ligada
  const checar = checador(`${tema.padEnd(6)} retroativo`);
  const { page, ctx, tela } = await abrir(tema, { url: '/empire-play/gestao?tab=album&acao=retroativo' });
  const txt = await tela.innerText();
  await tela.locator('#novo-album-titulo').fill('Retro');
  checar(txt.includes('Álbum retroativo:') && (await publicar(tela).innerText()).includes('retroativo'), '?acao=retroativo nasce com o álbum retroativo ligado (aviso + botão "Publicar álbum retroativo")');
  await publicar(tela).click();
  checar((await tela.getByRole('alert').innerText().catch(() => '')).includes('Informe a data de lançamento do álbum retroativo.'), 'retroativo sem data: "Informe a data de lançamento do álbum retroativo."');
  await ctx.close();
}

// ---- 2. o ?acao= que fica --------------------------------------------------------------------
async function acaoFica(tema) {
  for (const [url, marca, acao] of [['/empire-play/gestao?tab=album&acao=substituir', SUBST, 'substituir'], ['/empire-play/gestao?tab=album&acao=retroativo', NOVO, 'retroativo']]) {
    const checar = checador(`${tema.padEnd(6)} ?acao=${acao} fica`);
    const { page, ctx } = await abrir(tema, { url, esperar: marca });
    // O efeito da rota levaria bem menos que isto para tirar o parâmetro (e a rota trocar de tela).
    await page.waitForTimeout(3000);
    checar(new URL(page.url()).searchParams.get('acao') === acao, `a URL ainda tem acao=${acao} (${page.url().replace(base, '')})`);
    checar((await page.locator(marca).count()) === 1, 'e a tela continua sendo a mesma');
    await page.reload({ waitUntil: 'domcontentloaded' });
    const volta = await page.locator(marca).waitFor({ timeout: 20000 }).then(() => true, () => false);
    checar(volta, 'recarregar traz a mesma tela de volta');
    await ctx.close();
  }
}

// ---- 3. o buraco: Gestão com atalho não vira tela nova; trocar de aba troca de tela ------------
async function buracoDaRota(tema) {
  {
    const checar = checador(`${tema.padEnd(6)} atalho na aba video`);
    const { page, ctx, erros } = await abrir(tema, { url: '/empire-play/gestao?tab=video&acao=editar', esperar: null });
    const editou = await page.getByText(/editar lançamentos/i).first().waitFor({ timeout: 20000 }).then(() => true, () => false);
    checar(editou && (await page.locator(VIDEO).count()) === 0, '?tab=video&acao=editar abre a Gestão com o editor (não a tela de vídeo)');
    await page.goBack(); // fecha o editor (camada própria); a rota tira o ?acao= da URL
    await page.waitForTimeout(3000);
    checar(!new URL(page.url()).searchParams.has('acao'), `o ?acao= saiu da URL (${page.url().replace(base, '')})`);
    checar((await page.locator(VIDEO).count()) === 0, 'fechado o editor, a tela de vídeo NÃO assume (a Gestão continua)');
    const hoje = await page.locator('h2', { hasText: /^\s*Novo Vídeo\s*$/ }).first().isVisible().catch(() => false);
    checar(hoje, 'e a Gestão de hoje segue na tela, na aba vídeo');
    checar(erros.length === 0, 'sem erro de JavaScript');
    await ctx.close();
  }
  {
    // as duas coisas ao mesmo tempo: trocar de ?tab= TROCA a tela (casca larga: o Criar está na lateral)
    const checar = checador(`${tema.padEnd(6)} trocar de aba`);
    const { page, ctx, erros } = await abrir(tema, { url: '/empire-play/gestao?tab=video', largura: 1300, esperar: VIDEO });
    checar((await page.locator(VIDEO).count()) === 1, '?tab=video no Beta abre "Novo vídeo"');
    await criarIr(page, 'Nova música');
    const musica = await page.locator(MUSICA).waitFor({ timeout: 8000 }).then(() => true, () => false);
    checar(musica && (await page.locator(VIDEO).count()) === 0, 'pelo Criar, ?tab=video → ?tab=musica TROCA a tela para "Nova música"');
    await criarIr(page, 'Novo álbum', 'Substituir nos Charts');
    const subst = await page.locator(SUBST).waitFor({ timeout: 8000 }).then(() => true, () => false);
    checar(subst && (await page.locator(MUSICA).count()) === 0, 'Criar › Novo álbum › Substituir nos Charts troca para "Substituir nos Charts"');
    await page.waitForTimeout(2500);
    checar(new URL(page.url()).searchParams.get('acao') === 'substituir' && (await page.locator(SUBST).count()) === 1, 'e ela fica (o ?acao=substituir não some)');
    await criarIr(page, 'Novo álbum', 'Registrar novo');
    const novo = await page.locator(NOVO).waitFor({ timeout: 8000 }).then(() => true, () => false);
    checar(novo && (await page.locator(SUBST).count()) === 0, 'Criar › Novo álbum › Registrar novo volta ao "Novo álbum"');
    checar(erros.length === 0, 'sem erro de JavaScript');
    await ctx.close();
  }
  {
    // I1: já NO "Novo álbum" (mesma tela, mesma posição na árvore), o Criar › Retroativo tem de virar retroativo — e o
    // Registrar novo, desligar. Distingue "virou" de "continuou igual" pelo aviso e pelo botão, não só pela URL.
    const checar = checador(`${tema.padEnd(6)} retroativo pelo Criar`);
    const { page, ctx, erros, tela } = await abrir(tema, { url: '/empire-play/gestao?tab=album', largura: 1300, esperar: NOVO });
    const ehRetro = async () => (await page.locator(NOVO).innerText()).includes('Álbum retroativo:') && /Publicar álbum retroativo/i.test(await publicar(page.locator(NOVO)).innerText());
    checar(!(await ehRetro()), '?tab=album nasce com o álbum comum (sem aviso de retroativo)');
    await criarIr(page, 'Novo álbum', 'Retroativo');
    await page.waitForFunction(() => new URL(location.href).searchParams.get('acao') === 'retroativo', null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(1500);
    checar(await ehRetro(), 'Criar › Novo álbum › Retroativo, estando no Novo álbum: a tela VIRA retroativa (aviso + botão "Publicar álbum retroativo")');
    checar(new URL(page.url()).searchParams.get('acao') === 'retroativo' && (await page.locator(NOVO).count()) === 1, 'o ?acao=retroativo fica na URL e a tela é o Novo álbum');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator(NOVO).waitFor({ timeout: 20000 });
    checar(await ehRetro(), 'recarregar traz o retroativo de volta');
    await criarIr(page, 'Novo álbum', 'Registrar novo');
    await page.waitForTimeout(1500);
    checar(!(await ehRetro()) && (await page.locator(NOVO).count()) === 1, 'Criar › Registrar novo, estando no retroativo: a tela VOLTA a ser comum');
    checar(erros.length === 0, 'sem erro de JavaScript');
    await ctx.close();
  }
}

// ---- 4. quantidade, multidisco, cancelar o seletor ----------------------------------------------
async function quantidade(tema) {
  const checar = checador(`${tema.padEnd(6)} Quantidade (Review Focus 1)`);
  const { page, ctx, erros, tela } = await abrir(tema);
  checar((await tela.locator('[data-faixa]').count()) === 3, 'o álbum começa com 3 faixas, como hoje');
  await tela.locator('#faixa-1-titulo').fill('Primeira');
  await tela.locator('#faixa-1-link').fill('https://youtu.be/um');
  await tela.locator('#faixa-1-letra').fill('letra um');
  await faixa(tela, 1).getByRole('button', { name: 'Adicionar participante' }).click();
  await tela.getByRole('textbox', { name: 'Artista participante #1 (Faixa #1)' }).fill('Fulano');
  await page.keyboard.press('Escape');
  await tela.locator('#faixa-2-titulo').fill('Segunda');
  await page.locator('#faixa-2-arquivo').setInputFiles(MP3('dois.mp3'));
  await tela.locator('#faixa-3-titulo').fill('Terceira');
  checar((await faixa(tela, 2).innerText()).includes('Selecionado: dois.mp3'), 'o áudio da #2 foi escolhido (arquivo)');
  // cancelar o seletor de arquivo (change com lista vazia) não limpa o que já estava escolhido
  await page.locator('#faixa-2-arquivo').setInputFiles([]);
  checar((await faixa(tela, 2).innerText()).includes('Selecionado: dois.mp3'), 'cancelar o seletor de áudio não limpa o arquivo já escolhido');
  await page.locator('#novo-album-encartes').setInputFiles([IMG('e1.png'), IMG('e2.png')]);
  await page.locator('#novo-album-encartes').setInputFiles([]);
  checar((await tela.innerText()).includes('2 encarte(s) selecionado(s)'), 'cancelar o seletor de encartes não limpa os escolhidos');

  await tela.getByRole('button', { name: 'Diminuir quantidade de faixas' }).click();
  checar((await tela.locator('[data-faixa]').count()) === 2, 'baixar o stepper para 2 tira UMA faixa');
  checar((await tela.locator('#faixa-1-titulo').inputValue()) === 'Primeira' && (await tela.locator('#faixa-1-link').inputValue()) === 'https://youtu.be/um', 'a #1 mantém título e link');
  checar((await tela.locator('#faixa-1-letra').inputValue()) === 'letra um', 'a #1 mantém a letra');
  checar((await tela.getByRole('textbox', { name: 'Artista participante #1 (Faixa #1)' }).inputValue()) === 'Fulano', 'a #1 mantém o participante');
  checar((await tela.locator('#faixa-2-titulo').inputValue()) === 'Segunda' && (await faixa(tela, 2).innerText()).includes('Selecionado: dois.mp3'), 'a #2 mantém título e o arquivo de áudio');
  await tela.getByRole('button', { name: 'Aumentar quantidade de faixas' }).click();
  checar((await tela.locator('[data-faixa]').count()) === 3 && (await tela.locator('#faixa-3-titulo').inputValue()) === '', 'subir para 3 acrescenta uma faixa VAZIA no fim (a #3 antiga se foi com o fim)');
  checar((await tela.locator('#faixa-1-titulo').inputValue()) === 'Primeira' && (await tela.locator('#faixa-2-titulo').inputValue()) === 'Segunda', 'e a #1 e a #2 continuam');
  // digitando direto no campo
  await tela.getByRole('spinbutton', { name: 'Quantidade de faixas' }).fill('5');
  checar((await tela.locator('[data-faixa]').count()) === 5 && (await tela.locator('#faixa-1-titulo').inputValue()) === 'Primeira', 'digitar 5 no campo leva a 5 faixas sem perder a #1');
  await tela.getByRole('spinbutton', { name: 'Quantidade de faixas' }).fill('99');
  checar((await tela.locator('[data-faixa]').count()) === 30, 'digitar 99 para em 30 faixas');
  checar(erros.length === 0, `sem erro de JavaScript${erros.length ? ' — ' + erros[0] : ''}`);
  await ctx.close();
}

async function multidisco(tema) {
  const checar = checador(`${tema.padEnd(6)} Multidisco (Review Focus 4)`);
  const reg = novoReg();
  const { page, ctx, erros, tela } = await abrir(tema, { extra: rotas(reg) });
  checar((await tela.locator('[id$="-disco"]').count()) === 0 && !(await tela.innerText()).includes('mais de um disco'), 'em "Álbum" não há campo de disco nem o aviso de multidisco');
  await escolherTipo(page, tela, 'Deluxe');
  checar((await tela.locator('[id$="-disco"]').count()) === 3 && (await tela.innerText()).includes('Álbum com mais de um disco (Deluxe/Edição Especial)'), 'em "Deluxe" cada faixa ganha "Disco desta faixa" e o aviso aparece');
  await tela.locator('#faixa-2-disco').fill('2');
  await tela.locator('#faixa-3-disco').fill('2');
  const txt = await tela.innerText();
  checar(/disco 1/i.test(txt) && /disco 2/i.test(txt), 'marcar o disco 2 abre os cabeçalhos "Disco 1" e "Disco 2"');
  await escolherTipo(page, tela, 'Edição Especial');
  checar((await tela.locator('#faixa-3-disco').inputValue()) === '2', 'trocar para outro tipo multidisco mantém os discos marcados');
  await escolherTipo(page, tela, 'EP');
  checar((await tela.locator('[id$="-disco"]').count()) === 0 && !/disco 2/i.test(await tela.innerText()), 'sair para EP tira o campo de disco, os cabeçalhos e o aviso');
  await escolherTipo(page, tela, 'Deluxe');
  const volta = await tela.locator('[id$="-disco"]').evaluateAll((els) => els.map((e) => e.value));
  checar(JSON.stringify(volta) === '["1","1","1"]', `voltar a "Deluxe" mostra todo mundo no disco 1 (${JSON.stringify(volta)}): a tela não esconde um disco que o POST não leva`);
  await tela.locator('#faixa-3-disco').fill('2');
  await escolherTipo(page, tela, 'EP');
  await tela.locator('#novo-album-titulo').fill('Meu EP');
  await preencherFaixas(tela);
  await publicar(tela).click();
  await page.waitForTimeout(1500);
  const p = reg.posts[0]?.corpo;
  const ordem = (p?.faixas || []).map((f) => [f.disco, f.num]);
  checar(reg.posts.length === 1 && p.tipoAlbum === 'EP' && JSON.stringify(ordem) === '[[1,1],[1,2],[1,3]]', `Deluxe → EP com disco marcado: o POST sai em lista corrida, disco 1 (${JSON.stringify(ordem)})`);
  checar(erros.length === 0, 'sem erro de JavaScript');
  await ctx.close();
}

// ---- 5. Substituir: trocar o álbum e o encarte atual (Review Focus 5) -------------------------------
async function substituirTrocar(tema) {
  const checar = checador(`${tema.padEnd(6)} Substituir: trocar o álbum`);
  const reg = novoReg();
  const { page, ctx, erros, tela } = await abrir(tema, { url: '/empire-play/gestao?tab=album&acao=substituir', esperar: SUBST, extra: rotas(reg) });
  checar((await tela.getByRole('button', { name: 'Substituir no álbum' }).count()) === 0, 'sem álbum escolhido não há botão de substituir (como hoje)');
  await tela.getByRole('textbox', { name: 'Qual álbum você quer substituir?' }).fill('zzz');
  checar((await tela.innerText()).includes('Nenhum álbum encontrado.'), 'busca sem resultado diz "Nenhum álbum encontrado."');
  await escolherAlbum(tela, 'T1', 'mid');
  checar((await tela.locator('[data-encarte-atual]').count()) === 2, 'escolher o álbum mostra as 2 páginas do encarte atual dele');
  await tela.getByRole('button', { name: 'Remover a imagem 2 do encarte atual' }).click();
  checar((await tela.locator('[data-encarte-atual]').count()) === 1, 'dá para tirar uma página do encarte atual');
  await tela.getByRole('button', { name: 'Aumentar quantidade de faixas novas' }).click();
  checar((await tela.locator('[data-faixas-hoje]').innerText()) === '12 faixas hoje', 'sob o álbum escolhido: "12 faixas hoje" (veio de meus-albuns)');
  checar((await tela.innerText()).includes('Nova faixa #13'), 'num álbum de 12 faixas a primeira nova se chama "Nova faixa #13"');
  checar((reg.leituras || []).length === 0, 'com a contagem em meus-albuns NÃO há leitura extra de album-faixas');
  await tela.locator('#faixa-1-titulo').fill('Faixa Nova');
  await tela.locator('#faixa-1-link').fill('https://youtu.be/nova');
  await tela.locator('#faixa-1-letra').fill('minha letra');
  await tela.getByRole('button', { name: 'Trocar o álbum escolhido' }).click();
  await escolherAlbum(tela, 'T2', 'folk');
  await tela.locator('[data-faixas-hoje]').waitFor({ timeout: 5000 }).catch(() => {});
  checar((await tela.locator('[data-faixas-hoje]').innerText().catch(() => '')) === '5 faixas hoje' && (await tela.innerText()).includes('Nova faixa #6'), 'álbum sem tracklist: lê album-faixas só dele ("5 faixas hoje", "Nova faixa #6")');
  checar(JSON.stringify(reg.leituras) === JSON.stringify(['T2']), `e só do álbum escolhido (${JSON.stringify(reg.leituras)})`);
  checar((await tela.locator('#faixa-1-titulo').inputValue()) === 'Faixa Nova' && (await tela.locator('#faixa-1-letra').inputValue()) === 'minha letra', 'trocar de álbum MANTÉM a faixa nova já preenchida');
  checar((await tela.locator('[data-encarte-atual]').count()) === 1, 'e o encarte atual passa a ser o do álbum novo (1 página), não o do anterior');
  await publicar(tela).click();
  await page.waitForTimeout(1500);
  const p = reg.posts[0];
  checar(reg.posts.length === 1 && p.rota === 'album/substituir', `1 POST em /api/gestao/album/substituir (veio ${reg.posts.length})`);
  checar(p?.corpo.albumTopicId === 'T2', `o POST leva o álbum NOVO (${p?.corpo.albumTopicId})`);
  checar(JSON.stringify(p?.corpo.novosEncartesUrls) === JSON.stringify(ALB2.encarte), `o encarte do álbum anterior NÃO entra: só o do álbum novo (${JSON.stringify(p?.corpo.novosEncartesUrls)})`);
  checar(p?.corpo.novasFaixas?.[0]?.titulo === 'Faixa Nova' && p.corpo.novasFaixas[0].num === 1, 'a faixa nova vai com num 1 mesmo com o rótulo somado (#6)');
  await ctx.close();
  checar(erros.length === 0, 'sem erro de JavaScript');
}

// ---- 6. o POST e a trava de dois toques -------------------------------------------------------------
async function publicarTudo(tema) {
  const nome = `${tema.padEnd(6)} Publicar`;
  // Novo álbum: corpo campo a campo
  {
    const checar = checador(`${nome} novo álbum`);
    const reg = novoReg();
    const { page, ctx, erros, tela } = await abrir(tema, { extra: rotas(reg) });
    checar((await publicar(tela).innerText()) === 'Publicar álbum', 'o botão diz "Publicar álbum"');
    await publicar(tela).click();
    checar((await tela.getByRole('alert').innerText().catch(() => '')).includes('Informe o Título do Álbum.'), 'sem título: "Informe o Título do Álbum."');
    await tela.locator('#novo-album-titulo').fill('Midnights');
    await publicar(tela).click();
    checar((await tela.getByRole('alert').innerText().catch(() => '')).includes('Informe o título da Faixa #1.'), 'faixa sem título: "Informe o título da Faixa #1."');
    await tela.locator('#faixa-1-titulo').fill('Faixa Um');
    await publicar(tela).click();
    checar((await tela.getByRole('alert').innerText().catch(() => '')).includes('Informe o link do áudio (Drive ou YouTube) ou envie um arquivo pra Faixa #1.'), 'faixa sem áudio: a frase de hoje');
    await tela.locator('#faixa-1-link').fill('https://youtu.be/a1');
    await tela.locator('#faixa-2-titulo').fill('Faixa Dois');
    await page.locator('#faixa-2-arquivo').setInputFiles(MP3('dois.mp3'));
    await tela.locator('#faixa-2-letra').fill('letra dois');
    await faixa(tela, 2).getByRole('button', { name: 'Adicionar participante' }).click();
    await tela.getByRole('textbox', { name: 'Artista participante #1 (Faixa #2)' }).fill('Fulano');
    await page.keyboard.press('Escape');
    await tela.locator('#faixa-3-titulo').fill('Faixa Três');
    await tela.locator('#faixa-3-link').fill('https://youtu.be/a3');
    await page.locator('#novo-album-capa').setInputFiles(IMG('capa.png'));
    await page.locator('#novo-album-encartes').setInputFiles([IMG('e1.png'), IMG('e2.png')]);
    await publicar(tela).click();
    await esperarPost(page, reg);
    const p = reg.posts[0] || { rota: '', corpo: {} };
    if (!reg.posts.length) console.log('     DEBUG alerta:', (await tela.getByRole('alert').allInnerTexts().catch(() => [])).join(' | '), 'uploads:', JSON.stringify(reg.uploads));
    checar(reg.posts.length === 1 && p.rota === 'album', `1 POST em /api/gestao/album (veio ${reg.posts.length} em ${p.rota})`);
    const c = p.corpo;
    const esperado = {
      tituloAlbum: 'Midnights', artistaAlbum: ARTISTA, tipoAlbum: 'Álbum', capaUrl: 'https://drive/up1', encartesUrls: ['https://drive/up2', 'https://drive/up3'],
      nomeJogador: 'João',
    };
    const difs = igual({ ...c, faixas: undefined, jogadorId: undefined }, { ...esperado, faixas: undefined, jogadorId: undefined });
    checar(difs.length === 0, `o corpo bate campo a campo${difs.length ? ' — diferem: ' + difs.map((k) => `${k}=${JSON.stringify(c[k])}`).join(', ') : ''}`);
    checar(typeof c.jogadorId === 'string' && !('dataLancamento' in c), 'leva jogadorId e, sem data real, não leva dataLancamento');
    const f = c.faixas || [];
    const campos = ['num', 'disco', 'inedita', 'titulo', 'tipoSingle', 'tipoMusica', 'participantes', 'mediaUrl', 'letra', 'abrirTopico'];
    // cada faixa leva TODOS os campos obrigatórios e nenhum campo fora da lista (inedita, tipos, letra e tópico só vão quando preenchidos)
    const obrigatorios = ['num', 'disco', 'titulo', 'participantes', 'mediaUrl']; // o resto some do JSON quando não foi preenchido
    checar(f.length === 3 && f.every((x) => obrigatorios.every((k) => k in x) && Object.keys(x).every((k) => campos.includes(k))), `o POST leva as 3 faixas, cada uma com os campos de sempre e nenhum a mais (${JSON.stringify(f.map((x) => Object.keys(x).length))})`);
    checar(JSON.stringify(f.map((x) => [x.num, x.disco, x.titulo, x.mediaUrl])) === JSON.stringify([[1, 1, 'Faixa Um', 'https://youtu.be/a1'], [2, 1, 'Faixa Dois', 'https://drive/up4'], [3, 1, 'Faixa Três', 'https://youtu.be/a3']]), `num, disco, título e áudio das 3 faixas (o áudio da #2 foi enviado ao Drive)`);
    checar(JSON.stringify(f[1]?.participantes) === '["Fulano"]' && f[1]?.letra === 'letra dois' && JSON.stringify(f[0]?.participantes) === '[]', 'participantes e letra da #2; a #1 sem participantes');
    checar(JSON.stringify(reg.uploads.map((u) => u.pasta)) === '["musica","album","album","musicaAudio"]', `pastas de envio: capa musica, encartes album, áudio musicaAudio (${JSON.stringify(reg.uploads.map((u) => u.pasta))})`);
    checar(/^CAPA_ALBUM_Artista Teste_Midnights_\d+\.jpg$/.test(reg.uploads[0]?.nome) && /^ENCARTE_2_Artista Teste_Midnights_\d+\.jpg$/.test(reg.uploads[2]?.nome) && /^AUDIO_Artista Teste_Faixa Dois_\d+$/.test(reg.uploads[3]?.nome), 'nomes dos arquivos enviados são os de hoje');
    await tela.getByRole('status').waitFor({ timeout: 6000 }).catch(() => {});
    checar((await tela.getByRole('status').innerText().catch(() => '')).includes('Álbum e faixas publicados com sucesso!'), 'a mensagem de sucesso aparece');
    checar((await tela.locator('#novo-album-titulo').inputValue()) === '' && (await tela.locator('#faixa-1-titulo').inputValue()) === 'Faixa Um', 'o título zera e as faixas ficam (como hoje)');
    checar(erros.length === 0, 'sem erro de JavaScript');
    await ctx.close();
  }

  // o mesmo caso na tela de HOJE: os dois corpos têm de ser iguais (caso em que as duas concordam)
  {
    const checar = checador(`${nome} igual à tela de hoje`);
    const regNovo = novoReg();
    const n = await abrir(tema, { extra: rotas(regNovo) });
    await n.tela.locator('#novo-album-titulo').fill('Midnights');
    await preencherFaixas(n.tela);
    await publicar(n.tela).click();
    await n.page.waitForTimeout(2000);
    await n.ctx.close();
    const regVelho = novoReg();
    const v = await abrir(tema, { versao: 'anterior', esperar: null, extra: rotas(regVelho) });
    await v.page.getByPlaceholder('Ex: Midnights').waitFor({ timeout: 20000 }).catch(() => {});
    await v.page.getByPlaceholder('Ex: Midnights').fill('Midnights');
    for (let i = 1; i <= 3; i++) {
      await v.page.getByPlaceholder(`Título da faixa #${i}`).fill(['', 'Faixa Um', 'Faixa Dois', 'Faixa Três'][i]);
      await v.page.getByPlaceholder('Link do Drive ou YouTube (áudio)').nth(i - 1).fill(`https://youtu.be/a${i}`);
    }
    await v.page.getByRole('button', { name: /Publicar Lançamento/ }).click();
    await v.page.waitForTimeout(2000);
    const [a, b] = [regNovo.posts[0]?.corpo, regVelho.posts[0]?.corpo];
    checar(!!a && !!b, `os dois mandaram POST (nova ${regNovo.posts.length}, de hoje ${regVelho.posts.length})`);
    if (a && b) {
      const difs = igual(a, b);
      checar(difs.length === 0, `corpo da tela nova == corpo da tela de hoje${difs.length ? ' — diferem: ' + difs.map((k) => `${k}: nova=${JSON.stringify(a[k])} hoje=${JSON.stringify(b[k])}`).join(' | ') : ''}`);
    }
    await v.ctx.close();
  }

  // dois toques, um POST (Novo álbum)
  {
    const checar = checador(`${nome} dois toques (novo álbum)`);
    const reg = novoReg();
    const { page, ctx, tela } = await abrir(tema, { extra: rotas(reg, { atraso: 1500 }) });
    await tela.locator('#novo-album-titulo').fill('Duplo');
    await preencherFaixas(tela);
    // Dois toques REAIS no mesmo instante, antes de o React repintar: é o que a trava síncrona precisa segurar.
    await publicar(tela).evaluate((el) => { el.click(); el.click(); });
    await page.waitForTimeout(300);
    checar(await publicar(tela).isDisabled().catch(() => false), 'o botão fica desligado enquanto envia');
    checar((await publicar(tela).innerText().catch(() => '')).includes('Publicando'), 'e diz "Publicando…"');
    await page.waitForTimeout(2500);
    checar(reg.posts.length === 1, `dois toques simultâneos em "Publicar álbum" mandam 1 POST só (veio ${reg.posts.length})`);
    checar(!(await publicar(tela).isDisabled().catch(() => true)), 'depois da resposta o botão volta');
    await ctx.close();
  }

  // upload que falha: zero POST
  {
    const checar = checador(`${nome} upload falha (novo álbum)`);
    const reg = novoReg();
    const { page, ctx, tela } = await abrir(tema, { extra: rotas(reg, { upload: 'erro' }) });
    await tela.locator('#novo-album-titulo').fill('Falha');
    await preencherFaixas(tela);
    await page.locator('#novo-album-capa').setInputFiles(IMG('capa.png'));
    await publicar(tela).click();
    await page.waitForTimeout(2500);
    checar(reg.posts.length === 0, `capa falhou ao subir: zero POST (veio ${reg.posts.length})`);
    const al = (await tela.getByRole('alert').allInnerTexts().catch(() => [])).join(' | ');
    checar(al.includes('deu ruim no Drive') || al.includes('Não foi possível enviar o arquivo pro Drive'), `a tela mostra o erro (${al.slice(0, 70)})`);
    checar(!(await publicar(tela).isDisabled().catch(() => true)), 'depois da falha o botão volta');
    await ctx.close();
  }

  // POST recusado: erro na tela
  {
    const checar = checador(`${nome} POST recusado (novo álbum)`);
    const reg = novoReg();
    const { page, ctx, tela } = await abrir(tema, { extra: rotas(reg, { post: 'erro' }) });
    await tela.locator('#novo-album-titulo').fill('Recusa');
    await preencherFaixas(tela);
    await publicar(tela).click();
    await page.waitForTimeout(1500);
    checar(reg.posts.length === 1 && (await tela.getByRole('alert').innerText().catch(() => '')).includes('o servidor recusou'), 'o servidor recusou: 1 POST e a tela mostra o erro dele');
    await ctx.close();
  }

  // Substituir: corpo, dois toques, upload que falha
  {
    const checar = checador(`${nome} substituir`);
    const reg = novoReg();
    const { page, ctx, erros, tela } = await abrir(tema, { url: '/empire-play/gestao?tab=album&acao=substituir', esperar: SUBST, extra: rotas(reg) });
    await escolherAlbum(tela, 'T1', 'mid');
    await tela.getByRole('button', { name: 'Aumentar quantidade de faixas novas' }).click();
    await tela.getByRole('button', { name: 'Aumentar quantidade de faixas novas' }).click();
    await tela.locator('#faixa-1-titulo').fill('Nova Um');
    await tela.locator('#faixa-1-link').fill('https://youtu.be/n1');
    await tela.locator('#faixa-2-titulo').fill('Nova Dois');
    await page.locator('#faixa-2-arquivo').setInputFiles(MP3('n2.mp3'));
    await tela.getByRole('textbox', { name: 'Ou cole o link da nova capa (Drive) aqui' }).fill('https://drive/nova-capa');
    await page.locator('#substituir-encartes').setInputFiles([IMG('e1.png')]);
    await page.locator('#substituir-encartes').setInputFiles([]);
    checar((await tela.innerText()).includes('1 encarte(s) selecionado(s)'), 'cancelar o seletor de encartes não limpa o escolhido');
    await publicar(tela).click();
    await esperarPost(page, reg);
    const p = reg.posts[0] || { rota: '', corpo: {} };
    checar(reg.posts.length === 1 && p.rota === 'album/substituir', `1 POST em /api/gestao/album/substituir (veio ${reg.posts.length} em ${p.rota})`);
    const c = p.corpo;
    const campos = ['albumTopicId', 'novaCapaUrl', 'novosEncartesUrls', 'novasFaixas', 'nomeJogador', 'jogadorId'];
    checar(JSON.stringify(Object.keys(c)) === JSON.stringify(campos), `os campos do corpo são os de hoje, na ordem (${Object.keys(c).join(',')})`);
    checar(c.albumTopicId === 'T1' && c.novaCapaUrl === 'https://drive/nova-capa' && c.nomeJogador === 'João', 'álbum, nova capa (o link vence o arquivo) e jogador');
    checar(JSON.stringify(c.novosEncartesUrls) === JSON.stringify([...ALB1.encarte, 'https://drive/up1']), `encarte = o atual inteiro + o novo enviado (${JSON.stringify(c.novosEncartesUrls)})`);
    const f = c.novasFaixas || [];
    checar(f.length === 2 && JSON.stringify(f.map((x) => [x.num, x.titulo])) === '[[1,"Nova Um"],[2,"Nova Dois"]]', 'novas faixas com num 1 e 2');
    checar(f.every((x) => !('disco' in x) && !('foco' in x)), 'sem disco e sem foco no corpo');
    checar(reg.uploads.every((u) => u.pasta !== 'musica'), 'com o link da capa, a capa nem sobe');
    await tela.getByRole('status').waitFor({ timeout: 6000 }).catch(() => {});
    checar((await tela.getByRole('status').innerText().catch(() => '')).includes('Álbum atualizado com sucesso!'), 'a mensagem é "Álbum atualizado com sucesso!"');
    checar((await tela.locator('[data-faixa]').count()) === 0 && (await tela.getByRole('button', { name: 'Substituir no álbum' }).count()) === 0, 'depois do sucesso tudo zera, as faixas também (ao contrário do Novo álbum)');
    checar(erros.length === 0, 'sem erro de JavaScript');
    await ctx.close();
  }
  {
    const checar = checador(`${nome} dois toques (substituir)`);
    const reg = novoReg();
    const { page, ctx, tela } = await abrir(tema, { url: '/empire-play/gestao?tab=album&acao=substituir', esperar: SUBST, extra: rotas(reg, { atraso: 1500 }) });
    await escolherAlbum(tela, 'T1', 'mid');
    await publicar(tela).evaluate((el) => { el.click(); el.click(); });
    await page.waitForTimeout(300);
    checar(await publicar(tela).isDisabled().catch(() => false), 'o botão fica desligado enquanto envia');
    await page.waitForTimeout(2500);
    checar(reg.posts.length === 1, `dois toques simultâneos em "Substituir no álbum" mandam 1 POST só (veio ${reg.posts.length})`);
    await ctx.close();
  }
  {
    const checar = checador(`${nome} upload falha (substituir)`);
    const reg = novoReg();
    const { page, ctx, tela } = await abrir(tema, { url: '/empire-play/gestao?tab=album&acao=substituir', esperar: SUBST, extra: rotas(reg, { upload: 'erro' }) });
    await escolherAlbum(tela, 'T1', 'mid');
    await page.locator('#substituir-capa').setInputFiles(IMG('capa.png'));
    await publicar(tela).click();
    await page.waitForTimeout(2500);
    checar(reg.posts.length === 0, `capa falhou ao subir: zero POST (veio ${reg.posts.length})`);
    const al = (await tela.getByRole('alert').allInnerTexts().catch(() => [])).join(' | ');
    checar(al.includes('deu ruim no Drive') || al.includes('Não foi possível enviar o arquivo pro Drive'), `a tela mostra o erro (${al.slice(0, 70)})`);
    await ctx.close();
  }
  {
    const checar = checador(`${nome} substituir sem álbum`);
    const { page, ctx, tela } = await abrir(tema, { url: '/empire-play/gestao?tab=album&acao=substituir', esperar: SUBST });
    void page;
    checar((await tela.getByRole('button', { name: 'Substituir no álbum' }).count()) === 0, 'sem álbum escolhido o botão nem aparece (a validação de álbum fica para a regra, testada na lib)');
    await ctx.close();
  }
}

// ---- 7. leitura que cai (aprendizado 44) --------------------------------------------------------------
async function leituraCai(tema) {
  const checar = checador(`${tema.padEnd(6)} Leitura de álbuns`);
  const modo = { albuns: 'erro' };
  const { page, ctx, tela } = await abrir(tema, { url: '/empire-play/gestao?tab=album&acao=substituir', esperar: SUBST, extra: rotas(novoReg(), modo) });
  const retry = tela.getByRole('button', { name: 'Tentar novamente' });
  await retry.waitFor({ timeout: 8000 }).catch(() => {});
  checar((await retry.count()) === 1 && (await tela.innerText()).includes('Não deu para carregar agora.'), 'com a leitura de álbuns caindo: "Não deu para carregar agora." e "Tentar novamente"');
  await tela.getByRole('textbox', { name: 'Qual álbum você quer substituir?' }).fill('mid');
  const txt = await tela.innerText();
  checar(!txt.includes('Nenhum álbum encontrado'), 'e a tela NÃO diz "Nenhum álbum encontrado" (nem "você não tem álbum")');
  modo.albuns = 'ok';
  await retry.click();
  await page.waitForTimeout(1200);
  checar((await tela.locator('[data-album="T1"]').count()) === 1 && (await retry.count()) === 0, 'depois de "Tentar novamente", com a leitura de volta, o álbum aparece e o aviso some');
  await ctx.close();
}

// ---- 7b. a contagem do álbum: rótulo "#13" e o POST com num 1; leitura extra que falha ------------------
async function faixasHoje(tema) {
  const checar = checador(`${tema.padEnd(6)} Faixas hoje`);
  const reg = novoReg();
  const { page, ctx, erros, tela } = await abrir(tema, { url: '/empire-play/gestao?tab=album&acao=substituir', esperar: SUBST, extra: rotas(reg) });
  await escolherAlbum(tela, 'T1', 'mid');
  await tela.getByRole('button', { name: 'Aumentar quantidade de faixas novas' }).click();
  await tela.getByRole('button', { name: 'Aumentar quantidade de faixas novas' }).click();
  const txt = await tela.innerText();
  checar(txt.includes('Nova faixa #13') && txt.includes('Nova faixa #14'), 'rótulos "Nova faixa #13" e "#14" num álbum de 12');
  await publicar(tela).click();
  await tela.getByRole('alert').waitFor({ timeout: 5000 }).catch(() => {});
  checar((await tela.locator('#faixa-1-titulo').getAttribute('placeholder')) === 'Título da faixa #13', 'o placeholder do Título da faixa nova diz "#13", como o cabeçalho do cartão');
  const erroTxt = await tela.getByRole('alert').innerText().catch(() => '');
  checar(erroTxt.includes('título da nova faixa #13'), `o erro de título vazio chama a faixa pelo nome da tela: "#13" (${erroTxt.trim()})`);
  for (const i of [1, 2]) { await tela.locator(`#faixa-${i}-titulo`).fill(`Nova ${i}`); await tela.locator(`#faixa-${i}-link`).fill(`https://youtu.be/n${i}`); }
  await publicar(tela).click();
  await page.waitForTimeout(1500);
  const nums = reg.posts[0]?.corpo.novasFaixas?.map((x) => x.num);
  checar(JSON.stringify(nums) === '[1,2]', `o corpo do POST manda num 1 e 2, NÃO 13 e 14 (${JSON.stringify(nums)})`);
  await ctx.close();
  checar(erros.length === 0, 'sem erro de JavaScript');

  // a leitura extra de um álbum sem tracklist cai: a tela não quebra, cai no rótulo de hoje e some a linha
  const reg2 = novoReg();
  const b = await abrir(tema, { url: '/empire-play/gestao?tab=album&acao=substituir', esperar: SUBST, extra: rotas(reg2, { faixas: 'erro' }) });
  await escolherAlbum(b.tela, 'T2', 'folk');
  await b.tela.getByRole('button', { name: 'Aumentar quantidade de faixas novas' }).click();
  await b.page.waitForTimeout(1200);
  checar((reg2.leituras || []).length === 1, 'a leitura extra foi tentada uma vez');
  checar((await b.tela.locator('[data-faixas-hoje]').count()) === 0, 'leitura caiu: sem a linha "N faixas hoje" (nada de número inventado)');
  checar((await b.tela.innerText()).includes('Nova faixa #1') && !(await b.tela.innerText()).includes('Nova faixa #6'), 'e o rótulo é o de hoje, "Nova faixa #1"');
  await b.tela.locator('#faixa-1-titulo').fill('X');
  await b.tela.locator('#faixa-1-link').fill('https://youtu.be/x');
  await publicar(b.tela).click();
  await b.page.waitForTimeout(1500);
  checar(reg2.posts.length === 1 && reg2.posts[0].corpo.novasFaixas[0].num === 1, 'e dá para substituir no álbum mesmo assim (num 1)');
  await b.ctx.close();
}

// ---- 8. nomes, toque, layout --------------------------------------------------------------------------
async function medidas(tema) {
  const checar = checador(`${tema.padEnd(6)} Medidas`);
  const { page, ctx, tela } = await abrir(tema);
  await escolherTipo(page, tela, 'Deluxe');
  await faixa(tela, 1).getByRole('button', { name: 'Adicionar participante' }).click();
  await page.locator('#faixa-2-arquivo').setInputFiles(MP3('x.mp3'));
  await faixa(tela, 3).getByText('Já lançada').click();
  await tela.getByRole('checkbox', { name: /Abrir tópico próprio/ }).first().check();
  await faixa(tela, 1).getByRole('button', { name: 'Editar tipo de single (Faixa #1)' }).click();
  await folha(page, 'Tipo de single').locator('[data-opcao="LEAD SINGLE"]').click();
  await page.waitForTimeout(500);
  for (const [estado, fechar] of [['faixas abertas', false], ['faixa #1 fechada', true]]) {
    if (fechar) await faixa(tela, 1).getByRole('button', { name: /^Faixa #1/ }).click();
    const n = await conferirNomesAcessiveis(page, { tela: 'gestao-novo-album', raiz: NOVO });
    checar(n.campos.length === 0, `${estado}: 0 campo sem nome acessível${n.campos.length ? ' — ' + n.campos.join(' | ') : ''}`);
    checar(n.botoes.length === 0, `${estado}: 0 botão só-ícone sem nome${n.botoes.length ? ' — ' + n.botoes.join(' | ') : ''}`);
  }
  const baixos = await page.evaluate((marca) => {
    const raiz = document.querySelector(marca);
    const out = [];
    for (const el of raiz.querySelectorAll('button, label.cursor-pointer, input[type=checkbox]')) {
      if (el.matches('input[type=checkbox]') && el.closest('label')) continue; // o alvo é o rótulo
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || el.closest('.sr-only')) continue;
      if (r.height < 43.5) out.push(`${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}" ${Math.round(r.height * 10) / 10}px`);
    }
    return out;
  }, NOVO);
  checar(baixos.length === 0, `todo botão/rótulo tocável tem ≥ 44 px de altura${baixos.length ? ' — abaixo: ' + baixos.join(' | ') : ''}`);
  await ctx.close();

  // Substituir, com álbum escolhido e uma faixa nova
  const s = await abrir(tema, { url: '/empire-play/gestao?tab=album&acao=substituir', esperar: SUBST });
  await escolherAlbum(s.tela, 'T1', 'mid');
  await s.tela.getByRole('button', { name: 'Aumentar quantidade de faixas novas' }).click();
  await s.page.waitForTimeout(400);
  const n = await conferirNomesAcessiveis(s.page, { tela: 'gestao-substituir-album', raiz: SUBST });
  checar(n.campos.length === 0 && n.botoes.length === 0, `Substituir: 0 campo e 0 botão sem nome${n.campos.concat(n.botoes).length ? ' — ' + n.campos.concat(n.botoes).join(' | ') : ''}`);
  const baixosS = await s.page.evaluate((marca) => {
    const out = [];
    for (const el of document.querySelector(marca).querySelectorAll('button, label.cursor-pointer')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || el.closest('.sr-only')) continue;
      if (r.height < 43.5) out.push(`${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}" ${Math.round(r.height * 10) / 10}px`);
    }
    return out;
  }, SUBST);
  checar(baixosS.length === 0, `Substituir: todo botão tocável tem ≥ 44 px${baixosS.length ? ' — abaixo: ' + baixosS.join(' | ') : ''}`);
  await s.ctx.close();
}

async function layoutLargo(tema) {
  const checar = checador(`${tema.padEnd(6)} Layout largo`);
  for (const [url, marca] of [['/empire-play/gestao?tab=album', NOVO], ['/empire-play/gestao?tab=album&acao=substituir', SUBST]]) {
    const { page, ctx } = await abrir(tema, { url, largura: 768, esperar: marca });
    for (const w of [768, 1300, 1893]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(700);
      const ps = await conferirLayoutLargo(page, { tela: marca });
      checar(ps.length === 0, `${marca.includes('novo') ? 'Novo álbum' : 'Substituir'} ${w}px: conteúdo e lateral no lugar${ps.length ? ' — ' + ps.join(' | ') : ''}`);
    }
    await ctx.close();
  }
}

// ---- 9. o "+" da quantidade cabe na janela (campo `w-20` não pode perder para o `w-full` da peça) ----------
async function quantidadeCabe(tema) {
  const checar = checador(`${tema.padEnd(6)} Quantidade cabe`);
  const cabe = async (loc, nome, larg) => {
    const r = await loc.boundingBox();
    checar(!!r && r.x >= 0 && r.x + r.width <= larg, `${nome}: inteiro dentro da janela de ${larg}px${r ? ` (x=${r.x.toFixed(1)}, largura=${r.width.toFixed(1)}, fim=${(r.x + r.width).toFixed(1)})` : ' (sem caixa)'}`);
  };
  // O defeito era o campo `w-20` ficar com a largura do contêiner (w-full vencia): sem o conserto mede 302 (390px) e 232 (320px).
  const estreito = async (loc, nome, larg) => {
    const r = await loc.boundingBox();
    checar(!!r && r.width <= 80.5, `${nome}: largura fixa de 80px, não a do contêiner (${r ? r.width.toFixed(1) : 'sem caixa'}px na janela de ${larg}px)`);
  };
  for (const larg of [390, 320]) {
    let { page, ctx, tela } = await abrir(tema, { largura: larg });
    await cabe(tela.getByRole('button', { name: 'Aumentar quantidade de faixas' }), `Novo álbum, "+" da quantidade, ${larg}px`, larg);
    await escolherTipo(page, tela, 'Deluxe');
    await estreito(tela.locator('#faixa-1-disco'), `Novo álbum, campo "Disco desta faixa", ${larg}px`, larg);
    await ctx.close();
    ({ page, ctx, tela } = await abrir(tema, { largura: larg, url: '/empire-play/gestao?tab=album&acao=substituir', esperar: SUBST }));
    await escolherAlbum(tela, 'T1', 'mid');
    await cabe(tela.getByRole('button', { name: 'Aumentar quantidade de faixas novas' }), `Substituir, "+" da quantidade, ${larg}px`, larg);
    await ctx.close();
  }
}

// TEMAS=escuro e SO=publicarTudo,medidas servem para repetir só um pedaço; a esteira roda tudo, nos dois temas.
const TEMAS = (process.env.TEMAS || 'escuro,claro').split(',');
const CENAS = { desvio, acaoFica, buracoDaRota, quantidade, multidisco, substituirTrocar, faixasHoje, publicarTudo, leituraCai, medidas, layoutLargo, quantidadeCabe };
const SO = (process.env.SO || '').split(',').filter(Boolean);
for (const tema of TEMAS) {
  for (const [nome, fn] of Object.entries(CENAS)) if (!SO.length || SO.includes(nome)) await fn(tema);
}

await browser.close();
if (falhas.length) {
  console.log(`\n${falhas.length} FALHA(S):`);
  for (const f of falhas) console.log(`  - ${f}`);
  process.exit(1);
}
console.log(`\nTUDO OK: ${oks} verificações — as telas de álbum só aparecem onde devem, o ?acao= de tela fica, a Gestão com atalho não vira tela nova (e trocar de aba troca), e a quantidade, o multidisco, o trocar de álbum, o corpo do POST (inclusive contra a tela de hoje), a trava de dois toques, os envios que falham, a leitura que cai, os nomes acessíveis, o toque e o layout largo funcionam, nos dois temas.`);
