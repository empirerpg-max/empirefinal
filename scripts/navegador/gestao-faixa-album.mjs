// Fase 8, entrega 4a: a tela "Lançar faixa de álbum" do Beta.
//
// Prova o desvio por versão, que nenhuma catraca de código vê:
//   1. no Beta, /empire-play/gestao?acao=faixa-album abre a tela NOVA (e não o modal de hoje);
//   2. na versão anterior, a mesma URL abre o modal de HOJE (a nova nem existe lá);
//   3. no Beta, o resto continua como antes: ?tab=musica&acao=faixa-album é a Gestão de hoje na
//      aba de música (e não `TelaNovaMusica`), que apaga o ?acao= para recarregar não reabrir o
//      modal; ?acao=editar e ?acao=performance são a Gestão (que segue apagando o
//      ?acao=), e sem ?acao= é o painel;
//   4. a decisão NÃO troca de tela: a URL continua com ?acao=faixa-album e a marca continua lá
//      1,5 s depois (aprendizado 58: decisão lida de uma URL que o próprio app apaga);
//   5. recarregar reabre a tela (D4);
//   6. enquanto o perfil não chega, a região da lista se diz carregando (`aria-busy`; na lista, e não
//      na raiz, para o leitor de tela não esconder a tela inteira): ainda não se sabe o artista,
//      então "nenhuma faixa" seria espera disfarçada de "não tem nada".
//
// E o passo 1, escolher a faixa:
//   7. uma linha por faixa pendente, com título, álbum e o selo "Pendente"; a busca acha por álbum
//      e por título;
//   8. leitura que falha (perfil ou lista) vira recado de erro com "Tentar de novo", nunca "nenhuma
//      faixa"; vazio de verdade e busca sem resultado têm cada um o seu texto;
//   9. duas faixas de mesmo título são duas linhas, e a escolha guarda a linha da planilha certa;
//      trocar de artista derruba a escolha; do passo 2, um voltar leva à lista e outro sai da tela.
//
// E o passo 2, preencher o lançamento:
//  10. escolher a faixa preenche tipo de single, tipo de música e participantes com o que ela já tem
//      (e LEAD SINGLE / SOLO quando não tem), sem carregar nada da faixa escolhida antes;
//  11. as folhas de tipo listam as 12 e as 4 opções, na ordem (lidas por `textContent`);
//  12. TRACKLIST ALBUM esconde o foco; foco já salvo é texto, não campo;
//  13. participantes só fora do SOLO, até 5, com "tirar" de 44 px;
//  14. a prévia mostra a capa que a faixa já tem e, escolhido um arquivo, a nova; o link do áudio vem
//      com o da faixa e aceita Drive/YouTube; o arquivo de áudio mostra o nome e pode ser tirado; nada
//      passa de uma faixa para outra e escolher arquivo não envia nada;
//  15. o envio (`enviarArquivos`, que o "publicar" vai chamar) mostra a barra com rótulo e número,
//      some no fim e não reenvia a capa que a faixa já tem. Ainda não há botão que publique: o
//      roteiro chama a função pelas props do React. O número que ANDA não se prova aqui (com a
//      resposta segurada o navegador não emite `upload.onprogress`): é do envioComProgresso.test.ts.
//
// E os extras, letra e botões do tópico:
//  16. o campo da letra vem com a letra da faixa (vazio se ela não tem), a edição fica, e a faixa seguinte
//      traz a dela; o `formulario` que o envio e o POST usam leva a letra editada;
//  17. faixa com Código único carrega os botões já salvos (e não deixa mexer antes de eles chegarem);
//      sem Código único começa com eles vazios, não pede nada e a tela segue funcionando; resposta
//      atrasada de uma faixa não cai na outra, e leitura que cai não prende a tela em "carregando";
//  18. a imagem de um botão sobe para `materiaisMusica`, com "<artista> <título>" no nome.
//
// Roda nos dois temas: tela do Beta nasce nos dois.
import { BASE_PADRAO, abrirPagina, carregarPlaywright, conferirServidorNoDist, DADOS_PADRAO } from './comum.mjs';

const ARTISTA = 'Artista Teste';
const DADOS = {
  ...DADOS_PADRAO,
  '/api/artistas/meus-nomes': { success: true, data: [ARTISTA] },
  // Sem artista vinculado a Gestão só diz "Vincule um artista".
  '/api/user/me': { success: true, data: { artistName: ARTISTA, associatedArtists: [ARTISTA] } },
  '/api/gestao/faixas-pendentes': { success: true, data: [] },
  '/api/gestao/musicas-em-chart': { success: true, data: [] },
  '/api/editar': { success: true, data: [] },
};

const MARCA = '[data-tela="faixa-album"]';
const LISTA = `${MARCA} [data-regiao="faixas"]`;
const ESCOLHIDA = `${MARCA} [data-bloco="faixa-selecionada"]`;
const VAZIO = 'Nenhuma faixa de álbum pendente pra esse artista.';
const SEM_RESULTADO = 'Nada encontrado com esse termo.';

const OUTRO = 'Outro Artista';
const faixa = (musicaRowIndex, titulo, album) => ({
  musicaRowIndex, titulo, album, tipoSingleAtual: '', tipoMusicaAtual: '', audioUrl: '', capaUrl: '', letra: '', participantes: [], codigoUnico: '',
});
// Duas "Track 1" em álbuns diferentes: a tela tem de andar pela linha da planilha, nunca pelo título.
const FAIXAS = {
  [ARTISTA]: [faixa(7, 'Track 1', 'Álbum Um'), faixa(12, 'Track 1', 'Álbum Dois'), faixa(15, 'Coração Aceso', 'Noites')],
  [OUTRO]: [faixa(30, 'Outra Canção', 'Disco do Outro')],
};
const URL_FAIXA = '/empire-play/gestao?acao=faixa-album';
// As listas na ordem do modal de hoje, escritas aqui de novo de propósito: o roteiro não lê o código.
const TIPOS_SINGLE = ['TRACKLIST ALBUM', 'LEAD SINGLE', 'PRÉ-ALBUM', 'AVULSO', 'PÓS-ALBUM', 'PÓS-ALBUM REMIX', 'SOUNDTRACK',
  'PROMOCIONAL', 'REMIX', 'PRÉ-ALBUM REMIX', 'LEAD SINGLE REMIX', 'INTERLUDE'];
