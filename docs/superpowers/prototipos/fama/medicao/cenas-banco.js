const MODO = new URLSearchParams(location.search).get("modo") || "parado";
cena({
  selo: "banco", titulo: "Topo", nota: "medição",
  montar: { iniciar(fone, tela) {
    tela.innerHTML = listaFalsa(6);
    if (MODO === "spinner") {
      const sp = document.createElement("div");
      sp.style.cssText = "position:absolute;left:50%;top:50%;width:18px;height:18px;margin:-9px;border:2px solid #333;border-top-color:#957af8;border-radius:999px;animation:gira 1s linear infinite";
      const st = document.createElement("style"); st.textContent = "@keyframes gira{to{transform:rotate(360deg)}}";
      document.head.appendChild(st); tela.appendChild(sp); return {};
    }
    const fama = criarFama(fone.querySelector(".fama-topo"), MODO === "carregando" ? 54 : 22);
    if (MODO === "parado") return {};
    if (MODO === "carregando") { fama.olhar({ laco: true }); return {}; }
    if (MODO === "dormir") { fama.dormir(); return {}; }
    if (MODO === "reacao") { const c = () => { fama.rir(); setTimeout(c, 2100); }; c(); return {}; }
    const ciclo = () => {
      fama.olhar({ vertical: true });
      setTimeout(() => fama.piscar(), 2600);
      setTimeout(ciclo, 4000 + Math.random() * 4000);
    };
    ciclo();
    return {};
  } },
});
