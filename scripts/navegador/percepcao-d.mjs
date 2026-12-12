// Percepção de velocidade (fase D, Task 12): com o servidor LENTO, nenhuma tela do
// caminho de jogador pode ficar branca esperando a resposta — tem de pintar esqueleto
// (ou o conteúdo que já tem) quase na hora, e tem de SAIR do esqueleto quando a
// resposta chega (esqueleto eterno é tela quebrada com outra roupa).
//
// Uso:
//   node scripts/navegador/percepcao-d.mjs                 → confere todas as telas
//   ROTAS=/,/charts node scripts/navegador/percepcao-d.mjs → só essas
//   ATRASO_API_MS=3000 CEDO_MS=700 LARGURAS=390            → padrões
//
// Por que um roteiro e não um teste: "tela branca" é o que a pessoa vê, e só o
// navegador pinta. O `instalarRotas` atrasa toda resposta de `/api/*`
// (`atrasoApiMs`), então a janela entre abrir e responder é medida de verdade.
import { carregarPlaywright, abrirPagina, BASE_PADRAO, DADOS_INICIO, DADOS_ALBUM, DADOS_PONTO, DADOS_TV_ABA } from './comum.mjs';
import { DADOS_SOCIAL } from './dados-social-4.mjs';
import { vereditoCedo, TENTATIVAS_BRANCO, TEXTO_MINIMO } from './percepcao-d-veredito.mjs';

const ATRASO_API_MS = Number(process.env.ATRASO_API_MS) || 3000;
// Quando a foto é tirada: a mesma janela que o `anterior-igual` usa para "cedo".
const CEDO_MS = Number(process.env.CEDO_MS) || 700;
const LARGURAS = (process.env.LARGURAS || '390').split(',').map(Number);
// Quando a 3a foto é tirada. Padrão: depois de a resposta chegar (atraso + folga).
// Baixá-lo para ANTES da resposta é como se prova que a regra 2 morde (`--prova`).
const DEPOIS_MS = Number(process.env.DEPOIS_MS) || ATRASO_API_MS + 1200;
// `--prova`: o roteiro tem de ser capaz de REPROVAR. Tira a 3a foto ANTES de a resposta
// chegar e exige que a regra 2 acuse — roteiro que aprova tudo não prova nada. A regra 1
// ("miolo branco") é provada por mutação no código da tela: trocar o esqueleto pelo
// `<main>` vazio de antes faz o roteiro reprovar (feito no commit da Task 12).
const PROVA = process.argv.includes('--prova');

// Telas do caminho de jogador. `precisaServidor: false` = tela que desenha tudo sem
// esperar `/api/*` (aí a regra é só "não ficou branca").
const TELAS = [
  { rota: '/', nome: 'inicio' },
  { rota: '/charts', nome: 'charts' },
  { rota: '/charts?tab=hot100', nome: 'charts-hot100' },
  { rota: '/empire-play', nome: 'empire-play' },
  { rota: '/empire-play/buscar?tipo=musicas', nome: 'buscar-musicas' },
  { rota: '/empire-play/buscar?tipo=albuns', nome: 'buscar-albuns' },
  { rota: '/empire-play/buscar?tipo=artistas', nome: 'buscar-artistas' },
  { rota: '/empire-play/biblioteca', nome: 'biblioteca' },
  { rota: '/empire-play/genero/pop', nome: 'genero-pop' },
  { rota: '/empire-play/forum', nome: 'forum' },
  { rota: '/empire-play/forum?tab=musicas&id=abc', nome: 'forum-topico' },
  { rota: '/awards', nome: 'awards' },
  { rota: '/acervo', nome: 'acervo' },
  { rota: '/tv', nome: 'tv' },
  { rota: '/perfil', nome: 'perfil' },
  { rota: '/notificacoes', nome: 'notificacoes' },
  { rota: '/ponto', nome: 'ponto' },
  { rota: '/meus-lancamentos', nome: 'meus-lancamentos' },
  { rota: '/social', nome: 'social' },
];
const ROTAS = process.env.ROTAS ? process.env.ROTAS.split(',').filter(Boolean) : null;
const escolhidas = ROTAS ? TELAS.filter((t) => ROTAS.includes(t.rota)) : TELAS;
if (!escolhidas.length) { console.error('nenhuma tela casou com ROTAS'); process.exit(2); }

