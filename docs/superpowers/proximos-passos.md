# Próximos passos do redesenho (para retomar de qualquer sessão)

Atualizado em 2026-12-03, depois da fase 1c ir ao ar. Quem retomar (pessoa ou
Claude) começa por aqui, depois lê `CLAUDE.md` e `docs/beta-fundacoes.md`.

## Como o dono quer que o trabalho seja feito

- **Sempre em português** com o dono. Ele entende inglês, mas prefere português.
- **Máxima fidelidade ao protótipo** (`docs/superpowers/prototipos/2026-11-25-nova-navegacao.html`)
  **sem perder nenhuma função do app de hoje.** Diferença visual não avisada
  conta como erro.
- **Só no Beta.** A versão anterior fica idêntica (byte e pixel), a não ser
  quando o dono aprova mudar as duas (ex.: a planilha de Distribuir na 1c).
- **Mostrar as telas enquanto são feitas:** capturas lado a lado
  (protótipo | app), cada uma dizendo **o que confere** e **o que ainda é
  diferente e em qual fase** isso será resolvido (`lado-a-lado.mjs` com
  `LEGENDAS=`). Sem isso o dono acha que a tela inteira já deveria estar pronta.
- **Testar que cada função funciona** (roteiros em `scripts/navegador/`).
- Movimento segue os vídeos de referência do dono (tokens em `src/lib/movimento.ts`).
- O sininho mostra número.
- **Perguntar antes de juntar ao main** a cada fase (o dono aprova fase a fase).
- Não criar PR sem pedido. Branch da 1d: `claude/happy-planck-b9cb93` (as fases anteriores usaram `claude/amazing-ramanujan-ejoxxe`).

## Modo econômico (pedido do dono em 2026-12-04: "pode, mas quero que saia tudo certo")

Vale para tudo daqui em diante. A qualidade não muda; muda quantas vezes a IA trabalha.

- **Uma conversa nova por fase**, retomando por este arquivo e pelo plano da fase.
- **Construtor no modelo mais barato**, um por grupo de tarefas (não um por task).
- **Testes e conferência sempre, a cada passo** (`scripts/conferir-tv.sh` e os roteiros da fase): não gastam token.
- **Uma revisão no modelo mais caro por fase, no fim**, antes de perguntar ao dono sobre o main.
- **Correção só do que for Critical/Important**; Minor vira pendência listada.
- **Capturas protótipo | app com legenda só no fim da fase.**
- Continua igual: fidelidade ao protótipo, versão anterior idêntica, perguntar antes do main.
- **Melhorar a cada rodada** (pedido do dono, 04/12): ao fim de cada task/fase, transformar em **checagem automática**
  (script, sem token) tudo o que uma revisão de IA precisou achar à mão — ex.: alvos de toque < 44 px, contraste AA,
  texto cortado/"…", camada de histórico sobrando, `refetchInterval` sem pausa, `anterior-igual`. Assim cada fase
  fica mais rigorosa e mais barata que a anterior. Registrar o aprendizado em "Aprendizados de processo" abaixo.

### Aprendizados de processo (atualizar a cada fase)
- 1d: `scripts/conferir-tv.sh` (uma linha por etapa) cortou a leitura de logs; a sonda de auditoria da Task 16
  (toque/contraste/corte) deve virar etapa fixa do conferir.
- 1d: reviews pegaram de verdade: regra de "no ar" duplicada, voltar de camadas, lote do cron, leitura que engole
  erro → em plano novo, citar essas armadilhas no Global Constraints desde o início.
- Limite de uso derruba agentes no meio: pedir commits pequenos por passo verificado reduz retrabalho.

## Processo de cada fase (skills superpowers)

1. Ler a parte do spec da fase em
   `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md`
   (tabela 8 lista as fases) e as telas do protótipo correspondentes.
2. Dúvidas de produto → `superpowers:brainstorming` (perguntas ao dono, uma de
   cada vez, com recomendação).
3. `superpowers:writing-plans` → plano em `docs/superpowers/plans/AAAA-MM-DD-fase-X.md`
   com tarefas pequenas, "Global Constraints", perguntas P1… com recomendação.
   Mostrar ao dono e esperar o "pode ir".
4. `superpowers:subagent-driven-development`: um implementador por tarefa,
   revisão (spec + qualidade) por tarefa, laço de correção, revisão final da
   branch inteira, uma onda de correções, re-revisão. O espaço de trabalho fica
   em `.superpowers/sdd/<plano>/` (ignorado pelo git; apagar no fim).
5. Última tarefa de toda fase: roteiro final, auditoria `ux-ui-audit` (320/390/1300),
   capturas finais com legenda, manual (`docs/beta-fundacoes.md`, seção da fase),
   cobertura (`docs/superpowers/specs/2026-11-25-cobertura-funcionalidades.md`)
   e tabela 8 do spec.
6. `superpowers:finishing-a-development-branch`: testes → mostrar ao dono a lista
   de decisões tomadas por ele ("Rulings") → perguntar se junta ao main → merge,
   push e acompanhar o deploy (workflow "Deploy Empire Hub").

