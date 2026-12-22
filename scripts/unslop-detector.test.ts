// O detector do unslop precisa de teste porque a regra dele é uma regex, e regex erra calada.
// Na fase 7 a primeira versão (por ARQUIVO) deu 10 falsos positivos num só arquivo de 12 — achava
// que `streamError &&` e `publicasError ?` não eram leitura do estado. Estes testes fixam os dois
// lados: pega o padrão de verdade E não acusa quem trata o erro.
import { describe, expect, test } from "bun:test";
import { botaoSemNome, caixaAltaEspacada, erroEngolido, erroViraVazio, fimDaAbertura, placeholderSemRotulo, regra6 } from "./unslop-detector";

const comArquivos = (arquivos: Record<string, string>) => ({
  ler: (rel: string) => arquivos[rel] ?? "",
  lista: Object.keys(arquivos),
});

describe('erro gravado e nunca mostrado ("erro vira vazio")', () => {
  test("acusa LoadState que grava status error e nunca o compara", () => {
    const { ler, lista } = comArquivos({
      "A.tsx": `type L<T> = { status: "error" } | { status: "ok"; data: T };
        .catch(() => setSalvos({ status: "error" }));
        if (salvos.status === "loading") return <Spinner />;
        return <p>Nenhuma faixa salva ainda</p>;`,
    });
    expect(erroViraVazio(ler, lista)).toEqual([{ arquivo: "A.tsx", estado: 'status: "error"', motivo: "load-state" }]);
  });

  test("não acusa quem compara com error para desenhar", () => {
    const { ler, lista } = comArquivos({
      "B.tsx": `.catch(() => setSalvos({ status: "error" }));
        if (salvos.status === "error") return <LoadErrorState onRetry={carregar} />;`,
    });
    expect(erroViraVazio(ler, lista)).toEqual([]);
  });

  test("não acusa quem usa case error num switch", () => {
    const { ler, lista } = comArquivos({
      "C.tsx": `setX({ status: "error" });
        switch (x.status) { case "error": return <Falhou />; }`,
    });
    expect(erroViraVazio(ler, lista)).toEqual([]);
  });

  test("acusa booleano de erro que ninguém lê", () => {
    const { ler, lista } = comArquivos({
      "D.tsx": `const [erroAntigas, setErroAntigas] = useState(false);
        .catch(() => setErroAntigas(true));
        return <p>Nada por aqui</p>;`,
    });
    expect(erroViraVazio(ler, lista)).toEqual([{ arquivo: "D.tsx", estado: "erroAntigas", motivo: "booleano" }]);
  });

  test.each([
    ["em inglês, lido com &&", `const [streamError, setStreamError] = useState(false);
      onError={() => setStreamError(true)}
      {streamError && <Falhou />}`],
    ["em inglês, lido com ?", `const [publicasError, setPublicasError] = useState(false);
      .catch(() => setPublicasError(true))
      {publicasError ? <LoadErrorState onRetry={load} /> : <Lista />}`],
    ["em português, lido com if", `const [erro, setErro] = useState(false);
      .catch(() => setErro(true))
      if (erro) return <LoadErrorState compacto onRetry={carregar} />;`],
    ["lido só dentro de um objeto", `const [audioError, setAudioError] = useState(false);
      setAudioError(true);
      registrar({ erroAudio: audioError ? detalhe : null });`],
  ])("não acusa booleano %s", (_nome, codigo) => {
    const { ler, lista } = comArquivos({ "E.tsx": codigo });
    expect(erroViraVazio(ler, lista)).toEqual([]);
  });

  test("conta cada estado separado no mesmo arquivo", () => {
    const { ler, lista } = comArquivos({
      "F.tsx": `const [erroA, setErroA] = useState(false);
        const [erroB, setErroB] = useState(false);
        setErroA(true); setErroB(true);
        {erroB && <Falhou />}`,
    });
    expect(erroViraVazio(ler, lista).map((e) => e.estado)).toEqual(["erroA"]);
  });
});

