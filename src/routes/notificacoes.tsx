import { createFileRoute, Navigate } from "@tanstack/react-router";
import { EntradaEmpilhada } from "@/components/Casca/EntradaEmpilhada";
import { NotificacoesBeta } from "@/components/Notificacoes/NotificacoesBeta";
import { useBeta } from "@/hooks/useBeta";

export const Route = createFileRoute("/notificacoes")({
  component: NotificacoesPage,
});

// Só existe no Beta (tela empilhada do sino). A versão anterior continua com o
// painel do sino; quem cair aqui por um endereço antigo vai para o Início.
function NotificacoesPage() {
  const { estado, carregado } = useBeta();
  const beta = estado.versao === "beta";
  // Sem a resposta do servidor ainda (aparelho sem estado guardado) não dá para saber a versão: espera, sem mandar ninguém embora.
  if (!beta && !carregado) return <main className="flex-1" />;
  return beta ? (
    <EntradaEmpilhada>
      <NotificacoesBeta />
    </EntradaEmpilhada>
  ) : (
    <Navigate to="/" replace />
  );
}