Como subir app e base para comparar: `docs/beta-fundacoes.md`, "Conferência
(como subir a base)". Base da próxima fase = o merge da 1d no main (depois do OK do dono; a 1c foi `c805f06`).
O `wrangler dev` local cai às vezes: rodar com laço de reinício.

## Onde estamos

| Fase | Estado |
|---|---|
| 0a, 0b, 0, 1a | feitas |
| 1b — casca nova do Beta | ✅ no main (628dd07) |
| 1c — Para você, Premiações, boas-vindas, Como usar, player, Ponto, Awards | ✅ no main (c805f06), no ar |
| **1d — Sala da Empire TV no Beta** | ✅ **no main (04/12, com o OK do dono)** (manual `docs/empire-tv-sala-manual.md` seção 7; `docs/beta-fundacoes.md` "Fase 1d"; roteiro `scripts/navegador/casca-1d.mjs`). **Task 17 (player do app com som confiável, G10) pendente de evidência ao vivo:** o dono abre `/tv-teste-hls` numa transmissão e manda o diagnóstico; depois escolhe o caminho |
| 2 + 3 — Charts; Catálogo e Fórum | depois (o dono quer as duas juntas se der) |
| 4 — Social | depois |
| 5 — Modo claro | depois |
| 6 — Limpeza | depois |
| Unslop + vídeo de lançamento | no fim de tudo |

Foi ao main junto com a 1d:
- `f762816` fix(login): sair da conta no meio do "Vendo como" apaga a marca de simulação.

**SQL das reações já aplicado:** o dono aplicou `supabase/migrations/20261203_tv_chat_reacoes.sql`
em 04/12 no Lovable Cloud (projeto `huscomkrgnxbykqijetb`); conferido: tabela 1, realtime 1, políticas 2.
Nada mais a aplicar à mão para juntar a 1d ao main (o passo a passo continua em
`docs/empire-tv-sala-manual.md`, seção 6, "Reações do chat", para outro ambiente).

### Decisões do dono em aberto (fim da 1d)
- **Chips de reação** com ~26 px de toque (no menu os emojis têm 44); 44 na linha pede espaço extra fora do protótipo.
- **768 px em coluna** (spec 6.19.11) contra o protótipo em pé (efeito da moldura de 744 px).
- **Formas do Beta que o construtor escolheu:** calendário (mês inteiro; no computador mês à esquerda e lista à direita),
  setas ‹ › de programa e "Grade de hoje" do cartão (saíram), fotos do Red Carpet em retrato 4:5, capa do cartão.
- **Endurecer `/api/notificacoes/*` pela sessão** (`verifySessionToken`): toda a família confia no `tgId` do corpo (pré-existente). Tarefa à parte.
- **Lembrete de missão** (pedido do dono, 04/12; já registrado abaixo): passa pelo processo completo depois da 1d.
- **Enquete Nota (6.19.4):** a Nota da planilha (`EnqueteBanner`) foi **desligada antes da 1d** (`cc21fbf`, 02/12,
  já na base `c805f06`: "as enquetes do chat a substituem"); o 📊 só tem única e múltipla. Não foi perdida na 1d.
  A spec 6.19.4 previa a Nota como 3ª opção na criação — **decisão do dono pendente**: atualizar a spec (fica sem
  Nota) ou criar o tipo Nota numa tarefa própria.

### Minors adiados que importam (lista completa em `docs/beta-fundacoes.md`, "Pendências conhecidas (fase 1d)")
- Folha "Sua participação" sem "de Y min", mensagens e linha do tempo (o servidor não manda).
- Lógica do player/presença e do chat duplicada entre versão anterior e Beta → extrair na fase 6.
- Reação feita entre a 1ª leitura e o 1º `SUBSCRIBED` pode faltar; política de inserção de reações aberta (igual à do chat).
- Lembrete: o sino de todos os vencidos sai numa chamada só (até 200 por rodada do cron; acima disso, na rodada
  seguinte, sem descartar nenhum); o push sai 8 por rodada, até 1 h depois do início (depois disso é descartado:
  o sino já chegou). Com muita gente no mesmo horário o push atrasa (8 a cada 10 min); o sino, não.
- Tokens de modo claro do selo "equipe" → fase 5.

## O que cada fase pede (resumo; detalhe no spec)

- **1d — Sala da Empire TV (Beta)** (feita; resumo do que pedia), spec 6.19:
  - enquetes no chat (6.19.4; o tipo **Nota** está pendente de decisão do dono, ver acima);
  - vídeo no topo e faixa fina;
  - folhas;
  - chat compacto, "↓ novas", arrastar para responder, reações;
  - celular deitado;
  - player do app (D5: HLS da Kick com volta automática e botão para a Kick).

  Antes de mexer, ler `docs/empire-tv-sala-manual.md`: limites do plano
  gratuito, nada por pessoa a cada poucos segundos lendo a sala inteira no D1.
  Também na 1d: o **sininho** (pendência P2 da 1c) e o "Lembrar" dos Próximos eventos.
  `tv.tsx` usa a camada antiga de histórico: migrar para `useHistoryOverlay`
  antes de misturar (ver "Limites conhecidos" no manual).
