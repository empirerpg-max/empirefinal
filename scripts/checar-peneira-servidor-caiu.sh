#!/usr/bin/env bash
# Prova da peneira `servidor_caiu` do conferir-tv.sh (fase D, item 1 do bloco do navegador).
#
# Por que existe: numa conferência longa o `wrangler dev` cai sozinho e o `laco.sh` o
# levanta em 2 s. Um roteiro que pega essa janela falha por motivo que NÃO é o código —
# aconteceu com o `tv-beta-auditoria` (669/671 OK e um 500 num arquivo de /assets/), e
# achar isso à mão custou leitura de log do servidor. A peneira manda repetir a etapa UMA
# vez nesse caso; este script prova que ela casa com a queda REAL (fixture do log que
# falhou) e NÃO casa com falha de verdade — uma peneira larga aprovaria qualquer reprova.
set -u
cd "$(dirname "$0")/.."
# Usa a MESMA função do conferir-tv.sh (copiada do arquivo, não reescrita aqui: peneira que
# divergisse do que roda na conferência não provaria nada).
source <(sed -n '/^servidor_caiu()/,/^}/p;/^medicao_de_tempo()/,/^}/p;/^motivo_segunda_chance()/,/^}/p;/^etapa()/,/^}/p;/^TENTATIVAS_SERVIDOR=/p;/^TENTATIVAS_JITTER=/p' scripts/conferir-tv.sh)
REPETIR_UMA_VEZ="${REPETIR_UMA_VEZ:-casca-movimento}"
falhas=0
casa() { servidor_caiu "$1" && echo "  casou     $2" || { echo "  NÃO casou $2 (devia casar)"; falhas=$((falhas+1)); }; }
nao_casa() { servidor_caiu "$1" && { echo "  casou     $2 (NÃO devia)"; falhas=$((falhas+1)); } || echo "  ignorou   $2"; }

t=$(mktemp -d); trap 'rm -rf "$t"' EXIT
# Queda real: log do tv-beta-auditoria quando o :8799 morreu no meio (08/12, 20:40).
casa scripts/fixtures/etapa-servidor-caiu.log.txt "queda real do :8799 (fixture)"
# Queda sintética: a etapa começou com a porta já fechada.
printf 'page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:8799/tv\n' > "$t/recusada.log"
casa "$t/recusada.log" "porta recusada"
# Falhas de VERDADE: nenhuma pode ganhar segunda chance.
printf 'FALHA 390px: texto cortado com "…" no botão Tá na Mídia\n1/2 OK\n' > "$t/texto.log"
nao_casa "$t/texto.log" "texto cortado numa aba"
printf 'DIFERE inicio-390-jogador  1423 px diferentes\n\n1 diferenças (12 combinações)\n' > "$t/difere.log"
nao_casa "$t/difere.log" "anterior-igual DIFERE"
# Servidor VIVO respondendo 500 numa rota de API é bug do código, não queda.
printf 'FALHA console: Failed to load resource: the server responded with a status of 500 (Internal Server Error) (http://localhost:8799/api/tv/sala)\n' > "$t/api500.log"
nao_casa "$t/api500.log" "500 em /api/ (servidor vivo)"
printf 'FALHA alvo de toque 32 px (mínimo 44) no botão de ano\n' > "$t/toque.log"
nao_casa "$t/toque.log" "alvo de toque pequeno"

# Segunda chance por REINÍCIO observado (R32): vale o PID que escuta a porta mudar durante a etapa, qualquer que seja o texto do
# erro. Um TimeoutError sem reinício continua reprovando. `pids_servidores` é trocada por um valor fixo para o teste.
printf 'FALHA beta news-editor: TimeoutError: locator.click: Timeout 30000ms exceeded.\n' > "$t/timeout.log"
pids_servidores() { echo "111/222"; }
motivo_segunda_chance "$t/timeout.log" "imprensa-4" "111/222" >/dev/null \
  && { echo "  perdoou   timeout SEM reinício (NÃO devia)"; falhas=$((falhas+1)); } || echo "  ignorou   timeout sem reinício"
m=$(motivo_segunda_chance "$t/timeout.log" "imprensa-4" "111/999") \
  && { [[ "$m" == *"reiniciou durante a etapa"* ]] && echo "  perdoou   timeout COM reinício (motivo: reiniciou)" || { echo "  motivo errado: $m"; falhas=$((falhas+1)); }; } \
  || { echo "  NÃO perdoou timeout COM reinício (devia)"; falhas=$((falhas+1)); }
m=$(motivo_segunda_chance "scripts/fixtures/etapa-servidor-caiu.log.txt" "imprensa-4" "111/222") \
  && { [[ "$m" == *"/assets/"* ]] && echo "  perdoou   queda de /assets/ (motivo: assets, sem precisar de reinício)" || { echo "  motivo errado: $m"; falhas=$((falhas+1)); }; } \
  || { echo "  NÃO perdoou a queda de /assets/ (devia)"; falhas=$((falhas+1)); }