const DADOS = { ...DADOS_INICIO, ...DADOS_ALBUM, ...DADOS_PONTO, ...DADOS_TV_ABA, ...DADOS_SOCIAL };

// O que a tela mostra AGORA: área pintada do `<main>`, esqueletos e texto de verdade.
const OLHAR = () => {
  const mains = [...document.querySelectorAll('main')];
  const alvo = mains.length ? mains : [document.body];
  let area = 0;
  let texto = '';
  for (const m of alvo) {
    for (const el of m.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (r.width > 8 && r.height > 8 && r.top < window.innerHeight && r.bottom > 0) area += 1;
    }
    texto += (m.innerText || '').trim();
  }
  const esqueletos = alvo.reduce(
    (n, m) => n + m.querySelectorAll('[data-estado="carregando"], .animate-pulse').length, 0);
  // Casca = tudo que pintou no documento INTEIRO (cabeçalho e barra de baixo ficam FORA
  // do `<main>`). Casca 0 = a navegação nem chegou ao primeiro pixel: a foto não serve
  // para julgar a tela. Casca > 0 com miolo vazio = a tela é que ficou branca.
  let casca = 0;
  for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (r.width > 8 && r.height > 8 && r.top < window.innerHeight && r.bottom > 0) casca += 1;
  }
  return { area, casca, esqueletos, texto: texto.replace(/\s+/g, ' ').slice(0, 400), textoN: texto.trim().length };
};

