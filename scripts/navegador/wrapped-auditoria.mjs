// Confere a tela do Wrapped (Catálogo › Wrapped) nos DOIS temas: pinta nos
// dois, a aba aparece no menu, não quebra no console, e o texto do pódio não
// sai cortado do card.
//
// Uso: node scripts/navegador/wrapped-auditoria.mjs        (BASE padrão :8799)
//      BASE=http://localhost:8798 node scripts/navegador/wrapped-auditoria.mjs
//
// A rota é do app logado. Para auditar contra um worker LOCAL, passe um token de
// sessão em EMPIRE_TOKEN; sem SESSION_TOKEN_SECRET o worker cai no segredo de
// desenvolvimento declarado em backend/src/services/sessionService.ts, então dá
// para gerar um assim (só vale no local, nunca em produção):
//
//   node -e 'const{createHmac}=require("node:crypto");
//     const p=Buffer.from(JSON.stringify({usuario:"auditoria",id:"1",
//       exp:Date.now()+86400000})).toString("base64url");
//     console.log(p+"."+createHmac("sha256",
//       "empire-hub-dev-session-secret-fallback").update(p).digest("base64url"))'
//
//   EMPIRE_TOKEN=<token> node scripts/navegador/wrapped-auditoria.mjs
import { mkdirSync } from 'node:fs';
import { carregarPlaywright, BASE_PADRAO } from './comum.mjs';
import { contrasteNoPixel } from './contraste-pixel.mjs';

const BASE = process.env.BASE || BASE_PADRAO;
const SAIDA = process.env.SAIDA || 'capturas/wrapped';
const ROTA = '/empire-play/wrapped';

// Não usa `conferirServidorNoDist`: ele confere `dist/client/assets`, que é a
// estrutura de build anterior (hoje o Vite escreve em
// `dist/tanstack_start_app/assets`). Quem diz se o servidor serve o app é a
// própria página: se o React não montar, o h1 não aparece e a auditoria falha.
try {
  const r = await fetch(BASE);
  if (!r.ok) throw new Error(`respondeu ${r.status}`);
} catch (e) {
  console.error(`o servidor em ${BASE} não respondeu (${e.message}): suba o wrangler no dist`);
  process.exit(1);
}

mkdirSync(SAIDA, { recursive: true });
const { chromium } = await carregarPlaywright();
const navegador = await chromium.launch({ args: ['--no-sandbox'] });
const falhas = [];
let semSessao = false;

