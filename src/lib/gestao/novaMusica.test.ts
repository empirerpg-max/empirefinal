import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  OPCOES_CHART,
  TIPOS_MUSICA,
  TIPOS_SINGLE,
  acharDuplicata,
  exigeFoco,
  montarPayload,
  montarResumo,
  ERRO_ENVIO_PADRAO,
  stripArtistPrefix,
  subirArquivos,
  validarNovaMusica,
  type Enviador,
} from "./novaMusica";

test("as 3 opções de chart são as mesmas da tela de hoje, na mesma ordem", () => {
  const fonte = readFileSync("src/components/EmpirePlay/Gestao.tsx", "utf8");
  for (const o of OPCOES_CHART) expect(fonte).toContain(`value: "${o.value}"`);
  expect(OPCOES_CHART.map((o) => o.key)).toEqual(["a", "b", "c"]);
});

test("TIPOS_SINGLE e TIPOS_MUSICA são os mesmos da tela de hoje", () => {
  const fonte = readFileSync("src/components/EmpirePlay/Gestao.tsx", "utf8");
  for (const t of [...TIPOS_SINGLE, ...TIPOS_MUSICA]) expect(fonte).toContain(`"${t}"`);
  expect(TIPOS_SINGLE[0]).toBe("LEAD SINGLE");
  expect(TIPOS_MUSICA).toEqual(["SOLO", "PARCERIA", "DUETO", "CONJUNTO"]);
});

test("stripArtistPrefix tira o nome do artista colado no título", () => {
  expect(stripArtistPrefix("Taylor Swift - Anti-Hero", "Taylor Swift")).toBe("Anti-Hero");
  expect(stripArtistPrefix("Anti-Hero", "Taylor Swift")).toBe("Anti-Hero");
});

test("acharDuplicata só avisa em Lançamento Novo, e casa por título contido", () => {
  const cat = [{ id: "1", title: "Anti Hero", artist: "Taylor Swift" }];
  expect(acharDuplicata(OPCOES_CHART[0].value, "anti hero!", "Taylor Swift", cat)?.id).toBe("1");
  expect(acharDuplicata(OPCOES_CHART[0].value, "Anti Hero (Remix)", "Taylor Swift", cat)?.id).toBe("1");
  expect(acharDuplicata(OPCOES_CHART[1].value, "anti hero!", "Taylor Swift", cat)).toBeNull();
  expect(acharDuplicata(OPCOES_CHART[0].value, "an", "Taylor Swift", cat)).toBeNull();
  expect(acharDuplicata(OPCOES_CHART[0].value, "Anti Hero", "Outro Artista", cat)).toBeNull();
});

// Decisão do dono, 15/12: "o de duplicata poderia só retomar informando qual música existe,
// mas não deveria ser impeditivo". A tela de hoje APAGA a pontuação em vez de trocá-la por
// espaço, então "Anti-Hero" virava "antihero" e nunca casava com "Anti Hero" do catálogo —
// o aviso não aparecia justamente no caso que ele foi criado para pegar. Aqui a pontuação
// vira espaço. É a única divergência proposital em relação à tela de hoje, e ela só faz o
// aviso APARECER mais; nada passa a barrar o jogador.
test("hífen contra espaço casa: o aviso aparece", () => {
  const cat = [{ id: "1", title: "Anti Hero", artist: "Taylor Swift" }];
  expect(acharDuplicata(OPCOES_CHART[0].value, "Anti-Hero", "Taylor Swift", cat)?.id).toBe("1");
  expect(acharDuplicata(OPCOES_CHART[0].value, "Anti.Hero!", "Taylor Swift", cat)?.id).toBe("1");
});

test("duplicata avisa, nunca impede de publicar", () => {
  const f = { artista: "Taylor Swift", titulo: "Anti-Hero", tipoSingle: "LEAD SINGLE",
    tipoMusica: "SOLO", opcaoChart: OPCOES_CHART[0].value, foco: "Global", referencia: null,
    participantes: [], letra: "", dataAntiga: "", capaUrl: "", mediaUrl: "" };
  const cat = [{ id: "1", title: "Anti Hero", artist: "Taylor Swift" }];
  expect(acharDuplicata(f.opcaoChart, f.titulo, f.artista, cat)).not.toBeNull();
  expect(validarNovaMusica(f)).toBeNull();
});

