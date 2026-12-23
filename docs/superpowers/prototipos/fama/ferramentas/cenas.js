/* ------------------------------------------------------------------ 0
   A prancha: as 8 ações no logo vetorizado. Clique em uma pra repetir. */
(function prancha() {
  const card = document.createElement("div");
  card.className = "cena larga";
  card.innerHTML = `<div><span class="selo">O boneco</span></div>
    <h2>As 8 ações, no logo de verdade</h2>
    <div class="prancha"></div>
    <p class="nota">Nenhuma delas desenha nada por cima do logo: tudo sai de mexer as peças que ele já tem —
      <b>coroa</b>, <b>corpo</b>, <b>lua</b> (o recorte do olho) e <b>fenda</b> (a boca). Em repouso é o logo oficial, intacto.
      Clique numa ação pra repetir. Valores de pico, durações e curvas saem do <b>rig_acoes.json</b>.</p>`;
  document.getElementById("grade").appendChild(card);
  const palco = card.querySelector(".prancha");
  const lista = [
    ["repouso", "Repouso", "—"],
    ["piscar", "Piscar", "1,3 s"],
    ["olhar", "Olhar", "1,8 s"],
    ["sorrir", "Sorrir", "1,6 s"],
    ["rir", "Rir", "2,0 s"],
    ["susto", "Susto", "1,7 s"],
    ["triste", "Triste", "1,8 s"],
    ["dormir", "Dormir", "2,4 s"],
  ];
  const bonecos = lista.map(([acao, nome, dur]) => {
    const b = document.createElement("button");
    b.className = "pose";
    b.type = "button";
    b.innerHTML = `<span class="palco"><span class="caixa-fama"></span></span><span class="nome">${nome}</span><span class="dur">${dur}</span>`;
    palco.appendChild(b);
    const fama = criarFama(b.querySelector(".caixa-fama"), 62);
    const tocar = () => {
      fama.parar();
      if (acao === "repouso") return fama.repouso();
      if (acao === "dormir") return fama.dormir();
      fama.repouso({ duration: 0.01 });
      setTimeout(() => fama[acao](), 30);
    };
    b.onclick = tocar;
    return { tocar, fama, acao };
  });
  const todos = () => bonecos.forEach((b, i) => setTimeout(b.tocar, i * 170));
  setTimeout(todos, 400);
  cenas.push({ repetir: todos, reiniciar: () => { bonecos.forEach((b) => { b.fama.parar(); b.fama.repouso(); }); setTimeout(todos, 220); } });
})();

/* ------------------------------------------------------------------ 1 */
cena({
  selo: "Geral · topo",
  titulo: "Em serviço, no topo",
  nota: 'O único lugar onde o Fama se mexe sem ninguém ter pedido: ele está <b>de plantão, olhando o app</b>. Olha pra cima e pra baixo de vez em quando e pisca em intervalo aleatório de 4 a 8 s. Nunca enquanto a tela rola.',
  montar: {
    iniciar(fone, tela) {
      tela.innerHTML = listaFalsa(5);
      const fama = criarFama(fone.querySelector(".fama-topo"), 22);
      let t1, t2;
      const ciclo = () => {
        fama.olhar({ vertical: true });
        t1 = setTimeout(() => fama.piscar(), 2600);
        t2 = setTimeout(ciclo, 4000 + Math.random() * 4000);
      };
      ciclo();
      return {
        repetir: () => { fama.olhar({ vertical: true }); },
        reiniciar: () => { clearTimeout(t1); clearTimeout(t2); fama.repouso(); ciclo(); },
      };
    },
  },
});

