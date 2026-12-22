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
#
# `--inspector-port`: o `wrangler dev` abre a porta de devtools em 9229 por PADRÃO, a mesma
# nos dois servidores. O segundo a subir morre com
# `Fatal uncaught kj::Exception ... ::bind(...): Address already in use ... 127.0.0.1:9229`,
# e o laço o levanta de novo em cima do mesmo conflito — o servidor cai de minuto em minuto
# e etapas de navegador reprovam por motivo que não é o código (foi o que fez o
# `tv-beta-auditoria` e o `tv-estresse` reprovarem em 08 e 09/12). Uma por porta resolve.
set -u
pasta="${1:?pasta do projeto}"
porta="${2:?porta}"
log="${3:-${TMPDIR:-/tmp}/wrangler-$porta.log}"
inspetor="${INSPECTOR_PORT:-$((porta + 1000))}"
cd "$pasta" || exit 1
while true; do
  echo "=== $(date -Is) subindo wrangler dev em :$porta (inspector :$inspetor) ($pasta) ===" >> "$log"
  bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port "$porta" \
    --inspector-port "$inspetor" >> "$log" 2>&1
  echo "=== $(date -Is) caiu (saída $?), reiniciando em 2 s ===" >> "$log"
  sleep 2
done
