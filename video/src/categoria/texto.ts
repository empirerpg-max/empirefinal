// O que a apuração escreve abreviado vira frase de tela.
const UNIDADES: Record<string, string> = { pts: "pontos" };
const SINGULAR: Record<string, string> = { álbuns: "álbum", músicas: "música", clipes: "clipe", semanas: "semana", posições: "posição", pontos: "ponto" };
export const unidadePorExtenso = (u: string): string => UNIDADES[u] ?? u;

/** O que se conta em cada chart: "obras" não diz nada para quem assiste. */
function obraDe(categoria: string): [um: string, varios: string] {
  if (/Álbu(m|ns)|Billboard 200/.test(categoria)) return ["álbum", "álbuns"];
  if (/Vídeo|YouTube/.test(categoria)) return ["clipe", "clipes"];
  return ["música", "músicas"];
}

/** O que a pontuação conta: pontos da corrida, semanas, posições ou bilhões de streams. */
export function unidadeDe(categoria: string): string {
  if (categoria === "Maior Salto") return "posições";
  if (categoria === "Melhor Semana de um Álbum") return "vendas";
  if (/Estreia|Estouro/.test(categoria)) return categoria.includes("YouTube") ? "views" : "streams";
  if (/Mais Ouvida|Chiclete|Melhor Semana|Os Cinco/.test(categoria)) return "streams";
  if (categoria.includes("Mais Visto")) return "views";
  if (categoria.includes("Mais Vendid")) return "vendas";
  if (categoria.includes("Permanência")) return "semanas";
  if (categoria.includes("Catálogo") || categoria.includes("Rainha")) return obraDe(categoria)[1];
  return "pts";
}

/** 3480000000 streams → "3,48" + "bilhões de streams"; 1240 pts → "1.240" + "pontos". */
export function valorNaTela(valor: number, unidade: string): { numero: string; unidade: string } {
  const nome = unidadePorExtenso(unidade);
  const br = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 6 });
  for (const [escala, um, varios] of [[1e9, "bilhão", "bilhões"], [1e6, "milhão", "milhões"]] as const)
    if (valor >= escala) {
      const n = valor / escala;
      return { numero: br(n), unidade: `${n < 2 ? um : varios} de ${nome}` };
    }
  return { numero: br(valor), unidade: valor === 1 ? (SINGULAR[nome] ?? nome) : nome };
}

/** "47 sem., 19 no top 10, 3x nº1" → ["47 semanas", "19 no top 10", "3 vezes nº 1"] */
export function detalhes(d: string, categoria = ""): string[] {
  const [um, varios] = obraDe(categoria);
  const partes = d.split(/,\s+/).filter(Boolean);
  // Com uma parcela por chart, a data não cabe na mesma linha.
  const cabem = partes.length > 2 && partes[1]!.includes(" no ") ? partes.filter((p) => !p.startsWith("semana de")) : partes;
  return cabem.map((p) =>
    p.replace(/^(\d+) sem\.?$/, (_, n) => `${n} ${n === "1" ? "semana" : "semanas"}`)
      .replace(/^(\d+) obras?$/, (_, n) => `${n} ${n === "1" ? um : varios} no chart`)
      .replace(/^(\d+)x nº\s?1$/, (_, n) => `${n} ${n === "1" ? "vez" : "vezes"} nº 1`)
      .replace(/^nº \d+$/, "$& no chart"));
}