const TIPOS_MUSICA = ['SOLO', 'PARCERIA', 'DUETO', 'CONJUNTO'];
const TRAVADO = 'Para alterar, fale com a administração.';
// Com faixas e com dois artistas vinculados (o seletor de artista só existe com mais de um).
const DADOS_LISTA = {
  ...DADOS,
  '/api/user/me': { success: true, data: { artistName: ARTISTA, associatedArtists: [ARTISTA, OUTRO] } },
  '/api/gestao/faixas-pendentes': (req) => ({ success: true, data: FAIXAS[new URL(req.url()).searchParams.get('artista')] ?? [] }),
};
// Passo 2: uma faixa com tudo preenchido, uma sem nada e uma com o foco já salvo (só ela tem Código único).
const FAIXAS_PASSO2 = [
  { ...faixa(41, 'Preenchida', 'Disco'), tipoSingleAtual: 'REMIX', tipoMusicaAtual: 'PARCERIA', participantes: ['Ed', 'Ana'] },
  faixa(42, 'Vazia', 'Disco'),
  { ...faixa(43, 'Com foco salvo', 'Disco'), codigoUnico: 'EMP042' },
];
const DADOS_PASSO2 = {
  ...DADOS,
  '/api/gestao/faixas-pendentes': { success: true, data: FAIXAS_PASSO2 },
  '/api/musica-foco/paises': { success: true, paises: ['Brasil', 'Japão'] },
  '/api/musica-foco': { success: true, foco: { pais: 'Japão', desde: '2026-12-01' }, travado: true },
  '/api/artistas/listar-todos': { success: true, data: [{ nome: 'Bia Kalli', foto: '' }, { nome: 'Dante Cruz', foto: '' }] },
};
// Arquivos: uma faixa com capa e áudio já na planilha e outra sem nada.
const ID_CAPA = 'CapaQueAFaixaJaTem_0123456789';
const AUDIO_ATUAL = 'https://drive.google.com/file/d/AudioQueAFaixaJaTem_012345678/view';
const DADOS_ARQUIVOS = {
  ...DADOS,
  '/api/gestao/faixas-pendentes': { success: true, data: [
    { ...faixa(61, 'Com arquivos', 'Disco'), capaUrl: `https://drive.google.com/file/d/${ID_CAPA}/view`, audioUrl: AUDIO_ATUAL },
    faixa(62, 'Sem arquivos', 'Disco'),
  ] },
};
const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const ARQ_CAPA = { name: 'capa nova.png', mimeType: 'image/png', buffer: PNG1 };
const ARQ_AUDIO = { name: 'minha faixa final.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('ID3 audio de teste') };
// Extras: faixas com letra e/ou Código único. A "Sem letra" não traz nem a propriedade.
const LETRA = 'Verso um\nVerso dois';
const { letra: _semLetra, ...faixaSemLetra } = faixa(73, 'Sem letra', 'Disco');
const EXTRAS_SALVOS = {
  EMP071: { shop: [{ foto: '', titulo: 'Camiseta' }], info: 'Sobre a faixa', arte: [{ tipo: 'texto', conteudo: 'Texto do encarte' }] },
  EMP074: { shop: [], info: 'Info da segunda', arte: [] },
};
const DADOS_EXTRAS = {
  ...DADOS,
  '/api/gestao/faixas-pendentes': { success: true, data: [
    { ...faixa(71, 'Com extras', 'Disco'), letra: LETRA, codigoUnico: 'EMP071' },
    { ...faixa(72, 'Outra letra', 'Disco'), letra: 'Refrão da outra' },
    faixaSemLetra,
    { ...faixa(74, 'Segunda salva', 'Disco'), codigoUnico: 'EMP074' },
  ] },
  '/api/gestao/extra': (req) => ({ ok: true, data: EXTRAS_SALVOS[new URL(req.url()).searchParams.get('codigoUnico')] }),
};
const CARREGANDO_EXTRAS = 'Carregando os botões do tópico…';
const base = BASE_PADRAO;
await conferirServidorNoDist(base);
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
const falhas = [];
let oks = 0;

async function cena({ tema, versao, url, nome, antes, dados = DADOS }, medir) {
  const { page, ctx } = await abrirPagina(browser, {
    largura: 390, altura: 844, perfil: 'jogador',
    beta: { modo: 'todos', versao }, dados,
  });
  if (tema === 'claro') {
    await ctx.addInitScript(() => {
      try { localStorage.setItem('empire_tema', 'claro'); localStorage.setItem('empire_tema_ativo', 'claro'); } catch {}
    });
  }
  const errosDeConsole = [];
  page.on('pageerror', (e) => errosDeConsole.push(String(e)));
  const pedidos = [];
  page.on('request', (r) => pedidos.push(r.url()));
  const pre = `${tema.padEnd(6)} ${versao.padEnd(8)} ${url}  ${nome}:`;
  const checar = (ok, msg) => { if (ok) { oks++; console.log(`OK   ${pre} ${msg}`); } else falhas.push(`${pre} ${msg}`); };
  try {
    await antes?.(page);
    await page.goto(base + url, { waitUntil: 'domcontentloaded' });
    await medir({ page, checar, pedidos });
  } catch (e) {
    falhas.push(`${pre} o roteiro parou — ${String(e).split('\n')[0]}`);
  }
  if (errosDeConsole.length) falhas.push(`${pre} erro de JavaScript na página — ${errosDeConsole[0]}`);
  await ctx.close();
}

const apareceu = (loc) => loc.waitFor({ timeout: 20000 }).then(() => true, () => false);
const acaoNaUrl = (page) => new URL(page.url()).searchParams.get('acao');
const modalDeHoje = (page) => page.locator('h2:text-is("Lançar Faixa de Álbum")');
const linhas = (page) => page.locator(`${LISTA} [data-faixa]`);
const textos = async (loc) => (await loc.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
const sumiu = (loc) => loc.waitFor({ state: 'detached', timeout: 10000 }).then(() => true, () => false);
/**
 * Alvo de toque: o menor lado de cada um dos elementos tem de ter 44 px. Mede o tamanho de layout
 * (`offset*`), que a escala da animação de entrada da folha não encolhe.
 */
async function alvos(loc) {
  const caixas = await loc.evaluateAll((els) => els.map((el) => Math.min(el.offsetWidth, el.offsetHeight)));
  return { ok: caixas.length > 0 && caixas.every((v) => v >= 44), caixas: JSON.stringify(caixas) };
}
const mesmaUrl = (page) => new URL(page.url()).pathname === '/empire-play/gestao' && acaoNaUrl(page) === 'faixa-album';
const botaoArtista = (page) => page.locator(`${MARCA} button[aria-label="Trocar artista"]`);
async function trocarArtista(page, nome) {
  await botaoArtista(page).click();
  await page.locator(`[data-folha="artista"] [data-opcao="${nome}"]`).click();
  await sumiu(page.locator('[data-folha="artista"]'));
}
/** Entra na tela vindo do painel, para haver para onde o "voltar" sair. */
async function abrirPeloPainel(page) {
  await page.goto(base + URL_FAIXA, { waitUntil: 'domcontentloaded' });
  await apareceu(linhas(page).first());
}
/** Espera o ?acao= sair da URL (a Gestão aplicou o atalho); só então dá para conferir o que NÃO veio. */
const esperarSemAcao = (page) =>
  page.waitForFunction(() => !new URLSearchParams(location.search).has('acao'), null, { timeout: 20000 }).then(() => true, () => false);

/** O valor mostrado numa linha "rótulo · valor" do passo 2 (vazio se a linha não existe). */
const linhaDoCampo = (page, rotulo) => page.locator(`${ESCOLHIDA} small:text-is("${rotulo}") + b`);
const valorDe = async (page, rotulo) => ((await linhaDoCampo(page, rotulo).count()) ? (await linhaDoCampo(page, rotulo).textContent()).trim() : '');
const editar = (page, nome) => page.getByRole('button', { name: `Editar ${nome}`, exact: true });
const folhaDe = (page, qual) => page.locator(`[data-folha="${qual}"]`);
async function escolherOpcao(page, nome, qual, opcao) {
  await editar(page, nome).click();
  await folhaDe(page, qual).locator(`[data-opcao="${opcao}"]`).click();
  await sumiu(folhaDe(page, qual));
}
const campoParticipante = (page, n) => page.getByLabel(`Artista participante #${n}`, { exact: true });
const camposParticipante = (page) => page.locator(`${ESCOLHIDA} input[aria-label^="Artista participante"]`);
const tirar = (page, n) => page.getByRole('button', { name: `Remover artista participante #${n}`, exact: true });
const valoresParticipantes = (page) => camposParticipante(page).evaluateAll((els) => els.map((el) => el.value));
const adicionar = (page) => page.getByRole('button', { name: 'Adicionar participante' });
async function escolher(page, titulo) {
  await linhas(page).filter({ hasText: titulo }).click();
  await apareceu(page.locator(ESCOLHIDA));
}
const previa = (page) => page.locator(`${ESCOLHIDA} img[data-previa-capa]`);
const srcDaPrevia = async (page) => ((await previa(page).count()) ? (await previa(page).getAttribute('src')) ?? '' : '');
const campoLink = (page) => page.getByLabel('Áudio: link do YouTube ou Drive', { exact: true });
const entradaCapa = (page) => page.locator(`${ESCOLHIDA} input[type="file"][accept="image/*"]`);
const entradaAudio = (page) => page.locator(`${ESCOLHIDA} input[type="file"][accept="audio/*"]`);
const rotuloDaEntrada = async (page, entrada) => page.locator(`${ESCOLHIDA} label[for="${await entrada.getAttribute('id')}"]`);
const tirarAudio = (page) => page.getByRole('button', { name: 'Tirar o arquivo de áudio', exact: true });
/**
 * Chama o `enviarArquivos` da tela pelas props do React (o "publicar" ainda não existe). Procura na
 * árvore ATUAL, a partir da raiz: a fibra presa ao nó pode ser a do render anterior, sem os arquivos.
 * Não espera o fim; o resultado fica em `window.__envio`.
 */
const chamarEnvio = (page) => page.evaluate((marca) => {
  window.__envio = undefined;
  const no = document.querySelector(marca);
  let f = no[Object.keys(no).find((k) => k.startsWith('__reactFiber$'))];
  while (f.return) f = f.return;
  const pilha = [f.stateNode.current];
  while (pilha.length) {
    const atual = pilha.pop();
    const e = atual.memoizedProps?.e;
    if (e && typeof e.enviarArquivos === 'function') {
      e.enviarArquivos().then((r) => { window.__envio = r; }, (err) => { window.__envio = { erro: String(err) }; });
      return true;
    }
    if (atual.sibling) pilha.push(atual.sibling);
    if (atual.child) pilha.push(atual.child);
  }
  return false;
}, MARCA);
const resultadoDoEnvio = (page) => page.waitForFunction(() => window.__envio, null, { timeout: 10000 })
  .then((h) => h.jsonValue(), () => null);
const campoLetra = (page) => page.getByLabel('Letra', { exact: true });
const valorDaLetra = (page) => campoLetra(page).inputValue({ timeout: 3000 }).catch(() => null);
/** O `formulario` que o hook monta para o envio e o POST, pelas props do React (ver `chamarEnvio`). */
const lerFormulario = (page) => page.evaluate((marca) => {
  const no = document.querySelector(marca);
  let f = no[Object.keys(no).find((k) => k.startsWith('__reactFiber$'))];
  while (f.return) f = f.return;
  const pilha = [f.stateNode.current];
  while (pilha.length) {
    const atual = pilha.pop();
    const form = atual.memoizedProps?.e?.formulario;
    if (form) return { linha: form.faixa?.musicaRowIndex, letra: form.letra, tipoMusica: form.tipoMusica };
    if (atual.sibling) pilha.push(atual.sibling);
    if (atual.child) pilha.push(atual.child);
  }
  return null;
}, MARCA);
const interruptor = (page, nome) => page.locator(ESCOLHIDA).getByRole('button', { name: nome, exact: true });
const interruptores = async (page) => (await interruptor(page, 'Shop').count()) + (await interruptor(page, 'Info').count()) + (await interruptor(page, 'Visual').count());
const produto = (page) => page.getByPlaceholder('Título do produto');
const campoInfo = (page) => page.getByPlaceholder(/^Descreva o material/);
const blocoTexto = (page) => page.getByPlaceholder('Texto desse bloco...');
/** O que está aberto nos botões do tópico; `[null, null, null]` é tudo desligado. */
async function botoesDoTopico(page) {
  const ler = async (loc) => ((await loc.count()) ? loc.first().inputValue() : null);
  return JSON.stringify([await ler(produto(page)), await ler(campoInfo(page)), await ler(blocoTexto(page))]);
}
const SALVOS_71 = JSON.stringify(['Camiseta', 'Sobre a faixa', 'Texto do encarte']);
const NADA = JSON.stringify([null, null, null]);
async function outraFaixa(page) {
  await page.getByRole('button', { name: 'Escolher outra faixa' }).click();
  await apareceu(linhas(page).first());
  await page.waitForTimeout(500);
}

for (const tema of ['escuro', 'claro']) {
  await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: 'a tela nova' }, async ({ page, checar, pedidos }) => {
    const marca = page.locator(MARCA);
    checar(await apareceu(marca), 'abre a tela NOVA');
    const aos0 = { marca: await marca.count(), acao: acaoNaUrl(page) };
    await page.waitForTimeout(1500);
    const aos1500 = { marca: await marca.count(), acao: acaoNaUrl(page) };
    const igual = (m) => m.marca === 1 && m.acao === 'faixa-album';
    checar(igual(aos0) && igual(aos1500),
      `a decisão não troca de tela — aos 0 ms ${JSON.stringify(aos0)}, aos 1500 ms ${JSON.stringify(aos1500)}`);
    checar((await modalDeHoje(page).count()) === 0, 'o modal de hoje não abre junto');
    checar(pedidos.some((u) => u.includes(`/api/gestao/faixas-pendentes?artista=${encodeURIComponent(ARTISTA)}`)),
      'lê as faixas pendentes do artista do perfil');
    checar((await page.evaluate(() => document.documentElement.classList.contains('tema-claro'))) === (tema === 'claro'),
      `está no tema ${tema}`);
    await page.reload({ waitUntil: 'domcontentloaded' });
    checar(await apareceu(marca) && acaoNaUrl(page) === 'faixa-album', 'recarregar reabre a tela');
  });

  await cena({ tema, versao: 'beta', url: '/empire-play/gestao', nome: 'a lista', dados: DADOS_LISTA }, async ({ page, checar }) => {
    await abrirPeloPainel(page);
    const lidas = await textos(linhas(page));
    const esperadas = FAIXAS[ARTISTA];
    checar(lidas.length === 3 && esperadas.every((f, i) => lidas[i].includes(f.titulo) && lidas[i].includes(f.album) && /pendente/i.test(lidas[i])),
      `uma linha por faixa pendente, com título, álbum e o selo "Pendente" — ${JSON.stringify(lidas)}`);
    const t = await alvos(linhas(page));
    checar(t.ok, `linhas com alvo de 44 px — ${t.caixas}`);
    const campo = page.getByLabel('Buscar faixa ou álbum');
    const tc = await alvos(campo);
    checar(tc.ok, `campo de busca com alvo de 44 px — ${tc.caixas}`);
    for (const [termo, por, achada] of [['noites', 'álbum', 'Coração Aceso'], ['coracao', 'título', 'Coração Aceso'], ['dois', 'álbum', 'Álbum Dois']]) {
      await campo.fill(termo);
      const r = await textos(linhas(page));
      checar(r.length === 1 && r[0].includes(achada), `a busca por ${por} ("${termo}") acha — ${JSON.stringify(r)}`);
    }
    await campo.fill('zzz');
    checar(await apareceu(page.getByText(SEM_RESULTADO)) && (await linhas(page).count()) === 0 && (await page.getByText(VAZIO).count()) === 0,
      'busca sem resultado diz que nada foi encontrado (e não que não há faixa)');
    await campo.fill('');

    // Duas "Track 1": escolher a segunda guarda a linha DELA (12), não a da primeira (7).
    await linhas(page).filter({ hasText: 'Álbum Dois' }).click();
    const bloco = page.locator(ESCOLHIDA);
    await apareceu(bloco);
    const linha = await bloco.getAttribute('data-faixa-linha');
    const dito = (await textos(bloco)).join(' ');
    checar(linha === '12' && dito.includes('Track 1') && dito.includes('Álbum Dois') && !dito.includes('Álbum Um'),
      `escolher a segunda "Track 1" guarda a linha dela — linha=${linha}, "${dito}"`);
    checar((await linhas(page).count()) === 0, 'no passo 2 a lista sai da tela');
    const tv = await alvos(page.getByRole('button', { name: 'Escolher outra faixa' }));
    checar(tv.ok, `"Escolher outra faixa" com alvo de 44 px — ${tv.caixas}`);

    await page.goBack();
    checar(await sumiu(bloco) && await apareceu(linhas(page).first()) && mesmaUrl(page),
      `do passo 2, um voltar volta à lista, na mesma URL — ${page.url()}`);
    await page.goBack();
    checar(await sumiu(page.locator(MARCA)), `outro voltar sai da tela — ${page.url()}`);
  });

  // O botão da tela consome a entrada do histórico: depois dele, um voltar já sai da tela.
  await cena({ tema, versao: 'beta', url: '/empire-play/gestao', nome: 'escolher outra', dados: DADOS_LISTA }, async ({ page, checar }) => {
    await abrirPeloPainel(page);
    await linhas(page).first().click();
    await apareceu(page.locator(ESCOLHIDA));
    await page.getByRole('button', { name: 'Escolher outra faixa' }).click();
    checar(await sumiu(page.locator(ESCOLHIDA)) && await apareceu(linhas(page).first()) && mesmaUrl(page), '"Escolher outra faixa" volta à lista');
    await page.waitForTimeout(500);
    await page.goBack();
    checar(await sumiu(page.locator(MARCA)), `e não deixa entrada órfã: um voltar sai da tela — ${page.url()}`);
  });

  await cena({ tema, versao: 'beta', url: '/empire-play/gestao', nome: 'trocar de artista', dados: DADOS_LISTA }, async ({ page, checar }) => {
    await abrirPeloPainel(page);
    const bloco = page.locator(ESCOLHIDA);
    await linhas(page).first().click();
    await apareceu(bloco);
    const ta = await alvos(botaoArtista(page));
    checar(ta.ok, `o botão do artista tem alvo de 44 px — ${ta.caixas}`);

    await botaoArtista(page).click();
    const folha = page.locator('[data-folha="artista"]');
    await apareceu(folha);
    const to = await alvos(folha.locator('[data-opcao]'));
    checar(to.ok, `opções da folha com alvo de 44 px — ${to.caixas}`);
    await page.goBack();
    checar(await sumiu(folha) && (await bloco.count()) === 1, 'com a folha aberta, um voltar fecha só a folha');

    await trocarArtista(page, ARTISTA);
    await page.waitForTimeout(500);
    checar((await bloco.count()) === 1, 'escolher o mesmo artista não derruba a faixa');

    await trocarArtista(page, OUTRO);
    checar(await sumiu(bloco), 'trocar de artista derruba a faixa escolhida');
    await apareceu(linhas(page).first());
    const doOutro = await textos(linhas(page));
    checar(doOutro.length === 1 && doOutro[0].includes('Outra Canção'), `e mostra as faixas do outro — ${JSON.stringify(doOutro)}`);
    await trocarArtista(page, ARTISTA);
    await apareceu(linhas(page).first());
    await page.waitForTimeout(500);
    checar((await bloco.count()) === 0 && (await linhas(page).count()) === 3, 'voltar ao artista anterior não ressuscita a escolha');
    checar(mesmaUrl(page), 'a URL continua a mesma');
    await page.goBack();
    checar(await sumiu(page.locator(MARCA)), `nenhuma entrada órfã: um voltar sai da tela — ${page.url()}`);
  });

  // Dois títulos longos com o mesmo começo: cortados com "…", as linhas ficariam iguais.
  const LONGA = 'Uma canção de título comprido demais para caber numa linha só do celular';
  const ALBUM_LONGO = 'Um álbum de nome também comprido demais para caber numa linha do celular';
  await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: 'título longo', dados: { ...DADOS,
    '/api/gestao/faixas-pendentes': { success: true, data: [faixa(51, `${LONGA} (parte um)`, ALBUM_LONGO), faixa(52, `${LONGA} (parte dois)`, ALBUM_LONGO)] } } }, async ({ page, checar }) => {
    await apareceu(linhas(page).first());
    const cortes = await linhas(page).locator('span > span').evaluateAll((els) => els.map((el) => el.scrollWidth - el.clientWidth));
    checar(cortes.length === 4 && cortes.every((v) => v <= 0), `título e álbum aparecem por inteiro, sem "…" — sobra em px ${JSON.stringify(cortes)}`);
  });

  await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: 'o que a faixa já tem', dados: DADOS_PASSO2 }, async ({ page, checar, pedidos }) => {
    await apareceu(linhas(page).first());
    await escolher(page, 'Preenchida');
    const lidos = [await valorDe(page, 'Tipo de single'), await valorDe(page, 'Tipo de música')];
    checar(lidos[0] === 'REMIX' && lidos[1] === 'PARCERIA', `traz os tipos da faixa — ${JSON.stringify(lidos)}`);
    const ps = await valoresParticipantes(page);
    checar(JSON.stringify(ps) === '["Ed","Ana"]', `e os participantes dela — ${JSON.stringify(ps)}`);
    await outraFaixa(page);
    await escolher(page, 'Vazia');
    const vazios = [await valorDe(page, 'Tipo de single'), await valorDe(page, 'Tipo de música')];
    checar(vazios[0] === 'LEAD SINGLE' && vazios[1] === 'SOLO', `faixa sem tipo: LEAD SINGLE e SOLO, sem herdar da anterior — ${JSON.stringify(vazios)}`);
    checar((await camposParticipante(page).count()) === 0, 'no SOLO não há campo de participante');
    await escolherOpcao(page, 'tipo de música', 'musica', 'DUETO');
    const doNovo = await valoresParticipantes(page);
    checar(JSON.stringify(doNovo) === '[""]', `e começa com um campo vazio — ${JSON.stringify(doNovo)}`);
    checar(!pedidos.some((u) => /\/api\/musica-foco\?/.test(u)), 'faixa sem Código único não pede o foco salvo');

    // O foco escolhido numa faixa não passa para a outra.
    await editar(page, 'foco do lançamento').click();
    await folhaDe(page, 'foco').locator('select').selectOption('Brasil');
    await folhaDe(page, 'foco').getByRole('button', { name: 'Pronto' }).click();
    await sumiu(folhaDe(page, 'foco'));
    checar((await valorDe(page, 'Foco do lançamento')) === 'Brasil', 'o foco escolhido aparece na linha');
    await outraFaixa(page);
    await escolher(page, 'Preenchida');
    checar((await valorDe(page, 'Foco do lançamento')) === 'escolher', `e não passa para outra faixa — "${await valorDe(page, 'Foco do lançamento')}"`);
  });

  await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: 'as folhas de tipo', dados: DADOS_PASSO2 }, async ({ page, checar }) => {
    await apareceu(linhas(page).first());
    await escolher(page, 'Vazia');
    for (const [nome, qual, rotulo, opcoes, atual] of [
      ['tipo de single', 'single', 'Tipo de single', TIPOS_SINGLE, 'LEAD SINGLE'],
      ['tipo de música', 'musica', 'Tipo de música', TIPOS_MUSICA, 'SOLO'],
    ]) {
      const botao = await alvos(editar(page, nome));
      checar(botao.ok, `"Editar ${nome}" com alvo de 44 px — ${botao.caixas}`);
      await editar(page, nome).click();
      const folha = folhaDe(page, qual);
      await apareceu(folha);
      // `textContent`, nunca `innerText`: fora da tela o innerText volta vazio.
      const lidas = await folha.locator('[data-opcao]').evaluateAll((els) => els.map((el) => el.textContent.trim()));
      checar(JSON.stringify(lidas) === JSON.stringify(opcoes), `a folha de ${nome} lista as ${opcoes.length} na ordem — ${JSON.stringify(lidas)}`);
      const marcada = await folha.locator('[aria-pressed="true"]').evaluateAll((els) => els.map((el) => el.textContent.trim()));
      checar(JSON.stringify(marcada) === JSON.stringify([atual]), `com a atual marcada — ${JSON.stringify(marcada)}`);
      const t = await alvos(folha.locator('[data-opcao]'));
      checar(t.ok, `opções com alvo de 44 px — ${t.caixas}`);
      await page.goBack();
      checar(await sumiu(folha) && (await page.locator(ESCOLHIDA).count()) === 1, 'um voltar fecha só a folha');
      await escolherOpcao(page, nome, qual, opcoes[2]);
      checar((await valorDe(page, rotulo)) === opcoes[2], `escolher grava e fecha a folha — ${await valorDe(page, rotulo)}`);
    }
    await page.waitForTimeout(500);
    await page.goBack();
    checar(await sumiu(page.locator(ESCOLHIDA)) && await apareceu(linhas(page).first()), 'depois das folhas, um voltar volta à lista');
  });

  await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: 'o foco', dados: DADOS_PASSO2 }, async ({ page, checar, pedidos }) => {
    await apareceu(linhas(page).first());
    await escolher(page, 'Vazia');
    checar((await valorDe(page, 'Foco do lançamento')) === 'escolher', 'LEAD SINGLE mostra o foco, por escolher');
    const t = await alvos(editar(page, 'foco do lançamento'));
    checar(t.ok, `"Editar foco do lançamento" com alvo de 44 px — ${t.caixas}`);
    await editar(page, 'foco do lançamento').click();
    const folha = folhaDe(page, 'foco');
    await apareceu(folha);
    const ts = await alvos(folha.locator('select, button:has-text("Pronto")'));
    checar(ts.ok, `campo e "Pronto" do foco com alvo de 44 px — ${ts.caixas}`);
    await page.goBack();
    checar(await sumiu(folha) && (await page.locator(ESCOLHIDA).count()) === 1, 'um voltar fecha só a folha do foco');

    await escolherOpcao(page, 'tipo de single', 'single', 'TRACKLIST ALBUM');
    checar((await linhaDoCampo(page, 'Foco do lançamento').count()) === 0 && (await editar(page, 'foco do lançamento').count()) === 0,
      'TRACKLIST ALBUM esconde o foco');
    await escolherOpcao(page, 'tipo de single', 'single', 'INTERLUDE');
    checar((await linhaDoCampo(page, 'Foco do lançamento').count()) === 1, 'outro tipo mostra de novo');

    await outraFaixa(page);
    await escolher(page, 'Com foco salvo');
    checar(await apareceu(page.getByText(TRAVADO)) && (await valorDe(page, 'Foco do lançamento')).includes('Japão'),
      `foco salvo aparece como texto — "${await valorDe(page, 'Foco do lançamento')}"`);
    checar((await editar(page, 'foco do lançamento').count()) === 0 && (await page.locator(`${ESCOLHIDA} select`).count()) === 0,
      'sem campo e sem botão de editar');
    checar(pedidos.some((u) => u.includes('/api/musica-foco?codigo=EMP042')), 'lê o foco pelo Código único da faixa');
    await escolherOpcao(page, 'tipo de single', 'single', 'TRACKLIST ALBUM');
    checar((await page.getByText(TRAVADO).count()) === 0, 'no TRACKLIST ALBUM o foco salvo também some');
  });

  // Leitura do foco lenta: segura a resposta e solta quando a tela já andou.
  for (const caso of ['folha aberta', 'faixa trocada']) {
    let soltar;
    const preso = new Promise((ok) => { soltar = ok; });
    const antes = (page) => page.route('**/api/musica-foco?*', async (rota) => { await preso; await rota.fallback(); });
    await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: `foco atrasado, ${caso}`, antes, dados: DADOS_PASSO2 }, async ({ page, checar }) => {
      await apareceu(linhas(page).first());
      await escolher(page, 'Com foco salvo');
      const resposta = page.waitForResponse((r) => r.url().includes('/api/musica-foco?')).catch(() => null);
      if (caso === 'folha aberta') {
        await editar(page, 'foco do lançamento').click();
        await apareceu(folhaDe(page, 'foco'));
        soltar();
        await resposta;
        checar(await sumiu(folhaDe(page, 'foco')) && await apareceu(page.getByText(TRAVADO)) && (await page.locator(ESCOLHIDA).count()) === 1,
          'chegado o foco salvo, a folha de escolher fecha e fica o texto');
        await page.waitForTimeout(500);
        await page.goBack();
        checar(await sumiu(page.locator(ESCOLHIDA)) && await apareceu(linhas(page).first()) && mesmaUrl(page), 'sem entrada órfã: um voltar volta à lista');
      } else {
        await outraFaixa(page);
        await escolher(page, 'Vazia');
        soltar();
        // Sem a resposta, o "não trava" de baixo passaria sem provar nada.
        checar((await resposta) !== null, 'a leitura atrasada do foco chegou a responder');
        await page.waitForTimeout(800);
        checar((await page.getByText(TRAVADO).count()) === 0 && (await valorDe(page, 'Foco do lançamento')) === 'escolher',
          'o foco da faixa anterior não trava a de agora');
      }
    });
  }

  await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: 'participantes', dados: DADOS_PASSO2 }, async ({ page, checar }) => {
    await apareceu(linhas(page).first());
    await escolher(page, 'Vazia');
    checar((await camposParticipante(page).count()) === 0 && (await adicionar(page).count()) === 0, 'no SOLO não há participantes');
    await escolherOpcao(page, 'tipo de música', 'musica', 'CONJUNTO');
    checar((await camposParticipante(page).count()) === 1 && (await tirar(page, 2).count()) === 0, 'um campo só, sem "tirar"');
    const tc = await alvos(camposParticipante(page));
    checar(tc.ok, `campo com alvo de 44 px — ${tc.caixas}`);
    for (let n = 2; n <= 6; n++) {
      await campoParticipante(page, n).fill(`Feat ${n}`);
      // A lista de sugestões cobre o botão: fecha antes de clicar (clique de verdade).
      await campoParticipante(page, n).press('Escape');
      if (n < 6) await adicionar(page).click({ timeout: 5000 });
      if (n === 2) {
        const ta = await alvos(adicionar(page));
        checar(ta.ok, `"Adicionar participante" com alvo de 44 px — ${ta.caixas}`);
      }
    }
    checar((await camposParticipante(page).count()) === 5 && (await adicionar(page).count()) === 0, `vai até 5 e o botão some — ${await camposParticipante(page).count()}`);
    const tt = await alvos(page.locator(`${ESCOLHIDA} button[aria-label^="Remover artista"]`));
    checar(tt.ok, `"tirar" com alvo de 44 px — ${tt.caixas}`);
    await tirar(page, 3).click();
    const sobrou = await valoresParticipantes(page);
    checar(JSON.stringify(sobrou) === '["Feat 2","Feat 4","Feat 5","Feat 6"]', `"tirar" tira o campo certo — ${JSON.stringify(sobrou)}`);
    checar((await adicionar(page).count()) === 1, 'com 4, o botão volta');
    await escolherOpcao(page, 'tipo de música', 'musica', 'SOLO');
    checar((await camposParticipante(page).count()) === 0 && (await adicionar(page).count()) === 0, 'voltar para SOLO esconde');
    await escolherOpcao(page, 'tipo de música', 'musica', 'PARCERIA');
    checar(JSON.stringify(await valoresParticipantes(page)) === JSON.stringify(sobrou), 'e o que estava digitado continua lá ao sair do SOLO');
    await campoParticipante(page, 2).fill('Bia');
    const sugestao = page.locator(`${ESCOLHIDA} button:has-text("Bia Kalli")`);
    checar(await apareceu(sugestao), 'o campo sugere artistas');
    await sugestao.click();
    checar((await campoParticipante(page, 2).inputValue()) === 'Bia Kalli', 'e a sugestão preenche o campo');
  });

  await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: 'capa e áudio', dados: DADOS_ARQUIVOS }, async ({ page, checar, pedidos }) => {
    await apareceu(linhas(page).first());
    await escolher(page, 'Com arquivos');
    const atual = await srcDaPrevia(page);
    // O endereço cru do Drive também tem o ID, mas não serve como imagem: exige o do `driveImg`.
    checar(atual.includes(`lh3.googleusercontent.com/d/${ID_CAPA}`), `a prévia mostra a capa que a faixa já tem, como imagem — "${atual}"`);
    checar((await campoLink(page).inputValue().catch(() => null)) === AUDIO_ATUAL, 'o campo de link vem com o áudio da faixa');
    const botaoCapa = await rotuloDaEntrada(page, entradaCapa(page));
    const botaoAudio = await rotuloDaEntrada(page, entradaAudio(page));
    for (const [nome, loc] of [['botão da capa', botaoCapa], ['campo de link', campoLink(page)], ['botão do arquivo de áudio', botaoAudio]]) {
      const t = await alvos(loc);
      checar(t.ok, `${nome} com alvo de 44 px — ${t.caixas}`);
    }
    checar((await botaoCapa.textContent()).trim() === 'Trocar a capa', 'com capa, o botão diz "Trocar a capa"');
    for (const link of ['https://youtu.be/abc123', 'https://drive.google.com/file/d/outroArquivo/view']) {
      await campoLink(page).fill(link);
      checar((await campoLink(page).inputValue()) === link, `o campo de link aceita ${new URL(link).host}`);
    }

    await entradaCapa(page).setInputFiles(ARQ_CAPA);
    const carregou = () => previa(page).evaluate((i) => i.decode().then(() => i.naturalWidth, () => 0));
    // Sem zerar o campo, o navegador não avisa quando se escolhe o mesmo arquivo de novo.
    const valorDaEntrada = (entrada) => entrada.evaluate((i) => i.value);
    checar((await valorDaEntrada(entradaCapa(page))) === '', `o campo da capa zera depois da escolha — "${await valorDaEntrada(entradaCapa(page))}"`);
    const nova = await srcDaPrevia(page);
    checar(nova.startsWith('blob:') && (await carregou()) === 1, `escolhido um arquivo, a prévia mostra o novo, carregado — "${nova}"`);
    await entradaCapa(page).setInputFiles({ ...ARQ_CAPA, name: 'outra.png' });
    const outra = await srcDaPrevia(page);
    checar(outra.startsWith('blob:') && outra !== nova && (await carregou()) === 1, 'trocar de novo mostra o último escolhido');

    checar((await tirarAudio(page).count()) === 0, 'sem arquivo de áudio não há o que tirar');
    await entradaAudio(page).setInputFiles(ARQ_AUDIO);
    checar(await apareceu(page.getByText(`Selecionado: ${ARQ_AUDIO.name}`)), 'escolher o arquivo de áudio mostra o nome');
    checar((await valorDaEntrada(entradaAudio(page))) === '', `o campo do áudio zera depois da escolha — "${await valorDaEntrada(entradaAudio(page))}"`);
    const tt = await alvos(tirarAudio(page));
    checar(tt.ok, `"tirar o áudio" com alvo de 44 px — ${tt.caixas}`);
    await tirarAudio(page).click();
    checar((await page.getByText(ARQ_AUDIO.name).count()) === 0, 'tirar o arquivo some com o nome');
    await entradaAudio(page).setInputFiles(ARQ_AUDIO);
    // Volta a escolher um, para conferir abaixo que ele não passa para a outra faixa.
    await apareceu(page.getByText(`Selecionado: ${ARQ_AUDIO.name}`));

    await outraFaixa(page);
    await escolher(page, 'Sem arquivos');
    checar((await previa(page).count()) === 0, 'faixa sem capa: sem prévia, nem a escolhida na outra');
    checar((await (await rotuloDaEntrada(page, entradaCapa(page))).textContent()).trim() === 'Selecionar a capa', 'e o botão diz "Selecionar a capa"');
    checar((await campoLink(page).inputValue()) === '', 'link vazio, sem herdar o da anterior');
    checar((await page.getByText(ARQ_AUDIO.name).count()) === 0, 'e sem o arquivo de áudio da anterior');
    await outraFaixa(page);
    await escolher(page, 'Com arquivos');
    checar((await srcDaPrevia(page)).includes(ID_CAPA) && (await campoLink(page).inputValue()) === AUDIO_ATUAL
      && (await page.getByText(ARQ_AUDIO.name).count()) === 0, 'de volta à primeira: a capa e o link dela, sem a escolha descartada');
    checar(!pedidos.some((u) => u.includes('/api/gestao/upload')), 'escolher arquivo não envia nada');
  });

  // Envio: cada upload fica preso até o roteiro soltar; `controle.n` conta os que chegaram.
  {
    const controle = { n: 0, soltar: [] };
    const antes = (page) => page.route('**/api/gestao/upload', async (rota) => {
      const n = ++controle.n;
      await new Promise((ok) => controle.soltar.push(ok));
      await rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { fileUrl: `https://drive/enviado-${n}` } }) });
    });
    await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: 'o envio', antes, dados: DADOS_ARQUIVOS }, async ({ page, checar }) => {
      const barra = page.locator(`${ESCOLHIDA} [data-envio]`);
      const lida = async () => (await barra.innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
      const chegou = async (n) => { for (let i = 0; i < 100 && controle.n < n; i++) await page.waitForTimeout(50); return controle.n === n; };
      await apareceu(linhas(page).first());
      await escolher(page, 'Com arquivos');
      checar((await barra.count()) === 0, 'antes do envio não há barra');

      checar(await chamarEnvio(page), 'a tela tem o enviarArquivos');
      const semNada = await resultadoDoEnvio(page);
      checar(JSON.stringify(semNada) === '{}' && controle.n === 0,
        `sem arquivo novo nada é enviado: a capa que a faixa já tem não vai de novo — ${JSON.stringify(semNada)}, ${controle.n} envio(s)`);

      await entradaCapa(page).setInputFiles(ARQ_CAPA);
      await entradaAudio(page).setInputFiles(ARQ_AUDIO);
      await chamarEnvio(page);
      checar(await chegou(1) && await apareceu(barra) && (await lida()) === 'Enviando a capa 0%', `a barra aparece com rótulo e número — "${await lida()}"`);
      controle.soltar.shift()?.();
      await chegou(2);
      await page.waitForTimeout(300);
      checar((await lida()) === 'Enviando o áudio 50%', `no segundo arquivo, o rótulo dele — "${await lida()}"`);
      controle.soltar.shift()?.();
      const r = await resultadoDoEnvio(page);
      checar(r?.capaUrl === 'https://drive/enviado-1' && r?.audioUrl === 'https://drive/enviado-2', `volta o link dos dois — ${JSON.stringify(r)}`);
      checar(await sumiu(barra), 'a barra some no fim');
    });
  }

  await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: 'a letra', dados: DADOS_EXTRAS }, async ({ page, checar }) => {
    await apareceu(linhas(page).first());
    await escolher(page, 'Com extras');
    checar((await valorDaLetra(page)) === LETRA, `o campo vem com a letra que a faixa já tem — ${JSON.stringify(await valorDaLetra(page))}`);
    const atributos = await campoLetra(page).evaluate((el) => [el.tagName, el.getAttribute('rows'), el.getAttribute('placeholder')], null, { timeout: 3000 }).catch(() => null);
    checar(JSON.stringify(atributos) === JSON.stringify(['TEXTAREA', '6', 'Cole ou digite a letra completa...']),
      `área de 6 linhas, com o texto de ajuda de hoje — ${JSON.stringify(atributos)}`);
    const t = await alvos(campoLetra(page));
    checar(t.ok, `campo da letra com alvo de 44 px — ${t.caixas}`);
    await campoLetra(page).fill('Letra editada', { timeout: 3000 }).catch(() => {});
    await escolherOpcao(page, 'tipo de música', 'musica', 'DUETO');
    checar((await valorDaLetra(page)) === 'Letra editada', `a edição fica depois de mexer em outro campo — ${JSON.stringify(await valorDaLetra(page))}`);
    const form = await lerFormulario(page);
    checar(form?.letra === 'Letra editada' && form.tipoMusica === 'DUETO' && form.linha === 71,
      `o formulário do envio e do POST leva o que está na tela — ${JSON.stringify(form)}`);
    for (const [titulo, esperada] of [['Outra letra', 'Refrão da outra'], ['Sem letra', ''], ['Com extras', LETRA]]) {
      await outraFaixa(page);
      await escolher(page, titulo);
      const lida = await valorDaLetra(page);
      const noForm = (await lerFormulario(page))?.letra;
      checar(lida === esperada && noForm === esperada, `"${titulo}" traz a letra dela — campo ${JSON.stringify(lida)}, formulário ${JSON.stringify(noForm)}`);
    }
  });

  await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: 'sem Código único', dados: DADOS_EXTRAS }, async ({ page, checar, pedidos }) => {
    await apareceu(linhas(page).first());
    await escolher(page, 'Outra letra');
    checar(await apareceu(interruptor(page, 'Shop')) && (await interruptores(page)) === 3 && (await botoesDoTopico(page)) === NADA,
      `os três botões do tópico, desligados e vazios — ${await interruptores(page)}, ${await botoesDoTopico(page)}`);
    checar(!pedidos.some((u) => u.includes('/api/gestao/extra')), 'sem Código único não pede material nenhum');
    for (const nome of ['Shop', 'Info', 'Visual']) {
      const t = await alvos(interruptor(page, nome));
      checar(t.ok, `botão ${nome} com alvo de 44 px — ${t.caixas}`);
    }
    await interruptor(page, 'Info').click();
    await campoInfo(page).fill('Escrito agora');
    await escolherOpcao(page, 'tipo de música', 'musica', 'DUETO');
    checar((await campoInfo(page).inputValue()) === 'Escrito agora', 'e segue funcionando: o que se escreve fica');
    await outraFaixa(page);
    await escolher(page, 'Sem letra');
    checar((await interruptores(page)) === 3 && (await botoesDoTopico(page)) === NADA, `e não passa para outra faixa — ${await botoesDoTopico(page)}`);
  });

  await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: 'com Código único', dados: DADOS_EXTRAS }, async ({ page, checar, pedidos }) => {
    await apareceu(linhas(page).first());
    await escolher(page, 'Com extras');
    await apareceu(produto(page));
    checar((await botoesDoTopico(page)) === SALVOS_71, `carrega os botões já salvos — ${await botoesDoTopico(page)}`);
    checar(pedidos.some((u) => u.includes('/api/gestao/extra?codigoUnico=EMP071&tipo=musica')), 'pelo Código único da faixa, como música');
    await campoInfo(page).fill('Info editada', { timeout: 3000 }).catch(() => {});
    await escolherOpcao(page, 'tipo de música', 'musica', 'DUETO');
    checar((await campoInfo(page).inputValue({ timeout: 3000 }).catch(() => null)) === 'Info editada', 'e a edição fica');

    // A imagem do produto sobe com a pasta e o nome que o modal de hoje usa.
    const subida = page.waitForRequest((r) => r.url().includes('/api/gestao/upload'), { timeout: 8000 }).then((r) => r.postData() ?? '', () => '');
    await page.locator(`${ESCOLHIDA} input[type="file"][accept="image/*"]`).last().setInputFiles(ARQ_CAPA);
    const corpo = await subida;
    checar(/name="folderType"\s+materiaisMusica\b/.test(corpo), 'a imagem do botão vai para a pasta materiaisMusica');
    checar(corpo.includes('SHOP_Artista_Teste_Com_extras_'), `com artista e título no nome — ${corpo.match(/SHOP_[^\r\n]*/)?.[0]}`);

    await outraFaixa(page);
    await escolher(page, 'Outra letra');
    checar(await apareceu(interruptor(page, 'Shop')) && (await botoesDoTopico(page)) === NADA, `a faixa seguinte, sem Código único, não herda — ${await botoesDoTopico(page)}`);
    await outraFaixa(page);
    await escolher(page, 'Com extras');
    await apareceu(produto(page));
    checar((await botoesDoTopico(page)) === SALVOS_71, `de volta, os salvos de novo, sem a edição descartada — ${await botoesDoTopico(page)}`);
  });

  // Material lento: a resposta da EMP071 fica presa até o roteiro soltar.
  for (const caso of ['na mesma faixa', 'faixa trocada']) {
    let soltar;
    const preso = new Promise((ok) => { soltar = ok; });
    const antes = (page) => page.route('**/api/gestao/extra?codigoUnico=EMP071*', async (rota) => { await preso; await rota.fallback(); });
    await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: `material atrasado, ${caso}`, antes, dados: DADOS_EXTRAS }, async ({ page, checar }) => {
      await apareceu(linhas(page).first());
      await escolher(page, 'Com extras');
      const resposta = page.waitForResponse((r) => r.url().includes('codigoUnico=EMP071'), { timeout: 10000 }).catch(() => null);
      if (caso === 'na mesma faixa') {
        checar(await apareceu(page.getByText(CARREGANDO_EXTRAS)) && (await interruptores(page)) === 0,
          `enquanto não chega, diz que está carregando e não deixa mexer (o que se escrevesse seria atropelado) — ${await interruptores(page)} botões`);
        soltar();
        await apareceu(produto(page));
        checar((await botoesDoTopico(page)) === SALVOS_71 && (await page.getByText(CARREGANDO_EXTRAS).count()) === 0, 'chegou: mostra os salvos');
      } else {
        await outraFaixa(page);
        await escolher(page, 'Segunda salva');
        await apareceu(campoInfo(page));
        soltar();
        // Sem a resposta, o "não troca" de baixo passaria sem provar nada.
        checar((await resposta) !== null, 'a leitura atrasada do material chegou a responder');
        await page.waitForTimeout(800);
        const lidos = await botoesDoTopico(page);
        checar(lidos === JSON.stringify([null, 'Info da segunda', null]), `o material da faixa anterior não cai na de agora — ${lidos}`);
      }
    });
  }

  // Imagem de um botão que termina de subir depois de a pessoa já estar em outra faixa.
  {
    let soltar;
    const preso = new Promise((ok) => { soltar = ok; });
    const antes = (page) => page.route('**/api/gestao/upload', async (rota) => {
      await preso;
      await rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { fileUrl: 'https://drive/foto-atrasada' } }) });
    });
    await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: 'imagem atrasada', antes, dados: DADOS_EXTRAS }, async ({ page, checar }) => {
      await apareceu(linhas(page).first());
      await escolher(page, 'Com extras');
      await apareceu(produto(page));
      const chegou = page.waitForRequest((r) => r.url().includes('/api/gestao/upload'), { timeout: 8000 }).then(() => true, () => false);
      await page.locator(`${ESCOLHIDA} input[type="file"][accept="image/*"]`).last().setInputFiles(ARQ_CAPA);
      checar(await chegou, 'o envio da imagem começou');
      await outraFaixa(page);
      await escolher(page, 'Segunda salva');
      await apareceu(campoInfo(page));
      const resposta = page.waitForResponse((r) => r.url().includes('/api/gestao/upload'), { timeout: 8000 }).catch(() => null);
      soltar();
      checar((await resposta) !== null, 'a imagem atrasada chegou a responder');
      await page.waitForTimeout(800);
      const lidos = await botoesDoTopico(page);
      checar(lidos === JSON.stringify([null, 'Info da segunda', null]) && (await page.getByText(CARREGANDO_EXTRAS).count()) === 0,
        `e não mexe no material da faixa de agora — ${lidos}`);
    });
  }

  await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: 'material que cai', dados: DADOS_EXTRAS,
    antes: (page) => page.route('**/api/gestao/extra?*', (rota) => rota.abort()) }, async ({ page, checar }) => {
    await apareceu(linhas(page).first());
    await escolher(page, 'Com extras');
    checar(await apareceu(interruptor(page, 'Shop')) && (await page.getByText(CARREGANDO_EXTRAS).count()) === 0 && (await botoesDoTopico(page)) === NADA,
      'leitura que cai não prende a tela em "carregando": os botões abrem vazios, como hoje');
  });

  await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: 'vazio de verdade' }, async ({ page, checar }) => {
    checar(await apareceu(page.getByText(VAZIO)), 'sem faixa pendente, diz que não há nenhuma pra esse artista');
    checar((await page.getByRole('alert').count()) === 0 && (await page.getByText(SEM_RESULTADO).count()) === 0, 'sem recado de erro');
    checar((await botaoArtista(page).count()) === 0, 'com um artista só, não há o que trocar');
  });

  // Falha ligada e desligada DE FORA (nunca "só na primeira chamada": a segunda leitura esconderia o defeito).
  for (const [rotaApi, oQue, resposta] of [
    ['**/api/gestao/faixas-pendentes*', 'lista com 500', { status: 500, body: { success: false, error: 'x' } }],
    ['**/api/gestao/faixas-pendentes*', 'lista com success:false', { status: 200, body: { success: false, error: 'x' } }],
    ['**/api/user/me*', 'perfil com 500', { status: 500, body: { success: false, error: 'x' } }],
    ['**/api/user/me*', 'perfil com success:false', { status: 200, body: { success: false, error: 'x' } }],
  ]) {
    const controle = { falhar: true };
    const antes = (page) => page.route(rotaApi, (rota) => (controle.falhar
      ? rota.fulfill({ status: resposta.status, contentType: 'application/json', body: JSON.stringify(resposta.body) })
      : rota.fallback()));
    await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: oQue, antes, dados: DADOS_LISTA }, async ({ page, checar }) => {
      const erro = page.locator(`${LISTA} [role="alert"]`);
      const deNovo = page.locator(`${LISTA}`).getByRole('button', { name: 'Tentar de novo' });
      await page.locator(MARCA).waitFor({ timeout: 20000 });
      const temErro = await apareceu(erro);
      checar(temErro && (await deNovo.count()) === 1, 'vira recado de erro com "Tentar de novo"');
      checar((await page.getByText(VAZIO).count()) === 0 && (await page.getByText(SEM_RESULTADO).count()) === 0, 'e nunca "nenhuma faixa"');
      const t = await alvos(deNovo);
      checar(t.ok, `"Tentar de novo" com alvo de 44 px — ${t.caixas}`);
      await deNovo.click();
      await page.waitForTimeout(800);
      checar((await erro.count()) === 1 && (await page.getByText(VAZIO).count()) === 0, 'tentando de novo com a falha ligada, continua o erro');
      controle.falhar = false;
      await deNovo.click();
      checar(await apareceu(linhas(page).first()) && (await linhas(page).count()) === 3 && (await erro.count()) === 0,
        'desligada a falha, "Tentar de novo" traz a lista');
    });
  }

  // Perfil lento: segura a resposta de /api/user/me e mede a tela no intervalo.
  let soltarPerfil;
  const perfilPreso = new Promise((ok) => { soltarPerfil = ok; });
  const antes = (page) => page.route('**/api/user/me*', async (rota) => { await perfilPreso; await rota.fallback(); });
  await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: 'perfil lento', antes }, async ({ page, checar, pedidos }) => {
    const lista = page.locator(LISTA);
    await apareceu(lista);
    await page.waitForTimeout(1000);
    const durante = await lista.getAttribute('aria-busy').catch(() => null);
    checar(pedidos.some((u) => u.includes('/api/user/me')) && durante === 'true',
      `com o perfil ainda a caminho a lista se diz carregando (aria-busy=${durante})`);
    checar((await page.getByText(VAZIO).count()) === 0 && (await page.locator(MARCA).getAttribute('aria-busy')) === null,
      'enquanto carrega não diz "nenhuma faixa", e a raiz da tela não se marca ocupada');
    soltarPerfil();
    checar(await apareceu(page.locator(`${LISTA}[aria-busy="false"]`)), 'chegados o perfil e as faixas, termina de carregar');
  });

  await cena({ tema, versao: 'anterior', url: URL_FAIXA, nome: 'versão anterior' }, async ({ page, checar }) => {
    checar(await apareceu(modalDeHoje(page)), 'abre o modal de hoje');
    checar((await page.locator(MARCA).count()) === 0, 'nenhuma marca nova');
  });

  await cena({ tema, versao: 'beta', url: '/empire-play/gestao?tab=musica&acao=faixa-album', nome: 'o tab vence' }, async ({ page, checar }) => {
    // "Objetivo no Chart" só existe na aba de música; o modal de hoje só existe na Gestão de hoje.
    checar(await apareceu(page.getByText('Objetivo no Chart').first()) && await apareceu(modalDeHoje(page)),
      'continua na tela de música de hoje');
    checar((await page.locator(MARCA).count()) === 0, 'nenhuma marca nova');
    // Ali quem abre é um MODAL: o ?acao= tem de sair da URL, senão recarregar o reabre.
    checar(await esperarSemAcao(page), 'o ?acao= sai da URL');
    await page.reload({ waitUntil: 'domcontentloaded' });
    const voltou = await apareceu(page.getByText('Objetivo no Chart').first());
    await page.waitForTimeout(1500);
    checar(voltou && (await modalDeHoje(page).count()) === 0, 'recarregar não reabre o modal');
  });

  // O título do modal que cada atalho abre: sem ele, uma página em branco passaria pelas ausências.
  for (const [acao, titulo] of [['editar', 'h2:text-is("Editar Lançamentos")'], ['performance', 'h3:text-is("Performance Award")']]) {
    await cena({ tema, versao: 'beta', url: `/empire-play/gestao?acao=${acao}`, nome: 'outro atalho' }, async ({ page, checar }) => {
      checar(await esperarSemAcao(page), 'a Gestão aplica o atalho e o ?acao= sai da URL, como antes');
      await page.waitForTimeout(1000);
      checar(await apareceu(page.locator(titulo)), 'abre o modal desse atalho, na Gestão de hoje');
      checar((await page.locator(MARCA).count()) === 0 && (await page.locator('[data-tela="gestao-inicio"]').count()) === 0,
        'continua na Gestão de hoje (nem a tela nova, nem o painel)');
    });
  }

  await cena({ tema, versao: 'beta', url: '/empire-play/gestao', nome: 'sem acao' }, async ({ page, checar }) => {
    checar(await apareceu(page.locator('[data-tela="gestao-inicio"]')), 'abre o painel');
    checar((await page.locator(MARCA).count()) === 0, 'nenhuma marca nova');
  });
}

await browser.close();
console.log(`\n${oks} OK, ${falhas.length} falha(s)`);
if (falhas.length) {
  for (const f of falhas) console.log(`FALHA ${f}`);
  process.exit(1);
}