for (const tema of ['escuro', 'claro']) {
  const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(
    ({ t, token }) => {
      localStorage.setItem('empire_tema', t);
      localStorage.setItem('empire_tema_ativo', t);
      if (token) {
        localStorage.setItem('empire_session_token', token);
        localStorage.setItem(
          'empire_login_user',
          JSON.stringify({ id: '1', nome: 'Auditoria', usuario: 'auditoria', tipoPerfil: 'admin', fotoPerfil: '', prestigio: '0' }),
        );
        // O modo claro só vale no Beta (`temaEfetivo` em src/lib/tema.ts força
        // escuro na versão anterior), então o jogador da auditoria entra no Beta.
        localStorage.setItem(
          'empireBetaEstado:1',
          JSON.stringify({ modo: 'todos', podeVer: true, podeVoltar: true, versao: 'beta', boasVindasVistas: true }),
        );
      }
    },
    { t: tema, token: process.env.EMPIRE_TOKEN || '' },
  );
  const pg = await ctx.newPage();
  const erros = [];
  pg.on('console', (m) => {
    if (m.type() === 'error') erros.push(m.text().slice(0, 200));
  });
  pg.on('pageerror', (e) => erros.push(`pageerror: ${String(e).slice(0, 200)}`));

  await pg.goto(`${BASE}${ROTA}`, { waitUntil: 'networkidle', timeout: 60000 });
  await pg.waitForTimeout(1200);

  // Com EMPIRE_TOKEN a sessão é local e o estado do Beta vem do servidor, que num
  // D1 de desenvolvimento não tem a chave — sem o Beta, `temaEfetivo` força o
  // escuro. Aplicar as classes é o que `aplicarTemaNoDocumento` faz, e é o que
  // exercita os TOKENS da tela, que é o objeto desta auditoria.
  if (tema === 'claro' && process.env.EMPIRE_TOKEN) {
    await pg.evaluate(() => {
      for (const el of [document.documentElement, document.body]) {
        el.classList.remove('dark');
        el.classList.add('tema-claro');
      }
    });
    await pg.waitForTimeout(500);
  }

  // Contraste de texto (AA): 4,5:1, ou 3:1 em texto grande. A cor chega em
  // oklch e os cards têm fundo semitransparente, então a cor é convertida e as
  // camadas compostas — ver scripts/navegador/cor.mjs.
  // `fullPage` não basta nesta casca: quem rola é um container interno, e o
  // documento tem sempre a altura do viewport — a captura saía cortada no
  // primeiro dobra, sem nenhuma das cenas de categoria. Crescer o viewport até
  // a altura do que rola é o que faz a captura mostrar a tela inteira.
  const alturaReal = await pg.evaluate(() => {
    let maior = document.documentElement.scrollHeight;
    for (const el of document.querySelectorAll('*')) {
      if (/auto|scroll/.test(getComputedStyle(el).overflowY)) maior = Math.max(maior, el.scrollHeight);
    }
    return Math.min(maior + 40, 12000);
  });
  await pg.setViewportSize({ width: 390, height: alturaReal });
  await pg.waitForTimeout(400);

  // Contraste medido no pixel (ver contraste-pixel.mjs).
  for (const f of await contrasteNoPixel(pg)) falhas.push(`${tema}: ${f}`);

  const visto = await pg.evaluate(() => {
    const h1 = document.querySelector('h1');
    // Texto que escapa do próprio card: largura do conteúdo maior que a da caixa.
    const vazando = [...document.querySelectorAll('[class*="truncate"]')]
      .filter((e) => e.scrollWidth > e.clientWidth + 1)
      .map((e) => (e.textContent || '').slice(0, 40));
    return {
      classeHtml: document.documentElement.className,
      fundo: getComputedStyle(document.body).backgroundColor,
      titulo: (h1?.textContent || '').trim(),
      temAba: !!document.querySelector('a[href="' + location.pathname + '"]'),
      vazando,
      corpo: (document.body.innerText || '').slice(0, 200).replace(/\s+/g, ' '),
      // A rota é do app logado: sem sessão o roteador mostra o login, e aí não
      // há o que auditar (o login força o tema escuro de propósito).
      pedeLogin: /ENTRE COM SEU USUÁRIO/i.test(document.body.innerText || ''),
    };
  });

  const claro = visto.classeHtml.includes('tema-claro');
  const confere = tema === 'claro' ? claro : !claro;
  console.log(`\n=== ${tema} ===`);
  console.log(`  html.class .... ${visto.classeHtml || '(vazia)'}`);
  console.log(`  fundo ......... ${visto.fundo}`);
  console.log(`  h1 ............ ${visto.titulo || '(sem h1)'}`);
  console.log(`  aba no menu ... ${visto.temAba}`);
  console.log(`  corpo ......... ${visto.corpo}`);
  console.log(`  console ....... ${erros.length} erro(s)`);
  for (const e of erros.slice(0, 3)) console.log(`      ${e}`);

  if (visto.pedeLogin) {
    semSessao = true;
    console.log('  (tela de login: esta auditoria precisa de uma sessão no navegador)');
  } else {
    if (!confere) falhas.push(`${tema}: a página não entrou no tema (classe "${visto.classeHtml}")`);
    if (!visto.titulo.includes('Wrapped')) falhas.push(`${tema}: sem o título do Wrapped`);
    if (visto.vazando.length) falhas.push(`${tema}: texto vazando do card: ${visto.vazando.join(', ')}`);
  }
  // telegram.org é resquício: o app ainda pede o script do WebApp, que não
  // carrega fora da rede com acesso a ele. Não é erro desta tela.
  const proprios = erros.filter((e) => !/telegram\.org|ERR_TUNNEL_CONNECTION_FAILED/.test(e));
  if (proprios.length) falhas.push(`${tema}: ${proprios.length} erro(s) no console`);

  await pg.screenshot({ path: `${SAIDA}/wrapped-${tema}.png`, fullPage: true });

  // A folha da categoria abre por cima da casca (24/12: a barra do Beta cobria o
  // Voltar e o título). Vale o que o dedo acerta, não o z-index escrito.
  const porta = pg.locator('[data-porta]').first();
  if (!visto.pedeLogin && (await porta.count())) {
    await pg.setViewportSize({ width: 390, height: 844 });
    await porta.click();
    await pg.locator('[data-folha="wrapped-lado"] button:has(ol)').first().click();
    await pg.locator('[data-folha="wrapped-categoria"] h2').waitFor({ timeout: 8000 });
    await pg.waitForTimeout(400);
    const coberto = await pg.evaluate(() => {
      const folha = document.querySelector('[data-folha="wrapped-categoria"]');
      return [...folha.querySelectorAll('[aria-label="Voltar"], h2')]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          const topo = document.elementFromPoint(r.x + Math.min(r.width, 40) / 2, r.y + r.height / 2);
          return !topo || !(el.contains(topo) || topo.contains(el)) || !folha.contains(topo);
        })
        .map((el) => el.getAttribute('aria-label') || el.textContent);
    });
    if (coberto.length) falhas.push(`${tema}: a casca cobre na folha: ${coberto.join(', ')}`);
    await pg.screenshot({ path: `${SAIDA}/wrapped-folha-${tema}.png` });
  }

  // O ano de um artista: cada cena tem de caber inteira na tela, sem rolar, nos
  // tamanhos de celular mais comuns. Nada fora da caixa, nada sob o rodapé.
  for (const [width, height] of [[390, 844], [360, 640]]) {
    await pg.goto(`${BASE}${ROTA}`, { waitUntil: 'networkidle', timeout: 60000 });
    await pg.setViewportSize({ width, height });
    const retrato = pg.locator('section[aria-label="Ver como"] [data-scroll-item] button').first();
    if (visto.pedeLogin || !(await retrato.count())) break;
    await retrato.click();
    for (let n = 1; n <= 12; n++) {
      const cenaAberta = pg.locator('[data-cena]').last();
      await cenaAberta.waitFor({ timeout: 8000 });
      await pg.waitForTimeout(1500);
      const { id, fora } = await cenaAberta.evaluate((f) => {
        const R = f.getBoundingClientRect();
        const fora = [...f.querySelectorAll('h2, p, span, li')]
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.left < R.left - 1 || r.right > R.right + 1 || r.top < R.top - 1 || r.bottom > R.bottom + 1;
          })
          .map((e) => (e.textContent || '').slice(0, 24));
        return { id: f.dataset.cena, fora };
      });
      if (fora.length) falhas.push(`${tema} ${width}x${height}: na cena ${id} não cabe: ${fora.join(', ')}`);
      await pg.screenshot({ path: `${SAIDA}/wrapped-artista-${tema}-${width}-${n}.png` });
      const proxima = pg.getByLabel('Próxima cena');
      if (!(await proxima.count()) || !(await proxima.isEnabled())) break;
      await proxima.click();
    }
  }
  await ctx.close();
}

await navegador.close();
if (falhas.length) {
  console.error(`\n${falhas.length} falha(s):`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
if (semSessao) {
  console.error('\nnão dá para auditar: o navegador não tem sessão no app.');
  console.error('Abra o app, entre com um usuário, e rode de novo no mesmo perfil');
  console.error('(ou exporte o token e injete em localStorage antes do goto).');
  process.exit(2);
}
console.log(`\nOK nos dois temas. Capturas em ${SAIDA}/`);
