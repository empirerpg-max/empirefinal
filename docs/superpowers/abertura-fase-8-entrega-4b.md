# Abertura da FASE 8, ENTREGA 4b — Performance Award e Material antigo no Beta

Texto para abrir a conversa nova. Quem ler isto é a IA que vai construir; o dono
já leu. Lê este arquivo inteiro antes de qualquer coisa, e **começa pela skill de
brainstorming, fazendo as perguntas antes de escrever qualquer plano**.

## Onde estamos

A **entrega 4a ✅ está no main e publicada** (23/12, merge `b4edf5e3`; o Deploy
Empire Hub subiu em ~3 min). Ela entregou:

- a tela nova **"Lançar Faixa de Álbum"** no Beta
  (`src/components/Gestao/beta/TelaFaixaAlbum.tsx` + `useFaixaAlbum.ts` +
  `src/lib/gestao/faixaAlbum.ts`), no mesmo endereço de hoje
  (`/empire-play/gestao?acao=faixa-album`), com passo único mantido;
- o item **"Sincronizar letra"** do Criar passando a abrir `/meus-lancamentos`
  (uma linha em `src/lib/casca/criar.ts` — a decisão 2 da abertura da entrega 4
  foi aceita: não precisou de tela nova);
- 5 cenas nas auditorias, roteiro próprio com 528 verificações, etapa na esteira.

## O que falta na fase 8

| Item do Criar | Para onde vai | Quem desenha hoje | Linhas | Quem usa | Entrega |
|---|---|---|---|---|---|
| Performance Award | `?acao=performance` | `PerformanceAwardModal.tsx` | 174 | jogador | **4b** |
| Material antigo | `/empire-play/gestao/album-antigo` | rota própria | 517 | jogador | **4b** |
| Banners | `?acao=banners` | `BannersManager.tsx` | 428 | só admin | 5 |
| Grade da TV / Painel do catálogo | `?acao=empiretv` | `GestaoEmpireTv` + `PainelCatalogoD1` + `PainelSocialD1` | 280+233+159 | só admin | 5 |
| Nova turnê | `/acoes/tour` | rota | 163 | jogador | fora da Gestão |
| Nova playlist | `/empire-play/playlists/nova` | `PlaylistEditor.tsx` | 417 | jogador | fora da Gestão |
| Novo artista | modal "Gerenciar Artistas" | — | jogador | fora da Gestão |

Notícia, Revista e Entrevista levam à Imprensa (`/acervo`), que **já é tela do
Beta** — nada a fazer neles.

## O que eu quero decidir antes do plano

1. **"Material antigo" tem duas portas hoje** — a pergunta ficou em aberto na
   entrega 4 e é a primeira a resolver. Existe a rota
   `/empire-play/gestao/album-antigo` (517 linhas) **e** o interruptor "Material
   antigo" dentro da tela nova do álbum. Me diga se a rota antiga vira tela nova,
   ou se o item do Criar passa a levar ao álbum novo com o interruptor ligado —
   uma porta só em vez de duas, e muito mais barato.

2. **Se a 4b faz as duas de uma vez** ou separa. Performance Award são 174 linhas
   (pequeno); Material antigo depende da resposta acima.

3. **O que cada uma escreve hoje**, antes de desenhar: endpoint, aba da planilha,
   colunas e ordem. Em EDIÇÃO CHARTS o app só grava de **A até Q**, e o Código
   único em BD **não se escreve nunca**.

## Três decisões que a 4a deixou abertas (o dono precisa responder)

1. **A barra lateral e o tutorial ainda abrem a lista antiga.**
   `src/components/Beta/NavBeta.tsx:420` e `src/lib/tutorial/atalhos.ts:24`
   seguem em `?acao=editar`, enquanto o Criar já vai para `/meus-lancamentos`.
   São três portas para a mesma coisa, uma indo para outro lugar.
2. **Voltar à lista durante o envio limpa a faixa escolhida**
   (`escolherFaixa(null)`): se o envio falhar, arquivos e letra precisam ser
   refeitos.
3. **A sonda de borda e ícone não reprova tela nenhuma na esteira.**
   `scripts/conferir-tv.sh:296` a roda só com `BLOCOS=prova`, e
   `contraste-nao-texto.mjs` sai com o código da prova, não do levantamento.
   Ligar a cobrança exige lista de exceções para a dívida herdada e afeta o
   projeto inteiro.