motivo_segunda_chance "$t/texto.log" "imprensa-4" "111/222" >/dev/null \
  && { echo "  perdoou   falha de verdade sem reinício (NÃO devia)"; falhas=$((falhas+1)); } || echo "  ignorou   falha de verdade sem reinício"
pids_servidores() { echo "/222"; }  # servidor caído no fim da etapa (sem PID) também conta como reinício
motivo_segunda_chance "$t/timeout.log" "imprensa-4" "111/222" >/dev/null && echo "  perdoou   porta sem PID no fim (conta como reinício)" || { echo "  NÃO perdoou porta sem PID (devia)"; falhas=$((falhas+1)); }

# ---------------------------------------------------------------------------------------
# QUANTAS tentativas cada motivo vale (11/12). A peneira acima diz SE a etapa ganha outra
# chance; aqui prova-se o número, porque é ele que decide se a conferência mente.
#
# Por que mais de uma repetição: `wrangler dev` morre sozinho quando o ProxyWorker dele leva
# um "Network connection lost" (bug do wrangler, no log interno dele). Em 11/12 isso derrubou
# o :8799 quatro vezes numa rodada e `tv-beta-notificacoes` gastou as DUAS tentativas que
# tinha nas duas quedas. Mas afrouxar isso é perigoso: se falha de produto ganhasse
# repetição, a conferência aprovaria defeito calada. Daí os três casos abaixo.
conferir_tentativas() { # nome do caso, vezes que o comando falha, servidor morre entre tentativas?, nome da etapa, tentativas esperadas, veredito esperado
  local caso="$1" falha_ate="$2" morre="$3" nome="$4" esperado="$5" veredito="$6"
  local contador="$t/n-$RANDOM"; echo 0 > "$contador"
  comando_de_prova() {
    local n; n=$(( $(cat "$contador") + 1 )); echo "$n" > "$contador"
    echo "FALHA beta: TimeoutError: locator.click: Timeout 30000ms exceeded."
    [ "$n" -le "$falha_ate" ] && return 1 || return 0
  }
  # Servidor que morre = o PID que escuta a porta muda a cada tentativa (é o que `etapa` observa:
  # lê antes de rodar e `motivo_segunda_chance` lê depois). Preso ao contador de execuções para
  # que as duas leituras de uma mesma tentativa batam entre si.
  pids_servidores() { if [ "$morre" = sim ]; then echo "111/$(cat "$contador")"; else echo "111/222"; fi; }
  esperar_servidores() { :; }
  LOG="$t"; falhas=0
  local saida; saida=$(etapa "$nome" comando_de_prova)
  local n; n=$(cat "$contador")
  # o veredito é a linha que começa com OK/FALHOU — antes dela vêm as linhas de "repetindo".
  local v; v=$(printf '%s\n' "$saida" | grep -oE '^(OK|FALHOU)' | tail -1)
  if [ "$n" = "$esperado" ] && [ "$v" = "$veredito" ]; then
    echo "  $caso: $n tentativa(s), $v"
  else
    echo "  $caso: $n tentativa(s) e $v (esperado $esperado e $veredito)"; erros_t=$((erros_t+1))
  fi
}
erros_t=0
# Falha de PRODUTO (servidor vivo, mesmo PID): uma tentativa e reprova. É o caso que protege tudo.
conferir_tentativas "falha de produto" 9 nao "imprensa-4" 1 FALHOU
# Servidor morto comprovado (PID da porta mudou): até TENTATIVAS_SERVIDOR, e aí reprova.
conferir_tentativas "servidor morto sempre" 9 sim "imprensa-4" 3 FALHOU
# Servidor morto nas duas primeiras e vivo na terceira: aprova na 3a (o caso de 11/12 que, com
# uma repetição só, reprovava uma etapa sem defeito nenhum).
conferir_tentativas "servidor morto 2x, passa na 3a" 2 sim "imprensa-4" 3 OK
# Jitter de medição continua com duas tentativas (não entra na tolerância maior).
conferir_tentativas "jitter de medição" 9 nao "casca-movimento" 2 FALHOU
# e os padrões são esses mesmos (número literal acima não pode seguir um afrouxamento calado).
[ "$TENTATIVAS_SERVIDOR" = 3 ] && [ "$TENTATIVAS_JITTER" = 2 ] \
  && echo "  padrões: servidor 3 tentativas, jitter 2" \
  || { echo "  padrões mudaram: servidor $TENTATIVAS_SERVIDOR, jitter $TENTATIVAS_JITTER (esperado 3 e 2)"; erros_t=$((erros_t+1)); }
falhas=$((falhas+erros_t))

[ "$falhas" = 0 ] && echo "peneira servidor_caiu: 16/16 conferidos" || { echo "peneira servidor_caiu: $falhas erro(s)"; exit 1; }
