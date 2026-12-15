#!/usr/bin/env bash
# As catracas DETERMINÍSTICAS do projeto, de uma vez. Não precisam de servidor, de rede nem do
# `dist`: rodam em segundos e ou passam, ou acusam uma regressão de verdade.
#
# Por que este script existe (fase 7, 15/12): a esteira completa (`bun test`) tem centenas de
# falhas de ambiente neste contêiner — sem credenciais, sem Google, e algumas dependendo de o
# servidor de prévia estar de pé. Conferir "quantas falharam" para saber se uma mudança quebrou
# algo NÃO funciona: o número oscila sozinho, e foi assim que duas regressões reais da catraca
# `original-intocado` passaram despercebidas num commit desta fase. A lição ficou:
#
#   1. para saber se você quebrou algo no `bun test` inteiro, compare a LISTA de falhas, nunca a
#      contagem;
#   2. antes disso, rode ESTE script — ele isola as catracas que não dependem de ambiente, que
#      são justamente as que guardam as decisões do dono.
#
# Uso: bash scripts/catracas.sh
set -uo pipefail
cd "$(dirname "$0")/.."

falhou=0
passo() {
  printf '\n\033[1m== %s ==\033[0m\n' "$1"
  shift
  if "$@"; then printf '\033[32mOK\033[0m\n'; else printf '\033[31mFALHOU\033[0m\n'; falhou=1; fi
}

passo "o ORIGINAL não muda (original-intocado)" bun test scripts/original-intocado.test.ts
passo "cor crua por arquivo só pode cair (cor-sem-token)" bun scripts/cor-sem-token.ts --conferir
passo "o que sobrou de cor crua é só branco e preto (tokenizar-cores)" bun test scripts/tokenizar-cores.test.ts
passo "contraste da paleta do Modo claro" bun test scripts/tema-claro-contraste.test.ts
passo "arquivo morto (morto-de-verdade)" bun test scripts/morto-de-verdade.test.ts
passo "erro que o jogador nunca vê (unslop)" bun scripts/unslop-detector.ts
passo "o próprio detector do unslop" bun test scripts/unslop-detector.test.ts
# O tsc tem UM erro conhecido e antigo no backend (adminAlbunsD1Controller.ts: "An expression of
# type 'void' cannot be tested for truthiness"), que não é desta fase e não foi pedido para mexer.
# A catraca ignora exatamente esse e reprova com qualquer outro — assim um erro novo não se
# esconde atrás do antigo.
tsc_sem_o_antigo() {
  local saida
  saida="$(npx tsc --noEmit -p tsconfig.json 2>&1 | grep -E "error TS" | grep -v "adminAlbunsD1Controller.ts(175,30): error TS1345")"
  [ -z "$saida" ] || { printf '%s\n' "$saida"; return 1; }
}
passo "tipos (tsc, fora o erro antigo do backend)" tsc_sem_o_antigo

printf '\n'
if [ "$falhou" = 0 ]; then printf '\033[32mTODAS AS CATRACAS PASSARAM\033[0m\n'; else printf '\033[31mALGUMA CATRACA REPROVOU (ver acima)\033[0m\n'; fi
exit "$falhou"
