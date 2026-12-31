// Folha "Interagindo como": os artistas do jogador + os perfis de mídia compartilhados (a mesma lista da tela antiga).
// A escolha vale para curtir, comentar, repostar, seguir e postar, e fica salva no aparelho (5.6.1).
import { Check } from "lucide-react";
import { Folha } from "@/components/Beta/Folha";
import { AvatarSocial } from "./AvatarSocial";
import { CLASSE_TOQUE } from "@/lib/movimento";

export type OpcaoComo = { nome: string; foto?: string };

export function FolhaInteragirComo({
  titulo = "Interagir como",
  aberto,
  opcoes,
  meusNomes,
  semPerfil,
  ativo,
  aoEscolher,
  aoFechar,
}: {
  titulo?: string;
  aberto: boolean;
  opcoes: OpcaoComo[];
  /** Nomes dos artistas do próprio jogador (o resto é perfil de mídia compartilhado). */
  meusNomes: Set<string>;
  /** Nomes que não têm perfil em rede nenhuma: dá para escolher, mas não dá para repostar nem seguir. */
  semPerfil?: Set<string>;
  ativo: string | null;
  aoEscolher: (nome: string) => void;
  aoFechar: () => void;
}) {
  return (
    <Folha aberto={aberto} titulo={titulo} aoFechar={aoFechar} movimento="beta" alturaMax="max-h-[80dvh]">
      {(fechar) =>
        opcoes.length === 0 ? (
          <p className="px-5 pb-6 text-[14px] leading-snug text-texto-secundario">
            Você ainda não tem um perfil para interagir. Crie ou vincule um artista no Social para curtir, comentar e postar.
          </p>
        ) : (
          <ul className="flex flex-col gap-1 px-3 pb-4" aria-label="Quem interage">
            {opcoes.map((o) => {
              const ativa = o.nome === ativo;
              return (
                <li key={o.nome}>
                  <button
                    type="button"
                    aria-pressed={ativa}
                    onClick={() => {
                      aoEscolher(o.nome);
                      fechar();
                    }}
                    className={`flex min-h-14 w-full min-w-0 items-center gap-3 rounded-2xl px-3 text-left ${CLASSE_TOQUE} ${ativa ? "bg-superficie-2" : "hover:bg-superficie-1"}`}
                  >
                    <AvatarSocial nome={o.nome} foto={o.foto} className="size-10" />
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-[15px] font-bold leading-tight text-foreground">{o.nome}</span>
                      {/* Sem perfil de rede o artista não reposta nem segue (o servidor exige um perfil). Dizer isso
                          AQUI, antes do toque, em vez de deixar a pessoa descobrir no erro — bug achado pelo dono em 13/12. */}
                      <span className={`block text-[12px] ${semPerfil?.has(o.nome) ? "text-alta" : "text-texto-secundario"}`}>
                        {semPerfil?.has(o.nome)
                          ? "Sem perfil de rede · crie um em Perfis para repostar e seguir"
                          : meusNomes.has(o.nome)
                            ? "Seu artista"
                            : "Perfil de mídia · não segue ninguém"}
                      </span>
                    </span>
                    {ativa && <Check aria-hidden="true" className="size-5 shrink-0 text-destaque" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )
      }
    </Folha>
  );
}
