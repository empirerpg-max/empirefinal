// Ajudas de cor que rodam DENTRO da página (lum, pc, fundo), compartilhadas pelas sondas de navegador:
// tv-beta-auditoria.mjs (contraste de texto) e contraste-nao-texto.mjs (borda e ícone). Uma cópia só:
// duas cópias se desencontram.
//   lum(r,g,b)  luminância relativa WCAG
//   pc(css)     cor do getComputedStyle -> [r,g,b,a] | null
//   fundo(el)   cor opaca do fundo atrás de `el` (empilha os backgrounds semitransparentes até o 1º opaco)
//
// Por que `pc` lê oklch/oklab e não só rgb (13/12): o Tailwind v4 escreve a paleta em oklch e o
// Chromium devolve `oklch(...)` / `oklab(...)` no getComputedStyle, sem converter. Lendo só rgb, a
// sonda tratava toda cor da paleta como ILEGÍVEL: `fundo()` pulava o fundo verde do selo de nota do
// Metacritic e media o texto preto contra o cartão escuro atrás (1,44:1 onde o olho vê ~9:1). O R14
// tinha contornado isso repintando três classes em hex dentro das peças do Beta — contorno que o
// rename para token desfez e que agora não é mais preciso.
//
// E o fundo de último recurso era `[10, 10, 20]`, escuro fixo: no tema CLARO isso mede tudo contra um
// fundo que não existe na tela. Agora o último recurso é o fundo real de <body>/<html>.

/** Corpo serializável (vai para a página): devolve { lum, pc, fundo }. NÃO use variável de fora aqui dentro. */
export function ajudasDeCor() {
  const lum = (r, g, b) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };

  // oklab -> sRGB 0..255 (fórmula de referência do Björn Ottosson, a mesma de scripts/tema-css.ts)
  const oklabParaRgb = (L, a, b) => {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
    const l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
    const lin = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
    ];
    return lin.map((v) => {
      const c = Math.max(0, Math.min(1, v));
      const g = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
      return Math.round(g * 255);
    });
  };

  const num = (t) => (t.endsWith("%") ? parseFloat(t) / 100 : parseFloat(t));

  const pc = (s) => {
    if (!s) return null;
    const t = s.trim();
    if (t === "transparent") return [0, 0, 0, 0];
    const rgb = t.match(/rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,/ ]+([\d.]+%?))?/);
    if (rgb) return [+rgb[1], +rgb[2], +rgb[3], rgb[4] === undefined ? 1 : num(rgb[4])];
    const hex = t.match(/^#([0-9a-fA-F]{3,8})$/);
    if (hex) {
      let h = hex[1];
      if (h.length === 3 || h.length === 4) h = h.split("").map((c) => c + c).join("");
      const v = (i) => parseInt(h.slice(i, i + 2), 16);
      return [v(0), v(2), v(4), h.length === 8 ? v(6) / 255 : 1];
    }
    // oklch(L C H [/ A])  e  oklab(L a b [/ A])
    const ok = t.match(/^okl(ch|ab)\(\s*([\d.%-]+)\s+([\d.%-]+)\s+([\d.%-]+)\s*(?:\/\s*([\d.%]+)\s*)?\)/);
    if (ok) {
      const L = num(ok[2]);
      const alfa = ok[5] === undefined ? 1 : num(ok[5]);
      let a, b;
      if (ok[1] === "ch") {
        const C = parseFloat(ok[3]);
        const H = (parseFloat(ok[4]) * Math.PI) / 180;
        a = C * Math.cos(H);
        b = C * Math.sin(H);
      } else {
        a = parseFloat(ok[3]);
        b = parseFloat(ok[4]);
      }
      return [...oklabParaRgb(L, a, b), alfa];
    }
    // color(srgb r g b [/ a]) — frações 0..1
    const cor = t.match(/^color\(\s*srgb\s+([\d.-]+)\s+([\d.-]+)\s+([\d.-]+)\s*(?:\/\s*([\d.%]+)\s*)?\)/);
    if (cor) return [Math.round(+cor[1] * 255), Math.round(+cor[2] * 255), Math.round(+cor[3] * 255), cor[4] === undefined ? 1 : num(cor[4])];
    return null;
  };

  const fundo = (el) => {
    // Quem está ATRÁS do elemento. Subir só pelos pais não basta: a pílula da aba ativa é um
    // IRMÃO `absolute` com `pointer-events: none` (framer-motion), que nem o pai pinta nem o
    // elementsFromPoint devolve (ele ignora pointer-events: none). Então, para cada ancestral,
    // olhamos também os filhos posicionados que COBREM o centro do elemento, e o ::before/::after.
    // Ordem de empilhamento: irmão pintado, depois pseudo-elemento, depois o fundo do próprio
    // ancestral — que é a ordem em que a tela pinta.
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const cobre = (n) => { const b = n.getBoundingClientRect(); return b.width > 0 && b.height > 0 && b.left <= cx && b.right >= cx && b.top <= cy && b.bottom >= cy; };

    const pilha = [];
    const juntar = (cs) => { const b = pc(cs.backgroundColor); if (b && b[3] > 0) { pilha.push(b); return b[3] >= 1; } return false; };

    let opaco = false;
    for (let e = el; e && !opaco; e = e.parentElement) {
      for (const f of e.children) {
        if (f === el || f.contains(el)) continue;
        const cs = getComputedStyle(f);
        if (cs.position !== 'absolute' && cs.position !== 'fixed') continue;
        if (cs.visibility === 'hidden' || cs.opacity === '0') continue;
        if (!cobre(f)) continue;
        if (juntar(cs)) { opaco = true; break; }
      }
      if (opaco) break;
      for (const pseudo of ['::before', '::after']) {
        const cs = getComputedStyle(e, pseudo);
        if (cs.content === 'none' || cs.content === 'normal') continue;
        if (juntar(cs)) { opaco = true; break; }
      }
      if (opaco) break;
      if (juntar(getComputedStyle(e))) opaco = true;
    }

    // Último recurso: o fundo REAL da página, não um escuro fixo (que mentiria no tema claro).
    let base = [255, 255, 255];
    for (const raiz of [document.body, document.documentElement]) {
      const b = raiz && pc(getComputedStyle(raiz).backgroundColor);
      if (b && b[3] >= 1) { base = [b[0], b[1], b[2]]; break; }
    }
    for (const b of pilha.reverse()) base = base.map((v, i) => (i < 3 ? v * (1 - b[3]) + b[i] * b[3] : v));
    return base;
  };
  return { lum, pc, fundo };
}

/**
 * Transforma `sonda(arg, { lum, pc, fundo })` numa função que o `page.evaluate` aceita
 * (`page.evaluate(comAjudasDeCor(fn), arg)`): as ajudas são injetadas dentro da página.
 */
export const comAjudasDeCor = (sonda) => new Function('arg', `return (${sonda.toString()})(arg, (${ajudasDeCor.toString()})())`);
