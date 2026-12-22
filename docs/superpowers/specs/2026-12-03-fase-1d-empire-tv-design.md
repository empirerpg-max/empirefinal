# Fase 1d — Empire TV: sala fixa, estabilidade, sala do Beta e sininho

Data: 2026-12-03. Conversa com o dono nesta data. Base: spec geral
`2026-11-25-reorganizacao-do-app-design.md` (6.16 sininho, 6.19 sala), protótipo
`docs/superpowers/prototipos/2026-11-25-nova-navegacao.html` (`pages.tv()`,
folha "Lembrar", `pages.notif()`), manual `docs/empire-tv-sala-manual.md` (ler
antes de mexer na sala), `docs/beta-fundacoes.md` e `CLAUDE.md`.

## 1. Por que

Na transmissão de 02/12 o dono viu três problemas. Ninguém estava no Beta, então
todos são da versão de hoje:

1. Ao tocar em **"Início do evento"** (barra só-admin da sala), **abriram várias
   salas** e várias pessoas entraram na sala errada. O botão em si só grava o
   horário (`registrarEventoAdminController`); a hipótese é que marcar o Início
   mudou o "ao vivo" da grade (`getProgramasTVController`: "Transmitindo" ou janela
   padrão de 6 h) e mais de um programa passou a aparecer como sala ao vivo.
   Confirmar no plano (teste com a grade de 02/12) — a sala fixa elimina o efeito de
   qualquer forma.
2. O **player do app ficou todo preto, sem carregar**, e o dono teve que voltar para
   o player da Kick. O som ainda não está resolvido.
3. A **página inteira travou** várias vezes no computador. No celular (iPhone e
   Android) **a página recarregou sozinha**.

O dono quer a Empire TV como **uma sala de transmissão fixa**, fácil de achar.
Também quer a sala do Beta igual ao protótipo, sem perder nenhuma função, e o
sininho para as pessoas saberem quando cada programa começa.

Prazo: tem uma semana para a transmissão funcionar. Prioridade, nas palavras dele:
"preciso lançar o novo app antes" e "deixa pra fazer final isso do kick".

## 2. Objetivos

- **G1 — Sala fixa única (as duas versões).** A Empire TV tem uma sala só, num
  endereço fixo (`/tv`, sem `?sala=`). O nome no topo muda sozinho para o programa
  que está no ar (ou o próximo).
  - O chat é um só e continua de um programa para o outro.
  - Participação (%), enquetes e Red Carpet continuam presos ao **programa atual**:
    porcentagem, prestígio, `Enquetes_TV` e REGISTRO não mudam de regra.
  - "Iniciar programa" e "Término" do admin só marcam o começo e o fim do programa
    atual. Não abrem salas nem janelas.
  - Links antigos com `?sala=ID` levam para a sala fixa.
- **G2 — Chat apagado depois de 7 dias** (mensagens, e as reações junto). **O Red
  Carpet fica guardado** para consulta, sem prazo. O calendário mostra tudo o que
  estiver na Agenda_TV (é só leitura da planilha).
- **G3 — Achar e corrigir a travada (computador) e a recarga sozinha (celular)** da
  versão de hoje, com evidência antes de corrigir (ver 5.2).
- **G4 — Sala do Beta igual ao protótipo** (6.19 itens 1–11), sem perder nada:
  - vídeo no topo só com os botões por cima: ⌄ minimizar, selo Ao vivo, ⇄ trocar
    player, ⛶ tela cheia, som;
  - faixa fina: nome do programa, "N assistindo · Sobre" e o círculo da
    participação;
  - barra só-admin "Início do evento / Término";
  - fileira rolável que abre folhas por cima do vídeo: Red Carpet (quando o
    programa tem), Participantes, Enquetes, Sobre;
  - faixa da enquete fixada no topo do chat;
  - chat compacto, com o nome e o texto na mesma linha e o nome na cor do papel:
    jogador na cor normal do texto e equipe âmbar com selo "equipe". **Decisão do
    dono (03/12): no chat da Empire TV todos comentam como usuário/jogador, nunca
    como artista**, então não há papel "artista" (o roxo do protótipo não se aplica);
  - separador de horário, pílula "chegou ao Red Carpet" e citação acima da
    resposta;
  - "↓ N novas" e carregar as antigas ao rolar;
  - arrastar para responder; segurar abre Reações, Responder, Copiar e
    **Denunciar**;
  - caixa de mensagem com **Aa** (folha de negrito/itálico), campo, **GIF**,
    📊 (só admin) e enviar;
  - teclado sem cobrir o vídeo; celular deitado com o chat semitransparente na
    lateral; computador/tablet com o chat em coluna e as abas ao lado, sem folhas.
