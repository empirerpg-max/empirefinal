#!/usr/bin/env bash
# Todo teste do Social (scripts/social-*.test.ts) tem de rodar em alguma etapa do conferir-tv.sh:
#   - com `mock.module`: entra sozinho em "testes isolados" (a etapa acha pelo grep);
#   - sem `mock.module`: precisa estar NOMEADO na etapa "testes do Social no D1 (fase 4)".
# Teste novo que ficar fora das duas REPROVA aqui (antes passava calado: nenhuma etapa o rodava).
# Uso: bash scripts/checar-testes-na-lista.sh [pasta-dos-testes] [conferir-tv.sh]
#      bash scripts/checar-testes-na-lista.sh --prova     (prova nos dois sentidos, em pasta temporária)
set -u
if [ "${1:-}" = "--prova" ]; then
  tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
  cp scripts/social-*.test.ts "$tmp"/
  bash "$0" "$tmp" scripts/conferir-tv.sh >/dev/null || { echo "PROVA FALHOU: o conjunto de hoje deveria passar"; exit 1; }
  echo "describe('novo', () => {});" > "$tmp/social-novo-sem-lista.test.ts"
  if bash "$0" "$tmp" scripts/conferir-tv.sh >/dev/null; then echo "PROVA FALHOU: teste fora da lista passou"; exit 1; fi
  echo "mock.module('x', () => ({}));" > "$tmp/social-novo-sem-lista.test.ts"
  bash "$0" "$tmp" scripts/conferir-tv.sh >/dev/null || { echo "PROVA FALHOU: teste com mock.module entra sozinho"; exit 1; }
  echo "OK: passa com o conjunto de hoje, reprova o teste solto, aceita o que usa mock.module"
  exit 0
fi
pasta="${1:-scripts}"; lista="${2:-scripts/conferir-tv.sh}"
falta=0
for f in "$pasta"/social-*.test.ts; do
  [ -e "$f" ] || continue
  n=$(basename "$f")
  grep -q "mock.module" "$f" && continue
  if ! grep -q "scripts/$n" "$lista"; then echo "FORA DA LISTA: $n (sem mock.module e não nomeado em $lista)"; falta=1; fi
done
[ "$falta" -eq 0 ] && echo "OK: todo scripts/social-*.test.ts roda em alguma etapa"
exit "$falta"
