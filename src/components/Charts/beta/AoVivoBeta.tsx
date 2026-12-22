import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Radio } from "lucide-react";
import { PlaylistsInicio } from "@/components/EmpirePlay/PlaylistsInicio";
import { TelaPlaylistAoVivo } from "./TelaPlaylistAoVivo";

/**
 * Charts › Ao vivo do Beta (protótipo `aoVivo()`): o painel de playlists de hoje (`PlaylistsInicio`) com a
 * `TelaPlaylist` e a `VitrineClipes` por cima, sem nenhuma mudança neles. O "Ao vivo" de hoje (`ChartsRealTime`)
 * vira os Top 100 ao vivo por plataforma ("Mundo") e os Top 50 por país ("Por país") desse painel: os mesmos
 * dados, atualizados a cada 30 s, só que tocáveis.
 *
 * A pilha de histórico é a MESMA de `src/routes/empire-play.index.tsx` (camada antiga: troca o `history.state`
 * inteiro). Por isso quem hospeda (`ChartsBeta`) não abre nenhuma camada `useHistoryOverlay` por baixo dela.
 */
export default function AoVivoBeta() {
  const [aberta, setAberta] = useState<string | null>(null);

  // Mesma regra de hoje: abrir empurra uma entrada marcada; o voltar do aparelho fecha a playlist só quando a
  // entrada dela saiu (voltar de um clipe aberto por cima cai na entrada da playlist e a mantém aberta).
  useEffect(() => {
    if (!aberta) return;
    window.history.pushState({ empireSlidingPlaylist: true }, "");
    const aoVoltar = () => {
      if (!window.history.state?.empireSlidingPlaylist) setAberta(null);
    };
    window.addEventListener("popstate", aoVoltar);
    return () => window.removeEventListener("popstate", aoVoltar);
  }, [aberta]);

  // Fechar pelo X/seta também passa pelo histórico: sem isso a entrada empurrada fica órfã.
  const fechar = () => {
    if (window.history.state?.empireSlidingPlaylist) window.history.back();
    else setAberta(null);
  };

  return (
    <div className="min-w-0 px-4 pb-6">
      <div className="mb-3.5 mt-1 flex min-w-0 items-center gap-2">
        <h2 data-inv="AV-1" className="flex min-w-0 items-center gap-2 text-lg font-extrabold tracking-[-0.02em]">
          <Radio aria-hidden="true" className="size-5 shrink-0 animate-pulse text-ao-vivo motion-reduce:animate-none" />
          <span className="min-w-0">Ao vivo</span>
        </h2>
      </div>
      <p className="mb-3.5 text-[13px] text-texto-secundario">Atualiza a cada 30 s</p>
      <PlaylistsInicio onAbrir={setAberta} pausado={!!aberta} />
      {aberta &&
        typeof document !== "undefined" &&
        createPortal(<TelaPlaylistAoVivo id={aberta} onFechar={fechar} />, document.body)}
    </div>
  );
}