- **G5 — Reações** (❤️ 🔥 😂 😱 👏 🖤) **nas duas versões?** Não. **Só no Beta**
  (a versão anterior não muda de visual). Os dados ficam no Supabase, numa tabela
  nova (decisão do dono: opção A). As reações chegam em tempo real.
- **G6 — Aba Início › Empire TV do Beta** (o dono escolheu a recomendada e
  acrescentou o calendário):
  - **No alto, a sala fixa:** capa/vídeo, "● Ao vivo", nome do programa,
    "N assistindo" e **Entrar na sala**. Sem nada no ar: "Próximo: {programa} ·
    {dia} {hora}" com o sininho.
  - **Calendário fixo, só para visualizar** (dono, 03/12): mostra o que passou e o
    que vem, a partir da Agenda_TV (sem limite de 7 dias: o que estiver na planilha
    aparece). Sem detalhe: dia, hora e nome do programa; "● ao vivo" no que está no
    ar; os que passaram ficam apagados/"passou". Não tem botões de ação (nada de
    Assistir). Forma: um calendário do mês (setas ‹ › para mudar o mês, hoje
    marcado, ponto nos dias com programa); tocar num dia lista os programas dele.
    (Forma do mês = decisão do construtor; conferir com o dono nas capturas.)
  - **Red Carpet:** seção guardada (galeria por programa/evento), embaixo do
    calendário.
- **G7 — Sininho "Lembrar"** (6.16), no Beta: no cartão do alto da aba Empire TV
  ("Próximo: …") e nos Próximos eventos do Início › Para você. O calendário fica só
  de visualização (decisão do construtor, a partir do "só pra visualizar" do dono).
  - Folha "Me avise antes de começar", com as opções: Quando começar · 10 min ·
    30 min · 1 h · 1 dia; "Não avisar mais" quando já existe lembrete.
  - O aviso chega no **sino** do app e, se a pessoa ativou, como push.
  - O sininho fica preenchido quando há lembrete.
- **G8 — Tela "Notificações" do Beta** (`pages.notif()`), aberta pelo sino do topo,
  que mostra o número de não lidas:
  - "Marcar todas como lidas" e "Configurar";
  - cartão "Ao vivo · {programa} começou na Empire TV · Entrar" quando há
    transmissão;
  - lista das notificações (Fórum, Social, Turnês, Imprensa, lembretes da TV).
- **G9 — Defeito do Beta:** o "puxar para atualizar" vale dentro do chat da TV. Com
  o chat no topo, arrastar para baixo recarrega a sala. Na sala, o puxar fica
  desligado.
- **G11 — Denunciar (decisão do dono: a recomendada).** Segurar a mensagem ›
  Denunciar manda uma notificação para os admins e registra numa aba da planilha
  (mensagem, autor, quem denunciou, data/hora). Nada some sozinho: o admin decide.
  Só no Beta (é onde o menu tem Denunciar).
- **G10 — Por último (dentro da semana): player do app / som da Kick.** Investigar
  a melhor forma de transmitir com som confiável. Ver 5.4.

## 3. Fora do escopo / o que não pode acontecer

- **Não:**
  - mudar regra de participação, prestígio, enquetes (6.19.4) ou gravação na
    planilha;
  - mudar o visual da versão anterior além de G1/G2/G3;
  - perder qualquer função listada em 6.19 "Nada sai";
  - ler a sala inteira no D1 em intervalo curto por pessoa (manual, seção 3);
  - criar `refetchInterval` novo sem pausa com a página escondida.
- **Anti-objetivo:** a sala fixa não pode atribuir minutos ou votos ao programa
  errado. Se não houver programa no ar, a presença não conta para nenhum programa.
