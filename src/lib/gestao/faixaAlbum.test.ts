import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { ERRO_ENVIO_PADRAO, TIPOS_MUSICA, type Enviador } from "./novaMusica";
import {
  TIPOS_MUSICA_FAIXA,
  TIPOS_SINGLE_FAIXA,
  exigeFoco,
  filtrarFaixas,
  mensagemPosPublicacao,
  montarPayload,
  montarResumo,
  subirArquivosFaixa,
  validarFaixaAlbum,
  valoresDaFaixa,
  MAX_PARTICIPANTES,
  type FaixaPendente,
  type FormularioFaixa,
} from "./faixaAlbum";

const MODAL = readFileSync("src/components/EmpirePlay/LancarFaixaAlbumModal.tsx", "utf8");

const faixa = (mais: Partial<FaixaPendente> = {}): FaixaPendente => ({
  musicaRowIndex: 12,
  titulo: "Track 1",
  album: "Álbum Azul",
  tipoSingleAtual: "",
  tipoMusicaAtual: "",
  audioUrl: "https://drive/antigo",
  capaUrl: "https://drive/capa-antiga",
  letra: "",
  participantes: [],
  codigoUnico: "EMP011",
  ...mais,
});

const form = (mais: Partial<FormularioFaixa> = {}): FormularioFaixa => ({
  artista: "Fulano",
  faixa: faixa(),
  tipoSingle: "TRACKLIST ALBUM",
  tipoMusica: "SOLO",
  participantes: [""],
  letra: "",
  foco: "",
  focoTravado: null,
  capa: null,
  audio: null,
  linkAudio: "",
  ...mais,
});

const CAPA = () => new File(["x"], "a.jpg", { type: "image/jpeg" });
const AUDIO = () => new File(["x"], "a.mp3", { type: "audio/mpeg" });

/** As strings de uma constante `const NOME = [...]` do modal de hoje, na ordem em que estão. */
function listaDoModal(nome: string): string[] {
  const bloco = MODAL.match(new RegExp(`const ${nome} = \\[([^\\]]*)\\]`));
  if (!bloco) throw new Error(`não achei ${nome} no modal`);
  return [...bloco[1].matchAll(/"([^"]*)"/g)].map((m) => m[1]);
}

test("as 12 opções de tipo de single, na ordem do modal de hoje, TRACKLIST ALBUM primeiro", () => {
  expect([...TIPOS_SINGLE_FAIXA]).toEqual([
    "TRACKLIST ALBUM",
    "LEAD SINGLE",
    "PRÉ-ALBUM",
    "AVULSO",
    "PÓS-ALBUM",
    "PÓS-ALBUM REMIX",
    "SOUNDTRACK",
    "PROMOCIONAL",
    "REMIX",
    "PRÉ-ALBUM REMIX",
    "LEAD SINGLE REMIX",
    "INTERLUDE",
  ]);
  expect([...TIPOS_SINGLE_FAIXA]).toEqual(listaDoModal("TIPOS_SINGLE_FAIXA"));
  expect(TIPOS_MUSICA_FAIXA).toBe(TIPOS_MUSICA);
  expect([...TIPOS_MUSICA_FAIXA]).toEqual(listaDoModal("TIPOS_MUSICA_FAIXA"));
});

test("valoresDaFaixa preenche com o que a faixa tem; sem nada, os padrões do modal de hoje", () => {
  const cheia = faixa({ tipoSingleAtual: "REMIX", tipoMusicaAtual: "DUETO", participantes: ["Ed", "Ana"] });
  expect(valoresDaFaixa(cheia)).toEqual({ tipoSingle: "REMIX", tipoMusica: "DUETO", participantes: ["Ed", "Ana"] });
  // Cópia: mexer nos campos não pode alterar a faixa lida da lista.
  expect(valoresDaFaixa(cheia).participantes).not.toBe(cheia.participantes);
  expect(valoresDaFaixa(faixa())).toEqual({ tipoSingle: "LEAD SINGLE", tipoMusica: "SOLO", participantes: [""] });
  expect(MODAL).toContain('setTipoSingle(f.tipoSingleAtual || "LEAD SINGLE")');
  expect(MODAL).toContain('setTipoMusica(f.tipoMusicaAtual || "SOLO")');
  expect(MODAL).toContain('setParticipantes(f.participantes.length > 0 ? f.participantes : [""])');
  expect(MODAL).toContain(`participantes.length < ${MAX_PARTICIPANTES} &&`);
});

