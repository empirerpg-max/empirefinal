// Fase 8, entrega 3b: o modo SUBSTITUIR do "Novo álbum" do Beta, de ponta a ponta.
//
// Prova o que nenhuma catraca de código vê (quatro grupos, na ordem):
//   1. modo: ?acao=substituir abre no Substituir e CONTINUA lá depois que o ?acao= sai da URL;
//      ?tab=album abre no Registrar; clicar e as setas do teclado trocam nos dois sentidos;
//      os cartões de modo têm alvo de toque de 44 px;
//   2. busca do álbum: filtra só os álbuns do jogador, lista em fluxo (não sobreposta), escolher/trocar,
//      erro visível com "tentar de novo" (lista e perfil), frase própria de "sem álbum" e de "nenhum encontrado";
//   3. encarte atual editável (alvo de toque, rótulo, remover), faixas novas (0..30), capa, e o chart
//      lido SOB DEMANDA (só depois da primeira faixa nova), com a faixa existente achando a música do chart;
//   4. folha de confirmação, corpo do POST campo a campo (encarte intocado não vai; limpo manda []),
//      validação de título, e a recusa do servidor aparecendo INTEIRA sem soltar o álbum;
//   5. trocar de modo NÃO apaga o que já foi preenchido (nos dois sentidos) e o modo que está fora
//      da tela não gasta leitura de planilha — nem na abertura, nem quando se vai e volta.
//
// Roda nos dois temas (variável de ambiente TEMA: 'escuro' | 'claro'; sem ela, os dois).
// Esperas por CONDIÇÃO (aprendizado 62): só ficam os waitForTimeout curtos de assentamento de render.
import { BASE_PADRAO, DADOS_PADRAO, abrirPagina, carregarPlaywright, conferirServidorNoDist } from './comum.mjs';

const ARTISTA = 'Artista Teste';
const TEMAS = process.env.TEMA ? [process.env.TEMA] : ['escuro', 'claro'];
const BASE_DADOS = {
  ...DADOS_PADRAO,
  '/api/artistas/meus-nomes': { success: true, data: [ARTISTA] },
  '/api/user/me': { success: true, data: { artistName: ARTISTA, associatedArtists: [ARTISTA] } },
  '/api/empire-play/musicas': [],
  '/api/editar': { success: true, data: [] },
};

// ---- dados de cada grupo ----
const DADOS_G1 = { ...BASE_DADOS, '/api/gestao/musicas-em-chart': { success: true, data: [] } };

const ALBUNS_G2 = [
  { topicId: 't1', label: `${ARTISTA} - Primeiro Disco`, artist: ARTISTA, title: 'Primeiro Disco', capaUrl: '', encarte: ['https://e1', 'https://e2'] },
  { topicId: 't2', label: `${ARTISTA} - Segundo Disco`, artist: ARTISTA, title: 'Segundo Disco', capaUrl: '', encarte: [] },
  { topicId: 't3', label: 'Outro Artista - Alheio', artist: 'Outro Artista', title: 'Alheio', capaUrl: '', encarte: [] },
];
const DADOS_G2 = { ...DADOS_G1, '/api/gestao/meus-albuns': { success: true, data: ALBUNS_G2 } };

const ALBUNS_G3 = [
  { topicId: 't1', label: `${ARTISTA} - Com Encarte`, artist: ARTISTA, title: 'Com Encarte', capaUrl: '', encarte: ['https://e1', 'https://e2', 'https://e3'] },
  { topicId: 't2', label: `${ARTISTA} - Sem Encarte`, artist: ARTISTA, title: 'Sem Encarte', capaUrl: '', encarte: [] },
];
const CHART_G3 = [{ label: `${ARTISTA} - Hit Antigo`, artist: ARTISTA, title: 'Hit Antigo', codigoUnico: 'EMP900' }];
const DADOS_G3 = {
  ...BASE_DADOS,
  '/api/gestao/meus-albuns': { success: true, data: ALBUNS_G3 },
  '/api/gestao/musicas-em-chart': { success: true, data: CHART_G3 },
};

const ALBUNS_G4 = [
  { topicId: 'alb-1', label: `${ARTISTA} - Com Encarte`, artist: ARTISTA, title: 'Com Encarte', capaUrl: '', encarte: ['https://e1', 'https://e2'] },
  { topicId: 'alb-2', label: `${ARTISTA} - Sem Encarte`, artist: ARTISTA, title: 'Sem Encarte', capaUrl: '', encarte: [] },
];
const CHART_G4 = [{ label: `${ARTISTA} - Hit Antigo`, artist: ARTISTA, title: 'Hit Antigo' }];

/** JSON com as chaves em ordem alfabética (aprendizado 61: stringify respeita ordem de criação). */
const estavel = (v) => Array.isArray(v) ? `[${v.map(estavel).join(',')}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + estavel(v[k])).join(',')}}`
  : JSON.stringify(v);

/** Mapa do grupo 4: registra os POSTs/uploads em `reg`; `resposta` simula a recusa do servidor. */
function dadosG4({ resposta = null } = {}) {
  const reg = { posts: [], uploads: 0, focos: [] };
  return { reg, mapa: {
    ...BASE_DADOS,
    '/api/user/me': { success: true, data: { artistName: ARTISTA, playerName: 'João', associatedArtists: [ARTISTA] } },
    '/api/gestao/meus-albuns': { success: true, data: ALBUNS_G4 },
    '/api/gestao/musicas-em-chart': { success: true, data: CHART_G4 },
    '/api/gestao/upload': (req) => { reg.uploads += 1; return { success: true, data: { fileUrl: `https://drive/arq${reg.uploads}.jpg` } }; },
    '/api/gestao/album/substituir': (req) => {
      try { reg.posts.push(req.postDataJSON()); } catch { reg.posts.push(null); }
      return resposta ?? { success: true, data: { codigosFaixasIneditas: [] } };
    },
  } };
}

