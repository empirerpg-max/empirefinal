// O detector do unslop precisa de teste porque a regra dele é uma regex, e regex erra calada.
// Na fase 7 a primeira versão (por ARQUIVO) deu 10 falsos positivos num só arquivo de 12 — achava
// que `streamError &&` e `publicasError ?` não eram leitura do estado. Estes testes fixam os dois
// lados: pega o padrão de verdade E não acusa quem trata o erro.
import { describe, expect, test } from "bun:test";
import { caixaAltaEspacada, erroEngolido, erroViraVazio, placeholderSemRotulo } from "./unslop-detector";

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

describe("placeholder como único rótulo", () => {
  test("acusa input só com placeholder", () => {
    const { ler, lista } = comArquivos({ "G.tsx": `<input type="text" placeholder="Pesquisar" value={b} />` });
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

  test("não acusa input sem placeholder nenhum", () => {
    const { ler, lista } = comArquivos({ "I.tsx": `<input type="file" onChange={x} />` });
    expect(placeholderSemRotulo(ler, lista)).toEqual([]);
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
