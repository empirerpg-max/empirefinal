let seq = 0;

/* ====================================================================== RIG
   Versão composta (23/12), construída em cima de três medições:

   1. O Blink NÃO compõe `transform` em elemento de SVG. Mexer num <g>, no
      `stroke-width` ou no `d` força recálculo de estilo + LAYOUT a cada
      quadro: 60 layouts/s e 27% de CPU num celular mediano.
      -> quem se move é um <div> de HTML, não um <g>. Coroa e corpo são
         camadas separadas, cada uma com seu <svg> e `will-change: transform`.

   2. `animate()` do Motion num <div> tira o layout, mas ainda roda o laço em
      JS e escreve `style.transform` a cada quadro: 50 recálculos/s, 12% de
      CPU. Não muda nada passar `transform` como texto (10,6%).
      -> movimento vai em `element.animate()` (WAAPI), a mesma API que o
         Motion embrulha, mas entregue ao compositor: 0,15%.
         O Motion fica para o que ele faz melhor e que não dá pra compor:
         as molas do corpo líquido.

   3. Mudança de FORMA (lua por `stroke-width`, boca por `d`) custa layout de
      qualquer jeito.
      -> nunca interpola a 60 Hz: anda em ~20 passos por segundo (`emPassos`),
         e só em reação curta. No laço ocioso a lua assume a pose e fica
         parada — ninguém enxerga a lua afinar num Fama de 22 px.

   Todo conjunto de quadros começa e termina na pose de repouso, então
   `parar()` é só cancelar: o elemento volta sozinho, sem transição órfã.
   A exceção é a pose segurada (`dormir`, `triste({ficar:true})`): `repouso()`
   percebe que havia pose e volta com transição em vez de dar um pulo.

   Limite conhecido: o olho e a boca são pintados com `--fama-fundo` em vez de
   furados por máscara (máscara que anima volta a custar layout), o que exige
   fundo chapado atrás do Fama. Onde o fundo não for chapado (foto, desfoque),
   crie com `{ fundo: "mascara" }`: fiel em qualquer lugar, caro, só para
   reação de uma vez.
   Fidelidade medida contra o logo-icon.png: máscara 0,146% da área; chapado
   0,22/255 de desvio médio de cor (o anel de antialiasing do olho e da boca). */

