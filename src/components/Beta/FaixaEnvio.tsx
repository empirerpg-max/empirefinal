// Barra de envio de arquivo do editor de lançamento, com a PORCENTAGEM REAL (fase 7, 15/12).
//
// O que ela mostra, e por quê:
//   - o rótulo e o número ficam ACIMA da barra, em `text-foreground`/`text-texto-secundario`, não
//     dentro dela: texto por cima de uma barra que avança teria contraste diferente na parte cheia
//     e na vazia, e uma das duas reprovaria;
//   - a barra em si é o vidro: o preenchimento `bg-destaque` avança POR BAIXO do `GlassCard`, que
//     o entorta enquanto passa. É o uso que a biblioteca pede — vidro transparente sobre algo com
//     o que trabalhar, nunca sobre um painel liso;
//   - em 100% o texto passa a "Gravando no Drive…": os bytes saíram daqui, mas o arquivo ainda não
//     está gravado, e deixar "100%" parado seria mentira (ver src/lib/lancamento/envioComProgresso.ts).
//
// `live` porque o que está atrás do vidro (o preenchimento) muda a cada ponto da barra.
//
// O vidro carrega SOB DEMANDA, aqui dentro: o motor tem ~53 KB gzip e esta peça é usada em telas
// da casca (Social). Importado direto, o motor iria para o arranque de TODO MUNDO — medido duas
// vezes nesta fase, +55 KB gzip no `router`. Assim, quem só abre o app nunca o baixa, e quem começa
// um envio o pega junto com a barra. Enquanto não chega, a barra aparece sem o vidro: o número e o
// preenchimento, que é o que importa, já estão lá.
import { Suspense, lazy } from "react";

const GlassCard = lazy(() => import("@/components/liquid-glass/glass-card").then((m) => ({ default: m.GlassCard })));

export type EnvioEmAndamento = { rotulo: string; pct: number; gravando: boolean };

export function FaixaEnvio({ envio }: { envio: EnvioEmAndamento | null }) {
  if (!envio) return null;
  const { rotulo, pct, gravando } = envio;
  return (
    <div
      data-envio=""
      role="status"
      aria-live="polite"
      aria-label={gravando ? `${rotulo}: enviado, gravando no Drive` : `${rotulo}: ${pct} por cento`}
      className="grid min-w-0 gap-1.5 px-1 py-2"
    >
      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="min-w-0 truncate text-[13px] font-bold text-foreground">{gravando ? "Gravando no Drive…" : rotulo}</span>
        <span className="shrink-0 text-[13px] font-bold tabular-nums text-texto-secundario">{pct}%</span>
      </div>
      <div className="relative isolate h-3.5 w-full min-w-0 overflow-hidden rounded-full bg-destaque/20 ring-1 ring-destaque/40">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-destaque transition-[width] duration-300 ease-out motion-reduce:transition-none"
          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
        />
        <Suspense fallback={null}>
          <GlassCard material="clear" live blur={1.5} tint={0.1} className="absolute inset-0 !rounded-full" />
        </Suspense>
      </div>
    </div>
  );
}
