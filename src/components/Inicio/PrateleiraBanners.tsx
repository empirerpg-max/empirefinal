import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { LoadErrorState } from "@/components/LoadErrorState";
import { SmartImg } from "@/components/SmartImg";
import {
  useAbrirBannerSpotlight,
  useBannersSpotlight,
} from "@/components/SpotlightBannerCarousel";
import { diasAteLancamento, useBannersPreSave } from "@/components/PreSaveBannerCarousel";
import { haptic } from "@/lib/telegram";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { Prateleira, degradeDe } from "./Prateleira";

type EstadoSecao = "carregando" | "ok" | "erro" | "vazio";

/** Conteúdo do cartão de banner (protótipo: `.tile.wide` de 300 px com capa 300×120). */
function ConteudoBanner({ imagem, titulo, rotulo }: { imagem: string; titulo: string; rotulo: string }) {
  return (
    <>
      <span className="block h-[120px] w-[300px] overflow-hidden rounded-[18px] bg-superficie-1">
        <SmartImg
          src={imagem || null}
          size={800}
          wide
          alt=""
          className="size-full object-cover"
          fallback={<span className="block size-full" style={{ background: degradeDe(titulo, 120) }} />}
        />
      </span>
      <b className="mt-[7px] line-clamp-2 break-words text-[13px] font-bold">{titulo}</b>
      <small className="block truncate text-xs text-texto-secundario">{rotulo}</small>
    </>
  );
}

const CLASSE_BANNER = `block w-[300px] min-w-0 text-left ${CLASSE_TOQUE}`;

/**
 * Banners do Para você: os Spotlight do Market e as campanhas de Pre-save
 * numa prateleira só, com o mesmo destino de cada carrossel de hoje. Uma das
 * duas leituras falhando, mostra a outra; some quando as duas estão vazias.
 */
export function PrateleiraBanners() {
  const spot = useBannersSpotlight();
  const pre = useBannersPreSave();
  const abrirTopico = useAbrirBannerSpotlight();

  const cartoes: ReactNode[] = [
    ...spot.banners.map((b) => (
      <button
        key={`s-${b.id}`}
        type="button"
        onClick={() => {
          haptic.selection();
          abrirTopico(b);
        }}
        className={CLASSE_BANNER}
      >
        <ConteudoBanner
          imagem={b.imagemUrl}
          titulo={`${b.titulo} · ${b.artista}`}
          rotulo="Patrocinado · toque para ver o tópico"
        />
      </button>
    )),
    ...pre.campanhas.map((c) => {
      const d = diasAteLancamento(c.dataLancamento);
      const falta = d === 1 ? "falta 1 dia" : `faltam ${d} dias`;
      return (
        <Link
          key={`p-${c.id}`}
          to="/empire-play/presave/$id"
          params={{ id: c.id }}
          onClick={() => haptic.selection()}
          className={CLASSE_BANNER}
        >
          <ConteudoBanner
            imagem={c.capaUrl}
            titulo={`${c.albumTituloFull} · ${c.artista}`}
            rotulo={`Pre-save · ${falta} · ${c.acumuladoAtual.toLocaleString("pt-BR")} fãs`}
          />
        </Link>
      );
    }),
  ];

  const estado: EstadoSecao = cartoes.length
    ? "ok"
    : spot.status === "carregando" || pre.status === "carregando"
      ? "carregando"
      : spot.status === "erro" && pre.status === "erro"
        ? "erro"
        : "vazio";

  if (estado === "carregando") {
    return (
      <div aria-hidden="true" data-estado="carregando" className="mb-1.5 flex gap-3 overflow-hidden px-4 pb-1">
        {[0, 1].map((i) => (
          <div key={i} className="w-[300px] shrink-0">
            <div className="h-[120px] animate-pulse rounded-[18px] bg-superficie-1" />
            <div className="mt-2 h-3 w-3/5 animate-pulse rounded bg-superficie-1" />
            <div className="mt-1.5 h-2.5 w-2/5 animate-pulse rounded bg-superficie-1" />
          </div>
        ))}
      </div>
    );
  }
  if (estado === "erro") {
    return (
      <div data-estado="erro" className="mx-4 mb-1.5">
        <LoadErrorState
          compacto
          onRetry={() => {
            spot.recarregar();
            pre.recarregar();
          }}
        />
      </div>
    );
  }
  if (estado === "vazio") return null;
  return (
    <div data-estado="ok" className="mb-1.5">
      <Prateleira rotulo="Destaques">{cartoes}</Prateleira>
    </div>
  );
}
