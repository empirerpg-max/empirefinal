// Mede, nas cenas do Beta, o que um leitor de tela não consegue nomear (fase 8, entrega 2):
//   - campo (input, menos hidden; textarea; select) sem nome acessível:
//     sem aria-label não vazio, sem aria-labelledby que resolva, sem <label for=id>, sem <label> em volta, sem title;
//   - botão (<button> ou [role=button] com onclick/tabindex) sem texto e sem nome:
//     sem aria-label, sem aria-labelledby, sem title, sem .sr-only dentro, sem <img alt> dentro.
// Elementos que não estão na tela (display:none, visibility:hidden) não contam: não existem para o leitor.
//
// É RELATÓRIO, não catraca: sem SO= sai 0 sempre (as telas antigas do Beta ainda têm dívida).
// SO=gestao- reprova (saída 1) se houver achado em cena cujo nome começa com esse prefixo.
// --prova: roda a sonda contra HTML fabricado (dois lados) e sai 1 se ela medir errado.
// Os roteiros das telas novas importam conferirNomesAcessiveis(page, { tela }).
//
// Uso: node scripts/navegador/nomes-acessiveis.mjs [--prova]   (opcional BASE=..., SO=<prefixo>)

import { fileURLToPath } from 'node:url';
import { TELAS_NOVAS, VISTAS, dadosDaCena, irPara } from './cenas-beta.mjs';
import { carregarPlaywright, abrirPagina, simularFotosLook, conferirServidorNoDist, BASE_PADRAO } from './comum.mjs';

// Roda dentro da página. `raiz` é o seletor do contêiner a medir (padrão: o documento todo).
const medir = (raiz) => {
  const base = (raiz && document.querySelector(raiz)) || document;
  const visivel = (el) => { try { return el.checkVisibility({ visibilityProperty: true }); } catch { return true; } };
  const texto = (el) => (el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '');
  const contexto = (el) => {
    const ph = el.getAttribute('placeholder');
    if (ph) return ph;
    let p = el.parentElement;
    for (let i = 0; p && i < 3; i++, p = p.parentElement) { const t = texto(p); if (t) return t.slice(0, 40); }
    return '';
  };
  const descrever = (el) => {
    const tag = el.tagName.toLowerCase();
    const tipo = tag === 'input' ? `[type=${el.getAttribute('type') || 'text'}]` : el.getAttribute('role') === 'button' && tag !== 'button' ? '[role=button]' : '';
    const c = contexto(el);
    return `${tag}${tipo}${c ? ` em "${c}"` : ''}`;
  };
  const rotuloPorId = (ids) => ids.split(/\s+/).some((id) => texto(document.getElementById(id)));
  const campoTemNome = (el) => {
    if ((el.getAttribute('aria-label') || '').trim()) return true;
    const lb = el.getAttribute('aria-labelledby');
    if (lb && rotuloPorId(lb)) return true;
    // <label for> só nomeia com texto (ou aria-label) de verdade: label vazio não nomeia nada
    if (el.id && [...document.querySelectorAll('label[for]')].some((l) => l.htmlFor === el.id && (texto(l) || (l.getAttribute('aria-label') || '').trim()))) return true;
    // Mesmo molde: o `<label>` em volta também só nomeia se tiver texto (ou aria-label) de verdade.
    const volta = el.closest('label');
    if (volta && (texto(volta) || (volta.getAttribute('aria-label') || '').trim())) return true;
    return !!(el.getAttribute('title') || '').trim();
  };
  const botaoTemNome = (el) => {
    if ((el.getAttribute('aria-label') || '').trim()) return true;
    const lb = el.getAttribute('aria-labelledby');
    if (lb && rotuloPorId(lb)) return true;
    if ((el.getAttribute('title') || '').trim()) return true;
    if ([...el.querySelectorAll('.sr-only')].some((x) => texto(x))) return true; // .sr-only só nomeia com texto de verdade
    return [...el.querySelectorAll('img[alt]')].some((i) => i.getAttribute('alt').trim());
  };
  const campos = [], botoes = [];
  for (const el of base.querySelectorAll('input,textarea,select')) {
    if (el.tagName === 'INPUT' && (el.getAttribute('type') || '').toLowerCase() === 'hidden') continue;
    if (!visivel(el)) continue;
    if (!campoTemNome(el)) campos.push(descrever(el));
  }
  for (const el of base.querySelectorAll('button,[role=button]')) {
    const age = el.tagName === 'BUTTON' || el.onclick || el.hasAttribute('onclick') || el.hasAttribute('tabindex');
    if (!age || !visivel(el)) continue;
    if ((el.textContent || '').trim()) continue;
    if (!botaoTemNome(el)) botoes.push(descrever(el));
  }
  return { campos, botoes };
};

/** @returns {Promise<{ campos: string[], botoes: string[] }>} descrições curtas dos elementos sem nome. `tela` só rotula (uso dos roteiros). */
export async function conferirNomesAcessiveis(page, { tela, raiz } = {}) {
  void tela;
  return page.evaluate(medir, raiz);
}

