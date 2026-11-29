import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { MessagesSquare, Share2, ListPlus } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { ActionSheet, type AcaoMenu } from "@/components/ActionSheet";
import { AddToPlaylistSheet } from "@/components/AddToPlaylistSheet";
import { toPlaylistTrack } from "@/components/EmpirePlay/mappers";
import type { PlayableTrack } from "@/components/EmpirePlay/MusicPlayer";
import {
  SocialPostComposer,
  type SocialPostComposerActiveArtist,
  type SocialPostComposerProps,
} from "@/components/Social/SocialPostComposer";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { LIMITE_ESPERA_SAIDA_MS } from "@/lib/historicoOverlay";
import { useJogador } from "@/hooks/useJogador";
import { api } from "@/lib/api";
import { getChartData } from "@/lib/charts";
import { camposDaLinha, posicaoAnterior, semanaAnterior, tituloSemArtista, type LinhaChart } from "@/lib/beta/charts";
import {
  linkDoChart,
  montarDadosCartao,
  type DadosCartao,
  type FormatoCartao,
} from "@/lib/beta/cartaoChart";
import type { CategoryConfig } from "@/routes/charts";
import type { ContextoMenuLinha } from "./ChartsListaBeta";
import { FolhaCompartilhar } from "./FolhaCompartilhar";

type Camada = "menu" | "playlist" | "compartilhar" | "postar" | null;

/** Passa do teto do `fechar(depois)`: a folha Compartilhar ainda pode abrir o Postar. */
const ESPERA_ANTES_DE_SAIR_MS = LIMITE_ESPERA_SAIDA_MS + 500;

/**
 * Por cima do topo e da barra de baixo do Beta: a lista dos Charts mora num
 * container `fixed` (contexto de empilhamento próprio), então as folhas que
 * não fazem portal sozinhas (AddToPlaylistSheet, SocialPostComposer) vão
 * para o `body`, como ActionSheet/Folha.
 */
function NoBody({ children }: { children: ReactNode }) {
  if (typeof document === "undefined") return null;
  return createPortal(children, document.body);
}

/**
 * Menu ⋯ de uma linha dos Charts no Beta e as camadas que ele abre
 * (playlist, Compartilhar, Postar). Cada camada tem a própria entrada no
 * histórico: voltar fecha só a de cima. `aoFechar` roda quando tudo fechou.
 */
