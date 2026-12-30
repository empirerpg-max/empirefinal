# Sala da Empire TV no celular: o som sem burocracia e a tela que fica cinza

Pedido do dono (30/12/2026): *"preciso de um plano para o chat não travar e um
plano definitivo pra transmissão ativar o som sem muita burocracia. o empire tv
só funciona melhor no pc, mas no app é uma luta"*, com os sintomas reais:

- **Som:** *"ao acessar pelo app, o pessoal precisa deixar em tela cheia > mexer
  no som > voltar > apertar play de novo."*
- **Travada:** *"do nada tudo fica cinza ou até mesmo preto, o app atualiza e a
  pessoa fica sem poder mexer por alguns segundos enquanto tudo recarrega."*

Nada foi construído. Isto é o plano para aprovação.

## 1. O que a medição mostrou (não é palpite)

Rodei a sala de verdade no medidor do projeto (`scripts/navegador/tv-estresse.mjs`),
com transmissão HLS tocando a 2,9 Mbps, perfil de celular (390×844, processador
4× mais lento) e chat a 3 mensagens por segundo com 150 linhas e GIFs.

| | Sala completa (6 min) | Só vídeo, chat desligado (12 min) |
|---|---|---|
| Memória do processo | 315 → **507 MB**, ainda subindo | 298 → **474 MB e PARA** (474 / 478 / 474 de 7 a 10 min) |
| Memória do JavaScript | 10 a 12 MB, **constante** | 8 a 9 MB, **constante** |
| Nós na tela / listeners | constantes (sem acúmulo) | constantes |
| Travadas acima de 200 ms | **0** depois do início | 0 |
| Quadros por segundo | **29,8** | **60** |

No perfil de computador: mesma subida de memória (347 → 488 MB), mas **30 FPS
cravados** o tempo todo.

Três conclusões, cada uma com prova:

1. **Não existe vazamento.** O JavaScript, os nós da tela e os listeners ficam
   parados nos mesmos números por 12 minutos. O que sobe é memória de vídeo, e
   ela **estaciona** num teto.
2. **O teto é o problema.** A sala estaciona perto de **500 MB** no celular. Um
   aparelho com pouca memória livre mata a aba nessa faixa — e aba morta é
   exatamente *tela cinza ou preta, o app recarrega sozinho e fica alguns
   segundos sem responder*. Por isso acontece "do nada", só com algumas
   pessoas, e **nunca no PC**: no computador 500 MB não é nada.
3. **O chat não é o vilão da travada — é o vilão da fluidez.** Desligando o
   chat inteiro, a memória sobe igual (o vídeo sozinho já ocupa ~330 MB). O que
   o chat faz é **derrubar o FPS pela metade**: 60 sem ele, 30 com ele. É a
   diferença que você sente entre o PC e o celular.

Vale registrar que a tela cinza já tinha sido relatada antes e tratada: o
`src/lib/salaAtiva.ts` adia recarga por versão nova enquanto a sala está aberta,
e isso está de pé e funcionando (conferi os três caminhos: chunk desatualizado,
troca de service worker e puxar-para-atualizar, que fica desligado com a sala
aberta). Só que **morte por memória não passa por JavaScript nenhum** — nenhuma
trava de recarga impede. Por isso o sintoma sobreviveu à correção anterior.

## 2. Resposta direta: Firebase, servidor próprio e as leituras do Cloudflare

Você perguntou se o Firebase aguentaria e disse que não quer mais mexer na parte
do Cloudflare que carrega o app, com medo de extrapolar leituras. A medição
responde:

- **O chat já não passa pelo Cloudflare.** Mensagens e reações vivem no
  Supabase. Trocar para o Firebase seria trocar um serviço gratuito por outro
  **sem tocar em nada do que foi medido**.
- **Nenhum servidor causa a travada.** Durante os 12 minutos o app fez 4,4
  chamadas por minuto à API. A aba morre por memória do aparelho, não por
  leitura. Firebase, servidor próprio ou Cloudflare: o celular estoura igual.
- **Logo, seu medo e a solução não se cruzam.** Dá para resolver isto inteiro
  **sem encostar na parte do Cloudflare que carrega o app** e sem aumentar
  leitura nenhuma. O que precisa diminuir é o que o celular segura na memória —
  e isso é tudo dentro do app.

Se um dia a conta do D1 apertar, a saída é outra (menos pedidos por pessoa), e
está medida no manual da sala, seção 3. Não é este problema.

