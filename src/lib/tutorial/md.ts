// Leitor do Markdown dos tutoriais (docs/tutorial/*.md) para a tela "Como usar"
// do Beta. Puro (sem DOM): só o pedaço de Markdown que esses arquivos usam.
//
// Regras: tudo antes do primeiro "## " fica de fora; "## " abre um tema;
// "### " vira subtítulo; "- " e "1. " são itens (linhas recuadas seguintes
// continuam o item; item recuado é subitem); "> " é um bloco "Importante"
// (também dentro de item: fecha a lista e ela recomeça depois); linha em
// branco fecha o parágrafo; "---" é ignorado; "**x**" é negrito e "*x*" itálico.

export type Trecho = { texto: string; negrito?: boolean; italico?: boolean };

export type Bloco =
  | { tipo: "p"; trechos: Trecho[] }
  | {
      tipo: "lista";
      itens: Trecho[][];
      /** Lista numerada ("1. "): `inicio` é o número do 1º item (a lista recomeça depois de um "Importante"). */
      ordenada?: true;
      inicio?: number;
      /** Subitens recuados do item de cima (desenhados com recuo, logo abaixo dele). */
      aninhada?: true;
    }
  | { tipo: "importante"; trechos: Trecho[] }
  | { tipo: "sub"; titulo: string };

export type TemaTutorial = { titulo: string; blocos: Bloco[] };

/** "**negrito**", "*itálico*" e texto comum, juntando vizinhos do mesmo estilo. */
export function lerTrechos(texto: string): Trecho[] {
  const out: Trecho[] = [];
  const somar = (t: string, estilo: "negrito" | "italico" | null) => {
    if (!t) return;
    const ultimo = out[out.length - 1];
    const mesmo = ultimo && !!ultimo.negrito === (estilo === "negrito") && !!ultimo.italico === (estilo === "italico");
    if (mesmo) ultimo.texto += t;
    else out.push(estilo ? { texto: t, [estilo]: true } : { texto: t });
  };
  const re = /\*\*(.+?)\*\*|\*(.+?)\*/g;
  let i = 0;
  for (let m = re.exec(texto); m; m = re.exec(texto)) {
    somar(texto.slice(i, m.index), null);
    if (m[1] !== undefined) somar(m[1], "negrito");
    else somar(m[2], "italico");
    i = m.index + m[0].length;
  }
  somar(texto.slice(i), null);
  return out;
}

const ITEM = /^(\s*)(?:-|(\d+)\.)\s+(.*)$/;

export function lerTutorialMd(md: string): TemaTutorial[] {
  const temas: TemaTutorial[] = [];
  let tema: TemaTutorial | null = null;
  // O que está aberto: um parágrafo, um "Importante" ou uma lista (texto cru, lido no fim).
  let aberto:
    | { tipo: "p" | "importante"; linhas: string[] }
    | { tipo: "lista"; ordenada: boolean; aninhada: boolean; inicio: number; itens: string[][] }
    | null = null;

  const fechar = () => {
    if (!tema || !aberto) {
      aberto = null;
      return;
    }
    const a = aberto;
    aberto = null;
    if (a.tipo === "lista") {
      const itens = a.itens.map((l) => lerTrechos(l.join(" ")));
      const bloco: Bloco = { tipo: "lista", itens };
      if (a.ordenada) Object.assign(bloco, { ordenada: true, inicio: a.inicio });
      if (a.aninhada) Object.assign(bloco, { aninhada: true });
      tema.blocos.push(bloco);
    } else {
      tema.blocos.push({ tipo: a.tipo, trechos: lerTrechos(a.linhas.join(" ")) });
    }
  };

  for (const bruta of md.replace(/\r\n?/g, "\n").split("\n")) {
    const linha = bruta.trimEnd();
    if (linha.startsWith("## ")) {
      fechar();
      tema = { titulo: linha.slice(3).trim(), blocos: [] };
      temas.push(tema);
      continue;
    }
    if (!tema) continue;
    const limpa = linha.trim();
    if (!limpa || /^-{3,}$/.test(limpa)) {
      fechar();
      continue;
    }
    if (linha.startsWith("### ")) {
      fechar();
      tema.blocos.push({ tipo: "sub", titulo: linha.slice(4).trim() });
      continue;
    }
    if (limpa === ">" || limpa.startsWith("> ")) {
      const t = limpa.slice(1).trim();
      if (aberto?.tipo === "importante") aberto.linhas.push(t);
      else {
        fechar();
        aberto = { tipo: "importante", linhas: [t] };
      }
      continue;
    }
    const item = ITEM.exec(linha);
    if (item) {
      const aninhada = item[1].length > 0;
      const ordenada = item[2] !== undefined;
      const mesma = aberto?.tipo === "lista" && aberto.aninhada === aninhada && aberto.ordenada === ordenada;
      if (!mesma) {
        fechar();
        aberto = { tipo: "lista", ordenada, aninhada, inicio: ordenada ? Number(item[2]) : 1, itens: [] };
      }
      (aberto as { itens: string[][] }).itens.push([item[3].trim()]);
      continue;
    }
    // Continuação: do último item da lista aberta, do "Importante" ou do parágrafo.
    if (aberto?.tipo === "lista") aberto.itens[aberto.itens.length - 1].push(limpa);
    else if (aberto?.tipo === "p") aberto.linhas.push(limpa);
    else {
      fechar();
      aberto = { tipo: "p", linhas: [limpa] };
    }
  }
  fechar();
  return temas;
}
