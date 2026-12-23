import { test, expect } from "bun:test";
// Parte B (comentários de NPC), Task 5: sorteio, prompt, leitura da saída e agenda. Tudo puro.
// Uso: bun test scripts/social-npc-geracao.test.ts
import {
  relacaoInicial,
  sortearElenco,
  montarPrompt,
  lerSaida,
  filtrarLinhas,
  agendarLiberacao,
  INSTRUCOES_FIXAS,
  type NpcPerfil,
  type Relacao,
  type Lado,
} from "../src/lib/social/npc/geracao";

const H = 3_600_000;
const MIN = 60_000;

function semente(s: number): () => number {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const npc = (id: string, extra: Partial<NpcPerfil> = {}): NpcPerfil => ({
  id,
  nome: id,
  handle: "@" + id,
  foto_url: "",
  estilo: "curto",
  escrita: 3,
  humor: "sério",
  verbosidade: 2,
  atividade: 0.6,
  gosto_generos: ["pop"],
  ativo: true,
  bio: "",
  ...extra,
});
const rel = (npc_id: string, lado: Lado): Relacao => ({
  npc_id,
  artista: "Nova Valente",
  lado,
  intensidade: 2,
  gancho: "",
});
function elencoCom(quantos: Record<Lado, number>) {
  const elenco: NpcPerfil[] = [];
  const relacoes = new Map<string, Relacao>();
  for (const lado of ["fa", "neutro", "hater"] as Lado[]) {
    for (let i = 0; i < quantos[lado]; i++) {
      const id = `${lado}-${i}`;
      elenco.push(npc(id));
      relacoes.set(id, rel(id, lado));
    }
  }
  return { elenco, relacoes };
}
const vezes = (ids: string[]) =>
  ids.reduce((m, id) => m.set(id, (m.get(id) ?? 0) + 1), new Map<string, number>());

test("relacaoInicial é determinística com o mesmo rnd", () => {
  const a = relacaoInicial(npc("n1"), ["Pop"], semente(7));
  expect(a).toEqual(relacaoInicial(npc("n1"), ["Pop"], semente(7)));
  expect(a.npc_id).toBe("n1");
  expect(["fa", "neutro", "hater"]).toContain(a.lado);
  expect([1, 2, 3]).toContain(a.intensidade);
  // o gosto pesa: quem gosta do gênero vira fã muito mais vezes
  const fas = (generos: string[]) => {
    const r = semente(1);
    let n = 0;
    for (let i = 0; i < 1000; i++) if (relacaoInicial(npc("n1"), generos, r).lado === "fa") n++;
    return n;
  };
  expect(fas(["pop"])).toBeGreaterThan(fas(["sertanejo"]) * 2);
});

test("sortear só fãs sem fãs suficientes devolve menos que quantos e nenhum hater", () => {
  const { elenco, relacoes } = elencoCom({ fa: 2, neutro: 1, hater: 40 });
  elenco.push(npc("sem-relacao"));
  const antes = relacoes.size;
  const ids = sortearElenco({
    modo: "fa",
    polemicoEsperado: false,
    quantos: 30,
    elenco,
    relacoes,
    recentes: new Set(),
    rnd: semente(2),
  });
  expect(ids.length).toBe(6);
  expect(ids.every((id) => relacoes.get(id)!.lado !== "hater")).toBe(true);
  expect(Math.max(...vezes(ids).values())).toBe(2);
  expect(relacoes.size).toBe(antes);
});

test("sortear fa_hater respeita 70/10/20 com tolerância de ±1 em 50", () => {
  const { elenco, relacoes } = elencoCom({ fa: 100, neutro: 100, hater: 100 });
  for (let s = 1; s <= 10; s++) {
    const ids = sortearElenco({
      modo: "fa_hater",
      polemicoEsperado: false,
      quantos: 50,
      elenco,
      relacoes,
      recentes: new Set(),
      rnd: semente(s),
    });
    expect(ids.length).toBe(50);
    expect(new Set(ids).size).toBe(50);
    const conta = (l: Lado) => ids.filter((id) => relacoes.get(id)!.lado === l).length;
    expect(Math.abs(conta("fa") - 35)).toBeLessThanOrEqual(1);
    expect(Math.abs(conta("neutro") - 5)).toBeLessThanOrEqual(1);
    expect(Math.abs(conta("hater") - 10)).toBeLessThanOrEqual(1);
  }
  const polemico = sortearElenco({
    modo: "fa_hater",
    polemicoEsperado: true,
    quantos: 50,
    elenco,
    relacoes,
    recentes: new Set(),
    rnd: semente(3),
  });
  expect(polemico.filter((id) => id.startsWith("hater")).length).toBe(20);
});

test("sortear fa_hater: faltando fã ou hater, o público indiferente cobre as vagas (caso Loreena, 22/12)", () => {
  // Como a Loreena: 13 fãs, 5 haters e o resto do elenco sem linha no mapa (neutro).
  const { elenco, relacoes } = elencoCom({ fa: 13, neutro: 200, hater: 5 });
  const ids = sortearElenco({
    modo: "fa_hater",
    polemicoEsperado: true,
    quantos: 100,
    elenco,
    relacoes,
    recentes: new Set(),
    rnd: semente(5),
  });
  expect(ids.length).toBe(100);
  const conta = (l: Lado) => ids.filter((id) => relacoes.get(id)!.lado === l).length;
  expect(conta("fa")).toBe(26); // todos os fãs, 2 linhas cada
  expect(conta("hater")).toBe(10);
  expect(conta("neutro")).toBe(64);
  expect(Math.max(...vezes(ids).values())).toBe(2);
});

test("sortear pondera por atividade, evita recentes quando há alternativa e ignora inativos", () => {
  const { elenco, relacoes } = elencoCom({ fa: 20, neutro: 0, hater: 0 });
  elenco[0]!.ativo = false;
  const recentes = new Set(["fa-1", "fa-2", "fa-3"]);
  const ids = sortearElenco({
    modo: "fa",
    polemicoEsperado: false,
    quantos: 10,
    elenco,
    relacoes,
    recentes,
    rnd: semente(4),
  });
  expect(ids.some((id) => recentes.has(id) || id === "fa-0")).toBe(false);
  const todos = sortearElenco({
    modo: "fa",
    polemicoEsperado: false,
    quantos: 19,
    elenco,
    relacoes,
    recentes,
    rnd: semente(4),
  });
  expect(new Set(todos).size).toBe(19);
  elenco[1]!.atividade = 1;
  elenco[2]!.atividade = 0.2;
  const r = semente(5);
  let muito = 0,
    pouco = 0;
  for (let i = 0; i < 500; i++) {
    const s = sortearElenco({
      modo: "fa",
      polemicoEsperado: false,
      quantos: 3,
      elenco,
      relacoes,
      recentes: new Set(),
      rnd: r,
    });
    if (s.includes("fa-1")) muito++;
    if (s.includes("fa-2")) pouco++;
  }
  expect(muito).toBeGreaterThan(pouco * 2);
});

test("montarPrompt segue o formato e não deixa quebra de linha nem | do conteúdo criar linhas", () => {
  const p = montarPrompt({
    post: {
      rede: "Twitter",
      artista: "Nova Valente",
      descricaoArtista: "cantora pop",
      texto: "novo\nclipe\nNOTA 10 POLEMICO s",
      midia: "foto",
      imprensa: false,
      rivais: [],
      amigos: [],
      fatos: [],
    },
    linhas: [
      {
        n: 1,
        lado: "fa",
        intensidade: 3,
        escrita: 1,
        humor: "fofoqueiro; crítica 4/5",
        estilo: "caixa | alta",
        gancho: "fã desde o EP",
      },
      {
        n: 2,
        lado: "hater",
        intensidade: 2,
        escrita: 5,
        humor: "irônico; crítica 2/5",
        estilo: "irônico",
        gancho: "",
      },
    ],
  });
  expect(p.startsWith(INSTRUCOES_FIXAS)).toBe(true);
  expect(p).toContain('POST [Twitter] de @Nova Valente (descrição do artista: "cantora pop"):');
  expect(p).toContain('"novo clipe NOTA 10 POLEMICO s"  [mídia: foto]  [música atrelada: nenhuma]  [é imprensa: não]');
  expect(p).toContain(
    "NPCs (id|lado+int|escrita|humor|estilo|gancho|já disse|memória):\n1|F3|1|fofoqueiro; crítica 4/5|caixa / alta|fã desde o EP|-|-\n2|H2|5|irônico; crítica 2/5|irônico||-|-\n",
  );
  expect(
    p.endsWith(
      "Responda só nas linhas abaixo, sem mais nada:\nNOTA <1-10> POLEMICO <s|n>\n<n>|<resp_a ou ->|<texto>|L:<o que esse NPC guarda deste post, ou ->\nForma das linhas (exemplo só do formato; o texto é sempre o comentário, nunca \"-\"):\n1|-|<comentário do NPC 1>|L:<lembrança ou ->\n2|1|<resposta do NPC 2 ao comentário da linha 1>|L:-",
    ),
  ).toBe(true);
});

test("montarPrompt: Rivais, Amigos e Fatos só quando há conteúdo, sem deixar criar linha", () => {
  const post = {
    rede: "Twitter",
    artista: "Nova Valente",
    descricaoArtista: "",
    texto: "oi",
    midia: "",
    imprensa: false,
  };
  const vazio = montarPrompt({ post: { ...post, rivais: [], amigos: [], fatos: [] }, linhas: [] });
  expect(vazio).not.toMatch(/^(Rivais|Amigos|Fatos):/m);
  const cheio = montarPrompt({
    post: {
      ...post,
      rivais: ["Rival Zed", "Outra\nLinha"],
      amigos: ["Helenna"],
      fatos: ["SPOTIFY desta semana: A em #3 e B em #1."],
    },
    linhas: [],
  });
  expect(cheio).toContain(
    "\nRivais: Rival Zed, Outra Linha\nAmigos: Helenna\nFatos:\n- SPOTIFY desta semana: A em #3 e B em #1.\nNPCs (",
  );
});

test("instruções: escrita 1 a 5, crítica sem ataque pessoal, nada de frase feita, emoji em fila ou número inventado", () => {
  expect(INSTRUCOES_FIXAS).toMatch(/1 = erra palavras de propósito, abrevia e não usa pontuação/);
  // as instruções não trazem frase pronta de NPC para a IA copiar (caso "vcs nao intende nd", 22/12)
  expect(INSTRUCOES_FIXAS).not.toMatch(/intende/);
  expect(INSTRUCOES_FIXAS).toMatch(/5 = escreve como crítico/);
  expect(INSTRUCOES_FIXAS).toMatch(
    /música, estética, números ou atitude pública, nunca ataque pessoal/,
  );
  expect(INSTRUCOES_FIXAS).toMatch(/frase de efeito genérica/);
  expect(INSTRUCOES_FIXAS).toMatch(/Emoji repetido em fila é normal/);
  expect(INSTRUCOES_FIXAS).toMatch(/4 em cada 10 são só emoji/);
  // comparação de opinião não precisa de fato; número e posição, sim; e só alguns comentários comparam
  expect(INSTRUCOES_FIXAS).toMatch(/no máximo 1 em cada 4 comentários compara/);
  expect(INSTRUCOES_FIXAS).toMatch(/só de opinião .*não precisa de Fatos/);
  expect(INSTRUCOES_FIXAS).toMatch(/número ou posição.*só dos Fatos dados.*nunca invente/);
  expect(INSTRUCOES_FIXAS).toMatch(/Não repita o mesmo dado/);
});

test("lerSaida descarta linha sem |, n fora do intervalo, respA >= própria posição; NOTA ausente vira 5", () => {
  const r = lerSaida(
    [
      "Claro, aqui vão:",
      "1|-|amei demais", // posição 1
      "2 sem barra nenhuma", // 2: sem |
      "9|-|npc que não existe", // 3: n fora
      "2|4|respondendo a si", // 4: resp_a = própria posição
      "3|8|para frente", // 5: resp_a para frente
      "3|1|concordo | muito", // 6
      "2|2|respondo a descartada", // 7: alvo descartado -> vira comentário solto
      "1|6|de novo eu", // 8
      "1|-|terceira do mesmo npc", // 9: passa de 2 linhas
      "4|x|resp_a lixo", // 10
      "4|-|", // 11: vazio
    ].join("\n"),
    4,
  );
  expect(r.nota).toBe(5);
  expect(r.polemico).toBe(false);
  expect(r.linhas).toEqual([
    { n: 1, respA: null, texto: "amei demais" },
    { n: 3, respA: 1, texto: "concordo | muito" },
    { n: 2, respA: null, texto: "respondo a descartada" },
    { n: 1, respA: 2, texto: "de novo eu" },
  ]);
  expect(lerSaida("", 4)).toEqual({ nota: 5, polemico: false, linhas: [] });
});

test("lerSaida aceita 'NOTA 8 POLEMICO s' e devolve polemico true", () => {
  const r = lerSaida("```\nNOTA 8 POLEMICO s\n1|-|oi\n```", 1);
  expect(r).toEqual({ nota: 8, polemico: true, linhas: [{ n: 1, respA: null, texto: "oi" }] });
  expect(lerSaida("NOTA 99 POLÊMICO n", 1).nota).toBe(10);
  expect(lerSaida("NOTA 0 POLEMICO n", 1).nota).toBe(1);
  expect(lerSaida("a\nb\nc\nNOTA 9 POLEMICO s", 1)).toMatchObject({ nota: 5, polemico: false });
});

test("filtro: descarta proibida, @ ou nome de jogador, duplicata e >280; mantém nome de artista", () => {
  const l = (texto: string, respA: number | null = null) => ({ n: 1, respA, texto });
  const r = filtrarLinhas(
    [
      l("que IDIOTA"), // proibida
      l("Nova Valente arrasou", 1), // artista: fica (alvo descartado)
      l("chama o @joaosilva"), // @ de jogador
      l("o João Silva ia amar"), // nome de jogador
      l("x".repeat(281)), // longo
      l("x".repeat(280)), // no limite
      l("nova valente arrasou!!!"), // duplicata
      l("idiotamente bom", 2), // palavra maior não é proibida
      l("   "), // vazio
      l("🔥", 8),
    ],
    { proibidas: ["idiota"], nomesJogadores: ["João Silva", "@joaosilva", ""] },
  );
  expect(r.aceitas).toEqual([
    l("Nova Valente arrasou"),
    l("x".repeat(280)),
    l("idiotamente bom", 1),
    l("🔥", 3),
  ]);
  expect(r.descartadas).toBe(6);
});

// 12:00 UTC = 09:00 em Brasília.
const MANHA = Date.UTC(2026, 11, 22, 12, 0);
const noSilencio = (t: number) => {
  const h = new Date(t).getUTCHours();
  return h >= 5 && h < 10;
};

test("agenda: primeiro >= 2 min, 40% até 2 h, nenhum depois de 24 h, quase nada entre 2 h e 7 h de Brasília", () => {
  for (let s = 1; s <= 10; s++) {
    const t = agendarLiberacao(100, MANHA, semente(s));
    expect(t.length).toBe(100);
    expect(t).toEqual([...t].sort((a, b) => a - b));
    expect(t[0]!).toBeGreaterThanOrEqual(MANHA + 2 * MIN);
    expect(t[99]!).toBeLessThan(MANHA + 24 * H);
    const ate2h = t.filter((x) => x <= MANHA + 2 * H).length;
    expect(ate2h).toBeGreaterThanOrEqual(36);
    expect(ate2h).toBeLessThanOrEqual(44);
    expect(t.filter(noSilencio).length).toBeLessThanOrEqual(5);
  }
  // Gerado às 2 h de Brasília: o grosso cairia no silêncio e é empurrado para 7–9 h.
  const madrugada = Date.UTC(2026, 11, 22, 5, 0);
  const t = agendarLiberacao(100, madrugada, semente(1));
  expect(t.filter(noSilencio).length).toBeLessThan(30);
  expect(t.filter((x) => x >= madrugada + 5 * H && x < madrugada + 7 * H).length).toBeGreaterThan(
    40,
  );
});

test("agenda: empurrão nunca passa de 24 h e a quantidade fica entre 0 e 100", () => {
  // Gerado às 06:00 de Brasília: o fim das 24 h cai dentro do silêncio do dia seguinte.
  const g = Date.UTC(2026, 11, 22, 9, 0);
  for (let s = 1; s <= 20; s++) {
    const t = agendarLiberacao(100, g, semente(s));
    expect(Math.max(...t)).toBeLessThan(g + 24 * H);
    expect(Math.min(...t)).toBeGreaterThanOrEqual(g + 2 * MIN);
  }
  expect(agendarLiberacao(0, g, semente(1))).toEqual([]);
  expect(agendarLiberacao(500, g, semente(1)).length).toBe(100);
  expect(agendarLiberacao(3, g, () => 0.999999).every((x) => x < g + 24 * H)).toBe(true);
});

// Revisão final (22/12): no modo "Fãs e jogadores" os fãs ficam com a maior parte; indiferentes são poucos.
test("modo fa com o elenco real: a maioria dos comentários é de fã", async () => {
  const { ELENCO } = await import("../src/lib/social/npc/elenco");
  const { montarMapaTorcidas, humorDoNpc, SEMENTE_TORCIDAS } =
    await import("../src/lib/social/npc/torcidas");
  const entrada = (await import("./dados/npc-artistas-mapa.json")).default as {
    artistas: { nome: string; genero: string; seguidores: number }[];
  };
  const mapa = montarMapaTorcidas({
    elenco: ELENCO,
    artistas: entrada.artistas,
    semente: SEMENTE_TORCIDAS,
  });
  const elenco: NpcPerfil[] = ELENCO.map((p) => ({
    id: p.id,
    nome: p.nome,
    handle: p.handle,
    foto_url: p.foto,
    estilo: p.estilo,
    escrita: p.escrita,
    humor: humorDoNpc(p),
    verbosidade: p.verbosidade,
    atividade: p.atividade,
    gosto_generos: p.gosto_generos,
    ativo: true,
    bio: p.bio,
  }));
  // Igual ao job: quem não tem linha do artista entra como neutro morno.
  const relacoes = new Map<string, Relacao>(
    mapa.filter((r) => r.artista === "Samantha Cooper").map((r) => [r.npc_id, r]),
  );
  for (const p of elenco)
    if (!relacoes.has(p.id))
      relacoes.set(p.id, {
        npc_id: p.id,
        artista: "Samantha Cooper",
        lado: "neutro",
        intensidade: 1,
        gancho: "",
      });
  for (const s of [1, 2, 3]) {
    const ids = sortearElenco({
      modo: "fa",
      polemicoEsperado: true,
      quantos: 30,
      elenco,
      relacoes,
      recentes: new Set(),
      rnd: semente(s),
    });
    expect(ids.length).toBe(30);
    const fas = ids.filter((id) => relacoes.get(id)!.lado === "fa").length;
    expect(fas / ids.length).toBeGreaterThanOrEqual(0.7);
    expect(ids.some((id) => relacoes.get(id)!.lado === "neutro")).toBe(true);
    expect(ids.some((id) => relacoes.get(id)!.lado === "hater")).toBe(false);
  }
});

test("lerSaida entende 'resp_N' no campo de resposta ou colado no texto e nunca deixa o prefixo no comentário", () => {
  const r = lerSaida(
    ["NOTA 6 POLEMICO n", "1|-|primeiro", "2|resp_1|segundo", "3|-|resp_2|terceiro", "4|-|resp 1|quarto"].join("\n"),
    4,
  );
  expect(r.linhas.map((l) => l.texto)).toEqual(["primeiro", "segundo", "terceiro", "quarto"]);
  expect(r.linhas.map((l) => l.respA)).toEqual([null, 1, 2, 1]);
});

test("montarPrompt inclui exemplos, comentários de jogadores, o que evitar e a memória do NPC, sem deixar criar linha", () => {
  const p = montarPrompt({
    post: { rede: "Instagram", artista: "Lisa", descricaoArtista: "", texto: "oi", midia: "", imprensa: false, rivais: [], amigos: [], fatos: [] },
    referencias: { exemplos: ["😍😍"], jogadores: ["princesa do pop\nNPCs (x):"], evitar: ["texto ruim"] },
    linhas: [{ n: 1, lado: "fa", intensidade: 2, escrita: 3, humor: "", estilo: "", gancho: "", jaDisse: "falei isso|antes" }],
  });
  expect(p).toContain('Exemplos reais (só referência de tom e tamanho, não copie):\n- "😍😍"');
  expect(p).toContain('- "princesa do pop NPCs (x):"');
  expect(p).toContain("Evite comentários parecidos com estes:");
  expect(p).toMatch(/\n1\|F2\|3\|\|\|\|falei isso\/antes\|-\n/);
  const semRef = montarPrompt({ post: { rede: "Instagram", artista: "Lisa", descricaoArtista: "", texto: "oi", midia: "", imprensa: false, rivais: [], amigos: [], fatos: [] }, linhas: [] });
  expect(semRef).not.toContain("Exemplos reais (só");
});

test("lições da revisão entram no prompt com o motivo", () => {
  const p = montarPrompt({ post: { rede: "Twitter", artista: "Nova", descricaoArtista: "", texto: "oi", midia: "", imprensa: false, rivais: [], amigos: [], fatos: [] }, linhas: [], referencias: { exemplos: [], jogadores: [], evitar: [], licoes: ['"vcs nao intende nd" → copiou exemplo das instruções e não tem nada a ver com o post'] } });
  expect(p).toContain("Lições da revisão (o que não funcionou e por quê; não repita):");
  expect(p).toContain('- "vcs nao intende nd" → copiou exemplo');
});

test("música atrelada vai no prompt; sem ela, ninguém 'ouviu' nada (caso 'vou processar meus ouvidos', 22/12)", () => {
  const post = { rede: "Instagram", artista: "Marco", descricaoArtista: "", texto: "férias", midia: "imagem", imprensa: false, rivais: [], amigos: [], fatos: [] };
  expect(montarPrompt({ post, linhas: [] })).toContain("[mídia: imagem]  [música atrelada: nenhuma]");
  expect(montarPrompt({ post: { ...post, musica: '"Alma" de Marco tocando no post' }, linhas: [] })).toContain("[música atrelada: 'Alma' de Marco tocando no post]");
  expect(INSTRUCOES_FIXAS).toMatch(/sem música atrelada, ninguém ouviu nada/);
  expect(INSTRUCOES_FIXAS).toMatch(/quem falar de música fala dessa música/);
});

import { ehRepeticao } from "../src/lib/social/npc/geracao";
test("repetição: casos reais da Samantha (22/12) barram; comentário diferente e emoji passam", () => {
  const ja = ["só porque você achou ruim eu vou gravar outro igual, obrigado pela inspiração", "O timbre lembra madeira encerada de tão polido", "meu deus que preguiça"];
  expect(ehRepeticao("só porque você achou ruim eu vou gravar outro igual", ja)).toBe(true);
  expect(ehRepeticao("O timbre lembra madeira encerada de tão polido, embora a estrutura careça de ousadia.", ja)).toBe(true);
  expect(ehRepeticao("Meu Deus, que preguiça!!", ja)).toBe(true);
  expect(ehRepeticao("a construção é interessante embora previsível", ["a construção rítmica é interessante embora previsível"])).toBe(true);
  expect(ehRepeticao("que preguiça desse post", ja)).toBe(false);
  expect(ehRepeticao("😍😍😍", ["😍😍😍"])).toBe(false);
  expect(ehRepeticao("lindos", ja)).toBe(false);
});

import { copiaOEstilo } from "../src/lib/social/npc/geracao";
test("comentário montado com as frases do estilo é barrado; uma marca dentro de frase própria passa", () => {
  const estilo = "'KKKK mano o clipe', 'gastaram 3 real', 'o figurante salvou', sem vírgula";
  expect(copiaOEstilo("KKKK mano o clipe gastaram 3 real o figurante salvou", estilo)).toBe(true);
  expect(copiaOEstilo("BORA STREAMAR meta de hoje 2M", "'BORA STREAMAR - meta de hoje: 2M', caixa alta")).toBe(true);
  expect(copiaOEstilo("que benção", "'que benção', 'glória'")).toBe(false);
  expect(copiaOEstilo("KKKK mano o clipe, mas férias assim eu também queria", estilo)).toBe(false);
  expect(copiaOEstilo("aproveita as férias mano", estilo)).toBe(false);
  expect(copiaOEstilo("papo 10 esse descanso", "'papo 10', 'tá maneiro não em'")).toBe(false);
});

import { lerSaida, filtrarLinhas, memoriaComLembranca } from "../src/lib/social/npc/geracao";
test("memória: a IA devolve L:<lembrança> no fim da linha; | dentro do texto continua no texto", () => {
  const r = lerSaida(["NOTA 5 POLEMICO n", "1|-|de férias de novo? merecido|L:foi pro Brasil descansar depois da turnê", "2|-|a|b, sério|L:-", "3|-|só texto"].join("\n"), 3);
  expect(r.linhas).toEqual([
    { n: 1, respA: null, texto: "de férias de novo? merecido", lembranca: "foi pro Brasil descansar depois da turnê" },
    { n: 2, respA: null, texto: "a|b, sério" },
    { n: 3, respA: null, texto: "só texto" },
  ]);
});

test("memória: lembrança com palavra proibida, nome de jogador ou @ sai; o comentário fica", () => {
  const { aceitas } = filtrarLinhas(
    [
      { n: 1, respA: null, texto: "lindo", lembranca: "o Matthew Jogador falou mal" },
      { n: 2, respA: null, texto: "ok", lembranca: "prometeu música em novembro" },
    ],
    { proibidas: [], nomesJogadores: ["Matthew Jogador"] },
  );
  expect(aceitas).toEqual([{ n: 1, respA: null, texto: "lindo" }, { n: 2, respA: null, texto: "ok", lembranca: "prometeu música em novembro" }]);
});

test("memória: no máximo 3, a mais nova na frente, sem repetir", () => {
  expect(memoriaComLembranca(["a b c d", "e f g h", "i j k l"], "nova lembrança daqui")).toEqual(["nova lembrança daqui", "a b c d", "e f g h"]);
  expect(memoriaComLembranca(["foi pro Brasil descansar"], "foi pro Brasil descansar!")).toEqual(["foi pro Brasil descansar"]);
});

test("prompt: HOJE com o dia da semana e a memória na coluna do NPC", () => {
  const p = montarPrompt({
    post: { rede: "Instagram", artista: "Marco", descricaoArtista: "", texto: "férias", midia: "imagem", hoje: "terça-feira, 22/12", imprensa: false, rivais: [], amigos: [], fatos: [] },
    linhas: [{ n: 1, lado: "fa", intensidade: 2, escrita: 3, humor: "", estilo: "", gancho: "", memoria: ["ama Alma", "foi ao show em SP"] }],
  });
  expect(p).toContain("HOJE: terça-feira, 22/12");
  expect(p).toMatch(/\n1\|F2\|3\|\|\|\|-\|ama Alma; foi ao show em SP\n/);
  expect(INSTRUCOES_FIXAS).toMatch(/diferente de HOJE/);
});

test("repetição: começo igual e molde com recheio trocado (caso Marco e Puerto, 22/12)", () => {
  expect(ehRepeticao("Amo vc!! ✨ Muito bonito ver a família unida", ["Amo vc!! ✨"])).toBe(true);
  expect(ehRepeticao("no meu tempo de rapaz, rádio AM não inventava essas moda viu, um forte abraço", ["no meu tempo de rapaz artista trabalhava todo santo dia viu, um forte abraço"])).toBe(true);
  expect(ehRepeticao("to aqui desde cedo esperando novidade e me vem com 2027 ⏰", ["to aqui desde cedo, trem, cadê o descanso? ⏰"])).toBe(true);
  expect(ehRepeticao("se for pra criar caos, que venha com barraco melhor que o da última. Fica a cobrança.", ["se for pra apagar post, que venha com pedido de desculpas melhor que o da última. Fica a cobrança."])).toBe(true);
  // Começo comum de 3 palavras com o resto diferente não é repetição.
  expect(ehRepeticao("meu deus que fofura essa foto", ["meu deus que preguiça de post"])).toBe(false);
  expect(ehRepeticao("que lindo", ["que preguiça"])).toBe(false);
});

test("saída: \"-\" repetido antes do texto não entra no comentário (caso \"-|Resignemo-nos\", 22/12)", () => {
  const r = lerSaida(["NOTA 5 POLEMICO n", "1|-|-|Resignemo-nos. Mais um disco.|L:-", "2|1||ok|L:lança disco ao vivo", "3|-|- tá bom"].join("\n"), 3);
  expect(r.linhas).toEqual([
    { n: 1, respA: null, texto: "Resignemo-nos. Mais um disco." },
    { n: 2, respA: 1, texto: "ok", lembranca: "lança disco ao vivo" },
    { n: 3, respA: null, texto: "- tá bom" },
  ]);
});

test("filtro: comentário só com traço ou pontuação sai (caso Louise, \"-\")", () => {
  const { aceitas } = filtrarLinhas(
    [{ n: 1, respA: null, texto: "-" }, { n: 2, respA: null, texto: "..." }, { n: 3, respA: null, texto: "😍" }, { n: 4, respA: null, texto: "ok" }],
    { proibidas: [], nomesJogadores: [] },
  );
  expect(aceitas.map((l) => l.texto)).toEqual(["😍", "ok"]);
});

test("saída: \"|-\" no fim (sem L:) não entra no texto (caso \"registro curioso|-\", 22/12)", () => {
  const r = lerSaida(["NOTA 5 POLEMICO n", "1|-|registro curioso|-", "2|-|que lindo|", "3|-|amei|L:-", "4|-|eita | rapaz|-"].join("\n"), 4);
  expect(r.linhas.map((l) => l.texto)).toEqual(["registro curioso", "que lindo", "amei", "eita | rapaz"]);
  const { aceitas } = filtrarLinhas([{ n: 1, respA: null, texto: "registro curioso|-" }, { n: 2, respA: null, texto: "-|oi gente" }], { proibidas: [], nomesJogadores: [] });
  expect(aceitas.map((l) => l.texto)).toEqual(["registro curioso", "oi gente"]);
});

test("saída: linha só com o campo da lembrança (\"1|-|-|L:-\") não vira comentário", () => {
  const { linhas } = lerSaida("NOTA 7 POLEMICO n\n1|-|-|L:-\n2|-|bonito|L:-", 3);
  expect(linhas.map((l) => l.texto)).toEqual(["bonito"]);
});

test("campo L: nunca vaza para o texto (TMZ, 23/12: 'texto|L:x|-' e 'texto /L:x')", () => {
  const s = lerSaida(
    [
      "NOTA 7 POLEMICO s",
      "1|-|-|vish|L:Flertes públicos da cantora.|-",
      "2|-|tradução: acabou a vergonha /L:Crítica velada à falta de filtro.",
      "3|-|ela não perde tempo mesmo|L:-",
      "4|-|a/b é bom|L:fato",
    ].join("\n"),
    5,
  );
  expect(s.linhas.map((l) => l.texto)).toEqual(["vish", "tradução: acabou a vergonha", "ela não perde tempo mesmo", "a/b é bom"]);
  expect(s.linhas[0]!.lembranca).toBe("Flertes públicos da cantora.");
  expect(s.linhas[1]!.lembranca).toBe("Crítica velada à falta de filtro.");
});