- **Fora:**
  - visual da sala na versão anterior (fica como está, só ganha G1–G3);
  - "Assistir" programas passados (não há gravação; o Arquivo antigo some do
    Beta, que mostra só "passou" no calendário);
  - novas fontes de notificação de Turnês e Imprensa (fase futura);
  - push novo além do que `webPushService` já faz.

## 4. Restrições

- App no Cloudflare Workers; plano gratuito (D1 5 M leituras/dia, 100 mil
  gravações, 100 mil pedidos). Orçamento em
  `docs/superpowers/specs/2026-11-27-orcamento-d1-e-requisicoes.md`.
- O chat fica no **Supabase** (`tv_chat_messages`, tempo real por `programa_id`).
  Mudança de tabela no Supabase = arquivo em `supabase/migrations/` **aplicado à mão
  pelo dono** no painel (SQL Editor). O plano precisa trazer o SQL e o passo a
  passo.
- Notificações ficam numa aba da planilha principal (`registrarNotificacao` em
  `backend/src/controllers/notificacoesController.ts`), com push por
  `enviarPushParaUsuario`. Os crons a cada 10 min já existem (`wrangler.jsonc`).
- Regras do `CLAUDE.md`:
  - botões e abas com texto: `min-w-0`, `px-1+`, ícone `shrink-0`, `truncate`;
    barras de abas roláveis;
  - voltar = tela anterior;
  - novo POST automático entra em `IGNORADOS` (`src/lib/uso/coletor.ts`).
- Regras do Beta (`docs/beta-fundacoes.md`):
  - peças `ScrollRow`, `useHistoryOverlay`, `ActionSheet`, `useIsAdmin` e
    `useJogador`;
  - não misturar a camada antiga de histórico de `tv.tsx` com `useHistoryOverlay`
    sem migrar.
- Versão anterior idêntica fora de G1/G2/G3: conferir com `anterior-igual.mjs`. As
  diferenças esperadas de G1 (endereço sem `?sala=`) ficam declaradas.
- O app não deve recarregar sozinho com a sala aberta (`src/lib/salaAtiva.ts`): a
  sala fixa precisa continuar marcando "sala ativa".

## 5. Como (o que já foi decidido)

### 5.1 Sala fixa (decisão do dono: opção A)

- **Chave da sala.** O chat do Supabase passa a usar uma **chave fixa** em
  `programa_id` (ex.: `"empire-tv"`), para todas as mensagens novas. Presença,
  enquetes e Red Carpet continuam usando o `id` do **programa atual**.
- **Programa atual.** Vem da grade que já é lida (`GET /api/tv/programas?kick=1`):
  - o que está "ao vivo" (Início marcado e sem Término);
  - senão, o mais próximo pela data/hora;
  - o servidor também confere pela grade, não confia só no cliente.

  Quando o programa muda, o nome no topo troca sem recarregar. O chat continua o
  mesmo.
- **Admin.** "Início do evento / Término" atuam sobre o programa atual. O botão
  "Iniciar programa" que abria salas/janelas passa a só abrir a sala fixa, se ainda
  for preciso.
- **Links antigos.** `/tv?sala=ID` → `/tv` (substitui a entrada, sem criar entrada
  órfã).
- **Mensagens antigas.** As que estão por programa podem ser ignoradas: depois de
  7 dias somem pela limpeza.

### 5.2 Travada e recarga (antes de corrigir, provar)

Linha de investigação:

- Montar no ambiente local um **teste de estresse** da sala:
  - chat com ~150 mensagens, metade com GIF;
  - mensagens chegando a 2–5/s;
  - vídeo tocando;
  - medir pelo Chromium (Playwright/CDP): memória (JS heap e nós do DOM), tarefas
    longas (> 200 ms), FPS e quantos `<video>`/`<img>` animados estão vivos.
- Hipóteses a confirmar ou descartar:
  1. Muitos GIFs/vídeos de GIF decodificando ao mesmo tempo.
  2. A tela da sala (`tv.tsx`, 3.300 linhas) re-renderizando inteira a cada
     mensagem.
  3. O `ResizeObserver` do chat reancorando em laço com mídia crescendo.
  4. Algum intervalo (`setInterval` de 60 s/12 s, presença, enquetes) acumulando.
  5. Recarga no celular = o sistema matando a página por memória (iOS/Android), e
     não o app.
- Corrigir só o que a medição mostrar, nas duas versões, com teste/medição antes e
  depois.

