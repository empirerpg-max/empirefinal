# Wrapped Empire 2026: o que falta, em ordem

Atualizado em 24/12/2026. Marque aqui a cada etapa concluída.

## 1. Cerimônia: categorias

- [x] Modelo aprovado pelo dono (Música do Ano)
- [x] Pódios conferidos contra os charts do app (`bun scripts/apurar-podios.ts`)
- [x] Clipe escolhido para todo colocado do Geral, nas 21 categorias
- [ ] Render das outras 20 (`bun scripts/render-premiacao.ts`)
- [ ] Dono assiste e diz quais trechos trocar
- [ ] Decidir se Feminino, Masculino e Banda também viram vídeo. As 21 do Geral
      já somam 26 min 36 s.

## 2. App: Wrapped só para o dono

- [x] Tela, prévia só para admin, botão de liberar e de recolher (no branch)
- [x] Apuração corrigida: do jeito que estava, os charts de música sairiam vazios
- [x] No ar em 24/12, só para administradores. Para o jogador a aba nem aparece
- [ ] Dono toca em "Apurar 2026" na aba Wrapped; depois comparar com os pódios
- [ ] Dono valida o Wrapped geral
- [x] Wrapped individual ("Ver como"): o jogador escolhe um artista dele e vê o ano dele, em telas cheias.
      Sai da mesma apuração (tabela `wrapped_artista`): depois de publicar, apertar **Apurar 2026** uma vez para montar.
      Dados em `backend/src/services/wrapped/individual.ts`, roteiro das telas em `src/lib/wrappedIndividual.ts`.
      Falta desenhar.
- [ ] Liberar para todos, pelo botão

## 3. Cerimônia: o resto

- [x] Abertura (v3)
- [x] Modelo do anúncio de performance (12 s)
- [ ] Nomes de quem se apresenta, em `video/src/performance/performers.ts`
- [x] Encerramento (34,7 s), contado dos pódios
- [ ] Montagem final na ordem do programa

## 4. Playlists do Wrapped no Catálogo

- [ ] Aparecem junto com a liberação do item 2

## Pendências de dados

- OVERDRIVE está sem tipo no cadastro. A apuração já a trata como Banda
  (`SEXO_DECIDIDO`, em `edicao.ts`), mas o certo é gravar no cadastro.
- Datas erradas na planilha de álbuns: `23/0/2026`, `30/07/2026` e `12/08/2026`.
  A apuração já corrige; o filtro de semanas do app ainda mostra as erradas.
- Os DADOS de 2026 estão encerrados (dono, 24/12); o envio de performances segue
  até 28/12, às 21h. A última semana que conta é 23/12; chart
  publicado depois não entra na apuração (`ENCERRADO_EM`, em `edicao.ts`).
