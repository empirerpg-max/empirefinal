// Os relâmpagos: os prêmios que não ganham vídeo completo na cerimônia, só com
// o vencedor. O vencedor, o número e o clipe saem da apuração; aqui só se
// escolhe a ordem e se diz, em poucas palavras, o que cada prêmio mede.
import type { ItemComVideo } from "../categoria/Categoria";
import { daCategoria } from "../categoria/dados";

export interface Bloco {
  titulo: string;
  /** Tirado do nome de cada prêmio: a cartela já disse. */
  sufixo: string;
  /** `entra`: em que segundo do trecho o cartaz começa, quando o vencedor só aparece bem mais adiante. */
  premios: Array<[categoria: string, mede: string, entra?: number]>;
}

export interface Premio { categoria: string; nome: string; mede: string; valor: number; unidade: string }
export interface Cartaz { item: ItemComVideo; premios: Premio[]; entra: number }

export const BLOCOS: Record<string, Bloco> = {
  "lado-a": {
    titulo: "Lado A",
    sufixo: " do Lado A",
    premios: [
      ["Estouro no Apple Music do Lado A", "A melhor primeira semana de um single no Apple Music"],
      ["Estouro no Spotify do Lado A", "Melhor primeira semana de um single"],
      ["Estouro no YouTube do Lado A", "Melhor primeira semana de um clipe"],
      ["Estouro Geral do Lado A", "Spotify e Apple Music somados"],
      ["Crush do Lado A", "A música que mais pontuou no Apple Music"],
      ["No Repeat do Lado A", "O álbum que mais pontuou no Billboard 200"],
      ["Chiclete do Lado A", "A mais ouvida no Spotify"],
      ["Melhor Semana do Lado A", "A maior semana de streams"],
      ["Parou Tudo do Lado A", "O clipe que mais pontuou no YouTube"],
    ],
  },
  "lado-b": {
    titulo: "Lado B",
    sufixo: " do Lado B",
    premios: [
      ["Estouro no Apple Music do Lado B", "A melhor primeira semana de um single no Apple Music"],
      ["Estouro no Spotify do Lado B", "Melhor primeira semana de um single"],
      ["Estouro no YouTube do Lado B", "Melhor primeira semana de um clipe"],
      ["Estouro Geral do Lado B", "Spotify e Apple Music somados"],
      ["No Repeat do Lado B", "O álbum que mais pontuou no Billboard 200"],
      ["Chiclete do Lado B", "A mais ouvida no Spotify"],
      ["Crush do Lado B", "A música que mais pontuou no Apple Music"],
      ["Parou Tudo do Lado B", "O clipe que mais pontuou no YouTube"],
      ["Melhor Semana do Lado B", "A maior semana de streams de uma música", 14.4],
    ],
  },
  estreias: {
    titulo: "Estreias e catálogo",
    sufixo: "",
    premios: [
      ["Melhor Estreia no Apple Music", "A melhor primeira semana de um single", 11.5],
      ["Maior Permanência no Hot 100", "Semanas somadas de todas as músicas do artista"],
      ["Melhor Estreia no Spotify", "Melhor primeira semana de um single", 16],
      ["Melhor Estreia no YouTube", "Melhor primeira semana de um clipe"],
      ["Melhor Estreia em Streaming", "Spotify e Apple Music somados"],
      ["Maior Catálogo do Billboard 200", "Mais álbuns diferentes no chart"],
      ["Maior Permanência em Álbuns", "Semanas somadas no Billboard 200"],
      ["Rainha do Billboard 200", "Mais álbuns lançados em 2026 no chart"],
      ["Maior Catálogo do Hot 100", "Mais músicas diferentes no chart"],
    ],
  },
  recordes: {
    titulo: "Recordes",
    sufixo: "",
    premios: [
      ["Maior Salto", "Quantas posições a música subiu no Hot 100 em uma semana"],
      ["Melhor Semana de um Álbum", "A maior semana de vendas no Billboard 200"],
      ["Música Mais Ouvida do Apple Music", "Streams somados no ano", 12.5],
      ["Álbum Mais Vendido", "Vendas somadas no Billboard 200 em 2026", 12],
      ["Música Mais Ouvida do Spotify", "A mais ouvida do ano"],
      ["Vídeo Mais Visto do YouTube", "O mais visto do ano"],
      ["Música Mais Vendida em Digital Sales", "A mais vendida do ano"],
    ],
  },
  plataformas: {
    titulo: "Plataformas",
    sufixo: "",
    premios: [
      ["Artista do Apple Music no Ano", "As cinco melhores corridas no chart"],
      ["Artista de Álbuns do Ano", "As cinco melhores corridas no Billboard 200"],
      ["Música do Apple Music no Ano", "A música que mais pontuou no chart", 20],
      ["Artista do Spotify no Ano", "As cinco melhores corridas no chart"],
      ["Artista do YouTube no Ano", "As cinco melhores corridas no chart"],
      ["Artista de Digital Sales no Ano", "As cinco melhores corridas no chart"],
      ["Música do Spotify no Ano", "A música que mais pontuou no chart"],
      ["Música de Digital Sales no Ano", "A música que mais pontuou no chart"],
    ],
  },
};

/** Um cartaz por vencedor: quem levou vários prêmios do bloco aparece uma vez, com todos. */
export function cartazesDoBloco(bloco: Bloco): Cartaz[] {
  const saem: Cartaz[] = [];
  for (const [categoria, mede, entra = 0] of bloco.premios) {
    const dados = daCategoria(categoria);
    const item = dados.itens.find((i) => i.pos === 1);
    if (!item) throw new Error(`${categoria} não tem vencedor`);
    const premio = { categoria, nome: categoria.replace(bloco.sufixo, ""), mede, valor: item.valor, unidade: dados.unidade };
    const mesmo = saem.find((c) => c.item.rotulo === item.rotulo);
    if (mesmo) mesmo.premios.push(premio);
    else saem.push({ item, premios: [premio], entra });
  }
  return saem;
}

export const dadosDoRelampago = (nome: string) => ({ titulo: BLOCOS[nome]!.titulo, cartazes: cartazesDoBloco(BLOCOS[nome]!) });
