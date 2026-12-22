// Folha "Quem curtiu de verdade" (fase 4b, Task 9; R7). O número grande de curtidas do post inclui o público do jogo; esta
// folha mostra só gente: os jogadores de carne e osso que curtiram (`analytics.likedBy`). Sem backend não existe quem
// traduza id de jogador em nome, então só dá para nomear quem tem perfil no Social — o resto é contado e dito com todas as
// letras ("e mais N jogadores sem perfil no Social"). Nenhum nome inventado, nenhum pedido de rede.
import { useRef } from "react";
import { ChevronRight, Heart } from "lucide-react";
import { Folha } from "@/components/Beta/Folha";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { curtidasDeJogador, curtidasExibidas, quemCurtiuDeVerdade } from "@/lib/social/cartao";
import type { PerfilSocialApi } from "@/lib/social/perfil";
import type { Post } from "@/lib/social/tipos";
import { AvatarSocial } from "./AvatarSocial";
import type { PerfilSocialRede } from "./contexto";

const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);

export function FolhaCurtidasReais({
  post: postAberto,
  perfis,
  aoAbrirPerfil,
  aoFechar,
}: {
  post: Post | null;
  perfis: PerfilSocialRede[];
  /** Muda de tela: roda só depois que a entrada da folha saiu do histórico (`fechar(depois)`). */
  aoAbrirPerfil: (artista: string, rede?: string) => void;
  aoFechar: () => void;
}) {
  // Guarda o último post: na saída da folha o conteúdo não some antes da animação acabar.
  const ultimo = useRef<Post | null>(null);
  if (postAberto) ultimo.current = postAberto;
  const post = postAberto ?? ultimo.current;
  const reais = post ? curtidasDeJogador(post) : 0;
  const { nomes, semPerfil } = post ? quemCurtiuDeVerdade(post, perfis as PerfilSocialApi[]) : { nomes: [], semPerfil: 0 };
  const total = post ? curtidasExibidas(post, Date.now()) : 0;

  return (
    <Folha aberto={!!postAberto} titulo="Quem curtiu de verdade" aoFechar={aoFechar} movimento="beta" alturaMax="max-h-[78dvh]">
      {(fechar) =>
        post && (
          <div data-folha-curtidas="" className="flex min-w-0 flex-col">
            <p className="mb-2.5 flex min-w-0 items-start gap-1.5 text-[13px] leading-snug text-texto-secundario">
              <Heart aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 fill-destaque text-destaque" />
              <span className="min-w-0 break-words">
                <b className="font-black text-destaque">{reais}</b> das {total.toLocaleString("pt-BR")} curtidas {plural(reais, "veio", "vieram")} de {plural(reais, "jogador", "jogadores")}. O resto é o
                público do jogo.
              </span>
            </p>
            {nomes.map((q) => (
              <button
                key={q.artista}
                type="button"
                data-quem-curtiu=""
                onClick={() => fechar(() => aoAbrirPerfil(q.artista, post.tipo))}
                className={`flex min-h-14 w-full min-w-0 items-center gap-3 rounded-2xl px-1 py-1.5 text-left ${CLASSE_TOQUE}`}
              >
                <AvatarSocial nome={q.artista} foto={perfis.find((p) => p.artista === q.artista)?.avatar_url} className="size-10" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <b className="break-words text-[14.5px] font-extrabold leading-tight text-foreground">{q.artista}</b>
                  <small className="break-words text-[12px] leading-tight text-texto-secundario">@{q.handle}</small>
                </span>
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-texto-secundario" />
              </button>
            ))}
            {semPerfil > 0 && (
              <p data-sem-perfil="" className="mt-2.5 break-words text-[13px] leading-snug text-texto-secundario">
                {nomes.length > 0 ? "e mais " : ""}
                {semPerfil} {plural(semPerfil, "jogador", "jogadores")} sem perfil no Social
                {nomes.length === 0 ? ", então não dá para mostrar o nome" : ""}.
              </p>
            )}
          </div>
        )
      }
    </Folha>
  );
}
