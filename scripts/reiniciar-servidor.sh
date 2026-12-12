#!/usr/bin/env bash
# Reinicia SÓ o `wrangler dev` de UMA porta, e espera ele voltar servindo o `dist` novo.
#
# Por que existe: o `wrangler dev` NÃO recarrega um `dist` trocado por baixo dele, então todo
# `bun run build` precisa de um reinício. O jeito óbvio —
#   pkill -f "wrangler dev -c dist/tanstack_start_app"
# — casa com TODOS os servidores da máquina, porque o `-c` é um caminho RELATIVO e é o mesmo em
# qualquer pasta. Em 12/12 (fase 4b) isso derrubou o servidor da base (:8798) no meio de uma
# comparação de 20 min com a versão anterior, e as 33 asserções dela reprovaram por conexão
# recusada — motivo que não era o código. O padrão daqui casa a PORTA, que é única.
#
# Uso: scripts/reiniciar-servidor.sh 8799          (quem reergue é o `scripts/laco.sh` da porta)
#      scripts/reiniciar-servidor.sh 8798 60       (segundo argumento: segundos de espera, padrão 90)
set -u
porta="${1:?uso: reiniciar-servidor.sh <porta> [segundos de espera]}"
espera="${2:-90}"

if ! pgrep -f "laco.sh .* $porta" > /dev/null; then
  echo "ERRO: não há laço (scripts/laco.sh) na porta $porta — matar o wrangler não o traria de volta." >&2
  echo "      Suba primeiro:  scripts/laco.sh <pasta> $porta <log>" >&2
  exit 2
fi

pkill -f -- "wrangler dev .*--port $porta" || true

fim=$((SECONDS + espera))
until curl -fsS -o /dev/null "http://localhost:$porta/"; do
  if [ "$SECONDS" -ge "$fim" ]; then
    echo "ERRO: a porta $porta não voltou em ${espera}s." >&2
    exit 1
  fi
  sleep 2
done
echo "porta $porta de pé de novo"
