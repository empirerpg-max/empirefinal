import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { api, driveImgWide } from "@/lib/api";
import { useTelegramUser } from "@/lib/telegram";
import { Prateleira } from "./Prateleira";

interface BannerSpotlight {
  id: string;
  artista: string;
  titulo: string;
  imagemUrl: string;
  topicoId: string;
  tab: string;
}

interface CampanhaPreSave {
  id: string;
  artista: string;
  albumTituloFull: string;
  capaUrl: string;
  dataLancamento: string;
  acumuladoAtual: number;
}

/**
 * Prateleira única de banners do Início no Beta (protótipo: cartões 300×120
 * com o texto embaixo). Mostra TODOS os Spotlight ativos (Market) e TODAS as
 * campanhas de Pre-save ativas, com o mesmo toque de hoje: Spotlight registra
 * o clique e abre o tópico do Fórum; Pre-save abre a campanha. Mesmos dados de
 * SpotlightBannerCarousel e PreSaveBannerCarousel (que seguem na versão anterior).
 */
export function PrateleiraBanners({ className }: { className?: string }) {
  const { user } = useTelegramUser();
  const navigate = useNavigate();
  const [spotlights, setSpotlights] = useState<BannerSpotlight[]>([]);
  const [campanhas, setCampanhas] = useState<CampanhaPreSave[]>([]);

  useEffect(() => {
    api
      .listarBannersAtivos()
      .then((b) => setSpotlights(Array.isArray(b) ? b : []))
      .catch(() => setSpotlights([]));
    fetch("/api/presave/banners-ativos")
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => setCampanhas(Array.isArray(res?.data) ? res.data : []))
      .catch(() => setCampanhas([]));
  }, []);

  if (spotlights.length === 0 && campanhas.length === 0) return null;

  const abrirTopico = (banner: BannerSpotlight) => {
    const telegramId = user?.id ? String(user.id) : "";
    if (telegramId) api.registrarCliqueBanner({ telegramId, bannerId: banner.id }).catch(() => {});
    navigate({
      to: "/empire-play/forum",
      search: { tab: banner.tab === "albuns" ? "albuns" : "musicas", id: banner.topicoId },
    });
  };

  return (
    <Prateleira rotulo="Destaques" className={className}>
      {spotlights.map((b) => (
        <CartaoBanner
          key={`s-${b.id}`}
          imagem={b.imagemUrl}
          titulo={`${b.titulo} · ${b.artista}`}
          linha="Patrocinado · toque para ver o tópico"
          onClick={() => abrirTopico(b)}
        />
      ))}
      {campanhas.map((c) => {
        const dias = Math.max(
          0,
          Math.ceil((new Date(`${c.dataLancamento}T00:00:00`).getTime() - Date.now()) / 86400000),
        );
        return (
          <CartaoBanner
            key={`p-${c.id}`}
            imagem={c.capaUrl}
            titulo={`${c.albumTituloFull} · ${c.artista}`}
            linha={`Pre-save · faltam ${dias} dia${dias === 1 ? "" : "s"} · ${c.acumuladoAtual.toLocaleString("pt-BR")} fãs`}
            onClick={() => navigate({ to: "/empire-play/presave/$id", params: { id: c.id } })}
          />
        );
      })}
    </Prateleira>
  );
}

function CartaoBanner({
  imagem,
  titulo,
  linha,
  onClick,
}: {
  imagem: string;
  titulo: string;
  linha: string;
  onClick: () => void;
}) {
  const src = driveImgWide(imagem, 800);
  return (
    <button type="button" onClick={onClick} className="w-[300px] min-w-0 text-left">
      <span className="block h-[120px] w-[300px] overflow-hidden rounded-[18px] bg-[var(--p-surface2)]">
        {src && <img src={src} alt="" draggable={false} className="size-full object-cover" />}
      </span>
      {/* Sem "…": o nome quebra a linha se for longo (regra de hoje dos banners). */}
      <b className="mt-[7px] block break-words text-[13px] font-bold">{titulo}</b>
      <small className="block break-words text-[12px] text-[var(--p-muted)]">{linha}</small>
    </button>
  );
}