test("filtrarFaixas casa por título OU por álbum, sem acento e sem maiúscula", () => {
  const faixas = [
    faixa({ musicaRowIndex: 1, titulo: "Coração", album: "Noite" }),
    faixa({ musicaRowIndex: 2, titulo: "Outra", album: "Verão Sem Fim" }),
    faixa({ musicaRowIndex: 3, titulo: "Nada", album: "Mais" }),
  ];
  const linhas = (busca: string) => filtrarFaixas(faixas, busca).map((f) => f.musicaRowIndex);
  expect(linhas("CORACAO")).toEqual([1]);
  expect(linhas("  verao ")).toEqual([2]);
  expect(linhas("Verão")).toEqual([2]);
  expect(linhas("xyz")).toEqual([]);
});

test("filtrarFaixas com busca vazia devolve tudo", () => {
  const faixas = [faixa({ musicaRowIndex: 1 }), faixa({ musicaRowIndex: 2 })];
  expect(filtrarFaixas(faixas, "")).toEqual(faixas);
  expect(filtrarFaixas(faixas, "   ")).toEqual(faixas);
});

test("exigeFoco: tipo ≠ TRACKLIST ALBUM e sem foco travado", () => {
  expect(exigeFoco("LEAD SINGLE", null)).toBe(true);
  expect(exigeFoco("TRACKLIST ALBUM", null)).toBe(false);
  expect(exigeFoco("LEAD SINGLE", "Brasil")).toBe(false);
});

test("validarFaixaAlbum: sem faixa escolhida, 'Escolha a faixa.'", () => {
  expect(validarFaixaAlbum(form({ faixa: null }))).toBe("Escolha a faixa.");
  expect(validarFaixaAlbum(form())).toBeNull();
});

test("validarFaixaAlbum: exige foco → 'Escolha o foco do lançamento.'", () => {
  expect(validarFaixaAlbum(form({ tipoSingle: "LEAD SINGLE" }))).toBe(
    "Escolha o foco do lançamento.",
  );
  expect(validarFaixaAlbum(form({ tipoSingle: "LEAD SINGLE", foco: "Brasil" }))).toBeNull();
  expect(validarFaixaAlbum(form({ tipoSingle: "LEAD SINGLE", focoTravado: "Brasil" }))).toBeNull();
  expect(MODAL).toContain('"Escolha o foco do lançamento."');
});

const POST = (f: FormularioFaixa, urls: { capaUrl?: string; audioUrl?: string } = {}) =>
  montarPayload(f, "Jogador", "7", urls);

// A paridade lá embaixo compara só os NOMES das chaves; aqui, cada campo com o seu valor.
test("montarPayload põe cada valor no seu campo, com e sem arquivo novo", () => {
  const f = form({
    tipoSingle: "LEAD SINGLE",
    tipoMusica: "DUETO",
    participantes: ["Ed"],
    letra: "  primeiro verso\n",
  });
  const semArquivo = {
    musicaRowIndex: 12,
    titulo: "Track 1",
    codigoUnico: "EMP011",
    nomeJogador: "Jogador",
    jogadorId: "7",
    tipoSingle: "LEAD SINGLE",
    tipoMusica: "DUETO",
    participantes: ["Ed"],
    letra: "  primeiro verso\n",
  };
  expect(POST(f)).toEqual(semArquivo);
  expect(
    POST({ ...f, capa: CAPA(), audio: AUDIO() }, { capaUrl: "https://c", audioUrl: "https://a" }),
  ).toEqual({
    ...semArquivo,
    capaUrl: "https://c",
    audioUrl: "https://a",
  });
});

// Review Focus 5: a pessoa preenche os participantes e volta o tipo para SOLO.
test("montarPayload manda participantes [] quando o tipo de música é SOLO", () => {
  expect(POST(form({ tipoMusica: "SOLO", participantes: ["Ed", "Ana"] })).participantes).toEqual(
    [],
  );
  expect(POST(form({ tipoMusica: "PARCERIA", participantes: ["Ed"] })).participantes).toEqual([
    "Ed",
  ]);
});

test("montarPayload filtra vazios e corta em 5 participantes", () => {
  const participantes = ["", "A", "   ", "B", "C", "D", "E", "F"];
  expect(POST(form({ tipoMusica: "CONJUNTO", participantes })).participantes).toEqual([
    "A",
    "B",
    "C",
    "D",
    "E",
  ]);
});

