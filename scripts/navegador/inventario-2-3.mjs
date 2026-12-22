// Confere o inventário "o que aparece hoje" no Beta (fase 2+3, Task 1).
//
//   node scripts/navegador/inventario-2-3.mjs
//
// Lê docs/superpowers/specs/2026-12-05-inventario-o-que-aparece-hoje.md. Para cada id:
//   - task entregue (scripts/navegador/progresso-2-3.json) >= task do id: abre CADA tela do Beta da linha e
//     confere (`#ID` = elemento com data-inv="ID" visível; "regex" = texto visível; {css} = seletor visível;
//     `clicar` antes). Falhou = reprova.
//   - `roteiro:<nome>`: o roteiro tem de ter registrado `INV <id>` no log da etapa (INV_LOGS, padrão o
//     diretório de logs do conferir-tv.sh); roda DEPOIS dos roteiros no conferir.
//   - task ainda por entregar: fica em PENDENTES (a lista sai na saída). ENTREGA=1 exige lista vazia
//     (Task 13) — e nenhum id em `DECISÃO` (sem lugar no desenho, espera o dono).
// Variáveis: BASE, ENTREGA=1, INV_FORCAR_TASK=<n> (finge que a task <n> já foi entregue; serve para ver o
// roteiro reprovar), INV_LOGS=<pasta>, SO=<id,id> (só esses ids).
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarPlaywright, abrirPagina, BASE_PADRAO } from './comum.mjs';
import { DADOS_MEDIR } from './medir-pedidos.mjs';
import { lerInventario, classificar } from './inventario-lib.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const MD = join(AQUI, '..', '..', 'docs/superpowers/specs/2026-12-05-inventario-o-que-aparece-hoje.md');
const BASE = BASE_PADRAO;
const LOGS = process.env.INV_LOGS || join(process.env.TMPDIR || '/tmp', 'conferir-tv');
const taskEntregue = process.env.INV_FORCAR_TASK ? Number(process.env.INV_FORCAR_TASK) : JSON.parse(readFileSync(join(AQUI, 'progresso-2-3.json'), 'utf8')).taskEntregue;
const SO = (process.env.SO || '').split(',').filter(Boolean);

let itens = lerInventario(readFileSync(MD, 'utf8'));
if (SO.length) itens = itens.filter((i) => SO.includes(i.id));
const falhas = [];
for (const i of itens) if (i.erros.length) falhas.push(`${i.id}: ${i.erros.join('; ')}`);
const ids = new Set(itens.map((i) => i.id));
if (ids.size !== itens.length) falhas.push('ids repetidos no inventário');

const { conferir, pendentes, decisao } = classificar(itens, taskEntregue);

/** Elemento da referência (`#ID`, "regex", {css}) na página. */
function loc(page, p) {
  if (p.tipo === 'inv') return page.locator(`[data-inv="${p.valor}"]`).first();
  if (p.tipo === 'texto') return page.getByText(new RegExp(p.valor, 'i')).first();
  return page.locator(`:is(${p.valor}):visible`).first(); // só os visíveis (a lista do Fórum no Beta fica escondida atrás do tópico)
}
async function visivel(page, p) {
  try { await loc(page, p).waitFor({ state: 'visible', timeout: 4000 }); return true; } catch { return false; }
}
async function rodarPassos(page, passos) {
  for (const p of passos.slice(0, -1)) {
    if (!(await visivel(page, p))) return `passo "${p.valor}" não apareceu`;
    await loc(page, p).click({ timeout: 4000 }).catch(() => {});
    await page.waitForTimeout(400);
  }
  const ult = passos[passos.length - 1];
  if (!(await visivel(page, ult))) return `"${ult.valor}" não apareceu`;
  if (ult.verbo === 'clicar') await loc(page, ult).click({ timeout: 4000 }).catch(() => {});
  return null;
}

const comRoteiro = conferir.filter((i) => i.roteiro);
const comTela = conferir.filter((i) => i.passos);

// 1. roteiros: `INV <id>` no log.
for (const i of comRoteiro) {
  const arq = join(LOGS, `${i.roteiro}.log`);
  const log = existsSync(arq) ? readFileSync(arq, 'utf8') : '';
  if (!new RegExp(`^INV ${i.id}$`, 'm').test(log)) falhas.push(`${i.id}: o roteiro ${i.roteiro} não registrou "INV ${i.id}" (${existsSync(arq) ? 'log sem a linha' : 'sem log em ' + arq})`);
}

// 2. telas do Beta.
if (comTela.length) {
  const { chromium } = await carregarPlaywright();
  const browser = await chromium.launch();
  const abrir = async (tela) => {
    const r = await abrirPagina(browser, { largura: 390, altura: 844, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta' }, dados: DADOS_MEDIR, base: BASE });
    // Como o medir-pedidos: uma visita rápida a uma tela leve grava o estado do Beta no aparelho; sem ele a versão
    // anterior aparece um instante (e deixa na barra o que ela escreve, ex.: ?tab=musicas no Fórum).
    await r.page.goto(BASE + '/notificacoes');
    await r.page.waitForTimeout(1200);
    await r.page.goto(BASE + tela);
    await r.page.waitForLoadState('networkidle').catch(() => {});
    await r.page.waitForTimeout(1200);
    return r;
  };
  try {
    const porTela = new Map();
    for (const i of comTela) for (const t of i.telas) { if (!porTela.has(t)) porTela.set(t, []); porTela.get(t).push(i); }
    for (const [tela, lista] of porTela) {
      const simples = lista.filter((i) => i.passos.length === 1);
      if (simples.length) {
        const { page, ctx } = await abrir(tela);
        for (const i of simples) if (!(await visivel(page, i.passos[0]))) falhas.push(`${i.id} em ${tela}: "${i.passos[0].valor}" não apareceu`);
        await ctx.close();
      }
      for (const i of lista.filter((x) => x.passos.length > 1)) {
        const { page, ctx } = await abrir(tela);
        const erro = await rodarPassos(page, i.passos);
        if (erro) falhas.push(`${i.id} em ${tela}: ${erro}`);
        await ctx.close();
      }
    }
  } finally { await browser.close(); }
}

const resumo = `inventário: ${itens.length} ids · ${conferir.length} conferidos (${comRoteiro.length} por roteiro, ${comTela.length} na tela) · ${pendentes.length} pendentes (task > ${taskEntregue}) · ${decisao.length} esperando o dono`;
console.log(resumo);
if (pendentes.length) {
  const porTask = {};
  for (const i of pendentes) (porTask[i.task] ||= []).push(i.id);
  console.log('  pendentes por task: ' + Object.entries(porTask).map(([t, l]) => `T${t}=${l.length}`).join(' '));
}
if (decisao.length) console.log('  DECISÃO do dono: ' + decisao.map((i) => i.id).join(', '));
if (process.env.ENTREGA === '1') {
  if (pendentes.length) falhas.push(`ENTREGA=1: ${pendentes.length} ids ainda pendentes`);
  if (decisao.length) falhas.push(`ENTREGA=1: ${decisao.length} ids esperando decisão do dono`);
}
for (const f of falhas) console.log('FALHA ' + f);
process.exit(falhas.length ? 1 : 0);
