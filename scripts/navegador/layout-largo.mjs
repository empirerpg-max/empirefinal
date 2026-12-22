// Checagem de layout em tablet/computador para TODA tela do Beta (regra em docs/beta-fundacoes.md, "Layout largo").
//
//   import { conferirLayoutLargo, LARGURAS_LARGAS } from './layout-largo.mjs';
//   const problemas = await conferirLayoutLargo(page, { tela: '[data-tela="lancamento"]' });
//   problemas.forEach((p) => falhou(`1300: ${p}`));
//
// A tela precisa estar aberta. O bloco de conteúdo é marcado com `data-conteudo-beta` (o contêiner com `mx-auto
// max-w-[1100px]`); sem a marca, a checagem falha de propósito. Confere, a partir de `--casca-esquerda`
// (trilho de 92 px no tablet, barra lateral de 240 px no computador):
//   1. a lateral está visível e não coberta (elementFromPoint no meio dela devolve algo de dentro da lateral);
//   2. o bloco de conteúdo tem ≤ 1104 px e está centralizado na área à direita da lateral (|margem esq − dir| ≤ 2 px);
//   3. nenhum texto visível da tela começa a menos de 12 px da borda esquerda da área de conteúdo.
export const LARGURAS_LARGAS = [720, 768, 1300, 1893];

export async function conferirLayoutLargo(page, { tela, maxConteudo = 1104, margemTexto = 12 } = {}) {
  return page.evaluate(({ tela, maxConteudo, margemTexto }) => {
    const out = [];
    const raiz = document.querySelector(tela);
    if (!raiz) return [`tela ${tela} não está aberta`];
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;top:0;left:0;height:1px;width:var(--casca-esquerda,0px)';
    raiz.appendChild(probe);
    const esq = probe.getBoundingClientRect().width;
    probe.remove();
    const L = window.innerWidth;
    if (esq < 1) return [`--casca-esquerda = ${esq} px: não é largura de tablet/computador (${L} px)`];
    // 1. lateral visível e não coberta
    const alvo = document.elementFromPoint(esq / 2, window.innerHeight / 2);
    if (!alvo || !alvo.closest('nav[aria-label="Abas"], aside[aria-label="Navegação"]')) out.push(`lateral coberta: no meio dela (${Math.round(esq / 2)},${Math.round(window.innerHeight / 2)}) está ${alvo ? alvo.tagName.toLowerCase() + '.' + String(alvo.className).slice(0, 40) : 'nada'}`);
    // 2. conteúdo ≤ máx e centralizado
    const bloco = raiz.matches('[data-conteudo-beta]') ? raiz : raiz.querySelector('[data-conteudo-beta]');
    if (!bloco) out.push('sem [data-conteudo-beta] (bloco de conteúdo com max-w e mx-auto)');
    else {
      const b = bloco.getBoundingClientRect();
      if (b.width > maxConteudo) out.push(`conteúdo com ${Math.round(b.width)} px (máx ${maxConteudo})`);
      const mE = b.left - esq; const mD = L - b.right;
      if (Math.abs(mE - mD) > 2) out.push(`conteúdo descentralizado: margem esquerda ${Math.round(mE)} px, direita ${Math.round(mD)} px`);
    }
    // 2b. o título da tela (h1/h2) está dentro do bloco medido (senão a marca estaria num bloco pequeno com o resto solto)
    if (bloco) {
      const b = bloco.getBoundingClientRect();
      for (const h of raiz.querySelectorAll('h1, h2')) {
        const r = h.getBoundingClientRect();
        if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > window.innerHeight) continue;
        if (r.left < b.left - 1 || r.right > b.right + 1) out.push(`título "${h.textContent.trim().slice(0, 24)}" fora do bloco de conteúdo`);
      }
    }
    // 2c. com a barra do player (computador, 84 px) a tela termina em cima dela, sem cobri-la
    const barra = document.querySelector('[data-player-beta="barra"]');
    if (barra) {
      const bt = barra.getBoundingClientRect().top;
      const sb = raiz.getBoundingClientRect().bottom;
      if (sb > bt + 0.5) out.push(`a tela (fim em ${Math.round(sb)} px) cobre a barra do player (começa em ${Math.round(bt)} px)`);
    }
    // 3. texto longe da borda esquerda da área de conteúdo
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    const colados = new Set();
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!n.textContent.trim()) continue;
      const el = n.parentElement;
      if (!el || el.closest('.sr-only, [aria-hidden="true"]')) continue;
      const s = getComputedStyle(el);
      if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      for (const q of r.getClientRects()) {
        if (q.width < 1 || q.height < 1 || q.bottom < 0 || q.top > window.innerHeight) continue;
        if (q.left - esq < margemTexto) colados.add(`"${n.textContent.trim().slice(0, 24)}" a ${Math.round(q.left - esq)} px`);
      }
    }
    if (colados.size) out.push(`texto a menos de ${margemTexto} px da borda esquerda: ${[...colados].slice(0, 6).join('; ')}`);
    return out;
  }, { tela, maxConteudo, margemTexto });
}

/**
 * Celular (< 700 px): a tela fixa cobre a viewport inteira (0,0,largura,altura), com ou sem o mini player ativo —
 * como `inset-0` sempre fez (a barra de abas e o mini player ficam por baixo). `--casca-tela-baixo` NÃO vale 0 no celular.
 */
export async function conferirTelaCelular(page, { tela }) {
  return page.evaluate((tela) => {
    const el = document.querySelector(tela);
    if (!el) return [`tela ${tela} não está aberta`];
    const b = el.getBoundingClientRect();
    const W = window.innerWidth; const H = window.innerHeight;
    if (b.left !== 0 || b.top !== 0 || Math.abs(b.right - W) > 0.5 || Math.abs(b.bottom - H) > 0.5) return [`no celular a tela deveria cobrir ${W}x${H} e está em (${b.left},${b.top},${b.right},${b.bottom})`];
    return [];
  }, tela);
}
