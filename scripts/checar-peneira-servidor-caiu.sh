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
source <(sed -n '/^servidor_caiu()/,/^}/p;/^medicao_de_tempo()/,/^}/p;/^motivo_segunda_chance()/,/^}/p' scripts/conferir-tv.sh)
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

[ "$falhas" = 0 ] && echo "peneira servidor_caiu: 11/11 conferidos" || { echo "peneira servidor_caiu: $falhas erro(s)"; exit 1; }
