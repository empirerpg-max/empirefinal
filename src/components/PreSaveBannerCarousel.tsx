import { useEffect, useState } from "react";
import { agendarVisivel } from "@/lib/intervaloVisivel";
import { useNavigate } from "@tanstack/react-router";
import { driveImgWide } from "@/lib/api";
import { Rocket } from "lucide-react";

export interface CampanhaPublica {
  id: string;
  artista: string;
  albumTituloFull: string;
  capaUrl: string;
  modo: "missao" | "contagem";
  dataLancamento: string;
  status: "ativa" | "lancada" | "cancelada";
  albumTopicId: string;
  acumuladoAtual: number;
}

const ROTATE_MS = 6000;

/**
 * Leitura das campanhas de pre-save ativas (a mesma do carrossel). `status`
 * só é usado pelo Para você do Beta (o carrossel de hoje só lê `campanhas`).
 */
export function useBannersPreSave(): {
  campanhas: CampanhaPublica[];
  status: "carregando" | "ok" | "erro";
  recarregar(): void;
} {
  const [campanhas, setCampanhas] = useState<CampanhaPublica[]>([]);
  const [status, setStatus] = useState<"carregando" | "ok" | "erro">("carregando");
  const [vez, setVez] = useState(0);
  useEffect(() => {
    fetch("/api/presave/banners-ativos")
      .then((r) => {
        if (!r.ok) setStatus("erro");
        return r.ok ? r.json() : null;
      })
      .then((res) => {
        setCampanhas(Array.isArray(res?.data) ? res.data : []);
        if (res) setStatus("ok");
      })
      .catch(() => {
        setCampanhas([]);
        setStatus("erro");
      });
  }, [vez]);
  return { campanhas, status, recarregar: () => setVez((v) => v + 1) };
}

/** Dias até o lançamento (0 no dia ou depois), como no carrossel. */
export function diasAteLancamento(dataLancamento: string): number {
  return Math.max(0, Math.ceil((new Date(`${dataLancamento}T00:00:00`).getTime() - Date.now()) / 86400000));
}

// Banner promocional de campanhas de pre-save ativas, no mesmo slot do
// Home onde o Market já usa o "spotlight banner" (ver
// SpotlightBannerCarousel.tsx, reaproveitado aqui só como referência de
// padrão visual — componente próprio, dados próprios). Nunca mostra o
// teto/valor final, só o acumulado até agora e a contagem regressiva.
export function PreSaveBannerCarousel() {
  const navigate = useNavigate();
  const { campanhas } = useBannersPreSave();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (campanhas.length < 2) return;
    // Fase D: para com a aba escondida; não pula campanha ao voltar.
    return agendarVisivel({
      aoRodar: () => setIndex((i) => (i + 1) % campanhas.length),
      ms: ROTATE_MS,
      rodarAoVoltar: false,
    });
  }, [campanhas.length]);

  if (campanhas.length === 0) return null;
  const atual = campanhas[index];
  const diasFaltando = diasAteLancamento(atual.dataLancamento);

  return (
    <div className="mb-8">
      <button
        onClick={() => navigate({ to: "/empire-play/presave/$id", params: { id: atual.id } })}
        className="relative w-full rounded-2xl overflow-hidden text-left flex flex-col justify-end"
        style={{ minHeight: 112, boxShadow: "0 8px 22px rgba(0,0,0,0.35)" }}
      >
        <img
          src={driveImgWide(atual.capaUrl, 800)}
          alt=""
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.35) 55%, rgba(0,0,0,0.05) 100%)",
          }}
        />
        <div className="absolute top-2 left-3 inline-flex items-center gap-1 text-[8px] font-black tracking-[0.08em] text-texto-fucsia-200 bg-veu-40 px-2 py-1 rounded-full">
          <Rocket className="size-2.5" />
          PRE-SAVE
        </div>
        {/* Sem truncate/"..." no nome (regra do projeto): fica em fluxo
            normal (não absolute) pra empurrar a altura do banner pra baixo
            quando o nome quebra em mais de uma linha, em vez de cortar. */}
        <div className="relative z-10 pr-16 pl-3 pb-2.5 pt-6 min-w-0">
          <div className="text-[15px] font-black text-texto-sobre-midia leading-tight break-words">
            {atual.albumTituloFull}
          </div>
          <div className="text-[11px] text-texto-neutro-200 mt-0.5">
            Faltam {diasFaltando} dia{diasFaltando === 1 ? "" : "s"} ·{" "}
            {atual.acumuladoAtual.toLocaleString("pt-BR")} fãs já aderiram
          </div>
        </div>
      </button>
      {campanhas.length > 1 && (
        <div className="flex gap-1.5 justify-center mt-2">
          {campanhas.map((c, i) => (
            <div
              key={c.id}
              className="rounded-full transition-all"
              style={{
                width: i === index ? 16 : 5,
                height: 5,
                background: i === index ? "#e879f9" : "#3a4058",
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