/* ------------------------------------------------------------------ 2 */
cena({
  selo: "Geral · gesto",
  titulo: "Puxar para atualizar",
  nota: 'A cena que explica o Fama inteiro: <b>você puxa ele e ele vai buscar</b>. Arraste a tela para baixo. Passando do limiar, o corpo parte, a gota fica no seu dedo e ele volta com os dados. <b>Decisão pendente:</b> hoje o indicador trava em 110 px e a referência estica até 430 — aqui 0–110 px viram 0–100% do esticamento, sem mudar a sensação do gesto já aprovado.',
  montar: {
    iniciar(fone, tela) {
      tela.innerHTML = `${listaFalsa(5)}
        <div class="puxador" style="top:2px"><span class="caixa-fama"></span></div>
        <span class="dica">Puxe para atualizar</span>
        <div class="pista"></div>`;
      const caixa = tela.querySelector(".caixa-fama");
      const dica = tela.querySelector(".dica");
      const fama = criarFama(caixa, 34);
      const liquido = prepararLiquido(fama);
      const MAX = 78, LIMIAR = 48;
      let puxando = false, y0 = 0, dist = 0, ocupado = false, agendado = null;

      const mostrar = (d) => {
        dist = d;
        liquido.aplicar(d / MAX);
        dica.textContent = d >= LIMIAR ? "Solte para atualizar" : "Puxe para atualizar";
        dica.style.opacity = d > 2 ? 1 : 0;
        /* o rótulo acompanha a ponta que estica, nunca fica em cima do Fama */
        dica.style.transform = `translateY(${36 + d * 0.62}px)`;
      };
      const pista = tela.querySelector(".pista");
      pista.addEventListener("pointerdown", (e) => {
        clearTimeout(agendado);
        if (ocupado) return;
        puxando = true; y0 = e.clientY; pista.setPointerCapture(e.pointerId);
      });
      pista.addEventListener("pointermove", (e) => {
        if (!puxando) return;
        mostrar(Math.max(0, Math.min(MAX, (e.clientY - y0) * 0.5)));
      });
      const soltar = async () => {
        if (!puxando) return;
        puxando = false;
        if (dist >= LIMIAR) {
          ocupado = true;
          dica.textContent = "Atualizando…";
          await liquido.partir();
          fama.olhar({ laco: true });
          agendado = setTimeout(async () => {
            fama.parar(); fama.repouso();
            await liquido.voltarGota();
            fama.sorrir();
            dica.textContent = "Puxe para atualizar"; dica.style.opacity = 0;
            ocupado = false;
          }, 1500);
        } else {
          liquido.recolher();
          dica.style.opacity = 0;
        }
        dist = 0;
      };
      pista.addEventListener("pointerup", soltar);
      pista.addEventListener("pointercancel", soltar);

      const demo = async () => {
        if (ocupado) return;
        ocupado = true;
        dica.style.opacity = 1;
        for (let i = 0; i <= 26; i++) { mostrar((i / 26) * MAX); await espera(16); }
        dica.textContent = "Atualizando…";
        await liquido.partir();
        fama.olhar({ laco: true });
        await espera(1400);
        fama.parar(); fama.repouso();
        await liquido.voltarGota();
        fama.sorrir();
        dica.style.opacity = 0;
        ocupado = false;
      };
      agendado = setTimeout(demo, 1100);
      return {
        repetir: () => { clearTimeout(agendado); ocupado = false; demo(); },
        reiniciar: () => { clearTimeout(agendado); ocupado = false; fama.parar(); fama.repouso(); liquido.recolher(); dica.style.opacity = 0; },
      };
    },
  },
});

/* ------------------------------------------------------------------ 3 */
cena({
  selo: "Geral · 52 arquivos",
  titulo: "Carregando (no lugar do spinner)",
  nota: 'Ele não está esperando com você — <b>ele foi buscar</b>. É o <i>Olhar</i> em laço, no lugar do spinner genérico que hoje aparece em 52 arquivos. Entra só depois de 1 s: carregamento rápido não mostra nada.',
  montar: {
    iniciar(fone, tela) {
      tela.innerHTML = `<div class="centro"><span class="caixa-fama"></span><p>Procurando suas músicas…</p></div>`;
      const fama = criarFama(tela.querySelector(".caixa-fama"), 54);
      let t;
      const ciclo = () => { fama.olhar({ laco: true }); };
      t = setTimeout(ciclo, 400);
      return {
        repetir: () => { fama.parar(); fama.repouso(); setTimeout(ciclo, 300); },
        reiniciar: () => { clearTimeout(t); fama.parar(); fama.repouso(); setTimeout(ciclo, 300); },
      };
    },
  },
});

