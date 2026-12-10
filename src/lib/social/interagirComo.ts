// "Interagindo como" (5.6.1): a lista de opções (artistas do jogador + perfis de mídia compartilhados) e a escolha
// salva no aparelho. Extraído de src/routes/social.tsx (`perfisPublicos` e `interagirComoOpcoes`): a tela antiga e a do
// Beta usam a MESMA lista. O resultado tem de ser idêntico ao do código de antes (scripts/social-abas.test.ts compara).

export type PerfilSocialBasico = {
  artista: string;
  telegramId?: string;
  avatar_url?: string;
  avatar?: string;
  foto?: string;
};

export type OpcaoPublica = { nome: string; foto: string };

/** Perfis de uso compartilhado (`telegram_id = "Todos"`), um por artista (mesma linha se repete por rede). */
export function perfisPublicos(profiles: PerfilSocialBasico[]): OpcaoPublica[] {
  const vistos = new Set<string>();
  const out: OpcaoPublica[] = [];
  for (const p of profiles) {
    if ((p.telegramId || "").trim().toLowerCase() !== "todos") continue;
    const chave = p.artista.trim().toLowerCase();
    if (!chave || vistos.has(chave)) continue;
    vistos.add(chave);
    out.push({ nome: p.artista, foto: p.avatar_url || p.avatar || p.foto || "" });
  }
  return out;
}

/** myArtists (donos de verdade) + perfis públicos, sem duplicar quem já aparece nos dois. */
export function interagirComoOpcoes<A extends { nome: string }>(myArtists: A[], profiles: PerfilSocialBasico[]): (A | OpcaoPublica)[] {
  const nomesProprios = new Set(myArtists.map((a) => a.nome));
  return [...myArtists, ...perfisPublicos(profiles).filter((p) => !nomesProprios.has(p.nome))];
}

export const CHAVE_INTERAGIR_COMO = "empire_social_interagir_como";

export function interagirComoSalvo(): string {
  try {
    return (typeof localStorage === "undefined" ? "" : localStorage.getItem(CHAVE_INTERAGIR_COMO)) || "";
  } catch {
    return "";
  }
}

export function salvarInteragirComo(nome: string): void {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(CHAVE_INTERAGIR_COMO, nome);
  } catch {
    /* sem storage: vale só nesta sessão */
  }
}

/** Escolha vigente: a salva no aparelho se ainda existe nas opções; senão a primeira. */
export function escolherInteragirComo<T extends { nome: string }>(opcoes: T[], salvo: string): T | null {
  return opcoes.find((o) => o.nome === salvo) ?? opcoes[0] ?? null;
}
