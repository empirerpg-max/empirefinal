import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, Trophy, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { useBeta } from "@/hooks/useBeta";
import { PosterAward } from "@/components/Premiacoes/PosterAward";
import { EntradaEmpilhada } from "@/components/Casca/EntradaEmpilhada";
import { AwardsBeta } from "@/components/Premiacoes/AwardsBeta";

export const Route = createFileRoute("/awards/")({
  component: AwardsIndexPage,
});

// Beta: tela empilhada "Awards" do protótipo (`awardsAll()`), entra da direita;
// o "‹" é o do cabeçalho da casca. A versão anterior continua em AwardsAnterior.
function AwardsIndexPage() {
  const beta = useBeta().estado.versao === "beta";
  return beta ? (
    <EntradaEmpilhada>
      <AwardsBeta />
    </EntradaEmpilhada>
  ) : (
    <AwardsAnterior />
  );
}

function AwardsAnterior() {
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
          className="size-9 rounded-full bg-superficie-1 border border-linha grid place-items-center"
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
            <PosterAward key={a.nome} nome={a.nome} foto={a.foto} />
          ))}
        </div>
      )}
    </div>
  );
}
