#!/usr/bin/env bash
# Catraca: o padrão de portas do pré-voo (checar-servidores.sh) tem de bater com o do conferir-tv.sh
# (APP :8799 e BASE_ANTERIOR). Antes disso o pré-voo à mão apontava para uma base velha (:8796) e ninguém via.
# Uso: bash scripts/checar-padrao-servidores.sh [checar-servidores.sh] [conferir-tv.sh]
#      bash scripts/checar-padrao-servidores.sh --prova    (passa com os padrões iguais, reprova com um deles mudado)
set -u
if [ "${1:-}" = "--prova" ]; then
  tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
  bash "$0" scripts/checar-servidores.sh scripts/conferir-tv.sh >/dev/null || { echo "PROVA FALHOU: os padrões de hoje deveriam bater"; exit 1; }
  sed 's/localhost:8798/localhost:8796/' scripts/checar-servidores.sh > "$tmp/cs.sh"
  if bash "$0" "$tmp/cs.sh" scripts/conferir-tv.sh >/dev/null; then echo "PROVA FALHOU: checar-servidores diferente passou"; exit 1; fi
  sed 's/BASE_ANTERIOR:-http:\/\/localhost:8798/BASE_ANTERIOR:-http:\/\/localhost:8797/' scripts/conferir-tv.sh > "$tmp/ct.sh"
  if bash "$0" scripts/checar-servidores.sh "$tmp/ct.sh" >/dev/null; then echo "PROVA FALHOU: conferir-tv diferente passou"; exit 1; fi
  echo "OK: iguais passam; mudar um dos dois reprova"; exit 0
fi
cs="${1:-scripts/checar-servidores.sh}"; ct="${2:-scripts/conferir-tv.sh}"
# padrão do pré-voo: o `else bases=(<app> <base>)`
par=$(grep -oE 'else bases=\(([^)]*)\)' "$cs" | sed -E 's/else bases=\(//; s/\)$//')
app_cs=${par%% *}; base_cs=${par##* }
app_ct=$(grep -oE '^APP="\$\{APP:-[^}]*\}' "$ct" | head -1 | sed -E 's/.*:-//; s/\}$//')
base_ct=$(grep -oE '^BASE_ANTERIOR="\$\{BASE_ANTERIOR:-[^}]*\}' "$ct" | head -1 | sed -E 's/.*:-//; s/\}$//')
echo "pré-voo: app=$app_cs base=$base_cs | conferência: app=$app_ct base=$base_ct"
[ -n "$app_cs" ] && [ -n "$base_cs" ] && [ -n "$base_ct" ] || { echo "REPROVA: não consegui ler os padrões"; exit 1; }
[ "$base_cs" = "$base_ct" ] || { echo "REPROVA: base do pré-voo ($base_cs) difere de BASE_ANTERIOR ($base_ct)"; exit 1; }
[ -z "$app_ct" ] || [ "$app_cs" = "$app_ct" ] || { echo "REPROVA: app do pré-voo ($app_cs) difere do APP da conferência ($app_ct)"; exit 1; }
echo "OK: padrões iguais"