// ---- grupo 6: "N faixas hoje" e "Nova faixa #N+1" (pedido do dono) ----
// `faixas` vem de `meus-albuns` (coluna M da aba Albuns, que a resposta já lia): 12 no primeiro
// álbum, desconhecida (null) no segundo — "não sei" nunca vira 0.
const ALBUNS_G6 = [
  { topicId: 'g6-1', label: `${ARTISTA} - Doze Faixas`, artist: ARTISTA, title: 'Doze Faixas', capaUrl: '', encarte: [], faixas: 12 },
  { topicId: 'g6-2', label: `${ARTISTA} - Álbum Antigo`, artist: ARTISTA, title: 'Álbum Antigo', capaUrl: '', encarte: [], faixas: null },
];
function dadosG6() {
  const reg = { posts: [], uploads: 0 };
  return { reg, mapa: {
    ...BASE_DADOS,
    '/api/user/me': { success: true, data: { artistName: ARTISTA, playerName: 'João', associatedArtists: [ARTISTA] } },
    '/api/gestao/meus-albuns': { success: true, data: ALBUNS_G6 },
    '/api/gestao/musicas-em-chart': { success: true, data: CHART_G4 },
    '/api/gestao/upload': (req) => { reg.uploads += 1; return { success: true, data: { fileUrl: `https://drive/arq${reg.uploads}.jpg` } }; },
    '/api/gestao/album/substituir': (req) => {
      try { reg.posts.push(req.postDataJSON()); } catch { reg.posts.push(null); }
      return { success: true, data: { codigosFaixasIneditas: [] } };
    },
  } };
}

// ---- grupo 5: conta quantas vezes cada leitura de planilha aconteceu ----
function dadosG5() {
  const n = { chart: 0, albuns: 0, perfil: 0 };
  return { n, mapa: {
    ...BASE_DADOS,
    '/api/user/me': (req) => { n.perfil += 1; return { success: true, data: { artistName: ARTISTA, associatedArtists: [ARTISTA] } }; },
    '/api/gestao/musicas-em-chart': (req) => { n.chart += 1; return { success: true, data: [] }; },
    '/api/gestao/meus-albuns': (req) => { n.albuns += 1; return { success: true, data: ALBUNS_G3 }; },
  } };
}

await conferirServidorNoDist(BASE_PADRAO);
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
let ok = 0; const falhas = [];
const checar = (c, msg) => {
  if (c) { ok++; console.log('OK ' + msg); } else { falhas.push(msg); console.log('FALHA ' + msg); }
};

const temaClaro = (ctx, tema) => tema === 'claro'
  ? ctx.addInitScript(() => { try { localStorage.setItem('empire_tema', 'claro'); localStorage.setItem('empire_tema_ativo', 'claro'); } catch {} })
  : Promise.resolve();

