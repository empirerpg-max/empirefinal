// "Postar como": com qual perfil o cartão vai para o Social. É a mesma lista e a mesma folha do "Interagindo como",
// para a pessoa não achar um perfil num lugar e outro perfil no outro. Sem escolha, vale o artista de quem é o cartão
// (`sugerido`); se ele não é da pessoa, o perfil que ela já usa no Social.
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { AvatarSocial } from "@/components/Social/beta/AvatarSocial";
import { FolhaInteragirComo } from "@/components/Social/beta/FolhaInteragirComo";
import { useContextoSocial } from "@/components/Social/beta/useContextoSocial";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { perfilSugerido, semPerfilDeRede } from "@/lib/social/interagirComo";

export function PostarComo({ sugerido, como, aoEscolher }: { sugerido?: string; como: string | null; aoEscolher: (nome: string) => void }) {
  const { contexto, opcoes, meusNomes, ativo, profiles } = useContextoSocial();
  const [aberta, setAberta] = useState(false);
  const inicial = perfilSugerido(opcoes, sugerido, ativo)?.nome;
  useEffect(() => {
    if (!como && inicial) aoEscolher(inicial);
  }, [como, inicial, aoEscolher]);
  const escolhido = opcoes.find((o) => o.nome === como);

  if (contexto.isError) return <p className="text-sm text-texto-secundario">Não consegui carregar os seus perfis agora. Tente abrir de novo.</p>;
  if (contexto.isSuccess && !opcoes.length) {
    return <p className="text-sm text-texto-secundario">Crie ou vincule um perfil no Social para postar.</p>;
  }
  return (
    <>
      <button
        type="button"
        data-postar-como=""
        disabled={!escolhido}
        onClick={() => setAberta(true)}
        aria-label={escolhido ? `Postar como ${escolhido.nome}. Trocar` : "Carregando os seus perfis"}
        className={`flex min-h-12 w-full min-w-0 items-center gap-2.5 rounded-2xl bg-superficie-2 py-1.5 pl-2 pr-3 text-left ${CLASSE_TOQUE}`}
      >
        {escolhido ? <AvatarSocial nome={escolhido.nome} foto={escolhido.foto} className="size-9" /> : <span className="size-9 shrink-0 rounded-full bg-superficie-3" />}
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[12px] text-texto-secundario">Postar como</span>
          <span className="block break-words text-[15px] font-bold text-foreground">{escolhido?.nome ?? "Carregando…"}</span>
        </span>
        <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-texto-secundario" />
      </button>
      <FolhaInteragirComo
        titulo="Postar como"
        aberto={aberta}
        opcoes={opcoes}
        meusNomes={meusNomes}
        semPerfil={semPerfilDeRede(opcoes, profiles)}
        ativo={como}
        aoEscolher={aoEscolher}
        aoFechar={() => setAberta(false)}
      />
    </>
  );
}
