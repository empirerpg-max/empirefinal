#!/usr/bin/env bash
# Checagem estática de custo (plano gratuito do Cloudflare) dos arquivos do Beta da fase 2+3.
# Reprova (código 1) quando um arquivo da fase:
#   (a) usa `refetchInterval` sem `refetchIntervalInBackground: false` e sem o comentário `// custo: ok (<motivo>)`;
#   (b) usa `setInterval(` sem olhar `visibilityState` no mesmo arquivo;
#   (c) chama rota `/api/...` ou método `api.<nome>` fora das listas permitidas (as que as telas de hoje já usam,
#       mais `/api/forum/resumo` e `/api/biblioteca` — o único trabalho novo de servidor da fase).
#
# Uso: bash scripts/checar-custo-beta.sh            (arquivos da fase em src/)
#      bash scripts/checar-custo-beta.sh <pasta>    (só os .ts/.tsx dessa pasta; teste do próprio script:
#                                                    `bash scripts/checar-custo-beta.sh scripts/fixtures` deve sair com código 1)
set -u
cd "$(dirname "$0")/.."

# Rotas que as telas de hoje já usam (prefixo vale: "/api/charts" cobre "/api/charts?action=...").
ROTAS_PERMITIDAS=(
  /api/charts /api/empire-play/ /api/albuns-antigos /api/albuns /api/musicas /api/playlists /api/salvos /api/busca
  /api/artistas /api/awards /api/media/image /api/media/video /api/telegram-video /api/user/me /api/social/banners
  /api/social/posts /api/forum/comment /api/forum/meus-comentarios /api/forum/atividade-recente /api/gestao/
  /api/presave/ /api/market/banners/ativos /api/turnes/proximas-globais /api/editar
  /api/forum/resumo /api/biblioteca
)
# Métodos de `api.` que as telas de hoje da fase já usam.
API_PERMITIDAS=(
  listarAlbuns listarAlbunsAntigos getAlbum getAlbumAntigo editarAlbum editarAlbumAntigo listarPlaylists getPlaylist
  salvarPlaylist excluirPlaylist listarFaixasCatalogo listarSalvos salvarFaixa removerSalvo listarTodos meusArtistas
  listarAwardsTodos topCharts salvarLetraSincronizada listarMusicasEmChart listarAlbunsEmChart listarBannersAtivos
  listarPostsSocial salvarPostSocial buscar
)

if [ $# -ge 1 ]; then
  mapfile -t ARQUIVOS < <(find "$1" -type f \( -name '*.ts' -o -name '*.tsx' \) | sort)
else
  mapfile -t ARQUIVOS < <(
    { for d in src/components/Charts/beta src/components/Catalogo/beta src/components/Forum/beta \
               src/components/Lancamento/beta src/components/Compartilhar src/lib/charts src/lib/catalogo \
               src/lib/forum src/lib/compartilhar; do
        [ -d "$d" ] && find "$d" -type f \( -name '*.ts' -o -name '*.tsx' \)
      done
      for f in src/hooks/useResumoForum.ts src/hooks/useBiblioteca.ts src/routes/empire-play.buscar.tsx \
               src/routes/empire-play.biblioteca.tsx 'src/routes/empire-play.genero.$genero.tsx' \
               'src/routes/empire-play.album.$id.tsx' src/routes/meus-lancamentos.tsx; do
        [ -f "$f" ] && echo "$f"
      done; } | grep -v '\.test\.tsx\?$' | sort -u)
fi

falhas=0
ruim() { echo "REPROVADO $1: $2"; falhas=$((falhas+1)); }

for f in "${ARQUIVOS[@]}"; do
  # (a) refetchInterval
  if grep -q 'refetchInterval' "$f" && ! grep -qE 'refetchIntervalInBackground:\s*false|// custo: ok \(' "$f"; then
    ruim "$f" "refetchInterval sem 'refetchIntervalInBackground: false' nem '// custo: ok (motivo)': $(grep -n 'refetchInterval' "$f" | head -1)"
  fi
  # (b) setInterval sem visibilityState
  if grep -qE 'setInterval[ (]' "$f" && ! grep -q 'visibilityState' "$f"; then
    ruim "$f" "setInterval sem checar visibilityState: $(grep -nE 'setInterval[ (]' "$f" | head -1)"
  fi
  # (c1) rotas /api/ em texto
  while IFS= read -r achado; do
    rota="${achado#*:}"; rota="${rota#[\"\'\`]}"
    ok=0; for p in "${ROTAS_PERMITIDAS[@]}"; do [[ "$rota" == "$p"* ]] && ok=1 && break; done
    [ $ok -eq 1 ] || ruim "$f" "rota fora da lista permitida: $rota (linha ${achado%%:*})"
  done < <(grep -noE "[\"'\`]/api/[A-Za-z0-9_/.-]*" "$f")
  # (c2) métodos de api.
  while IFS= read -r achado; do
    nome="${achado#*api.}"; nome="${nome%(}"
    ok=0; for m in "${API_PERMITIDAS[@]}"; do [ "$nome" = "$m" ] && ok=1 && break; done
    [ $ok -eq 1 ] || ruim "$f" "api.$nome fora da lista permitida (linha ${achado%%:*})"
  done < <(grep -noE "\bapi\.[a-z][A-Za-z]*\(" "$f")
done

if [ "$falhas" -eq 0 ]; then echo "custo beta: ${#ARQUIVOS[@]} arquivos da fase, nenhuma violação"; exit 0; fi
echo "custo beta: $falhas violação(ões)"; exit 1