export function MenuLinhaChart({
  linha,
  track,
  categoria,
  data,
  contexto,
  aoFechar,
}: {
  linha: LinhaChart;
  track: PlayableTrack | null;
  categoria: CategoryConfig;
  data: string;
  contexto: ContextoMenuLinha;
  aoFechar: () => void;
}) {
  const navigate = useNavigate();
  const { jogador } = useJogador();
  const [camada, setCamada] = useState<Camada>("menu");

  // Tudo fechado: avisa quem hospeda (com folga para o Postar que a folha
  // Compartilhar abre só depois que a entrada dela sai do histórico).
  const aoFecharRef = useRef(aoFechar);
  aoFecharRef.current = aoFechar;
  useEffect(() => {
    if (camada !== null) return;
    const t = window.setTimeout(() => aoFecharRef.current(), ESPERA_ANTES_DE_SAIR_MS);
    return () => window.clearTimeout(t);
  }, [camada]);

  // --- Adicionar à playlist (AddToPlaylistSheet não cuida do voltar sozinho)
  const faixaPlaylist = useMemo(() => (track ? toPlaylistTrack(track) : null), [track]);
  const { fechar: fecharPlaylist } = useHistoryOverlay(camada === "playlist", () =>
    setCamada(null),
  );

  // --- Compartilhar: posição da semana anterior (sem número até chegar)
  const [posAnt, setPosAnt] = useState<number | null>(null);
  const querAnterior = camada === "compartilhar" && !contexto.semMovimento;
  useEffect(() => {
    if (!querAnterior) return;
    const anterior = semanaAnterior(contexto.datas, data);
    if (!anterior) return;
    let vivo = true;
    getChartData(categoria.tab, anterior)
      .then((rows) => {
        if (!vivo || !Array.isArray(rows)) return;
        setPosAnt(
          posicaoAnterior(
            linha,
            rows.map((r) => camposDaLinha(r, categoria.id)),
          ),
        );
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [querAnterior, contexto.datas, data, categoria.tab, categoria.id, linha]);

  const dados = useMemo((): DadosCartao => {
    const d = montarDadosCartao(linha, contexto.nomeChart ?? categoria.label, data, posAnt);
    // Lista sem movimento semanal: só o "Nº 1" fica como etiqueta.
    if (contexto.semMovimento && d.etiqueta?.tipo !== "n1") delete d.etiqueta;
    // "Single" é o padrão do catálogo quando a faixa não tem álbum.
    const album = track?.album?.trim();
    if (album && album.toLowerCase() !== "single") d.album = album;
    return d;
  }, [linha, contexto.nomeChart, contexto.semMovimento, categoria.label, data, posAnt, track]);

  // --- Postar no Social
  const [postagem, setPostagem] = useState<{ imagem: Blob; modo: "Feed" | "Story" } | null>(null);
  const [autor, setAutor] = useState<SocialPostComposerActiveArtist | undefined>(undefined);
  const [perfis, setPerfis] = useState<SocialPostComposerProps["profiles"]>([]);
  const { fechar: fecharComposer } = useHistoryOverlay(camada === "postar", () => setCamada(null));

  // Mesmo "postar como" padrão do Social: 1º artista do jogador, senão o 1º perfil público.
  const idJogador = jogador?.id;
  const usuarioJogador = jogador?.usuario;
  useEffect(() => {
    if (camada !== "postar" || !idJogador) return;
    let vivo = true;
    Promise.all([
      api.meusArtistas(idJogador, usuarioJogador || undefined).catch(() => []),
      api.listarPerfisSocial().catch(() => []),
    ]).then(([artistas, profs]) => {
      if (!vivo) return;
      const lista = Array.isArray(profs) ? profs : [];
      setPerfis(lista);
      const proprio = artistas[0];
      const publico = lista.find(
        (p) =>
          String(p.telegramId || "")
            .trim()
            .toLowerCase() === "todos",
      );
      if (proprio) setAutor({ nome: proprio.nome, foto: proprio.foto });
      else if (publico)
        setAutor({
          nome: publico.artista,
          foto: publico.avatar_url || publico.avatar || publico.foto || "",
        });
    });
    return () => {
      vivo = false;
    };
  }, [camada, idJogador, usuarioJogador]);

  const aoPostar = (imagem: Blob, f: FormatoCartao) => {
    if (!jogador) {
      toast("Entre na sua conta primeiro");
      return;
    }
    setPostagem({ imagem, modo: f === "stories" ? "Story" : "Feed" });
    setCamada("postar");
  };

  // Sem `track` (fora do catálogo ou ainda buscando): só Compartilhar.
  const acoes: AcaoMenu[] = [];
  if (track) {
    acoes.push({
      id: "playlist",
      rotulo: "Adicionar à playlist",
      icone: ListPlus,
      aoEscolher: () => setCamada("playlist"),
    });
    // Mesmo item de /api/empire-play/musicas (buildCleanItem "Musicas"); o
    // Fórum casa o `id` por item.id ou telegramTopicId — o tópico é o mais estável.
    const id = track.telegramTopicId || track.id;
    if (id) {
      acoes.push({
        id: "forum",
        rotulo: "Abrir no Fórum",
        icone: MessagesSquare,
        navega: true,
        aoEscolher: () => navigate({ to: "/empire-play/forum", search: { tab: "musicas", id } }),
      });
    }
  }
  acoes.push({
    id: "compartilhar",
    rotulo: "Compartilhar",
    icone: Share2,
    aoEscolher: () => setCamada("compartilhar"),
  });

  return (
    <>
      <ActionSheet
        aberto={camada === "menu"}
        titulo={tituloSemArtista(linha.titulo, linha.artista)}
        acoes={acoes}
        aoFechar={() => setCamada(null)}
      />

      {camada === "playlist" && (
        <NoBody>
          <AddToPlaylistSheet track={faixaPlaylist} onClose={() => fecharPlaylist()} />
        </NoBody>
      )}

      <FolhaCompartilhar
        aberto={camada === "compartilhar"}
        dados={dados}
        linkChart={linkDoChart(categoria.id, linha.titulo)}
        aoPostar={aoPostar}
        aoFechar={() => setCamada(null)}
      />

      {camada === "postar" && postagem && jogador && (
        <NoBody>
          <SocialPostComposer
            telegramId={jogador.id}
            activeArtist={autor}
            profiles={perfis}
            allowedTypes={["Instagram"]}
            initialType="Instagram"
            initialIgMode={postagem.modo}
            imagemInicial={postagem.imagem}
            onClose={() => fecharComposer()}
            onPosted={() => {
              toast.success("Publicado no Social");
              fecharComposer();
            }}
          />
        </NoBody>
      )}
    </>
  );
}
