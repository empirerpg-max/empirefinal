#!/usr/bin/env bash
# Conferência única da Empire TV (fase 1d): roda tudo e imprime UMA linha por
# etapa ("OK"/"FALHOU"). Só quando algo falha mostra as últimas linhas daquela
# etapa. Feito para economizar leitura: quem chama lê o resumo, não páginas de log.
#
# Uso: scripts/conferir-tv.sh            (tudo)
#      PULAR=navegador scripts/conferir-tv.sh   (só testes e tsc)
# Precisa dos servidores rodando: app em :8799 e a base da fase em :8798
# (BASE_ANTERIOR e BASE_SALA, as duas na MESMA base — ver abaixo).
#   scripts/laco.sh /home/user/empirefinal 8799
#   scripts/laco.sh /home/user/base-fase4  8798   (git worktree add /home/user/base-fase4 4fbfbf8)
# A base de :8798 e o ponto de onde a fase saiu. NA HORA DO MERGE ela passa a ser o `main` de
# ANTES do merge, nao o ponto de partida da fase: senao o que o main mudou sozinho no meio
# (ex.: as 39 entregas do forum de 09-11/12) aparece no `anterior-igual` como se fosse da fase.
#   git worktree add /home/user/base-main <main antes do merge> && bun run build  (la dentro)
set -u
cd "$(dirname "$0")/.."
LOG="${TMPDIR:-/tmp}/conferir-tv"; mkdir -p "$LOG"
# Base da fase 4: o merge-base da branch com o main (4fbfbf8, a fase D já no main). As bases
# velhas (0e56c0a7 da fase D em :8796, c805f06 e 655e862 das fases 1d/2+3) ficaram para trás —
# comparar com elas provava "idêntico à versão de fases atrás", não à versão de hoje.
# A sala fixa (`?sala=ao-vivo`) JÁ existe nela, então uma base só serve às duas
# variáveis; BASE_SALA continua separada para o dia em que a base da sala divergir.
APP="${APP:-http://localhost:8799}"                        # este repositório
BASE_ANTERIOR="${BASE_ANTERIOR:-http://localhost:8798}"   # merge-base da fase em curso (4b: 8bfc98c; fase 4: 4fbfbf8)
BASE_SALA="${BASE_SALA:-$BASE_ANTERIOR}"                  # mesma base (tem a sala fixa)
ERROS_TSC_CONHECIDOS="${ERROS_TSC_CONHECIDOS:-1}"
falhas=0

# O `wrangler dev` cai sozinho numa conferencia longa e o `laco.sh` o levanta em 2 s.
# Um roteiro que pega essa janela falha por motivo que NAO e o codigo: o servidor
# devolve 500 no arquivo que ja estava servindo e ERR_FAILED nos seguintes. Essa
# assinatura (so em arquivos de /assets/, ou porta recusada) vale UMA repeticao da
# etapa; qualquer outra falha reprova na hora, sem segunda chance.
# Repetir na hora cai no mesmo buraco: o `laco.sh` leva ~2 s para levantar o
# `wrangler dev` e mais alguns para ele responder. Sem esta espera a 2a tentativa
# reprova igual, e foi o que aconteceu com `meus-lancamentos-2-3` e `editor-2-3`.
esperar_servidores() {
  local i
  for i in $(seq 1 40); do
    if curl -sf -o /dev/null --max-time 3 "$APP" && curl -sf -o /dev/null --max-time 3 "$BASE_ANTERIOR"; then
      [ "$i" -gt 1 ] && echo "        (servidores de pé depois de ~$((i * 3)) s)"
      return 0
    fi
    sleep 3
  done
  echo "        (servidores NÃO voltaram em 2 min; repetindo mesmo assim)"
}

# Etapas de MEDIÇÃO DE TEMPO: as janelas de duração (ex.: "⋯ abre 0,18–0,3 s") foram
# calibradas em máquina mais rápida, e neste contêiner a medida inclui o custo de agendar
# quadro — a etapa reprova por alguns centésimos, numa checagem DIFERENTE a cada rodada.
# Provado em 09/12: rodando o `casca-movimento` contra a BASE (0e56c0a7, código de antes da
# fase D) deu 68/69 numa rodada (⋯ abre: 0,321/0,307/0,316 em 3 remedidas) e 69/69 na
# seguinte. Logo: jitter do ambiente, não regressão. Ganham UMA repetição; reprovar duas
# vezes seguidas continua reprovando.
REPETIR_UMA_VEZ="${REPETIR_UMA_VEZ:-casca-movimento}"
medicao_de_tempo() { # nome da etapa
  case " $REPETIR_UMA_VEZ " in *" $1 "*) return 0;; *) return 1;; esac
}

servidor_caiu() { # arquivo de log da etapa
  grep -qE '(500 \(Internal Server Error\)|net::ERR_FAILED) \(https?://[^)]*/assets/|/assets/[^ ]+ (500|net::ERR_FAILED)|ERR_CONNECTION_REFUSED|ECONNREFUSED' "$1"
}

