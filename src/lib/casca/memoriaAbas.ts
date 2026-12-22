// Memória por aba: onde o jogador parou (rota + rolagem) em cada aba da casca.
import { ABAS_CASCA, type AbaId } from "./abas";

type Lugar = { href: string; rolagem: number };
/** `raiz`: a última tela-raiz da aba vista (ex.: Catálogo › Buscar), para onde o toque na aba ativa volta. */
export type MemoriaAbas = Partial<Record<AbaId, Lugar & { raiz?: Lugar }>>;

// Telas-raiz de cada aba: as que a própria aba mostra (com a barra/fileira dela). O resto (artista, álbum,
// tópico, subtela) é tela "de dentro": tocar na aba ativa ali volta para a raiz, em vez de só subir ao topo.
const RAIZES: Record<AbaId, readonly string[]> = {
  inicio: ["/", "/tv", "/tours"],
  catalogo: ["/empire-play", "/empire-play/buscar", "/empire-play/biblioteca"],
  forum: ["/empire-play/forum"],
  charts: ["/charts"],
  social: ["/social"],
};

export function eRaizDaAba(aba: AbaId, href: string): boolean {
  const [caminho, busca = ""] = href.split("?");
  const pathname = caminho.length > 1 ? caminho.replace(/\/+$/, "") : caminho;
  if (!RAIZES[aba].includes(pathname)) return false;
  const params = new URLSearchParams(busca);
  // Tópico do Fórum aberto (`?id=`) e sala da TV (`?sala=`) são telas por cima da raiz.
  if (aba === "forum" && params.get("id")) return false;
  if (aba === "inicio" && pathname === "/tv" && params.get("sala")) return false;
  return true;
}

export function lembrar(m: MemoriaAbas, aba: AbaId, href: string, rolagem: number): MemoriaAbas {
  const raiz = eRaizDaAba(aba, href) ? { href, rolagem } : m[aba]?.raiz;
  return { ...m, [aba]: raiz ? { href, rolagem, raiz } : { href, rolagem } };
}

export function destinoAoTocar(
  m: MemoriaAbas,
  aba: AbaId,
  abaAtual: AbaId | null,
  hrefAtual?: string,
): { tipo: "topo" } | { tipo: "ir"; href: string; rolagem: number } {
  const raizPadrao = ABAS_CASCA.find((a) => a.id === aba)?.para ?? "/";
  if (aba === abaAtual) {
    // Na raiz: sobe ao topo. Numa tela de dentro (ex.: /artistas/X no Catálogo): volta à raiz da aba.
    if (hrefAtual === undefined || eRaizDaAba(aba, hrefAtual)) return { tipo: "topo" };
    const raiz = m[aba]?.raiz;
    return raiz ? { tipo: "ir", href: raiz.href, rolagem: raiz.rolagem } : { tipo: "ir", href: raizPadrao, rolagem: 0 };
  }
  const salvo = m[aba];
  if (salvo) return { tipo: "ir", href: salvo.href, rolagem: salvo.rolagem };
  return { tipo: "ir", href: raizPadrao, rolagem: 0 };
}