### 5.3 Reações (decisão do dono: opção A, Supabase)

- **Tabela nova** `tv_chat_reacoes`:
  - colunas: `mensagem_id`, `user_id`, `emoji`, `created_at`;
  - uma linha por pessoa por emoji por mensagem; tocar de novo tira;
  - com tempo real (publicação do Realtime) e as mesmas políticas da
    `tv_chat_messages`.
- O cliente carrega as reações das mensagens visíveis junto com o histórico e
  assina as mudanças.
- A limpeza de 7 dias apaga as reações junto.
- O dono aplica o SQL no painel do Supabase (passo a passo no plano).

### 5.4 Player da Kick (por último)

- Investigar a melhor forma de transmitir com som confiável, sem perder a semana.
- O que já se sabe:
  - o player do app usa o `playback_url` da API **não oficial** da Kick
    (`kickStatus.ts`), pedido pelo Worker;
  - ontem o vídeo ficou preto sem carregar;
  - existe a página de teste `/tv-teste-hls` (só admin);
  - o plano B já documentado é a cópia própria da transmissão no R2 (6.19.2).
- Evidência a coletar numa transmissão: print da `/tv-teste-hls` com o canal ao
  vivo, e se o Worker recebe 200 ou bloqueio da Kick.
- Só depois decidir entre:
  - consertar o caminho atual;
  - pedir o link pelo navegador da pessoa em vez do Worker;
  - outra fonte (R2 ou outro serviço).

## 6. Abordagens consideradas

- **Sala fixa.** Escolhida A (sala única com o programa atual). Descartada B (porta
  única que redireciona para a sala do programa ao vivo): links antigos ainda
  levariam à sala errada, que é o problema de ontem.
- **Reações.** Escolhida A (tabela no Supabase, tempo real grátis). Descartada B
  (D1 + avisos no chat): gasta leituras e pedidos numa sala cheia.
- **Aba Empire TV.** Escolhida "sala no alto + calendário + Red Carpet" (o dono
  acrescentou o calendário). Descartada "aba leva direto à sala": esconde a grade e
  o sininho.

## 7. Ordem de entrega (proposta, a confirmar no plano)

1. G9 (puxar desligado na sala do Beta, pequeno) e G3 investigação (medição).
2. G1 + G2 (sala fixa e limpeza de 7 dias), nas duas versões.
3. Correções de G3 que a medição apontar.
4. G4 + G5 (sala do Beta e reações, incluindo o SQL do Supabase).
5. G6 + G7 + G8 (aba Empire TV, calendário, sininho e notificações).
6. G10 (player da Kick), dentro da semana.

Cada parte visível do Beta vem com capturas protótipo | app legendadas: o que
confere e o que ainda falta, com a fase.

## 8. Decisões do construtor tomadas no design (conferir)

- **Endereço:** `/tv` continua a entrada (menu na versão anterior, aba no Beta);
  a sala fixa ganha endereço próprio (ex.: `/tv?sala=ao-vivo` ou `/tv/sala`) e a
  recarga volta para dentro da sala (proteção de hoje mantida).
- **"No ar":** programa com Início real marcado (KV `tv-eventos-reais`, pelo admin
  ou `transmissao.py`) e sem Término. Mais de um: o de Início mais recente. Nenhum:
  a sala mostra "Próximo: …" e a presença não conta para programa nenhum.
- **Reações:** pôr = inserção direta no Supabase (como o chat); tirar = pelo
  servidor (service role), para ninguém tirar a reação de outro.
- **Notificações:** só fontes que já existem (Fórum, Social, reportes do Beta) +
  lembretes e "ao vivo" da TV + denúncias para admins.
- **Arquivo da versão anterior:** continua listando os programas, sem a contagem
  de mensagens (o chat é único); diferença declarada no `anterior-igual`.

## 9. Deixado para quem constrói

- Nome exato da chave fixa, forma da migração do chat e como o cliente descobre o
  "programa atual" (desde que o servidor confira).
- Estrutura das tabelas novas no D1 (lembretes) e no Supabase (reações), índices e
  limpeza.
- Como partir `tv.tsx` em peças para a sala do Beta (sem mudar a versão anterior).
- Medidas exatas, sempre medidas no protótipo.