test("montarPayload NÃO manda capaUrl nem audioUrl quando não há arquivo novo", () => {
  const p = POST(form());
  expect(p).not.toHaveProperty("capaUrl");
  expect(p).not.toHaveProperty("audioUrl");
  const vazias = POST(form(), { capaUrl: "", audioUrl: "" });
  expect(vazias).not.toHaveProperty("capaUrl");
  expect(vazias).not.toHaveProperty("audioUrl");
  const novas = POST(form(), { capaUrl: "https://c", audioUrl: "https://a" });
  expect(novas.capaUrl).toBe("https://c");
  expect(novas.audioUrl).toBe("https://a");
});

test("montarPayload manda audioUrl do link só quando ele difere do áudio que a faixa já tem", () => {
  expect(POST(form({ linkAudio: " https://drive/antigo " }))).not.toHaveProperty("audioUrl");
  expect(POST(form({ linkAudio: "   " }))).not.toHaveProperty("audioUrl");
  expect(POST(form({ linkAudio: "  https://youtu.be/x " })).audioUrl).toBe("https://youtu.be/x");
  // Com arquivo escolhido, o link não vale: quem manda é a URL que o envio devolveu.
  const comArquivo = form({ audio: AUDIO(), linkAudio: "https://youtu.be/x" });
  expect(POST(comArquivo, { audioUrl: "https://drive/novo" }).audioUrl).toBe("https://drive/novo");
  expect(POST(comArquivo)).not.toHaveProperty("audioUrl");
});

// Review Focus 4: dois álbuns do mesmo artista com uma "Track 1" cada.
test("montarPayload anda por musicaRowIndex, mesmo com títulos iguais", () => {
  const a = POST(form({ faixa: faixa({ musicaRowIndex: 40, album: "Um" }) }));
  const b = POST(form({ faixa: faixa({ musicaRowIndex: 41, album: "Dois" }) }));
  expect(a.musicaRowIndex).toBe(40);
  expect(b.musicaRowIndex).toBe(41);
  expect([a.titulo, b.titulo]).toEqual(["Track 1", "Track 1"]);
});

test("montarPayload manda o Código único vazio como veio, sem inventar um (igual ao modal)", () => {
  expect(POST(form({ faixa: faixa({ codigoUnico: "" }) })).codigoUnico).toBe("");
});

test("montarResumo lista faixa, álbum, artista, tipos, foco e participantes", () => {
  const r = montarResumo(
    form({
      tipoSingle: "LEAD SINGLE",
      tipoMusica: "PARCERIA",
      foco: "GLOBAL",
      participantes: ["Ed", "", "Ana"],
    }),
  );
  expect(r).toEqual([
    { label: "Faixa", valor: "Track 1" },
    { label: "Álbum", valor: "Álbum Azul" },
    { label: "Artista", valor: "Fulano" },
    { label: "Tipo de Single", valor: "LEAD SINGLE" },
    { label: "Tipo de Música", valor: "PARCERIA" },
    { label: "Foco do lançamento", valor: "Global / sem foco" },
    { label: "Capa", valor: "A mesma" },
    { label: "Áudio", valor: "O mesmo" },
    { label: "Participantes", valor: "Ed, Ana" },
  ]);
  const rotulos = (f: FormularioFaixa) => montarResumo(f).map((i) => i.label);
  // Tracklist não tem foco; SOLO não tem participantes (o mesmo que vai no POST).
  expect(rotulos(form({ foco: "Brasil", participantes: ["Ed"] }))).toEqual([
    "Faixa",
    "Álbum",
    "Artista",
    "Tipo de Single",
    "Tipo de Música",
    "Capa",
    "Áudio",
  ]);
  // Foco já travado aparece com o valor salvo.
  const travado = montarResumo(form({ tipoSingle: "AVULSO", focoTravado: "Brasil" }));
  expect(travado.find((i) => i.label === "Foco do lançamento")?.valor).toBe("Brasil");
});

const noResumo = (label: string, mais: Partial<FormularioFaixa>) => montarResumo(form(mais)).find((i) => i.label === label)?.valor;

