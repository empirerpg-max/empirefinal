# Relatório G5 — Task 13, Steps 1 e 2 (fechamento da Entrega 1, 1ª parte)

Branch `claude/fervent-lamport-i8kzeu`. Sem push, PR nem merge. O :8799 foi reconstruído do HEAD (inclui 54f9c18, fotos de artista no gênero).

## Commits
- 813f0e9 auditoria nas telas novas + correções que ela achou; forum-link-notificacao nas duas versões
- 92e7340 casca-1c e casca-beta no caminho novo do Beta
- (commit seguinte) fix Charts (caixa da tela no carregamento), conferir inclui roteiros, progresso = 13
- (último) anterior-igual: recaptura quando só 9 px de ruído de pintura; este relatório

## Auditoria (tv-beta-auditoria.mjs)
Telas novas: `/charts` (8 abas), `/empire-play` Início, Buscar, Biblioteca, gênero (Pop), `/empire-play/forum`, folha Compartilhar, folha Filtros; em 320, 390, 1300, 844×390 e 667×375 (alvo ≥ 44 px, texto cortado com "…", contraste AA, rolagem lateral). Nenhuma exceção nova (a lista EXCECOES não mudou). Resultado final: 374/374 (74 antigas + 300 novas). `TELAS=nome,nome` roda só algumas telas.
Achados reais, corrigidos só no Beta:
- Tocar/Aleatório dos charts com 40 px de altura -> h-11 (44).
- "Tocar" branco sobre o verde `alta` com contraste 2,54 -> verde `#047857` (5,5:1).
- Faixa "Semana 25/11 – 01/12 · fecha em …" cortava a semana com "…" em 320 -> quebra de linha (`CronometroSemana`, só usada no Beta).
- Títulos de seção do Início ("Lançamentos da semana", "Mais comentados no Fórum") cortados em 320 -> quebram (`Secao`, só Beta).
- Campos de busca (Buscar e Fórum): o input só tinha 21 px de alto dentro do rótulo de 44 -> `h-11` no input.
Ajustes de medição (não de app): a folha Filtros mede depois da animação de entrada (1,2 s; a 43 px e o "…" de "Filtros" eram o meio da animação); elemento cortado pela barra fixa na dobra (Biblioteca "Nova playlist", "Opções") é rolado ao meio e medido de novo.

## Roteiros antigos
- casca-1c: só a folha de boas-vindas quebrava (G2 já tinha posto "Playlists ao vivo" na folha, mas o roteiro ainda exigia ausência e 5 linhas). Agora exige a linha presente e 6 linhas (as mesmas conferências de texto, toque ≥ 44 e corte). Rodada completa: 0 falhas fora disso; boas-vindas 41/41. `tocarFaixa` (comum.mjs) funciona no Beta sem mudança (Buscar › Músicas toca ao tocar a linha); parte player 62/62.
- casca-beta: "Troca de versão" digitava "rascunho" na busca do Fórum e conferia que o texto sobrevive à troca Beta ⇄ anterior; o Fórum do Beta é outro componente, então o texto não pode sobreviver ali. Passou a usar a busca de Artistas (mesma tela nas duas versões) com as mesmas conferências (áudio tocando, mesmo `<audio>`, URL igual, texto no campo, sem recarregar, sem erro) e ganhou a conferência de que, no Beta, o Fórum abre a lista nova no mesmo caminho. Rodada completa 922/922.
- forum-link-notificacao: roda nas duas versões (anterior pelo caminho de sempre; Beta com o estado simulado): 16/16. Entrou no conferir.
- casca-movimento (achado pelo conferir de apoio): `chartsFrio` falhava porque, no carregamento frio do Charts Beta, a troca de tela animava um vazio (Suspense com fallback nulo). Corrigido de verdade: o fallback é a mesma caixa fixa da tela (src/routes/charts.tsx). 69/69. Entrou no conferir.
- beta-fileiras e beta-pecas passam (TUDO OK, 59/59). `LONGOS=1 scripts/conferir-tv.sh` inclui casca-1c e casca-beta (cerca de 40 min; não entram por padrão).

## conferir-tv.sh completo (:8797, :8798, :8799 do HEAD): TUDO OK
tsc (1 erro conhecido) · testes src 225 · custo estático · testes de scripts 31 · isolados 6 · casca-1d 51 · tv-beta-aba 90 · lembrar 73 · voltar 39 · chat 77 · menu 52 · formas 191 · notificações 62 · enquete-nota 31 · auditoria 374/374 · estresse · anterior-igual (/tv,/ · sino · sala fixa · catálogo, charts, fórum) · links-2-3 · tetos (nenhum teto acusou imagem; as fotos do gênero não somam pedido) · charts-2-3 · catalogo-2-3 · forum-2-3 · forum-link-notificacao 16/16 · casca-movimento 69/69 · inventário 2+3: 162 ids, 162 conferidos, 0 pendentes (task > 13; `taskEntregue` = 13).
Nesta rodada o anterior-igual de /artistas passou sem oscilar. O teste conhecido de scripts/charts-d1.test.ts (1) não foi tocado.

## Oscilante de /artistas: causa
Não é código. Comparando o MESMO servidor com ele mesmo (8 cargas, sem fotos de outra base) saem 0 e 9 px em grupos (ex.: `0 9 9 9 0 0 0`), nos dois servidores; o DOM não muda depois de 2 s (MutationObserver), não há animação nem fonte pendente. É ruído de pintura do Chrome sem tela na curva inferior esquerda da borda do campo "Buscar artista…" (3×6 px). Com 5,5 a 6 s de espera deu 0 em 21 de 21 cargas; com 2,5 a 4,5 s oscila (não é só tempo). Estabilização: `anterior-igual.mjs` recaptura os dois lados até 3 vezes quando o HTML é igual e só os pixels diferem, e só reprova se nenhuma rodada der 0 px. Diferença real persiste em toda captura, então não é escondida (nenhuma máscara). A linha imprime "(captura repetida Nx: ruído de pintura)". Confirmado: /artistas, 4 combinações IGUAIS (uma com 2 recapturas). Não rodei o conferir completo de novo depois só desta mudança; só a etapa de /artistas.

## Pendências
- Step 3 a 5 da Task 13 (revisão final, capturas com legenda, docs) ficam para o coordenador.
