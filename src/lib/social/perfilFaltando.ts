// Postar numa rede exige ter perfil NELA (pedido do dono, 31/12/2026). O
// servidor recusa com 409 e diz o que falta; esta função traduz essa resposta
// no destino da tela de criar perfil — `/social/perfis?artista=&rede=`, que já
// existe e já recebe esses dois parâmetros.
//
// Mora numa função pura, e não dentro do componente, para a regra ter teste sem
// navegador (mesmo padrão de `precisaDeConviteDeSom`, da sala da TV). O
// componente só navega para onde ela apontar.

import { chaveDePerfil } from "./perfil";

export interface DestinoDeCriarPerfil {
  artista: string;
  rede: string;
}

/**
 * O destino da criação de perfil quando a publicação foi recusada por falta
 * dele; `null` para qualquer outra resposta (sucesso, erro comum, corpo
 * estranho) — aí a tela segue mostrando o aviso de sempre.
 */
export function destinoDeCriarPerfil(resposta: unknown): DestinoDeCriarPerfil | null {
  if (!resposta || typeof resposta !== "object") return null;
  const alvo = (resposta as { precisaCriarPerfil?: unknown }).precisaCriarPerfil;
  if (!alvo || typeof alvo !== "object") return null;
  const { artista, rede } = alvo as { artista?: unknown; rede?: unknown };
  if (typeof artista !== "string" || typeof rede !== "string") return null;
  if (!artista.trim() || !rede.trim()) return null;
  return { artista, rede };
}

/**
 * O artista tem perfil nessa rede?
 *
 * Serve para marcar a rede já na ESCOLHA do compositor, antes de a pessoa
 * escrever qualquer coisa — o portão do servidor continua sendo a garantia,
 * mas ninguém mais escreve o post inteiro para só então levar um "não".
 *
 * Usa `chaveDePerfil`, a mesma normalização que o resto da tela usa para casar
 * perfil com autor; inventar outra aqui faria a tela e o servidor discordarem.
 *
 * Na dúvida devolve `true` (sem artista ativo, sem lista carregada): marcar
 * tudo como faltando enquanto os dados chegam assustaria o jogador à toa, e
 * quem recusa de verdade é o servidor.
 */
export function temPerfilNaRede(
  perfis: { artista?: string; rede?: string }[] | null | undefined,
  artista: string | null | undefined,
  rede: string | null | undefined,
): boolean {
  if (!Array.isArray(perfis) || perfis.length === 0) return true;
  const a = chaveDePerfil(artista);
  const r = chaveDePerfil(rede);
  if (!a || !r) return true;
  return perfis.some((p) => chaveDePerfil(p?.artista) === a && chaveDePerfil(p?.rede) === r);
}