/* ------------------------------------------------------------------ 4 */
cena({
  selo: "Geral · 27 arquivos",
  titulo: "Erro — e a volta ao trabalho",
  nota: 'Susto <b>que não termina em susto</b>: toque em “Tentar novamente” e ele volta a procurar. A voz do app já era essa — <i>“A fama engoliu os dados”</i>. O texto resolve, o Fama só dá o tom.',
  montar: {
    iniciar(fone, tela) {
      tela.innerHTML = `<div class="centro">
        <span class="caixa-fama"></span>
        <p id="txt-erro">A fama engoliu os dados por alguns minutos.</p>
        <button class="acao">Tentar novamente</button></div>`;
      const fama = criarFama(tela.querySelector(".caixa-fama"), 54);
      const txt = tela.querySelector("#txt-erro");
      const botao = tela.querySelector(".acao");
      let t;
      const errar = () => {
        fama.parar(); fama.repouso();
        txt.textContent = "A fama engoliu os dados por alguns minutos.";
        botao.style.visibility = "visible";
        t = setTimeout(() => fama.susto(), 260);
      };
      botao.onclick = () => {
        clearTimeout(t);
        txt.textContent = "Indo buscar de novo…";
        botao.style.visibility = "hidden";
        fama.parar(); fama.repouso();
        setTimeout(() => fama.olhar({ laco: true }), 180);
        t = setTimeout(errar, 2600);
      };
      t = setTimeout(errar, 500);
      return { repetir: errar, reiniciar: errar };
    },
  },
});

/* ------------------------------------------------------------------ 5 */
cena({
  selo: "Geral · 165 textos",
  titulo: "Vazio — procurando, não triste",
  nota: 'O PDF original punha <i>Triste</i> aqui. <b>Errado:</b> ele não fracassou, ele ainda não trouxe. Vazio é <i>Olhar</i> (ainda procurando) ou <i>Dormir</i> (não tem o que fazer aqui). <i>Triste</i> fica só pra perda de verdade.',
  montar: {
    iniciar(fone, tela) {
      tela.innerHTML = `<div class="centro">
        <span class="caixa-fama"></span>
        <p>Nenhuma música na sua biblioteca ainda.</p>
        <button class="acao">Explorar o catálogo</button></div>`;
      const fama = criarFama(tela.querySelector(".caixa-fama"), 50);
      const ciclo = () => fama.olhar({ laco: true });
      setTimeout(ciclo, 300);
      return { repetir: () => { fama.parar(); fama.repouso(); setTimeout(ciclo, 250); },
               reiniciar: () => { fama.parar(); fama.repouso(); setTimeout(ciclo, 250); } };
    },
  },
});

/* ------------------------------------------------------------------ 6 */
cena({
  selo: "Geral · 209 torradas",
  titulo: "Nas torradas: 22 px dentro do aviso",
  nota: 'O app tem <b>151 torradas de erro</b> e 58 de sucesso. Um Fama de 22 px dentro da torrada dá o tom antes da leitura: <i>Sorrir</i> no sucesso, <i>Susto</i> no erro. Fora da torrada, nada muda na tela.',
  montar: {
    iniciar(fone, tela) {
      tela.innerHTML = `${listaFalsa(5)}
        <div class="torrada" id="tr"><span class="caixa-fama"></span><span id="tr-txt">Lance enviado!</span></div>`;
      const tr = tela.querySelector("#tr");
      const txt = tela.querySelector("#tr-txt");
      const fama = criarFama(tela.querySelector(".caixa-fama"), 22);
      let t = [];
      const limpar = () => { t.forEach(clearTimeout); t = []; };
      const mostrar = (texto, acao, cor) => {
        txt.textContent = texto;
        txt.style.color = cor;
        animate(tr, { opacity: [0, 1], y: [-14, 0] }, { duration: reduzir ? 0.15 : 0.3, ease: [0.22, 1, 0.36, 1] });
        setTimeout(() => fama[acao](), 120);
        t.push(setTimeout(() => animate(tr, { opacity: 0, y: -10 }, { duration: 0.2 }), 2300));
      };
      const ciclo = () => {
        limpar();
        mostrar("Lance enviado!", "sorrir", "var(--foreground)");
        t.push(setTimeout(() => mostrar("Seu lance foi superado.", "susto", "var(--texto-perigo)"), 3000));
        t.push(setTimeout(ciclo, 6400));
      };
      ciclo();
      return { repetir: ciclo, reiniciar: () => { limpar(); fama.repouso(); ciclo(); } };
    },
  },
});