# Reinício do servidor DURANTE a etapa (ruling R32): em vez de reconhecer a mensagem de erro (perdoar "TimeoutError"
# perdoaria o sintoma de um defeito de produto), observa-se o PID que escuta cada porta antes e depois da etapa. O
# `laco.sh` levanta um `workerd` novo a cada queda, então PID diferente = o servidor reiniciou no meio. Sem reinício,
# um timeout continua reprovando na hora.
pid_porta() { # porta
  lsof -nP -iTCP:"$1" -sTCP:LISTEN -t 2>/dev/null | sort | head -1
}
pids_servidores() { # "pid_app/pid_anterior"
  echo "$(pid_porta "${APP##*:}")/$(pid_porta "${BASE_ANTERIOR##*:}")"
}

# Por que a etapa que falhou ganha outra chance (vazio = não ganha). Argumentos: log da etapa, nome,
# PIDs de antes. Grava em MOTIVO_TIPO se a causa foi o servidor morrer ("servidor") ou jitter de
# medição ("jitter"): são tolerâncias diferentes (ver TENTATIVAS_SERVIDOR).
motivo_segunda_chance() {
  if servidor_caiu "$1"; then printf 'servidor\tservidor caiu no meio (arquivo de /assets/ sem resposta)\n'; return 0; fi
  local agora; agora=$(pids_servidores)
  if [ "$3" != "$agora" ]; then printf 'servidor\tservidor reiniciou durante a etapa (PID de antes %s, de agora %s)\n' "$3" "$agora"; return 0; fi
  if medicao_de_tempo "$2"; then printf 'jitter\tetapa de medição de tempo (jitter do contêiner)\n'; return 0; fi
  return 1
}

# Quantas tentativas uma etapa pode ter ao todo, por motivo.
#
# `wrangler dev` morre sozinho (saída 0) quando o ProxyWorker dele leva um "Network connection lost"
# — bug do próprio wrangler, registrado no log interno dele
# (`~/.config/.wrangler/logs/wrangler-*.log`: "Error in ProxyController: Error inside ProxyWorker ...
# cause: Network connection lost."). Em 11/12 isso aconteceu 4 vezes numa rodada, e `tv-beta-notificacoes`
# (a etapa que abre e fecha mais contextos de navegador, o que provoca o bug) caiu nas DUAS tentativas
# que tinha. Com uma repetição só, a conferência passa a depender de sorte, e não dá para apresentar
# "passou" assim. Então queda de servidor COMPROVADA (PID da porta mudou, ou /assets/ sem resposta)
# vale até 3 tentativas; jitter de medição continua valendo 2, e falha de produto continua reprovando
# na primeira — nada aqui perdoa mensagem de erro, só servidor morto com prova.
TENTATIVAS_SERVIDOR="${TENTATIVAS_SERVIDOR:-3}"
TENTATIVAS_JITTER="${TENTATIVAS_JITTER:-2}"

# DE="<trecho do nome>": retoma a conferência a partir da primeira etapa cujo nome contém o trecho,
# pulando as de antes. Existe porque uma rodada completa leva ~2 h e o limite de tempo de tarefa em
# segundo plano já a cortou duas vezes (12/12) depois de 60 etapas boas — repetir tudo do zero gasta
# duas horas de CPU para reconfirmar o que já passou. Uso: DE=charts-2-3 scripts/conferir-tv.sh
DE="${DE:-}"
pulando=0; [ -n "$DE" ] && pulando=1

etapa() { # nome, comando...
  local nome="$1"; shift
  # `${pulando:-0}` e `${DE:-}`: a prova da peneira (checar-peneira-servidor-caiu.sh) recorta esta função
  # para um shell próprio, onde as variáveis de fora não existem e `set -u` derruba tudo.
  if [ "${pulando:-0}" = 1 ]; then
    case "$nome" in
      *"${DE:-}"*) pulando=0 ;;
      *) echo "PULADO  $nome (DE=${DE:-})"; return 0 ;;
    esac
  fi
  local arq="$LOG/$(echo "$nome" | tr ' /' '__').log"
  local pids_antes motivo tipo limite tentativa=1 sufixo
  while :; do
    pids_antes=$(pids_servidores)
    if "$@" > "$arq" 2>&1; then
      sufixo=""; [ "$tentativa" -gt 1 ] && sufixo=" (${tentativa}a tentativa)"
      echo "OK      $nome $(grep -Eo '[0-9]+ ?/ ?[0-9]+|[0-9]+ pass' "$arq" | tail -1)$sufixo"
      return 0
    fi
    if ! motivo=$(motivo_segunda_chance "$arq" "$nome" "$pids_antes"); then break; fi
    tipo="${motivo%%	*}"; motivo="${motivo#*	}"
    if [ "$tipo" = servidor ]; then limite="$TENTATIVAS_SERVIDOR"; else limite="$TENTATIVAS_JITTER"; fi
    if [ "$tentativa" -ge "$limite" ]; then
      echo "        $nome: $motivo, mas já gastou as $limite tentativas"
      break
    fi
    tentativa=$((tentativa+1))
    echo "        $nome: $motivo; repetindo (tentativa $tentativa de $limite)"
    esperar_servidores
  done
  echo "FALHOU  $nome  (log: $arq)"; tail -20 "$arq" | sed 's/^/        /'
  falhas=$((falhas+1))
}

