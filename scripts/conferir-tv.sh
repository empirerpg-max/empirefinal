#!/usr/bin/env bash
# Conferência única da Empire TV (fase 1d): roda tudo e imprime UMA linha por
# etapa ("OK"/"FALHOU"). Só quando algo falha mostra as últimas linhas daquela
# etapa. Feito para economizar leitura: quem chama lê o resumo, não páginas de log.
#
# Uso: scripts/conferir-tv.sh            (tudo)
#      PULAR=navegador scripts/conferir-tv.sh   (só testes e tsc)
# Precisa dos servidores rodando: app em :8799, base da fase em :8798
# (BASE_ANTERIOR, padrão http://localhost:8798).
set -u
cd "$(dirname "$0")/.."
LOG="${TMPDIR:-/tmp}/conferir-tv"; mkdir -p "$LOG"
BASE_ANTERIOR="${BASE_ANTERIOR:-http://localhost:8798}"
ERROS_TSC_CONHECIDOS="${ERROS_TSC_CONHECIDOS:-1}"
falhas=0

etapa() { # nome, comando...
  local nome="$1"; shift
  local arq="$LOG/$(echo "$nome" | tr ' /' '__').log"
  if "$@" > "$arq" 2>&1; then
    echo "OK      $nome $(grep -Eo '[0-9]+ ?/ ?[0-9]+|[0-9]+ pass' "$arq" | tail -1)"
  else
    echo "FALHOU  $nome  (log: $arq)"; tail -20 "$arq" | sed 's/^/        /'
    falhas=$((falhas+1))
  fi
}

checar_tsc() {
  local n; n=$(bunx tsc --noEmit -p . 2>&1 | tee /dev/stderr | grep -c "error TS")
  echo "erros tsc: $n (conhecidos: $ERROS_TSC_CONHECIDOS)"
  [ "$n" -le "$ERROS_TSC_CONHECIDOS" ]
}

etapa "tsc" checar_tsc
etapa "testes src" bun test src
etapa "testes isolados (mock.module)" scripts/rodar-testes-isolados.sh

if [ "${PULAR:-}" != "navegador" ]; then
  for r in tv-beta-aba tv-beta-voltar tv-beta-chat tv-beta-menu tv-beta-formas; do
    [ -f "scripts/navegador/$r.mjs" ] && etapa "$r" env VERSAO=beta node "scripts/navegador/$r.mjs"
  done
  etapa "tv-estresse --checar (beta)" env VERSAO=beta node scripts/navegador/tv-estresse.mjs --checar
  etapa "anterior-igual" env ANTES="$BASE_ANTERIOR" ROTAS="${ROTAS:-/tv,/tv?sala=ao-vivo,/}" node scripts/navegador/anterior-igual.mjs
fi

echo "----"
[ "$falhas" -eq 0 ] && echo "TUDO OK" || echo "$falhas etapa(s) falharam"
exit "$falhas"
