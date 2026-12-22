// Exemplo de código que a checagem de custo do Beta (scripts/checar-custo-beta.sh) tem de reprovar.
// Não é importado por nada. Cada trecho abaixo quebra uma regra.
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function TelaRuim() {
  // (a) intervalo sem pausa em segundo plano e sem justificativa
  useQuery({ queryKey: ["x"], queryFn: () => fetch("/api/charts"), refetchInterval: 5000 });
  // (c) rota fora da lista permitida
  fetch("/api/uso/resumo?de=1&ate=2");
  // (c) método de api fora da lista permitida
  api.resumoUso("a", "b");
  return null;
}

// (b) setInterval sem olhar se a aba está visível
setInterval(() => fetch("/api/charts"), 30000);
