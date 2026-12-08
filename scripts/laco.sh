#!/usr/bin/env bash
# Laço de reinício do `wrangler dev` — o servidor cai sozinho durante uma
# conferência longa (o `conferir-tv.sh` completo leva ~1 h) e uma etapa que
# pega o servidor morto falha por motivo que não é o código.
#
# Uso: scripts/laco.sh <pasta do projeto> <porta> [arquivo de log]
#   scripts/laco.sh /home/user/empirefinal 8799
#   scripts/laco.sh /home/user/base-faseD    8796   (base da fase D: merge-base 0e56c0a7,
#                                                    p/ anterior-igual, inclusive a sala fixa)
#
# Solte-o com `setsid nohup scripts/laco.sh ... &`; pare com `pkill -f "laco.sh .* <porta>"`.
# Precisa do `bun run build` já feito na pasta (os roteiros rodam contra o `dist`).
set -u
pasta="${1:?pasta do projeto}"
porta="${2:?porta}"
log="${3:-${TMPDIR:-/tmp}/wrangler-$porta.log}"
cd "$pasta" || exit 1
while true; do
  echo "=== $(date -Is) subindo wrangler dev em :$porta ($pasta) ===" >> "$log"
  bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port "$porta" >> "$log" 2>&1
  echo "=== $(date -Is) caiu (saída $?), reiniciando em 2 s ===" >> "$log"
  sleep 2
done
