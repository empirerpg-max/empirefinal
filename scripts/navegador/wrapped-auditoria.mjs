// Confere a tela do Wrapped (Catálogo › Wrapped) nos DOIS temas: pinta nos
// dois, a aba aparece no menu, não quebra no console, e o texto do pódio não
// sai cortado do card.
//
// Uso: node scripts/navegador/wrapped-auditoria.mjs        (BASE padrão :8799)
//      BASE=http://localhost:8798 node scripts/navegador/wrapped-auditoria.mjs
import { mkdirSync } from 'node:fs';
import { carregarPlaywright, BASE_PADRAO } from './comum.mjs';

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
  await ctx.addInitScript((t) => {
    localStorage.setItem('empire_tema', t);
    localStorage.setItem('empire_tema_ativo', t);
  }, tema);
  const pg = await ctx.newPage();
  const erros = [];
  pg.on('console', (m) => {
    if (m.type() === 'error') erros.push(m.text().slice(0, 200));
  });
  pg.on('pageerror', (e) => erros.push(`pageerror: ${String(e).slice(0, 200)}`));

  await pg.goto(`${BASE}${ROTA}`, { waitUntil: 'networkidle', timeout: 60000 });
  await pg.waitForTimeout(1200);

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