## O que NÃO tocar nesta entrega

- As falhas de contraste do app **escuro** (pré-existentes, decisão do dono 13/12).
- Qualquer coisa do projeto "aposentar a versão anterior".
- As 6 rotas de teste/diagnóstico (`/tv-teste-hls`, `/tv-teste-som`,
  `/beta-peca-envio`, `/acesso-rapido`, `/uso-do-app`,
  `/registro-album-pendente`) e `GestaoPreSave.tsx`.
- Arquivo da versão anterior: `src/components/EmpirePlay/*` tem catraca de byte
  **e** de pixel. Mexer ali pede exceção escrita em
  `scripts/original-intocado.test.ts`, no mapa `EXCECOES` (chave = caminho,
  valor = motivo com mais de 20 caracteres), e o motivo tem de ser verdadeiro:
  motivo vago ali é a catraca sendo enrolada.

## O que a 4a aprendeu e esta entrega não deve repetir

1. **Uma prova que não pode falhar esconde defeito.** Três vezes na 4a uma
   asserção "passava" sem medir nada: a cena que não abria a folha, a prova da
   capa numa faixa que não tinha capa, e a asserção "tela certa" que casava com
   texto da barra lateral. **Toda asserção nova vem com mutação, e a mutação é o
   entregável, não um extra** — com o texto da FALHA no relatório.
2. **O main se move no meio da entrega.** Na 4a, o servidor ganhou a trava de
   linha errada (`backend/src/services/linhaCerta.ts`) e passou a exigir `titulo`
   e `codigoUnico`; a tela nova não os mandava, o git juntava **sem conflito** e
   nenhuma publicação funcionaria. **Antes de fechar, juntar o main e conferir o
   corpo do POST campo a campo contra o modal de hoje.** Hoje isso é regra
   permanente no `CLAUDE.md` ("Número de linha não é identidade").
3. **Suposição sobre cobertura não substitui medição dela.** A sonda do
   não-texto foi corrigida duas vezes até medir, com `elementFromPoint` no centro
   da **parte visível**, em vez de supor o que está atrás de uma folha modal.
4. **Saída de roteiro vai inteira para arquivo, nunca `| tail`.**
5. **Quem relata um número que mudou confere a causa** — numa rodada da 4a,
   11 cenas mudaram e nenhuma causa foi conferida; a conferência (barata) mostrou
   que só uma virou falha real.

## O que ler primeiro

- `docs/superpowers/projetos/telas-antigas-no-beta.md` — o projeto e os
  fechamentos de cada entrega (a 4a tem os números, as divergências D1–D6 e as
  pendências).
- `docs/superpowers/projetos/fase-8-4a-decisoes-tomadas.md` — as 27 decisões que
  a execução da 4a tomou sem perguntar, cada uma com o que custa se estiver
  errada, e as 12 pendências menores.
- `docs/superpowers/proximos-passos.md` — "Aprendizados de processo" e a linha da
  fase 8 em "Onde estamos". Também o "Modo econômico".
- `docs/beta-fundacoes.md` — peças, `useHistoryOverlay`, `ScrollRow`,
  `ActionSheet`, e a seção "Modo claro".
- `CLAUDE.md` — as regras permanentes, em especial EDIÇÃO CHARTS, "O nome do
  artista mora no título" e "Número de linha não é identidade".

## Jeito de trabalhar que o dono pediu

- Execução **por subagentes** (um construtor e um revisor por tarefa), tarefa a
  tarefa, sem pausa entre elas.
- **Modo econômico**: construtor no modelo mais barato que dê conta; uma revisão
  no modelo mais caro **no fim**; corrigir só Critical/Important (Minor vira
  pendência); commits pequenos a cada passo verificado.
- **Antes de pedir autorização, dizer exatamente O QUE muda, ONDE e em QUANTOS
  lugares.** Um "sim" a uma pergunta vaga não é autorização.
- **Achou problema fora do escopo: contar e deixar o dono decidir** — não
  consertar por conta própria.
- **Não juntar nada ao main sem o OK do dono**, e não abrir PR sem pedido.