function criarFama(hospedeiro, alturaPx, opcoes = {}) {
  const id = ++seq;
  const mascara = opcoes.fundo === "mascara";
  const larg = (alturaPx * W) / H;
  const corte = PECAS.corte_coroa;
  const caixa = `x="${-W}" y="${-H}" width="${3 * W}" height="${3 * H}"`;
  const fundo = "var(--fama-fundo,var(--background))";

  /* O olho e a boca vão dentro de um recorte pela PRÓPRIA silhueta. Sem isso,
     fechar o olho (um traço de até 258 unidades de largura sobre a lua) pinta
     pra fora do corpo e vira uma barra solta ao lado do Fama. Na variante com
     máscara o problema não existe, porque a máscara já recorta. O recorte é
     estático, então não tira o movimento da GPU. */
  const buracos = mascara
    ? ""
    : `<g clip-path="url(#sil${id})">
         <path class="lua" d="${PECAS.lua}" fill="${fundo}" stroke="${fundo}" stroke-width="0"
           stroke-linejoin="round" stroke-linecap="round"/>
         <path class="boca" d="${caminhoBoca()}" fill="${fundo}"/>
       </g>`;
  const defsRecorte = mascara
    ? ""
    : `<clipPath id="sil${id}"><path d="${PECAS.silhueta}" clip-rule="evenodd"/></clipPath>`;
  const defsMascara = mascara
    ? `<mask id="mk${id}" maskUnits="userSpaceOnUse" ${caixa}>
         <rect ${caixa} fill="#fff"/>
         <path class="lua" d="${PECAS.lua}" fill="#000" stroke="#000" stroke-width="0"
               stroke-linejoin="round" stroke-linecap="round"/>
         <path class="boca" d="${caminhoBoca()}" fill="#000"/>
       </mask>`
    : "";

  const svg = (conteudo, extraDefs = "") =>
    `<svg viewBox="0 0 ${W} ${H}" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible"
      aria-hidden="true" focusable="false"><defs>${extraDefs}</defs>${conteudo}</svg>`;

  hospedeiro.innerHTML = `
<div class="fama" style="position:relative;display:inline-block;width:${larg.toFixed(2)}px;height:${alturaPx}px">
  <div class="fama-corpo" style="position:absolute;inset:0;will-change:transform;transform-origin:50% 100%">
    ${svg(
      `<g clip-path="url(#cb${id})">
         <path class="silhueta" d="${PECAS.silhueta}" fill="currentColor" fill-rule="evenodd"
               ${mascara ? `mask="url(#mk${id})"` : ""}/>
         ${buracos}
       </g>`,
      `<clipPath id="cb${id}"><rect x="${-W}" y="${corte}" width="${3 * W}" height="${3 * H}"/></clipPath>${defsMascara}${defsRecorte}`,
    )}
  </div>
  <div class="fama-coroa" style="position:absolute;inset:0;will-change:transform;transform-origin:55% ${((corte / H) * 100).toFixed(2)}%">
    ${svg(
      `<g clip-path="url(#cc${id})"><path d="${PECAS.silhueta}" fill="currentColor" fill-rule="evenodd"/></g>`,
      `<clipPath id="cc${id}"><rect x="${-W}" y="${-H}" width="${3 * W}" height="${H + corte}"/></clipPath>`,
    )}
  </div>
</div>`;

  const raiz = hospedeiro.querySelector(".fama");
  return new Fama({
    raiz,
    alturaPx,
    mascara,
    corpo: raiz.querySelector(".fama-corpo"),
    coroa: raiz.querySelector(".fama-coroa"),
    lua: raiz.querySelector(".lua"),
    boca: raiz.querySelector(".boca"),
    silhueta: raiz.querySelector(".silhueta"),
    svg: raiz.querySelector("svg"),
  });
}

const pct = (v) => (v / 100) * H;   /* % da altura -> unidades do viewBox (líquido) */
const SAIDA = "cubic-bezier(0.22, 1, 0.36, 1)";
const PASSOS_POR_S = 20;

/* Uma pose -> um único `transform`, em texto. WAAPI compõe `transform`
   inteiro; componente separado (y, rotate) cai no driver de JS. */
const pose = (q = {}) =>
  `translate(${(q.x ?? 0).toFixed(3)}px, ${(q.y ?? 0).toFixed(3)}px)` +
  ` rotate(${(q.giro ?? 0).toFixed(3)}deg)` +
  ` scale(${(q.escalaX ?? 1).toFixed(4)}, ${(q.escalaY ?? 1).toFixed(4)})`;

/** Movimento composto na GPU. `quadros` são poses; `tempos` são as marcas de
 *  0 a 1 (as `times` do Motion); `repetir: Infinity` faz laço. */
function mover(el, quadros, { dur, curva = "ease-in-out", tempos, repetir = 1, segurar = false } = {}) {
  const chaves = quadros.map((q, i) => ({
    transform: pose(q),
    ...(tempos ? { offset: tempos[i] } : {}),
  }));
  return el.animate(chaves, {
    duration: dur * 1000,
    easing: curva,
    iterations: repetir,
    fill: segurar ? "forwards" : "none",
  });
}

/** Anda uma forma em passos discretos: `aplicar` só é chamada quando o passo
 *  MUDA, então n passos custam n layouts, não 60 por segundo. */
