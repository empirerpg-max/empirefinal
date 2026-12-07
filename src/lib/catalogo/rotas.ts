// Rotas do Catálogo novo do Beta (fase 2+3, Task 2): quem vai para onde em cada versão.
//
// Regra pura (sem React): dado a versão, o caminho e a search, diz se a tela atual tem de ser trocada por
// outra (`{ to, search? }`) ou se fica (`null`). As telas de hoje do Catálogo viram o Buscar/a Biblioteca no
// Beta; quem está na versão anterior e abre uma rota nova pela URL cai na tela de hoje equivalente.
// Links que não podem quebrar (`/empire-play/forum?tab=&id=`, `/charts?tab=`) ficam nas duas versões.

export type VersaoApp = "beta" | "anterior";
export type TipoBusca = "tudo" | "musicas" | "videos" | "albuns" | "artistas";

const TIPOS: readonly TipoBusca[] = ["tudo", "musicas", "videos", "albuns", "artistas"];

/** `?tipo=` do Buscar: valor desconhecido (ou ausente) vira `"tudo"`. */
export function validarTipoBusca(v: unknown): TipoBusca {
  return typeof v === "string" && (TIPOS as readonly string[]).includes(v) ? (v as TipoBusca) : "tudo";
}

export type Destino = { to: string; search?: Record<string, string> };

const semBarraFinal = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);

export function destinoRota(
  versao: VersaoApp,
  pathname: string,
  search: Record<string, string | undefined>,
): Destino | null {
  const p = semBarraFinal(pathname);
  if (versao === "beta") {
    if (p === "/empire-play/musicas") return { to: "/empire-play/buscar", search: { tipo: "musicas" } };
    if (p === "/empire-play/videos") return { to: "/empire-play/buscar", search: { tipo: "videos" } };
    if (p === "/empire-play/albuns" || p === "/empire-play/albuns-antigos" || p === "/albuns") {
      return { to: "/empire-play/buscar", search: { tipo: "albuns" } };
    }
    if (p === "/empire-play/playlists") return { to: "/empire-play/biblioteca" };
    const antigo = /^\/album\/([^/]+)$/.exec(p);
    if (antigo) return { to: `/empire-play/album/antigo-${antigo[1]}` };
    // Álbum antigo não tem tópico no Fórum (outra API): no Beta segue a tela de álbum antigo de hoje.
    const novoAntigo = /^\/empire-play\/album\/antigo-([^/]+)$/.exec(p);
    if (novoAntigo) return { to: `/empire-play/albuns-antigos/${novoAntigo[1]}` };
    return null;
  }
  if (p === "/empire-play/buscar") {
    switch (validarTipoBusca(search.tipo)) {
      case "musicas": return { to: "/empire-play/musicas" };
      case "videos": return { to: "/empire-play/videos" };
      case "albuns": return { to: "/empire-play/albuns" };
      case "artistas": return { to: "/artistas" };
      default: return { to: "/empire-play" };
    }
  }
  if (p === "/empire-play/biblioteca") return { to: "/empire-play/playlists" };
  if (p.startsWith("/empire-play/genero/")) return { to: "/empire-play" };
  const album = /^\/empire-play\/album\/([^/]+)$/.exec(p);
  if (album) {
    const id = album[1];
    return id.startsWith("antigo-")
      ? { to: `/empire-play/albuns-antigos/${id.slice("antigo-".length)}` }
      : { to: "/empire-play/forum", search: { tab: "albuns", id } };
  }
  if (p === "/meus-lancamentos") return { to: "/empire-play" };
  return null;
}