// ---- a prova: HTML fabricado, dois lados
async function prova(browser) {
  const page = await browser.newPage();
  let ok = true;
  const confere = (nome, cond, extra) => { console.log(`${cond ? 'OK   ' : 'FALHA'} ${nome}${cond ? '' : '  ' + JSON.stringify(extra)}`); if (!cond) ok = false; };
  await page.setContent(`<div id="bom">
    <label for="a">Título</label><input id="a">
    <input aria-label="Data do programa" type="date">
    <label>Letra <textarea></textarea></label>
    <button aria-label="Fechar"><svg width="10" height="10"></svg></button>
    <button><svg width="10" height="10"></svg><span class="sr-only">Enviar</span></button>
    </div>
    <div id="sr-vazio"><button><span class="sr-only"></span><svg width="10" height="10"></svg></button></div>
    <div id="label-vazio"><label for="lv"></label><input id="lv"></div>
    <div id="label-volta-vazio"><label><input></label></div>
    <div id="ruim"><p>Data do programa</p>
    <input type="date"><textarea></textarea>
    <button><svg width="10" height="10"></svg></button></div>`);
  const bom = await conferirNomesAcessiveis(page, { tela: 'prova-bom', raiz: '#bom' });
  confere('bloco nomeado: 0 achados', bom.campos.length === 0 && bom.botoes.length === 0, bom);
  const ruim = await conferirNomesAcessiveis(page, { tela: 'prova-ruim', raiz: '#ruim' });
  confere('bloco sem nome: 3 achados', ruim.campos.length + ruim.botoes.length === 3, ruim);
  confere('campo: input[type=date] em "Data do programa"', ruim.campos.includes('input[type=date] em "Data do programa"'), ruim.campos);
  confere('campo: textarea', ruim.campos.some((c) => c.startsWith('textarea')) && ruim.campos.length === 2, ruim.campos);
  confere('botão só-ícone', ruim.botoes.length === 1 && ruim.botoes[0].startsWith('button'), ruim.botoes);
  const vazio = await conferirNomesAcessiveis(page, { tela: 'prova-sr-vazio', raiz: '#sr-vazio' });
  confere('.sr-only vazio, sem outro nome: 1 achado', vazio.botoes.length === 1 && vazio.campos.length === 0, vazio);
  const lv = await conferirNomesAcessiveis(page, { tela: 'prova-label-vazio', raiz: '#label-vazio' });
  confere('<label for> de texto vazio não nomeia: 1 achado', lv.campos.length === 1 && lv.botoes.length === 0, lv);
  const lvv = await conferirNomesAcessiveis(page, { tela: 'prova-label-volta-vazio', raiz: '#label-volta-vazio' });
  confere('<label> em volta, de texto vazio, não nomeia: 1 achado', lvv.campos.length === 1 && lvv.botoes.length === 0, lvv);
  await page.close();
  console.log(ok ? 'PROVA OK' : 'PROVA FALHOU');
  return ok;
}

async function varrer(browser) {
  const BASE = BASE_PADRAO;
  const SO = process.env.SO || '';
  let nc = 0, nb = 0, cenas = new Set(), reprovadas = 0;
  for (const t of TELAS_NOVAS) {
    const [w, h] = VISTAS[1]; // 390: nome acessível não depende da largura; uma vista basta
    const { page, ctx } = await abrirPagina(browser, { largura: w, altura: h, perfil: 'admin', toque: true, beta: { modo: 'todos', versao: 'beta' }, dados: dadosDaCena(t), base: BASE });
    if (t.dados) await simularFotosLook(page);
    try {
      await irPara(page, BASE + '/notificacoes'); await page.waitForTimeout(1200); // grava o estado do Beta (como tv-beta-auditoria)
      await irPara(page, BASE + t.url);
      await page.waitForLoadState('networkidle').catch(() => {});
      await page.waitForTimeout(1500);
      if (t.abrirFolha) await t.abrirFolha(page);
      const r = await conferirNomesAcessiveis(page, { tela: t.nome });
      if (r.campos.length || r.botoes.length) {
        nc += r.campos.length; nb += r.botoes.length; cenas.add(t.nome);
        console.log(`${t.nome}: ${r.campos.length} campo(s), ${r.botoes.length} botão(ões) — ${[...r.campos, ...r.botoes].join(' | ')}`);
        if (SO && t.nome.startsWith(SO)) reprovadas++;
      }
    } catch (e) {
      console.log(`ERRO ${t.nome}: ${String(e).slice(0, 200)}`);
      if (SO && t.nome.startsWith(SO)) reprovadas++; // cena do prefixo que nem abriu não vale como limpa
    }
    await ctx.close();
  }
  console.log(`\n${nc} campo(s) sem nome e ${nb} botão(ões) só-ícone sem nome em ${cenas.size} cena(s) (de ${TELAS_NOVAS.length})`);
  if (SO) console.log(`SO=${SO}: ${reprovadas} cena(s) com achado`);
  return !reprovadas;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { chromium } = await carregarPlaywright();
  const browser = await chromium.launch();
  let ok;
  if (process.argv.includes('--prova')) ok = await prova(browser);
  else {
    const motivo = await conferirServidorNoDist(BASE_PADRAO);
    if (motivo) { console.log(`FALHA ${motivo}`); await browser.close(); process.exit(1); }
    ok = await varrer(browser);
  }
  await browser.close();
  process.exit(ok ? 0 : 1);
}
