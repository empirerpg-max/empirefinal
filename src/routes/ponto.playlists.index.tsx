import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft, Music2 } from "lucide-react";
import { useVoltarPara } from "@/hooks/useVoltarPara";

function PontoPlaylists() {
  // Beta: o "Voltar" volta UMA entrada quando a de antes é o Ponto (não empilha outro /ponto).
  const voltarPonto = useVoltarPara("/ponto");
  return (
    <div className="min-h-screen bg-background px-4 pt-6 pb-24 flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <Link to="/ponto" onClick={voltarPonto.aoClicar} className="p-2 rounded-xl bg-superficie-1 hover:bg-superficie-2 transition-colors">
          <ChevronLeft size={20} />
        </Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight">Playlists</h1>
          <p className="text-xs text-muted-foreground">Invista nas suas musicas</p>
        </div>
      </div>
      <Link
        to="/ponto/playlists/planilha"
        className="w-full text-left p-5 rounded-2xl bg-card border border-linha-7 hover:border-primary/50 hover:bg-superficie-1 transition-all group flex items-center gap-4"
      >
        <div className="w-11 h-11 rounded-xl bg-primary/15 flex items-center justify-center">
          <Music2 size={22} className="text-primary" />
        </div>
        <div className="flex-1">
          <p className="font-semibold text-sm">Manual</p>
          <p className="text-xs text-muted-foreground mt-0.5">Musica por musica nas plataformas</p>
        </div>
        <ChevronLeft size={16} className="text-muted-foreground rotate-180" />
      </Link>
    </div>
  );
}

export const Route = createFileRoute("/ponto/playlists/")({
  component: PontoPlaylists,
});
