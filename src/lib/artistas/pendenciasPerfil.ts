import { lerPerfilArtista } from "@/lib/api";

export type PendenciaPerfil = { nome: string; faltando: string[] };

/**
 * Artistas (do espelho D1) sem nacionalidade ou sem estilo principal, com o
 * que falta. Usado pelo aviso da Gestão e pelo "Pra fazer hoje" do Início.
 * Nomes repetidos/vazios são ignorados; artista fora do espelho ou com
 * leitura falhando não entra.
 */
export async function pendenciasPerfil(nomes: string[]): Promise<PendenciaPerfil[]> {
  const unicos = [...new Set(nomes.map((a) => a.trim()).filter(Boolean))];
  const r = await Promise.all(
    unicos.map((nome) =>
      lerPerfilArtista(nome)
        .then((p): PendenciaPerfil | null => {
          // Fora do espelho (ainda não importado): sem aviso.
          if (!p) return null;
          const faltando = [!p.pais?.trim() && "nacionalidade", !p.generoPrincipal?.trim() && "estilo"].filter(
            (x): x is string => !!x,
          );
          return faltando.length ? { nome: p.nome || nome, faltando } : null;
        })
        .catch(() => null),
    ),
  );
  return r.filter((x): x is PendenciaPerfil => !!x);
}