test("valida na mesma ordem e com as mesmas frases da tela de hoje", () => {
  const base = { artista: "", titulo: "", tipoSingle: "LEAD SINGLE", tipoMusica: "SOLO",
    opcaoChart: OPCOES_CHART[0].value, foco: "", referencia: null, participantes: [],
    letra: "", dataAntiga: "", capaUrl: "", mediaUrl: "" };
  expect(validarNovaMusica(base)).toBe("Selecione ou informe o Artista Responsável.");
  expect(validarNovaMusica({ ...base, artista: "T" })).toBe("Informe o Título da Música.");
  expect(validarNovaMusica({ ...base, artista: "T", titulo: "A" })).toBe("Escolha o foco do lançamento.");
  expect(validarNovaMusica({ ...base, artista: "T", titulo: "A", foco: "Global" })).toBeNull();
});

test("substituir e vincular exigem a música de referência", () => {
  const f = { artista: "T", titulo: "A", tipoSingle: "LEAD SINGLE", tipoMusica: "SOLO",
    opcaoChart: OPCOES_CHART[1].value, foco: "", referencia: null, participantes: [],
    letra: "", dataAntiga: "", capaUrl: "", mediaUrl: "" };
  expect(validarNovaMusica(f)).toBe("Selecione qual música existente essa opção se refere.");
  expect(exigeFoco(OPCOES_CHART[1].value)).toBe(false);
});

test("o payload leva o título já limpo e o nome completo", () => {
  const p = montarPayload({ artista: "Taylor Swift", titulo: "Taylor Swift - Anti-Hero",
    tipoSingle: "LEAD SINGLE", tipoMusica: "SOLO", opcaoChart: OPCOES_CHART[0].value,
    foco: "Global", referencia: null, participantes: ["", " Ed "], letra: " ",
    dataAntiga: "", capaUrl: "c", mediaUrl: "m" }, { nome: "Jogador", id: "7" });
  expect(p.nomeMusica).toBe("Anti-Hero");
  expect(p.tituloMusica).toBe("Taylor Swift - Anti-Hero");
  expect(p.participantes).toEqual(["Ed"]);
  expect(p.letra).toBe("");
  expect(p).not.toHaveProperty("dataLancamento");
});

test("material antigo manda a data; sem data, o campo nem vai", () => {
  const base = { artista: "T", titulo: "A", tipoSingle: "LEAD SINGLE", tipoMusica: "SOLO",
    opcaoChart: OPCOES_CHART[0].value, foco: "Global", referencia: null, participantes: [],
    letra: "", capaUrl: "", mediaUrl: "" };
  expect(montarPayload({ ...base, dataAntiga: "2020-01-02" }, { nome: "J", id: "1" }).dataLancamento).toBe("2020-01-02");
  expect(validarNovaMusica({ ...base, dataAntiga: "" })).toBeNull();
});

test("o resumo do duplo aviso traz os mesmos rótulos da tela de hoje", () => {
  const r = montarResumo({ artista: "Taylor Swift", titulo: "Anti-Hero", tipoSingle: "LEAD SINGLE",
    tipoMusica: "SOLO", opcaoChart: OPCOES_CHART[0].value, foco: "Global", referencia: null,
    participantes: ["Ed"], letra: "", dataAntiga: "", capaUrl: "", mediaUrl: "" });
  expect(r.map((i) => i.label)).toEqual(["Artista Responsável", "Título", "Tipo de Single",
    "Tipo de Música", "Objetivo no Chart", "Foco do lançamento", "Participantes"]);
  expect(r[1].valor).toBe("Taylor Swift - Anti-Hero");
});

// ---- subirArquivos ---------------------------------------------------------------------------
const CAPA = () => new File(["x"], "a.jpg", { type: "image/jpeg" });
const AUDIO = () => new File(["x"], "a.mp3", { type: "audio/mpeg" });
const base = { capa: null, media: null, linkMedia: "", artista: "Fulano", nomeMusica: "Anti-Hero", referencia: null };

function enviadorFalso(falhaEm: string | null = null, erro: string | null = null) {
  const chamadas: { pasta: string; nome: string }[] = [];
  const enviar: Enviador = async (_f, pasta, nome, aoAndar) => {
    chamadas.push({ pasta, nome });
    aoAndar({ pct: 0, gravando: false });
    aoAndar({ pct: 50, gravando: false });
    aoAndar({ pct: 100, gravando: true });
    if (pasta === falhaEm) return { url: null, erro };
    return { url: `https://drive/${pasta}`, erro: null };
  };
  return { enviar, chamadas };
}