describe("ler a abertura de uma tag JSX", () => {
  test("não para no > da seta de uma arrow function", () => {
    // Foi este o erro que escondeu a maior parte dos achados até 15/12: `<input[^>]*>` para no
    // `>` de `(e) =>` e devolve meia tag, então um placeholder depois do onChange some.
    const txt = `<input onChange={(e) => set(e.target.value)} placeholder="Nome" />`;
    expect(txt.slice(0, fimDaAbertura(txt, 0) + 1)).toBe(txt);
  });

  test("não para no > dentro de uma string", () => {
    const txt = `<input placeholder="a > b" />`;
    expect(txt.slice(0, fimDaAbertura(txt, 0) + 1)).toBe(txt);
  });
});

describe("placeholder como único rótulo", () => {
  test("acusa input só com placeholder", () => {
    const { ler, lista } = comArquivos({ "G.tsx": `<input type="text" placeholder="Pesquisar" value={b} />` });
    expect(placeholderSemRotulo(ler, lista)).toHaveLength(1);
  });

  test("acusa mesmo com um onChange antes do placeholder", () => {
    const { ler, lista } = comArquivos({ "G2.tsx": `<input onChange={(e) => setX(e.target.value)} placeholder="Pesquisar" />` });
    expect(placeholderSemRotulo(ler, lista)).toHaveLength(1);
  });

  test.each([
    ["aria-label", `<input placeholder="Pesquisar" aria-label="Pesquisar na lista" />`],
    ["aria-labelledby", `<input placeholder="Pesquisar" aria-labelledby="t1" />`],
    ["id (que um <label htmlFor> pode citar)", `<input id="busca" placeholder="Pesquisar" />`],
  ])("não acusa input com %s", (_nome, codigo) => {
    const { ler, lista } = comArquivos({ "H.tsx": codigo });
    expect(placeholderSemRotulo(ler, lista)).toEqual([]);
  });

  test("não acusa input dentro de <label> com texto", () => {
    const { ler, lista } = comArquivos({
      "H2.tsx": `<label className="grid gap-1.5"><span>Manchete</span><input placeholder="Manchete impactante..." /></label>`,
    });
    expect(placeholderSemRotulo(ler, lista)).toEqual([]);
  });

  test("volta a acusar depois que o label fechou", () => {
    const { ler, lista } = comArquivos({
      "H3.tsx": `<label><span>A</span><input placeholder="a" /></label><input placeholder="b" />`,
    });
    expect(placeholderSemRotulo(ler, lista)).toHaveLength(1);
  });

  test("não acusa input sem placeholder nenhum", () => {
    const { ler, lista } = comArquivos({ "I.tsx": `<input type="file" onChange={x} />` });
    expect(placeholderSemRotulo(ler, lista)).toEqual([]);
  });
});

describe("botão só com ícone e sem nome", () => {
  test("acusa, e marca que age", () => {
    const { ler, lista } = comArquivos({ "N.tsx": `<button onClick={enviar}><Send className="size-4" /></button>` });
    expect(botaoSemNome(ler, lista)).toEqual([{ arquivo: "N.tsx", icone: "Send", age: true }]);
  });

  test("acusa mesmo com uma arrow function no onClick", () => {
    const { ler, lista } = comArquivos({ "N2.tsx": `<button onClick={() => vai(1)}><ChevronLeft /></button>` });
    expect(botaoSemNome(ler, lista)).toHaveLength(1);
  });

  test("marca age: false quando o botão não faz nada", () => {
    const { ler, lista } = comArquivos({ "N3.tsx": `<button className="py-2"><Grid3x3 /></button>` });
    expect(botaoSemNome(ler, lista)[0].age).toBe(false);
  });

  test.each([
    ["aria-label", `<button aria-label="Enviar" onClick={x}><Send /></button>`],
    ["title", `<button title="Enviar" onClick={x}><Send /></button>`],
    ["texto junto do ícone", `<button onClick={x}><Send /> Enviar</button>`],
    ["texto antes do ícone, numa expressão", `<button onClick={x}>{salvando ? "Salvando..." : "Publicar"} <Send /></button>`],
    ["rótulo dinâmico", `<button onClick={x}><Indicador ativa={a} /><Rotulo>{nome}</Rotulo></button>`],
    ["sr-only", `<button onClick={x}><Send /><span className="sr-only">Enviar</span></button>`],
  ])("não acusa botão com %s", (_nome, codigo) => {
    const { ler, lista } = comArquivos({ "O.tsx": codigo });
    expect(botaoSemNome(ler, lista)).toEqual([]);
  });

  test("não acusa botão sem ícone nenhum", () => {
    const { ler, lista } = comArquivos({ "P.tsx": `<button onClick={x}><div className="dot" /></button>` });
    expect(botaoSemNome(ler, lista)).toEqual([]);
  });
});

