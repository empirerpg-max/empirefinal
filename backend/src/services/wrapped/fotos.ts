// A foto do artista de cada colocado. Sai do cadastro na hora de ler, e não na
// apuração: quem trocar a foto de perfil aparece com a nova sem reapurar.
import { semAcentoMaiusculo } from "../chartsD1/artistas";
import { fixImg } from "../chartsD1/formato";
import { principais, unificarGrafia } from "./apuracao";
import type { AnoDoArtista } from "./individual";

/** `rotulo` é "Artista" ou "Artista - Título"; `fotos` vem de `carregarFotos`. */
export function buscadorDeFotos(fotos: ReadonlyMap<string, string>): (rotulo: string) => string | null {
  const porChave = new Map([...fotos].map(([nome, foto]) => [semAcentoMaiusculo(nome), foto]));
  const cadastrados = new Set(porChave.keys());
  return (rotulo) => {
    for (const nome of [unificarGrafia(rotulo), ...principais(rotulo, cadastrados)]) {
      const foto = porChave.get(semAcentoMaiusculo(nome));
      if (foto) return foto;
    }
    return null;
  };
}

/**
 * Obra sem capa no catálogo usa a foto do artista, como nos charts. É na
 * leitura: capa ou foto nova aparece sem reapurar.
 */
export function comCapas(ano: AnoDoArtista, fotoDe: (rotulo: string) => string | null): AnoDoArtista {
  const completar = <T extends { titulo: string; capa: string }>(o: T): T => ({
    ...o,
    capa: o.capa || fixImg(fotoDe(o.titulo) ?? fotoDe(ano.rotulo) ?? "") || "",
  });
  // Ano gravado antes de 26/12 não tem a história: as telas dela só não aparecem.
  return {
    ...ano,
    top: ano.top.map(completar),
    maiores: ano.maiores.map(completar),
    albuns: ano.albuns?.map(completar),
    primeira: ano.primeira && completar(ano.primeira),
    anos: ano.anos?.map(completar),
    parcerias: ano.parcerias?.map((p) => ({ ...completar(p), foto: fotoDe(p.nome) })),
    vizinho: ano.vizinho && { ...ano.vizinho, foto: fotoDe(ano.vizinho.rotulo) },
  };
}
