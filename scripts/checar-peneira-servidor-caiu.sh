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
source <(sed -n '/^servidor_caiu()/,/^}/p' scripts/conferir-tv.sh)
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

[ "$falhas" = 0 ] && echo "peneira servidor_caiu: 6/6 conferidos" || { echo "peneira servidor_caiu: $falhas erro(s)"; exit 1; }