describe("caixa alta espaçada", () => {
  test("conta nas duas ordens e ignora quem tem só um dos dois", () => {
    const { ler, lista } = comArquivos({
      "J.tsx": `<p className="text-xs uppercase tracking-widest">A</p>
        <p className="tracking-wide font-bold uppercase">B</p>
        <p className="uppercase">C</p>
        <p className="tracking-tight">D</p>`,
    });
    expect(caixaAltaEspacada(ler, lista)).toEqual({ "J.tsx": 2 });
  });
});

describe("erro engolido", () => {
  test("acusa catch cujo corpo é só console", () => {
    const { ler, lista } = comArquivos({
      "K.tsx": `try { const l = await buscar(id); } catch (err) { console.error("[X] falhou:", err); }`,
    });
    expect(erroEngolido(ler, lista)).toEqual({ "K.tsx": 1 });
  });

  test("não acusa catch que grava estado junto do console", () => {
    const { ler, lista } = comArquivos({
      "L.tsx": `catch (err) { console.error("[X] falhou:", err); setErroLeitura(true); }`,
    });
    expect(erroEngolido(ler, lista)).toEqual({});
  });

  test("não acusa catch que trata sem console nenhum", () => {
    const { ler, lista } = comArquivos({ "M.tsx": `catch { setErro(true); }` });
    expect(erroEngolido(ler, lista)).toEqual({});
  });
});

test("regra 6: interpolação que pode imprimir undefined em texto visível", () => {
  // acusa
  expect(regra6(`<p>{\`\${a} • Álbum \${f.album}\`}</p>`)).toHaveLength(1);
  expect(regra6(`<b>{faixa?.album}</b>`)).toHaveLength(1);
  // não acusa quem trata certo
  expect(regra6(`<p>{f.album ? \`Álbum \${f.album}\` : ""}</p>`)).toHaveLength(0);
  expect(regra6(`<p>{\`\${a} • Álbum \${f.album ?? "—"}\`}</p>`)).toHaveLength(0);
  expect(regra6(`<p>{f.album && \`Álbum \${f.album}\`}</p>`)).toHaveLength(0);
  // não acusa fora de texto visível
  expect(regra6(`<img src={\`\${base}/\${f.album}\`} />`)).toHaveLength(0);
});

test("regra 6: prop de componente com texto também conta; classe e tag nativa não", () => {
  expect(regra6(`<Linha apoio={\`\${a} • Álbum \${f.album}\`} />`)).toHaveLength(1);
  expect(regra6(`<Linha apoio={f.album ? \`\${a} • Álbum \${f.album}\` : a} />`)).toHaveLength(0);
  expect(regra6(`<Linha className={\`flex gap-2 \${f.cor}\`} />`)).toHaveLength(0);
  expect(regra6(`<Linha key={\`item \${f.id}\`} />`)).toHaveLength(0);
  expect(regra6(`<img alt={\`Capa \${f.album}\`} />`)).toHaveLength(0);
});

test("regra 6: pega o texto que vem depois de um elemento irmão", () => {
  expect(regra6(`<p><b>{t}</b> · {faixa?.album}.</p>`)).toHaveLength(1);
  expect(regra6(`<p><b>{t}</b> · {faixa?.album ?? ""}.</p>`)).toHaveLength(0);
});
