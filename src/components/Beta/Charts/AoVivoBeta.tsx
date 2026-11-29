import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { PlaylistsInicio } from "@/components/EmpirePlay/PlaylistsInicio";
import { TelaPlaylist } from "@/components/EmpirePlay/TelaPlaylist";

/**
 * "Ao vivo" do Beta nos Charts: o mesmo painel de playlists do Catálogo
 * (Top 100 por plataforma e Top 50 por país, atualizando a cada 30 s).
 *
 * Cópia fiel do padrão de `src/routes/empire-play.index.tsx`: a tela de
 * playlist abre por cima com a própria entrada no histórico (o
 * `VitrineClipes` dentro dela troca o `history.state` inteiro, por isso não
 * usa `useHistoryOverlay` aqui — ver "Limites conhecidos" em
 * `docs/beta-fundacoes.md`).
 */
export function AoVivoBeta() {
  const [activeSlidingPlaylist, setActiveSlidingPlaylist] = useState<string | null>(null);

  useEffect(() => {
    if (!activeSlidingPlaylist) return;
    window.history.pushState({ empireSlidingPlaylist: true }, "");
    // Só fecha quando a entrada da playlist saiu; voltar de um clipe aberto
    // por cima cai de novo nela e a playlist continua aberta.
    const onPopState = () => {
      if (!window.history.state?.empireSlidingPlaylist) setActiveSlidingPlaylist(null);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [activeSlidingPlaylist]);

  // Fechar pelo X/seta passa pelo histórico para não deixar entrada órfã.
  const fechar = () => {
    if (window.history.state?.empireSlidingPlaylist) {
      window.history.back();
    } else {
      setActiveSlidingPlaylist(null);
    }
  };

  return (
    <div className="space-y-6 p-4">
      <PlaylistsInicio onAbrir={setActiveSlidingPlaylist} pausado={!!activeSlidingPlaylist} />

      {activeSlidingPlaylist &&
        typeof document !== "undefined" &&
        createPortal(<TelaPlaylist id={activeSlidingPlaylist} onFechar={fechar} />, document.body)}
    </div>
  );
}
