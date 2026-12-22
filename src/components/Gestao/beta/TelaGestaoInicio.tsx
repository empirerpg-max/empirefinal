// Fase 8, entrega 2: o painel de entrada da Gestão no Beta (`/empire-play/gestao` sem `tab` e sem `acao`).
//
// Cabeçalho "Gestão" + "Editar meus lançamentos" (vai para `/meus-lancamentos`, a tela nova que
// substitui o modal "Editar meus materiais" de hoje), o aviso de perfil de artista e os Spotlight
// Banners (os dois blocos de hoje, importados SEM alteração) e os 3 atalhos para as telas novas.
// Os outros quadrados de hoje (faixa de álbum, sincronizar letra, performance, banners, TV, painel
// do catálogo, retroativo, substituir) já moram no menu Criar (`lib/casca/criar.ts`).
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Pencil } from "lucide-react";
import { ScrollRow } from "@/components/ScrollRow";
import { TituloTela } from "@/components/Catalogo/beta/pecas";
import { classePilula } from "@/components/Casca/FileiraSecao";
import { AvisoPerfilArtistas } from "@/components/EmpirePlay/AvisoPerfilArtistas";
import { MeusSpotlightBanners } from "@/components/EmpirePlay/MeusSpotlightBanners";
import { BOTAO_SEC } from "@/components/Lancamento/beta/PecasEditor";
import { useJogador } from "@/hooks/useJogador";

const ATALHOS = [
  { tab: "musica", rotulo: "Nova música" },
  { tab: "video", rotulo: "Novo vídeo" },
  { tab: "album", rotulo: "Novo álbum" },
] as const;

export function TelaGestaoInicio({ nome }: { nome?: string }) {
  const { jogador } = useJogador();
  const tgId = jogador?.id ?? "";
  const [artistas, setArtistas] = useState<string[]>([]);

  useEffect(() => {
    let vivo = true;
    if (!tgId) return;
    fetch(`/api/user/me?telegram_id=${tgId}`, { headers: { "x-telegram-id": tgId } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!vivo || !data?.success || !data.data) return;
        setArtistas(Array.isArray(data.data.associatedArtists) ? data.data.associatedArtists : []);
      })
      .catch((err) => console.error("Erro ao carregar perfil:", err));
    return () => {
      vivo = false;
    };
  }, [tgId]);

  return (
    <div data-tela="gestao-inicio" data-conteudo-beta="" className="mx-auto w-full min-w-0 max-w-[1100px] pb-24">
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <TituloTela>Gestão</TituloTela>
        </div>
        <Link to="/meus-lancamentos" className={`${BOTAO_SEC} mr-4 mt-1.5`}>
          <Pencil className="size-3.5 shrink-0" aria-hidden />
          <span className="min-w-0 truncate">Editar meus lançamentos</span>
        </Link>
      </div>

      {/* O link "Completar" é do bloco preservado (alvo de 33 px); o alvo de 44 px entra aqui, sem mexer nele. */}
      <div className="mx-4 min-w-0 space-y-4 [&_a]:min-h-11">
        <AvisoPerfilArtistas artistas={artistas} />
      </div>

      <ScrollRow rotulo="Atalhos de cadastro" className="mt-3">
        {ATALHOS.map((a, i) => (
          <div key={a.tab} data-scroll-item={a.tab} className={`shrink-0 ${i === 0 ? "pl-4" : ""} ${i === ATALHOS.length - 1 ? "pr-4" : "pr-2"}`}>
            <Link
              to="/empire-play/gestao"
              search={{ tab: a.tab, ...(nome ? { nome } : {}) }}
              data-atalho={a.tab}
              className={classePilula(false)}
            >
              <span className="relative z-[2] min-w-0 truncate">{a.rotulo}</span>
            </Link>
          </div>
        ))}
      </ScrollRow>

      <p className="mx-4 mt-4 break-words text-[11px] leading-relaxed text-texto-secundario">
        Cadastre músicas, vídeos, music videos e álbuns para pontuação nos Charts e catálogo do
        Empire Play — escolha uma ação acima pra começar.
      </p>

      <div className="mx-4 mt-6 min-w-0">
        <MeusSpotlightBanners telegramId={tgId} />
      </div>
    </div>
  );
}