- **2 — Charts:** Ao vivo vira o painel do Catálogo, `ChartPlaylist` (só tela),
  Compartilhar para o Feed/Stories (6.22). Nenhuma mudança de backend nem de cálculo.
  Também: o "3ª semana no topo / ▲ 2" do Global 100, a linha "Playlists ao vivo"
  nas boas-vindas e o Compartilhar no ⋯ do player (P9 da 1c).
- **3 — Catálogo e Fórum:** Catálogo como a imagem 2 do dono (Início / Buscar /
  Biblioteca, **sem caminhos repetidos**), `PaginaLancamento` (tópico novo), Fórum
  na barra, `/meus-lancamentos`.
- **4 — Social:** D1 do Social e migração, paginação, "Interagindo como", perfil
  único, configurar perfis, Repostar, Seguir, seguidores calculados, abas que não
  funcionavam, Compartilhar, saída do Mensagem. O visual do protótipo inclui:
  - título "Social";
  - seletor de artista com "Redes ▾";
  - abas Feed / Vídeos / Tá na Mídia;
  - stories;
  - posts.
- **5 — Modo claro:** migração das ~2.800 cores tela a tela, seção Aparência;
  inclui as cores fixas anotadas nas pendências da 1c.
- **6 — Limpeza:** telas e rotas antigas, `src/services/api.ts`, componentes sem
  uso (listar e confirmar com o dono antes de apagar).

## Pendências que já têm dono (não esquecer)

Listas completas por fase em `docs/beta-fundacoes.md`: "Pendências conhecidas
(fase 1a / 1b / 1c)" e "Auditoria UX/UI da 1c". Destaques:

- **Botões de ano no detalhe do Award:** 32 px, abaixo do alvo de 44 px. Resolver
  quando o detalhe for redesenhado.
- **Estados vazios sem ação:** Abertas agora e Awards.
- **Duplicidade de nomes:** "Votação do VMA aberta" e "Votação do VMA" (fase 6).
- **Pílulas:** a fileira corta o anel de foco (fase 6).
- **Mini da TV acima do Tocando agora:** acontece com o mini da TV flutuando e a
  música expandida ao mesmo tempo.
- **Itens para perguntar ao dono no fim, vindos do unslop:**
  - zoom desligado;
  - erros da API aparecendo como "vazio";
  - visual antigo do `GlobalLinkModal`;
  - "Sair" sem confirmação.

## Pós-lançamento (pedido do dono em 2026-12-03)

- **Barra de baixo no estilo "pílula que expande".** Referência do dono:
  - barra escura arredondada;
  - os itens são só ícones;
  - o item ativo vira uma pílula clara com ícone + nome ("Home", "Profile");
  - ao tocar noutro item, a pílula desliza até ele e o nome aparece.

  Pediu "transições incríveis e lindas" e o processo superpowers completo: brainstorming, depois plano, depois execução.

  Notas para o brainstorming:
  - pílula com `layoutId` do motion e mola de `src/lib/movimento.ts`;
  - nome com fade/largura animada;
  - "reduzir movimento" = troca sem deslizar;
  - nome no `aria-label` de todos os ícones;
  - alvo de toque ≥ 44 px;
  - conferir se 5 abas cabem em 320 px com o nome aberto;
  - os ícones sem nome podem confundir quem usa pouco: o tutorial do Beta precisa mostrar os nomes.

## Pedido do dono em 2026-12-04: lembrete de missão

- **Shows de turnê nos Próximos eventos ficam sem sino** (decisão do dono; o
  sininho "Lembrar" é só dos programas da TV, como na Task 14 da 1d).
- **Novo: lembrar a pessoa de fazer a missão e notificá-la.** Pode ser feito.
  Passa pelo processo completo (brainstorming → spec → plano → execução) depois
  da 1d, reaproveitando o que a 1d criou: aviso no sino via
  `registrarNotificacao`, push (`webPushService`), cron `*/10` em lotes que
  caibam no limite por execução, e a tela Notificações do Beta (Task 15).
  Perguntas para o brainstorming: quais missões (diárias, semanais, de evento);
  quando avisar (hora fixa, X h antes de expirar, só se ainda não fez); se a
  pessoa liga/desliga em "O que receber no celular"; custo D1 (nada por pessoa
  a cada poucos segundos).

## Depois de tudo no main

1. **Unslop.** Passar o unslop-anything (github.com/erkamyaman/unslop-anything)
   no app inteiro. Começar da branch estacionada `claude/unslop-beta`, que tem
   `.unslop-anything/chart.md` e o relatório de visitas.
2. **Vídeo de lançamento** em motion graphics, com as referências que o dono vai
   trazer.
