// Lógica pura da tela "Configurar meus perfis" (fase 4, Task 15; protótipo pages.meuPerfilSocial).
import type { PerfilSocialApi } from "./perfil";

export const REDES_CONFIG = ["Instagram", "Twitter", "TikTok"] as const;
export type RedeConfig = (typeof REDES_CONFIG)[number];

/** O que o formulário guarda de cada rede (tudo texto, como nos campos). */
export interface RascunhoRede {
  handle: string;
  avatar: string;
  bio: string;
  /** "Seguindo" digitado (coluna H). Texto porque o campo é editável. */
  seguindo: string;
}

type PerfilBase = Pick<PerfilSocialApi, "rede" | "handle" | "bio" | "avatar_url">;

/** Rede sem perfil (ou só com "@" vazio) aparece como "Não configurado". */
export function naoConfigurado(p: Pick<PerfilSocialApi, "handle"> | undefined | null): boolean {
  if (!p) return true;
  const h = (p.handle || "").replace(/^@+/, "").trim();
  return h === "";
}

export function rascunhoDoPerfil(p: (PerfilBase & { seguindo?: number }) | undefined | null, seguindoDigitado?: number): RascunhoRede {
  if (!p) return { handle: "@", avatar: "", bio: "", seguindo: "0" };
  return {
    handle: p.handle || "@",
    avatar: p.avatar_url || "",
    bio: p.bio || "",
    seguindo: String(seguindoDigitado ?? p.seguindo ?? 0),
  };
}

/**
 * A chave "Mesma foto e bio nas 3 redes" já vem ligada para quem não personalizou:
 * redes configuradas com a mesma foto e a mesma bio (ou menos de duas configuradas).
 * Se alguma rede tem foto ou bio diferente das outras, o jogador personalizou: fica desligada.
 */
export function chaveLigadaPorPadrao(perfis: PerfilBase[]): boolean {
  const feitos = perfis.filter((p) => !naoConfigurado(p));
  if (feitos.length < 2) return true;
  const [a, ...resto] = feitos;
  return resto.every((p) => (p.avatar_url || "") === (a.avatar_url || "") && (p.bio || "") === (a.bio || ""));
}

/** Ligar a chave: foto e bio da rede atual valem nas 3; o @ e o "seguindo" de cada rede ficam como estão. */
export function copiarFotoEBioParaTodas(
  rascunhos: Record<string, RascunhoRede>,
  redeAtual: string,
): Record<string, RascunhoRede> {
  const base = rascunhos[redeAtual];
  const saida: Record<string, RascunhoRede> = {};
  for (const [rede, r] of Object.entries(rascunhos)) {
    saida[rede] = rede === redeAtual || !base ? r : { ...r, avatar: base.avatar, bio: base.bio };
  }
  return saida;
}