## 3. O som: por que são quatro passos hoje

O player do app (com botão de som próprio) só liga quando `programa.ao_vivo` e
`kick_hls` existem — e os dois vêm da **API não oficial da Kick, que bloqueia o
nosso servidor** (HTTP 403 por anti-bot, já documentado no manual da sala).
Quando ela bloqueia, `statusKick` devolve "não está ao vivo" e **sem** endereço
do vídeo, e todo mundo cai no **iframe da Kick**.

Dentro do iframe o app não pode mexer no som: é outro domínio. Daí o ritual que
você descreveu — tela cheia para alcançar a barra da Kick, som lá, voltar (o que
pausa no iPhone), play de novo.

### Plano do som

1. **Guardar o endereço do vídeo no KV.** O `playback_url` é fixo por canal.
   Quando a Kick responde, grava; quando bloqueia, usa o guardado. O player do
   app para de depender da checagem bloqueada.
2. **"Está ao vivo" passa a vir de casa.** A sala já sabe o Início e o Término
   reais da transmissão (o `eventoRealDoGrupo` consertado em 29/12). Dentro da
   janela real, o player do app liga mesmo com a Kick muda.
3. **Um toque, não quatro.** Na primeira entrada, um cartaz sobre o vídeo:
   "▶ Assistir com som". Um toque já é o gesto que o navegador exige, e entra
   com som. O botãozinho de hoje (que fica desabilitado enquanto o vídeo não
   começou) deixa de ser o caminho principal.
4. **Lembrar no aparelho, não na sessão.** Hoje a escolha de som vive em
   `sessionStorage` e é esquecida ao reabrir o app. Passa para `localStorage`.
5. **Sair da tela cheia não pausa.** Um ouvinte de `webkitendfullscreen` /
   `fullscreenchange` dá play de novo. É isso que mata o "apertar play de novo".
6. **Cair para a Kick vira escolha explícita**, com aviso de que lá o som é
   manual — não mais o destino silencioso de todo mundo.

Resultado esperado: **um toque, dentro da sala, sem tela cheia.**

## 4. A travada: baixar o teto de memória

Três caminhos considerados:

- **A. Baixar o teto (recomendado).** A sala continua a mesma; o que muda é
  quanto ela segura. É onde a medição aponta.
- **B. "Modo leve" opcional.** Uma versão da sala sem vídeo no app (só a Kick)
  ou sem GIFs. Mais simples de fazer, mas entrega menos e divide a sala em
  duas experiências.
- **C. Trocar de servidor (Firebase / próprio).** **Descartado com prova**: a
  medição mostra que o servidor não participa da travada.

Com o caminho A:

1. **Qualidade pelo tamanho real da tela no celular** — o maior consumidor é o
   vídeo. Travar a resolução no que o celular realmente mostra corta a maior
   fatia dos ~330 MB.
2. **Buffer menor no celular**: hoje são 20 s à frente e 10 s atrás; no
   telefone, 10 s e 0 a 5 s.
3. **Soltar o vídeo quando a aba fica em segundo plano** por mais de alguns
   minutos, e recriar ao voltar (o chat já se recria assim).
4. **Menos mensagens vivas no celular** (150 → 60, com "ver anteriores"). É o
   que devolve FPS: o chat é quem derruba 60 para 30.
5. **Catraca nova no medidor.** Hoje o `--checar` só reprova por porcentagem de
   render — foi por isso que nada disso apareceu antes. Passa a reprovar
   também: memória do renderer acima do teto no perfil celular, FPS médio
   abaixo do mínimo, e memória que não estabiliza dentro da corrida.

## 5. Metas (como saber que funcionou)

| Medida | Hoje | Meta |
|---|---|---|
| Memória do processo, sala completa, celular | 507 MB e subindo aos 6 min | estabiliza abaixo de 350 MB |
| FPS médio, celular, chat a 3 msg/s | 29,8 | 50 ou mais |
| Toques para ter som no celular | 4 (tela cheia, som, voltar, play) | 1 |
| Som depois de sair da tela cheia | pausa | continua tocando |

## 6. Não-objetivos

- Não mexer na parte do Cloudflare que carrega o app, nem aumentar leituras.
- Não trocar o Supabase por outro serviço.
- Não mudar o visual da sala nem o fluxo de participação/enquetes.
- Não tocar na transmissão em si (OBS, Kick, `transmissao.py`).
