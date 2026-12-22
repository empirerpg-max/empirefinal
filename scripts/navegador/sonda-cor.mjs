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

  const fundo = (el, corTexto) => {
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
    // 14/12: gradiente de CSS É medível — dá para ler as paradas de cor. Antes `juntar` só olhava
    // `backgroundColor`, que num elemento com gradiente é transparente: a sonda passava direto e
    // media contra o fundo da PÁGINA. Foi assim que a caixa da letra (azul-escuro fixo) passou
    // como "texto escuro em fundo claro" no tema claro. Com `corTexto`, escolhe a parada de PIOR
    // contraste (o pior caso é o que o olho reclama); sem ela, a média das paradas.
    const paradasDoGradiente = (cs) => {
      const img = cs.backgroundImage;
      if (!img || img === 'none' || !/gradient\(/.test(img)) return null;
      const cores = (img.match(/rgba?\([^)]*\)/g) || []).map(pc).filter((c) => c && c[3] > 0);
      return cores.length ? cores : null;
    };
    const juntar = (cs) => {
      const g = paradasDoGradiente(cs);
      if (g) {
        let esc;
        if (corTexto) {
          const lt = lum(corTexto);
          esc = g.reduce((pior, c) => {
            const razao = (x) => { const l = lum(c); const [a2, b2] = lt > l ? [lt, l] : [l, lt]; return (a2 + 0.05) / (b2 + 0.05); };
            return razao(c) < razao(pior) ? c : pior;
          }, g[0]);
        } else {
          esc = [0, 1, 2, 3].map((i) => g.reduce((s2, c) => s2 + (i === 3 ? (c[3] ?? 1) : c[i]), 0) / g.length);
        }
        pilha.push(esc);
        if ((esc[3] ?? 1) >= 1) return true;
      }
      const b = pc(cs.backgroundColor);
      if (b && b[3] > 0) { pilha.push(b); return b[3] >= 1; }
      return false;
    };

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
  // ---- O que a sonda NÃO sabe medir -----------------------------------------------------------
  // Duas situações em que a razão calculada não diz nada sobre o que o olho vê. Sem elas, a
  // auditoria do claro acusava ~60 falhas que não existem, e as de verdade sumiam no meio.

  /** `c` cobre a caixa de `r` inteira? */
  const cobre = (c, r) => {
    const q = c.getBoundingClientRect();
    return q.width > 0 && q.height > 0 && q.left <= r.left + 1 && q.right >= r.right - 1 && q.top <= r.top + 1 && q.bottom >= r.bottom - 1;
  };

  /**
   * O elemento está ESCONDIDO atrás de uma camada opaca pintada por cima (folha de tela cheia,
   * visualizador, véu `bg-veu-100`). O que não se vê não tem contraste: nem falha, nem incerteza.
   * Lê a pilha de pintura no centro do elemento e procura alguém ACIMA dele com fundo opaco.
   */
  const cobertoPorOpaco = (el) => {
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (cx < 0 || cy < 0 || cx > innerWidth || cy > innerHeight) return false;
    const pilha = document.elementsFromPoint(cx, cy);
    const i = pilha.indexOf(el);
    const acima = i === -1 ? pilha : pilha.slice(0, i);
    for (const e of acima) {
      if (e === el || e.contains(el) || el.contains(e)) continue;
      const cs = getComputedStyle(e);
      if (cs.visibility === 'hidden' || +cs.opacity < 1) continue;
      const b = pc(cs.backgroundColor);
      if (b && b[3] >= 1) return true;
    }
    return false;
  };

  /**
   * O fundo atrás do elemento é FOTO, vídeo ou degradê: a sonda só enxerga cor de CSS, então a
   * razão que ela calcula é contra a superfície por baixo da imagem, não contra a imagem. Texto
   * branco em cima de capa aparecia como 1,00:1 — e está certo na tela. Vai para "incertos".
   * `<img>`/`<video>`/`<canvas>` contam tanto quanto `background-image`: o app usa os dois.
   */
  const fundoNaoMedivel = (el) => {
    const r = el.getBoundingClientRect();
    const midia = (c, cs) => ['IMG', 'VIDEO', 'CANVAS'].includes(c.tagName) || cs.backgroundImage !== 'none';
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const cse = getComputedStyle(e);
      // Gradiente de CSS saiu daqui (14/12): ele É medível pelas paradas de cor, e tratá-lo como
      // incerto escondia defeito de verdade — a caixa da letra no tema claro. Só foto/vídeo e
      // `background-image` que NÃO é gradiente (url(...)) continuam incertos.
      if (cse.backgroundImage !== 'none' && !/^(?:[a-z-]*gradient\()/.test(cse.backgroundImage.trim())) return true;
      // DESCENDENTES, não só filhos diretos: o cartão do app põe a capa dentro de um
      // `absolute inset-0` e o título como irmão desse embrulho, então olhar só `children` não
      // acha a foto (era o caso dos títulos «Top 100 …» dos charts, acusados a 1,00:1).
      for (const c of e.querySelectorAll('*')) {
        if (c === el || c.contains(el)) continue;
        const cs = getComputedStyle(c);
        if (cs.visibility === 'hidden') continue;
        // `opacity: 0` NÃO descarta foto/vídeo: o app faz a capa entrar em transição (crossfade) e,
        // no roteiro, a imagem muitas vezes nem carrega — mas o lugar É de foto, e na tela de
        // verdade tem foto ali. Para o resto (degradê em CSS), opacidade 0 é invisível mesmo.
        const ehMidia = ['IMG', 'VIDEO', 'CANVAS'].includes(c.tagName);
        if (!ehMidia && cs.opacity === '0') continue;
        if (!midia(c, cs)) continue;
        if (cobre(c, r)) return true;
      }
      // Fundo opaco: daqui para cima não importa mais — este É o fundo que o olho vê. Para a busca
      // aqui (e não no <html>), o que mantém a varredura local e barata.
      const b = pc(cse.backgroundColor);
      if (b && b[3] >= 1) return false;
    }
    return false;
  };

  return { lum, pc, fundo, cobertoPorOpaco, fundoNaoMedivel };
}

/**
 * Transforma `sonda(arg, { lum, pc, fundo })` numa função que o `page.evaluate` aceita
 * (`page.evaluate(comAjudasDeCor(fn), arg)`): as ajudas são injetadas dentro da página.
 */
export const comAjudasDeCor = (sonda) => new Function('arg', `return (${sonda.toString()})(arg, (${ajudasDeCor.toString()})())`);
