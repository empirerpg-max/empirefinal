#!/usr/bin/env bash
# Pré-voo da conferência: os servidores estão de pé E servindo um app que ARRANCA?
#
# Por que existe: em 09/12 o `wrangler dev` reiniciou no meio de um `bun run build` e
# ficou servindo um HTML que apontava para `/assets/index-B00E1C0o.js`, apagado pelo
# build que terminou depois. O servidor respondia 200 em `/` — mas o bundle dava 404, o
# app não arrancava e TODA etapa de navegador reprovava por 30 s de espera. Uma hora de
# conferência perdida por um 404 que leva 2 s para achar.
#
# REGRA que sai disto: `bun run build` com os servidores PARADOS, ou reiniciá-los depois.
#
# Uso: scripts/checar-servidores.sh [url ...]   (padrão: :8799 e :8796)
set -u
# `"$@"` entre aspas com valor padrão viraria UM argumento só ("url1 url2"); por isso o
# padrão entra como array.
if [ "$#" -gt 0 ]; then bases=("$@"); else bases=(http://localhost:8799 http://localhost:8796); fi
falhas=0
for base in "${bases[@]}"; do
  # Via arquivo (e não `curl | tr`): num cano o `$?` é do `tr`, e a porta morta
  # passava por "HTML sem assets" em vez de "não respondeu em /".
  tmp=$(mktemp)
  curl -sf --compressed --max-time 10 -o "$tmp" "$base/" || { echo "FALHA $base: não respondeu em /"; falhas=$((falhas+1)); rm -f "$tmp"; continue; }
  html=$(tr -d "\0" < "$tmp"); rm -f "$tmp"
  # Os arquivos que a página manda o navegador buscar (script e modulepreload).
  mapfile -t ativos < <(printf '%s' "$html" | grep -oE '/assets/[A-Za-z0-9._-]+\.(js|css)' | sort -u)
  if [ "${#ativos[@]}" -eq 0 ]; then
    echo "FALHA $base: o HTML não referencia nenhum /assets/*.js (app não arranca)"; falhas=$((falhas+1)); continue
  fi
  faltando=0
  for a in "${ativos[@]}"; do
    cod=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$base$a")
    [ "$cod" = 200 ] || { echo "FALHA $base$a: HTTP $cod (bundle apagado por um build com o servidor de pé?)"; faltando=$((faltando+1)); }
  done
  if [ "$faltando" -gt 0 ]; then
    echo "        $base: $faltando de ${#ativos[@]} arquivos faltando — pare os servidores, \`bun run build\`, suba de novo"
    falhas=$((falhas+1))
  else
    echo "OK    $base: ${#ativos[@]} arquivo(s) do app respondendo 200"
  fi
done
[ "$falhas" = 0 ] || exit 1
