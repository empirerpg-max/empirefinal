// Prévia do lançamento (fase 1 da velocidade do fórum): a lista do fórum já tem título, artista, capa e data de cada
// tópico. Levar isso junto quando a página abre faz o cabeçalho aparecer NA HORA do toque, sem esqueleto, enquanto a
// rede traz o resto (comentários, faixas, link tocável).
//
// Regra: a prévia só repete o que a lista realmente trouxe — nada de inventar link, código único ou semanas no chart.
// Se o campo não existe na lista, ele não entra, e o cabeçalho continua mostrando "sem" até o tópico chegar.
import type { TopicoLista } from "./lista";

/** Mesmos nomes de campo que um tópico da planilha tem, só com menos coisas: `dadosDaMidia` lê os dois do mesmo jeito. */
export type PreviaLancamento = {
  titulo: string;
  /** Artista cru (é o `artistaPrincipal` de `dadosDaMidia`: prêmio e "dono do lançamento" usam ele). */
  artista: string;
  /** Nome(s) para mostrar. */
  displayArtists: string;
  capa: string | null;
  /** Data de lançamento como a lista mostra ("12/11/2026"). */
  data: string | null;
  /** Só vídeo. */
  tipo_video?: string;
  /** Só vídeo (Likes); música e álbum nunca mostram nota. */
  nota?: string;
};

export function previaDaLista(t: TopicoLista): PreviaLancamento {
  return {
    titulo: t.titulo,
    artista: t.artistaBase || t.artista,
    displayArtists: t.artista,
    capa: t.capa,
    data: t.lancadoEm,
    ...(t.tipo === "video" && t.tipoVideo ? { tipo_video: t.tipoVideo } : {}),
    ...(t.tipo === "video" && t.notaLikes ? { nota: t.notaLikes } : {}),
  };
}