checar_tsc() {
  local n; n=$(bunx tsc --noEmit -p . 2>&1 | tee /dev/stderr | grep -c "error TS")
  echo "erros tsc: $n (conhecidos: $ERROS_TSC_CONHECIDOS)"
  [ "$n" -le "$ERROS_TSC_CONHECIDOS" ]
}

etapa "tsc" checar_tsc
etapa "testes src" bun test src
# O navegador não grava mais direto em tv_chat_messages (fase 1d.2): insert no app = selo "equipe" imitável.
sem_insert_direto() {
  # multilinha: .from("tv_chat_messages") seguido de .insert (na mesma linha ou nas seguintes)
  local achou
  achou=$(grep -rzoP "from\(\s*[\"']tv_chat_messages[\"']\s*\)\s*\.insert" src --include=*.ts --include=*.tsx | tr '\0' '\n')
  [ -z "$achou" ] || { echo "insert direto em tv_chat_messages no app (use /api/tv/chat/enviar):"; echo "$achou"; return 1; }
}
etapa "sem insert direto em tv_chat_messages (src)" sem_insert_direto
# Chaves de todo insert em tv_chat_messages x colunas de types.ts (só essa tabela; resto = pendência).
etapa "colunas tv_chat_messages (types.ts)" bun test scripts/chat-tv-colunas.test.ts
# Fase 2+3: custo (polling/rotas fora da lista) e testes dos scripts novos (inventário, custo, rotas).
etapa "custo beta (estático)" bash scripts/checar-custo-beta.sh
# Tela cheia do Beta com cabeçalho desce pela área segura do topo (hora/bateria do iPhone não cobrem o título).
etapa "área segura do topo (estático)" node scripts/checar-area-segura.mjs
# A peneira que dá segunda chance a etapa de navegador (servidor_caiu, acima) tem de
# continuar estreita: uma peneira larga aprovaria qualquer reprova, calada.
etapa "peneira do servidor caído (prova)" bash scripts/checar-peneira-servidor-caiu.sh
# Mesma ideia para o veredito de pixels do `anterior-igual`: o controle (mesmo servidor
# contra ele mesmo) absolve ruído de rasterização, e NÃO pode absolver diferença real.
etapa "veredito de pixels do anterior-igual (prova)" bun test scripts/anterior-igual-ruido.test.ts
etapa "controle de HTML do anterior-igual (prova)" bun test scripts/anterior-igual-html-ruido.test.ts
etapa "exceção ganchos-r24 (prova + catraca)" bun test scripts/ganchos-r24.test.ts
etapa "exceção script-tema (prova + catraca)" bun test scripts/script-tema.test.ts
etapa "exceção tokens-de-cor (prova + catraca)" bun test scripts/tokens-de-cor.test.ts
etapa "substituidor de cores (catraca)" bun test scripts/tokenizar-cores.test.ts
# Escopo da fase 5: o ORIGINAL não muda, o claro só se soma (pedido do dono, 14/12).
etapa "o ORIGINAL não muda (catraca de escopo)" bun test scripts/original-intocado.test.ts
# Fase 6: nenhum arquivo de src/ ou backend/src/ sem ninguém que o importe. O número só pode
# cair. Depois de apagar, regravar a base (o comando está no cabeçalho do próprio teste).
etapa "arquivo morto (catraca)" bun test scripts/morto-de-verdade.test.ts
# A auditoria só mede a tela cadastrada: a lacuna de cobertura fica registrada e só pode cair.
etapa "cobertura da auditoria (rota sem cena)" bun test scripts/rota-sem-cena.test.ts
# Branco cru sobre superfície: o caso sem ambiguidade do Modo claro (o fundo é do próprio elemento).
etapa "branco cru sobre superfície (catraca)" bun test scripts/branco-sobre-superficie.test.ts
etapa "sem branco cru no app (catraca)" bun test scripts/sem-branco-cru.test.ts
etapa "deslize de publicar faixa (catraca)" bun test scripts/deslize-publicar.test.ts
etapa "tinta do Pra fazer hoje (catraca)" bun test scripts/tinta-pra-fazer.test.ts
etapa "paleta clara (contraste AA)" bun test scripts/tema-claro-contraste.test.ts
etapa "escolha do tema e cobertura do claro" bun test scripts/tema.test.ts
# O comparador de alvo de toque das peças antigas tem de separar GANHO de área de ROUBO do
# toque do vizinho: juntar os dois cega a única checagem que protege a versão no ar da
# mudança global de CSS (`.toque-44 button::after`, que vale nas duas versões).
etapa "comparador de toque (prova)" bun test scripts/social-comparar-toque.test.ts
etapa "testes de scripts 2+3" bun test scripts/inventario-2-3.test.ts scripts/custo-beta.test.ts scripts/casca-abas.test.ts
# Fase 4b (Social único): a lógica do cartão (densidade, proporção, ordem das ações), a regra
# de não cortar texto com "…", a cor por artista (mesmo nome = mesma cor) e as 3 proporções do
# recorte. Testes de unidade: não precisam de servidor nem de navegador.
etapa "testes do Social único (4b)" bun test scripts/social-cartao.test.ts scripts/social-4b-sem-reticencia.test.ts scripts/social-artista-cor.test.ts scripts/social-4b-recorte.test.ts scripts/social-interagir-como-perfil.test.ts
# A rota do tópico de álbum tem de devolver o MESMO álbum da listagem (faixas, encarte,
# artista do título). Foi o bug de 09/12 no Beta: álbum sem faixa nenhuma e assinado pelo
# jogador que cadastrou. Roda isolado (usa mock.module), fora do `bun test scripts`.
etapa "álbum na rota do tópico (faixas/encarte/artista)" bun test scripts/forum-topico-album.test.ts
# Fase D (Task 1): custo do SERVIDOR por rota de caminho de jogador. Não precisa de
# servidor nem de rede: o backend roda em processo com o Google e o D1 falsos.
# `--conferir` reprova qualquer rota que fique mais cara que o gravado em
# scripts/navegador/custo-servidor.json (o "antes" da fase). Depois de uma correção
# medida e aprovada, regravar com `--gravar`.
etapa "custo do servidor por rota (fase D)" bun scripts/medir-custo-servidor.ts --conferir
# O medidor tem de continuar MEDINDO: um que devolve 0 em tudo aprovaria qualquer
# piora, calado. Roda isolado (usa mock.module), fora do `bun test scripts`.
etapa "testes do medidor de custo" bun test scripts/medir-custo-servidor.test.ts
# Fase D (Task 13): catraca das leituras SEM faixa de células. Pode cair, nunca
# subir — leitura nova de aba inteira num arquivo de caminho de jogador reprova.
# Depois de BAIXAR o número, regravar com `bun scripts/leituras-sem-faixa.ts --gravar`.
etapa "leituras sem faixa de células (catraca)" bun scripts/leituras-sem-faixa.ts --conferir
etapa "testes da catraca de leituras" bun test scripts/leituras-sem-faixa.test.ts
# d1/schema.sql tem de bater com os CREATE dos serviços (índice velho não é recriado pelo IF NOT EXISTS).
etapa "d1/schema.sql x serviços (catraca)" bun scripts/schema-vs-servico.ts
etapa "testes da catraca do schema" bun test scripts/schema-vs-servico.test.ts
# Fase D (Task 12): catraca dos intervalos que correm com a aba ESCONDIDA. Pede
# `agendarVisivel` (src/lib/intervaloVisivel.ts) em todo intervalo novo.
etapa "intervalos sem guarda de visibilidade (catraca)" bun scripts/polling-sem-visibilidade.ts --conferir
etapa "testes da catraca de intervalos" bun test scripts/polling-sem-visibilidade.test.ts
# Fase D (Task 12): catraca do `Suspense` com fallback de caixa VAZIA (miolo branco
# enquanto o pedaço `lazy` da tela chega). Estática: pega a tela nova que ninguém pôs no
# roteiro `percepcao-d.mjs`. Tela que espera o pedaço usa `EsqueletoTela`.
etapa "Suspense com caixa vazia (catraca)" bun scripts/suspense-vazio.ts --conferir
etapa "testes da catraca de Suspense vazio" bun test scripts/suspense-vazio.test.ts
# 09/12: a página de lançamento (z-140, fundo opaco) cobria o player do Beta (mini z-55),
# então dentro do tópico não havia pause. Catraca: tela cheia nova tem de avisar o player
# (registrarTelaCheia) ou entrar nas exceções do próprio teste, com motivo.
etapa "tela cheia não cobre o player (catraca)" bun test scripts/player-nao-pode-ser-coberto.test.ts
etapa "tela cheia por lazy não espera em branco" bun test scripts/tela-cheia-sem-espera-branca.test.ts
# Fórum: tocar num tópico tem de abrir NA HORA (servidor lento de propósito; prévia da lista + cache do tópico).
etapa "fórum abre o tópico na hora" node scripts/navegador/forum-abre-na-hora.mjs
# Custo do tópico em leituras da planilha (em processo, Google e D1 falsos) + a regra do espelho de comentários.
etapa "custo de abrir um tópico" scripts/rodar-testes-isolados.sh scripts/forum-topico-custo.test.ts
etapa "espera com prazo (nada opcional trava a tela)" bun test scripts/com-prazo.test.ts
etapa "borda do tópico só guarda resposta inteira" bun test scripts/borda-topico.test.ts
etapa "espelho de comentários em dia" bun test scripts/forum-espelho-comentarios.test.ts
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
etapa "replace: true com camada (catraca)" bun scripts/replace-com-camada.ts --conferir
etapa "cor sem token (styles.css duro + catraca)" bun scripts/cor-sem-token.ts --conferir
etapa "testes das catracas 2+3 da fase D" bun test scripts/catracas-2-3-fase-d.test.ts