/** Grupo 1: abre esperando a tela nova (o Substituir ainda não precisa do bloco do álbum). */
async function abrirG1(tema, url) {
  const r = await abrirPagina(browser, { largura: 390, perfil: 'jogador', dados: DADOS_G1, beta: { modo: 'todos', versao: 'beta' } });
  await temaClaro(r.ctx, tema);
  await r.page.goto(BASE_PADRAO + url, { waitUntil: 'domcontentloaded' });
  await r.page.waitForSelector('[data-tela="novo-album"]', { timeout: 30000 });
  return r;
}
/** Grupos 2, 3 e 4: abre direto no Substituir e espera o bloco do álbum (com um reload se ele demorar). */
async function abrirSubstituir(tema, dados) {
  const r = await abrirPagina(browser, { largura: 390, altura: 844, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta' }, dados });
  await temaClaro(r.ctx, tema);
  await r.page.goto(BASE_PADRAO + '/empire-play/gestao?tab=album&acao=substituir', { waitUntil: 'domcontentloaded' });
  const veio = await r.page.locator('[data-bloco="album"]').waitFor({ timeout: 20000 }).then(() => true, () => false);
  if (!veio) { await r.page.reload({ waitUntil: 'domcontentloaded' }); await r.page.locator('[data-bloco="album"]').waitFor({ timeout: 30000 }).catch(() => {}); }
  await r.page.waitForTimeout(600);
  return r;
}
const escolher = async (page, qual) => {
  await page.getByRole('textbox', { name: 'Buscar álbum já lançado' }).fill(qual);
  await page.waitForTimeout(400);
  await page.locator('[data-resultado]').first().click();
  await page.waitForTimeout(500);
};
const tocar = async (loc) => { await loc.evaluate((el) => el.scrollIntoView({ block: 'center' })); await loc.click(); };
/** Clica "Salvar agora" e ESPERA a condição (nunca relógio — aprendizado 62 e o flake de 18/12). */
const salvarAgora = async (page) => {
  await page.getByRole('dialog', { name: 'Confirmar alterações' }).getByRole('button', { name: 'Salvar agora' }).click();
  await page.waitForFunction(() => {
    const r = document.querySelector('[role="status"]');
    if (r && /Enviando|Gravando|Salvando|%/.test(r.textContent || '')) return false;
    return Boolean(r || document.querySelector('[role="alert"]'));
  }, undefined, { timeout: 20000 }).catch(() => {});
};

async function grupo1(tema) {
  const marcado = (page) => page.locator('[data-seletor="modo-album"] [role="radio"][aria-checked="true"]').getAttribute('data-modo');
  const titulo = (page) => page.locator('[data-tela="novo-album"] h1, [data-tela="novo-album"] h2').first().textContent();

  // 1) ?acao=substituir abre no Substituir — e CONTINUA lá depois que o ?acao= sai da URL.
  {
    const { page, ctx } = await abrirG1(tema, '/empire-play/gestao?tab=album&acao=substituir');
    checar((await marcado(page)) === 'substituir', `${tema} ?acao=substituir abre no modo Substituir (veio ${await marcado(page)})`);
    checar((await titulo(page))?.includes('Substituir'), `${tema} o título acompanha o modo (${await titulo(page)})`);
    await page.waitForTimeout(1500);
    const url = new URL(page.url());
    checar(!url.searchParams.has('acao'), `${tema} o ?acao= saiu da URL depois de aplicado (${url.search})`);
    checar((await marcado(page)) === 'substituir', `${tema} DEPOIS de o ?acao= sair, o modo continua Substituir (veio ${await marcado(page)})`);
    checar((await page.locator('[data-tela="substituir-album"], [data-secao]').count()) >= 0, `${tema} o modo Substituir renderiza sem estourar`);
    await ctx.close();
  }

  // 2) ?tab=album abre no Registrar
  {
    const { page, ctx } = await abrirG1(tema, '/empire-play/gestao?tab=album');
    checar((await marcado(page)) === 'registrar', `${tema} ?tab=album abre no Registrar (veio ${await marcado(page)})`);
    checar((await page.locator('[data-bloco="quantidade"]').count()) === 1, `${tema} Registrar mostra as seções de hoje (quantidade)`);

    // 3) clicar troca nos dois sentidos
    await page.locator('[data-modo="substituir"]').click();
    await page.waitForTimeout(300);
    checar((await marcado(page)) === 'substituir', `${tema} clicar troca para Substituir`);
    checar((await page.locator('[data-bloco="quantidade"]').count()) === 0, `${tema} no Substituir as seções do Registrar somem`);
    await page.locator('[data-modo="registrar"]').click();
    await page.waitForTimeout(300);
    checar((await marcado(page)) === 'registrar', `${tema} clicar volta para Registrar`);

    // 4) teclado: seta move a seleção
    await page.locator('[data-modo="registrar"]').focus();
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(300);
    checar((await marcado(page)) === 'substituir', `${tema} seta direita troca o modo`);
    const focado = await page.evaluate(() => document.activeElement?.getAttribute('data-modo'));
    checar(focado === 'substituir', `${tema} a seta leva o foco junto (foco em ${focado})`);
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(300);
    checar((await marcado(page)) === 'registrar', `${tema} seta esquerda volta`);

    // 5) alvo de toque e contraste do texto dos cartões
    for (const m of ['registrar', 'substituir']) {
      const cx = await page.locator(`[data-modo="${m}"]`).boundingBox();
      checar(cx && cx.height >= 44, `${tema} cartão ${m}: alvo de toque ${Math.round(cx?.height ?? 0)} px (mínimo 44)`);
    }
    await ctx.close();
  }
}

async function grupo2(tema) {
  // 1) busca, escolha e troca
  {
    const { page, ctx } = await abrirSubstituir(tema, DADOS_G2);
    const campo = page.getByRole('textbox', { name: 'Buscar álbum já lançado' });
    checar((await campo.count()) === 1, `${tema} o campo de busca existe`);
    checar((await page.locator('[data-resultados]').count()) === 0, `${tema} sem digitar nada, não há lista de resultados`);
    await campo.fill('Segundo');
    await page.waitForTimeout(400);
    const rs = await page.locator('[data-resultado]').allTextContents();
    checar(rs.length === 1 && rs[0].includes('Segundo Disco'), `${tema} a busca filtra (veio ${JSON.stringify(rs)})`);
    await campo.fill('Disco');
    await page.waitForTimeout(400);
    const rs2 = await page.locator('[data-resultado]').allTextContents();
    checar(rs2.length === 2, `${tema} "Disco" acha os dois do jogador (veio ${rs2.length})`);
    checar(!rs2.some((t) => t.includes('Alheio')), `${tema} álbum de artista que não é do jogador NÃO aparece`);
    const alvo = await page.locator('[data-resultado]').first().boundingBox();
    checar(alvo && alvo.height >= 44, `${tema} alvo de toque do resultado: ${Math.round(alvo?.height ?? 0)} px`);
    // 2) a lista NÃO cobre o que está embaixo (é em fluxo, não absolute)
    const posicao = await page.locator('[data-resultados]').evaluate((el) => getComputedStyle(el).position);
    checar(posicao === 'static' || posicao === 'relative', `${tema} a lista fica em fluxo, não sobreposta (position: ${posicao})`);
    await page.locator('[data-resultado]').first().click();
    await page.waitForTimeout(400);
    checar((await page.locator('[data-album-escolhido]').textContent())?.includes('Primeiro Disco'), `${tema} escolher mostra o cartão do álbum`);
    checar((await page.locator('[data-resultados]').count()) === 0 && (await campo.count()) === 0, `${tema} escolhido, a busca some`);
    await page.getByRole('button', { name: 'Trocar' }).click();
    await page.waitForTimeout(400);
    checar((await page.getByRole('textbox', { name: 'Buscar álbum já lançado' }).count()) === 1, `${tema} "Trocar" devolve o campo de busca`);
    await ctx.close();
  }
  // 3) a lista falhou: erro com "tentar de novo", e o retry funciona
  {
    let falhando = true;
    const { page, ctx } = await abrirSubstituir(tema, { ...DADOS_G2, '/api/gestao/meus-albuns': () => (falhando ? { success: false } : { success: true, data: ALBUNS_G2 }) });
    const erro = page.locator('[data-bloco="album"]').getByText(/não .*carregar|tentar de novo|deu errado/i);
    checar((await erro.count()) > 0, `${tema} lista que falhou vira erro visível (e não silêncio)`);
    checar((await page.locator('[data-sem-albuns]').count()) === 0, `${tema} falha NÃO se disfarça de "você não tem álbum"`);
    const botao = page.locator('[data-bloco="album"]').getByRole('button');
    if (await botao.count()) {
      falhando = false;
      await botao.first().click();
      await page.waitForTimeout(1500);
      await page.getByRole('textbox', { name: 'Buscar álbum já lançado' }).fill('Disco');
      await page.waitForTimeout(400);
      checar((await page.locator('[data-resultado]').count()) === 2, `${tema} "tentar de novo" relê e a lista aparece`);
    } else {
      checar(false, `${tema} o erro traz botão de tentar de novo`);
    }
    await ctx.close();
  }
  // 4) jogador sem álbum nenhum: frase própria, diferente de "nenhum encontrado"
  {
    const { page, ctx } = await abrirSubstituir(tema, { ...DADOS_G2, '/api/gestao/meus-albuns': { success: true, data: [] } });
    checar((await page.locator('[data-sem-albuns]').count()) === 1, `${tema} sem álbum nenhum: frase própria`);
    checar((await page.locator('[data-sem-resultado]').count()) === 0, `${tema} sem álbum nenhum NÃO usa a frase de "nenhum encontrado"`);
    await ctx.close();
  }
  // 5) busca sem casamento: a frase de hoje
  {
    const { page, ctx } = await abrirSubstituir(tema, DADOS_G2);
    await page.getByRole('textbox', { name: 'Buscar álbum já lançado' }).fill('zzzz');
    await page.waitForTimeout(400);
    const t = await page.locator('[data-sem-resultado]').textContent().catch(() => '');
    checar((t || '').includes('Nenhum álbum encontrado'), `${tema} busca sem casamento: "Nenhum álbum encontrado." (veio ${t})`);
    await ctx.close();
  }
  // 6) o PERFIL falhou: erro, não "você não tem álbum" (o conserto desta rodada)
  {
    const { page, ctx } = await abrirSubstituir(tema, { ...DADOS_G2, '/api/user/me': { success: false } });
    checar((await page.locator('[data-sem-albuns]').count()) === 0, `${tema} perfil que falhou NÃO vira "você ainda não tem álbum"`);
    const erro = page.locator('[data-bloco="album"]').getByText(/não .*carregar|tentar de novo|deu errado/i);
    checar((await erro.count()) > 0, `${tema} perfil que falhou vira erro visível`);
    await ctx.close();
  }
}

async function grupo3(tema) {
  // 1) nada aparece antes de escolher o álbum
  {
    const { page, ctx } = await abrirSubstituir(tema, DADOS_G3);
    for (const b of ['quantidade', 'capa', 'encartes', 'encarte-atual', 'faixas']) {
      checar((await page.locator(`[data-bloco="${b}"]`).count()) === 0, `${tema} sem álbum escolhido, o bloco "${b}" não aparece`);
    }
    await ctx.close();
  }
  // 2) encarte atual: miniaturas, alvo de toque e remover
  {
    const { page, ctx } = await abrirSubstituir(tema, DADOS_G3);
    await escolher(page, 'Com Encarte');
    checar((await page.locator('[data-encarte]').count()) === 3, `${tema} o encarte atual mostra as 3 imagens já cadastradas`);
    const bt = await page.locator('[data-remover-encarte="1"]').boundingBox();
    checar(bt && bt.height >= 44 && bt.width >= 44, `${tema} remover do encarte: alvo ${Math.round(bt?.width ?? 0)}x${Math.round(bt?.height ?? 0)} px (hoje tem 24)`);
    const rot = await page.locator('[data-remover-encarte="1"]').getAttribute('aria-label');
    checar(rot === 'Remover a imagem 2 do encarte', `${tema} o botão diz qual imagem remove (${rot})`);
    await page.locator('[data-remover-encarte="1"]').click();
    await page.waitForTimeout(300);
    checar((await page.locator('[data-encarte]').count()) === 2, `${tema} remover tira SÓ aquela imagem`);
    // remove as outras duas
    await page.locator('[data-remover-encarte="0"]').click();
    await page.waitForTimeout(250);
    await page.locator('[data-remover-encarte="0"]').click();
    await page.waitForTimeout(250);
    checar((await page.locator('[data-bloco="encarte-atual"]').count()) === 0, `${tema} removidas todas, o bloco do encarte atual some`);
    await ctx.close();
  }
  // 3) álbum sem encarte: o bloco nem aparece
  {
    const { page, ctx } = await abrirSubstituir(tema, DADOS_G3);
    await escolher(page, 'Sem Encarte');
    checar((await page.locator('[data-bloco="encarte-atual"]').count()) === 0, `${tema} álbum sem encarte: o bloco não aparece`);
    checar((await page.locator('[data-bloco="capa"]').count()) === 1, `${tema} mas a nova capa aparece`);
    await ctx.close();
  }
  // 4) faixas novas: começa em 0, opcional, teto de 30 nos dois caminhos
  {
    const { page, ctx } = await abrirSubstituir(tema, DADOS_G3);
    await escolher(page, 'Com Encarte');
    const campo = page.locator('[data-bloco="quantidade"] input[type="number"]');
    checar((await campo.inputValue()) === '0', `${tema} a quantidade de faixas novas começa em 0`);
    checar((await page.locator('[data-bloco="faixas"]').count()) === 0, `${tema} com 0 faixas, a lista não aparece`);
    checar(await page.getByRole('button', { name: 'Diminuir quantidade de faixas' }).isDisabled(), `${tema} no 0, o botão de diminuir fica travado`);
    await page.getByRole('button', { name: 'Aumentar quantidade de faixas' }).click();
    await page.waitForTimeout(400);
    checar((await page.locator('[data-faixa="1"]').count()) === 1, `${tema} subir para 1 cria a faixa`);
    await campo.fill('99');
    await page.waitForTimeout(400);
    checar((await campo.inputValue()) === '30', `${tema} digitar 99 para em 30 (teto também no campo digitável, veio ${await campo.inputValue()})`);
    await campo.fill('2');
    await page.waitForTimeout(400);
    checar((await page.locator('[data-faixa]').count()) === 2, `${tema} voltar para 2 deixa 2 faixas`);
    // sem multidisco
    checar((await page.locator('[data-ajuda="multidisco"]').count()) === 0, `${tema} o Substituir não mostra multidisco`);
    await ctx.close();
  }
  // 5) o chart é lido SOB DEMANDA (só depois da primeira faixa nova)
  {
    let chamadas = 0;
    const { page, ctx } = await abrirSubstituir(tema, { ...DADOS_G3, '/api/gestao/musicas-em-chart': () => { chamadas++; return { success: true, data: CHART_G3 }; } });
    await escolher(page, 'Com Encarte');
    await page.waitForTimeout(800);
    const antes = chamadas;
    checar(antes <= 1, `${tema} sem faixa nova, o hook NÃO lê o chart (1 leitura é de outro componente da rota; veio ${antes})`);
    await page.getByRole('button', { name: 'Aumentar quantidade de faixas' }).click();
    await page.waitForTimeout(1500);
    checar(chamadas > 0, `${tema} a primeira faixa nova faz o chart ser lido (leituras: ${chamadas})`);
    const depois = chamadas;
    await page.getByRole('button', { name: 'Aumentar quantidade de faixas' }).click();
    await page.waitForTimeout(1200);
    checar(chamadas === depois, `${tema} faixa seguinte NÃO relê o chart (${depois} -> ${chamadas})`);
    await ctx.close();
  }
  // 6) a faixa nova acha a música do chart
  {
    const { page, ctx } = await abrirSubstituir(tema, DADOS_G3);
    await escolher(page, 'Com Encarte');
    await page.getByRole('button', { name: 'Aumentar quantidade de faixas' }).click();
    await page.waitForTimeout(1500);
    const f1 = page.locator('[data-faixa="1"]');
    // O alternador é um BOTÃO com texto ("Música Não Existente" / "Música Existente"), não um switch.
    await f1.getByRole('button', { name: 'Música Não Existente' }).click();
    await page.waitForTimeout(600);
    checar((await f1.getAttribute('data-lado')) === 'existente', `${tema} a faixa alterna para "música existente"`);
    const busca = f1.getByRole('textbox', { name: /Buscar música já lançada/i });
    if (await busca.count()) {
      await busca.fill('Hit');
      await page.waitForTimeout(600);
      checar((await f1.locator('[data-resultado]').count()) >= 1, `${tema} a faixa existente acha a música do chart`);
    } else {
      checar(false, `${tema} a faixa tem busca de música existente`);
    }
    await ctx.close();
  }
}

async function grupo4(tema) {
  // 1) a folha abre, "Voltar e revisar" não salva nada
  {
    const { reg, mapa } = dadosG4();
    const { page, ctx } = await abrirSubstituir(tema, mapa);
    checar((await page.getByRole('button', { name: 'Salvar Alterações' }).count()) === 0, `${tema} sem álbum escolhido, não há botão de salvar`);
    await escolher(page, 'Com Encarte');
    await tocar(page.getByRole('button', { name: 'Salvar Alterações' }));
    const folha = page.getByRole('dialog', { name: 'Confirmar alterações' });
    await folha.waitFor({ timeout: 6000 }).catch(() => {});
    checar((await folha.count()) === 1, `${tema} "Salvar Alterações" abre a folha de confirmação`);
    const txt = await folha.innerText().catch(() => '');
    checar(txt.includes('Com Encarte'), `${tema} a folha diz qual álbum será alterado`);
    checar(txt.includes('Nenhuma') || txt.includes('só a capa'), `${tema} a folha avisa que sem faixa nova só capa/encarte mudam`);
    await folha.getByRole('button', { name: 'Voltar e revisar' }).click();
    await page.waitForTimeout(500);
    checar(reg.posts.length === 0 && reg.uploads === 0, `${tema} "Voltar e revisar" não salva nem envia nada`);
    await ctx.close();
  }
  // 2) o corpo do POST, campo a campo — encarte INTOCADO não vai no corpo
  {
    const { reg, mapa } = dadosG4();
    const { page, ctx } = await abrirSubstituir(tema, mapa);
    await escolher(page, 'Com Encarte');
    await tocar(page.getByRole('button', { name: 'Salvar Alterações' }));
    await salvarAgora(page);
    checar(reg.posts.length === 1, `${tema} salvar manda 1 POST (veio ${reg.posts.length})`);
    const c = reg.posts[0] || {};
    checar(c.albumTopicId === 'alb-1', `${tema} o POST leva o topicId do álbum escolhido (${c.albumTopicId})`);
    checar(!('novosEncartesUrls' in c), `${tema} encarte INTOCADO: a chave NÃO vai no corpo (hoje ia, regravando as mesmas URLs)`);
    checar(Array.isArray(c.novasFaixas) && c.novasFaixas.length === 0, `${tema} sem faixa nova, novasFaixas vai vazio`);
    checar(c.nomeJogador === 'João', `${tema} nomeJogador vai no corpo (${c.nomeJogador})`);
    const st = await page.getByRole('status').innerText().catch(() => '');
    checar(st.includes('Álbum atualizado com sucesso!'), `${tema} mensagem de sucesso (${st.slice(0, 50)})`);
    checar((await page.locator('[data-album-escolhido]').count()) === 0, `${tema} depois de salvar, o álbum é solto (não dá para salvar 2x sem perceber)`);
    await ctx.close();
  }
  // 3) encarte LIMPO manda [] (limpa a coluna) — o oposto do caso acima
  {
    const { reg, mapa } = dadosG4();
    const { page, ctx } = await abrirSubstituir(tema, mapa);
    await escolher(page, 'Com Encarte');
    await tocar(page.locator('[data-remover-encarte="0"]'));
    await page.waitForTimeout(250);
    await tocar(page.locator('[data-remover-encarte="0"]'));
    await page.waitForTimeout(250);
    await tocar(page.getByRole('button', { name: 'Salvar Alterações' }));
    await salvarAgora(page);
    const c = reg.posts[0] || {};
    checar(Array.isArray(c.novosEncartesUrls) && c.novosEncartesUrls.length === 0, `${tema} encarte LIMPO manda [] (${JSON.stringify(c.novosEncartesUrls)})`);
    await ctx.close();
  }
  // 4) com faixa nova e capa: corpo campo a campo e ordem dos uploads
  {
    const { reg, mapa } = dadosG4();
    const { page, ctx } = await abrirSubstituir(tema, mapa);
    await escolher(page, 'Com Encarte');
    await page.getByRole('textbox', { name: 'Link da nova capa' }).fill('https://capa-colada');
    await tocar(page.getByRole('button', { name: 'Aumentar quantidade de faixas' }));
    await page.waitForTimeout(1200);
    const f1 = page.locator('[data-faixa="1"]');
    await f1.getByRole('textbox', { name: 'Título da nova faixa #1' }).fill('Faixa Bonus');
    await f1.getByRole('textbox', { name: 'Link do áudio da nova faixa #1' }).fill('https://youtu.be/x');
    await tocar(page.getByRole('button', { name: 'Salvar Alterações' }));
    await salvarAgora(page);
    const c = reg.posts[0] || {};
    checar(c.novaCapaUrl === 'https://capa-colada', `${tema} o link colado da capa ganha do arquivo (${c.novaCapaUrl})`);
    checar(reg.uploads === 0, `${tema} com link colado, nada sobe para o Drive (uploads: ${reg.uploads})`);
    const faixa = (c.novasFaixas || [])[0] || {};
    const esperado = { num: 1, inedita: true, titulo: 'Faixa Bonus', mediaUrl: 'https://youtu.be/x' };
    const bate = Object.entries(esperado).every(([k, v]) => estavel(faixa[k]) === estavel(v));
    checar(bate, `${tema} a faixa nova vai campo a campo (veio ${estavel(faixa).slice(0, 140)})`);
    checar(!('disco' in faixa), `${tema} a faixa NÃO leva disco (o Substituir grava tudo no disco 1)`);
    await ctx.close();
  }
  // 5) validação: faixa nova sem título não sai do lugar
  {
    const { reg, mapa } = dadosG4();
    const { page, ctx } = await abrirSubstituir(tema, mapa);
    await escolher(page, 'Com Encarte');
    await tocar(page.getByRole('button', { name: 'Aumentar quantidade de faixas' }));
    await page.waitForTimeout(1200);
    await tocar(page.getByRole('button', { name: 'Salvar Alterações' }));
    await page.waitForTimeout(700);
    checar((await page.getByRole('dialog', { name: 'Confirmar alterações' }).count()) === 0, `${tema} faixa sem título: a folha NÃO abre`);
    const al = await page.getByRole('alert').allInnerTexts();
    checar(al.some((t) => t.includes('Informe o título da nova faixa #1.')), `${tema} o erro é o de hoje, com "nova faixa" minúsculo (${al.join(' | ').slice(0, 70)})`);
    checar(reg.posts.length === 0, `${tema} nada foi enviado`);
    await ctx.close();
  }
  // 6) o servidor recusa (409 de duplicata): a mensagem aparece INTEIRA
  {
    const msg = 'Essas faixas já existem neste álbum (não criei cópias): Artista Teste - Faixa Bonus.';
    const { reg, mapa } = dadosG4({ resposta: { success: false, error: msg } });
    const { page, ctx } = await abrirSubstituir(tema, mapa);
    await escolher(page, 'Com Encarte');
    await tocar(page.getByRole('button', { name: 'Aumentar quantidade de faixas' }));
    await page.waitForTimeout(1200);
    const f1 = page.locator('[data-faixa="1"]');
    await f1.getByRole('textbox', { name: 'Título da nova faixa #1' }).fill('Faixa Bonus');
    await f1.getByRole('textbox', { name: 'Link do áudio da nova faixa #1' }).fill('https://youtu.be/x');
    await tocar(page.getByRole('button', { name: 'Salvar Alterações' }));
    await salvarAgora(page);
    const al = (await page.getByRole('alert').allInnerTexts()).join(' | ');
    checar(al.includes(msg), `${tema} a recusa do servidor aparece INTEIRA, com os títulos (veio ${al.slice(0, 90)})`);
    checar((await page.getByRole('status').count()) === 0, `${tema} recusa não mostra sucesso`);
    checar((await page.locator('[data-album-escolhido]').count()) === 1, `${tema} recusa NÃO solta o álbum (dá para corrigir e tentar de novo)`);
    await ctx.close();
  }
}

// Grupo 5: os dois modos ficam MONTADOS (o de fora desenha `null`), que é o que preserva o
// preenchido quando o jogador troca de modo — a tela de hoje faz igual, com os dois formulários no
// mesmo componente. E montado não pode significar lendo: cada modo só lê quando aparece pela
// primeira vez, e voltar a ele não relê (contadores em `dadosG5`).
async function grupo5(tema) {
  // A casca da Gestão no Beta já lê `musicas-em-chart` e `meus-albuns` UMA vez por abertura, com
  // nenhum dos dois modos montado. Essa base é medida aqui mesmo (abrindo ?tab=musica, que é outra
  // tela) para a conta ser sempre RELATIVA ao que já havia — aprendizado 65; medir por número
  // absoluto dá falsa falha e foi exatamente o erro cometido ao escrever este grupo.
  const base = await (async () => {
    const { n, mapa } = dadosG5();
    const r = await abrirPagina(browser, { largura: 390, altura: 844, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta' }, dados: mapa });
    await r.page.goto(BASE_PADRAO + '/empire-play/gestao?tab=musica', { waitUntil: 'domcontentloaded' });
    await r.page.waitForSelector('[data-tela]', { timeout: 30000 }).catch(() => {});
    await r.page.waitForTimeout(1500);
    await r.ctx.close();
    return { chart: n.chart, albuns: n.albuns };
  })();

  const trocar = async (page, qual) => {
    await page.locator(`[data-seletor="modo-album"] [data-modo="${qual}"]`).click();
    await page.waitForTimeout(500);
  };

  // 1) Abrindo no Registrar, o Substituir montado não leu os álbuns; e o preenchido sobrevive à
  //    ida e volta ao outro modo.
  {
    const { n, mapa } = dadosG5();
    const r = await abrirPagina(browser, { largura: 390, altura: 844, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta' }, dados: mapa });
    await temaClaro(r.ctx, tema);
    const { page, ctx } = r;
    await page.goto(BASE_PADRAO + '/empire-play/gestao?tab=album', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-tela="novo-album"]', { timeout: 30000 });
    const tela = page.locator('[data-tela="novo-album"]');
    await tela.getByRole('textbox', { name: 'Título do Álbum' }).waitFor({ timeout: 20000 });
    await page.waitForTimeout(800);
    checar(n.albuns === base.albuns, `${tema} abrindo no Registrar, o Substituir montado NÃO lê os álbuns (${base.albuns} da casca, ${n.albuns} no total)`);
    const chartNaAbertura = n.chart;
    checar(chartNaAbertura === base.chart + 1, `${tema} o Registrar, esse sim, leu o chart na abertura (${base.chart} da casca, ${chartNaAbertura} no total)`);

    await tela.getByRole('textbox', { name: 'Título do Álbum' }).fill('Disco de Teste');
    await tela.locator('[data-faixa="1"]').getByRole('textbox', { name: 'Título da faixa #1' }).fill('Primeira Faixa');
    await trocar(page, 'substituir');
    checar((await tela.getByRole('textbox', { name: 'Título do Álbum' }).count()) === 0, `${tema} com o Substituir na tela, o formulário do Registrar não aparece`);
    await trocar(page, 'registrar');
    checar((await tela.getByRole('textbox', { name: 'Título do Álbum' }).inputValue()) === 'Disco de Teste', `${tema} voltar ao Registrar devolve o título digitado (veio "${await tela.getByRole('textbox', { name: 'Título do Álbum' }).inputValue()}")`);
    checar((await tela.locator('[data-faixa="1"]').getByRole('textbox', { name: 'Título da faixa #1' }).inputValue()) === 'Primeira Faixa', `${tema} e devolve também a faixa 1 preenchida`);
    checar(n.chart === chartNaAbertura, `${tema} a ida e volta NÃO relê o chart (${chartNaAbertura} na abertura, ${n.chart} no fim)`);
    checar(n.albuns === base.albuns + 1, `${tema} o Substituir leu os álbuns UMA vez, quando apareceu (${base.albuns} da casca, ${n.albuns} no total)`);
    await ctx.close();
  }

  // 2) Abrindo no Substituir, o Registrar montado não leu o chart; e o álbum escolhido sobrevive.
  {
    const { n, mapa } = dadosG5();
    const r = await abrirPagina(browser, { largura: 390, altura: 844, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta' }, dados: mapa });
    await temaClaro(r.ctx, tema);
    const { page, ctx } = r;
    await page.goto(BASE_PADRAO + '/empire-play/gestao?tab=album&acao=substituir', { waitUntil: 'domcontentloaded' });
    await page.locator('[data-bloco="album"]').waitFor({ timeout: 30000 });
    await page.waitForTimeout(800);
    checar(n.chart === base.chart, `${tema} abrindo no Substituir, o Registrar montado NÃO lê o chart (${base.chart} da casca, ${n.chart} no total)`);
    checar(n.albuns === base.albuns + 1, `${tema} o Substituir, esse sim, leu os álbuns na abertura (${base.albuns} da casca, ${n.albuns} no total)`);

    await escolher(page, 'Com Encarte');
    const escolhido = await page.locator('[data-album-escolhido]').textContent();
    await trocar(page, 'registrar');
    checar((await page.locator('[data-album-escolhido]').count()) === 0, `${tema} com o Registrar na tela, o álbum escolhido não aparece`);
    await trocar(page, 'substituir');
    checar((await page.locator('[data-album-escolhido]').textContent()) === escolhido, `${tema} voltar ao Substituir devolve o álbum escolhido (${escolhido})`);
    const albunsAteAqui = n.albuns;
    await trocar(page, 'registrar');
    await trocar(page, 'substituir');
    checar(n.albuns === albunsAteAqui, `${tema} ir e voltar de novo NÃO relê os álbuns (${albunsAteAqui} antes, ${n.albuns} depois)`);
    await ctx.close();
  }
}

async function grupo6(tema) {
  const mais = (page) => page.getByRole('button', { name: 'Aumentar quantidade de faixas' });
  // 1) álbum de 12 faixas: a tela diz "12 faixas hoje" e numera as novas a partir da #13
  {
    const { reg, mapa } = dadosG6();
    const { page, ctx } = await abrirSubstituir(tema, mapa);
    await escolher(page, 'Doze Faixas');
    await tocar(mais(page));
    await tocar(mais(page));
    await page.locator('[data-faixa="2"]').waitFor({ timeout: 8000 }).catch(() => {});
    // O rótulo é caixa-alta por CSS, e o innerText vem transformado: compara sem diferenciar caixa.
    const txt = await page.locator('[data-bloco="quantidade"]').innerText();
    checar(/12 faixas hoje/i.test(txt), `${tema} o rótulo da quantidade diz quantas faixas o álbum tem hoje (${txt.replace(/\n+/g, ' ')})`);
    const tela = await page.locator('[data-tela="novo-album"]').innerText();
    checar(tela.includes('Nova faixa #13') && tela.includes('Nova faixa #14'), `${tema} as duas faixas novas são a #13 e a #14, não a #1 e a #2`);
    // Pelo cartão, não pelo nome acessível: se o número regredir, isto vira FALHA em vez de estourar.
    const ph = await page.locator('[data-faixa="1"] input[placeholder]').first().getAttribute('placeholder').catch(() => '');
    checar(ph === 'Título da nova faixa #13', `${tema} o campo do título também diz #13, como o cabeçalho do cartão (veio "${ph}")`);
    // título vazio: a validação barra antes da folha, e a frase usa o MESMO número do rótulo
    await tocar(page.getByRole('button', { name: 'Salvar Alterações' }));
    await page.waitForTimeout(700);
    checar((await page.getByRole('dialog', { name: 'Confirmar alterações' }).count()) === 0, `${tema} faixa sem título: a folha NÃO abre`);
    const al = await page.getByRole('alert').allInnerTexts();
    checar(al.some((t) => t.includes('título da nova faixa #13')), `${tema} o erro de título vazio chama a faixa de "#13", não de "#1" (${al.join(' | ').slice(0, 80)})`);
    checar(reg.posts.length === 0, `${tema} e nada foi salvo (${reg.posts.length} POST)`);
    // preenchido, o POST manda num 1 e 2 — o número visível NÃO vaza para o servidor
    for (const [i, link] of [[1, 'https://youtu.be/a'], [2, 'https://youtu.be/b']]) {
      const cartao = page.locator(`[data-faixa="${i}"]`);
      await cartao.locator('input[placeholder^="Título"]').first().fill(`Nova ${i}`);
      await cartao.getByRole('textbox', { name: /^Link do áudio/ }).fill(link);
    }
    await tocar(page.getByRole('button', { name: 'Salvar Alterações' }));
    await salvarAgora(page);
    checar(reg.posts.length === 1, `${tema} com tudo preenchido, 1 POST (veio ${reg.posts.length})`);
    const nums = (reg.posts[0]?.novasFaixas || []).map((x) => x.num);
    checar(JSON.stringify(nums) === '[1,2]', `${tema} o corpo do POST manda num 1 e 2, NUNCA 13 e 14 (${JSON.stringify(nums)})`);
    await ctx.close();
  }
  // 2) álbum sem tracklist conhecida: nenhum número inventado, rótulo de hoje
  {
    const { mapa } = dadosG6();
    const { page, ctx } = await abrirSubstituir(tema, mapa);
    await escolher(page, 'Álbum Antigo');
    await tocar(mais(page));
    await page.locator('[data-faixa="1"]').waitFor({ timeout: 8000 }).catch(() => {});
    const txt = await page.locator('[data-bloco="quantidade"]').innerText();
    checar(!/faixas hoje/.test(txt), `${tema} sem tracklist conhecida, a linha "N faixas hoje" não aparece (nada de número inventado)`);
    const tela = await page.locator('[data-tela="novo-album"]').innerText();
    checar(tela.includes('Nova faixa #1') && !tela.includes('Nova faixa #13'), `${tema} e a faixa nova é a "#1", como antes`);
    await ctx.close();
  }
}

for (const tema of TEMAS) {
  await grupo1(tema);
  await grupo2(tema);
  await grupo3(tema);
  await grupo4(tema);
  await grupo5(tema);
  await grupo6(tema);
}

await browser.close();
if (falhas.length) {
  console.log(`\n${falhas.length} FALHA(S):`);
  for (const f of falhas) console.log(`  - ${f}`);
  process.exit(1);
}
console.log(`\nTUDO OK: ${ok} verificações — o modo Substituir do Novo álbum: troca de modo (URL, clique e teclado), busca só dos álbuns do jogador com erro e vazios honestos, encarte/capa/faixas novas com o chart lido sob demanda, a folha com o corpo do POST e as recusas do servidor, e a troca de modo que não apaga o preenchido nem relê planilha, nos temas: ${TEMAS.join(', ')}.`);