function emPassos(dur, curva, aplicar, { porSegundo = PASSOS_POR_S } = {}) {
  const n = Math.max(2, Math.round(dur * porSegundo));
  let ultimo = -1;
  let vivo = true;
  const t0 = performance.now();
  const passo = (t) => {
    if (!vivo) return;
    const s = Math.min(1, (t - t0) / (dur * 1000));
    const i = Math.round(s * n);
    if (i !== ultimo) { ultimo = i; aplicar(curva(i / n)); }
    if (s < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
  return () => { vivo = false; };
}

const suave = (s) => (s < 0.5 ? 2 * s * s : 1 - Math.pow(-2 * s + 2, 2) / 2);
const linear = (s) => s;

/** Interpola marcos [v0, v1, ...] em t de 0 a 1. */
function entre(marcos, t) {
  const n = marcos.length - 1;
  const p = Math.min(n - 1e-9, Math.max(0, t) * n);
  const i = Math.floor(p);
  return marcos[i] + (marcos[i + 1] - marcos[i]) * (p - i);
}

class Fama {
  constructor(d) {
    this.d = d;
    this.anima = [];      /* WAAPI em curso */
    this.cancelar = [];   /* passos de forma em curso */
    this.px = (v) => (v / 100) * d.alturaPx;   /* % da altura do logo -> px */
  }

  _por(...as) { this.anima.push(...as); return as[0]; }

  parar() {
    this.anima.forEach((a) => { try { a.cancel(); } catch {} });
    this.cancelar.forEach((f) => f());
    this.anima = [];
    this.cancelar = [];
  }

  /* ---------------------------------------------------------- forma */
  _lua(fecha, alarga = 0) {
    const l = this.d.lua;
    if (!l) return;
    const claro = this.d.mascara ? "#fff" : "currentColor";
    const escuro = this.d.mascara ? "#000" : "var(--fama-fundo,var(--background))";
    if (alarga > 0) {
      l.setAttribute("stroke", escuro);
      l.setAttribute("stroke-width", (alarga * PECAS.lua_traco_arregala).toFixed(1));
    } else {
      l.setAttribute("stroke", claro);
      l.setAttribute("stroke-width", (fecha * PECAS.lua_traco_fecha).toFixed(1));
    }
  }
  _boca(curva, mandibula = 0, inicioX = 64.3) {
    if (this.d.boca) this.d.boca.setAttribute("d", caminhoBoca(curva, mandibula, inicioX));
  }

  /* ---------------------------------------------------------- ações */
  /* Volta ao repouso. Quando havia pose SEGURADA (dormir, triste({ficar:true})),
     cancelar sozinho daria um pulo: aí volta com transição, lendo de onde
     estava. Pose não segurada já termina no repouso, então só cancela. */
  repouso({ imediato = false } = {}) {
    const de = {
      coroa: getComputedStyle(this.d.coroa).transform,
      corpo: getComputedStyle(this.d.corpo).transform,
    };
    const parado = (t) => t === "none" || t === "matrix(1, 0, 0, 1, 0, 0)";
    const precisaVoltar = !imediato && !reduzir && !(parado(de.coroa) && parado(de.corpo));
    this.parar();
    this.d.corpo.style.transform = "";
    this.d.coroa.style.transform = "";
    this._lua(0);
    this._boca(0);
    if (!precisaVoltar) return;
    this._por(
      this.d.coroa.animate([{ transform: de.coroa }, { transform: "none" }], { duration: 420, easing: SAIDA }),
      this.d.corpo.animate([{ transform: de.corpo }, { transform: "none" }], { duration: 420, easing: SAIDA }),
    );
  }

  piscar() {
    if (reduzir) return;
    /* 8 passos no total: 8 layouts, não 37 */
    this.cancelar.push(
      emPassos(0.62, linear, (t) => this._lua(entre([0, 1, 0, 1, 0], t)), { porSegundo: 13 }),
    );
  }

  /* No laço ocioso a lua NÃO anima: assume a pose e fica. Só as camadas se
     movem, e isso é de graça. */
  olhar({ vertical = false, laco = false } = {}) {
    if (reduzir) { this._lua(0.5); return; }
    this._lua(0.5);
    const p = this.px;
    /* a pausa entre voltas entra como quadro parado no fim: WAAPI não tem
       repeatDelay */
    const dur = laco ? 2.2 : 1.8;
    const tempos = laco ? [0, 0.273, 0.545, 0.818, 1] : [0, 0.333, 0.667, 1];
    const comPausa = (q) => (laco ? [...q, {}] : q);
    const o = { dur, tempos, repetir: laco ? Infinity : 1 };
    const a = vertical
      ? [
          mover(this.d.corpo, comPausa([{}, { y: p(-1.1), giro: -0.6 }, { y: p(1.3), giro: 0.8 }, {}]), o),
          mover(this.d.coroa, comPausa([{}, { y: p(-1.8), giro: 1.4 }, { y: p(1.1), giro: -1.2 }, {}]), o),
        ]
      : [
          mover(this.d.corpo, comPausa([{}, { giro: -3.5 }, { giro: 3.5 }, {}]), o),
          mover(this.d.coroa, comPausa([{}, { giro: 3 }, { giro: -3 }, {}]), o),
        ];
    this._por(...a);
    if (!laco) a[0].finished.then(() => this._lua(0)).catch(() => {});
    return a[0];
  }

  sorrir() {
    if (reduzir) { this._lua(0.48); this._boca(3.2); return; }
    const o = { dur: 1.6, curva: SAIDA, tempos: [0, 0.22, 0.7, 1] };
    this._por(
      mover(this.d.corpo, [{}, { escalaY: 1.02 }, { escalaY: 1.02 }, {}], o),
      mover(this.d.coroa, [{}, { giro: -4 }, { giro: -4 }, {}], o),
    );
    this.cancelar.push(emPassos(1.6, suave, (x) => {
      this._boca(entre([0, 3.2, 3.2, 0], x));
      this._lua(entre([0, 0.48, 0.48, 0], x));
    }));
  }

  rir() {
    if (reduzir) { this._lua(1); this._boca(2.5, 16); return; }
    const p = this.px;
    const o = { dur: 2.0, tempos: [0, 0.12, 0.3, 0.45, 0.6, 0.75, 0.88, 1] };
    this._por(
      mover(this.d.corpo, [
        {}, { y: p(-2.2), escalaY: 1.03 }, { escalaY: 0.98 }, { y: p(-2.2), escalaY: 1.03 },
        { escalaY: 0.98 }, { y: p(-2.2), escalaY: 1.03 }, {}, {},
      ], o),
      mover(this.d.coroa, [
        {}, { y: p(-2.5), giro: 5 }, { y: p(0.3), giro: -5 }, { y: p(-2.5), giro: 5 },
        { y: p(0.3), giro: -5 }, { y: p(-2.5), giro: 5 }, { giro: -2 }, {},
      ], o),
    );
    this.cancelar.push(emPassos(2.0, linear, (x) => {
      this._boca(entre([0, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 0], x), entre([0, 7, 16, 9, 16, 9, 14, 0], x));
      this._lua(entre([0, 1, 1, 1, 1, 1, 0.5, 0], x));
    }));
  }

  susto() {
    if (reduzir) { this._lua(0, 1); this._boca(0, 9, 86.3); return; }
    const p = this.px;
    const o = { dur: 1.7, curva: "ease-out", tempos: [0, 0.082, 0.3, 0.72, 1] };
    this._por(
      mover(this.d.coroa, [{}, { y: p(-5), giro: -1.5 }, { y: p(-1.2), giro: 1.2 }, { y: p(-0.4), giro: -0.6 }, {}], o),
      mover(this.d.corpo, [{}, { y: p(-1.5), escalaY: 1.03, giro: 0.6 }, { escalaY: 1.01, giro: -0.6 }, { giro: 0.3 }, {}], o),
    );
    this.cancelar.push(emPassos(1.7, linear, (x) => {
      this._lua(0, entre([0, 1, 1, 0.8, 0], x));
      this._boca(0, entre([0, 9, 9, 9, 0], x), entre([64.3, 86.3, 86.3, 86.3, 64.3], x));
    }));
  }

  triste({ ficar = false } = {}) {
    if (reduzir) { this._lua(0.43); this._boca(-2.6); return; }
    const p = this.px;
    if (ficar) {
      this._por(
        mover(this.d.coroa, [{}, { giro: 8, y: p(0.6) }], { dur: 0.8, curva: SAIDA, segurar: true }),
        mover(this.d.corpo, [{}, { escalaY: 0.96, escalaX: 1.02, giro: 1.5 }], { dur: 0.8, curva: SAIDA, segurar: true }),
      );
      this.cancelar.push(emPassos(0.8, suave, (x) => { this._boca(-2.6 * x); this._lua(0.43 * x); }));
      return;
    }
    const o = { dur: 1.8, curva: SAIDA, tempos: [0, 0.3, 0.72, 1] };
    this._por(
      mover(this.d.coroa, [{}, { giro: 8, y: p(0.6) }, { giro: 8, y: p(0.6) }, {}], o),
      mover(this.d.corpo, [{}, { escalaY: 0.96, escalaX: 1.02, giro: 1.5 }, { escalaY: 0.96, escalaX: 1.02, giro: 1.5 }, {}], o),
    );
    this.cancelar.push(emPassos(1.8, suave, (x) => {
      this._boca(entre([0, -2.6, -2.6, 0], x));
      this._lua(entre([0, 0.43, 0.43, 0], x));
    }));
  }

  dormir() {
    this.parar();
    const p = this.px;
    this._lua(1);
    this._boca(-0.6);
    if (reduzir) {
      this.d.coroa.style.transform = pose({ giro: 13, y: p(1.2) });
      this.d.corpo.style.transform = pose({ giro: 2.5 });
      return;
    }
    /* pose assumida uma vez (2 layouts); a respiração é só transform, composta */
    this._por(
      mover(this.d.coroa, [{}, { giro: 13, y: p(1.2) }], { dur: 0.42, curva: SAIDA, segurar: true }),
      mover(this.d.corpo, [
        { giro: 2.5 }, { giro: 2.5, escalaY: 1.025 }, { giro: 2.5 },
        { giro: 2.5, escalaY: 0.975 }, { giro: 2.5 },
      ], { dur: 2.4, repetir: Infinity, segurar: true }),
    );
  }

}

/* ------------------------------------------------- corpo líquido (puxar)
   Deforma a própria silhueta do CORPO: o topo fica parado e o deslocamento
   cresce para baixo com peso w = (y / y_pega)^2.6, com queda lateral em volta
   do ponto de pega (liquido/parametros_movimento.json). A coroa é outra
   camada e não é tocada — fica nítida, como a referência pede.
   Isto mexe em `d` a 60 Hz, então é caro de propósito: dura o gesto do dedo
   e só acontece sob o dedo. Nunca em laço. */
const PEGA = { x: 0.58 * W, y: 0.89 * H };
const ESCALA_REF = H / 257;   /* a referência foi feita com o símbolo a 257 px */

function amostrarCaminho(d) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  const p = document.createElementNS(ns, "path");
  p.setAttribute("d", d);
  svg.appendChild(p);
  svg.setAttribute("style", "position:absolute;width:0;height:0;overflow:hidden");
  document.body.appendChild(svg);
  const total = p.getTotalLength();
  const n = 460, pts = [];
  for (let i = 0; i < n; i++) { const q = p.getPointAtLength((i / n) * total); pts.push([q.x, q.y]); }
  svg.remove();
  return pts;
}

function esticar(pts, puxada) {
  const Lw = 75 * ESCALA_REF * (1 + 0.6 * Math.min(1, puxada / (430 * ESCALA_REF)));
  const afina = 1 - 0.42 * Math.min(1, puxada / (430 * ESCALA_REF));
  let d = "";
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const w = Math.pow(Math.max(0, Math.min(1.25, y0 / PEGA.y)), 2.6);
    const g = 0.3 + 0.7 * Math.exp(-Math.pow((x0 - PEGA.x) / Lw, 2));
    const puxa = w * g;
    const x = PEGA.x + (x0 - PEGA.x) * (1 - (1 - afina) * puxa);
    const y = y0 + puxada * puxa;
    d += (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
  }
  return d + "Z";
}