test("montarResumo diz que capa vai: a nova, a que a faixa já tem ou nenhuma", () => {
  expect(noResumo("Capa", { capa: CAPA() })).toBe("Nova capa");
  expect(noResumo("Capa", { capa: CAPA(), faixa: faixa({ capaUrl: "" }) })).toBe("Nova capa");
  expect(noResumo("Capa", {})).toBe("A mesma");
  expect(noResumo("Capa", { faixa: faixa({ capaUrl: "" }) })).toBe("Nenhuma");
});

test("montarResumo diz que áudio vai: arquivo, link novo, o que a faixa já tem ou nenhum", () => {
  const semAudio = faixa({ audioUrl: "" });
  expect(noResumo("Áudio", { audio: AUDIO(), linkAudio: "https://youtu.be/x" })).toBe("Arquivo novo");
  expect(noResumo("Áudio", { linkAudio: "https://youtu.be/x" })).toBe("Link novo");
  expect(noResumo("Áudio", { linkAudio: " https://youtu.be/x ", faixa: semAudio })).toBe("Link novo");
  // O campo vem preenchido com o áudio da faixa: intocado (ou apagado) não é link novo, como no POST.
  expect(noResumo("Áudio", { linkAudio: "https://drive/antigo" })).toBe("O mesmo");
  expect(noResumo("Áudio", { linkAudio: "  " })).toBe("O mesmo");
  expect(noResumo("Áudio", { faixa: semAudio })).toBe("Nenhum");
});

function enviadorFalso(falhaEm: string | null = null, erro: string | null = null) {
  const chamadas: { pasta: string; nome: string }[] = [];
  const enviar: Enviador = async (_f, pasta, nome, aoAndar) => {
    chamadas.push({ pasta, nome });
    aoAndar({ pct: 50, gravando: false });
    aoAndar({ pct: 100, gravando: true });
    if (pasta === falhaEm) return { url: null, erro };
    return { url: `https://drive/${pasta}`, erro: null };
  };
  return { enviar, chamadas };
}

test("subirArquivosFaixa devolve { erro } e não inventa URL quando o envio falha", async () => {
  const f = form({ capa: CAPA(), audio: AUDIO() });

  const naCapa = enviadorFalso("musica", "Drive cheio");
  expect(await subirArquivosFaixa(f, naCapa.enviar)).toEqual({ erro: "Drive cheio" });
  expect(naCapa.chamadas.map((c) => c.pasta)).toEqual(["musica"]);

  const noAudio = enviadorFalso("musicaAudio", "Arquivo grande demais");
  expect(await subirArquivosFaixa(f, noAudio.enviar)).toEqual({ erro: "Arquivo grande demais" });

  const semMensagem = enviadorFalso("musica", null);
  expect(await subirArquivosFaixa(f, semMensagem.enviar)).toEqual({ erro: ERRO_ENVIO_PADRAO });
});

test("subirArquivosFaixa: pastas e nomes da tela de hoje, numa barra só; sem arquivo, nada", async () => {
  const { enviar, chamadas } = enviadorFalso();
  const vistos: { rotulo: string; pct: number }[] = [];
  const r = await subirArquivosFaixa(form({ capa: CAPA(), audio: AUDIO() }), enviar, (e) =>
    vistos.push(e),
  );
  expect(r).toEqual({ capaUrl: "https://drive/musica", audioUrl: "https://drive/musicaAudio" });
  expect(chamadas.map((c) => c.pasta)).toEqual(["musica", "musicaAudio"]);
  expect(chamadas[0].nome).toMatch(/^CAPA_Fulano_Track 1_\d+\.jpg$/);
  expect(chamadas[1].nome).toMatch(/^AUDIO_Fulano_Track 1_\d+$/);
  expect(vistos.map((v) => `${v.rotulo} ${v.pct}`)).toEqual([
    "Enviando a capa 25",
    "Enviando a capa 50",
    "Enviando o áudio 75",
    "Enviando o áudio 100",
  ]);

  const nada = enviadorFalso();
  expect(await subirArquivosFaixa(form({ linkAudio: "https://youtu.be/x" }), nada.enviar)).toEqual(
    {},
  );
  expect(nada.chamadas).toHaveLength(0);
});

// ---- paridade com a tela de hoje -----------------------------------------------------------

