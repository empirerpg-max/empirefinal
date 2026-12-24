// A foto do artista de cada colocado. Sai do cadastro na hora de ler, e não na
// apuração: quem trocar a foto de perfil aparece com a nova sem reapurar.
import { semAcentoMaiusculo } from "../chartsD1/artistas";
import { principais, unificarGrafia } from "./apuracao";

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