if (PROVA) {
  // Uma tela só, resposta a 8 s e 2a foto a 1 s: ela TEM de estar presa no esqueleto.
  const { spawnSync } = await import('node:child_process');
  // Duas telas, 3a foto ANTES de a resposta chegar (2.800 ms < 3.000 ms): a regra 2 TEM de acusar.
  const r = spawnSync(process.execPath, [new URL(import.meta.url).pathname], {
    env: { ...process.env, ROTAS: '/empire-play/biblioteca,/empire-play/forum', ATRASO_API_MS: '3000', DEPOIS_MS: '2800' },
    encoding: 'utf8',
  });
  const saida = (r.stdout || '') + (r.stderr || '');
  const acusou = (saida.match(/FALHA .*a resposta não mudou a tela/g) || []).length === 2;
  console.log(acusou
    ? 'OK    prova: a regra "a resposta não mudou a tela" acusa nas 2 telas quando o dado não chegou'
    : `FALHA prova: foto antes da resposta passou — a regra 2 não morde\n${saida}`);
  console.log(`\n${acusou ? 1 : 0}/1 OK  (prova do mecanismo)`);
  process.exit(acusou ? 0 : 1);
}

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
let falhou = 0, n = 0;
try {
  for (const largura of LARGURAS) {
    for (const t of escolhidas) {
      const marca = `${t.nome} ${largura}px`;
      // A tela é reaberta só quando NADA pintou (casca 0): aí a foto não mediu a tela,
      // mediu o contêiner. `branca` (casca na tela, miolo vazio) reprova na primeira.
      for (let tentativa = 1; tentativa <= TENTATIVAS_BRANCO; tentativa++) {
      const ultima = tentativa === TENTATIVAS_BRANCO;
      const sufixo = tentativa > 1 ? ` (${tentativa}a tentativa)` : '';
      const { page, ctx, erros } = await abrirPagina(browser, {
        largura, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta' },
        dados: DADOS, atrasoApiMs: ATRASO_API_MS,
      });
      // ESPERANDO: o pedaço da tela já chegou, a resposta de `/api/*` ainda não. É a foto
      // com que a regra 2 compara — sem ela, o pedaço chegando contaria como "a tela
      // andou" e a regra nunca morderia (medido: `biblioteca` passava presa no esqueleto).
      const ESPERANDO_MS = Math.max(CEDO_MS + 100, ATRASO_API_MS - 300);
      try {
        // Sem `waitUntil: 'load'`: esperar o carregamento inteiro esconderia justamente
        // a janela em que a tela pode estar branca.
        await page.goto(`${BASE_PADRAO}${t.rota}`, { waitUntil: 'commit' });
        await page.waitForTimeout(CEDO_MS);
        const cedo = await page.evaluate(OLHAR);
        // Regra 1: aos CEDO_MS, com o servidor ainda calado, a tela tem de mostrar
        // ESQUELETO ou texto de verdade. "Área pintada" sozinha não vale: a casca
        // (cabeçalho, barra de baixo) sempre pinta, e o miolo branco passaria.
        const veredito = vereditoCedo(cedo);
        if (veredito === 'nao-pintou' && !ultima) {
          console.log(`      ${marca}: nada pintou aos ${CEDO_MS} ms (casca 0) — a foto não mediu a tela; reabrindo (tentativa ${tentativa + 1} de ${TENTATIVAS_BRANCO})`);
          continue;
        }
        n++;
        if (veredito === 'nao-pintou') {
          falhou++;
          console.log(`FALHA ${marca}: nada pintou aos ${CEDO_MS} ms em ${TENTATIVAS_BRANCO} tentativas (casca 0: nem o cabeçalho apareceu)`);
        } else if (veredito === 'branca') {
          falhou++;
          console.log(`FALHA ${marca}: miolo branco aos ${CEDO_MS} ms (casca pintou ${cedo.casca} elemento(s), miolo sem esqueleto e com texto ${cedo.textoN} < ${TEXTO_MINIMO}; área ${cedo.area})${sufixo}`);
        } else {
          console.log(`OK    ${marca}: ${cedo.esqueletos} esqueleto(s), texto ${cedo.textoN} aos ${CEDO_MS} ms${sufixo}`);
        }
        // Regra 2: a RESPOSTA tem de mudar a tela — ou cai esqueleto, ou aparece texto novo.
        // Comparar com o estado "esperando" (pedaço já carregado) e não com a 1a foto: a
        // diferença medida tem de vir do dado, não do JavaScript que acabou de chegar.
        await page.waitForTimeout(Math.max(0, ESPERANDO_MS - CEDO_MS));
        const esperando = await page.evaluate(OLHAR);
        await page.waitForTimeout(Math.max(0, DEPOIS_MS - ESPERANDO_MS));
        const depois = await page.evaluate(OLHAR);
        n++;
        const andou = depois.textoN > esperando.textoN || depois.esqueletos < esperando.esqueletos;
        if (!andou) {
          falhou++;
          console.log(`FALHA ${marca}: a resposta não mudou a tela (esperando: ${esperando.esqueletos} esqueleto(s)/texto ${esperando.textoN} → depois: ${depois.esqueletos}/${depois.textoN})`);
        } else {
          console.log(`OK    ${marca}: a resposta mudou a tela (${esperando.esqueletos} esqueleto(s)/texto ${esperando.textoN} → ${depois.esqueletos}/${depois.textoN})`);
        }
        if (erros.length) { falhou++; console.log(`FALHA ${marca}: erro no console  ${JSON.stringify(erros.slice(0, 4))}`); }
        else { n++; }
      } finally { await ctx.close(); }
      break; // chegou ao fim com uma foto que vale: não reabre
      }
    }
  }
} finally { await browser.close(); }
console.log(`\n${n - falhou}/${n} OK  (servidor a ${ATRASO_API_MS} ms, foto aos ${CEDO_MS} ms)`);
process.exit(falhou ? 1 : 0);