/* ------------------------------------------------------------------ 7 */
cena({
  selo: "Charts · uma vez só",
  titulo: "Chegou ao #1",
  nota: '<i>Rir</i> é raro de propósito: só #1 nos charts, prêmio ganho, leilão vencido, meta de pré-save e fim do tutorial. <b>Tela cheia, uma vez por conquista</b> — fica guardado que o jogador já viu. Um toque fora encerra.',
  montar: {
    iniciar(fone, tela) {
      tela.innerHTML = `${listaFalsa(5)}
        <div class="festa" id="festa">
          <span class="caixa-fama"></span>
          <span class="n1">#1</span>
          <span class="q">Seu artista é o primeiro da semana</span>
        </div>`;
      const festa = tela.querySelector("#festa");
      const fama = criarFama(tela.querySelector(".caixa-fama"), 76);
      const cores = ["#957af8", "#6c4ce8", "#36d399", "#fbbf24", "#f472b6"];
      let t = [];
      const soltarConfete = () => {
        if (reduzir) return;
        for (let i = 0; i < 26; i++) {
          const c = document.createElement("span");
          c.className = "confete";
          c.style.background = cores[i % cores.length];
          c.style.left = 50 + (Math.random() * 60 - 30) + "%";
          c.style.top = "46%";
          festa.appendChild(c);
          animate(c,
            { opacity: [1, 1, 0], x: [0, (Math.random() * 180 - 90)], y: [0, 120 + Math.random() * 90], rotate: [0, Math.random() * 540 - 270] },
            { duration: 1.1 + Math.random() * 0.5, ease: "easeOut" }).finished.then(() => c.remove());
        }
      };
      const ciclo = () => {
        t.forEach(clearTimeout); t = [];
        fama.parar(); fama.repouso();
        animate(festa, { opacity: [0, 1] }, { duration: reduzir ? 0.15 : 0.3 });
        t.push(setTimeout(() => { fama.rir(); soltarConfete(); }, 260));
        t.push(setTimeout(() => animate(festa, { opacity: 0 }, { duration: 0.3 }), 3200));
        t.push(setTimeout(ciclo, 5200));
      };
      ciclo();
      return { repetir: ciclo, reiniciar: ciclo };
    },
  },
});

/* ------------------------------------------------------------------ 8 */
cena({
  selo: "Login",
  titulo: "Entrar",
  nota: 'A primeira vez que alguém vê o Fama. <i>Olhar</i> enquanto digita, <i>Susto</i> na senha errada, <i>Sorrir</i> ao entrar — e aí vai pro Início. Aqui o erro mostra o Fama <b>ao lado de um texto claro</b>, nunca sozinho.',
  montar: {
    moldura: { barra: false, abas: false },
    iniciar(fone, tela) {
      tela.innerHTML = `<div style="display:flex;flex-direction:column;gap:11px;justify-content:center;height:100%;padding:0 6px">
        <div style="display:flex;justify-content:center;margin-bottom:4px"><span class="caixa-fama"></span></div>
        <div style="text-align:center;font-weight:800;font-style:italic;text-transform:uppercase;letter-spacing:-.03em;font-size:15px">Empire <span style="color:var(--destaque)">Hub</span></div>
        <div class="campo" id="c1">jogador@empire.com</div>
        <div class="campo" id="c2">••••••••</div>
        <div id="aviso" style="font-size:10.5px;color:var(--texto-perigo);min-height:13px;text-align:center"></div>
        <button class="botao-cheio" id="entrar">Entrar</button>
      </div>`;
      const fama = criarFama(tela.querySelector(".caixa-fama"), 58);
      const c2 = tela.querySelector("#c2");
      const aviso = tela.querySelector("#aviso");
      let t = [];
      const ciclo = () => {
        t.forEach(clearTimeout); t = [];
        fama.parar(); fama.repouso();
        c2.classList.remove("erro"); aviso.textContent = "";
        t.push(setTimeout(() => fama.olhar({ laco: true }), 500));
        t.push(setTimeout(() => {
          fama.parar();
          c2.classList.add("erro");
          aviso.textContent = "Senha incorreta. Tente de novo.";
          fama.susto();
        }, 2600));
        t.push(setTimeout(() => {
          c2.classList.remove("erro"); aviso.textContent = "";
          fama.sorrir();
        }, 5000));
        t.push(setTimeout(ciclo, 7200));
      };
      tela.querySelector("#entrar").onclick = ciclo;
      ciclo();
      return { repetir: ciclo, reiniciar: ciclo };
    },
  },
});
