import { useEffect, useState } from "react";
import { agendarVisivel } from "@/lib/intervaloVisivel";
import { haptic } from "@/lib/telegram";
import { SmartImg } from "@/components/SmartImg";

interface Banner {
  id: string;
  imagem_url: string;
  link_destino?: string;
  legenda?: string;
  ordem: number;
}

const ROTATE_MS = 5000;

function goToBannerLink(link?: string) {
  if (!link) return;
  haptic.light();
  if (/^https?:\/\//i.test(link)) {
    window.open(link, "_blank", "noopener,noreferrer");
  } else {
    window.location.href = link.startsWith("/") ? link : `/${link}`;
  }
}

// Carrossel de banners promocionais no topo do Catálogo — substitui a antiga
// barra de perfil (avatar/Admin/nível), que só ocupava espaço sem utilidade.
// A legenda (quando tem) vira um card de vidro sobreposto no canto
// inferior-esquerdo da própria imagem — pedido explícito do usuário pra
// ficar mais parecido com banners promocionais de apps reais (referência:
// card "Get 20% Off" com botão "Book Now"). Sem imagem cadastrada o banner
// simplesmente não existe (sem card vazio).
//
// O botão tem `veu-so-claro` por baixo da imagem (fase 5, Modo claro): enquanto
// a foto não carrega — ou quando o link dela quebra — a legenda em branco fica
// sobre o fundo da PÁGINA, o que no claro dá 2,6:1 (ilegível). A classe NÃO pinta
// nada no ORIGINAL (escuro), onde o fundo da página já é escuro e nada precisava
// mudar: o conserto é só da visualização do claro (ver styles.css).
export function BannerCarousel() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    fetch("/api/social/banners")
      .then((res) => res.json())
      .then((data) => setBanners(Array.isArray(data) ? data : []))
      .catch(() => setBanners([]));
  }, []);

  useEffect(() => {
    if (banners.length < 2) return;
    // Fase D: a rotação para com a aba escondida (sem gastar bateria girando
    // banner que ninguém vê) e NÃO pula um banner ao voltar (rodarAoVoltar).
    return agendarVisivel({
      aoRodar: () => setIndex((i) => (i + 1) % banners.length),
      ms: ROTATE_MS,
      rodarAoVoltar: false,
    });
  }, [banners.length]);

  if (banners.length === 0) return null;

  const current = banners[index];

  return (
    <div className="w-full mb-6">
      <button
        onClick={() => goToBannerLink(current.link_destino)}
        className="relative w-full aspect-[16/6] rounded-2xl overflow-hidden veu-so-claro shadow-xl active:scale-[0.99] transition-transform"
      >
        {banners.map((b, i) => (
          <SmartImg
            key={b.id}
            src={b.imagem_url}
            size={1200}
            wide
            alt=""
            className={`absolute inset-0 size-full object-cover transition-opacity duration-700 ${
              i === index ? "opacity-100" : "opacity-0"
            }`}
          />
        ))}

        {current.legenda && (
          <div className="absolute left-2.5 bottom-2.5 sm:left-3.5 sm:bottom-3.5 max-w-[78%] sm:max-w-[60%] rounded-xl sm:rounded-2xl bg-veu-35 backdrop-blur-xl border border-linha-3 shadow-lg px-3 py-2.5 sm:px-4 sm:py-3 flex flex-col items-start gap-1.5 sm:gap-2">
            <p className="text-[11px] sm:text-sm font-bold text-texto-sobre-midia leading-snug line-clamp-2">
              {current.legenda}
            </p>
            {current.link_destino && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary text-primary-foreground text-[9px] sm:text-[11px] font-black uppercase tracking-wide px-2.5 py-1 sm:px-3 sm:py-1.5">
                Ver agora
                <span className="translate-y-[-0.5px]">→</span>
              </span>
            )}
          </div>
        )}

        {banners.length > 1 && (
          <div className="absolute top-2.5 right-2.5 flex gap-1 z-10">
            {banners.map((b, i) => (
              <span
                key={b.id}
                className={`h-1 rounded-full transition-all duration-300 ${
                  i === index ? "w-3 bg-primary" : "w-1 bg-white/50"
                }`}
              />
            ))}
          </div>
        )}
      </button>
    </div>
  );
}
