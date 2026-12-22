// Histórico local do player para "Continue ouvindo" (Catálogo › Início) e "Tocadas recentemente"
// (Biblioteca): últimos álbuns/playlists tocados, só neste aparelho (localStorage), sem rede.

export type ItemHistorico = {
  tipo: "album" | "playlist";
  id: string;
  titulo: string;
  capa: string | null;
  em: number;
};

const CHAVE = "empire:catalogo:historico";
export const MAX_HISTORICO = 20;

function armazenamento(): Pick<Storage, "getItem" | "setItem"> | null {
  try {
    const s = (globalThis as { localStorage?: Storage }).localStorage;
    return s ?? null;
  } catch {
    return null;
  }
}

const ehItem = (v: unknown): v is ItemHistorico => {
  if (!v || typeof v !== "object") return false;
  const i = v as Record<string, unknown>;
  return (
    (i.tipo === "album" || i.tipo === "playlist") &&
    typeof i.id === "string" &&
    i.id !== "" &&
    typeof i.titulo === "string" &&
    i.titulo.trim() !== "" &&
    (i.capa === null || typeof i.capa === "string") &&
    typeof i.em === "number"
  );
};

/** Mais recente primeiro, sem repetição por `tipo:id`, no máximo 20; JSON ruim → `[]`. */
export function lerHistorico(): ItemHistorico[] {
  const s = armazenamento();
  if (!s) return [];
  try {
    const bruto = s.getItem(CHAVE);
    if (!bruto) return [];
    const v: unknown = JSON.parse(bruto);
    if (!Array.isArray(v)) return [];
    return v.filter(ehItem).slice(0, MAX_HISTORICO);
  } catch {
    return [];
  }
}

export function registrarTocado(i: Omit<ItemHistorico, "em">, agora: number = Date.now()): void {
  const s = armazenamento();
  if (!s || !i.id || !i.titulo.trim()) return;
  try {
    const resto = lerHistorico().filter((x) => !(x.tipo === i.tipo && x.id === i.id));
    const novo: ItemHistorico = { tipo: i.tipo, id: i.id, titulo: i.titulo, capa: i.capa ?? null, em: agora };
    s.setItem(CHAVE, JSON.stringify([novo, ...resto].slice(0, MAX_HISTORICO)));
  } catch {
    /* sem espaço ou bloqueado: o histórico é só conforto */
  }
}