# Testes da fase D que NÃO usam mock.module (ficam fora do runner isolado).
etapa "testes da fase D (cache compartilhado e faixas)" bun test \
  scripts/cache-derivado-de-aba.test.ts \
  scripts/semanas-edicao-charts-kv.test.ts \
  scripts/forum-topico-faixa.test.ts
etapa "testes isolados (mock.module)" isolados
# Fase 4 (Empire Social no D1): os testes do Social que NÃO usam mock.module (conversão, carga, leitura paginada,
# validação). Os que usam (escrita, seguidores, rotas de admin) já entram em "testes isolados" acima.
etapa "padrão de portas do pré-voo (catraca + prova)" bash -c "bash scripts/checar-padrao-servidores.sh && bash scripts/checar-padrao-servidores.sh --prova"
etapa "testes do Social na lista (catraca + prova)" bash -c "bash scripts/checar-testes-na-lista.sh && bash scripts/checar-testes-na-lista.sh --prova"
etapa "testes do Social no D1 (fase 4)" bun test scripts/social-d1-conversao.test.ts scripts/social-d1-migracao.test.ts \
  scripts/social-paginacao.test.ts scripts/social-posts-d1.test.ts scripts/social-validacao.test.ts scripts/social-abas.test.ts scripts/social-feed.test.ts scripts/social-perfil.test.ts scripts/social-perfis-busca.test.ts scripts/social-perfil-cache.test.ts scripts/social-imprensa.test.ts