/** Corta o texto nas vírgulas do nível de fora. */
function partes(texto: string): string[] {
  const out: string[] = [];
  let nivel = 0;
  let inicio = 0;
  for (let i = 0; i < texto.length; i++) {
    if ("([{".includes(texto[i])) nivel++;
    else if (")]}".includes(texto[i])) nivel--;
    else if (texto[i] === "," && nivel === 0) {
      out.push(texto.slice(inicio, i));
      inicio = i + 1;
    }
  }
  out.push(texto.slice(inicio));
  return out.map((p) => p.trim()).filter(Boolean);
}

/** As chaves que o `body: JSON.stringify({...})` do publicar pode mandar, inclusive as condicionais. */
function chavesDoBodyDoModal(): string[] {
  const fonte = MODAL.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  const post = fonte.indexOf('fetch("/api/gestao/faixa/publicar"');
  const marca = "body: JSON.stringify({";
  const ini = fonte.indexOf(marca, post);
  if (post < 0 || ini < 0) throw new Error("não achei o POST de publicar no modal");
  let nivel = 1;
  let fim = ini + marca.length;
  for (; fim < fonte.length && nivel > 0; fim++) {
    if (fonte[fim] === "{") nivel++;
    else if (fonte[fim] === "}") nivel--;
  }
  const chave = (entrada: string) => {
    const m = entrada.match(/^([A-Za-z_$][\w$]*)\s*(:|$)/);
    // Forma que este leitor não entende reprova em voz alta, em vez de sumir da comparação.
    if (!m) throw new Error(`entrada do body que o teste não sabe ler: ${entrada}`);
    return m[1];
  };
  return partes(fonte.slice(ini + marca.length, fim - 1)).flatMap((entrada) => {
    if (!entrada.startsWith("...")) return [chave(entrada)];
    const objetos = [...entrada.matchAll(/\{([^{}]*)\}/g)].flatMap((m) => partes(m[1]).map(chave));
    if (objetos.length === 0) throw new Error(`espalhamento que o teste não sabe ler: ${entrada}`);
    return objetos;
  });
}

test("todo campo que o modal de hoje manda no POST sai de montarPayload", () => {
  const completo = POST(form({ tipoMusica: "PARCERIA", participantes: ["Ed"], letra: "la" }), {
    capaUrl: "https://c",
    audioUrl: "https://a",
  });
  expect(new Set(chavesDoBodyDoModal())).toEqual(new Set(Object.keys(completo)));
});

const AVISO_FOCO = "Música registrada, mas o foco não foi salvo. Defina na edição.";
const AVISO_EXTRA = "Música registrada, mas os botões do tópico não foram salvos. Defina na edição.";
const SUCESSO = "Faixa lançada com sucesso!";

test("mensagemPosPublicacao: tudo gravado, ou nada a gravar, é só o sucesso", () => {
  expect(mensagemPosPublicacao({ codigoUnico: "EMP011", focoSalvo: true, extraSalvo: true })).toEqual({ sucesso: SUCESSO, aviso: null });
  expect(mensagemPosPublicacao({ codigoUnico: "", focoSalvo: null, extraSalvo: null })).toEqual({ sucesso: SUCESSO, aviso: null });
});

test("mensagemPosPublicacao: sem Código único na resposta, avisa que o foco não foi salvo", () => {
  expect(mensagemPosPublicacao({ codigoUnico: "", focoSalvo: false, extraSalvo: null })).toEqual({ sucesso: SUCESSO, aviso: AVISO_FOCO });
});

test("mensagemPosPublicacao: material extra que falha vira aviso, não silêncio", () => {
  expect(mensagemPosPublicacao({ codigoUnico: "EMP011", focoSalvo: null, extraSalvo: false }).aviso).toBe(AVISO_EXTRA);
  expect(mensagemPosPublicacao({ codigoUnico: "EMP011", focoSalvo: false, extraSalvo: false }).aviso).toBe(`${AVISO_FOCO} ${AVISO_EXTRA}`);
});

test("mensagemPosPublicacao: o aviso de ressalva do servidor é repassado inteiro", () => {
  const ressalva = "Tópico publicado, mas não achei a linha dessa faixa em EDIÇÃO CHARTS — atualize na mão.";
  expect(mensagemPosPublicacao({ codigoUnico: "EMP011", aviso: ressalva, focoSalvo: true, extraSalvo: null }).aviso).toBe(ressalva);
  expect(mensagemPosPublicacao({ codigoUnico: "EMP011", aviso: ressalva, focoSalvo: false, extraSalvo: null }).aviso).toBe(`${AVISO_FOCO} ${ressalva}`);
});
