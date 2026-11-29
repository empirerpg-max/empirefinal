import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { ChevronLeft, Trophy, Loader2, ChevronRight, Star, Vote, Ticket, Award } from "lucide-react";
import { api } from "@/lib/api";
import { useBeta } from "@/hooks/useBeta";
import { PREMIACOES_ABERTAS, SEUS_PREMIOS } from "@/lib/beta/inicio";

export const Route = createFileRoute("/awards/")({
  component: AwardsIndexPage,
});

const ICONES_ABERTAS: Record<string, LucideIcon> = {
  "/premiacoes/indicar": Star,
  "/premiacoes/votacao": Vote,
  "/festivais/inscricao": Ticket,
};

function LinhaPremiacao({ to, rotulo, Icone }: { to: string; rotulo: string; Icone: LucideIcon }) {
  return (
    <Link
      to={to}
      className="flex min-h-11 min-w-0 items-center gap-3 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 active:scale-[0.99]"
    >
      <Icone aria-hidden className="size-4 shrink-0 text-primary" />
      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{rotulo}</span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

function BlocosPremiacoesBeta() {
  return (
    <div className="mb-6 space-y-3">
      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
        <h2 className="mb-2 px-1 text-xs font-black uppercase tracking-wider text-muted-foreground">Abertas agora</h2>
        <div className="space-y-2">
          {PREMIACOES_ABERTAS.map((a) => (
            <LinhaPremiacao key={a.to} to={a.to} rotulo={a.rotulo} Icone={ICONES_ABERTAS[a.to] ?? Star} />
          ))}
        </div>
      </section>
      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
        <h2 className="mb-2 px-1 text-xs font-black uppercase tracking-wider text-muted-foreground">Seus prêmios</h2>
        <LinhaPremiacao to={SEUS_PREMIOS.to} rotulo={SEUS_PREMIOS.rotulo} Icone={Award} />
      </section>
    </div>
  );
}

function AwardsIndexPage() {
  const beta = useBeta().estado.versao === "beta";
  const navigate = useNavigate();
  const [awards, setAwards] = useState<{ nome: string; foto: string }[] | null>(null);

  useEffect(() => {
    api.listarAwards().then(setAwards).catch(() => setAwards([]));
  }, []);

  return (
    <div className="pb-24 px-4 pt-6 max-w-md mx-auto min-h-screen">
      <header className="flex items-center gap-3 mb-6">
        <button
          onClick={() => navigate({ to: "/acervo" })}
          className="size-9 rounded-full bg-white/5 border border-white/10 grid place-items-center"
        >
          <ChevronLeft className="size-5" />
        </button>
        <div>
          <h1 className="text-lg font-black uppercase tracking-tight flex items-center gap-2">
            <Trophy className="size-5 text-primary" /> Awards
          </h1>
          <p className="text-[11px] text-muted-foreground">
            Histórico completo de vencedores e indicados de cada premiação.
          </p>
        </div>
      </header>

      {beta && <BlocosPremiacoesBeta />}

      {awards === null ? (
        <div className="flex items-center justify-center p-20">
          <Loader2 className="size-8 text-primary animate-spin" />
        </div>
      ) : awards.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground py-16">
          Nenhum award cadastrado ainda.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {awards.map((a) => (
            <Link
              key={a.nome}
              to="/awards/$nome"
              params={{ nome: a.nome }}
              className="group relative aspect-[4/5] rounded-3xl overflow-hidden border border-white/10 bg-neutral-900"
            >
              {a.foto && (
                <img
                  src={a.foto}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-70 group-active:scale-105 transition-transform duration-300"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = "none";
                  }}
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-black/10" />
              <div className="absolute inset-x-0 bottom-0 p-3">
                <p className="text-sm font-black uppercase leading-tight tracking-tight text-white drop-shadow">
                  {a.nome}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