test("subirArquivos: capa e áudio vão pras pastas certas, com os nomes certos", async () => {
  const { enviar, chamadas } = enviadorFalso();
  const r = await subirArquivos({ ...base, capa: CAPA(), media: AUDIO() }, enviar);
  expect(r).toEqual({ capaUrl: "https://drive/musica", mediaUrl: "https://drive/musicaAudio" });
  expect(chamadas.map((c) => c.pasta)).toEqual(["musica", "musicaAudio"]);
  expect(chamadas[0].nome).toMatch(/^CAPA_Fulano_Anti-Hero_\d+\.jpg$/);
  expect(chamadas[1].nome).toMatch(/^AUDIO_Fulano_Anti-Hero_\d+$/);
});

test("subirArquivos: só o link colado vira a mediaUrl, sem enviar nada", async () => {
  const { enviar, chamadas } = enviadorFalso();
  const r = await subirArquivos({ ...base, linkMedia: "  https://youtu.be/x  " }, enviar);
  expect(r).toEqual({ capaUrl: "", mediaUrl: "https://youtu.be/x" });
  expect(chamadas).toHaveLength(0);
});

test("subirArquivos: arquivo de áudio novo vence o link colado", async () => {
  const { enviar } = enviadorFalso();
  const r = await subirArquivos({ ...base, media: AUDIO(), linkMedia: "https://youtu.be/x" }, enviar);
  expect(r).toEqual({ capaUrl: "", mediaUrl: "https://drive/musicaAudio" });
});

test("subirArquivos: sem arquivo nenhum mantém capa e áudio da referência", async () => {
  const { enviar, chamadas } = enviadorFalso();
  const referencia = { id: "1", title: "t", artist: "a", capaUrl: "https://c", audioUrl: "https://a" };
  const r = await subirArquivos({ ...base, referencia }, enviar);
  expect(r).toEqual({ capaUrl: "https://c", mediaUrl: "https://a" });
  expect(chamadas).toHaveLength(0);
});

test("subirArquivos: capa falha → erro e o áudio NÃO é enviado", async () => {
  const { enviar, chamadas } = enviadorFalso("musica", "Drive cheio");
  const r = await subirArquivos({ ...base, capa: CAPA(), media: AUDIO() }, enviar);
  expect(r).toEqual({ erro: "Drive cheio" });
  expect(chamadas.map((c) => c.pasta)).toEqual(["musica"]);
});

test("subirArquivos: áudio falha → erro", async () => {
  const { enviar, chamadas } = enviadorFalso("musicaAudio", "Arquivo grande demais");
  const r = await subirArquivos({ ...base, capa: CAPA(), media: AUDIO() }, enviar);
  expect(r).toEqual({ erro: "Arquivo grande demais" });
  expect(chamadas).toHaveLength(2);
});

test("subirArquivos: erro sem mensagem usa a frase da tela de hoje", async () => {
  const { enviar } = enviadorFalso("musica", null);
  const r = await subirArquivos({ ...base, capa: CAPA() }, enviar);
  expect(r).toEqual({ erro: ERRO_ENVIO_PADRAO });
  expect(ERRO_ENVIO_PADRAO).toBe(
    "Não foi possível enviar o arquivo pro Drive (tentativas esgotadas). Tente novamente — se o arquivo for grande, uma conexão mais estável pode ajudar.",
  );
});

test("subirArquivos: a barra é uma só, a capa vai até 50 e nunca diminui", async () => {
  const { enviar } = enviadorFalso();
  const vistos: { rotulo: string; pct: number }[] = [];
  await subirArquivos({ ...base, capa: CAPA(), media: AUDIO() }, enviar, (e) => vistos.push(e));
  const daCapa = vistos.filter((v) => v.rotulo === "Enviando a capa").map((v) => v.pct);
  const doAudio = vistos.filter((v) => v.rotulo === "Enviando o áudio").map((v) => v.pct);
  expect(daCapa.length).toBeGreaterThan(0);
  expect(Math.max(...daCapa)).toBeLessThanOrEqual(50);
  expect(Math.min(...doAudio)).toBeGreaterThanOrEqual(50);
  const todos = vistos.map((v) => v.pct);
  for (let i = 1; i < todos.length; i++) expect(todos[i]).toBeGreaterThanOrEqual(todos[i - 1]);
  expect(todos[todos.length - 1]).toBe(100);
});