# Explorar (grade em folha no Feed do Beta): regras puras e autor, a consulta no D1 e na planilha (74 linhas por página), e a tela.
etapa "testes do Explorar (regras e autor)" bun test scripts/social-explorar.test.ts
etapa "Explorar no D1 e na planilha" scripts/rodar-testes-isolados.sh scripts/social-explorar-d1.test.ts

if [ "${PULAR:-}" != "navegador" ]; then
  # PRÉ-VOO (2 s): os servidores servem um app que ARRANCA? Em 09/12 um `bun run build`
  # com os servidores de pé deixou o :8799 servindo um HTML que apontava para um bundle
  # já apagado (404 em /assets/index-*.js). O app não arrancava, e as 10 etapas de TV
  # reprovaram uma a uma por 30 s de espera cada — uma hora de conferência perdida por
  # um 404 que leva 2 s para achar. Aqui ABORTA em vez de contar falha: seguir adiante
  # só produziria 50 reprovações com o mesmo motivo escondido.
  echo "---- pré-voo dos servidores"
  if ! bash scripts/checar-servidores.sh "$APP" "$BASE_ANTERIOR"; then
    echo "----"
    echo "ABORTADO: pare os servidores, rode \`bun run build\` e suba-os de novo (scripts/laco.sh)."
    exit 1
  fi
  for r in casca-1d tv-beta-aba tv-beta-lembrar tv-beta-voltar tv-beta-chat tv-beta-menu tv-beta-formas tv-beta-teclado-ios tv-beta-notificacoes tv-enquete-nota tv-beta-auditoria; do
    # Roteiro da lista que não existe FALHA (renomeado/apagado não pode virar "TUDO OK" calado).
    if [ -f "scripts/navegador/$r.mjs" ]; then
      etapa "$r" env VERSAO=beta node "scripts/navegador/$r.mjs"
    else
      echo "FALHOU  $r  (roteiro scripts/navegador/$r.mjs não existe)"; falhas=$((falhas+1))
    fi
  done
  etapa "tv-estresse --checar (beta)" env VERSAO=beta node scripts/navegador/tv-estresse.mjs --checar

  # ---- Modo claro (fase 5). O escuro já roda acima (tv-beta-auditoria na lista); aqui vem o claro.
  etapa "tema (pintura, troca e versão anterior)" node scripts/navegador/tema.mjs
  etapa "contraste de não-texto (prova da sonda)" env BLOCOS=prova node scripts/navegador/contraste-nao-texto.mjs
  etapa "auditoria do Beta no CLARO (texto, 4,5:1)" env TEMA=claro node scripts/navegador/tv-beta-auditoria.mjs
  # 17/12: a folha "Publicar faixa" é alcançável pelo caminho do JOGADOR e o deslize aparece
  # pintado nos dois temas. Nasceu em 15/12 da pergunta do dono ("como tu me trouxe essas telas se
  # elas não existem?") e ficou 2 dias FORA daqui: roteiro que ninguém roda só reprova por sorte,
  # como se viu no `meus-lancamentos-2-3`. 11 s, e a catraca de arquivo não cobre isto — ela lê o
  # rótulo, não sabe dizer se a tela virou inalcançável.
  etapa "folha Publicar faixa no app (jogador, 2 temas)" node scripts/navegador/prova-pecas-no-app.mjs
  # 09/12: a página de lançamento cobria o player (mini z-55 x tela cheia z-140), então
  # dentro do tópico não havia pause. Mede o que dá pra TOCAR (elementFromPoint), não o que
  # existe no DOM — elemento visível e coberto continua inútil.
  etapa "player dentro da tela cheia" node scripts/navegador/player-tela-cheia.mjs
  # casca-1d e tv-enquete-nota rodam as duas versões sozinhos (ignoram VERSAO).
  # /tv e / contra a base da fase D (0e56c0a7); a sala fixa (?sala=ao-vivo) já existe
  # nela, então BASE_SALA aponta para a mesma base.
  # /social?novo=1 volta (R24): o composer ganhou `data-peca-social` e a classe `toque-44` (R14); a exceção NOMEADA `ganchos-r24`, aprovada pelo dono em 10/12 (R24), tira só esses dois ganchos do HTML do DEPOIS (scripts/navegador/ganchos-r24.mjs); o pixel é comparado inteiro.
  etapa "anterior-igual (Social, extração e peças)" env ETAPA=social-extracao ANTES="$BASE_ANTERIOR" ROTAS="/social,/social?novo=1" node scripts/navegador/anterior-igual.mjs
  etapa "anterior-igual (/tv, /)" env ETAPA=tv-inicio-perfil ANTES="$BASE_ANTERIOR" ROTAS="/tv,/,/perfil" node scripts/navegador/anterior-igual.mjs
  # Task 15 mexeu no sino e no Meu Império: o painel do sino ABERTO (/, /perfil, /tv) tem de ficar igual.
  # Unslop (15/12): a falha de leitura tem de aparecer COMO falha, nos dois temas. Com a rede
  # caída nos endpoints de cada tela, tem de haver "Tentar novamente" e NENHUMA frase de "vazio"
  # (era isso que as três telas mostravam quando não conseguiam ler).
  etapa "a falha de leitura vira aviso (unslop)" node scripts/navegador/unslop-erro-visivel.mjs
  etapa "anterior-igual (sino aberto)" env ETAPA=sino-aberto ANTES="$BASE_ANTERIOR" ROTAS="/,/perfil,/tv" SINO=aberto node scripts/navegador/anterior-igual.mjs
  etapa "anterior-igual (sala fixa)" env ETAPA=sala-fixa ANTES="$BASE_SALA" ROTAS="/tv?sala=ao-vivo" node scripts/navegador/anterior-igual.mjs
  # Fase 2+3 (Task 2): rotas novas do Catálogo. Telas de hoje idênticas na versão anterior.
  etapa "links-2-3" node scripts/navegador/links-2-3.mjs
  etapa "anterior-igual (catálogo, charts, fórum)" env ETAPA=catalogo-charts-forum ANTES="$BASE_ANTERIOR" ROTAS="/charts,/charts?tab=hot100,/empire-play,/empire-play/musicas,/empire-play/videos,/empire-play/albuns,/empire-play/forum,/empire-play/playlists,/artistas" node scripts/navegador/anterior-igual.mjs
  # Link direto do Fórum (`?id=`) na versão anterior: com o estado do Beta já guardado e a resposta dele lenta (2 s), abre na hora.
  etapa "anterior-igual (fórum ?id=, estado do Beta lento)" env ETAPA=forum-id-lento ANTES="$BASE_ANTERIOR" ATRASO_ESTADO_MS=2000 LARGURAS=390 ROTAS="/empire-play/forum?tab=musicas&id=abc,/empire-play/forum" node scripts/navegador/anterior-igual.mjs
  # A própria conferência do anterior-igual (servidores estáticos temporários): igual → IGUAL, CSS diferente → DIFERE, diferença grande intermitente → DIFERE.
  etapa "anterior-igual (prova do mecanismo)" node scripts/navegador/anterior-igual-prova.mjs
  # A camada do "Tocando agora" nao pode depender da animacao para aparecer: com
  # `opacity: 0` no `initial`, quando o framer-motion nao inicia a entrada ela
  # fica invisivel para sempre e depois nao fecha mais (16/12).
  etapa "camada nasce visivel (catraca)" node scripts/navegador/camada-nasce-visivel.mjs
  # Fase D (Task 12): percepção de velocidade. Com `/api/*` a 3 s, nenhuma tela do caminho de
  # jogador pode ficar com o miolo branco aos 700 ms (esqueleto ou texto), e a resposta tem de
  # mudar a tela quando chega. Tela nova com `Suspense fallback` vazio reprova aqui.
  # Veredito da 1a foto: "nada pintou" (contêiner lento) e "miolo branco" (tela quebrada)
  # são estados opostos e chamavam-se igual. O teste prende a diferença e prende que a
  # repetição cobre só o primeiro — defeito reprova na primeira tentativa.
  etapa "veredito da fase D (prova)" bun test scripts/percepcao-d-veredito.test.ts
  etapa "percepção de velocidade (fase D)" node scripts/navegador/percepcao-d.mjs
  etapa "percepção de velocidade (prova do mecanismo)" node scripts/navegador/percepcao-d.mjs --prova
  etapa "tetos de pedidos 2+3" node scripts/navegador/tetos-2-3.mjs
  # Fase 4 (E1): pedidos do Social (abrir, rolar 3 páginas, perfil do artista) contra a base de antes da fase 4 (:8798) + a prova do mecanismo.
  etapa "tetos de pedidos 4" node scripts/navegador/tetos-4.mjs
  etapa "testes dos tetos 4" bun test scripts/tetos-4.test.ts
  # E1, rodada 1 (I1): Stories, perfil do artista e link direto com a 1ª página do feed cheia de posts mais novos.
  etapa "social-i1 (Stories, perfil, link direto)" node scripts/navegador/social-i1.mjs
  # Fase 4 (E2, Tasks 8-11): peças antigas do Social (alvo 44 px, contraste e sem "…" só no Beta, voltar, pixels da versão anterior) e a tela nova (casca, feed, repost).
  etapa "social-pecas-antigas" node scripts/navegador/social-pecas-antigas.mjs
  etapa "social-4 (casca, feed, repost)" node scripts/navegador/social-4.mjs
  # Fase 4b (Social único): trilho de ações, legenda, as duas densidades do cartão, barra de
  # identidade, grade alta (Tá na Mídia), perfil único, comentários, Quem curtiu de verdade,
  # tela do post, recorte com proporções e os Vídeos no computador. Roda contra o `dist`
  # (o roteiro para com "SERVIDOR FORA DE DIA" se o :8799 estiver servindo build velho).
  etapa "social-4b (Social único)" node scripts/navegador/social-4b.mjs
  etapa "social-explorar (grade, voltar, custo do tile)" node scripts/navegador/social-explorar.mjs
  etapa "imprensa-4 (abas, News, links e modais)" node scripts/navegador/imprensa-4.mjs
  # Painel de admin da virada do Social (Gestão → Empire TV): a ordem obrigatória dos passos
  # tem de ser recusada ANTES do clique, com o motivo na tela, e nenhum rótulo cortado.
  etapa "painel-social-d1 (ordem dos passos e motivos)" node scripts/navegador/painel-social-d1.mjs
  etapa "anterior-igual (Imprensa e Social)" env ETAPA=imprensa ANTES="$BASE_ANTERIOR" ROTAS="/acervo,/social" node scripts/navegador/anterior-igual.mjs
  # Metacritic e Empirefork não têm URL própria na versão anterior: a rota leva `|clicar=<botão>`
  # e o roteiro clica na aba. Etapa separada para não mudar os dados gravados de `/acervo` e
  # `/social` acima. A fase mexeu no CSS de link dessas duas abas nas DUAS versões
  # (`[data-peca-social="imprensa-antiga"] a::after`), então sem elas a prova de "versão
  # anterior idêntica" tem buraco exatamente onde houve mudança.
  etapa "anterior-igual (Metacritic e Empirefork)" env ETAPA=imprensa-abas ANTES="$BASE_ANTERIOR" DADOS_EXTRA=imprensa ROTAS="/acervo|clicar=Metacritic,/acervo|clicar=Empirefork" node scripts/navegador/anterior-igual.mjs
  etapa "charts-2-3" node scripts/navegador/charts-2-3.mjs
  # Fase 2+3 (Tasks 8 a 11): Início, Buscar, gênero, Biblioteca e salvar (imprime "INV <id>" para o inventário).
  etapa "catalogo-2-3" node scripts/navegador/catalogo-2-3.mjs
  # Fase 2+3 (Task 12): lista do Fórum (filtros, tópico dentro da casca, link direto, falhas; imprime "INV <id>").
  etapa "forum-2-3" node scripts/navegador/forum-2-3.mjs
  # Fase 2+3 (Task 16): página do lançamento (partes comuns, comentar, reagir, responder, editar, ⋯ e ações de admin; imprime "INV <id>").
  etapa "lancamento-2-3" node scripts/navegador/lancamento-2-3.mjs
  # Fase 2+3 (Task 18): Meus lançamentos (as 3 entradas, lista, Publicar, Editar, material antigo, aba Pre-save, jogador comum; imprime "INV <id>").
  etapa "meus-lancamentos-2-3" node scripts/navegador/meus-lancamentos-2-3.mjs
  # Fase 2+3 (Task 19): editor de lançamento no visual novo; os pedidos de gravação têm de ser os MESMOS (corpo igual) do EditModal de hoje
  # (música, vídeo, álbum, foco), abrir direto no item, voltar, ⋯ do tópico, erros e larguras; imprime "INV ED-<n>".
  etapa "editor-2-3" node scripts/navegador/editor-2-3.mjs
  # Roteiros antigos da casca/Fórum que o Beta da fase 2+3 quebrou e foram atualizados (a versão anterior segue pelo caminho de hoje).
  # Celular: página do lançamento e editor cobrem a tela toda (com e sem música no mini player), como antes do layout largo.
  etapa "celular-tela-cheia" node scripts/navegador/celular-tela-cheia.mjs
  etapa "forum-link-notificacao (as duas versões)" node scripts/navegador/forum-link-notificacao.mjs
  # Comentário "Sem avaliação" (as duas versões): escolha, notas escondidas e POST com semAvaliacao.
  etapa "forum-sem-avaliacao" node scripts/navegador/forum-sem-avaliacao.mjs
  # Fase 8, entrega 1: a tela "Nova música" do Beta. Prova que ela só aparece em
  # /empire-play/gestao?tab=musica no Beta (vídeo, álbum, o painel de entrada e os atalhos ?acao=
  # do Criar continuam na Gestão de hoje, e a versão anterior nunca a vê), e que as cinco seções e
  # o Publicar funcionam — um POST só, corpo igual ao da tela de hoje, e upload que falha não
  # publica. Roda nos dois temas.
  etapa "nova música no Beta (fase 8)" node scripts/navegador/gestao-nova-musica.mjs
  etapa "painel da Gestão no Beta (fase 8)" node scripts/navegador/gestao-painel.mjs
  # Fase 8, entrega 2: a tela "Novo vídeo" do Beta. Prova que ela só aparece em
  # /empire-play/gestao?tab=video no Beta (a versão anterior e os atalhos ?acao= seguem na Gestão de
  # hoje), as seções, a folha de músicas, o recorte 16:9, o duplo aviso e que o Publicar manda UM POST
  # com os campos certos nos dois endpoints (vídeo e Empire TV pendente). Roda nos dois temas.
  etapa "novo vídeo no Beta (fase 8)" node scripts/navegador/gestao-novo-video.mjs
  # Fase 8, entrega 3a: a tela "Novo álbum" do Beta (modo Registrar, com retroativo e material
  # antigo). Prova as seções, o editor de faixa (inédita e existente), o multidisco, a folha de
  # confirmação e o Publicar — um POST só, corpo igual ao da tela de hoje. Roda nos dois temas.
  etapa "novo álbum no Beta (fase 8)" node scripts/navegador/gestao-novo-album.mjs
  # Fase 8, entrega 3b: o modo "Substituir nos Charts" da tela "Novo álbum" do Beta. Prova a troca
  # de modo (pela URL, no clique e pelo teclado), a busca só dos álbuns do próprio jogador com erro
  # visível quando a lista ou o perfil não carrega, o encarte/capa/faixas novas com o chart lido só
  # quando há faixa nova, e a folha de confirmação com o corpo do POST campo a campo e as duas
  # recusas do servidor (duplicata e pre-save) aparecendo inteiras. O encarte tem TRÊS estados e o
  # roteiro prova os três: chave ausente quando ninguém mexeu, [] quando a pessoa apagou tudo, e a
  # lista nova quando acrescentou. Roda nos dois temas.
  etapa "substituir nos charts no Beta (fase 8)" node scripts/navegador/gestao-substituir-album.mjs
  # Fase 8, entrega 4a: a tela "Lançar Faixa de Álbum" do Beta (?acao=faixa-album). Prova a lista das
  # pendentes, o passo 2 (tipos, foco, participantes, capa, áudio, letra, botões do tópico), a
  # confirmação, o envio e o POST comparado campo a campo com o do modal de hoje. Roda nos dois temas.
  # As QUATRO cenas dela (gestao-faixa-album, gestao-faixa-album-escolhida, gestao-faixa-album-tipo e
  # gestao-faixa-album-confirmar) entram nas auditorias de texto acima, escuro e claro, que rodam sem
  # filtro. Para rodar só elas, TELAS= precisa dos quatro nomes: o filtro compara o nome EXATO.
  etapa "faixa de álbum no Beta (fase 8)" node scripts/navegador/gestao-faixa-album.mjs
  etapa "casca-movimento" node scripts/navegador/casca-movimento.mjs
  # Tocar na aba ativa numa tela de dentro (artista, tópico) volta à raiz da aba; antes o jogador ficava preso.
  etapa "casca-aba-raiz" node scripts/navegador/casca-aba-raiz.mjs
  # LONGOS=1: os dois roteiros grandes da casca (cerca de 40 min juntos).
  if [ "${LONGOS:-}" = "1" ]; then
    etapa "casca-1c" node scripts/navegador/casca-1c.mjs
    etapa "casca-beta" node scripts/navegador/casca-beta.mjs
  fi
  # Por último: depende dos roteiros acima (linhas "INV <id>" nos logs).
  # ENTREGA=1: nenhum id pendente nem esperando o dono (Entrega 2 fechada na Task 20).
  etapa "inventário 2+3" env ENTREGA=1 node scripts/navegador/inventario-2-3.mjs
fi

echo "----"
[ "$falhas" -eq 0 ] && echo "TUDO OK" || echo "$falhas etapa(s) falharam"
exit "$falhas"
