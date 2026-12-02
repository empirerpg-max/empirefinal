import { createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, Trophy, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { useBeta } from "@/hooks/useBeta";
import { PosterAward } from "@/components/Premiacoes/PosterAward";

export const Route = createFileRoute("/awards/")({
  component: AwardsIndexPage,
});

function AwardsIndexPage() {
  const navigate = useNavigate();
  const router = useRouter();
  const beta = useBeta().estado.versao === "beta";
  const [awards, setAwards] = useState<{ nome: string; foto: string }[] | null>(null);

  useEffect(() => {
    api.listarAwards().then(setAwards).catch(() => setAwards([]));
  }, []);

  return (
    <div className="pb-24 px-4 pt-6 max-w-md mx-auto min-h-screen">
      <header className="flex items-center gap-3 mb-6">
        <button
          onClick={() => {
            // Beta: a vitrine fica em Início › Premiações; o "‹" volta uma
            // tela (ou vai à aba, aberta direto). Anterior: o Acervo, como hoje.
            if (!beta) return void navigate({ to: "/acervo" });
            if (router.history.canGoBack()) router.history.back();
            // Aberta direto: substitui a entrada (nenhuma camada aberta aqui), sem voltar em laço.
            else void navigate({ to: "/", search: { aba: "premiacoes" }, replace: true });
          }}
          className={
            beta
              ? // Beta: o mesmo círculo, com alvo de toque de 44×44 px (U3) pelo ::before centrado.
                "relative size-9 rounded-full bg-white/5 border border-white/10 grid place-items-center before:absolute before:left-1/2 before:top-1/2 before:size-[44px] before:-translate-x-1/2 before:-translate-y-1/2 before:content-['']"
              : "size-9 rounded-full bg-white/5 border border-white/10 grid place-items-center"
          }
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
            <PosterAward key={a.nome} nome={a.nome} foto={a.foto} variante={beta ? "beta" : undefined} />
          ))}
        </div>
      )}
    </div>
  );
}
