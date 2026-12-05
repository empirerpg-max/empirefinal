import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Share2, X } from "lucide-react";
import { toast } from "sonner";
import { ActionSheet, type AcaoMenu } from "@/components/ActionSheet";
import { AddToPlaylistSheet } from "@/components/AddToPlaylistSheet";
import { IconeProto } from "@/components/Casca/IconeProto";
import { toPlaylistTrack } from "@/components/EmpirePlay/mappers";
import { FolhaCompartilhar } from "@/components/Compartilhar/FolhaCompartilhar";
import type { DadosCartao } from "@/lib/compartilhar/cartao";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { api, driveRawImg, type PlaylistTrack } from "@/lib/api";
import { useTelegramUser } from "@/lib/telegram";
import type { NomeIconeProto } from "@/lib/casca/criar";
import { itensMenuFaixa, type ControlesPlayer, type ItemMenuFaixa } from "@/lib/player/layout";

const icone = (nome: NomeIconeProto) =>
  function Icone({ className }: { className?: string }) {
    return <IconeProto nome={nome} className={className} />;
  };
const ICONES = {
  playlist: icone("list"),
  salvar: icone("heart"),
  forum: icone("forum"),
  compartilhar: Share2,
  reportar: icone("help"),
  proxima: icone("chev"),
  fechar: X,
} satisfies Record<ItemMenuFaixa, AcaoMenu["icone"]>;

/**
 * ⋯ da faixa (protótipo `ACTIONS.faixa`, folha `ActionSheet` com o título da
 * faixa): Adicionar à playlist · Salvar nos Salvos · Abrir discussão no Fórum
 * · Reportar conteúdo errado · Próxima faixa · Fechar player · Cancelar.
 * "Compartilhar" abre o cartão Feed/Stories (Task 6); "Próxima" e "Fechar" vieram do mini (P8).
 *
 * "Adicionar à playlist" troca esta folha pela de playlists no mesmo toque (a
 * de playlists assume a entrada do histórico desta: 1 voltar fecha ela).
 * `navegar(depois)`: quem hospeda fecha as próprias camadas antes de mudar de
 * tela (o "Tocando agora" passa o `fechar` dele); padrão: só muda de tela.
 */
export function MenuFaixa({
  c,
  aberto,
  aoFechar,
  origem = null,
  navegar = (depois) => depois(),
}: {
  c: ControlesPlayer;
  aberto: boolean;
  aoFechar(): void;
  origem?: { x: number; y: number } | null;
  navegar?: (depois: () => void) => void;
}) {
  const navigate = useNavigate();
  const { user } = useTelegramUser();
  const [faixaPlaylist, setFaixaPlaylist] = useState<PlaylistTrack | null>(null);
  const { fechar: fecharPlaylist } = useHistoryOverlay(faixaPlaylist !== null, () => setFaixaPlaylist(null));
  const [cartao, setCartao] = useState<DadosCartao | null>(null);
  const faixa = c.faixa;

  // Mesma chamada do "Salvar" de hoje (AddToPlaylistSheet): POST /api/salvos com a faixa.
  const salvar = async () => {
    const tgId = localStorage.getItem("empire_tg_id") || user?.id || "";
    if (!tgId) {
      toast.error("Não foi possível salvar.");
      return;
    }
    try {
      const r = await api.salvarFaixa(tgId, toPlaylistTrack(faixa));
      if (r?.already) toast.success("Já está nos Salvos");
      else if (r?.ok === false) toast.error(r.erro || "Não foi possível salvar.");
      else toast.success("Salvo nos Salvos");
    } catch {
      toast.error("Erro de conexão ao salvar.");
    }
  };

  const acoes: Record<ItemMenuFaixa, Omit<AcaoMenu, "id" | "icone">> = {
    playlist: { rotulo: "Adicionar à playlist", aoEscolher: () => setFaixaPlaylist(toPlaylistTrack(faixa)) },
    salvar: { rotulo: "Salvar nos Salvos", aoEscolher: () => void salvar() },
    forum: {
      rotulo: "Abrir discussão no Fórum",
      navega: true,
      aoEscolher: () =>
        navegar(() => void navigate({ to: "/empire-play/forum", search: { tab: faixa.forumTab || "musicas", id: faixa.id } })),
    },
    compartilhar: {
      rotulo: "Compartilhar",
      aoEscolher: () => setCartao({ titulo: faixa.titulo, artista: faixa.artista || "", capaUrl: c.capa ? (driveRawImg(c.capa) ?? c.capa) : null }),
    },
    reportar: { rotulo: "Reportar conteúdo errado", aoEscolher: c.reportarErrado },
    proxima: { rotulo: "Próxima faixa", aoEscolher: c.proxima },
    fechar: { rotulo: "Fechar player", aoEscolher: c.fechar },
  };
  const lista: AcaoMenu[] = itensMenuFaixa({ temForum: !!faixa.id, temProxima: c.temProxima }).map((id) => ({
    id,
    icone: ICONES[id],
    ...acoes[id],
  }));

  return (
    <>
      <ActionSheet aberto={aberto} titulo={faixa.titulo} acoes={lista} aoFechar={aoFechar} movimento="beta" origem={origem} />
      <FolhaCompartilhar
        dados={cartao}
        link={faixa.id ? `/empire-play/forum?tab=${faixa.forumTab || "musicas"}&id=${faixa.id}` : undefined}
        aoFechar={() => setCartao(null)}
      />
      <AddToPlaylistSheet track={faixaPlaylist} onClose={() => fecharPlaylist()} />
    </>
  );
}
