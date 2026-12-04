#!/usr/bin/env bash
# Conferência única da Empire TV (fase 1d): roda tudo e imprime UMA linha por
# etapa ("OK"/"FALHOU"). Só quando algo falha mostra as últimas linhas daquela
# etapa. Feito para economizar leitura: quem chama lê o resumo, não páginas de log.
#
# Uso: scripts/conferir-tv.sh            (tudo)
#      PULAR=navegador scripts/conferir-tv.sh   (só testes e tsc)
# Precisa dos servidores rodando: app em :8799, base da fase em :8798
# (BASE_ANTERIOR) e base com sala fixa em :8797 (BASE_SALA).
set -u
cd "$(dirname "$0")/.."
LOG="${TMPDIR:-/tmp}/conferir-tv"; mkdir -p "$LOG"
BASE_ANTERIOR="${BASE_ANTERIOR:-http://localhost:8798}"   # base da fase (c805f06)
BASE_SALA="${BASE_SALA:-http://localhost:8797}"           # base com sala fixa (655e862)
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
# Os dois testes de espelho pedem um CSV local que não existe neste ambiente
# (falham igual na base); ficam fora da conta. Ajuste CONHECIDOS se mudar.
CONHECIDOS="${CONHECIDOS:-testar-espelho-albuns-d1 testar-espelho-videos-d1}"
isolados() {
  local lista=() f n
  for f in $(grep -l "mock.module" scripts/*.test.ts); do
    n=$(basename "$f" .test.ts); [[ " $CONHECIDOS " == *" $n "* ]] || lista+=("$f")
  done
  scripts/rodar-testes-isolados.sh "${lista[@]}"
}
etapa "testes isolados (mock.module)" isolados

if [ "${PULAR:-}" != "navegador" ]; then
  for r in casca-1d tv-beta-aba tv-beta-lembrar tv-beta-voltar tv-beta-chat tv-beta-menu tv-beta-formas tv-beta-notificacoes tv-enquete-nota tv-beta-auditoria; do
    [ -f "scripts/navegador/$r.mjs" ] && etapa "$r" env VERSAO=beta node "scripts/navegador/$r.mjs"
  done
  etapa "tv-estresse --checar (beta)" env VERSAO=beta node scripts/navegador/tv-estresse.mjs --checar
  # casca-1d e tv-enquete-nota rodam as duas versões sozinhos (ignoram VERSAO).
  # /tv e / contra a base da fase; a sala fixa (?sala=ao-vivo) não existe nela,
  # então essa rota compara com a base que já tem a sala fixa.
  etapa "anterior-igual (/tv, /)" env ANTES="$BASE_ANTERIOR" ROTAS="/tv,/,/perfil" node scripts/navegador/anterior-igual.mjs
  # Task 15 mexeu no sino e no Meu Império: o painel do sino ABERTO (/, /perfil, /tv) tem de ficar igual.
  etapa "anterior-igual (sino aberto)" env ANTES="$BASE_ANTERIOR" ROTAS="/,/perfil,/tv" SINO=aberto node scripts/navegador/anterior-igual.mjs
  etapa "anterior-igual (sala fixa)" env ANTES="$BASE_SALA" ROTAS="/tv?sala=ao-vivo" node scripts/navegador/anterior-igual.mjs
fi

echo "----"
[ "$falhas" -eq 0 ] && echo "TUDO OK" || echo "$falhas etapa(s) falharam"
exit "$falhas"
